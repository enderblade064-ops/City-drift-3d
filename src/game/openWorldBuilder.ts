import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { getMapDistrictName } from './worldMapMath';

export const OPEN_AVENUE_XS = [-192, -96, 0, 96, 192] as const;
export const OPEN_STREET_ZS = [-192, -96, 0, 96, 192] as const;
export const OPEN_ROAD_WIDTH = 14.4;
export const OPEN_HALF_ROAD = OPEN_ROAD_WIDTH / 2;

export const WORLD_BOUNDS = {
  minX: -256,
  maxX: 282,
  minZ: -545,
  maxZ: 304,
};

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface StuntRampDef {
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  dirX: number;
  dirZ: number;
}

export interface ServiceBayDef {
  x: number;
  z: number;
  radius: number;
  label: string;
}

export interface OpenWorldHandle {
  group: THREE.Group;
  colliders: BoxCollider[];
  ramps: StuntRampDef[];
  serviceBays: ServiceBayDef[];
  groundHeightAt: (x: number, z: number) => number;
  getDistrictName: (x: number, z: number) => string;
  setWetness: (wet: boolean) => void;
  setNightGlow: (nightFactor: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function buildBlockLetter(
  ch: string,
  mat: THREE.Material,
  trussMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const addBar = (x: number, y: number, w: number, h: number, rotZ = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.7), mat);
    m.position.set(x, y, 0);
    m.rotation.z = rotZ;
    g.add(m);
  };

  const H = 9.0;
  const T = 1.65;
  switch (ch) {
    case 'V':
      addBar(-1.6, 0, T, H + 0.5, 0.22);
      addBar(1.6, 0, T, H + 0.5, -0.22);
      break;
    case 'I':
      addBar(0, 0, T, H);
      addBar(0, H / 2 - T / 2, 4.2, T * 0.8);
      addBar(0, -H / 2 + T / 2, 4.2, T * 0.8);
      break;
    case 'N':
      addBar(-2.2, 0, T, H);
      addBar(2.2, 0, T, H);
      addBar(0, 0, T, H + 1.0, 0.44);
      break;
    case 'E':
      addBar(-2.0, 0, T, H);
      addBar(0.6, H / 2 - T / 2, 4.6, T);
      addBar(0.2, 0, 3.8, T);
      addBar(0.6, -H / 2 + T / 2, 4.6, T);
      break;
    case 'W':
      addBar(-2.8, 0, T * 0.9, H, 0.14);
      addBar(-0.9, -0.6, T * 0.85, H * 0.82, -0.2);
      addBar(0.9, -0.6, T * 0.85, H * 0.82, 0.2);
      addBar(2.8, 0, T * 0.9, H, -0.14);
      break;
    case 'O':
      addBar(-2.1, 0, T, H);
      addBar(2.1, 0, T, H);
      addBar(0, H / 2 - T / 2, 4.6, T);
      addBar(0, -H / 2 + T / 2, 4.6, T);
      break;
    case 'D':
      addBar(-2.1, 0, T, H);
      addBar(2.0, 0, T, H - 1.4);
      addBar(0, H / 2 - T / 2, 4.2, T);
      addBar(0, -H / 2 + T / 2, 4.2, T);
      break;
    default:
      addBar(0, 0, T, H);
  }

  for (const sx of [-1.6, 1.6]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 12, 0.42), trussMat);
    leg.position.set(sx, -2.5, -1.8);
    leg.rotation.x = 0.28;
    g.add(leg);
  }
  return g;
}

function createCurvedPalmFrondGeometry(): THREE.BufferGeometry {
  const segments = 9;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = t * 2.65;
    const y = Math.sin(t * Math.PI * 0.78) * 0.36 - t * t * 0.82;
    const halfW = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.34 + (1 - t) * 0.06;

    positions.push(x, y - 0.04, -halfW);
    positions.push(x, y + 0.035, 0);
    positions.push(x, y - 0.04, halfW);

    uvs.push(t, 0, t, 0.5, t, 1);
  }

  for (let i = 0; i < segments; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    indices.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
    indices.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createPalmTreeMesh(
  trunkGeo: THREE.CylinderGeometry,
  frondGeo: THREE.BufferGeometry,
  trunkMat: THREE.Material,
  frondMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const palm = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 4.6;
  trunk.rotation.z = 0.045;
  trunk.castShadow = true;
  palm.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(-0.2, 9.05, 0);
  for (let f = 0; f < 9; f++) {
    const angle = (f / 9) * Math.PI * 2 + (f % 2) * 0.14;
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.rotation.y = -angle;
    frond.rotation.z = f % 2 === 0 ? 0.18 : -0.06;
    frond.castShadow = true;
    crown.add(frond);
  }
  palm.add(crown);
  palm.scale.setScalar(scale);
  return palm;
}

function createLeafyTreeMesh(
  trunkGeo: THREE.CylinderGeometry,
  crownGeoA: THREE.DodecahedronGeometry,
  crownGeoB: THREE.DodecahedronGeometry,
  trunkMat: THREE.Material,
  leafMatA: THREE.Material,
  leafMatB: THREE.Material,
  scale = 1,
): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.75;
  trunk.castShadow = true;
  tree.add(trunk);

  const clusters: [number, number, number, number, boolean][] = [
    [0, 3.9, 0, 0.85, false],
    [-0.95, 3.65, 0.55, 0.95, true],
    [0.95, 3.75, -0.45, 0.9, false],
    [0.25, 4.75, 0.45, 0.88, true],
    [-0.45, 4.55, -0.65, 0.82, false],
    [0.55, 3.45, 0.85, 0.78, true],
  ];

  for (const [cx, cy, cz, cs, alt] of clusters) {
    const c = new THREE.Mesh(alt ? crownGeoB : crownGeoA, alt ? leafMatB : leafMatA);
    c.position.set(cx, cy, cz);
    c.scale.set(cs * 1.15, cs * 0.78, cs * 1.1);
    c.castShadow = true;
    c.receiveShadow = true;
    tree.add(c);
  }

  tree.scale.setScalar(scale);
  return tree;
}

