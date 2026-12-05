import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
	CHICKEN_TYPES,
	acquireFadeSet,
	applyFadeSet,
	createChicken,
	disposeChickenTemplates,
	releaseFadeSet,
	type FadeSet,
	type ChickenKind,
	type ChickenRig,
	type ChickenType
} from './chickens';
import { createPlayer, type PlayerRig } from './player';
import { createScenery, type Scenery, type Theme } from './scenery';
import {
	DIFFICULTIES,
	GOLDEN_POINTS,
	FIELD_WIDTH,
	MIN_SPAWN_INTERVAL,
	SPAWN_SCALE,
	POINTS_PER_SECOND,
	pointsFor,
	seededRandom,
	type Difficulty,
	type DifficultySettings
} from './rules';

/** Playfield in world units; fixed so every screen gets the same difficulty. */
const FIELD_W = FIELD_WIDTH;
const FIELD_H = 15;
const SPAWN_Y = FIELD_H + 2.5;
const PLAYER_MIN_Y = 0.8;
const PLAYER_RADIUS = 0.5;
const PLAYER_SPEED = 12.5;
/** Same gravity always applies; jumping is the only way up. */
const GRAVITY = 34;
const JUMP_VELOCITY = 13.5;
/** Releasing jump early cuts the upward speed, for short hops. */
const JUMP_CUT = 0.45;
const FAST_FALL = 2.2;
const COYOTE_TIME = 0.08;
const JUMP_BUFFER = 0.12;
const CHARGE_SPEED = 7.5;
const INVULN_TIME = 1.6;
/** Bouncing chickens: gravity, first bounce speed and energy kept per bounce. */
const BOUNCE_GRAVITY = 26;
const BOUNCE_VELOCITY = 12;
const BOUNCE_KEEP = 0.72;
/** Sprinters line up this far behind the field, run forward, wait a moment, then dash. */
const SPRINT_START_Z = -32;
const SPRINT_APPROACH_SPEED = 20;
const SPRINT_WAIT = 0.45;
/** Keep rare chickens from stacking up. */
const GOLDEN_GAP = 6;
/** Seconds a landed (harmless) chicken takes to shrink and fade away. */
const FADE_TIME = 1;
const SPRINT_GAP = 4;

export type RunOptions = { seed: string; difficulty: Difficulty };

export type GameState = 'attract' | 'playing' | 'paused' | 'over';
export type { Theme };

export type SoundEvent =
	| { type: 'jump' }
	| { type: 'land' }
	| { type: 'cluck'; kind: ChickenKind; pan: number }
	| { type: 'crow'; pan: number }
	| { type: 'hit'; kind: ChickenKind; pan: number }
	| { type: 'golden'; pan: number }
	| { type: 'boing'; pan: number; strength: number }
	| { type: 'whistle'; pan: number }
	| { type: 'dash'; pan: number }
	| { type: 'gameover' };

export interface GameStats {
	score: number;
	timeMs: number;
	lives: number;
	dodged: number;
	golden: number;
}

export interface Popup {
	id: number;
	x: number;
	y: number;
	/** Points text such as "+15"; empty for hits, which the UI labels itself. */
	text: string;
	kind: 'points' | 'golden' | 'hit' | 'ko' | 'warn';
}

export interface GameCallbacks {
	onStats?(stats: GameStats): void;
	onState?(state: GameState): void;
	onGameOver?(stats: GameStats): void;
	onPopup?(popup: Popup): void;
	onSound?(event: SoundEvent): void;
}

type ChickenPhase = 'fall' | 'bounce' | 'approach' | 'sprint' | 'run' | 'charge' | 'kicked';

interface Chicken {
	type: ChickenType;
	rig: ChickenRig;
	pos: THREE.Vector3;
	vel: THREE.Vector3;
	age: number;
	seed: number;
	baseX: number;
	facing: 1 | -1;
	phase: ChickenPhase;
	spin: number;
	/** Drawn at spawn so a seed always plays out the same, whatever the player does. */
	runSpeed: number;
	drift: number;
	bouncesLeft: number;
	/** Seconds left before a sprinter dashes. */
	wait: number;
	squash: number;
	/** Seconds since it became harmless and started fading; its pooled see-through materials. */
	fade: number;
	fadeSet: FadeSet | null;
	shadowOff: boolean;
}

interface Particle {
	pos: THREE.Vector3;
	vel: THREE.Vector3;
	rot: THREE.Euler;
	spin: THREE.Vector3;
	life: number;
	maxLife: number;
	size: number;
	float: number;
	color: THREE.Color;
}

const MAX_PARTICLES = 220;
const KEYS_JUMP = new Set(['KeyW', 'ArrowUp', 'Space']);
const KEYS_DOWN = new Set(['KeyS', 'ArrowDown']);
const KEYS_LEFT = new Set(['KeyA', 'ArrowLeft']);
const KEYS_RIGHT = new Set(['KeyD', 'ArrowRight']);
const GAME_KEYS = new Set([...KEYS_JUMP, ...KEYS_DOWN, ...KEYS_LEFT, ...KEYS_RIGHT]);

const THEMES = {
	day: {
		hemiSky: 0xd6ecff,
		hemiGround: 0x5d8a35,
		hemi: 0.9,
		sun: 0xfff1d6,
		sunIntensity: 2.6,
		fog: 0xcfe9ff,
		env: 0.45,
		exposure: 1.05
	},
	night: {
		hemiSky: 0x2f3f74,
		hemiGround: 0x101a10,
		hemi: 0.55,
		sun: 0x9fb4ff,
		sunIntensity: 0.95,
		fog: 0x1f2c50,
		env: 0.18,
		exposure: 0.95
	}
} satisfies Record<Theme, unknown>;

export class ChickenGame {
	state: GameState = 'attract';

