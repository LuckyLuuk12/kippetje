import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from './chickens';

export type Theme = 'day' | 'night';

export interface Scenery {
	group: THREE.Group;
	update(dt: number): void;
	setTheme(theme: Theme): void;
}

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
	vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	gl_Position.z = gl_Position.w;
}`;

const SKY_FRAG = /* glsl */ `
varying vec3 vDir;
uniform vec3 top;
uniform vec3 horizon;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform float sunSharpness;
uniform float stars;
float hash(vec3 p) {
	p = fract(p * 0.3183099 + 0.1);
	p *= 17.0;
	return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
void main() {
	vec3 dir = normalize(vDir);
	float h = clamp(dir.y * 1.6 + 0.08, 0.0, 1.0);
	vec3 col = mix(horizon, top, pow(h, 0.7));
	float sun = max(dot(dir, normalize(sunDir)), 0.0);
	col += sunColor * (pow(sun, sunSharpness) * 0.9 + pow(sun, 6.0) * 0.18);
	if (stars > 0.0) {
		vec3 cell = floor(dir * 260.0);
		float s = hash(cell);
		float twinkle = 0.6 + 0.4 * hash(cell + 7.0);
		col += vec3(step(0.9965, s) * twinkle * stars * smoothstep(0.05, 0.35, dir.y));
	}
	gl_FragColor = vec4(col, 1.0);
	#include <colorspace_fragment>
}`;

/**
 * Bakes every static mesh below `root` into one mesh per material (and shadow setting),
 * so the GPU gets a handful of draw calls instead of hundreds. Looks exactly the same:
 * materials are kept, so theme changes still apply. Subtrees in `skip` (moving or
 * instanced objects) are left alone.
 */
function mergeStatic(root: THREE.Group, skip: Set<THREE.Object3D>) {
	root.updateMatrixWorld(true);
	const toRoot = root.matrixWorld.clone().invert();
	const buckets = new Map<string, THREE.Mesh[]>();
	const visit = (obj: THREE.Object3D) => {
		if (skip.has(obj)) return;
		const mesh = obj as THREE.Mesh;
		if (
			mesh.isMesh &&
			!(obj as THREE.InstancedMesh).isInstancedMesh &&
			!Array.isArray(mesh.material)
		) {
			const g = mesh.geometry;
			const key = [
				mesh.material.uuid,
				mesh.castShadow,
				mesh.receiveShadow,
				g.index ? 'i' : 'n',
				Object.keys(g.attributes).sort().join()
			].join('|');
			const list = buckets.get(key) ?? [];
			list.push(mesh);
			buckets.set(key, list);
		}
		for (const child of obj.children) visit(child);
	};
	for (const child of root.children) visit(child);

	const matrix = new THREE.Matrix4();
	for (const meshes of buckets.values()) {
		if (meshes.length < 2) continue;
		const geos = meshes.map((m) => {
			matrix.multiplyMatrices(toRoot, m.matrixWorld);
			return m.geometry.clone().applyMatrix4(matrix);
		});
		const merged = mergeGeometries(geos);
		for (const g of geos) g.dispose();
		if (!merged) continue;
		const first = meshes[0];
		const mesh = new THREE.Mesh(merged, first.material);
		mesh.castShadow = first.castShadow;
		mesh.receiveShadow = first.receiveShadow;
		mesh.matrixAutoUpdate = false;
		for (const m of meshes) m.removeFromParent();
		root.add(mesh);
	}
}

function woodLike() {
	return new THREE.MeshStandardMaterial({ color: 0x9a6b43, roughness: 0.85 });
}

/** Farm backdrop: sky, rolling hills, barn, trees, fence, clouds and grass. */
export function createScenery(fieldWidth: number, sunDir: THREE.Vector3): Scenery {
	const group = new THREE.Group();
	const rng = mulberry32(42);

	const skyMat = new THREE.ShaderMaterial({
		vertexShader: SKY_VERT,
		fragmentShader: SKY_FRAG,
		side: THREE.BackSide,
		depthWrite: false,
		uniforms: {
			top: { value: new THREE.Color(0x3f8fe0) },
			horizon: { value: new THREE.Color(0xcfe9ff) },
			sunDir: { value: sunDir.clone() },
			sunColor: { value: new THREE.Color(1, 0.85, 0.6) },
			sunSharpness: { value: 64 },
			stars: { value: 0 }
		}
	});
	const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat);
	sky.renderOrder = -1;
	group.add(sky);

	// Ground, wide enough to reach past the screen edges on any aspect ratio.
	const grassMat = new THREE.MeshStandardMaterial({ color: 0x6fae45, roughness: 0.95 });
	const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 500), grassMat);
	ground.rotation.x = -Math.PI / 2;
	ground.position.z = -150;
	ground.receiveShadow = true;
	group.add(ground);

	// The worn dirt path is exactly as long as the farmer can walk.
	const dirtMat = new THREE.MeshStandardMaterial({ color: 0xb8915e, roughness: 1 });
	const dirt = new THREE.Mesh(new THREE.PlaneGeometry(fieldWidth + 1.6, 3.2), dirtMat);
	dirt.rotation.x = -Math.PI / 2;
	dirt.position.set(0, 0.01, 0.2);
	dirt.receiveShadow = true;
	group.add(dirt);
	// Rounded path ends.
	const capGeo = new THREE.CircleGeometry(1.6, 24, -Math.PI / 2, Math.PI);
	for (const side of [-1, 1]) {
		const cap = new THREE.Mesh(capGeo, dirtMat);
		cap.rotation.set(-Math.PI / 2, 0, side > 0 ? 0 : Math.PI);
		cap.position.set(side * (fieldWidth / 2 + 0.8), 0.01, 0.2);
		cap.receiveShadow = true;
		group.add(cap);
	}

	// Rolling hills in three layers, from lush and near to hazy and far.
	const hillGeo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
	const hillLayers = [
		{ n: 14, span: 560, z: -210, depth: 30, h: 34, w: 60, colors: [0x9cc98a, 0x8fbf7e, 0xa6cf94] },
		{ n: 14, span: 420, z: -125, depth: 25, h: 20, w: 42, colors: [0x88c05a, 0x7bb44e, 0x92c464] },
		{ n: 10, span: 300, z: -72, depth: 14, h: 10, w: 30, colors: [0x7bb44e, 0x6aa443, 0x84bb55] }
	];
	// One material per colour, so hills of the same colour can be merged into one mesh.
	const hillMats = new Map<number, THREE.MeshStandardMaterial>();
	const hillMat = (color: number) => {
		let mat = hillMats.get(color);
		if (!mat) hillMats.set(color, (mat = new THREE.MeshStandardMaterial({ color, roughness: 1 })));
		return mat;
	};
	for (const layer of hillLayers) {
		for (let i = 0; i < layer.n; i++) {
			const mat = hillMat(layer.colors[i % layer.colors.length]);
			const hill = new THREE.Mesh(hillGeo, mat);
			const x = -layer.span / 2 + (i + 0.5) * (layer.span / layer.n) + (rng() - 0.5) * 14;
			hill.position.set(x, -0.5, layer.z - rng() * layer.depth);
			hill.scale.set(layer.w * (0.8 + rng() * 0.6), layer.h * (0.7 + rng() * 0.6), 18 + rng() * 12);
			hill.receiveShadow = true;
			group.add(hill);
		}
	}

	// Barn.
	const barn = new THREE.Group();
	const red = new THREE.MeshStandardMaterial({ color: 0xb33a2c, roughness: 0.8 });
	const white = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.7 });
	const roofMat = new THREE.MeshStandardMaterial({ color: 0x5b3b2e, roughness: 0.7 });
	const box = new THREE.Mesh(new THREE.BoxGeometry(10, 7, 8), red);
	box.position.y = 3.5;
	const roofShape = new THREE.Shape();
	roofShape.moveTo(-5.6, 0);
	roofShape.lineTo(0, 4.2);
	roofShape.lineTo(5.6, 0);
	roofShape.lineTo(-5.6, 0);
	const roof = new THREE.Mesh(
		new THREE.ExtrudeGeometry(roofShape, { depth: 8.6, bevelEnabled: false }),
		roofMat
	);
	roof.position.set(0, 7, -4.3);
	const door = new THREE.Mesh(new THREE.BoxGeometry(4, 4.6, 0.2), white);
	door.position.set(0, 2.3, 4.01);
	const doorInner = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.0, 0.22), red);
	doorInner.position.set(0, 2.3, 4.02);
	const windowMat = new THREE.MeshStandardMaterial({
		color: 0xf3efe6,
		roughness: 0.7,
		emissive: 0xffb347,
		emissiveIntensity: 0
	});
	const loft = new THREE.Mesh(new THREE.BoxGeometry(2, 1.6, 0.2), windowMat);
	loft.position.set(0, 8.2, 4.05);
	for (const o of [box, roof, door, doorInner, loft]) {
		o.castShadow = true;
		o.receiveShadow = true;
		barn.add(o);
	}
	barn.position.set(-fieldWidth / 2 - 8, 0, -32);
	barn.rotation.y = 0.35;
	group.add(barn);

	// Silo.
	const silo = new THREE.Group();
	const siloBody = new THREE.Mesh(
		new THREE.CylinderGeometry(2.2, 2.2, 12, 32),
		new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.5, metalness: 0.3 })
	);
	siloBody.position.y = 6;
	const siloTop = new THREE.Mesh(
		new THREE.SphereGeometry(2.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
		new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.35, metalness: 0.7 })
	);
	siloTop.position.y = 12;
	siloBody.castShadow = siloTop.castShadow = true;
	silo.add(siloBody, siloTop);
	silo.position.set(-fieldWidth / 2 + 2, 0, -38);
	group.add(silo);

	// Trees: a few near the field, a tree line in the distance and some at the far sides.
	const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.9 });
	const leafMats = [0x4f8f3a, 0x5e9e40, 0x467f33].map(
		(c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })
	);
	const blob = new THREE.IcosahedronGeometry(1, 3);
	const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 4, 12);
	const addTree = (x: number, z: number, scale: number, shadow = true) => {
		const tree = new THREE.Group();
		const trunk = new THREE.Mesh(trunkGeo, trunkMat);
		trunk.position.y = 2;
		trunk.castShadow = shadow;
		tree.add(trunk);
		for (let k = 0; k < 4; k++) {
			const leaf = new THREE.Mesh(blob, leafMats[k % 3]);
			leaf.scale.setScalar(1.8 + rng() * 1.2);
			leaf.position.set((rng() - 0.5) * 2.4, 4.8 + rng() * 1.6, (rng() - 0.5) * 2);
			leaf.castShadow = shadow;
			tree.add(leaf);
		}
		tree.position.set(x, 0, z);
		tree.scale.setScalar(scale);
		group.add(tree);
	};
	const half = fieldWidth / 2;
	for (const [x, z] of [
		[half + 2, -26],
		[half + 16, -42],
		[half - 6, -50],
		[-half - 20, -46],
		[4, -56],
		[-10, -62]
	]) {
		addTree(x, z, 1 + rng() * 0.4);
	}
	// Distant tree line, leaving the barn and farmhouse in the clear.
	for (let x = -150; x <= 150; x += 9 + rng() * 6) {
		const z = -64 - rng() * 14;
		if (Math.abs(x - (-half - 8)) < 10 || Math.abs(x - (half + 13)) < 9) continue;
		addTree(x + (rng() - 0.5) * 4, z, 0.9 + rng() * 0.5, false);
	}
	// Side trees fill wide screens next to the field.
	for (const side of [-1, 1]) {
		for (let k = 0; k < 4; k++) {
			addTree(side * (half + 8 + k * 7 + rng() * 3), -8 - rng() * 10, 0.85 + rng() * 0.35);
		}
	}

	// Farmhouse on the right, to balance the barn.
	const house = new THREE.Group();
	const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1e7d4, roughness: 0.85 });
	const tileMat = new THREE.MeshStandardMaterial({ color: 0x3f4a5a, roughness: 0.75 });
	const trimMat = new THREE.MeshStandardMaterial({ color: 0x2f6b4f, roughness: 0.7 });
	const houseBody = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 6), wallMat);
	houseBody.position.y = 2.5;
	const gable = new THREE.Shape();
	gable.moveTo(-5, 0);
	gable.lineTo(0, 3.6);
	gable.lineTo(5, 0);
	gable.lineTo(-5, 0);
	const houseRoof = new THREE.Mesh(
		new THREE.ExtrudeGeometry(gable, { depth: 6.6, bevelEnabled: false }),
		tileMat
	);
	houseRoof.position.set(0, 5, -3.3);
	const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.4, 0.9), wallMat);
	chimney.position.set(2.4, 7.2, -0.8);
	const houseDoor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 0.15), trimMat);
	houseDoor.position.set(-2, 1.3, 3.05);
	const houseWindowMat = new THREE.MeshStandardMaterial({
		color: 0xcfe3f2,
		roughness: 0.3,
		emissive: 0xffb347,
		emissiveIntensity: 0
	});
	house.add(houseBody, houseRoof, chimney, houseDoor);
	for (const [x, y] of [
		[1.2, 2.6],
		[3.3, 2.6],
		[-2, 4.1],
		[1.2, 4.1],
		[3.3, 4.1]
	]) {
		const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.15), houseWindowMat);
		win.position.set(x, y, 3.05);
		const frame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.45, 0.1), trimMat);
		frame.position.set(x, y, 3.0);
		house.add(frame, win);
	}
	for (const o of house.children) {
		o.castShadow = true;
		o.receiveShadow = true;
	}
	house.position.set(half + 13, 0, -38);
	house.rotation.y = -0.4;
	group.add(house);

	// Windmill on a far hill; its sails turn slowly.
	const mill = new THREE.Group();
	const millBody = new THREE.Mesh(
		new THREE.CylinderGeometry(2.2, 3.4, 12, 8),
		new THREE.MeshStandardMaterial({ color: 0x6e5a4a, roughness: 0.9 })
	);
	millBody.position.y = 6;
	const cap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.2, 8), tileMat);
	cap.position.y = 13.6;
	const sails = new THREE.Group();
	sails.position.set(0, 12.2, 2.6);
	const sailMat = new THREE.MeshStandardMaterial({ color: 0xeee6d6, roughness: 0.9 });
	for (let k = 0; k < 4; k++) {
		const arm = new THREE.Group();
		const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 9, 0.2), woodLike());
		beam.position.y = 4.5;
		const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.5, 0.08), sailMat);
		cloth.position.set(1.05, 5.3, 0);
		arm.add(beam, cloth);
		arm.rotation.z = (k * Math.PI) / 2;
		sails.add(arm);
	}
	mill.add(millBody, cap, sails);
	mill.position.set(-12, 0, -104);
	mill.rotation.y = 0.15;
	group.add(mill);

	// Wooden fence behind the playfield, running past the screen edges.
	const woodMat = woodLike();
	const postGeo = new THREE.BoxGeometry(0.22, 1.5, 0.22);
	const fenceZ = -3;
	const fenceHalf = 70;
	for (let x = -fenceHalf; x <= fenceHalf; x += 2.2) {
		const post = new THREE.Mesh(postGeo, woodMat);
		post.position.set(x, 0.75, fenceZ);
		post.castShadow = post.receiveShadow = true;
		group.add(post);
	}
	for (const y of [0.55, 1.15]) {
		const rail = new THREE.Mesh(new THREE.BoxGeometry(fenceHalf * 2, 0.14, 0.08), woodMat);
		rail.position.set(0, y, fenceZ + 0.14);
		rail.castShadow = rail.receiveShadow = true;
		group.add(rail);
	}

	// Hay bales mark both ends of the path: the farmer can't walk past them.
	const hayMat = new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 1 });
	const hayEndMat = new THREE.MeshStandardMaterial({ color: 0xc79c45, roughness: 1 });
	const baleGeo = new THREE.CylinderGeometry(0.85, 0.85, 1.3, 24);
	for (const side of [-1, 1]) {
		const stack = new THREE.Group();
		for (const [dx, y, dz] of [
			[0, 0.85, -0.5],
			[0.25, 0.85, -1.9],
			[0.1, 2.45, -1.2]
		]) {
			const bale = new THREE.Mesh(baleGeo, [hayMat, hayEndMat, hayEndMat]);
			bale.rotation.z = Math.PI / 2;
			bale.rotation.y = (rng() - 0.5) * 0.3;
			bale.position.set(side * dx, y, dz);
			bale.castShadow = bale.receiveShadow = true;
			stack.add(bale);
		}
		stack.position.set(side * (fieldWidth / 2 + 1.3), 0, 0);
		group.add(stack);
	}

	// Grass tufts and flowers, instanced.
	const tuftGeo = new THREE.ConeGeometry(0.06, 0.5, 5);
	const tufts = new THREE.InstancedMesh(
		tuftGeo,
		new THREE.MeshStandardMaterial({ color: 0x5c9a37, roughness: 0.9 }),
		3200
	);
	const flowerGeo = new THREE.IcosahedronGeometry(0.09, 1);
	const flowers = new THREE.InstancedMesh(
		flowerGeo,
		new THREE.MeshStandardMaterial({ roughness: 0.6 }),
		600
	);
	const onPath = (x: number, z: number) =>
		(Math.abs(z - 0.2) < 1.8 && Math.abs(x) < fieldWidth / 2 + 2.6) ||
		(Math.abs(x) > fieldWidth / 2 && Math.abs(x) < fieldWidth / 2 + 2.8 && z > -3.2 && z < 0.8);
	const mtx = new THREE.Matrix4();
	const q = new THREE.Quaternion();
	const e = new THREE.Euler();
	const v = new THREE.Vector3();
	const s = new THREE.Vector3();
	for (let i = 0; i < tufts.count; i++) {
		let x: number, z: number;
		do {
			x = (rng() - 0.5) * 140;
			z = -22 + rng() * 32;
		} while (onPath(x, z));
		e.set((rng() - 0.5) * 0.5, rng() * Math.PI, (rng() - 0.5) * 0.5);
		q.setFromEuler(e);
		const h = 0.6 + rng() * 0.8;
		mtx.compose(v.set(x, 0.2 * h, z), q, s.set(1, h, 1));
		tufts.setMatrixAt(i, mtx);
	}
	const flowerColors = [0xffffff, 0xffe066, 0xff8fb1, 0xc39bff].map((c) => new THREE.Color(c));
	for (let i = 0; i < flowers.count; i++) {
		let x: number, z: number;
		do {
			x = (rng() - 0.5) * 140;
			z = -22 + rng() * 32;
		} while (onPath(x, z));
		mtx.compose(v.set(x, 0.12, z), q.identity(), s.setScalar(0.8 + rng() * 0.6));
		flowers.setMatrixAt(i, mtx);
		flowers.setColorAt(i, flowerColors[i % flowerColors.length]);
	}
	tufts.receiveShadow = flowers.receiveShadow = true;
	group.add(tufts, flowers);

	// Drifting clouds.
	const cloudMat = new THREE.MeshStandardMaterial({
		color: 0xffffff,
		roughness: 1,
		emissive: 0xdfeeff,
		emissiveIntensity: 0.25
	});
	const clouds: THREE.Group[] = [];
	for (let i = 0; i < 14; i++) {
		const cloud = new THREE.Group();
		const n = 4 + Math.floor(rng() * 4);
		for (let k = 0; k < n; k++) {
			const puff = new THREE.Mesh(blob, cloudMat);
			const r = 1.6 + rng() * 1.8;
			puff.scale.set(r * 1.3, r, r);
			puff.position.set(k * 2.2 - n, (rng() - 0.3) * 1.2, (rng() - 0.5) * 2);
			cloud.add(puff);
		}
		cloud.position.set(-150 + rng() * 300, 22 + rng() * 22, -60 - rng() * 70);
		cloud.userData.speed = 0.6 + rng() * 1.2;
		clouds.push(cloud);
		group.add(cloud);
	}

	mergeStatic(group, new Set<THREE.Object3D>([sky, sails, tufts, flowers, ...clouds]));

	const u = skyMat.uniforms;
	return {
		group,
		setTheme(theme) {
			const night = theme === 'night';
			(u.top.value as THREE.Color).set(night ? 0x0a1230 : 0x3f8fe0);
			(u.horizon.value as THREE.Color).set(night ? 0x2b3a68 : 0xcfe9ff);
			(u.sunColor.value as THREE.Color).set(night ? 0xdfe8ff : 0xffd999);
			u.sunSharpness.value = night ? 900 : 64;
			u.stars.value = night ? 1 : 0;
			cloudMat.color.set(night ? 0x8e9ac0 : 0xffffff);
			cloudMat.emissive.set(night ? 0x1c2440 : 0xdfeeff);
			windowMat.emissiveIntensity = night ? 2.2 : 0;
			houseWindowMat.emissiveIntensity = night ? 1.8 : 0;
			houseWindowMat.color.set(night ? 0xffd27a : 0xcfe3f2);
			windowMat.color.set(night ? 0xffd27a : 0xf3efe6);
		},
		update(dt) {
			for (const c of clouds) {
				c.position.x += c.userData.speed * dt;
				if (c.position.x > 160) c.position.x = -160;
			}
			sails.rotation.z -= dt * 0.35;
		}
	};
}
