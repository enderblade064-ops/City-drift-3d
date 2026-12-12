import * as THREE from 'three';
import { ProceduralTextures } from './textures';

export const ROAD_WIDTH = 14.4; // 4 lanes * 3.6m
export const LANE_WIDTH = 3.6;
export const LANE_CENTERS = [-5.4, -1.8, 1.8, 5.4] as const;
export const CHUNK_LENGTH = 72;
export const CHUNK_COUNT = 7;

export interface CityScroller {
  group: THREE.Group;
  setRoadMode: (twoWay: boolean) => void;
  update: (playerZ: number) => void;
  dispose: () => void;
}

function createCurvedHighwayPalmFrondGeometry(): THREE.BufferGeometry {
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

function createPalmTreeGroup(
  palmTrunkGeo: THREE.CylinderGeometry,
  frondGeo: THREE.BufferGeometry,
  trunkMat: THREE.MeshStandardMaterial,
  frondMat: THREE.MeshStandardMaterial,
  scaleJitter: number,
): THREE.Group {
  const palm = new THREE.Group();

  const trunk = new THREE.Mesh(palmTrunkGeo, trunkMat);
  trunk.position.y = 4.6;
  trunk.rotation.z = 0.045;
  trunk.castShadow = true;
  palm.add(trunk);

  // Splayed arched palm fronds at crown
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
  palm.scale.setScalar(scaleJitter);
  return palm;
}

function createBoulevardTreeGroup(
  trunkGeo: THREE.CylinderGeometry,
  crownGeoA: THREE.DodecahedronGeometry,
  crownGeoB: THREE.DodecahedronGeometry,
  trunkMat: THREE.MeshStandardMaterial,
  foliageMatA: THREE.MeshStandardMaterial,
  foliageMatB: THREE.MeshStandardMaterial,
  scaleJitter: number,
): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.4;
  trunk.castShadow = true;
  tree.add(trunk);

  const c1 = new THREE.Mesh(crownGeoA, foliageMatA);
  c1.position.y = 3.2;
  c1.castShadow = true;
  tree.add(c1);

  const c2 = new THREE.Mesh(crownGeoB, foliageMatB);
  c2.position.set(0.25, 4.1, -0.15);
  c2.castShadow = true;
  tree.add(c2);

  tree.scale.setScalar(scaleJitter);
  return tree;
}

