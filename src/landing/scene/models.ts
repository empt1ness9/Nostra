// @ts-nocheck -- imported 3D landing scene, written without strict index checks
import * as THREE from 'three';
import { seededRandom } from './math';

function createStrut(
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  const delta = new THREE.Vector3().subVectors(to, from);
  const length = delta.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 6), material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return mesh;
}

export function createProbe(metalNormalMap?: THREE.Texture | null): THREE.Group {
  const group = new THREE.Group();

  const dishMat = new THREE.MeshStandardMaterial({
    color: 0xcfd6e3,
    roughness: 0.8,
    metalness: 0.08,
    envMapIntensity: 0.25,
    side: THREE.DoubleSide,
  });
  const foilMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2b742,
    roughness: 0.16,
    metalness: 0.96,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    normalMap: metalNormalMap ?? null,
    normalScale: new THREE.Vector2(1.25, 1.25),
    envMapIntensity: 1.4,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xc2ccd8,
    roughness: 0.28,
    metalness: 0.88,
    envMapIntensity: 1.25,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x202536,
    roughness: 0.72,
    metalness: 0.26,
    envMapIntensity: 0.4,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.14,
    metalness: 0.1,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.55,
  });

  // High-gain parabolic dish
  const dishPoints: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const r = (i / 16) * 3.85;
    dishPoints.push(new THREE.Vector2(r, r * r * 0.084));
  }
  const dish = new THREE.Mesh(new THREE.LatheGeometry(dishPoints, 36), dishMat);
  dish.position.y = 0.82;
  group.add(dish);

  const dishRim = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.075, 10, 40), alloyMat);
  dishRim.rotation.x = Math.PI / 2;
  dishRim.position.y = 0.82 + 3.85 * 3.85 * 0.084;
  group.add(dishRim);

  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6;
    const p1 = new THREE.Vector3(Math.cos(angle) * 1.15, 0.76, Math.sin(angle) * 1.15);
    const p2 = new THREE.Vector3(Math.cos(angle) * 3.65, 1.85, Math.sin(angle) * 3.65);
    group.add(createStrut(p1, p2, 0.032, alloyMat));
  }

  // Feed horn & antenna
  const feedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.52, 16), alloyMat);
  feedBase.position.y = 3.12;
  group.add(feedBase);

  const feedCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 0.25, 16), foilMat);
  feedCap.position.y = 3.48;
  group.add(feedCap);

  const feedRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 24), cyanGlowMat);
  feedRing.rotation.x = Math.PI / 2;
  feedRing.position.y = 2.9;
  group.add(feedRing);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 1.35, 8), alloyMat);
  mast.position.y = 4.15;
  group.add(mast);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), cyanGlowMat);
  beacon.position.y = 4.85;
  group.add(beacon);

  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const p1 = new THREE.Vector3(Math.cos(angle) * 2.05, 1.15, Math.sin(angle) * 2.05);
    const p2 = new THREE.Vector3(Math.cos(angle) * 0.28, 3.05, Math.sin(angle) * 0.28);
    group.add(createStrut(p1, p2, 0.045, alloyMat));
  }

  // Decagonal bus
  const bus = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 1.2, 10), foilMat);
  bus.position.y = 0.08;
  group.add(bus);

  const busCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.54, 1.54, 0.16, 10), alloyMat);
  busCollar.position.y = 0.65;
  group.add(busCollar);

  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5 + 0.3;
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.08), darkMat);
    louver.position.set(Math.cos(angle) * 1.48, 0.08, Math.sin(angle) * 1.48);
    louver.rotation.y = -angle + Math.PI / 2;
    group.add(louver);

    if (i === 0 || i === 2) {
      const tracker = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.09), cyanGlowMat);
      tracker.position.set(Math.cos(angle) * 1.53, 0.42, Math.sin(angle) * 1.53);
      tracker.rotation.y = -angle + Math.PI / 2;
      group.add(tracker);
    }
  }

  const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.58, 0.65, 16), darkMat);
  thruster.position.y = -0.78;
  group.add(thruster);

  // Magnetometer truss boom
  const startX = 1.45;
  const endX = 9.25;
  const segments = 10;
  const rBoom = 0.21;
  const angles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  const ringVerts = (xPos: number) =>
    angles.map((a) => new THREE.Vector3(xPos, 0.06 + Math.cos(a) * rBoom, Math.sin(a) * rBoom));
  const firstRing = ringVerts(startX);
  const lastRing = ringVerts(endX);
  for (let i = 0; i < 3; i++) {
    group.add(createStrut(firstRing[i], lastRing[i], 0.024, alloyMat));
  }
  let prevRing = firstRing;
  for (let s = 1; s <= segments; s++) {
    const xPos = startX + ((endX - startX) * s) / segments;
    const nextRing = ringVerts(xPos);
    for (let i = 0; i < 3; i++) {
      const nextIdx = (i + 1) % 3;
      group.add(createStrut(nextRing[i], nextRing[nextIdx], 0.014, darkMat));
      group.add(createStrut(prevRing[i], nextRing[nextIdx], 0.012, alloyMat));
    }
    prevRing = nextRing;
  }

  const magHead = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.52, 12), alloyMat);
  magHead.rotation.z = Math.PI / 2;
  magHead.position.set(9.45, 0.06, 0);
  group.add(magHead);

  const magTip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), cyanGlowMat);
  magTip.position.set(9.78, 0.06, 0);
  group.add(magTip);

  // RTG boom
  group.add(
    createStrut(new THREE.Vector3(-1.35, -0.05, 0.4), new THREE.Vector3(-4.2, -0.58, 0.58), 0.065, darkMat),
  );
  group.add(
    createStrut(new THREE.Vector3(-1.35, -0.28, 0.25), new THREE.Vector3(-3.3, -0.42, 0.52), 0.032, alloyMat),
  );

  const rtgCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 1.55, 12), darkMat);
  rtgCore.rotation.z = -Math.PI / 2.15;
  rtgCore.position.set(-4.35, -0.62, 0.58);
  group.add(rtgCore);

  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.85, 0.04), darkMat);
    fin.position.set(-4.35, -0.62, 0.58);
    fin.rotation.z = -Math.PI / 2.15;
    fin.rotation.x = (i * Math.PI) / 4;
    group.add(fin);
  }

  // Science scan platform
  group.add(
    createStrut(new THREE.Vector3(0, -0.05, 1.35), new THREE.Vector3(0, -0.45, 3.35), 0.065, alloyMat),
  );
  group.add(
    createStrut(new THREE.Vector3(-0.35, -0.35, 1.35), new THREE.Vector3(-0.15, -0.48, 3.25), 0.03, darkMat),
  );

  const scanBox = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.58, 0.88), foilMat);
  scanBox.position.set(0, -0.48, 3.45);
  group.add(scanBox);

  const opticsBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 16), alloyMat);
  opticsBarrel.rotation.x = Math.PI / 2;
  opticsBarrel.position.set(0.14, -0.48, 3.98);
  group.add(opticsBarrel);

  const opticsRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 8, 20), cyanGlowMat);
  opticsRing.position.set(0.14, -0.48, 4.11);
  group.add(opticsRing);

  const narrowCam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.34, 12), alloyMat);
  narrowCam.rotation.x = Math.PI / 2;
  narrowCam.position.set(-0.22, -0.42, 3.96);
  group.add(narrowCam);

  const narrowLens = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), cyanGlowMat);
  narrowLens.position.set(-0.22, -0.42, 4.14);
  group.add(narrowLens);

  [-1, 1].forEach((side) => {
    const thrusterPod = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.11, 0.48, 12), alloyMat);
    thrusterPod.position.set(-0.45, 0.25, side * 1.65);
    thrusterPod.rotation.x = side * (Math.PI / 2.8);
    group.add(thrusterPod);

    const nozzleGlow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), cyanGlowMat);
    nozzleGlow.position.set(-0.45, 0.35, side * 1.85);
    group.add(nozzleGlow);
  });

  [-1, 1].forEach((side) => {
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.028, 5.8, 6), alloyMat);
    whip.rotation.x = side * 0.44;
    whip.rotation.z = 0.24;
    whip.position.set(-0.55, -1.75, side * 1.48);
    group.add(whip);
  });

  const rearAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 3.2, 6), alloyMat);
  rearAnt.rotation.x = Math.PI / 2;
  rearAnt.position.set(2.2, 0.32, 0);
  group.add(rearAnt);

  return group;
}

