import * as THREE from 'three';

export type ChickenKind =
	| 'hen'
	| 'brown'
	| 'chick'
	| 'rooster'
	| 'bouncer'
	| 'sprinter'
	| 'silkie'
	| 'diver'
	| 'plof'
	| 'rhode'
	| 'golden';

/**
 * - fall / zigzag / dive / wobble: drop from the sky.
 * - bounce: drops, then bounces a few times before it settles.
 * - sprint: shows up far behind the field, then dashes across the ground.
 */
export type Behaviour = 'fall' | 'zigzag' | 'dive' | 'wobble' | 'bounce' | 'sprint';

export interface ChickenType {
	kind: ChickenKind;
	/** Visual scale; also scales the hit radius. */
	scale: number;
	/** Hit radius at scale 1, in world units. */
	radius: number;
	/** Starting fall speed in units/second. */
	speed: number;
	/** Extra downward acceleration (units/s²), for divers. */
	accel: number;
	behaviour: Behaviour;
	/** Points for letting it land safely. */
	points: number;
	/** Golden chickens are caught, not dodged. */
	bonus?: boolean;
	/** Catching it gives a life back (the Rhode Island Red). */
	heals?: boolean;
	/** After landing it charges along the ground at the player, who has to jump over it. */
	charges?: boolean;
	/** Explodes when it hits the ground (the plofkip). */
	explodes?: boolean;
	/** Bounces before it settles (bounce behaviour). */
	bounces?: number;
	/** Seconds into a run before it starts appearing. */
	unlockAt: number;
	/** Relative spawn weight once unlocked. */
	weight: number;
	/** CSS colour for UI swatches. */
	swatch: string;
}

export const CHICKEN_TYPES: Record<ChickenKind, ChickenType> = {
	hen: {
		kind: 'hen',
		scale: 1,
		radius: 0.62,
		speed: 6,
		accel: 0,
		behaviour: 'fall',
		points: 10,
		unlockAt: 0,
		weight: 5,
		swatch: '#f4efe6'
	},
	brown: {
		kind: 'brown',
		scale: 1,
		radius: 0.62,
		speed: 8,
		accel: 0,
		behaviour: 'fall',
		points: 15,
		unlockAt: 8,
		weight: 4,
		swatch: '#a8592c'
	},
	rooster: {
		kind: 'rooster',
		scale: 1.45,
		radius: 0.62,
		speed: 4.5,
		accel: 0,
		behaviour: 'fall',
		points: 25,
		charges: true,
		unlockAt: 15,
		weight: 2,
		swatch: '#c9361f'
	},
	bouncer: {
		kind: 'bouncer',
		scale: 0.9,
		radius: 0.62,
		speed: 7,
		accel: 0,
		behaviour: 'bounce',
		bounces: 3,
		points: 30,
		unlockAt: 20,
		weight: 2,
		swatch: '#ff6fae'
	},
	sprinter: {
		kind: 'sprinter',
		scale: 0.85,
		radius: 0.6,
		speed: 17,
		accel: 0,
		behaviour: 'sprint',
		points: 35,
		unlockAt: 32,
		weight: 1.2,
		swatch: '#6f86a3'
	},
	chick: {
		kind: 'chick',
		scale: 0.55,
		radius: 0.62,
		speed: 11,
		accel: 0,
		behaviour: 'wobble',
		points: 20,
		unlockAt: 25,
		weight: 3,
		swatch: '#ffd84a'
	},
	silkie: {
		kind: 'silkie',
		scale: 1.05,
		radius: 0.66,
		speed: 4.2,
		accel: 0,
		behaviour: 'zigzag',
		points: 20,
		unlockAt: 40,
		weight: 2,
		swatch: '#e9e1f2'
	},
	diver: {
		kind: 'diver',
		scale: 1,
		radius: 0.6,
		speed: 2,
		accel: 16,
		behaviour: 'dive',
		points: 30,
		unlockAt: 60,
		weight: 2,
		swatch: '#23262e'
	},
	plof: {
		kind: 'plof',
		scale: 1.25,
		radius: 0.72,
		speed: 5,
		accel: 0,
		behaviour: 'fall',
		points: 30,
		explodes: true,
		unlockAt: 45,
		weight: 1.3,
		swatch: '#f2d6c4'
	},
	rhode: {
		kind: 'rhode',
		scale: 1,
		radius: 0.75,
		speed: 6,
		accel: 0,
		behaviour: 'fall',
		points: 0,
		bonus: true,
		heals: true,
		unlockAt: 20,
		weight: 0.3,
		swatch: '#9c2a1c'
	},
	golden: {
		kind: 'golden',
		scale: 0.95,
		radius: 0.75,
		speed: 6.5,
		accel: 0,
		behaviour: 'fall',
		points: 0,
		bonus: true,
		unlockAt: 10,
		weight: 0.35,
		swatch: '#f5b81c'
	}
};