export function createOpenWorld(
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
): OpenWorldHandle {
  const root = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const ramps: StuntRampDef[] = [];
  const serviceBays: ServiceBayDef[] = [];
  const disposables: { dispose: () => void }[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // === SHARED MATERIALS ===
  const roadMatNS = track(
    new THREE.MeshStandardMaterial({
      map: textures.roadAlbedoTwoWay,
      roughnessMap: textures.roadRoughness,
      normalMap: textures.roadNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.98,
      metalness: 0.02,
      envMapIntensity: 0.22,
    }),
  );

  const roadTexLong = track(textures.roadAlbedoTwoWay.clone());
  roadTexLong.repeat.set(1, 16);
  roadTexLong.needsUpdate = true;
  const roadRoughLong = track(textures.roadRoughness.clone());
  roadRoughLong.repeat.set(1, 16);
  roadRoughLong.needsUpdate = true;
  const roadNormLong = track(textures.roadNormal.clone());
  roadNormLong.repeat.set(2, 32);
  roadNormLong.needsUpdate = true;
  roadMatNS.map = roadTexLong;
  roadMatNS.roughnessMap = roadRoughLong;
  roadMatNS.normalMap = roadNormLong;

  const hwyRoadMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.roadAlbedoTwoWay,
      roughnessMap: textures.roadRoughness,
      normalMap: textures.roadNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.96,
      metalness: 0.02,
      envMapIntensity: 0.22,
    }),
  );

  const intersectionMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.intersectionAlbedo,
      roughnessMap: textures.roadRoughness,
      normalMap: textures.roadNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.98,
      metalness: 0.02,
      envMapIntensity: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const subAsphaltMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x181b22,
      roughness: 0.88,
      metalness: 0.06,
    }),
  );

  const sidewalkMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.sidewalkAlbedo,
      normalMap: textures.sidewalkNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.8,
      metalness: 0.06,
    }),
  );

  const travertinePlazaMat = track(
    new THREE.MeshPhysicalMaterial({
      map: textures.travertinePlazaAlbedo,
      roughness: 0.22,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.45,
    }),
  );

  const sandMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.sandAlbedo,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );

  const desertMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.desertGroundAlbedo,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );

  const hillMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.hillGrassAlbedo,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );

  const distantMountainMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b7496,
      roughness: 0.92,
      metalness: 0.04,
      envMapIntensity: 0.5,
    }),
  );

  const oceanMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b577c,
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.68, 0.68),
      roughness: 0.12,
      metalness: 0.58,
      envMapIntensity: 1.25,
    }),
  );

  const saltonSeaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16698e,
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.14,
      metalness: 0.5,
      envMapIntensity: 1.15,
    }),
  );

  const runwayMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.runwayAlbedo,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );

  const pierWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7c583a,
      roughness: 0.85,
      metalness: 0.05,
    }),
  );

  const rampMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.rampAlbedo,
      roughness: 0.55,
      metalness: 0.12,
    }),
  );

  const repairFloorMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.repairBayAlbedo,
      roughness: 0.45,
      metalness: 0.25,
      emissive: 0x064e3b,
      emissiveIntensity: 0.12,
    }),
  );

  const repairGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.55,
    }),
  );

  const buildingMaterials = textures.buildingFacades.map((tex) =>
    track(
      new THREE.MeshStandardMaterial({
        map: tex,
        normalMap: textures.buildingNormal,
        normalScale: new THREE.Vector2(0.6, 0.6),
        roughnessMap: textures.buildingRoughness,
        roughness: 0.88,
        metalness: 0.58,
        envMapIntensity: 0.95,
        emissive: 0x111827,
        emissiveMap: tex,
        emissiveIntensity: 0.1,
      }),
    ),
  );

  const concreteTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x52524e,
      map: textures.concreteWeathered,
      roughness: 0.84,
      metalness: 0.08,
    }),
  );

  const weatheredWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb6b2a8,
      map: textures.concreteWeathered,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const whiteMarbleMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.24,
      metalness: 0.06,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.15,
    }),
  );

  const solarPanelMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e3a8a,
      roughness: 0.14,
      metalness: 0.72,
      clearcoat: 0.9,
      envMapIntensity: 1.35,
    }),
  );

  const scrubGrassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x677544,
      roughness: 0.92,
      metalness: 0.01,
    }),
  );

  const whiteSignMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.18,
      roughness: 0.4,
    }),
  );

  const poleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3f3f46,
      metalness: 0.84,
      roughness: 0.3,
    }),
  );

  const lampGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.62,
    }),
  );

  const beaconRedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xff2222,
      emissiveIntensity: 0.75,
    }),
  );

  const ferrisRimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.58,
    }),
  );

  const billboardMaterials = textures.billboards.map((tex) =>
    track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.35,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.1,
      }),
    ),
  );

  const trunkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x544030, roughness: 0.92 }),
  );
  const palmFrondMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4d7a42,
      roughness: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  const broadleafMatA = track(
    new THREE.MeshStandardMaterial({ color: 0x457034, roughness: 0.78 }),
  );
  const broadleafMatB = track(
    new THREE.MeshStandardMaterial({ color: 0x5d8d40, roughness: 0.76 }),
  );
  const awningMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.awningStriped,
      roughness: 0.8,
      metalness: 0.05,
    }),
  );
  const craneYellowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.48,
      metalness: 0.45,
    }),
  );

  // === 1. FULL ISLAND LANDMASS, PACIFIC OCEAN & METROPOLITAN ROAD GRID ===
  const oceanGeo = track(new THREE.PlaneGeometry(2400, 2600));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(0, -0.45, -120);
  oceanMesh.receiveShadow = true;
  root.add(oceanMesh);

  // Island main natural ground apron (covers Bixby / Vandenberg / Taponga / Fillmore / San Jacinto)
  const islandBaseGeo = track(new THREE.PlaneGeometry(545, 860));
  islandBaseGeo.rotateX(-Math.PI / 2);
  const islandBase = new THREE.Mesh(islandBaseGeo, hillMat);
  islandBase.position.set(12, -0.08, -125);
  islandBase.receiveShadow = true;
  root.add(islandBase);

  // Urban Los Santos metro asphalt base (LA, Beverly Hills, Compton, Long Beach, IW, Paramount)
  const baseAsphalt = new THREE.Mesh(
    track(new THREE.PlaneGeometry(465, 515)),
    subAsphaltMat,
  );
  baseAsphalt.rotation.x = -Math.PI / 2;
  baseAsphalt.position.set(16, 0, 35);
  baseAsphalt.receiveShadow = true;
  root.add(baseAsphalt);

  // Road Grid: 5 N-S Avenues + 5 E-W Streets + 25 Intersections
  const roadLength = 408;
  const nsGeo = track(new THREE.PlaneGeometry(OPEN_ROAD_WIDTH, roadLength));
  nsGeo.rotateX(-Math.PI / 2);
  for (const ax of OPEN_AVENUE_XS) {
    const strip = new THREE.Mesh(nsGeo, roadMatNS);
    strip.position.set(ax, 0.02, 0);
    strip.receiveShadow = true;
    root.add(strip);
  }

  const ewGeo = track(new THREE.PlaneGeometry(OPEN_ROAD_WIDTH, roadLength));
  ewGeo.rotateX(-Math.PI / 2);
  for (const sz of OPEN_STREET_ZS) {
    const strip = new THREE.Mesh(ewGeo, roadMatNS);
    strip.rotation.y = Math.PI / 2;
    strip.position.set(0, 0.026, sz);
    strip.receiveShadow = true;
    root.add(strip);
  }

  const interGeo = track(new THREE.PlaneGeometry(OPEN_ROAD_WIDTH + 0.6, OPEN_ROAD_WIDTH + 0.6));
  interGeo.rotateX(-Math.PI / 2);
  for (const ax of OPEN_AVENUE_XS) {
    for (const sz of OPEN_STREET_ZS) {
      const inter = new THREE.Mesh(interGeo, intersectionMat);
      inter.position.set(ax, 0.036, sz);
      inter.receiveShadow = true;
      root.add(inter);
    }
  }

  // === EXTENDED SOUTHERN CALIFORNIA HIGHWAYS (NORTH & SOUTH ISLAND ARTERIES) ===
  const addHighwaySegment = (
    cx: number,
    cz: number,
    length: number,
    isEW: boolean,
    y = 0.024,
  ) => {
    const geo = track(new THREE.PlaneGeometry(OPEN_ROAD_WIDTH, length));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, hwyRoadMat);
    if (isEW) mesh.rotation.y = Math.PI / 2;
    mesh.position.set(cx, y, cz);
    mesh.receiveShadow = true;
    root.add(mesh);
  };

  // Central Senora I-5 Northbound to Salton Sea & Fillmore (-204 -> -518) + Causeway Bridge over Salton Sea
  addHighwaySegment(0, -250, 92, false, 0.024);
  addHighwaySegment(0, -342, 98, false, 0.28); // Causeway bridge over Salton Sea
  addHighwaySegment(0, -455, 132, false, 0.024);

  // West PCH Highway (-192) North to Vandenberg (-204 -> -395) & South to LAIS (+204 -> +262)
  addHighwaySegment(-192, -300, 194, false, 0.024);
  addHighwaySegment(-192, 234, 62, false, 0.024);

  // East San Jacinto Freeway (+192) North to Bakersfield (-204 -> -425) & South to Long Beach (+204 -> +254)
  addHighwaySegment(192, -315, 224, false, 0.024);
  addHighwaySegment(192, 229, 52, false, 0.024);

  // Central-South Route (x = 0, +204 -> +254) linking Compton & Terminal Island
  addHighwaySegment(0, 229, 52, false, 0.024);

  // East-West Cross-Island Highways:
  // 1) Victorville / Salton City / Vandenberg Corridor (z = -265)
  addHighwaySegment(-4, -265, 392, true, 0.028);
  // 2) Mount San Jacinto / Bakersfield / Bixby Loop (z = -395)
  addHighwaySegment(0, -395, 398, true, 0.028);
  // 3) South Harbor / LAIS Airport / Terminal Island / Long Beach Blvd (z = +252)
  addHighwaySegment(0, 252, 398, true, 0.028);

  // Intersection pads at major highway junctions
  for (const [ix, iz] of [
    [-192, -265],
    [0, -265],
    [192, -265],
    [-192, -395],
    [0, -395],
    [192, -395],
    [-192, 252],
    [0, 252],
    [192, 252],
  ]) {
    const pad = new THREE.Mesh(interGeo, intersectionMat);
    pad.position.set(ix, 0.036, iz);
    pad.receiveShadow = true;
    root.add(pad);
  }

  // === 1B. REFLECTIVE TRAVERTINE STONE SHOWCASE PROMENADES (FLANKING START AVENUE) ===
  // Mirrors Attachment 1's glossy travertine stone plaza floor along the curbs while leaving asphalt crisp
  const plazaSlabEast = new THREE.Mesh(
    track(new THREE.PlaneGeometry(11.5, 56)),
    travertinePlazaMat,
  );
  plazaSlabEast.rotation.x = -Math.PI / 2;
  plazaSlabEast.position.set(12.2, 0.036, 94);
  plazaSlabEast.receiveShadow = true;
  root.add(plazaSlabEast);

  const plazaSlabWest = new THREE.Mesh(
    track(new THREE.PlaneGeometry(6.8, 56)),
    travertinePlazaMat,
  );
  plazaSlabWest.rotation.x = -Math.PI / 2;
  plazaSlabWest.position.set(-10.4, 0.036, 94);
  plazaSlabWest.receiveShadow = true;
  root.add(plazaSlabWest);

  // Subtle architectural stone portico frame on West edge of showcase plaza (does not obstruct driving)
  const porticoGroup = new THREE.Group();
  porticoGroup.position.set(-14, 0.14, 96);
  const porticoPillarGeo = track(new THREE.BoxGeometry(2.4, 9.2, 2.4));
  for (const pz of [-10, 10]) {
    const pil = new THREE.Mesh(porticoPillarGeo, weatheredWallMat);
    pil.position.set(0, 4.6, pz);
    pil.castShadow = !isSoftwareGl;
    pil.receiveShadow = true;
    porticoGroup.add(pil);
  }
  const porticoCanopy = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.6, 1.3, 25)),
    weatheredWallMat,
  );
  porticoCanopy.position.set(1.2, 9.6, 0);
  porticoCanopy.castShadow = !isSoftwareGl;
  porticoGroup.add(porticoCanopy);
  root.add(porticoGroup);
  colliders.push({ minX: -16.2, maxX: -11.8, minZ: 84, maxZ: 108 });

  // === 2. SANTA MONICA BEACH, MALIBU COAST, & SANTA MONICA PIER (WEST) ===
  const beachGeo = track(new THREE.PlaneGeometry(82, 820, 8, 12));
  beachGeo.rotateX(-Math.PI / 2);
  const beachMesh = new THREE.Mesh(beachGeo, sandMat);
  beachMesh.position.set(-240, -0.02, -90);
  beachMesh.rotation.z = 0.011;
  beachMesh.receiveShadow = true;
  root.add(beachMesh);

  // Fillmore northern golden sand beach spit
  const fillmoreBeachGeo = track(new THREE.PlaneGeometry(150, 110));
  fillmoreBeachGeo.rotateX(-Math.PI / 2);
  const fillmoreBeach = new THREE.Mesh(fillmoreBeachGeo, sandMat);
  fillmoreBeach.position.set(-55, -0.01, -512);
  fillmoreBeach.receiveShadow = true;
  root.add(fillmoreBeach);

  // Santa Monica / Del Perro Pier jutting West at z = 0
  const pierEntranceRamp = new THREE.Mesh(
    track(new THREE.BoxGeometry(16, 0.25, 13.5)),
    pierWoodMat,
  );
  pierEntranceRamp.position.set(-207, 0.42, 0);
  pierEntranceRamp.rotation.z = -0.052;
  pierEntranceRamp.receiveShadow = true;
  root.add(pierEntranceRamp);

  const pierDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(118, 0.35, 13.5)),
    pierWoodMat,
  );
  pierDeck.position.set(-273, 0.78, 0);
  pierDeck.receiveShadow = true;
  root.add(pierDeck);

  const pierPlaza = new THREE.Mesh(
    track(new THREE.BoxGeometry(28, 0.35, 28)),
    pierWoodMat,
  );
  pierPlaza.position.set(-340, 0.78, 0);
  pierPlaza.receiveShadow = true;
  root.add(pierPlaza);

  const pilingGeo = track(new THREE.CylinderGeometry(0.28, 0.32, 4.5, 8));
  for (let px = -218; px >= -348; px -= 16) {
    for (const pz of [-6.2, 6.2]) {
      const pile = new THREE.Mesh(pilingGeo, concreteTrimMat);
      pile.position.set(px, -1.2, pz);
      root.add(pile);

      const post = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.08, 0.1, 3.6, 6)),
        poleMat,
      );
      post.position.set(px, 2.6, pz);
      root.add(post);

      const orb = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.22, 8, 8)),
        lampGlowMat,
      );
      orb.position.set(px, 4.45, pz);
      root.add(orb);
    }
  }

  // Animated Ferris Wheel on Santa Monica Pier
  const ferrisWheelGroup = new THREE.Group();
  ferrisWheelGroup.position.set(-336, 11.2, -11);
  const ferrisRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(8.5, 0.28, 10, 28)),
    ferrisRimMat,
  );
  ferrisWheelGroup.add(ferrisRing);

  const spokeGeoF = track(new THREE.BoxGeometry(0.18, 17.0, 0.18));
  for (let s = 0; s < 6; s++) {
    const spoke = new THREE.Mesh(spokeGeoF, poleMat);
    spoke.rotation.z = (s * Math.PI) / 6;
    ferrisWheelGroup.add(spoke);
  }
  const gondolaGeo = track(new THREE.BoxGeometry(1.1, 1.0, 1.1));
  for (let g = 0; g < 10; g++) {
    const a = (g / 10) * Math.PI * 2;
    const cabin = new THREE.Mesh(gondolaGeo, lampGlowMat);
    cabin.position.set(Math.cos(a) * 8.5, Math.sin(a) * 8.5, 0);
    ferrisWheelGroup.add(cabin);
  }
  root.add(ferrisWheelGroup);

  const ferrisLegGeo = track(new THREE.CylinderGeometry(0.32, 0.42, 11.5, 8));
  for (const lz of [-2.4, 2.4]) {
    const leg = new THREE.Mesh(ferrisLegGeo, poleMat);
    leg.position.set(-336, 6.2, -11 + lz);
    leg.rotation.x = lz > 0 ? 0.22 : -0.22;
    root.add(leg);
  }

  // === 3. SALTON SEA, DESERT BASIN (SALTON CITY / SLAB CITY / VICTORVILLE), & SOLAR FARM ===
  const desertBasinGeo = track(new THREE.PlaneGeometry(265, 165));
  desertBasinGeo.rotateX(-Math.PI / 2);
  const desertBasin = new THREE.Mesh(desertBasinGeo, desertMat);
  desertBasin.position.set(55, 0.01, -268);
  desertBasin.receiveShadow = true;
  root.add(desertBasin);

  // Salton Sea shimmering inland lake
  const saltonSeaGeo = track(new THREE.PlaneGeometry(235, 92));
  saltonSeaGeo.rotateX(-Math.PI / 2);
  const saltonSea = new THREE.Mesh(saltonSeaGeo, saltonSeaMat);
  saltonSea.position.set(54, 0.05, -342);
  saltonSea.receiveShadow = true;
  root.add(saltonSea);

  // Salton Sea Causeway Bridge railings along x = 0
  const railGeo = track(new THREE.BoxGeometry(0.45, 0.75, 94));
  for (const rx of [-7.5, 7.5]) {
    const rail = new THREE.Mesh(railGeo, weatheredWallMat);
    rail.position.set(rx, 0.62, -342);
    root.add(rail);
  }

  // Salton City Desert Town & Northern LS Customs Repair Bay (x: 48, z: -265)
  const northBayPad = new THREE.Mesh(
    track(new THREE.PlaneGeometry(20, 20)),
    repairFloorMat,
  );
  northBayPad.rotation.x = -Math.PI / 2;
  northBayPad.position.set(52, 0.04, -290);
  root.add(northBayPad);
  const northCanopy = new THREE.Mesh(
    track(new THREE.BoxGeometry(18, 0.55, 18)),
    concreteTrimMat,
  );
  northCanopy.position.set(52, 5.8, -290);
  root.add(northCanopy);
  const northNeon = new THREE.Mesh(
    track(new THREE.BoxGeometry(18.2, 0.2, 18.2)),
    repairGlowMat,
  );
  northNeon.position.set(52, 5.5, -290);
  root.add(northNeon);
  serviceBays.push({
    x: 52,
    z: -290,
    radius: 10.5,
    label: 'Salton City LS Customs',
  });

  // Desert Salton City & Slab City low-rise structures + water tower
  for (const [dx, dz, bw, bh, bd] of [
    [96, -292, 18, 8, 12],
    [138, -288, 22, 10, 14],
    [28, -228, 16, 7, 14],
    [-28, -228, 18, 9, 14],
  ]) {
    const desertBldg = new THREE.Mesh(
      track(new THREE.BoxGeometry(bw, bh, bd)),
      weatheredWallMat,
    );
    desertBldg.position.set(dx, bh * 0.5, dz);
    desertBldg.castShadow = !isSoftwareGl;
    desertBldg.receiveShadow = true;
    root.add(desertBldg);
    colliders.push({
      minX: dx - bw / 2 - 0.3,
      maxX: dx + bw / 2 + 0.3,
      minZ: dz - bd / 2 - 0.3,
      maxZ: dz + bd / 2 + 0.3,
    });
  }

  // Fillmore Solar Farm (gleaming blue photovoltaic arrays at north coast)
  const solarGeo = track(new THREE.BoxGeometry(7.2, 0.2, 4.4));
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const panel = new THREE.Mesh(solarGeo, solarPanelMat);
      panel.position.set(-48 + col * 11, 1.4, -496 - row * 10);
      panel.rotation.x = 0.38;
      root.add(panel);
    }
  }

  // === 4. LAIS INTERNATIONAL AIRPORT & TERMINAL ISLAND HARBOR (SOUTH) ===
  // Paved Tarmac Apron at LAIS (x: -225..-90, z: +212..+298)
  const airportApron = new THREE.Mesh(
    track(new THREE.PlaneGeometry(142, 92)),
    subAsphaltMat,
  );
  airportApron.rotation.x = -Math.PI / 2;
  airportApron.position.set(-158, 0.03, 256);
  airportApron.receiveShadow = true;
  root.add(airportApron);

  // LAIS Main Runway Strip (East-West)
  const laisRunway = new THREE.Mesh(
    track(new THREE.PlaneGeometry(24, 134)),
    runwayMat,
  );
  laisRunway.rotation.x = -Math.PI / 2;
  laisRunway.rotation.z = Math.PI / 2;
  laisRunway.position.set(-158, 0.042, 272);
  laisRunway.receiveShadow = true;
  root.add(laisRunway);

  // LAIS Air Traffic Control Tower
  const atcShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.6, 3.8, 28, 10)),
    weatheredWallMat,
  );
  atcShaft.position.set(-106, 14, 224);
  root.add(atcShaft);
  const atcPod = new THREE.Mesh(
    track(new THREE.CylinderGeometry(6.2, 4.4, 4.8, 12)),
    buildingMaterials[0],
  );
  atcPod.position.set(-106, 29.5, 224);
  root.add(atcPod);
  const atcBeacon = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.65, 8, 8)),
    beaconRedMat,
  );
  atcBeacon.position.set(-106, 33.4, 224);
  root.add(atcBeacon);
  colliders.push({ minX: -110, maxX: -102, minZ: 220, maxZ: 228 });

  // Parked Airliner on LAIS Tarmac
  const jetGroup = new THREE.Group();
  jetGroup.position.set(-156, 2.2, 232);
  jetGroup.rotation.y = Math.PI * 0.45;
  const jetFuselage = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.85, 1.85, 24, 14)),
    whiteMarbleMat,
  );
  jetFuselage.rotation.x = Math.PI / 2;
  jetGroup.add(jetFuselage);
  const jetWings = new THREE.Mesh(
    track(new THREE.BoxGeometry(24, 0.35, 4.2)),
    whiteMarbleMat,
  );
  jetWings.position.set(0, -0.35, 1.0);
  jetGroup.add(jetWings);
  const jetTail = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.45, 5.2, 3.6)),
    beaconRedMat,
  );
  jetTail.position.set(0, 2.8, 10.2);
  jetTail.rotation.x = -0.3;
  jetGroup.add(jetTail);
  root.add(jetGroup);
  colliders.push({ minX: -170, maxX: -142, minZ: 220, maxZ: 244 });

  // Vandenberg Northern Airbase Runway (x: -232..-118, z: -348..-312)
  const vandRunway = new THREE.Mesh(
    track(new THREE.PlaneGeometry(18, 118)),
    runwayMat,
  );
  vandRunway.rotation.x = -Math.PI / 2;
  vandRunway.rotation.z = Math.PI / 2 - 0.22;
  vandRunway.position.set(-168, 0.04, -330);
  vandRunway.receiveShadow = true;
  root.add(vandRunway);
  const vandHangar = new THREE.Mesh(
    track(new THREE.BoxGeometry(26, 9.5, 18)),
    concreteTrimMat,
  );
  vandHangar.position.set(-148, 4.75, -296);
  root.add(vandHangar);
  colliders.push({ minX: -161, maxX: -135, minZ: -305, maxZ: -287 });

  // Terminal Island Shipping Harbor (x: -60..+105, z: +225..+292)
  const containerPalette = [0xb91c1c, 0x1d4ed8, 0x047857, 0xd97706];
  const containerMats = containerPalette.map((hex) =>
    track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65, metalness: 0.28 })),
  );
  const contGeo = track(new THREE.BoxGeometry(3.2, 3.0, 9.5));
  for (let c = 0; c < 12; c++) {
    const cx = -32 + (c % 6) * 18;
    const cz = c < 6 ? 274 : 284;
    const cont = new THREE.Mesh(contGeo, containerMats[c % containerMats.length]);
    cont.position.set(cx, 1.5, cz);
    cont.castShadow = !isSoftwareGl;
    root.add(cont);
    colliders.push({
      minX: cx - 1.8,
      maxX: cx + 1.8,
      minZ: cz - 5.0,
      maxZ: cz + 5.0,
    });
  }
  // Yellow Harbor Port Gantry Cranes
  for (const gx of [-16, 46]) {
    const gantry = new THREE.Group();
    gantry.position.set(gx, 0, 286);
    const legGeoG = track(new THREE.BoxGeometry(0.9, 22, 0.9));
    for (const lx of [-4, 4]) {
      const leg = new THREE.Mesh(legGeoG, craneYellowMat);
      leg.position.set(lx, 11, 0);
      gantry.add(leg);
    }
    const boom = new THREE.Mesh(track(new THREE.BoxGeometry(12, 1.4, 24)), craneYellowMat);
    boom.position.set(0, 21.5, 4);
    gantry.add(boom);
    root.add(gantry);
  }

  // === 5. ICONIC HILLS, MOUNT SAN JACINTO, & ATTACHMENT 1 WHITE MARBLE MONUMENT ===
  // Primary Vinewood / Griffith Hillside Ridge
  const hillGeo = track(new THREE.PlaneGeometry(880, 420, 32, 18));
  hillGeo.rotateX(-Math.PI / 2);
  const hillPos = hillGeo.attributes.position;
  for (let i = 0; i < hillPos.count; i++) {
    const vx = hillPos.getX(i);
    const vz = hillPos.getZ(i);
    // Keep x near 0 highway corridor clear (corridor width ~32m)
    const roadClearFactor = THREE.MathUtils.clamp((Math.abs(vx + 80) - 18) / 36, 0, 1);
    const northDist = Math.max(0, 196 - vz);
    const wave =
      Math.sin(vx * 0.025) * 7 +
      Math.cos(vx * 0.012 + vz * 0.02) * 11 +
      Math.sin(vz * 0.03) * 4;
    const rise = Math.pow(northDist / 400, 1.28) * 56 * roadClearFactor;
    const height = Math.max(0, rise + (northDist > 22 ? wave * Math.min(1, northDist / 60) * roadClearFactor : 0));
    hillPos.setY(i, height);
  }
  hillGeo.computeVertexNormals();
  const vinewoodHills = new THREE.Mesh(hillGeo, hillMat);
  vinewoodHills.position.set(80, -0.2, -412);
  vinewoodHills.receiveShadow = true;
  root.add(vinewoodHills);

  // Far-Northern Distant Atmospheric Mountain Range (Mount San Jacinto / Margalla inspired blue-green ridges)
  const peakSpecs: [number, number, number, number, boolean][] = [
    [-210, -565, 118, 76, false],
    [-95, -595, 145, 98, true],
    [15, -610, 165, 114, true],
    [135, -585, 138, 92, true],
    [255, -545, 130, 86, false],
    [345, -360, 145, 96, true],
    [355, -185, 135, 82, true],
    [340, -10, 125, 74, true],
    [335, 155, 115, 62, false],
  ];
  peakSpecs.forEach(([px, pz, rad, h, distantBlue]) => {
    const cone = new THREE.Mesh(
      track(new THREE.ConeGeometry(rad, h, 7)),
      distantBlue ? distantMountainMat : hillMat,
    );
    cone.position.set(px, h * 0.45 - 6, pz);
    cone.rotation.y = (px + pz) * 0.02;
    root.add(cone);
  });

  // Attachment-1-Inspired Faisal White Marble Mosque / Monument Landmark in Griffith Park Overlook (x: 42, z: -222)
  const monumentGroup = new THREE.Group();
  monumentGroup.position.set(42, 0.04, -222);

  // Raised marble terrace plinth
  const terrace = new THREE.Mesh(
    track(new THREE.BoxGeometry(36, 3.2, 36)),
    weatheredWallMat,
  );
  terrace.position.y = 1.6;
  terrace.receiveShadow = true;
  monumentGroup.add(terrace);

  // Faceted White Marble Tent/Pyramid Sanctuary (4-sided sculptural roof)
  const sanctuaryCone = new THREE.Mesh(
    track(new THREE.ConeGeometry(14.5, 15.5, 4)),
    whiteMarbleMat,
  );
  sanctuaryCone.position.y = 10.8;
  sanctuaryCone.rotation.y = Math.PI / 4;
  sanctuaryCone.castShadow = !isSoftwareGl;
  monumentGroup.add(sanctuaryCone);

  // 4 Tall Slender White Marble Spires / Minarets with gold finials
  const spireGeo = track(new THREE.CylinderGeometry(0.42, 0.72, 29, 8));
  const spireTopGeo = track(new THREE.ConeGeometry(0.55, 4.2, 8));
  for (const [mx, mz] of [
    [-14.5, -14.5],
    [14.5, -14.5],
    [-14.5, 14.5],
    [14.5, 14.5],
  ]) {
    const minaret = new THREE.Mesh(spireGeo, whiteMarbleMat);
    minaret.position.set(mx, 17.5, mz);
    minaret.castShadow = !isSoftwareGl;
    monumentGroup.add(minaret);

    const spireTip = new THREE.Mesh(spireTopGeo, whiteMarbleMat);
    spireTip.position.set(mx, 34.0, mz);
    monumentGroup.add(spireTip);
  }
  root.add(monumentGroup);
  colliders.push({ minX: 23, maxX: 61, minZ: -241, maxZ: -203 });

  // Giant 3D "VINEWOOD" Hillside Sign
  const signGroup = new THREE.Group();
  signGroup.position.set(-72, 23, -242);
  const letters = 'VINEWOOD'.split('');
  letters.forEach((ch, idx) => {
    const letterMesh = buildBlockLetter(ch, whiteSignMat, poleMat);
    letterMesh.position.set((idx - (letters.length - 1) / 2) * 10.5, 0, 0);
    signGroup.add(letterMesh);
  });
  root.add(signGroup);

  // Weathered Concrete Retaining Walls along Hillside Corridor & Dry Scrub Grass
  const retainingWallGeo = track(new THREE.BoxGeometry(74, 3.4, 1.4));
  const scrubGeo = track(new THREE.ConeGeometry(0.42, 0.88, 5));
  for (const wx of [-144, -48, 48, 144]) {
    const wall = new THREE.Mesh(retainingWallGeo, weatheredWallMat);
    wall.position.set(wx, 1.7, -203.8);
    wall.castShadow = !isSoftwareGl;
    wall.receiveShadow = true;
    root.add(wall);

    for (let sx = -30; sx <= 30; sx += 15) {
      const tuft = new THREE.Mesh(scrubGeo, scrubGrassMat);
      tuft.position.set(wx + sx, 0.42, -202.3);
      tuft.rotation.y = sx * 0.4;
      tuft.scale.set(1.2, 0.95, 1.2);
      root.add(tuft);
    }
  }

  // === 6. PALM TREES, LUSH EMERALD BROADLEAF TREES & COASTAL BOULEVARD ===
  const palmTrunkGeo = track(new THREE.CylinderGeometry(0.15, 0.29, 9.2, 9));
  const palmFrondGeo = track(createCurvedPalmFrondGeometry());
  const leafTrunkGeo = track(new THREE.CylinderGeometry(0.22, 0.34, 3.4, 7));
  const leafCrownGeoA = track(new THREE.DodecahedronGeometry(2.2, 1));
  const leafCrownGeoB = track(new THREE.DodecahedronGeometry(1.55, 1));

  for (let pz = -180; pz <= 180; pz += 36) {
    if (Math.abs(pz) < 16) continue;
    const beachPalm = createPalmTreeMesh(
      palmTrunkGeo,
      palmFrondGeo,
      trunkMat,
      palmFrondMat,
      0.95 + (Math.abs(pz) % 3) * 0.08,
    );
    beachPalm.position.set(-203, 0.05, pz);
    root.add(beachPalm);
  }

  // Lush leafy trees flanking the Travertine Showcase & Griffith Park greenbelt
  for (const [tx, tz, sc] of [
    [-11.5, 82, 1.15],
    [-11.5, 110, 1.2],
    [13.5, 82, 1.18],
    [13.5, 112, 1.12],
    [22, -214, 1.35],
    [64, -214, 1.35],
    [-18, -214, 1.28],
    [-68, -214, 1.32],
  ]) {
    const t = createLeafyTreeMesh(
      leafTrunkGeo,
      leafCrownGeoA,
      leafCrownGeoB,
      trunkMat,
      broadleafMatA,
      broadleafMatB,
      sc,
    );
    t.position.set(tx, 0.04, tz);
    root.add(t);
  }

  // === 7. CITY BLOCKS, WEST VINEWOOD STOREFRONTS, ART DECO TOWER & LANDMARKS ===
  const blockCenters = [-144, -48, 48, 144];
  const blockSize = 81.6;
  const blockPadGeo = track(new THREE.BoxGeometry(blockSize, 0.28, blockSize));

  let rngSeed = 4217;
  const rand = () => {
    rngSeed = (rngSeed * 1664525 + 1013904223) % 4294967296;
    return rngSeed / 4294967296;
  };

  for (const bx of blockCenters) {
    for (const bz of blockCenters) {
      const pad = new THREE.Mesh(blockPadGeo, sidewalkMat);
      pad.position.set(bx, 0, bz);
      pad.receiveShadow = true;
      root.add(pad);

      for (const cx of [-34, 34]) {
        for (const cz of [-34, 34]) {
          const roll = rand();
          if (roll < 0.45) {
            const p = createPalmTreeMesh(
              palmTrunkGeo,
              palmFrondGeo,
              trunkMat,
              palmFrondMat,
              0.9 + rand() * 0.25,
            );
            p.position.set(bx + cx, 0.14, bz + cz);
            root.add(p);
          } else if (roll < 0.85) {
            const t = createLeafyTreeMesh(
              leafTrunkGeo,
              leafCrownGeoA,
              leafCrownGeoB,
              trunkMat,
              broadleafMatA,
              broadleafMatB,
              0.95 + rand() * 0.35,
            );
            t.position.set(bx + cx, 0.14, bz + cz);
            root.add(t);
          }
        }
      }

      for (const side of [-1, 1]) {
        const lamp = new THREE.Group();
        lamp.position.set(bx + side * 38.2, 0.14, bz);
        const post = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.11, 0.14, 7.2, 7)),
          poleMat,
        );
        post.position.y = 3.6;
        lamp.add(post);
        const arm = new THREE.Mesh(
          track(new THREE.BoxGeometry(2.8, 0.12, 0.14)),
          poleMat,
        );
        arm.position.set(side * 1.2, 7.1, 0);
        lamp.add(arm);
        const head = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.75, 0.1, 0.3)),
          lampGlowMat,
        );
        head.position.set(side * 2.2, 7.0, 0);
        lamp.add(head);
        root.add(lamp);
      }

      // MAZE BANK TOWER (48, -48)
      if (bx === 48 && bz === -48) {
        const mazeGroup = new THREE.Group();
        mazeGroup.position.set(bx, 0.14, bz);

        const basePlinth = new THREE.Mesh(
          track(new THREE.CylinderGeometry(24, 25.5, 6, 20)),
          concreteTrimMat,
        );
        basePlinth.position.y = 3;
        basePlinth.castShadow = !isSoftwareGl;
        basePlinth.receiveShadow = true;
        mazeGroup.add(basePlinth);

        const shaftMat = buildingMaterials[0];
        const lowerShaft = new THREE.Mesh(
          track(new THREE.CylinderGeometry(18, 19.5, 58, 24)),
          shaftMat,
        );
        lowerShaft.position.y = 35;
        lowerShaft.castShadow = !isSoftwareGl;
        mazeGroup.add(lowerShaft);

        const upperShaft = new THREE.Mesh(
          track(new THREE.CylinderGeometry(13.5, 15, 42, 24)),
          shaftMat,
        );
        upperShaft.position.y = 85;
        mazeGroup.add(upperShaft);

        const crownRing = new THREE.Mesh(
          track(new THREE.TorusGeometry(13.8, 0.7, 10, 28)),
          beaconRedMat,
        );
        crownRing.rotation.x = Math.PI / 2;
        crownRing.position.y = 106;
        mazeGroup.add(crownRing);

        const spire = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.18, 0.5, 18, 8)),
          poleMat,
        );
        spire.position.y = 115;
        mazeGroup.add(spire);

        const topBeacon = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.55, 10, 10)),
          beaconRedMat,
        );
        topBeacon.position.y = 124.2;
        mazeGroup.add(topBeacon);

        root.add(mazeGroup);
        colliders.push({
          minX: bx - 22,
          maxX: bx + 22,
          minZ: bz - 22,
          maxZ: bz + 22,
        });
        continue;
      }

      // LS CUSTOMS REPAIR & NITRO BAYS
      if ((bx === -144 && bz === 48) || (bx === 144 && bz === -48)) {
        const floorPad = new THREE.Mesh(
          track(new THREE.PlaneGeometry(24, 24)),
          repairFloorMat,
        );
        floorPad.rotation.x = -Math.PI / 2;
        floorPad.position.set(bx, 0.16, bz);
        root.add(floorPad);

        for (const px of [-10, 10]) {
          for (const pz of [-10, 10]) {
            const pillar = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.32, 0.36, 6.2, 8)),
              poleMat,
            );
            pillar.position.set(bx + px, 3.24, bz + pz);
            root.add(pillar);
          }
        }
        const roof = new THREE.Mesh(
          track(new THREE.BoxGeometry(22.5, 0.6, 22.5)),
          concreteTrimMat,
        );
        roof.position.set(bx, 6.5, bz);
        root.add(roof);

        const neonStrip = new THREE.Mesh(
          track(new THREE.BoxGeometry(22.8, 0.22, 22.8)),
          repairGlowMat,
        );
        neonStrip.position.set(bx, 6.18, bz);
        root.add(neonStrip);

        const garageBuilding = new THREE.Mesh(
          track(new THREE.BoxGeometry(46, 12, 16)),
          buildingMaterials[2],
        );
        garageBuilding.position.set(bx, 6.14, bz + 26);
        garageBuilding.castShadow = !isSoftwareGl;
        root.add(garageBuilding);
        colliders.push({
          minX: bx - 23,
          maxX: bx + 23,
          minZ: bz + 18,
          maxZ: bz + 34,
        });

        serviceBays.push({
          x: bx,
          z: bz,
          radius: 10.5,
          label: 'LS Customs Repair & Nitro',
        });
        continue;
      }

      // LONG BEACH / PARAMOUNT STUNT YARD (144, 144)
      if (bx === 144 && bz === 144) {
        const yardBuilding = new THREE.Mesh(
          track(new THREE.BoxGeometry(22, 14, 52)),
          buildingMaterials[4],
        );
        yardBuilding.position.set(bx + 22, 7.14, bz);
        root.add(yardBuilding);
        colliders.push({
          minX: bx + 11,
          maxX: bx + 33,
          minZ: bz - 26,
          maxZ: bz + 26,
        });

        const cont = new THREE.Mesh(
          track(new THREE.BoxGeometry(6, 3.2, 14)),
          rampMat,
        );
        cont.position.set(bx - 22, 1.74, bz - 16);
        root.add(cont);
        colliders.push({
          minX: bx - 25,
          maxX: bx - 19,
          minZ: bz - 23,
          maxZ: bz - 9,
        });
        continue;
      }

      // BEVERLY HILLS / WEST VINEWOOD ART DECO TOWER & STOREFRONTS (-48, -48)
      if (bx === -48 && bz === -48) {
        const decoGroup = new THREE.Group();
        decoGroup.position.set(bx, 0.14, bz);

        const decoMat = buildingMaterials[4];
        const tier1 = new THREE.Mesh(track(new THREE.BoxGeometry(30, 38, 28)), decoMat);
        tier1.position.set(14, 19, -8);
        tier1.castShadow = !isSoftwareGl;
        tier1.receiveShadow = true;
        decoGroup.add(tier1);

        const tier2 = new THREE.Mesh(track(new THREE.BoxGeometry(20, 14, 19)), decoMat);
        tier2.position.set(14, 45, -8);
        tier2.castShadow = !isSoftwareGl;
        decoGroup.add(tier2);

        const tier3 = new THREE.Mesh(track(new THREE.BoxGeometry(11, 10, 11)), decoMat);
        tier3.position.set(14, 57, -8);
        decoGroup.add(tier3);

        const tier4 = new THREE.Mesh(track(new THREE.BoxGeometry(4.5, 5, 4.5)), concreteTrimMat);
        tier4.position.set(14, 64.5, -8);
        decoGroup.add(tier4);

        const store = new THREE.Mesh(track(new THREE.BoxGeometry(18, 9.5, 48)), buildingMaterials[2]);
        store.position.set(-20, 4.75, 8);
        store.castShadow = !isSoftwareGl;
        store.receiveShadow = true;
        decoGroup.add(store);

        for (let aw = -16; aw <= 24; aw += 10) {
          const awning = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 1.3, 7.6)), awningMat);
          awning.position.set(-10.2, 3.8, aw);
          awning.rotation.z = -0.35;
          awning.castShadow = !isSoftwareGl;
          decoGroup.add(awning);
        }

        const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.55, 16, 8)), poleMat);
        post.position.set(29, 8, 26);
        decoGroup.add(post);
        const bb = new THREE.Mesh(track(new THREE.BoxGeometry(14, 9, 0.5)), billboardMaterials[0]);
        bb.position.set(29, 17, 26);
        bb.rotation.y = -0.25;
        decoGroup.add(bb);

        root.add(decoGroup);
        colliders.push(
          { minX: bx - 2, maxX: bx + 30, minZ: bz - 23, maxZ: bz + 7 },
          { minX: bx - 30, maxX: bx - 10, minZ: bz - 17, maxZ: bz + 33 },
        );
        continue;
      }

      const isDowntown = Math.abs(bx) <= 60 && Math.abs(bz) <= 60;
      const subLayout = (Math.abs(bx + bz) / 96) % 2;

      const subFootprints =
        subLayout === 0
          ? [
              { ox: -16, oz: -16, w: 26, d: 26 },
              { ox: 17, oz: 15, w: 25, d: 28 },
              { ox: 17, oz: -18, w: 22, d: 20 },
            ]
          : [
              { ox: 0, oz: -17, w: 54, d: 24 },
              { ox: -17, oz: 17, w: 24, d: 24 },
              { ox: 17, oz: 17, w: 24, d: 24 },
            ];

      subFootprints.forEach((fp, idx) => {
        const h = isDowntown
          ? 34 + Math.floor(rand() * 54)
          : 13 + Math.floor(rand() * 24);
        const fMat =
          buildingMaterials[Math.floor(rand() * buildingMaterials.length)];
        const bGroup = new THREE.Group();
        const worldX = bx + fp.ox;
        const worldZ = bz + fp.oz;
        bGroup.position.set(worldX, 0.14, worldZ);

        const tower = new THREE.Mesh(
          track(new THREE.BoxGeometry(fp.w, h, fp.d)),
          fMat,
        );
        tower.position.y = h / 2;
        tower.castShadow = !isSoftwareGl;
        tower.receiveShadow = true;
        bGroup.add(tower);

        const podium = new THREE.Mesh(
          track(new THREE.BoxGeometry(fp.w + 0.8, 3.6, fp.d + 0.8)),
          concreteTrimMat,
        );
        podium.position.y = 1.8;
        bGroup.add(podium);

        if (h < 22 && idx === 1) {
          for (const az of [-6, 6]) {
            const aw = new THREE.Mesh(
              track(new THREE.BoxGeometry(2.6, 1.0, 6.2)),
              awningMat,
            );
            aw.position.set(fp.w / 2 + 1.1, 3.9, az);
            aw.rotation.z = -0.38;
            bGroup.add(aw);
          }
        }

        if (h > 42) {
          const crownH = 8 + rand() * 10;
          const crown = new THREE.Mesh(
            track(new THREE.BoxGeometry(fp.w * 0.68, crownH, fp.d * 0.68)),
            fMat,
          );
          crown.position.y = h + crownH / 2;
          bGroup.add(crown);

          if (h > 62) {
            const spire = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.12, 0.3, 12, 6)),
              poleMat,
            );
            spire.position.y = h + crownH + 6;
            bGroup.add(spire);
            const beacon = new THREE.Mesh(
              track(new THREE.SphereGeometry(0.36, 8, 8)),
              beaconRedMat,
            );
            beacon.position.y = h + crownH + 12.2;
            bGroup.add(beacon);
          }
        }

        if (idx === 0 && h < 30) {
          const bb = new THREE.Mesh(
            track(new THREE.BoxGeometry(11, 5.2, 0.4)),
            billboardMaterials[Math.floor(rand() * billboardMaterials.length)],
          );
          bb.position.set(0, h + 3.2, fp.d * 0.45);
          bGroup.add(bb);
        }

        root.add(bGroup);
        colliders.push({
          minX: worldX - fp.w / 2 - 0.35,
          maxX: worldX + fp.w / 2 + 0.35,
          minZ: worldZ - fp.d / 2 - 0.35,
          maxZ: worldZ + fp.d / 2 + 0.35,
        });
      });
    }
  }

  // Skyline Construction Tower Crane silhouette
  const craneGroup = new THREE.Group();
  craneGroup.position.set(-14, 0.14, -148);
  const craneMast = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.2, 68, 2.2)),
    craneYellowMat,
  );
  craneMast.position.y = 34;
  craneGroup.add(craneMast);
  const craneJib = new THREE.Mesh(
    track(new THREE.BoxGeometry(48, 1.8, 1.8)),
    craneYellowMat,
  );
  craneJib.position.set(12, 67, 0);
  craneGroup.add(craneJib);
  const craneCab = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.2, 3.6, 3.4)),
    concreteTrimMat,
  );
  craneCab.position.set(0, 65, 0);
  craneGroup.add(craneCab);
  root.add(craneGroup);

  // Roadside Sprunk Billboard overhanging starting corridor
  const gentryBoardGroup = new THREE.Group();
  gentryBoardGroup.position.set(16, 0.14, 34);
  const gPost = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.42, 0.52, 11, 8)),
    poleMat,
  );
  gPost.position.y = 5.5;
  gentryBoardGroup.add(gPost);
  const gSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(11.5, 7.5, 0.5)),
    billboardMaterials[0],
  );
  gSign.position.set(-2.5, 13.5, 0);
  gSign.rotation.y = -0.18;
  gSign.castShadow = !isSoftwareGl;
  gentryBoardGroup.add(gSign);
  root.add(gentryBoardGroup);

  // === 8. DRIVABLE STUNT RAMPS ACROSS THE ISLAND ===
  const rampSpecs: StuntRampDef[] = [
    { x: 0, z: 42, width: 6.4, length: 16, height: 3.1, dirX: 0, dirZ: -1 },
    { x: -222, z: -50, width: 7.2, length: 16, height: 3.4, dirX: 0, dirZ: -1 },
    { x: 138, z: 152, width: 7.4, length: 18, height: 3.8, dirX: 0, dirZ: -1 },
    { x: -292, z: 0, width: 6.2, length: 15, height: 2.9, dirX: 1, dirZ: 0 },
    { x: -135, z: 272, width: 8.5, length: 18, height: 3.9, dirX: 1, dirZ: 0 }, // LAIS Runway Stunt Jump
    { x: 0, z: -282, width: 7.5, length: 16, height: 3.6, dirX: 0, dirZ: -1 }, // Salton Sea Causeway Launch
  ];

  rampSpecs.forEach((r) => {
    ramps.push(r);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(r.length, 0);
    shape.lineTo(r.length, r.height);
    shape.closePath();

    const wedgeGeo = track(
      new THREE.ExtrudeGeometry(shape, {
        depth: r.width,
        bevelEnabled: false,
      }),
    );
    wedgeGeo.translate(-r.length / 2, 0, -r.width / 2);

    const mesh = new THREE.Mesh(wedgeGeo, rampMat);
    const baseY = r.x < -200 && Math.abs(r.z) < 10 ? 0.95 : 0.04;
    if (r.dirZ === -1) {
      mesh.rotation.y = Math.PI / 2;
    } else if (r.dirX === 1) {
      mesh.rotation.y = 0;
    }
    mesh.position.set(r.x, baseY, r.z);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    root.add(mesh);
  });

  // === GROUND HEIGHT QUERY ===
  const groundHeightAt = (x: number, z: number): number => {
    let baseH = 0.02;

    if (x <= -199 && x >= -354 && Math.abs(z) <= 7.2) {
      if (x >= -215) {
        const t = (-199 - x) / 16;
        baseH = 0.04 + THREE.MathUtils.clamp(t, 0, 1) * 0.92;
      } else {
        baseH = 0.96;
      }
    } else if (x <= -290 && x >= -354 && Math.abs(z) <= 14.5) {
      baseH = 0.96;
    } else if (Math.abs(x) <= 7.8 && z <= -293 && z >= -391) {
      // Elevated Salton Sea Causeway Bridge
      baseH = 0.28;
    } else if (
      ((x >= 7.2 && x <= 18.0) || (x <= -7.2 && x >= -13.8)) &&
      z >= 66 &&
      z <= 122
    ) {
      // Reflective travertine showcase promenades flanking the start avenue
      baseH = 0.036;
    } else if (x >= -225 && x <= -88 && z >= 210 && z <= 300) {
      // LAIS Airport Paved Tarmac
      baseH = 0.04;
    } else if (x < -200 && z > -210 && z < 210) {
      const beachSlope = (-200 - x) * 0.01;
      baseH = Math.max(-0.28, 0.04 - beachSlope);
    } else {
      const onNSRoad = OPEN_AVENUE_XS.some((ax) => Math.abs(x - ax) <= OPEN_HALF_ROAD + 0.5);
      const onEWRoad = OPEN_STREET_ZS.some((sz) => Math.abs(z - sz) <= OPEN_HALF_ROAD + 0.5);
      if (!onNSRoad && !onEWRoad && Math.abs(x) < 192 && Math.abs(z) < 192) {
        baseH = 0.14;
      }
    }

    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      const dx = x - r.x;
      const dz = z - r.z;
      const along = dx * r.dirX + dz * r.dirZ;
      const perp = Math.abs(-dx * r.dirZ + dz * r.dirX);
      if (perp <= r.width * 0.52 && Math.abs(along) <= r.length * 0.5) {
        const t = (along + r.length * 0.5) / r.length;
        const rampBase = r.x < -200 && Math.abs(r.z) < 10 ? 0.96 : 0.04;
        const rampY = rampBase + THREE.MathUtils.clamp(t, 0, 1) * r.height;
        if (rampY > baseH) baseH = rampY;
      }
    }

    return baseH;
  };

  return {
    group: root,
    colliders,
    ramps,
    serviceBays,
    groundHeightAt,
    getDistrictName: getMapDistrictName,
    setWetness: (wet: boolean) => {
      roadMatNS.roughness = wet ? 0.24 : 0.98;
      roadMatNS.envMapIntensity = wet ? 1.35 : 0.22;
      hwyRoadMat.roughness = wet ? 0.24 : 0.96;
      hwyRoadMat.envMapIntensity = wet ? 1.35 : 0.22;
      intersectionMat.roughness = wet ? 0.26 : 0.98;
      intersectionMat.envMapIntensity = wet ? 1.3 : 0.2;
      sidewalkMat.roughness = wet ? 0.42 : 0.92;
    },
    setNightGlow: (nightFactor: number) => {
      const f = THREE.MathUtils.clamp(nightFactor, 0, 1);
      buildingMaterials.forEach((m) => {
        m.emissiveIntensity = 0.04 + f * 0.22;
      });
      billboardMaterials.forEach((m) => {
        m.emissiveIntensity = 0.05 + f * 0.18;
      });
      lampGlowMat.emissiveIntensity = 0.16 + f * 0.72;
    },
    update: (dt: number) => {
      ferrisWheelGroup.rotation.z += dt * 0.22;
      textures.waterNormal.offset.x += dt * 0.025;
      textures.waterNormal.offset.y += dt * 0.018;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