export function createStation(
  solarPanelTex: THREE.Texture,
  metalNormalMap?: THREE.Texture | null,
): THREE.Group {
  const group = new THREE.Group();

  const whiteHullMat = new THREE.MeshStandardMaterial({
    color: 0xe6eaf5,
    roughness: 0.56,
    metalness: 0.28,
    envMapIntensity: 0.75,
  });
  const grayHullMat = new THREE.MeshStandardMaterial({
    color: 0xd6dce8,
    roughness: 0.62,
    metalness: 0.24,
    envMapIntensity: 0.6,
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6bd,
    roughness: 0.34,
    metalness: 0.84,
    envMapIntensity: 1.05,
  });
  const radiatorMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fc,
    roughness: 0.42,
    metalness: 0.14,
    emissive: 0x1e293b,
    emissiveIntensity: 0.15,
    side: THREE.DoubleSide,
  });
  const goldNodeMat = new THREE.MeshPhysicalMaterial({
    color: 0xeab308,
    roughness: 0.22,
    metalness: 0.92,
    clearcoat: 0.3,
    normalMap: metalNormalMap ?? null,
    normalScale: new THREE.Vector2(1, 1),
    envMapIntensity: 1.25,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e2433,
    roughness: 0.68,
    metalness: 0.3,
    envMapIntensity: 0.4,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    map: solarPanelTex,
    roughness: 0.2,
    metalness: 0.65,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.24,
    side: THREE.DoubleSide,
  });
  const cupolaMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.1,
  });

  // Main integrated truss
  const halfLen = 7.4;
  const r = 0.22;
  const bays = 12;
  const corners: [number, number][] = [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
  ];

  corners.forEach(([cy, cz]) => {
    group.add(createStrut(new THREE.Vector3(-halfLen, cy, cz), new THREE.Vector3(halfLen, cy, cz), 0.028, trussMat));
  });

  for (let i = 0; i <= bays; i++) {
    const x = -halfLen + (i / bays) * (halfLen * 2);
    for (let c = 0; c < 4; c++) {
      const [y1, z1] = corners[c];
      const [y2, z2] = corners[(c + 1) % 4];
      group.add(createStrut(new THREE.Vector3(x, y1, z1), new THREE.Vector3(x, y2, z2), 0.018, trussMat));
      if (i < bays) {
        const nextX = -halfLen + ((i + 1) / bays) * (halfLen * 2);
        group.add(createStrut(new THREE.Vector3(x, y1, z1), new THREE.Vector3(nextX, y2, z2), 0.015, darkMat));
      }
    }
  }

  const centralHub = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.56, 0.62), trussMat);
  group.add(centralHub);

  [-3.1, 3.1].forEach((x) => {
    const rotaryJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.34, 16), goldNodeMat);
    rotaryJoint.rotation.z = Math.PI / 2;
    rotaryJoint.position.set(x, 0, 0);
    group.add(rotaryJoint);
  });

  [-1.9, 0, 1.9].forEach((x) => {
    const radBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8), trussMat);
    radBoom.rotation.x = Math.PI / 2;
    radBoom.position.set(x, 0.14, -0.45);
    group.add(radBoom);
    [-0.22, 0, 0.22].forEach((dx) => {
      const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 2.35), radiatorMat);
      radiator.position.set(x + dx, 0.18, -1.75);
      radiator.rotation.z = 0.18;
      group.add(radiator);
    });
  });

  [-6.25, -4.35, 4.35, 6.25].forEach((x, idx) => {
    const tilt = idx % 2 === 0 ? 0.22 : -0.18;
    const gimbal = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.72, 10), goldNodeMat);
    gimbal.rotation.x = Math.PI / 2;
    gimbal.position.set(x, 0, 0);
    group.add(gimbal);

    [-1, 1].forEach((dir) => {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 4.35, 8), goldNodeMat);
      mast.rotation.x = Math.PI / 2;
      mast.position.set(x, 0, dir * 2.45);
      group.add(mast);

      [-0.4, 0.4].forEach((wingOff) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.025, 4), solarMat);
        wing.position.set(x + wingOff, 0, dir * 2.52);
        wing.rotation.z = tilt;
        group.add(wing);
      });
    });
  });

  // Pressurized modules
  const zvezda = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 1.85, 16), grayHullMat);
  zvezda.rotation.x = Math.PI / 2;
  zvezda.position.set(0, -0.35, -3.15);
  group.add(zvezda);

  const zarya = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.65, 16), grayHullMat);
  zarya.rotation.x = Math.PI / 2;
  zarya.position.set(0, -0.35, -1.35);
  group.add(zarya);

  const zaryaBand = new THREE.Mesh(new THREE.CylinderGeometry(0.465, 0.465, 0.45, 16), goldNodeMat);
  zaryaBand.rotation.x = Math.PI / 2;
  zaryaBand.position.set(0, -0.35, -1.65);
  group.add(zaryaBand);

  [-1, 1].forEach((side) => {
    const rusSolar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.025, 0.62), solarMat);
    rusSolar.position.set(side * 1.25, -0.35, -2.6);
    rusSolar.rotation.x = 0.32;
    group.add(rusSolar);
  });

  const unity = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 1.05, 16), whiteHullMat);
  unity.rotation.x = Math.PI / 2;
  unity.position.set(0, -0.38, 0.05);
  group.add(unity);

  const destiny = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.65, 18), whiteHullMat);
  destiny.rotation.x = Math.PI / 2;
  destiny.position.set(0, -0.38, 1.45);
  group.add(destiny);

  const destinyCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.25, 18), trussMat);
  destinyCollar.rotation.x = Math.PI / 2;
  destinyCollar.position.set(0, -0.38, 1.45);
  group.add(destinyCollar);

  const harmony = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 1.1, 16), whiteHullMat);
  harmony.rotation.x = Math.PI / 2;
  harmony.position.set(0, -0.38, 2.85);
  group.add(harmony);

  const columbus = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.5, 16), whiteHullMat);
  columbus.rotation.z = Math.PI / 2;
  columbus.position.set(1.18, -0.38, 2.85);
  group.add(columbus);

  const kibo = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.85, 16), whiteHullMat);
  kibo.rotation.z = Math.PI / 2;
  kibo.position.set(-1.35, -0.38, 2.85);
  group.add(kibo);

  const kiboPorch = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.72), trussMat);
  kiboPorch.position.set(-2.55, -0.45, 2.85);
  group.add(kiboPorch);

  const airlock = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.8, 12), trussMat);
  airlock.rotation.z = Math.PI / 2;
  airlock.position.set(0.78, -0.38, 0.05);
  group.add(airlock);

  const cupolaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.22, 7), trussMat);
  cupolaBase.position.set(0, -0.92, 0.05);
  group.add(cupolaBase);

  const cupolaDome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), cupolaMat);
  cupolaDome.position.set(0, -1.04, 0.05);
  group.add(cupolaDome);

  const pma = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 0.78, 16), whiteHullMat);
  pma.rotation.x = Math.PI / 2;
  pma.position.set(0, -0.38, 3.82);
  group.add(pma);

  const dragon = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.55, 16), darkMat);
  dragon.rotation.x = Math.PI / 2;
  dragon.position.set(0, -0.38, 4.46);
  group.add(dragon);

  return group;
}