interface Look {
	body: number;
	wing: number;
	tail: number;
	comb: number;
	beak: number;
	legs: number;
	roughness?: number;
	metalness?: number;
	emissive?: number;
	sheen?: number;
	fluffy?: boolean;
	bigComb?: boolean;
	sickleTail?: number;
	clearcoat?: number;
	/** Colour of a sporty headband. */
	headband?: number;
	/** Extra wide and round, with a lit fuse on its back. */
	fat?: boolean;
	/** A glowing heart floats above its head. */
	heart?: boolean;
}

const LOOKS: Record<ChickenKind, Look> = {
	hen: {
		body: 0xf6f1e7,
		wing: 0xe9e1d2,
		tail: 0xefe8da,
		comb: 0xd8322a,
		beak: 0xf2a93b,
		legs: 0xf0a63a
	},
	brown: {
		body: 0xa9592b,
		wing: 0x7d3b19,
		tail: 0x3c2414,
		comb: 0xd02b25,
		beak: 0xe9a23d,
		legs: 0xe7a142
	},
	rooster: {
		body: 0xd8742e,
		wing: 0x9b2c17,
		tail: 0x123f2c,
		comb: 0xe02a20,
		beak: 0xf0b545,
		legs: 0xedb04b,
		bigComb: true,
		sickleTail: 0x0f3b2b
	},
	bouncer: {
		body: 0xff7eb6,
		wing: 0xff5ca0,
		tail: 0xff4d94,
		comb: 0xffd23f,
		beak: 0xffd23f,
		legs: 0xffb02e,
		roughness: 0.18,
		sheen: 0,
		clearcoat: 1
	},
	sprinter: {
		body: 0x7189a8,
		wing: 0x4c6282,
		tail: 0x2c3a52,
		comb: 0xe0302a,
		beak: 0xf2b23d,
		legs: 0xf2b23d,
		headband: 0xff3b30
	},
	chick: {
		body: 0xffde4f,
		wing: 0xffcd2e,
		tail: 0xffd640,
		comb: 0xffb43a,
		beak: 0xff9b2e,
		legs: 0xff9b2e
	},
	silkie: {
		body: 0xf2ecf7,
		wing: 0xe4daef,
		tail: 0xf2ecf7,
		comb: 0x5b2a4a,
		beak: 0x6f6a7a,
		legs: 0x6f6a7a,
		fluffy: true
	},
	diver: {
		body: 0x1d2027,
		wing: 0x14161b,
		tail: 0x101218,
		comb: 0x2a1530,
		beak: 0x2b2b30,
		legs: 0x2b2b30,
		roughness: 0.35,
		clearcoat: 1,
		sickleTail: 0x0e1820
	},
	plof: {
		body: 0xf7ddd0,
		wing: 0xeec4b2,
		tail: 0xf2cfbe,
		comb: 0xe0262a,
		beak: 0xf2a93b,
		legs: 0xf0a63a,
		fat: true
	},
	// Rhode Island Red: deep mahogany feathers with a dark tail.
	rhode: {
		body: 0x8e2a18,
		wing: 0x6a1c10,
		tail: 0x1c1712,
		comb: 0xe8262a,
		beak: 0xe8b04a,
		legs: 0xe8b04a,
		sickleTail: 0x1a2a22,
		heart: true
	},
	golden: {
		body: 0xffc94a,
		wing: 0xf0a926,
		tail: 0xffd76a,
		comb: 0xff7a2e,
		beak: 0xfff0b0,
		legs: 0xf5b81c,
		roughness: 0.22,
		metalness: 1,
		emissive: 0x6b3d00
	}
};