export function createCityScroller(
  textures: ProceduralTextures,
  twoWay = true,
): CityScroller {
  const root = new THREE.Group();
  const chunks: THREE.Group[] = [];

  const roadMat = new THREE.MeshStandardMaterial({
    map: twoWay ? textures.roadAlbedoTwoWay : textures.roadAlbedoOneWay,
    roughnessMap: textures.roadRoughness,
    normalMap: textures.roadNormal,
    normalScale: new THREE.Vector2(0.48, 0.48),
    roughness: 0.64,
    metalness: 0.16,
    envMapIntensity: 0.9,
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkAlbedo,
    normalMap: textures.sidewalkNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.84,
    metalness: 0.04,
  });

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    roughness: 0.8,
    metalness: 0.05,
  });

  const guardrailMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    metalness: 0.84,
    roughness: 0.28,
  });

  const delineatorAmberMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.42,
  });

  const catsEyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.35,
  });

  const signalGreenMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x4ade80,
    emissiveIntensity: 0.6,
  });

  const beaconRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff2222,
    emissiveIntensity: 0.75,
  });

  const urbanGroundMat = new THREE.MeshStandardMaterial({
    color: 0x13161d,
    roughness: 0.95,
    metalness: 0.02,
  });

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x3f3f46,
    metalness: 0.84,
    roughness: 0.3,
  });

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.6,
  });

  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lampPool,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4a3525,
    roughness: 0.92,
  });

  const foliageMatA = new THREE.MeshStandardMaterial({
    color: 0x2f543a,
    roughness: 0.84,
  });

  const foliageMatB = new THREE.MeshStandardMaterial({
    color: 0x456b43,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });

  const buildingMaterials = textures.buildingFacades.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        normalMap: textures.buildingNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: textures.buildingRoughness,
        roughness: 0.9,
        metalness: 0.6,
        envMapIntensity: 0.85,
        emissive: 0x111827,
        emissiveMap: tex,
        emissiveIntensity: 0.11,
      }),
  );

  const concreteTrimMat = new THREE.MeshStandardMaterial({
    color: 0x52524e,
    map: textures.concreteWeathered,
    roughness: 0.85,
    metalness: 0.08,
  });

  const gantryMat = new THREE.MeshStandardMaterial({
    color: 0x52525b,
    metalness: 0.85,
    roughness: 0.28,
  });

  const signMaterials = textures.highwaySigns.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.4,
        metalness: 0.15,
        emissive: 0x064e3b,
        emissiveMap: tex,
        emissiveIntensity: 0.08,
      }),
  );

  const billboardMaterials = textures.billboards.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.35,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.1,
      }),
  );

  // Shared geometries
  const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_LENGTH);
  roadGeo.rotateX(-Math.PI / 2);

  const sidewalkGeo = new THREE.BoxGeometry(8.2, 0.22, CHUNK_LENGTH);
  const curbGeo = new THREE.BoxGeometry(0.42, 0.26, CHUNK_LENGTH);
  const railBeamGeo = new THREE.BoxGeometry(0.08, 0.24, CHUNK_LENGTH);
  const railPostGeo = new THREE.BoxGeometry(0.12, 0.72, 0.12);
  const catsEyeGeo = new THREE.BoxGeometry(0.12, 0.035, 0.24);
  const lampPoolGeo = new THREE.PlaneGeometry(10.0, 12.0);
  lampPoolGeo.rotateX(-Math.PI / 2);

  const outerGroundGeo = new THREE.PlaneGeometry(160, CHUNK_LENGTH);
  outerGroundGeo.rotateX(-Math.PI / 2);

  const polePostGeo = new THREE.CylinderGeometry(0.11, 0.15, 7.6, 8);
  const poleArmGeo = new THREE.BoxGeometry(3.2, 0.12, 0.14);
  const lampHeadGeo = new THREE.BoxGeometry(0.85, 0.1, 0.32);

  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.8, 7);
  const crownGeoA = new THREE.DodecahedronGeometry(1.35, 1);
  const crownGeoB = new THREE.DodecahedronGeometry(0.95, 1);

  const palmTrunkGeo = new THREE.CylinderGeometry(0.15, 0.29, 9.2, 9);
  const palmFrondGeo = createCurvedHighwayPalmFrondGeometry();

  for (let c = 0; c < CHUNK_COUNT; c++) {
    const chunk = new THREE.Group();
    chunk.position.z = -c * CHUNK_LENGTH;

    const road = new THREE.Mesh(roadGeo, roadMat);
    road.position.set(0, 0, -CHUNK_LENGTH / 2);
    road.receiveShadow = true;
    chunk.add(road);

    // Reflective cat's-eye studs
    for (let zOff = 6; zOff < CHUNK_LENGTH; zOff += 12) {
      for (const lx of [-3.6, 3.6]) {
        const stud = new THREE.Mesh(catsEyeGeo, catsEyeWhiteMat);
        stud.position.set(lx, 0.02, -zOff);
        chunk.add(stud);
      }
      const centerStud = new THREE.Mesh(catsEyeGeo, delineatorAmberMat);
      centerStud.position.set(0, 0.02, -zOff);
      chunk.add(centerStud);
    }

    // Sidewalks, Curbs & Guardrails
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(sidewalkGeo, sidewalkMat);
      sw.position.set(side * (ROAD_WIDTH / 2 + 4.1), 0.08, -CHUNK_LENGTH / 2);
      sw.receiveShadow = true;
      chunk.add(sw);

      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * (ROAD_WIDTH / 2 + 0.21), 0.11, -CHUNK_LENGTH / 2);
      curb.receiveShadow = true;
      chunk.add(curb);

      const railX = side * (ROAD_WIDTH / 2 + 0.38);
      const railBeam = new THREE.Mesh(railBeamGeo, guardrailMat);
      railBeam.position.set(railX, 0.68, -CHUNK_LENGTH / 2);
      chunk.add(railBeam);

      for (let pz = 4; pz < CHUNK_LENGTH; pz += 9) {
        const post = new THREE.Mesh(railPostGeo, poleMat);
        post.position.set(railX, 0.44, -pz);
        chunk.add(post);
      }

      const outerGround = new THREE.Mesh(outerGroundGeo, urbanGroundMat);
      outerGround.position.set(side * (ROAD_WIDTH / 2 + 8.2 + 80), 0.02, -CHUNK_LENGTH / 2);
      chunk.add(outerGround);
    }

    // Streetlamps + Asphalt Light Pools + Los Santos Palm & Boulevard Trees
    for (let zOff = 10; zOff < CHUNK_LENGTH; zOff += 24) {
      for (const side of [-1, 1]) {
        const lampX = side * (ROAD_WIDTH / 2 + 0.95);
        const lampGroup = new THREE.Group();
        lampGroup.position.set(lampX, 0.18, -zOff);

        const post = new THREE.Mesh(polePostGeo, poleMat);
        post.position.y = 3.8;
        lampGroup.add(post);

        const arm = new THREE.Mesh(poleArmGeo, poleMat);
        arm.position.set(-side * 1.45, 7.5, 0);
        lampGroup.add(arm);

        const head = new THREE.Mesh(lampHeadGeo, lampGlowMat);
        head.position.set(-side * 2.65, 7.4, 0);
        lampGroup.add(head);

        chunk.add(lampGroup);

        const pool = new THREE.Mesh(lampPoolGeo, lampPoolMat);
        pool.position.set(side * (ROAD_WIDTH / 2 - 2.2), 0.03, -zOff);
        chunk.add(pool);

        const isPalm = (c + zOff + (side > 0 ? 1 : 0)) % 2 === 0;
        const tree = isPalm
          ? createPalmTreeGroup(
              palmTrunkGeo,
              palmFrondGeo,
              trunkMat,
              foliageMatB,
              0.92 + ((c + zOff) % 4) * 0.06,
            )
          : createBoulevardTreeGroup(
              trunkGeo,
              crownGeoA,
              crownGeoB,
              trunkMat,
              foliageMatA,
              foliageMatB,
              0.9 + ((c + zOff) % 5) * 0.07,
            );
        tree.position.set(side * (ROAD_WIDTH / 2 + 2.8), 0.18, -(zOff + 12) % CHUNK_LENGTH);
        chunk.add(tree);
      }
    }

    // Overhead highway gantry with route signage
    if (c % 2 === 1) {
      const gantry = new THREE.Group();
      gantry.position.set(0, 0, -CHUNK_LENGTH * 0.55);

      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.26, 7.8, 10),
          gantryMat,
        );
        leg.position.set(side * (ROAD_WIDTH / 2 + 0.8), 3.9, 0);
        gantry.add(leg);
      }

      const truss = new THREE.Mesh(
        new THREE.BoxGeometry(ROAD_WIDTH + 2.2, 0.55, 0.55),
        gantryMat,
      );
      truss.position.set(0, 7.6, 0);
      gantry.add(truss);

      const signMat = signMaterials[Math.floor(c / 2) % signMaterials.length];
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(10.8, 1.95, 0.24),
        signMat,
      );
      board.position.set(0, 7.65, 0.34);
      gantry.add(board);

      chunk.add(gantry);
    } else if (c % 3 === 0) {
      // Traffic signal mast arm + crosswalk stripes at urban signalized intervals
      const signalArm = new THREE.Group();
      signalArm.position.set(0, 0, -CHUNK_LENGTH * 0.35);

      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 6.8, 8),
        poleMat,
      );
      mast.position.set(ROAD_WIDTH / 2 + 0.7, 3.4, 0);
      signalArm.add(mast);

      const crossbar = new THREE.Mesh(
        new THREE.BoxGeometry(12.5, 0.18, 0.18),
        poleMat,
      );
      crossbar.position.set(1.6, 6.5, 0);
      signalArm.add(crossbar);

      for (const sx of [-1.8, 1.8, 5.4]) {
        const housing = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.82, 0.28),
          concreteTrimMat,
        );
        housing.position.set(sx, 6.2, 0.15);
        signalArm.add(housing);

        const greenLight = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 10, 10),
          signalGreenMat,
        );
        greenLight.position.set(sx, 5.95, 0.3);
        signalArm.add(greenLight);
      }
      chunk.add(signalArm);
    }

    // Glowing roadside billboard every 2nd chunk
    if (c % 2 === 0) {
      const side = c % 4 === 0 ? 1 : -1;
      const bbGroup = new THREE.Group();
      bbGroup.position.set(side * (ROAD_WIDTH / 2 + 6.4), 0, -CHUNK_LENGTH * 0.72);
      bbGroup.rotation.y = side * -0.22;

      const bbPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 7.2, 8),
        poleMat,
      );
      bbPost.position.y = 3.6;
      bbGroup.add(bbPost);

      const bbFrame = new THREE.Mesh(
        new THREE.BoxGeometry(7.6, 3.8, 0.3),
        concreteTrimMat,
      );
      bbFrame.position.y = 8.4;
      bbGroup.add(bbFrame);

      const bbFace = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 3.4),
        billboardMaterials[c % billboardMaterials.length],
      );
      bbFace.position.set(0, 8.4, 0.17);
      bbGroup.add(bbFace);

      chunk.add(bbGroup);
    }

    // Skyscrapers & urban buildings flanking both sides
    for (const side of [-1, 1]) {
      let cursorZ = 2;
      while (cursorZ < CHUNK_LENGTH - 6) {
        const bDepth = 15 + Math.floor(Math.random() * 11);
        const bWidth = 11 + Math.floor(Math.random() * 9);
        const bHeight = 24 + Math.floor(Math.random() * 52);
        const facadeMat =
          buildingMaterials[Math.floor(Math.random() * buildingMaterials.length)];

        const bGroup = new THREE.Group();
        const xPos = side * (ROAD_WIDTH / 2 + 8.8 + bWidth / 2 + Math.random() * 2.4);
        const zPos = -(cursorZ + bDepth / 2);
        bGroup.position.set(xPos, 0, zPos);

        const tower = new THREE.Mesh(
          new THREE.BoxGeometry(bWidth, bHeight, bDepth),
          facadeMat,
        );
        tower.position.y = bHeight / 2;
        tower.castShadow = true;
        tower.receiveShadow = true;
        bGroup.add(tower);

        const podium = new THREE.Mesh(
          new THREE.BoxGeometry(bWidth + 0.65, 3.8, bDepth + 0.65),
          concreteTrimMat,
        );
        podium.position.y = 1.9;
        bGroup.add(podium);

        if (bHeight > 36) {
          const crownH = 6 + Math.random() * 10;
          const crown = new THREE.Mesh(
            new THREE.BoxGeometry(bWidth * 0.68, crownH, bDepth * 0.68),
            facadeMat,
          );
          crown.position.y = bHeight + crownH / 2;
          bGroup.add(crown);

          const parapet = new THREE.Mesh(
            new THREE.BoxGeometry(bWidth * 0.72, 0.65, bDepth * 0.72),
            concreteTrimMat,
          );
          parapet.position.y = bHeight + crownH + 0.32;
          bGroup.add(parapet);

          // Spire & glowing aviation warning beacon on tall downtown towers
          if (bHeight > 54) {
            const spire = new THREE.Mesh(
              new THREE.CylinderGeometry(0.12, 0.28, 10, 6),
              guardrailMat,
            );
            spire.position.y = bHeight + crownH + 5.3;
            bGroup.add(spire);

            const beacon = new THREE.Mesh(
              new THREE.SphereGeometry(0.32, 8, 8),
              beaconRedMat,
            );
            beacon.position.y = bHeight + crownH + 10.4;
            bGroup.add(beacon);
          }
        }

        chunk.add(bGroup);

        if (Math.random() < 0.78) {
          const bgH = 44 + Math.random() * 58;
          const bgTower = new THREE.Mesh(
            new THREE.BoxGeometry(20, bgH, 22),
            concreteTrimMat,
          );
          bgTower.position.set(
            side * (ROAD_WIDTH / 2 + 29 + Math.random() * 14),
            bgH / 2,
            zPos,
          );
          chunk.add(bgTower);
        }

        cursorZ += bDepth + 3.5;
      }
    }

    root.add(chunk);
    chunks.push(chunk);
  }

  return {
    group: root,
    setRoadMode: (isTwoWay: boolean) => {
      roadMat.map = isTwoWay
        ? textures.roadAlbedoTwoWay
        : textures.roadAlbedoOneWay;
      roadMat.needsUpdate = true;
    },
    update: (playerZ: number) => {
      const totalSpan = CHUNK_COUNT * CHUNK_LENGTH;
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        if (chunk.position.z - CHUNK_LENGTH > playerZ + 22) {
          chunk.position.z -= totalSpan;
        }
      }
    },
    dispose: () => {
      roadGeo.dispose();
      sidewalkGeo.dispose();
      curbGeo.dispose();
      railBeamGeo.dispose();
      railPostGeo.dispose();
      catsEyeGeo.dispose();
      lampPoolGeo.dispose();
      outerGroundGeo.dispose();
      polePostGeo.dispose();
      poleArmGeo.dispose();
      lampHeadGeo.dispose();
      trunkGeo.dispose();
      crownGeoA.dispose();
      crownGeoB.dispose();
      palmTrunkGeo.dispose();
      palmFrondGeo.dispose();
      roadMat.dispose();
      sidewalkMat.dispose();
      curbMat.dispose();
      guardrailMat.dispose();
      delineatorAmberMat.dispose();
      catsEyeWhiteMat.dispose();
      signalGreenMat.dispose();
      beaconRedMat.dispose();
      lampPoolMat.dispose();
      urbanGroundMat.dispose();
      poleMat.dispose();
      lampGlowMat.dispose();
      trunkMat.dispose();
      foliageMatA.dispose();
      foliageMatB.dispose();
      buildingMaterials.forEach((m) => m.dispose());
      signMaterials.forEach((m) => m.dispose());
      billboardMaterials.forEach((m) => m.dispose());
      concreteTrimMat.dispose();
      gantryMat.dispose();
    },
  };
}