export interface RocketAssembly {
  rocket: THREE.Group;
  plumeGroup: THREE.Group;
  plumeMat: THREE.MeshBasicMaterial;
  corePlumeMat: THREE.MeshBasicMaterial;
  haloMat: THREE.SpriteMaterial;
}

export function createRocket(
  glowTex: THREE.Texture,
  metalNormalMap?: THREE.Texture | null,
): RocketAssembly {
  const rocket = new THREE.Group();

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6fc,
    roughness: 0.38,
    metalness: 0.14,
    clearcoat: 0.45,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.9,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x161a26,
    roughness: 0.65,
    metalness: 0.32,
    envMapIntensity: 0.5,
  });
  const nozzleMat = new THREE.MeshStandardMaterial({
    color: 0xa6b2c9,
    roughness: 0.32,
    metalness: 0.88,
    normalMap: metalNormalMap ?? null,
    normalScale: new THREE.Vector2(0.4, 0.4),
    envMapIntensity: 1.1,
  });
  const cabinGlowMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.8,
    roughness: 0.1,
  });

  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 4.4, 24), hullMat);
  stage1.position.y = -0.2;
  rocket.add(stage1);

  const raceway = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.3, 0.08), darkMat);
  raceway.position.set(0.4, -0.2, 0);
  rocket.add(raceway);

  const interstage = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.95, 24), darkMat);
  interstage.position.y = 2.45;
  rocket.add(interstage);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const gridFin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, 0.04), nozzleMat);
    gridFin.position.set(Math.cos(a) * 0.48, 2.68, Math.sin(a) * 0.48);
    gridFin.rotation.y = -a;
    gridFin.rotation.z = 0.08;
    rocket.add(gridFin);
  }

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.45, 8), darkMat);
    leg.position.set(Math.cos(a) * 0.43, -1.72, Math.sin(a) * 0.43);
    leg.rotation.y = -a;
    leg.rotation.z = Math.cos(a) * 0.06;
    rocket.add(leg);
  }

  const octaweb = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.46, 0.34, 20), darkMat);
  octaweb.position.y = -2.52;
  rocket.add(octaweb);

  const centerEngine = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.24, 12), nozzleMat);
  centerEngine.position.y = -2.74;
  rocket.add(centerEngine);

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.095, 0.22, 10), nozzleMat);
    engine.position.set(Math.cos(a) * 0.28, -2.73, Math.sin(a) * 0.28);
    rocket.add(engine);
  }

  const stage2 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.35, 24), hullMat);
  stage2.position.y = 3.58;
  rocket.add(stage2);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.92, 24), hullMat);
  trunk.position.y = 4.72;
  rocket.add(trunk);

  const trunkSolar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.43, 0.43, 0.78, 16, 1, true, 0, Math.PI),
    darkMat,
  );
  trunkSolar.position.y = 4.72;
  rocket.add(trunkSolar);

  [-1, 1].forEach((side) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.75, 0.04), hullMat);
    fin.position.set(side * 0.48, 4.72, 0);
    rocket.add(fin);
  });

  const capsulePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const r = Math.max(0.02, 0.43 * Math.pow(1 - t * 0.86, 0.62));
    capsulePts.push(new THREE.Vector2(r, t * 1.18));
  }
  const capsule = new THREE.Mesh(new THREE.LatheGeometry(capsulePts, 24), hullMat);
  capsule.position.y = 5.18;
  rocket.add(capsule);

  const noseCap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), darkMat);
  noseCap.position.y = 6.38;
  rocket.add(noseCap);

  const heatShield = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.14, 24), darkMat);
  heatShield.position.y = 5.22;
  rocket.add(heatShield);

  const windowGlow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.12), cabinGlowMat);
  windowGlow.position.set(0, 5.74, 0.34);
  rocket.add(windowGlow);

  // Exhaust plume
  const plumeGroup = new THREE.Group();
  plumeGroup.position.y = -2.82;

  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0xff8c2b,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const plumeGeo = new THREE.ConeGeometry(0.58, 4.6, 18, 1, true);
  plumeGeo.translate(0, -2.3, 0);
  plumeGroup.add(new THREE.Mesh(plumeGeo, plumeMat));

  const corePlumeMat = new THREE.MeshBasicMaterial({
    color: 0xfff5d6,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreGeo = new THREE.ConeGeometry(0.28, 2.8, 14);
  coreGeo.translate(0, -1.4, 0);
  plumeGroup.add(new THREE.Mesh(coreGeo, corePlumeMat));

  const haloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffaf42,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.y = -0.35;
  haloSprite.scale.set(3.2, 3.2, 1);
  plumeGroup.add(haloSprite);

  rocket.add(plumeGroup);
  return { rocket, plumeGroup, plumeMat, corePlumeMat, haloMat };
}

export function createShuttle(
  solarPanelTex: THREE.Texture,
  metalNormalMap?: THREE.Texture | null,
): THREE.Group {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2b742,
    roughness: 0.18,
    metalness: 0.94,
    clearcoat: 0.3,
    normalMap: metalNormalMap ?? null,
    normalScale: new THREE.Vector2(1.1, 1.1),
    envMapIntensity: 1.35,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2e6,
    roughness: 0.28,
    metalness: 0.88,
    envMapIntensity: 1.15,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    map: solarPanelTex,
    roughness: 0.22,
    metalness: 0.65,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.24,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.65,
    roughness: 0.15,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.35, 6), goldMat);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const dishPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const r = (i / 10) * 0.95;
    dishPts.push(new THREE.Vector2(r, r * r * 0.22));
  }
  const dish = new THREE.Mesh(new THREE.LatheGeometry(dishPts, 24), silverMat);
  dish.rotation.x = -Math.PI / 2;
  dish.position.set(0, 0, -0.72);
  group.add(dish);

  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.55, 8), silverMat);
  feed.rotation.x = Math.PI / 2;
  feed.position.set(0, 0, -1.05);
  group.add(feed);

  const feedTip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), glowMat);
  feedTip.position.set(0, 0, -1.34);
  group.add(feedTip);

  [-1, 1].forEach((side) => {
    const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), silverMat);
    yoke.rotation.z = Math.PI / 2;
    yoke.position.set(side * 0.95, 0, 0);
    group.add(yoke);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.04, 1.05), solarMat);
    wing.position.set(side * 2.45, 0, 0);
    wing.rotation.x = 0.28;
    group.add(wing);
  });

  const busEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.45, 12), silverMat);
  busEnd.position.set(0, -0.78, 0.2);
  group.add(busEnd);

  const thrusterGlow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), glowMat);
  thrusterGlow.position.set(0, -1.02, 0.2);
  group.add(thrusterGlow);

  return group;
}