/** Shared geometries, built once. */
const G = {
	sphere: new THREE.SphereGeometry(1, 40, 28),
	sphereLo: new THREE.SphereGeometry(1, 16, 12),
	cone: new THREE.ConeGeometry(1, 1, 20),
	leg: new THREE.CylinderGeometry(0.035, 0.03, 1, 10),
	toe: new THREE.CapsuleGeometry(0.022, 0.12, 4, 8),
	sickle: new THREE.TorusGeometry(0.5, 0.045, 10, 32, Math.PI * 0.85),
	band: new THREE.TorusGeometry(1, 0.2, 10, 32)
};
// Shared across game instances; the engine skips these when disposing.
for (const g of Object.values(G)) g.userData.shared = true;

function featherMat(color: number, look: Look) {
	return new THREE.MeshPhysicalMaterial({
		color,
		roughness: look.roughness ?? 0.82,
		metalness: look.metalness ?? 0,
		sheen: look.metalness ? 0 : (look.sheen ?? 1),
		sheenRoughness: 0.6,
		sheenColor: new THREE.Color(0xffffff).multiplyScalar(0.35),
		clearcoat: look.clearcoat ?? 0,
		clearcoatRoughness: 0.25,
		emissive: look.emissive ?? 0x000000,
		emissiveIntensity: look.emissive ? 0.35 : 0
	});
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, pos: number[], scale: number[]) {
	const m = new THREE.Mesh(geo, mat);
	m.position.set(pos[0], pos[1], pos[2]);
	m.scale.set(scale[0], scale[1], scale[2]);
	m.castShadow = true;
	return m;
}

/** Parts the engine animates. */
export interface ChickenRig {
	root: THREE.Group;
	/** The burning fuse tip of a plofkip, flickered by the engine. */
	spark: THREE.Object3D | null;
	/** The floating heart of the extra-life chicken, bobbed by the engine. */
	heart: THREE.Object3D | null;
	wingL: THREE.Object3D;
	wingR: THREE.Object3D;
	head: THREE.Object3D;
	legs: THREE.Object3D;
}

