import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CHICKEN_TYPES, createChicken, type ChickenKind } from './chickens';

export type Portraits = Record<ChickenKind, string>;

/** Display size relative to a hen; keeps the size difference readable without tiny chicks. */
const PORTRAIT_SCALE: Record<ChickenKind, number> = {
	hen: 1,
	brown: 1,
	rooster: 1.12,
	chick: 0.78,
	bouncer: 0.96,
	sprinter: 0.96,
	silkie: 1.02,
	diver: 1,
	plof: 1.08,
	rhode: 1,
	golden: 1
};

let cache: Promise<Portraits> | null = null;

/**
 * Renders every chicken type with the real game models into transparent PNG data URLs.
 * Done once per page load with a short-lived WebGL context.
 */
export function getChickenPortraits(size = 192): Promise<Portraits> {
	cache ??= new Promise<Portraits>((resolve, reject) => {
		// Let the page paint first; this takes a few frames' worth of work.
		requestAnimationFrame(() => {
			try {
				resolve(render(size));
			} catch (e) {
				cache = null;
				reject(e instanceof Error ? e : new Error(String(e)));
			}
		});
	});
	return cache;
}

function render(size: number): Portraits {
	const canvas = document.createElement('canvas');
	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: true,
		alpha: true,
		preserveDrawingBuffer: true
	});
	renderer.setPixelRatio(2);
	renderer.setSize(size, size, false);
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.1;
	renderer.setClearColor(0x000000, 0);

	const pmrem = new THREE.PMREMGenerator(renderer);
	const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
	const scene = new THREE.Scene();
	scene.environment = env;
	scene.environmentIntensity = 0.55;
	const key = new THREE.DirectionalLight(0xfff1d6, 2.4);
	key.position.set(-2, 3, 4);
	const rim = new THREE.DirectionalLight(0xbfdcff, 1.4);
	rim.position.set(3, 2, -3);
	scene.add(new THREE.HemisphereLight(0xe0f0ff, 0x6a8f3a, 0.8), key, rim);

	const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
	camera.position.set(0, 0.35, 4.4);
	camera.lookAt(0, 0.05, 0);

	const out = {} as Portraits;
	for (const kind of Object.keys(CHICKEN_TYPES) as ChickenKind[]) {
		const rig = createChicken(kind);
		rig.root.scale.setScalar(PORTRAIT_SCALE[kind]);
		// A friendly three-quarter view, wings half raised.
		rig.root.rotation.set(0.08, -0.65, 0.05);
		rig.wingL.rotation.x = 0.55;
		rig.wingR.rotation.x = -0.55;
		rig.head.rotation.z = 0.1;
		rig.root.position.set(0.08, 0.05, 0);
		scene.add(rig.root);
		renderer.render(scene, camera);
		out[kind] = canvas.toDataURL('image/png');
		scene.remove(rig.root);
	}

	env.dispose();
	pmrem.dispose();
	renderer.dispose();
	renderer.forceContextLoss();
	return out;
}