export function createAtmosphere(
  radius: number,
  dayColor: number,
  intensity: number,
  power: number,
  sunPosition: THREE.Vector3,
  nightColor = 0x8b5cf6,
): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 72, 54);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(dayColor) },
      uNightColor: { value: new THREE.Color(nightColor) },
      uIntensity: { value: intensity },
      uPower: { value: power },
      uSunDir: { value: sunPosition.clone().normalize() },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uNightColor;
      uniform float uIntensity;
      uniform float uPower;
      uniform vec3 uSunDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(dot(vWorldNormal, viewDir), 0.0, 1.0);
        float outerFade = smoothstep(0.0, 0.34, ndotv);
        float fresnel = pow(1.0 - ndotv, uPower) * outerFade;
        float sunDot = dot(vWorldNormal, uSunDir);
        float daySide = smoothstep(-0.32, 0.58, sunDot);
        float nightRim = smoothstep(0.15, -0.65, sunDot) * 0.42;
        vec3 atmosCol = mix(uNightColor, uColor, daySide);
        float glow = fresnel * max(mix(0.24, 1.05, daySide), nightRim) * uIntensity;
        gl_FragColor = vec4(atmosCol * glow, clamp(glow, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    fog: false,
  });
  return new THREE.Mesh(geo, mat);
}