function buildTemplate(kind: ChickenKind): THREE.Group {
	const look = LOOKS[kind];
	const bodyMat = featherMat(look.body, look);
	const wingMat = featherMat(look.wing, look);
	const tailMat = featherMat(look.tail, look);
	const combMat = new THREE.MeshPhysicalMaterial({
		color: look.comb,
		roughness: 0.45,
		clearcoat: 0.4,
		sheen: 0.4
	});
	const beakMat = new THREE.MeshStandardMaterial({
		color: look.beak,
		roughness: 0.4,
		metalness: look.metalness ? 0.6 : 0
	});
	const legMat = new THREE.MeshStandardMaterial({ color: look.legs, roughness: 0.55 });
	const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0e, roughness: 0.08, clearcoat: 1 });
	const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });

	const root = new THREE.Group();
	const inner = new THREE.Group();
	inner.name = 'inner';
	root.add(inner);

	// Body: a plump egg shape with a fuller breast.
	inner.add(mesh(G.sphere, bodyMat, [0, 0, 0], [0.62, 0.52, 0.5]));
	inner.add(mesh(G.sphere, bodyMat, [0.22, -0.04, 0], [0.42, 0.44, 0.44]));

	// Head with eyes, beak, comb and wattle.
	const head = new THREE.Group();
	head.name = 'head';
	head.position.set(0.42, 0.42, 0);
	inner.add(head);
	head.add(mesh(G.sphere, bodyMat, [0, 0, 0], [0.27, 0.28, 0.25]));
	for (const s of [-1, 1]) {
		head.add(mesh(G.sphereLo, eyeWhiteMat, [0.12, 0.06, s * 0.17], [0.07, 0.075, 0.05]));
		head.add(mesh(G.sphereLo, eyeMat, [0.15, 0.065, s * 0.195], [0.045, 0.05, 0.035]));
	}
	const beak = mesh(G.cone, beakMat, [0.3, -0.02, 0], [0.075, 0.2, 0.07]);
	beak.rotation.z = -Math.PI / 2;
	head.add(beak);
	const combSize = look.bigComb ? 1.6 : 1;
	for (let i = 0; i < 4; i++) {
		const r = (0.06 + (i === 1 || i === 2 ? 0.02 : 0)) * combSize;
		head.add(
			mesh(
				G.sphereLo,
				combMat,
				[0.14 - i * 0.09, 0.25 + Math.sin((i / 3) * Math.PI) * 0.04 * combSize, 0],
				[r, r * 1.25, r * 0.55]
			)
		);
	}
	head.add(mesh(G.sphereLo, combMat, [0.22, -0.17, 0], [0.05 * combSize, 0.085 * combSize, 0.035]));
	if (look.headband !== undefined) {
		const bandMat = new THREE.MeshStandardMaterial({ color: look.headband, roughness: 0.7 });
		const band = mesh(G.band, bandMat, [-0.01, 0.11, 0], [0.25, 0.25, 0.25]);
		band.rotation.set(Math.PI / 2, 0.25, 0);
		head.add(band);
		// Knot tails fluttering at the back.
		for (const s of [-1, 1]) {
			const tail = mesh(G.sphereLo, bandMat, [-0.3, 0.06 + s * 0.04, 0], [0.13, 0.035, 0.04]);
			tail.rotation.z = 0.4 + s * 0.25;
			head.add(tail);
		}
	}

	// Wings on pivots so they can flap.
	const wings: THREE.Object3D[] = [];
	for (const s of [-1, 1]) {
		const pivot = new THREE.Group();
		pivot.position.set(0.02, 0.18, s * 0.42);
		pivot.name = s < 0 ? 'wingL' : 'wingR';
		const w = mesh(G.sphere, wingMat, [-0.1, -0.12, s * 0.04], [0.4, 0.26, 0.1]);
		w.rotation.z = 0.25;
		pivot.add(w);
		inner.add(pivot);
		wings.push(pivot);
	}

	// Tail feathers.
	for (let i = -1; i <= 1; i++) {
		const t = mesh(
			G.sphere,
			tailMat,
			[-0.62, 0.32 + Math.abs(i) * -0.04, i * 0.12],
			[0.24, 0.1, 0.07]
		);
		t.rotation.z = -0.9 - Math.abs(i) * 0.15;
		t.rotation.y = i * 0.3;
		inner.add(t);
	}
	if (look.sickleTail !== undefined) {
		const sickleMat = new THREE.MeshPhysicalMaterial({
			color: look.sickleTail,
			roughness: 0.25,
			clearcoat: 1,
			iridescence: 0.8,
			iridescenceIOR: 1.6
		});
		for (let i = -1; i <= 1; i++) {
			const s = new THREE.Mesh(G.sickle, sickleMat);
			s.castShadow = true;
			s.position.set(-0.75, 0.25 + i * 0.05, i * 0.1);
			s.rotation.set(0, i * 0.25, 0.2 + i * 0.25);
			s.scale.setScalar(0.85 + (1 - Math.abs(i)) * 0.25);
			inner.add(s);
		}
	}

	// Silkies are a cloud of fluff.
	if (look.fluffy) {
		const rng = mulberry32(7);
		for (let i = 0; i < 26; i++) {
			const u = rng() * Math.PI * 2;
			const v = Math.acos(2 * rng() - 1);
			const p = new THREE.Vector3(
				Math.sin(v) * Math.cos(u),
				Math.cos(v),
				Math.sin(v) * Math.sin(u)
			);
			const r = 0.13 + rng() * 0.08;
			inner.add(mesh(G.sphereLo, bodyMat, [p.x * 0.55, p.y * 0.46, p.z * 0.45], [r, r, r]));
		}
		// Pom-pom crest.
		for (let i = 0; i < 7; i++) {
			const a = (i / 7) * Math.PI * 2;
			head.add(
				mesh(
					G.sphereLo,
					bodyMat,
					[Math.cos(a) * 0.12 - 0.02, 0.24, Math.sin(a) * 0.12],
					[0.1, 0.1, 0.1]
				)
			);
		}
	}

	// The plofkip: a wide, round body and a burning fuse sticking out of its back.
	if (look.fat) {
		inner.scale.set(1.18, 1.08, 1.32);
		head.scale.setScalar(0.86);
		const fuseMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.9 });
		const fuse = mesh(G.leg, fuseMat, [-0.28, 0.6, 0], [1.6, 0.3, 1.6]);
		fuse.rotation.z = 0.45;
		inner.add(fuse);
		const sparkMat = new THREE.MeshStandardMaterial({
			color: 0xffd76a,
			emissive: 0xff8a1c,
			emissiveIntensity: 2.5
		});
		const spark = mesh(G.sphereLo, sparkMat, [-0.35, 0.75, 0], [0.07, 0.07, 0.07]);
		spark.name = 'spark';
		spark.castShadow = false;
		inner.add(spark);
	}

	// A glowing heart above the head: catch me for a life.
	if (look.heart) {
		const heartMat = new THREE.MeshStandardMaterial({
			color: 0xff3048,
			emissive: 0xff1030,
			emissiveIntensity: 0.9,
			roughness: 0.35
		});
		const heart = new THREE.Group();
		heart.name = 'heart';
		heart.position.set(0.3, 1.05, 0);
		for (const s of [-1, 1])
			heart.add(mesh(G.sphereLo, heartMat, [0, 0.06, s * 0.08], [0.1, 0.1, 0.1]));
		const tip = mesh(G.cone, heartMat, [0, -0.07, 0], [0.15, 0.2, 0.08]);
		tip.rotation.z = Math.PI;
		heart.add(tip);
		inner.add(heart);
	}

	// Legs dangle while falling.
	const legs = new THREE.Group();
	legs.name = 'legs';
	legs.position.set(0.05, -0.4, 0);
	for (const s of [-1, 1]) {
		const leg = mesh(G.leg, legMat, [0, -0.15, s * 0.14], [1, 0.32, 1]);
		legs.add(leg);
		for (const a of [-0.5, 0, 0.5]) {
			const toe = mesh(G.toe, legMat, [0.06, -0.31, s * 0.14 + a * 0.08], [1, 1, 1]);
			toe.rotation.set(a * 0.6, 0, Math.PI / 2 + 0.3);
			legs.add(toe);
		}
	}
	inner.add(legs);

	root.userData.wings = wings;
	return root;
}

