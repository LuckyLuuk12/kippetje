import * as THREE from 'three';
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

	// Ground.
	const grassMat = new THREE.MeshStandardMaterial({ color: 0x6fae45, roughness: 0.95 });
	const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), grassMat);
	ground.rotation.x = -Math.PI / 2;
	ground.receiveShadow = true;
	group.add(ground);

	// A worn dirt strip where the farmer walks.
	const dirt = new THREE.Mesh(
		new THREE.PlaneGeometry(fieldWidth + 6, 3.2),
		new THREE.MeshStandardMaterial({ color: 0xb8915e, roughness: 1 })
	);
	dirt.rotation.x = -Math.PI / 2;
	dirt.position.set(0, 0.01, 0.2);
	dirt.receiveShadow = true;
	group.add(dirt);

	// Rolling hills.
	const hillGeo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
	const hillColors = [0x88c05a, 0x7bb44e, 0x9ccc6a, 0x6aa443];
	for (let i = 0; i < 9; i++) {
		const hill = new THREE.Mesh(
			hillGeo,
			new THREE.MeshStandardMaterial({ color: hillColors[i % hillColors.length], roughness: 1 })
		);
		const far = i < 4;
		hill.position.set(-90 + i * 24 + rng() * 10, -0.5, far ? -140 - rng() * 30 : -70 - rng() * 20);
		hill.scale.set(30 + rng() * 25, (far ? 22 : 12) + rng() * 10, 20 + rng() * 10);
		hill.receiveShadow = true;
		group.add(hill);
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

	// Trees.
	const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.9 });
	const leafMats = [0x4f8f3a, 0x5e9e40, 0x467f33].map(
		(c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })
	);
	const blob = new THREE.IcosahedronGeometry(1, 3);
	const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 4, 12);
	const treeSpots = [
		[fieldWidth / 2 + 6, -26],
		[fieldWidth / 2 + 14, -40],
		[fieldWidth / 2 - 2, -48],
		[-fieldWidth / 2 - 22, -44],
		[6, -55],
		[-8, -60]
	];
	for (const [x, z] of treeSpots) {
		const tree = new THREE.Group();
		const trunk = new THREE.Mesh(trunkGeo, trunkMat);
		trunk.position.y = 2;
		trunk.castShadow = true;
		tree.add(trunk);
		for (let k = 0; k < 4; k++) {
			const leaf = new THREE.Mesh(blob, leafMats[k % 3]);
			const r = 1.8 + rng() * 1.2;
			leaf.scale.setScalar(r);
			leaf.position.set((rng() - 0.5) * 2.4, 4.8 + rng() * 1.6, (rng() - 0.5) * 2);
			leaf.castShadow = true;
			tree.add(leaf);
		}
		tree.position.set(x, 0, z);
		tree.scale.setScalar(1 + rng() * 0.4);
		group.add(tree);
	}

	// Wooden fence behind the playfield.
	const woodMat = new THREE.MeshStandardMaterial({ color: 0x9a6b43, roughness: 0.85 });
	const postGeo = new THREE.BoxGeometry(0.22, 1.5, 0.22);
	const fenceZ = -3;
	const half = fieldWidth / 2 + 10;
	for (let x = -half; x <= half; x += 2.2) {
		const post = new THREE.Mesh(postGeo, woodMat);
		post.position.set(x, 0.75, fenceZ);
		post.castShadow = post.receiveShadow = true;
		group.add(post);
	}
	for (const y of [0.55, 1.15]) {
		const rail = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.14, 0.08), woodMat);
		rail.position.set(0, y, fenceZ + 0.14);
		rail.castShadow = rail.receiveShadow = true;
		group.add(rail);
	}

	// Grass tufts and flowers, instanced.
	const tuftGeo = new THREE.ConeGeometry(0.06, 0.5, 5);
	const tufts = new THREE.InstancedMesh(
		tuftGeo,
		new THREE.MeshStandardMaterial({ color: 0x5c9a37, roughness: 0.9 }),
		1400
	);
	const flowerGeo = new THREE.IcosahedronGeometry(0.09, 1);
	const flowers = new THREE.InstancedMesh(
		flowerGeo,
		new THREE.MeshStandardMaterial({ roughness: 0.6 }),
		260
	);
	const mtx = new THREE.Matrix4();
	const q = new THREE.Quaternion();
	const e = new THREE.Euler();
	const v = new THREE.Vector3();
	const s = new THREE.Vector3();
	for (let i = 0; i < tufts.count; i++) {
		let x: number, z: number;
		do {
			x = (rng() - 0.5) * (fieldWidth + 30);
			z = -18 + rng() * 26;
		} while (Math.abs(z - 0.2) < 1.7 && Math.abs(x) < fieldWidth / 2 + 3);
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
			x = (rng() - 0.5) * (fieldWidth + 30);
			z = -18 + rng() * 26;
		} while (Math.abs(z - 0.2) < 1.7 && Math.abs(x) < fieldWidth / 2 + 3);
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
	for (let i = 0; i < 9; i++) {
		const cloud = new THREE.Group();
		const n = 4 + Math.floor(rng() * 4);
		for (let k = 0; k < n; k++) {
			const puff = new THREE.Mesh(blob, cloudMat);
			const r = 1.6 + rng() * 1.8;
			puff.scale.set(r * 1.3, r, r);
			puff.position.set(k * 2.2 - n, (rng() - 0.3) * 1.2, (rng() - 0.5) * 2);
			cloud.add(puff);
		}
		cloud.position.set(-90 + rng() * 180, 22 + rng() * 22, -60 - rng() * 60);
		cloud.userData.speed = 0.6 + rng() * 1.2;
		clouds.push(cloud);
		group.add(cloud);
	}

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
			windowMat.color.set(night ? 0xffd27a : 0xf3efe6);
		},
		update(dt) {
			for (const c of clouds) {
				c.position.x += c.userData.speed * dt;
				if (c.position.x > 110) c.position.x = -110;
			}
		}
	};
}