export function createAsteroidGeometry(
  seed: number,
  detail: number,
  variant = 0,
): THREE.IcosahedronGeometry {
  const rng = seededRandom(seed);
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const phases = [rng() * 6.28, rng() * 6.28, rng() * 6.28, rng() * 6.28];
  const plane1 = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize();
  const plane2 = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize();

  interface RockCrater {
    dir: THREE.Vector3;
    rad: number;
    depth: number;
  }
  const craters: RockCrater[] = [];
  if (variant === 3) {
    craters.push(
      { dir: new THREE.Vector3(0.75, 0.45, 0.48).normalize(), rad: 0.68, depth: 0.34 },
      { dir: new THREE.Vector3(-0.62, -0.58, 0.52).normalize(), rad: 0.54, depth: 0.28 },
    );
  }
  for (let i = 0; i < 12; i++) {
    craters.push({
      dir: new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize(),
      rad: 0.13 + Math.pow(rng(), 1.8) * 0.28,
      depth: 0.12 + rng() * 0.13,
    });
  }

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let scale = 1;
    if (variant === 0) {
      const ax = Math.abs(v.x);
      const waist = Math.exp(-Math.pow(ax / 0.24, 2)) * 0.42;
      const lobe = v.x > 0 ? 1.32 : 1.15;
      scale *= 0.86 + ax * 0.36 * lobe - waist;
      v.y *= 0.78 + (v.x < 0 ? 0.12 : 0);
      v.z *= 0.82;
    } else if (variant === 1) {
      v.x *= 1.48;
      v.y = v.y * 0.72 + (v.x * v.x - 0.35) * 0.22;
      v.z *= 0.76;
      const saddle = Math.exp(-Math.pow(v.x / 0.42, 2)) * (v.y > 0 ? 0.22 : 0.08);
      scale -= saddle;
    } else if (variant === 2) {
      const ridge = Math.exp(-Math.pow(v.y / 0.22, 2)) * 0.24;
      const facet = (Math.abs(v.x) + Math.abs(v.z)) * 0.08;
      scale += ridge + facet - Math.abs(v.y) * 0.24;
    } else if (variant === 3) {
      const d1 = Math.abs(v.dot(plane1));
      const d2 = Math.abs(v.dot(plane2));
      scale -= Math.max(0, d1 - 0.52) * 0.35;
      scale -= Math.max(0, d2 - 0.58) * 0.3;
    } else {
      v.y *= 0.54;
      v.x *= 1.24;
      const d1 = Math.abs(v.dot(plane1));
      const d2 = Math.abs(v.dot(plane2));
      scale -= Math.max(0, d1 - 0.45) * 0.48;
      scale -= Math.max(0, d2 - 0.55) * 0.36;
    }

    let freq = 2.25;
    let amp = variant === 2 ? 0.16 : 0.21;
    for (let o = 0; o < 4; o++) {
      const n =
        (Math.sin(v.x * freq + phases[0]) +
          Math.sin(v.y * freq * 1.3 + phases[1]) +
          Math.sin(v.z * freq * 0.9 + phases[2]) +
          Math.sin((v.x + v.y + v.z) * freq * 1.1 + phases[3])) /
        4;
      scale += amp * (o >= 1 ? 0.5 - Math.abs(n) : n);
      freq *= 2.25;
      amp *= 0.45;
    }

    for (let c = 0; c < craters.length; c++) {
      const dot = v.dot(craters[c].dir);
      const cosRad = Math.cos(craters[c].rad);
      if (dot > cosRad) {
        const u = (dot - cosRad) / (1 - cosRad);
        const rim = Math.exp(-Math.pow((u - 0.16) / 0.12, 2)) * 0.045;
        const bowl = Math.sin(Math.min(u * 1.35, 1) * (Math.PI / 2)) * (1 - 0.25 * u);
        scale += rim - craters[c].depth * bowl;
      }
    }

    v.multiplyScalar(Math.max(scale, 0.34));
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  const smoothAcc: Record<string, [number, number, number]> = {};
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(4)}|${pos.getY(i).toFixed(4)}|${pos.getZ(i).toFixed(4)}`;
    const bucket = smoothAcc[key] || (smoothAcc[key] = [0, 0, 0]);
    bucket[0] += norm.getX(i);
    bucket[1] += norm.getY(i);
    bucket[2] += norm.getZ(i);
  }
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(4)}|${pos.getY(i).toFixed(4)}|${pos.getZ(i).toFixed(4)}`;
    const bucket = smoothAcc[key];
    const len = Math.hypot(bucket[0], bucket[1], bucket[2]) || 1;
    norm.setXYZ(i, bucket[0] / len, bucket[1] / len, bucket[2] / len);
  }

  return geo;
}