const templates = new Map<ChickenKind, THREE.Group>();

export function createChicken(kind: ChickenKind): ChickenRig {
	let tpl = templates.get(kind);
	if (!tpl) {
		tpl = buildTemplate(kind);
		templates.set(kind, tpl);
	}
	const root = tpl.clone(true);
	root.scale.setScalar(CHICKEN_TYPES[kind].scale);
	return {
		root,
		wingL: root.getObjectByName('wingL')!,
		wingR: root.getObjectByName('wingR')!,
		head: root.getObjectByName('head')!,
		legs: root.getObjectByName('legs')!,
		spark: root.getObjectByName('spark') ?? null,
		heart: root.getObjectByName('heart') ?? null
	};
}

/* ---------- Skeleton (shown for a moment when an explosion zaps a chicken) ---------- */

let skeletonTemplate: THREE.Group | null = null;

function buildSkeleton(): THREE.Group {
	const bone = new THREE.MeshStandardMaterial({
		color: 0xf4efe0,
		roughness: 0.55,
		emissive: 0x8fb8ff,
		emissiveIntensity: 0.35
	});
	const dark = new THREE.MeshBasicMaterial({ color: 0x14161c });
	const root = new THREE.Group();
	const add = (m: THREE.Mesh) => {
		m.castShadow = false;
		root.add(m);
		return m;
	};

	// Skull with empty eye sockets and a bony beak.
	add(mesh(G.sphereLo, bone, [0.42, 0.44, 0], [0.22, 0.2, 0.19]));
	for (const s of [-1, 1]) add(mesh(G.sphereLo, dark, [0.52, 0.48, s * 0.13], [0.07, 0.07, 0.05]));
	const beak = add(mesh(G.cone, bone, [0.7, 0.4, 0], [0.06, 0.18, 0.05]));
	beak.rotation.z = -Math.PI / 2;

	// Neck and spine.
	for (let i = 0; i < 4; i++)
		add(mesh(G.sphereLo, bone, [0.32 - i * 0.07, 0.3 - i * 0.07, 0], [0.05, 0.05, 0.05]));
	for (let i = 0; i < 9; i++)
		add(mesh(G.sphereLo, bone, [0.12 - i * 0.09, 0.08 + i * 0.012, 0], [0.055, 0.045, 0.045]));

	// Ribs: half rings hanging from the spine.
	for (let i = 0; i < 5; i++) {
		const r = 0.3 - Math.abs(i - 1.5) * 0.04;
		const rib = add(mesh(G.band, bone, [0.1 - i * 0.12, 0.06, 0], [r, r * 0.9, r]));
		rib.rotation.y = Math.PI / 2;
	}

	// Wing bones and tail.
	for (const s of [-1, 1]) {
		const wing = add(mesh(G.leg, bone, [-0.05, 0.12, s * 0.34], [1.3, 0.55, 1.3]));
		wing.rotation.z = 1.2;
	}
	for (let i = 0; i < 3; i++)
		add(mesh(G.sphereLo, bone, [-0.72 - i * 0.07, 0.15 + i * 0.06, 0], [0.04, 0.04, 0.04]));

	// Legs and toes.
	for (const s of [-1, 1]) {
		add(mesh(G.leg, bone, [0.05, -0.55, s * 0.14], [1.4, 0.45, 1.4]));
		for (const a of [-0.5, 0, 0.5]) {
			const toe = add(mesh(G.toe, bone, [0.11, -0.72, s * 0.14 + a * 0.08], [1, 1, 1]));
			toe.rotation.set(a * 0.6, 0, Math.PI / 2 + 0.3);
		}
	}
	return root;
}

