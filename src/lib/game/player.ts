import * as THREE from 'three';

export interface PlayerRig {
	root: THREE.Group;
	body: THREE.Group;
	armL: THREE.Object3D;
	armR: THREE.Object3D;
	legL: THREE.Object3D;
	legR: THREE.Object3D;
	materials: THREE.Material[];
}

/** A little farmer with a straw hat, facing the camera. */
export function createPlayer(): PlayerRig {
	const materials: THREE.Material[] = [];
	const std = (
		color: number,
		roughness = 0.6,
		extra: THREE.MeshPhysicalMaterialParameters = {}
	) => {
		const m = new THREE.MeshPhysicalMaterial({ color, roughness, ...extra });
		materials.push(m);
		return m;
	};
	const skin = std(0xf1c19c, 0.55, { sheen: 0.6, sheenColor: new THREE.Color(0xffb7a0) });
	const shirt = std(0xd9463b, 0.75, { sheen: 0.5 });
	const overalls = std(0x2f5f9e, 0.8, { sheen: 0.4 });
	const straw = std(0xe7c26a, 0.85, { sheen: 0.6 });
	const band = std(0xb8372d, 0.6);
	const boots = std(0x4a3123, 0.5, { clearcoat: 0.4 });
	const metal = std(0xc3cad3, 0.3, { metalness: 0.9 });
	const dark = std(0x101114, 0.1, { clearcoat: 1 });
	const cheek = std(0xff8f86, 0.7);

	const sphere = new THREE.SphereGeometry(1, 36, 24);
	const capsule = new THREE.CapsuleGeometry(1, 1, 8, 20);
	const cyl = new THREE.CylinderGeometry(1, 1, 1, 32);

	const m = (
		geo: THREE.BufferGeometry,
		mat: THREE.Material,
		p: [number, number, number],
		s: [number, number, number]
	) => {
		const o = new THREE.Mesh(geo, mat);
		o.position.set(...p);
		o.scale.set(...s);
		o.castShadow = true;
		return o;
	};

	const root = new THREE.Group();
	const body = new THREE.Group();
	root.add(body);

	// Torso: shirt + overalls bib.
	body.add(m(capsule, shirt, [0, 0.05, 0], [0.36, 0.3, 0.3]));
	body.add(m(capsule, overalls, [0, -0.1, 0.02], [0.37, 0.22, 0.31]));
	body.add(m(sphere, overalls, [0, 0.12, 0.2], [0.24, 0.2, 0.1]));
	for (const s of [-1, 1]) body.add(m(sphere, metal, [s * 0.15, 0.27, 0.27], [0.035, 0.035, 0.02]));

	// Head.
	const head = new THREE.Group();
	head.position.set(0, 0.68, 0);
	body.add(head);
	head.add(m(sphere, skin, [0, 0, 0], [0.3, 0.3, 0.28]));
	head.add(m(sphere, skin, [0, -0.02, 0.27], [0.06, 0.055, 0.05]));
	for (const s of [-1, 1]) {
		head.add(m(sphere, dark, [s * 0.1, 0.05, 0.25], [0.04, 0.05, 0.03]));
		head.add(m(sphere, cheek, [s * 0.17, -0.07, 0.21], [0.05, 0.03, 0.02]));
		head.add(m(sphere, skin, [s * 0.29, 0, 0], [0.05, 0.07, 0.04]));
	}
	// Straw hat.
	head.add(m(cyl, straw, [0, 0.17, 0], [0.5, 0.025, 0.5]));
	head.add(m(sphere, straw, [0, 0.24, 0], [0.26, 0.17, 0.26]));
	head.add(m(cyl, band, [0, 0.21, 0], [0.265, 0.045, 0.265]));

	// Arms and legs on pivots.
	const limb = (x: number, y: number, mat: THREE.Material, len: number, end: THREE.Material) => {
		const pivot = new THREE.Group();
		pivot.position.set(x, y, 0);
		pivot.add(m(capsule, mat, [0, -len / 2, 0], [0.09, len / 2, 0.09]));
		pivot.add(m(sphere, end, [0, -len - 0.04, 0.02], [0.1, 0.09, 0.12]));
		body.add(pivot);
		return pivot;
	};
	const armL = limb(-0.42, 0.22, shirt, 0.34, skin);
	const armR = limb(0.42, 0.22, shirt, 0.34, skin);
	armL.rotation.z = -0.35;
	armR.rotation.z = 0.35;
	const legL = limb(-0.16, -0.38, overalls, 0.28, boots);
	const legR = limb(0.16, -0.38, overalls, 0.28, boots);

	return { root, body, armL, armR, legL, legR, materials };
}