	private renderer: THREE.WebGLRenderer;
	private scene = new THREE.Scene();
	private camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.5, 900);
	private cameraBase = new THREE.Vector3();
	private cameraLook = new THREE.Vector3(0, FIELD_H * 0.45, 0);
	private scenery: Scenery;
	private player: PlayerRig;
	private chickens: Chicken[] = [];
	private particles: Particle[] = [];
	private particleMesh: THREE.InstancedMesh;
	private pmrem: THREE.PMREMGenerator;
	private envTexture: THREE.Texture;
	private resizeObserver: ResizeObserver;
	private raf = 0;
	private lastTime = 0;
	private clockTime = 0;
	private popupId = 0;

	// Input
	private keys = new Set<string>();
	private pointerX: number | null = null;
	private pointerJumpHeld = false;
	private jumpBuffer = 0;
	private coyote = 0;
	private grounded = true;
	private squash = 0;
	private raycaster = new THREE.Raycaster();
	private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

	// Run state
	private playerPos = new THREE.Vector3(0, PLAYER_MIN_Y, 0);
	private playerVel = new THREE.Vector3();
	/** Scratch objects reused every frame, so the game loop creates no garbage. */
	private playerCenter = new THREE.Vector3();
	private tmpMatrix = new THREE.Matrix4();
	private tmpQuat = new THREE.Quaternion();
	private tmpScale = new THREE.Vector3();
	private lastParticleCount = 0;
	/** Adaptive resolution: drops the render resolution on slow devices; never touches the game logic. */
	private pixelRatio = 1;
	private perfTime = 0;
	private perfFrames = 0;
	private runTime = 0;
	private spawnTimer = 0;
	/** Run time of the next spawn; scheduled ahead so frame rate never changes the rain. */
	private nextSpawnAt = 0;
	private lastGoldenAt = -Infinity;
	private lastSprintAt = -Infinity;
	private rng: () => number = Math.random;
	private settings: DifficultySettings = DIFFICULTIES.normal;
	private difficultyId: Difficulty = 'normal';
	private lives = 3;
	private dodged = 0;
	private golden = 0;
	private dodgePoints = 0;
	private invuln = 0;
	private shake = 0;
	private lastStatsEmit = 0;
	private hemi: THREE.HemisphereLight;
	private sun: THREE.DirectionalLight;

	constructor(
		private canvas: HTMLCanvasElement,
		private callbacks: GameCallbacks = {},
		theme: Theme = 'day'
	) {
		this.renderer = new THREE.WebGLRenderer({
			canvas,
			antialias: true,
			powerPreference: 'high-performance'
		});
		this.pixelRatio = Math.min(window.devicePixelRatio, 2);
		this.renderer.setPixelRatio(this.pixelRatio);
		this.renderer.outputColorSpace = THREE.SRGBColorSpace;
		this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this.renderer.toneMappingExposure = 1.05;
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

		this.pmrem = new THREE.PMREMGenerator(this.renderer);
		this.envTexture = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
		this.scene.environment = this.envTexture;
		this.scene.environmentIntensity = 0.45;
		this.scene.fog = new THREE.Fog(0xcfe9ff, 90, 260);

		const sunDir = new THREE.Vector3(-0.45, 0.9, 0.55).normalize();
		const hemi = (this.hemi = new THREE.HemisphereLight(0xd6ecff, 0x5d8a35, 0.9));
		const sun = (this.sun = new THREE.DirectionalLight(0xfff1d6, 2.6));
		sun.position
			.copy(sunDir)
			.multiplyScalar(60)
			.add(new THREE.Vector3(0, 6, 0));
		sun.target.position.set(0, 6, 0);
		sun.castShadow = true;
		sun.shadow.mapSize.set(2048, 2048);
		const sc = sun.shadow.camera;
		sc.left = -30;
		sc.right = 30;
		sc.top = 26;
		sc.bottom = -26;
		sc.near = 10;
		sc.far = 140;
		sun.shadow.bias = -0.0004;
		sun.shadow.normalBias = 0.02;
		sun.shadow.radius = 4;
		this.scene.add(hemi, sun, sun.target);

		this.scenery = createScenery(FIELD_W, sunDir);
		this.scene.add(this.scenery.group);
		this.setTheme(theme);

		this.player = createPlayer();
		this.scene.add(this.player.root);

		this.particleMesh = new THREE.InstancedMesh(
			new THREE.SphereGeometry(1, 10, 6),
			new THREE.MeshStandardMaterial({ roughness: 0.8 }),
			MAX_PARTICLES
		);
		this.particleMesh.frustumCulled = false;
		this.particleMesh.castShadow = true;
		const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
		const white = new THREE.Color(0xffffff);
		for (let i = 0; i < MAX_PARTICLES; i++) {
			this.particleMesh.setMatrixAt(i, hidden);
			this.particleMesh.setColorAt(i, white);
		}
		this.scene.add(this.particleMesh);

		this.resizeObserver = new ResizeObserver(() => this.resize());
		this.resizeObserver.observe(canvas.parentElement ?? canvas);
		this.resize();

		window.addEventListener('keydown', this.onKeyDown);
		window.addEventListener('keyup', this.onKeyUp);
		window.addEventListener('blur', this.onBlur);
		document.addEventListener('visibilitychange', this.onVisibility);
		canvas.addEventListener('pointermove', this.onPointer);
		canvas.addEventListener('pointerdown', this.onPointerDown);
		window.addEventListener('pointerup', this.onPointerUp);
		canvas.addEventListener('pointerleave', this.onPointerLeave);

		this.resetPlayer();
		this.warmUpShaders();
		this.lastTime = performance.now();
		this.raf = requestAnimationFrame(this.frame);
	}

	/** Begin a fresh run. The same seed and difficulty always drop the same chickens. */
	start({ seed, difficulty }: RunOptions) {
		for (let i = this.chickens.length - 1; i >= 0; i--) this.removeChicken(i);
		this.rng = seededRandom(`${difficulty}:${seed}`);
		this.settings = DIFFICULTIES[difficulty];
		this.difficultyId = difficulty;
		this.runTime = 0;
		this.nextSpawnAt = 0.6;
		this.lastGoldenAt = -Infinity;
		this.lastSprintAt = -Infinity;
		this.lives = this.settings.lives;
		this.dodged = 0;
		this.golden = 0;
		this.dodgePoints = 0;
		this.invuln = 0;
		this.resetPlayer();
		this.setState('playing');
		this.emitStats();
	}

	setPaused(paused: boolean) {
		if (paused && this.state === 'playing') this.setState('paused');
		else if (!paused && this.state === 'paused') {
			this.lastTime = performance.now();
			this.setState('playing');
		}
	}

	/** Day scene for light mode, night scene for dark mode. */
	setTheme(theme: Theme) {
		const c = THEMES[theme];
		this.hemi.color.set(c.hemiSky);
		this.hemi.groundColor.set(c.hemiGround);
		this.hemi.intensity = c.hemi;
		this.sun.color.set(c.sun);
		this.sun.intensity = c.sunIntensity;
		(this.scene.fog as THREE.Fog).color.set(c.fog);
		this.scene.environmentIntensity = c.env;
		this.renderer.toneMappingExposure = c.exposure;
		this.scenery.setTheme(theme);
	}

	get stats(): GameStats {
		return {
			score: this.score,
			timeMs: Math.round(this.runTime * 1000),
			lives: this.lives,
			dodged: this.dodged,
			golden: this.golden
		};
	}

	private get score() {
		return (
			Math.floor(this.runTime * POINTS_PER_SECOND * this.settings.scoreMul) +
			this.dodgePoints +
			this.golden * pointsFor(GOLDEN_POINTS, this.difficultyId)
		);
	}

	destroy() {
		cancelAnimationFrame(this.raf);
		this.resizeObserver.disconnect();
		window.removeEventListener('keydown', this.onKeyDown);
		window.removeEventListener('keyup', this.onKeyUp);
		window.removeEventListener('blur', this.onBlur);
		document.removeEventListener('visibilitychange', this.onVisibility);
		this.canvas.removeEventListener('pointermove', this.onPointer);
		this.canvas.removeEventListener('pointerdown', this.onPointerDown);
		window.removeEventListener('pointerup', this.onPointerUp);
		this.canvas.removeEventListener('pointerleave', this.onPointerLeave);

		const geos = new Set<THREE.BufferGeometry>();
		const mats = new Set<THREE.Material>();
		this.scene.traverse((o) => {
			if (o instanceof THREE.Mesh) {
				const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;
				geos.add(mesh.geometry);
				for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mats.add(m);
			}
		});
		// Chicken geometries are shared module-wide and reused on the next mount.
		for (const g of geos) if (!g.userData.shared) g.dispose();
		for (const m of mats) m.dispose();
		disposeChickenTemplates();
		this.envTexture.dispose();
		this.pmrem.dispose();
		this.renderer.dispose();
	}

	// ---------------------------------------------------------------- setup

	private setState(state: GameState) {
		this.state = state;
		this.callbacks.onState?.(state);
	}

	private resetPlayer() {
		this.playerPos.set(0, PLAYER_MIN_Y, 0);
		this.playerVel.set(0, 0, 0);
		this.pointerX = null;
		this.pointerJumpHeld = false;
		this.jumpBuffer = 0;
		this.grounded = true;
		this.keys.clear();
		this.player.root.rotation.set(0, 0, 0);
		this.player.root.visible = true;
	}

	private resize() {
		const el = this.canvas.parentElement ?? this.canvas;
		const w = Math.max(1, el.clientWidth);
		const h = Math.max(1, el.clientHeight);
		this.renderer.setSize(w, h, false);
		const cam = this.camera;
		cam.aspect = w / h;

		// Fit the whole playfield (plus a margin) regardless of aspect ratio.
		const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
		const distV = (FIELD_H / 2 + 2.2) / tanV;
		// Keep the hay bales that end the path in view too.
		const distH = (FIELD_W / 2 + 2.2) / (tanV * cam.aspect);
		const dist = Math.max(distV, distH);
		this.cameraBase.set(0, FIELD_H * 0.5 + 2.4, dist);
		cam.position.copy(this.cameraBase);
		cam.lookAt(this.cameraLook);
		cam.updateProjectionMatrix();
	}

	// ---------------------------------------------------------------- input

	private onKeyDown = (e: KeyboardEvent) => {
		const target = e.target as HTMLElement | null;
		if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName)) return;
		if (GAME_KEYS.has(e.code) && this.state === 'playing') {
			e.preventDefault();
			this.keys.add(e.code);
			// The key press that starts a run should not also make the farmer jump.
			if (KEYS_JUMP.has(e.code) && !e.repeat && this.runTime > 0) this.jumpBuffer = JUMP_BUFFER;
			if (!KEYS_JUMP.has(e.code)) this.pointerX = null;
		}
		if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
			if (this.state === 'playing') this.setPaused(true);
			else if (this.state === 'paused') this.setPaused(false);
		}
	};

	private onKeyUp = (e: KeyboardEvent) => {
		this.keys.delete(e.code);
		if (KEYS_JUMP.has(e.code)) this.cutJump();
	};

	private onBlur = () => {
		this.keys.clear();
		this.setPaused(true);
	};

	private onVisibility = () => {
		if (document.hidden) this.setPaused(true);
	};

	private pointerToWorldX(e: PointerEvent): number | null {
		const rect = this.canvas.getBoundingClientRect();
		const ndc = new THREE.Vector2(
			((e.clientX - rect.left) / rect.width) * 2 - 1,
			-((e.clientY - rect.top) / rect.height) * 2 + 1
		);
		this.raycaster.setFromCamera(ndc, this.camera);
		const hit = new THREE.Vector3();
		return this.raycaster.ray.intersectPlane(this.plane, hit) ? hit.x : null;
	}

	private onPointer = (e: PointerEvent) => {
		if (this.state !== 'playing') return;
		this.pointerX = this.pointerToWorldX(e);
	};

	private onPointerDown = (e: PointerEvent) => {
		if (this.state !== 'playing') return;
		this.pointerX = this.pointerToWorldX(e);
		this.pointerJumpHeld = true;
		this.jumpBuffer = JUMP_BUFFER;
	};

	private onPointerUp = () => {
		if (!this.pointerJumpHeld) return;
		this.pointerJumpHeld = false;
		this.cutJump();
	};

	private onPointerLeave = () => {
		this.pointerX = null;
	};

	/** Short hop: letting go of jump while rising cuts the jump short. */
	private cutJump() {
		if (this.anyKey(KEYS_JUMP) || this.pointerJumpHeld) return;
		if (this.playerVel.y > 0) this.playerVel.y *= JUMP_CUT;
	}

	// ---------------------------------------------------------------- loop

	private frame = (now: number) => {
		this.raf = requestAnimationFrame(this.frame);
		const raw = (now - this.lastTime) / 1000;
		const dt = Math.min(raw, 1 / 30);
		this.lastTime = now;
		if (this.state === 'playing') this.trackPerformance(raw);
		if (this.state === 'paused') {
			this.renderer.render(this.scene, this.camera);
			return;
		}
		this.clockTime += dt;
		this.update(dt);
		this.renderer.render(this.scene, this.camera);
	};

	/**
	 * Averages frame times over 2-second windows while playing. When the game runs slower
	 * than about 45 fps, render at a lower resolution (2 → 1.5 → 1.25 → 1).
	 */
	private trackPerformance(raw: number) {
		if (raw > 0.25 || document.hidden) return; // tab switches and hitches are not "slow"
		this.perfTime += raw;
		this.perfFrames++;
		if (this.perfTime < 2) return;
		const avg = this.perfTime / this.perfFrames;
		this.perfTime = 0;
		this.perfFrames = 0;
		if (avg < 1 / 45 || this.pixelRatio <= 1) return;
		this.pixelRatio = this.pixelRatio > 1.5 ? 1.5 : this.pixelRatio > 1.25 ? 1.25 : 1;
		this.renderer.setPixelRatio(this.pixelRatio);
		this.resize();
	}

	private update(dt: number) {
		const playing = this.state === 'playing';
		if (playing) this.runTime += dt;

		this.scenery.update(dt);
		this.updateSpawning(dt);
		this.updatePlayer(dt);
		this.updateChickens(dt);
		this.updateParticles(dt);
		this.updateCamera(dt);

		if (playing && this.clockTime - this.lastStatsEmit > 0.1) this.emitStats();
	}

	private emitStats() {
		this.lastStatsEmit = this.clockTime;
		this.callbacks.onStats?.(this.stats);
	}

	// ---------------------------------------------------------------- spawning

	/** How hard the game is at run time `t`: speeds up and spawns faster as time goes on. */
	private difficulty(t = this.state === 'playing' ? this.runTime : 0) {
		const d = this.settings;
		const ramp = t * d.ramp;
		return {
			speed: Math.min(2.1, 1 + ramp / 100) * d.speed,
			interval: Math.max(
				MIN_SPAWN_INTERVAL * d.interval,
				(SPAWN_SCALE / (1 + ramp / 30)) * d.interval
			)
		};
	}

	private updateSpawning(dt: number) {
		if (this.state === 'over') return;

		if (this.state === 'attract') {
			// The background show is not part of any seed.
			this.spawnTimer -= dt;
			if (this.spawnTimer > 0) return;
			this.spawnTimer = 0.7 * SPAWN_SCALE * (0.75 + Math.random() * 0.5);
			this.spawn(this.pickKind(this.clockTime, true, Math.random), Math.random, this.clockTime);
			return;
		}
		if (this.state !== 'playing') return;

		// Every random choice comes from the run's seeded generator, in spawn order.
		while (this.runTime >= this.nextSpawnAt) {
			const at = this.nextSpawnAt;
			this.spawn(this.pickKind(at, false, this.rng), this.rng, at);
			const { interval } = this.difficulty(at);
			this.nextSpawnAt += Math.max(
				MIN_SPAWN_INTERVAL * this.settings.interval,
				interval * (0.75 + this.rng() * 0.5)
			);
		}
	}

	private pickKind(at: number, attract: boolean, rand: () => number): ChickenKind {
		const t = attract ? Infinity : at;
		const pool = Object.values(CHICKEN_TYPES).filter(
			(c) =>
				c.unlockAt <= t &&
				!(c.bonus && (attract || at - this.lastGoldenAt < GOLDEN_GAP)) &&
				!(c.behaviour === 'sprint' && at - this.lastSprintAt < SPRINT_GAP)
		);
		const total = pool.reduce((s, c) => s + c.weight, 0);
		let r = rand() * total;
		for (const c of pool) {
			r -= c.weight;
			if (r <= 0) return c.kind;
		}
		return 'hen';
	}

	private spawn(kind: ChickenKind, rand: () => number, at: number) {
		const type = CHICKEN_TYPES[kind];
		const rig = createChicken(kind);
		const { speed } = this.difficulty(at);
		// Always draw the same numbers in the same order, whatever the type.
		const r1 = rand();
		const r2 = rand();
		const r3 = rand();
		const r4 = rand();
		const r5 = rand();

		const c: Chicken = {
			type,
			rig,
			pos: new THREE.Vector3(),
			vel: new THREE.Vector3(),
			age: 0,
			seed: r2 * 100,
			baseX: 0,
			facing: r3 < 0.5 ? 1 : -1,
			phase: 'fall',
			spin: 0,
			runSpeed: 4 + r4 * 2,
			drift: (r5 < 0.5 ? -1 : 1) * (1.6 + r4 * 2.2),
			bouncesLeft: type.bounces ?? 0,
			wait: SPRINT_WAIT,
			squash: 0,
			fade: 0,
			fadeSet: null,
			shadowOff: false
		};

		if (type.behaviour === 'sprint') {
			// Appears small in the distance on one side, as a warning.
			const side = r1 < 0.5 ? -1 : 1;
			c.pos.set(side * (FIELD_W / 2 + 2.2), 0.75 * type.scale, SPRINT_START_Z);
			c.facing = side > 0 ? -1 : 1;
			c.phase = 'approach';
			this.lastSprintAt = at;
			this.callbacks.onSound?.({ type: 'whistle', pan: side * 0.8 });
			this.popup(c.pos, '!', 'warn');
		} else {
			const margin = 1.2 + (type.behaviour === 'zigzag' ? 2.2 : 0);
			const x = (r1 * 2 - 1) * (FIELD_W / 2 - margin);
			c.pos.set(x, SPAWN_Y, 0);
			c.baseX = x;
			c.vel.set(0, -type.speed * speed, 0);
			if (type.bonus) this.lastGoldenAt = at;
		}

		rig.root.position.copy(c.pos);
		this.scene.add(rig.root);
		this.chickens.push(c);
	}

	// ---------------------------------------------------------------- player

	private updatePlayer(dt: number) {
		const p = this.player;
		const playing = this.state === 'playing';
		const over = this.state === 'over';

		// Horizontal: keyboard wins, otherwise follow the pointer.
		let targetVx = 0;
		if (playing) {
			const dir = (this.anyKey(KEYS_RIGHT) ? 1 : 0) - (this.anyKey(KEYS_LEFT) ? 1 : 0);
			if (dir !== 0) {
				targetVx = dir * PLAYER_SPEED;
			} else if (this.pointerX !== null) {
				const dx = this.pointerX - this.playerPos.x;
				targetVx =
					Math.abs(dx) < 0.05 ? 0 : THREE.MathUtils.clamp(dx * 9, -PLAYER_SPEED, PLAYER_SPEED);
			}
		}
		const control = over ? 3 : this.grounded ? 16 : 7;
		this.playerVel.x += (targetVx - this.playerVel.x) * (1 - Math.exp(-dt * control));

		// Vertical: constant gravity, holding down drops faster.
		const down = playing && this.anyKey(KEYS_DOWN) && !this.grounded;
		this.playerVel.y -= GRAVITY * (down ? FAST_FALL : 1) * dt;

		this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
		this.coyote = this.grounded ? COYOTE_TIME : Math.max(0, this.coyote - dt);
		if (playing && this.jumpBuffer > 0 && this.coyote > 0) {
			this.playerVel.y = JUMP_VELOCITY;
			this.jumpBuffer = 0;
			this.coyote = 0;
			this.grounded = false;
			this.squash = -0.18;
			this.callbacks.onSound?.({ type: 'jump' });
			// A jump started and released within one frame still gets cut.
			this.cutJump();
		}

		this.playerPos.addScaledVector(this.playerVel, dt);

		const minY = over ? PLAYER_MIN_Y - 0.35 : PLAYER_MIN_Y;
		const halfW = FIELD_W / 2 - 0.7;
		if (this.playerPos.x < -halfW || this.playerPos.x > halfW) {
			this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -halfW, halfW);
			this.playerVel.x = 0;
		}
		if (this.playerPos.y <= minY) {
			if (!this.grounded && this.playerVel.y < -4) {
				this.squash = Math.min(0.28, -this.playerVel.y * 0.015);
				if (!over) this.callbacks.onSound?.({ type: 'land' });
			}
			this.playerPos.y = minY;
			this.playerVel.y = 0;
			this.grounded = true;
		} else {
			this.grounded = false;
		}

		// Animation.
		const t = this.clockTime;
		const airborne = !this.grounded;
		const speedX = Math.abs(this.playerVel.x);
		const idleBob = this.state === 'attract' ? Math.abs(Math.sin(t * 2.2)) * 0.06 : 0;
		p.root.position.set(this.playerPos.x, this.playerPos.y + idleBob, this.playerPos.z);

		if (over) {
			p.root.rotation.z = THREE.MathUtils.lerp(
				p.root.rotation.z,
				Math.PI / 2,
				1 - Math.exp(-dt * 6)
			);
		} else {
			p.body.rotation.z = THREE.MathUtils.clamp(-this.playerVel.x * 0.025, -0.3, 0.3);
			p.body.rotation.y = THREE.MathUtils.clamp(this.playerVel.x * 0.03, -0.5, 0.5);
		}

		// Squash and stretch around the feet.
		this.squash *= Math.exp(-dt * 10);
		const stretch = airborne ? THREE.MathUtils.clamp(this.playerVel.y * 0.012, -0.08, 0.12) : 0;
		const sy = 1 - this.squash + stretch;
		p.body.scale.set(1 + (1 - sy) * 0.6, sy, 1 + (1 - sy) * 0.6);
		p.body.position.y = -(1 - sy) * 0.8;

		const stride = !airborne && speedX > 0.5 ? Math.sin(t * 16) * Math.min(1, speedX / 8) * 0.7 : 0;
		const tuck = airborne ? 0.55 : 0;
		p.legL.rotation.x = stride - tuck;
		p.legR.rotation.x = -stride - tuck * 0.5;
		p.armL.rotation.x = -stride * 0.8;
		p.armR.rotation.x = stride * 0.8;
		const armsUp = airborne ? 1.6 : 0.35;
		const ease = 1 - Math.exp(-dt * 12);
		p.armL.rotation.z = THREE.MathUtils.lerp(p.armL.rotation.z, -armsUp, ease);
		p.armR.rotation.z = THREE.MathUtils.lerp(p.armR.rotation.z, armsUp, ease);

		// Blink while invulnerable.
		if (this.invuln > 0) {
			this.invuln -= dt;
			p.root.visible = this.invuln <= 0 || Math.floor(this.invuln * 14) % 2 === 0;
		} else {
			p.root.visible = true;
		}
	}

	private anyKey(set: Set<string>) {
		for (const k of set) if (this.keys.has(k)) return true;
		return false;
	}

	// ---------------------------------------------------------------- chickens

	private updateChickens(dt: number) {
		const playing = this.state === 'playing';
		const { speed } = this.difficulty();
		const playerCenter = this.playerCenter.set(this.playerPos.x, this.playerPos.y + 0.15, 0);

		for (let i = this.chickens.length - 1; i >= 0; i--) {
			const c = this.chickens[i];
			const { type, rig, pos, vel } = c;
			const s = type.scale;
			c.age += dt;
			const t = c.age + c.seed;
			let remove = false;

			if (c.phase === 'fall') {
				switch (type.behaviour) {
					case 'wobble':
						pos.x += Math.sin(t * 7) * 2.4 * dt;
						break;
					case 'zigzag':
						pos.x = c.baseX + Math.sin(c.age * 1.6 + c.seed) * 2.2;
						break;
					case 'dive':
						if (c.age > 0.7) vel.y -= type.accel * speed * dt;
						break;
				}
				pos.addScaledVector(vel, dt);

				const flap = type.behaviour === 'zigzag' ? 5 : type.behaviour === 'dive' ? 22 : 13;
				const wing = 0.35 + Math.sin(t * flap) * 0.75;
				rig.wingL.rotation.x = wing;
				rig.wingR.rotation.x = -wing;
				rig.legs.rotation.z = Math.sin(t * 5) * 0.25;
				rig.head.rotation.z = Math.sin(t * 3) * 0.15;
				const diving = type.behaviour === 'dive' && c.age > 0.7;
				const tilt = diving ? -0.9 : Math.sin(t * 2) * 0.25;
				rig.root.rotation.set(
					Math.sin(t * 1.3) * 0.15,
					c.facing > 0 ? -0.5 : Math.PI + 0.5,
					c.facing > 0 ? tilt : -tilt
				);

				// Collision with the player.
				if (playing && this.lives > 0) {
					const r = type.radius * s + PLAYER_RADIUS;
					if (pos.distanceToSquared(playerCenter) < r * r) {
						if (type.bonus) {
							this.catchGolden(c);
							remove = true;
						} else if (this.invuln <= 0) {
							this.hitPlayer(c);
						}
					}
				}

				// Reached the ground: bouncers spring back up, everyone else has landed.
				const groundY = 0.75 * s;
				if (c.phase === 'fall' && pos.y <= groundY) {
					pos.y = groundY;
					if (type.behaviour === 'bounce' && c.bouncesLeft > 0) {
						c.phase = 'bounce';
						vel.set(c.drift, BOUNCE_VELOCITY * Math.sqrt(this.settings.speed), 0);
						this.boing(c);
					} else {
						this.land(c, speed);
					}
				}
			} else if (c.phase === 'bounce') {
				vel.y -= BOUNCE_GRAVITY * this.settings.speed * dt;
				pos.addScaledVector(vel, dt);
				const wall = FIELD_W / 2 - 0.8;
				if (Math.abs(pos.x) > wall) {
					pos.x = Math.sign(pos.x) * wall;
					vel.x = -vel.x;
				}
				c.facing = vel.x > 0 ? 1 : -1;
				rig.root.rotation.set(0, c.facing > 0 ? -0.35 : Math.PI + 0.35, vel.y * 0.03 * c.facing);
				rig.wingL.rotation.x = 0.4 + Math.sin(t * 18) * 0.6;
				rig.wingR.rotation.x = -rig.wingL.rotation.x;
				rig.legs.rotation.z = vel.y > 0 ? -0.4 : 0.3;

				if (playing && this.lives > 0 && this.invuln <= 0) {
					const r = type.radius * s + PLAYER_RADIUS;
					if (pos.distanceToSquared(playerCenter) < r * r) this.hitPlayer(c);
				}

				const groundY = 0.75 * s;
				if (c.phase === 'bounce' && pos.y <= groundY && vel.y < 0) {
					pos.y = groundY;
					c.bouncesLeft--;
					if (c.bouncesLeft > 0) {
						vel.y = -vel.y * BOUNCE_KEEP;
						vel.x *= 0.85;
						this.boing(c);
					} else {
						c.squash = 0.3;
						this.land(c, speed);
					}
				}
			} else if (c.phase === 'approach') {
				// Running towards the camera from far behind the field.
				pos.z = Math.min(0, pos.z + SPRINT_APPROACH_SPEED * dt);
				pos.y = 0.75 * s + Math.abs(Math.sin(t * 16)) * 0.15 * s;
				rig.root.rotation.set(0, -Math.PI / 2, -0.15);
				rig.legs.rotation.z = Math.sin(t * 22) * 0.7;
				rig.wingL.rotation.x = 0.3 + Math.sin(t * 20) * 0.3;
				rig.wingR.rotation.x = -rig.wingL.rotation.x;
				if (pos.z >= 0) c.phase = 'sprint';
			} else if (c.phase === 'sprint') {
				if (c.wait > 0) {
					// Scratching at the starting line, facing across the field.
					c.wait -= dt;
					pos.y = 0.75 * s;
					rig.root.rotation.set(0, c.facing > 0 ? 0 : Math.PI, -0.3);
					rig.legs.rotation.z = Math.sin(t * 30) * 0.9;
					rig.head.rotation.z = -0.35;
					if (Math.random() < dt * 12) this.puff(pos.clone().setY(0.1), 0xd8c7a3, 1, 0.4);
					if (c.wait <= 0) {
						vel.set(c.facing * type.speed * Math.sqrt(speed), 0, 0);
						this.callbacks.onSound?.({ type: 'dash', pan: pos.x / (FIELD_W / 2) });
					}
				} else {
					pos.x += vel.x * dt;
					pos.y = 0.75 * s + Math.abs(Math.sin(t * 24)) * 0.1 * s;
					rig.root.rotation.set(0, c.facing > 0 ? 0 : Math.PI, -0.4);
					rig.legs.rotation.z = Math.sin(t * 34) * 0.9;
					rig.wingL.rotation.x = 0.9 + Math.sin(t * 30) * 0.3;
					rig.wingR.rotation.x = -rig.wingL.rotation.x;
					rig.head.rotation.z = -0.45;
					if (Math.random() < dt * 14) this.puff(pos.clone().setY(0.1), 0xd8c7a3, 1, 0.3);

					// Low and fast: jump over it, just like a charging rooster.
					if (playing && this.lives > 0 && this.invuln <= 0) {
						const r = type.radius * s * 0.8 + PLAYER_RADIUS;
						if (pos.distanceToSquared(playerCenter) < r * r) this.hitPlayer(c);
					}
					if (Math.abs(pos.x) > FIELD_W / 2 + 3) {
						if (c.phase === 'sprint') this.award(c);
						remove = true;
					}
				}
			} else if (c.phase === 'charge') {
				pos.x += vel.x * dt;
				pos.y = 0.75 * s + Math.abs(Math.sin(t * 16)) * 0.12 * s;
				rig.root.rotation.set(0, c.facing > 0 ? 0 : Math.PI, -0.22 + Math.sin(t * 16) * 0.06);
				rig.legs.rotation.z = Math.sin(t * 24) * 0.8;
				rig.wingL.rotation.x = 0.6 + Math.sin(t * 26) * 0.5;
				rig.wingR.rotation.x = -rig.wingL.rotation.x;
				rig.head.rotation.z = -0.3;
				if (Math.random() < dt * 6) this.puff(pos.clone().setY(0.1), 0xd8c7a3, 1, 0.3);

				// A charging rooster is a bit smaller to hit than to look at, to keep jumps fair.
				if (playing && this.lives > 0 && this.invuln <= 0) {
					const r = type.radius * s * 0.8 + PLAYER_RADIUS;
					if (pos.distanceToSquared(playerCenter) < r * r) this.hitPlayer(c);
				}
				if (Math.abs(pos.x) > FIELD_W / 2 + 6) remove = true;
			} else if (c.phase === 'run') {
				pos.addScaledVector(vel, dt);
				if (pos.z < -1.6) {
					pos.z = -1.6;
					vel.z = 0;
				}
				pos.y = 0.75 * s + Math.abs(Math.sin(t * 14)) * 0.18 * s;
				rig.root.rotation.set(0, c.facing > 0 ? 0 : Math.PI, Math.sin(t * 14) * 0.08);
				rig.legs.rotation.z = Math.sin(t * 18) * 0.6;
				rig.wingL.rotation.x = 0.2 + Math.sin(t * 20) * 0.25;
				rig.wingR.rotation.x = -rig.wingL.rotation.x;
				rig.head.rotation.z = Math.sin(t * 14) * 0.2;
				// Harmless now: shrink and fade out while it waddles off.
				c.fade += dt;
				const k = Math.min(1, c.fade / FADE_TIME);
				if (c.fadeSet) for (const m of c.fadeSet.values()) m.opacity = 1 - k * k;
				if (k > 0.5 && !c.shadowOff) {
					c.shadowOff = true;
					rig.root.traverse((o) => (o.castShadow = false));
				}
				if (k >= 1 || Math.abs(pos.x) > FIELD_W / 2 + 8) remove = true;
			} else {
				// Kicked: tumbling away under gravity.
				vel.y -= 22 * dt;
				pos.addScaledVector(vel, dt);
				rig.root.rotation.z += c.spin * dt;
				rig.root.rotation.x += c.spin * 0.4 * dt;
				rig.wingL.rotation.x = 0.4 + Math.sin(t * 30) * 0.9;
				rig.wingR.rotation.x = -rig.wingL.rotation.x;
				if (pos.y < -4 || Math.abs(pos.x) > FIELD_W) remove = true;
			}

			rig.root.position.copy(pos);
			if (c.squash > 0.01 || type.behaviour === 'bounce' || c.fadeSet) {
				c.squash *= Math.exp(-dt * 9);
				const b = s * (c.fadeSet ? 1 - 0.6 * Math.min(1, c.fade / FADE_TIME) : 1);
				rig.root.scale.set(b * (1 + c.squash * 0.6), b * (1 - c.squash), b * (1 + c.squash * 0.6));
			}
			if (remove) this.removeChicken(i);
		}
	}

	/** Touchdown: roosters start charging, everyone else wanders off and the player scores. */
	private land(c: Chicken, speed: number) {
		const { pos, vel, type } = c;
		const pan = pos.x / (FIELD_W / 2);
		if (type.charges && this.state !== 'over') {
			c.phase = 'charge';
			c.facing = this.playerPos.x >= pos.x ? 1 : -1;
			vel.set(c.facing * CHARGE_SPEED * Math.sqrt(speed), 0, 0);
			this.callbacks.onSound?.({ type: 'crow', pan });
		} else {
			c.phase = 'run';
			this.startFade(c);
			c.facing = pos.x < 0 ? -1 : 1;
			vel.set(c.facing * c.runSpeed, 0, -2.5);
			if (this.state === 'playing') {
				this.callbacks.onSound?.({ type: 'cluck', kind: type.kind, pan });
			}
		}
		this.puff(pos, 0xd8c7a3, 6);
		this.award(c);
	}

	/** Swaps in pooled transparent copies of the chicken's materials so it can fade. */
	private startFade(c: Chicken) {
		c.fade = 0;
		c.fadeSet = acquireFadeSet(c.type.kind);
		applyFadeSet(c.rig, c.fadeSet);
	}

	private removeChicken(i: number) {
		const c = this.chickens[i];
		this.scene.remove(c.rig.root);
		if (c.fadeSet) releaseFadeSet(c.type.kind, c.fadeSet);
		this.chickens.splice(i, 1);
	}

	/**
	 * Compiles every chicken shader (solid and fading) up front, while the loading screen is
	 * still showing, so the first bouncer or the first fade never stalls a frame mid-run.
	 */
	private warmUpShaders() {
		const holder = new THREE.Group();
		const sets: [ChickenKind, FadeSet][] = [];
		for (const kind of Object.keys(CHICKEN_TYPES) as ChickenKind[]) {
			const solid = createChicken(kind);
			const faded = createChicken(kind);
			const set = acquireFadeSet(kind);
			applyFadeSet(faded, set);
			sets.push([kind, set]);
			holder.add(solid.root, faded.root);
		}
		this.scene.add(holder);
		this.renderer.compile(this.scene, this.camera);
		this.scene.remove(holder);
		for (const [kind, set] of sets) releaseFadeSet(kind, set);
	}

	/** Points for a chicken that got past the player. */
	private award(c: Chicken) {
		if (this.state !== 'playing' || c.type.bonus) return;
		this.dodged++;
		const pts = pointsFor(c.type.points, this.difficultyId);
		this.dodgePoints += pts;
		this.popup(c.pos, `+${pts}`, 'points');
	}

	private boing(c: Chicken) {
		c.squash = 0.4;
		this.puff(c.pos, 0xd8c7a3, 3, 0.4);
		this.callbacks.onSound?.({
			type: 'boing',
			pan: c.pos.x / (FIELD_W / 2),
			strength: c.bouncesLeft / (c.type.bounces ?? 1)
		});
	}

	private hitPlayer(c: Chicken) {
		this.lives--;
		this.invuln = INVULN_TIME;
		this.shake = 0.6;
		c.phase = 'kicked';
		const away = Math.sign(c.pos.x - this.playerPos.x) || 1;
		c.vel.set(away * (7 + Math.random() * 3), 9, 2);
		c.spin = away * (8 + Math.random() * 6);
		const look = CHICKEN_TYPES[c.type.kind];
		this.puff(c.pos, new THREE.Color(look.swatch).getHex(), 26, 1.2);
		this.popup(c.pos, '', this.lives > 0 ? 'hit' : 'ko');
		this.callbacks.onSound?.({ type: 'hit', kind: c.type.kind, pan: c.pos.x / (FIELD_W / 2) });
		// Knock the farmer back a little.
		this.playerVel.x -= away * 6;
		this.emitStats();

		if (this.lives <= 0) {
			this.setState('over');
			this.playerVel.y = Math.max(this.playerVel.y, 6);
			this.invuln = 0;
			this.callbacks.onSound?.({ type: 'gameover' });
			const stats = this.stats;
			this.callbacks.onStats?.(stats);
			this.callbacks.onGameOver?.(stats);
		}
	}

	private catchGolden(c: Chicken) {
		this.golden++;
		this.scene.remove(c.rig.root);
		this.puff(c.pos, 0xffd23f, 30, 1.4);
		this.popup(c.pos, `+${pointsFor(GOLDEN_POINTS, this.difficultyId)}`, 'golden');
		this.callbacks.onSound?.({ type: 'golden', pan: c.pos.x / (FIELD_W / 2) });
		this.emitStats();
	}

	// ---------------------------------------------------------------- effects

	private puff(at: THREE.Vector3, color: number, count: number, force = 0.5) {
		const col = new THREE.Color(color);
		for (let n = 0; n < count; n++) {
			// Recycle the oldest particle when the pool is full.
			if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
			const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5)
				.normalize()
				.multiplyScalar((3 + Math.random() * 5) * force);
			const life = 0.8 + Math.random() * 0.9;
			this.particles.push({
				pos: at.clone().add(new THREE.Vector3(0, 0.1, 0.3)),
				vel: dir,
				rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
				spin: new THREE.Vector3(
					Math.random() - 0.5,
					Math.random() - 0.5,
					Math.random() - 0.5
				).multiplyScalar(12),
				life,
				maxLife: life,
				size: 0.06 + Math.random() * 0.06,
				float: 0.6 + Math.random() * 0.6,
				color: col.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.12)
			});
		}
	}

	private updateParticles(dt: number) {
		const m = this.tmpMatrix;
		const q = this.tmpQuat;
		const s = this.tmpScale;
		const drag = Math.exp(-dt * 2.5);

		// Drop dead particles in place (no new array each frame).
		let alive = 0;
		for (const p of this.particles) if ((p.life -= dt) > 0) this.particles[alive++] = p;
		this.particles.length = alive;

		// Only live particles are drawn; nothing to upload when there were none before either.
		this.particleMesh.count = alive;
		if (alive === 0 && this.lastParticleCount === 0) return;
		this.lastParticleCount = alive;

		for (let i = 0; i < alive; i++) {
			const p = this.particles[i];
			p.vel.multiplyScalar(drag);
			p.vel.y -= 3.5 * p.float * dt;
			p.pos.addScaledVector(p.vel, dt);
			p.rot.x += p.spin.x * dt;
			p.rot.y += p.spin.y * dt;
			p.rot.z += p.spin.z * dt;
			const k = Math.min(1, p.life / p.maxLife / 0.3);
			s.set(p.size * 1.8, p.size * 0.35, p.size).multiplyScalar(k);
			m.compose(p.pos, q.setFromEuler(p.rot), s);
			this.particleMesh.setMatrixAt(i, m);
			this.particleMesh.setColorAt(i, p.color);
		}
		this.particleMesh.instanceMatrix.needsUpdate = true;
		if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
	}

	private popup(at: THREE.Vector3, text: string, kind: Popup['kind']) {
		if (!this.callbacks.onPopup) return;
		const v = at.clone().project(this.camera);
		const rect = this.canvas.getBoundingClientRect();
		this.callbacks.onPopup({
			id: ++this.popupId,
			x: ((v.x + 1) / 2) * rect.width,
			y: ((1 - v.y) / 2) * rect.height,
			text,
			kind
		});
	}

	private updateCamera(dt: number) {
		const cam = this.camera;
		this.shake = Math.max(0, this.shake - dt * 1.6);
		const k = this.shake * this.shake;
		// Gentle drift towards the player for a bit of parallax.
		const driftX = this.playerPos.x * 0.04;
		cam.position.set(
			this.cameraBase.x + driftX + (Math.random() - 0.5) * k,
			this.cameraBase.y + (Math.random() - 0.5) * k,
			this.cameraBase.z
		);
		cam.lookAt(this.cameraLook.x + driftX * 0.5, this.cameraLook.y, this.cameraLook.z);
	}
}