/** A skeleton sized to sit inside a chicken rig (add it to `rig.root`). */
export function createSkeleton(): THREE.Group {
	if (!skeletonTemplate) skeletonTemplate = buildSkeleton();
	const s = skeletonTemplate.clone(true);
	s.name = 'skeleton';
	return s;
}

/** Small seeded PRNG so procedural details look the same every load. */
export function mulberry32(seed: number) {
	return () => {
		seed |= 0;
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function disposeChickenTemplates() {
	for (const tpl of templates.values()) {
		tpl.traverse((o) => {
			if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose();
		});
	}
	templates.clear();
	skeletonTemplate?.traverse((o) => {
		if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose();
	});
	skeletonTemplate = null;
	for (const sets of fadePool.values()) {
		for (const set of sets) for (const m of set.values()) m.dispose();
	}
	fadePool.clear();
}

/** Transparent copies of one chicken's materials, keyed by the original material. */
export type FadeSet = Map<THREE.Material, THREE.Material>;

/**
 * Fading chickens need their own transparent materials, but creating and disposing them would
 * make the GPU compile and throw away shaders all the time (a visible hitch). Sets are pooled
 * per kind and reused instead.
 */
const fadePool = new Map<ChickenKind, FadeSet[]>();

function templateMaterials(kind: ChickenKind): THREE.Material[] {
	let tpl = templates.get(kind);
	if (!tpl) {
		tpl = buildTemplate(kind);
		templates.set(kind, tpl);
	}
	const mats = new Set<THREE.Material>();
	tpl.traverse((o) => {
		if (o instanceof THREE.Mesh) mats.add(o.material as THREE.Material);
	});
	return [...mats];
}

export function acquireFadeSet(kind: ChickenKind): FadeSet {
	const pooled = fadePool.get(kind)?.pop();
	const set: FadeSet =
		pooled ??
		new Map(
			templateMaterials(kind).map((m) => {
				const copy = m.clone();
				copy.transparent = true;
				return [m, copy];
			})
		);
	for (const m of set.values()) m.opacity = 1;
	return set;
}

export function releaseFadeSet(kind: ChickenKind, set: FadeSet) {
	let list = fadePool.get(kind);
	if (!list) fadePool.set(kind, (list = []));
	list.push(set);
}

/** Swap a rig's materials for a fade set. */
export function applyFadeSet(rig: ChickenRig, set: FadeSet) {
	rig.root.traverse((o) => {
		if (!(o instanceof THREE.Mesh)) return;
		const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
		const copy = set.get(mesh.material);
		if (copy) mesh.material = copy;
	});
}
