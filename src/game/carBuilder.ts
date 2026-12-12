import * as THREE from 'three';
import {
  CabinGreenhouseSpec,
  generateGlassGreenhouseBuffers,
  generateLoftedHullBuffers,
  LoftedCarSpec,
  RawBufferData,
} from './carGeometryMath';
import { ProceduralTextures } from './textures';
import { CarModelId } from './types';

export type TrafficKind = 'sedan' | 'suv' | 'sports' | 'taxi' | 'truck' | 'van' | 'hatch';

export interface BuiltVehicle {
  group: THREE.Group;
  wheels: THREE.Object3D[]; // [FL, FR, RL, RR]
  frontSteerPivots: THREE.Object3D[]; // [FL, FR]
  bodyGroup: THREE.Group; // tilts/rolls for suspension physics
  brakeMaterials: THREE.MeshStandardMaterial[];
  leftBlinkerMat?: THREE.MeshStandardMaterial;
  rightBlinkerMat?: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  paintMaterial?: THREE.MeshStandardMaterial;
  wheelRadius: number;
  halfWidth: number;
  halfLength: number;
}

function toThreeBufferGeometry(raw: RawBufferData): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(raw.positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(raw.uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(raw.indices, 1));
  geo.computeVertexNormals();
  return geo;
}

function swapGeometryUVs(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = geo.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      uv.setXY(i, v, u);
    }
    uv.needsUpdate = true;
  }
  return geo;
}

function buildWheel(
  radius: number,
  width: number,
  textures: ProceduralTextures,
  caliperColor: number,
  isSportRim = true,
): THREE.Group {
  const wheelGroup = new THREE.Group();
  const halfW = width * 0.5;
  const rimRadius = radius * (isSportRim ? 0.68 : 0.61);

  // 1. Rounded tire carcass via LatheGeometry (lathe Y maps to -X outer side after rotateZ(PI/2))
  const tireProfile: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius * 0.95, -halfW * 0.84),
    new THREE.Vector2(radius * 0.91, -halfW * 0.99),
    new THREE.Vector2(radius * 0.99, -halfW * 0.78),
    new THREE.Vector2(radius, -halfW * 0.35),
    new THREE.Vector2(radius, halfW * 0.35),
    new THREE.Vector2(radius * 0.99, halfW * 0.78),
    new THREE.Vector2(radius * 0.91, halfW * 0.99),
    new THREE.Vector2(rimRadius * 0.95, halfW * 0.84),
  ];
  const tireGeo = swapGeometryUVs(new THREE.LatheGeometry(tireProfile, 30));
  tireGeo.rotateZ(Math.PI / 2);

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1a1b20,
    map: textures.tireTread,
    roughness: 0.84,
    metalness: 0.04,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Outer rubber sidewall ring detail (facing -X)
  const sidewallGeo = new THREE.RingGeometry(rimRadius * 0.96, radius * 0.93, 28);
  sidewallGeo.rotateY(-Math.PI / 2);
  const sidewallMat = new THREE.MeshStandardMaterial({
    map: textures.tireSidewall,
    roughness: 0.86,
    metalness: 0.04,
  });
  const outerSidewall = new THREE.Mesh(sidewallGeo, sidewallMat);
  outerSidewall.position.x = -halfW * 0.92;
  wheelGroup.add(outerSidewall);

  // 2. Deep-dish outer alloy rim barrel + recessed dark inner drum
  const barrelProfile: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius * 0.88, -halfW * 0.9),
    new THREE.Vector2(rimRadius, -halfW * 0.88),
    new THREE.Vector2(rimRadius, halfW * 0.88),
    new THREE.Vector2(rimRadius * 0.95, halfW * 0.92),
    new THREE.Vector2(rimRadius * 0.87, halfW * 0.86),
    new THREE.Vector2(rimRadius * 0.87, -halfW * 0.72),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelProfile, 26);
  barrelGeo.rotateZ(Math.PI / 2);

  const rimMat = new THREE.MeshStandardMaterial({
    color: isSportRim ? 0xd8dce3 : 0xcbd5e1,
    roughness: 0.18,
    metalness: 0.92,
    envMapIntensity: 1.2,
  });
  const barrel = new THREE.Mesh(barrelGeo, rimMat);
  wheelGroup.add(barrel);

  const darkDrumMat = new THREE.MeshStandardMaterial({
    color: 0x141519,
    roughness: 0.55,
    metalness: 0.5,
  });
  const innerDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(rimRadius * 0.86, rimRadius * 0.86, width * 0.74, 20),
    darkDrumMat,
  );
  innerDrum.rotation.z = Math.PI / 2;
  innerDrum.position.x = width * 0.06;
  wheelGroup.add(innerDrum);

  // 3. Cross-drilled brake rotor disc & painted multi-piston caliper
  const rotorGeo = new THREE.CircleGeometry(rimRadius * 0.84, 24);
  rotorGeo.rotateY(-Math.PI / 2);
  const rotorMat = new THREE.MeshStandardMaterial({
    map: textures.brakeRotor,
    metalness: 0.86,
    roughness: 0.3,
  });
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.x = -halfW * 0.12;
  wheelGroup.add(rotor);

  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.38, radius * 0.34, radius * 0.22),
    new THREE.MeshStandardMaterial({
      color: caliperColor,
      roughness: 0.28,
      metalness: 0.58,
    }),
  );
  caliper.position.set(-halfW * 0.14, radius * 0.2, -radius * 0.22);
  caliper.rotation.x = 0.45;
  wheelGroup.add(caliper);

  // 4. Sculpted Y-spoke / multi-spoke diamond-cut alloy wheel face
  const spokeCount = isSportRim ? 5 : 6;
  const spokeLen = rimRadius * 0.84;
  const spokeGeo = new THREE.BoxGeometry(width * 0.1, spokeLen, radius * 0.056);
  const subSpokeGeo = new THREE.BoxGeometry(width * 0.09, spokeLen * 0.62, radius * 0.05);

  for (let i = 0; i < spokeCount; i++) {
    const baseAngle = (i / spokeCount) * Math.PI * 2;
    if (isSportRim) {
      for (const sgn of [-1, 1]) {
        const spoke = new THREE.Mesh(spokeGeo, rimMat);
        const a = baseAngle + sgn * 0.12;
        spoke.position.set(
          -halfW * 0.68,
          Math.cos(a) * spokeLen * 0.5,
          Math.sin(a) * spokeLen * 0.5,
        );
        spoke.rotation.x = a;
        spoke.rotation.z = 0.06;
        wheelGroup.add(spoke);
      }
    } else {
      const spoke = new THREE.Mesh(subSpokeGeo, rimMat);
      spoke.position.set(
        -halfW * 0.68,
        Math.cos(baseAngle) * spokeLen * 0.54,
        Math.sin(baseAngle) * spokeLen * 0.54,
      );
      spoke.rotation.x = baseAngle;
      wheelGroup.add(spoke);
    }
  }

  // Center hub & 5 machined lug bolts
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x1e2026,
    roughness: 0.28,
    metalness: 0.88,
  });
  const centerCap = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.17, radius * 0.18, width * 0.22, 16),
    hubMat,
  );
  centerCap.rotation.z = Math.PI / 2;
  centerCap.position.x = -halfW * 0.72;
  wheelGroup.add(centerCap);

  const lugGeo = new THREE.CylinderGeometry(radius * 0.028, radius * 0.028, width * 0.08, 6);
  lugGeo.rotateZ(Math.PI / 2);
  for (let l = 0; l < 5; l++) {
    const la = (l / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, rimMat);
    lug.position.set(
      -halfW * 0.81,
      Math.cos(la) * radius * 0.11,
      Math.sin(la) * radius * 0.11,
    );
    wheelGroup.add(lug);
  }

  return wheelGroup;
}

function addWheelWellAndArchTrim(
  bodyGroup: THREE.Group,
  trackHalf: number,
  wheelbaseHalf: number,
  wheelRadius: number,
  wheelWidth: number,
  archMat: THREE.Material,
  linerMat: THREE.Material,
  frontZ = -wheelbaseHalf,
  rearZ = wheelbaseHalf,
  showOuterLip = false,
) {
  const wellRadius = wheelRadius + 0.036;
  const wellGeo = new THREE.CylinderGeometry(
    wellRadius,
    wellRadius,
    wheelWidth + 0.025,
    20,
    1,
    true,
    0,
    Math.PI,
  );
  wellGeo.rotateZ(Math.PI / 2);

  const lipGeo = new THREE.TorusGeometry(wheelRadius + 0.044, 0.016, 6, 22, Math.PI);
  lipGeo.rotateY(Math.PI / 2);

  for (const side of [-1, 1]) {
    for (const wz of [frontZ, rearZ]) {
      // Recess inner arch liner cleanly behind fender skin so it never pokes through sloped hoods
      const liner = new THREE.Mesh(wellGeo, linerMat);
      liner.position.set(side * (trackHalf - 0.045), wheelRadius + 0.01, wz);
      bodyGroup.add(liner);

      if (showOuterLip) {
        const lip = new THREE.Mesh(lipGeo, archMat);
        lip.position.set(side * (trackHalf + wheelWidth * 0.42), wheelRadius + 0.006, wz);
        bodyGroup.add(lip);
      }
    }
  }
}

function addCabinInterior(
  bodyGroup: THREE.Group,
  seatZ: number,
  dashZ: number,
  floorY: number,
  dashWidth: number,
  includeDriver: boolean,
  trimMat: THREE.Material,
  accentColor: string,
) {
  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e24,
    roughness: 0.78,
    metalness: 0.08,
  });
  const leatherAccentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColor).lerp(new THREE.Color(0x18181b), 0.72),
    roughness: 0.65,
    metalness: 0.05,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });

  // Compact dashboard cowl recessed inside cockpit beltline + infotainment screen
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(dashWidth, 0.17, 0.26),
    interiorMat,
  );
  dash.position.set(0, floorY + 0.26, dashZ);
  bodyGroup.add(dash);

  const display = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.035), screenMat);
  display.position.set(0, floorY + 0.37, dashZ + 0.12);
  display.rotation.x = -0.22;
  bodyGroup.add(display);

  // Angled steering wheel on left-hand drive side
  const wheelRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.135, 0.018, 8, 18),
    trimMat,
  );
  wheelRing.position.set(-Math.min(0.34, dashWidth * 0.27), floorY + 0.37, dashZ + 0.22);
  wheelRing.rotation.x = -0.45;
  bodyGroup.add(wheelRing);

  // Twin bolstered sport bucket seats
  for (const sx of [-0.35, 0.35]) {
    const seatBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.46, 0.12),
      leatherAccentMat,
    );
    seatBack.position.set(sx, floorY + 0.34, seatZ + 0.16);
    seatBack.rotation.x = 0.2;
    bodyGroup.add(seatBack);

    const headrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.18, 0.1),
      interiorMat,
    );
    headrest.position.set(sx, floorY + 0.63, seatZ + 0.21);
    bodyGroup.add(headrest);
  }

  // Sculpted driver silhouette behind wheel (visible through tinted front/side glass)
  if (includeDriver) {
    const driverMat = new THREE.MeshStandardMaterial({
      color: 0x202229,
      roughness: 0.85,
    });
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.14, 0.26, 6, 10),
      driverMat,
    );
    torso.position.set(-0.34, floorY + 0.38, seatZ + 0.05);
    torso.rotation.x = 0.16;
    bodyGroup.add(torso);

    const driverHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b2d26, roughness: 0.72 }),
    );
    driverHead.position.set(-0.34, floorY + 0.65, seatZ + 0.08);
    bodyGroup.add(driverHead);
  }

  // Interior headliner / rear parcel shelf so rear view looks enclosed and solid
  const parcelShelf = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.14, 0.72),
    interiorMat,
  );
  parcelShelf.position.set(0, floorY + 0.24, seatZ + 0.65);
  bodyGroup.add(parcelShelf);
}

function addGreenhousePillarsAndTrim(
  bodyGroup: THREE.Group,
  spec: CabinGreenhouseSpec,
  roofMat: THREE.Material,
  trimMat: THREE.Material,
  isSuv = false,
  isVan = false,
) {
  const roofLen = Math.max(0.4, spec.zRoofRear - spec.zWindshieldTop);
  const roofW = spec.roofHalfWidth * 1.84;
  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(roofW, 0.032, roofLen),
    roofMat,
  );
  roofCap.position.set(0, spec.roofY - 0.001, (spec.zWindshieldTop + spec.zRoofRear) * 0.5);
  roofCap.castShadow = true;
  bodyGroup.add(roofCap);

  // Flush front & rear roof headers capping top edge of glass cleanly
  const frontHeader = new THREE.Mesh(
    new THREE.BoxGeometry(roofW * 0.94, 0.028, 0.08),
    roofMat,
  );
  frontHeader.position.set(0, spec.roofY - 0.002, spec.zWindshieldTop + 0.03);
  bodyGroup.add(frontHeader);

  const rearHeader = new THREE.Mesh(
    new THREE.BoxGeometry(roofW * 0.92, 0.03, 0.1),
    roofMat,
  );
  rearHeader.position.set(0, spec.roofY - 0.002, spec.zRoofRear - 0.03);
  bodyGroup.add(rearHeader);

  // Slender sculpted A-pillars & flush C/D-pillars matching tapered glass corners
  const aBaseX = spec.baseHalfWidth * 0.94;
  const aTopX = spec.roofHalfWidth * 0.96;
  const aVec = new THREE.Vector3(
    aTopX - aBaseX,
    spec.roofY - spec.baseY - 0.02,
    spec.zWindshieldTop - spec.zStart,
  );
  const aLen = Math.max(0.2, aVec.length() - 0.05);
  const aGeo = new THREE.CylinderGeometry(0.024, 0.032, aLen, 8);

  const cBaseX = spec.baseHalfWidth * 0.91;
  const cTopX = spec.roofHalfWidth * 0.94;
  const cVec = new THREE.Vector3(
    cTopX - cBaseX,
    spec.roofY - spec.baseY - 0.025,
    spec.zRoofRear - spec.zEnd,
  );
  const cLen = Math.max(0.2, cVec.length() - 0.07);
  // Use tapered elliptical cylinder for C/D-pillars so they never poke square edges out the rear
  const cGeo = new THREE.CylinderGeometry(
    isSuv || isVan ? 0.038 : 0.028,
    isSuv || isVan ? 0.052 : 0.038,
    cLen,
    8,
  );

  const bPillarH = Math.max(0.2, spec.roofY - spec.baseY - 0.02);
  const bSlopeAngle = Math.atan2(spec.baseHalfWidth - spec.roofHalfWidth, bPillarH);
  const bPostLen = Math.hypot(spec.baseHalfWidth - spec.roofHalfWidth, bPillarH) * 0.96;
  const bGeo = new THREE.BoxGeometry(0.026, bPostLen, isVan ? 0.08 : 0.075);

  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(aGeo, trimMat);
    aPillar.position.set(
      side * ((aBaseX + aTopX) * 0.5),
      (spec.baseY + spec.roofY) * 0.5 - 0.01,
      (spec.zStart + spec.zWindshieldTop) * 0.5 + 0.01,
    );
    const dirA = new THREE.Vector3(side * aVec.x, aVec.y, aVec.z).normalize();
    aPillar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirA);
    bodyGroup.add(aPillar);

    const cPillar = new THREE.Mesh(cGeo, isVan ? trimMat : roofMat);
    cPillar.scale.set(0.75, 1.0, isSuv || isVan ? 1.65 : 1.25);
    cPillar.position.set(
      side * ((cBaseX + cTopX) * 0.5),
      (spec.baseY + spec.roofY) * 0.5 - 0.015,
      (spec.zEnd + spec.zRoofRear) * 0.5 - 0.01,
    );
    const dirC = new THREE.Vector3(side * cVec.x, cVec.y, cVec.z).normalize();
    cPillar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirC);
    bodyGroup.add(cPillar);

    const bPillar = new THREE.Mesh(bGeo, trimMat);
    bPillar.position.set(
      side * ((spec.baseHalfWidth + spec.roofHalfWidth) * 0.485),
      spec.baseY + bPillarH * 0.5,
      isVan ? spec.zWindshieldTop + 0.72 : (spec.zWindshieldTop + spec.zRoofRear) * 0.44,
    );
    bPillar.rotation.z = side * bSlopeAngle;
    bodyGroup.add(bPillar);

    if (isSuv || isVan) {
      const midPost = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, bPostLen * 0.96, isVan ? 0.09 : 0.11),
        trimMat,
      );
      midPost.position.set(
        side * ((spec.baseHalfWidth + spec.roofHalfWidth) * 0.482),
        spec.baseY + bPillarH * 0.48,
        spec.zRoofRear - 0.58,
      );
      midPost.rotation.z = side * bSlopeAngle;
      bodyGroup.add(midPost);
    }

    if (isVan) {
      const vanMid = new THREE.Mesh(new THREE.BoxGeometry(0.026, bPostLen * 0.96, 0.085), trimMat);
      vanMid.position.set(
        side * ((spec.baseHalfWidth + spec.roofHalfWidth) * 0.482),
        spec.baseY + bPillarH * 0.48,
        0.38,
      );
      vanMid.rotation.z = side * bSlopeAngle;
      bodyGroup.add(vanMid);
    }
  }
}

function addSculptedMirrorsAndHandles(
  bodyGroup: THREE.Group,
  beltWidthHalf: number,
  mirrorY: number,
  mirrorZ: number,
  handleY: number,
  handleZ: number,
  paintMat: THREE.Material,
  trimMat: THREE.Material,
  chromeMat: THREE.Material,
) {
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.055), trimMat);
    stalk.position.set(side * (beltWidthHalf + 0.03), mirrorY - 0.01, mirrorZ);
    stalk.rotation.z = side * 0.28;
    bodyGroup.add(stalk);

    const mirrorHousing = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042, 0.095, 5, 10),
      paintMat,
    );
    mirrorHousing.rotation.z = Math.PI / 2;
    mirrorHousing.scale.set(0.85, 1.0, 1.15);
    mirrorHousing.position.set(side * (beltWidthHalf + 0.11), mirrorY + 0.025, mirrorZ + 0.02);
    bodyGroup.add(mirrorHousing);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.16), chromeMat);
    handle.position.set(side * (beltWidthHalf + 0.05), handleY, handleZ);
    bodyGroup.add(handle);
  }
}

function addMultiElementHeadlightsAndGrille(
  bodyGroup: THREE.Group,
  frontZ: number,
  grilleY: number,
  grilleW: number,
  grilleH: number,
  headY: number,
  headX: number,
  textures: ProceduralTextures,
  trimMat: THREE.Material,
  chromeMat: THREE.Material,
  headlightMat: THREE.Material,
  drlMat: THREE.Material,
  options?: {
    hideChromeBezel?: boolean;
    sweptAngle?: number;
    lampW?: number;
    lampH?: number;
    emblemY?: number;
    fogLights?: boolean;
    fogY?: number;
    fogX?: number;
    plateBumperY?: number;
    singleHalogen?: boolean;
  },
) {
  const grilleMat = new THREE.MeshStandardMaterial({
    map: textures.carGrille,
    roughness: 0.42,
    metalness: 0.55,
  });
  const sweptAngle = options?.sweptAngle ?? 0.24;
  const lampW = options?.lampW ?? 0.34;
  const lampH = options?.lampH ?? 0.09;

  if (!options?.hideChromeBezel) {
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(grilleW + 0.045, grilleH + 0.032, 0.046),
      chromeMat,
    );
    bezel.position.set(0, grilleY, frontZ + 0.015);
    bodyGroup.add(bezel);
  }

  const meshFace = new THREE.Mesh(
    new THREE.BoxGeometry(grilleW, grilleH, 0.052),
    grilleMat,
  );
  meshFace.position.set(0, grilleY, frontZ + 0.012);
  bodyGroup.add(meshFace);

  // Compact automotive manufacturer badge on dark backing plate
  const emblemY = options?.emblemY ?? grilleY + grilleH * 0.28;
  const badgeBacking = new THREE.Mesh(
    new THREE.BoxGeometry(0.082, 0.05, 0.016),
    trimMat,
  );
  badgeBacking.position.set(0, emblemY, frontZ - 0.016);
  bodyGroup.add(badgeBacking);

  const emblemRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.02, 0.0045, 6, 14),
    chromeMat,
  );
  emblemRing.position.set(0, emblemY, frontZ - 0.026);
  bodyGroup.add(emblemRing);

  const emblemCross = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.008, 0.012),
    chromeMat,
  );
  emblemCross.position.set(0, emblemY, frontZ - 0.025);
  bodyGroup.add(emblemCross);

  // Front black number-plate plinth
  if (options?.plateBumperY !== undefined) {
    const frontPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.09, 0.02),
      trimMat,
    );
    frontPlate.position.set(0, options.plateBumperY, frontZ - 0.014);
    bodyGroup.add(frontPlate);
  }

  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.06,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(lampW, lampH, 0.088),
      trimMat,
    );
    housing.position.set(side * headX, headY, frontZ + 0.044);
    housing.rotation.y = side * -sweptAngle;
    housing.rotation.z = side * (sweptAngle * 0.16);
    bodyGroup.add(housing);

    if (options?.singleHalogen) {
      const reflector = new THREE.Mesh(
        new THREE.BoxGeometry(lampW * 0.82, lampH * 0.76, 0.036),
        new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xfde68a,
          emissiveIntensity: 0.52,
          roughness: 0.18,
          metalness: 0.35,
        }),
      );
      reflector.position.set(side * headX, headY, frontZ + 0.012);
      reflector.rotation.y = side * -sweptAngle;
      bodyGroup.add(reflector);
    } else {
      // Sleek tucked projector optics inside swept housing
      for (const px of [-lampW * 0.2, lampW * 0.2]) {
        const projector = new THREE.Mesh(
          new THREE.SphereGeometry(Math.min(0.028, lampH * 0.3), 10, 8),
          headlightMat,
        );
        projector.position.set(side * headX + px, headY + 0.004, frontZ + 0.015);
        bodyGroup.add(projector);
      }

      // Crisp LED DRL blade hugging outer bottom edge
      const drl = new THREE.Mesh(new THREE.BoxGeometry(lampW * 0.9, 0.015, 0.036), drlMat);
      drl.position.set(side * headX, headY - lampH * 0.34, frontZ + 0.011);
      drl.rotation.y = side * -sweptAngle;
      drl.rotation.z = side * (sweptAngle * 0.16);
      bodyGroup.add(drl);
    }

    // Clear polycarbonate outer headlight cover tucked flush with bumper curve
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(lampW + 0.01, lampH + 0.006, 0.022),
      lensGlassMat,
    );
    cover.position.set(side * headX, headY, frontZ + 0.002);
    cover.rotation.y = side * -sweptAngle;
    cover.rotation.z = side * (sweptAngle * 0.16);
    bodyGroup.add(cover);

    // Corner bumper fog-light pockets & chrome bezels
    if (options?.fogLights) {
      const fx = side * (options.fogX ?? headX + 0.02);
      const fy = options.fogY ?? grilleY - 0.06;
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.05), trimMat);
      pocket.position.set(fx, fy, frontZ + 0.022);
      pocket.rotation.y = side * -0.22;
      bodyGroup.add(pocket);

      const fogBulb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), drlMat);
      fogBulb.position.set(fx, fy, frontZ - 0.004);
      bodyGroup.add(fogBulb);
    }
  }
}

function addDetailedTailAndExhaust(
  bodyGroup: THREE.Group,
  rearZ: number,
  bodyWidth: number,
  tailY: number,
  plateY: number,
  diffuserY: number,
  exhaustXs: number[],
  textures: ProceduralTextures,
  trimMat: THREE.Material,
  chromeMat: THREE.Material,
  taillightMat: THREE.Material,
  leftBlinkerMat?: THREE.MeshStandardMaterial,
  rightBlinkerMat?: THREE.MeshStandardMaterial,
  fullWidthLightBar = false,
): THREE.Mesh[] {
  const plateMat = new THREE.MeshStandardMaterial({
    map: textures.licensePlate,
    roughness: 0.42,
    metalness: 0.1,
  });

  // Rear diffuser valance + vertical strakes seated flush against bottom bumper edge
  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.82, 0.14, 0.16),
    trimMat,
  );
  diffuser.position.set(0, diffuserY, rearZ - 0.04);
  bodyGroup.add(diffuser);

  for (const fx of [-0.36, -0.12, 0.12, 0.36]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.11, 0.18), trimMat);
    fin.position.set(fx, diffuserY - 0.025, rearZ - 0.02);
    bodyGroup.add(fin);
  }

  // License plate recess + plate
  const plateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.03), trimMat);
  plateFrame.position.set(0, plateY, rearZ - 0.005);
  bodyGroup.add(plateFrame);

  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.13), plateMat);
  rearPlate.position.set(0, plateY, rearZ + 0.015);
  bodyGroup.add(rearPlate);

  // Taillight clusters tucked flush with tapered rear corners
  for (const side of [-1, 1]) {
    const tailHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.105, 0.075),
      trimMat,
    );
    tailHousing.position.set(side * (bodyWidth * 0.295), tailY, rearZ - 0.052);
    tailHousing.rotation.y = side * 0.14;
    bodyGroup.add(tailHousing);

    const tailGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.064, 0.045),
      taillightMat,
    );
    tailGlow.position.set(side * (bodyWidth * 0.295), tailY, rearZ - 0.032);
    tailGlow.rotation.y = side * 0.14;
    bodyGroup.add(tailGlow);

    if (leftBlinkerMat && rightBlinkerMat) {
      const blinker = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.052, 0.05),
        side < 0 ? leftBlinkerMat : rightBlinkerMat,
      );
      blinker.position.set(side * (bodyWidth * 0.39), tailY - 0.018, rearZ - 0.028);
      blinker.rotation.y = side * 0.14;
      bodyGroup.add(blinker);
    }
  }

  if (fullWidthLightBar) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.56, 0.032, 0.05),
      taillightMat,
    );
    bar.position.set(0, tailY + 0.01, rearZ + 0.004);
    bodyGroup.add(bar);
  }

  // Hollow bevelled exhaust pipes via LatheGeometry
  const pipeProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.036, -0.09),
    new THREE.Vector2(0.048, -0.09),
    new THREE.Vector2(0.05, 0.07),
    new THREE.Vector2(0.042, 0.08),
    new THREE.Vector2(0.035, 0.07),
    new THREE.Vector2(0.035, -0.06),
  ];
  const tipGeo = new THREE.LatheGeometry(pipeProfile, 14);
  tipGeo.rotateX(Math.PI / 2);

  const flameGeo = new THREE.ConeGeometry(0.065, 0.58, 10);
  flameGeo.rotateX(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
  });

  const nitroFlames: THREE.Mesh[] = [];
  for (const ex of exhaustXs) {
    const tip = new THREE.Mesh(tipGeo, chromeMat);
    tip.position.set(ex, diffuserY - 0.01, rearZ + 0.02);
    bodyGroup.add(tip);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, diffuserY - 0.01, rearZ + 0.34);
    flame.visible = false;
    bodyGroup.add(flame);
    nitroFlames.push(flame);
  }

  return nitroFlames;
}

export interface PlayerCarDesign {
  hull: LoftedCarSpec;
  cabin: CabinGreenhouseSpec;
  bodyWidth: number;
  bodyLength: number;
  wheelRadius: number;
  wheelWidth: number;
  trackHalf: number;
  wheelbaseHalf: number;
  grilleY: number;
  grilleW: number;
  grilleH: number;
  headY: number;
  headX: number;
  tailY: number;
  plateY: number;
  exhaustXs: number[];
  fullWidthTail: boolean;
}

export function getPlayerCarDesign(modelId: CarModelId): PlayerCarDesign {
  // Toyota Corolla Grande — Sleek Executive Sedan (Photo 1 #1 White / Photo 2 Center Silver)
  if (modelId === 'veloce_gt') {
    return {
      bodyWidth: 1.9,
      bodyLength: 4.62,
      wheelRadius: 0.33,
      wheelWidth: 0.225,
      trackHalf: 0.855,
      wheelbaseHalf: 1.38,
      hull: {
        length: 4.62,
        frontArch: { zCenter: -1.38, radius: 0.425, depth: 0.52 },
        rearArch: { zCenter: 1.38, radius: 0.43, depth: 0.52 },
        archFlare: 0.048,
        stations: [
          { zNorm: -1.0, halfWidth: 0.74, bottomY: 0.2, creaseY: 0.44, beltY: 0.58, crownY: 0.61, crownInset: 0.14, bottomInset: 0.06 },
          { zNorm: -0.9, halfWidth: 0.86, bottomY: 0.19, creaseY: 0.49, beltY: 0.69, crownY: 0.72, crownInset: 0.13, bottomInset: 0.05 },
          { zNorm: -0.56, halfWidth: 0.94, bottomY: 0.18, creaseY: 0.56, beltY: 0.81, crownY: 0.84, crownInset: 0.11, bottomInset: 0.045 },
          { zNorm: 0.0, halfWidth: 0.94, bottomY: 0.18, creaseY: 0.57, beltY: 0.83, crownY: 0.86, crownInset: 0.11, bottomInset: 0.045 },
          { zNorm: 0.58, halfWidth: 0.95, bottomY: 0.19, creaseY: 0.58, beltY: 0.85, crownY: 0.87, crownInset: 0.11, bottomInset: 0.05 },
          { zNorm: 1.0, halfWidth: 0.87, bottomY: 0.22, creaseY: 0.56, beltY: 0.81, crownY: 0.83, crownInset: 0.13, bottomInset: 0.055 },
        ],
      },
      cabin: {
        zStart: -0.88,
        zWindshieldTop: -0.2,
        zRoofRear: 0.8,
        zEnd: 1.48,
        baseHalfWidth: 0.79,
        roofHalfWidth: 0.64,
        baseY: 0.8,
        roofY: 1.29,
        windshieldCurve: 0.8,
      },
      grilleY: 0.34,
      grilleW: 1.08,
      grilleH: 0.2,
      headY: 0.54,
      headX: 0.58,
      tailY: 0.68,
      plateY: 0.52,
      exhaustXs: [-0.46, 0.46],
      fullWidthTail: false,
    };
  }

  // Toyota Land Cruiser Prado (LC150) — Bold 5-Bar Waterfall Grille Luxury 4x4 SUV (Photo 1 #3)
  if (modelId === 'toyota_prado') {
    return {
      bodyWidth: 2.02,
      bodyLength: 4.82,
      wheelRadius: 0.39,
      wheelWidth: 0.26,
      trackHalf: 0.89,
      wheelbaseHalf: 1.44,
      hull: {
        length: 4.82,
        frontArch: { zCenter: -1.44, radius: 0.49, depth: 0.56 },
        rearArch: { zCenter: 1.44, radius: 0.49, depth: 0.56 },
        archFlare: 0.068,
        stations: [
          { zNorm: -1.0, halfWidth: 0.84, bottomY: 0.3, creaseY: 0.63, beltY: 0.88, crownY: 0.92, crownInset: 0.14, bottomInset: 0.065 },
          { zNorm: -0.9, halfWidth: 0.95, bottomY: 0.29, creaseY: 0.68, beltY: 0.95, crownY: 0.99, crownInset: 0.12, bottomInset: 0.055 },
          { zNorm: -0.55, halfWidth: 1.0, bottomY: 0.28, creaseY: 0.71, beltY: 1.0, crownY: 1.03, crownInset: 0.1, bottomInset: 0.05 },
          { zNorm: 0.0, halfWidth: 1.01, bottomY: 0.28, creaseY: 0.72, beltY: 1.01, crownY: 1.04, crownInset: 0.1, bottomInset: 0.05 },
          { zNorm: 0.6, halfWidth: 1.01, bottomY: 0.28, creaseY: 0.73, beltY: 1.02, crownY: 1.04, crownInset: 0.11, bottomInset: 0.05 },
          { zNorm: 1.0, halfWidth: 0.94, bottomY: 0.32, creaseY: 0.7, beltY: 0.97, crownY: 0.99, crownInset: 0.12, bottomInset: 0.06 },
        ],
      },
      cabin: {
        zStart: -0.88,
        zWindshieldTop: -0.32,
        zRoofRear: 1.56,
        zEnd: 2.04,
        baseHalfWidth: 0.85,
        roofHalfWidth: 0.73,
        baseY: 0.98,
        roofY: 1.54,
        windshieldCurve: 0.6,
      },
      grilleY: 0.68,
      grilleW: 0.82,
      grilleH: 0.3,
      headY: 0.76,
      headX: 0.62,
      tailY: 0.88,
      plateY: 0.65,
      exhaustXs: [-0.52],
      fullWidthTail: false,
    };
  }

  // Toyota Land Cruiser V8 — Full-Size 3-Twin-Bar Chrome Flagship 4x4 SUV (Photo 1 #5)
  if (modelId === 'titan_v8') {
    return {
      bodyWidth: 2.08,
      bodyLength: 4.94,
      wheelRadius: 0.405,
      wheelWidth: 0.27,
      trackHalf: 0.92,
      wheelbaseHalf: 1.48,
      hull: {
        length: 4.94,
        frontArch: { zCenter: -1.48, radius: 0.505, depth: 0.58 },
        rearArch: { zCenter: 1.48, radius: 0.505, depth: 0.58 },
        archFlare: 0.072,
        stations: [
          { zNorm: -1.0, halfWidth: 0.87, bottomY: 0.31, creaseY: 0.65, beltY: 0.9, crownY: 0.94, crownInset: 0.14, bottomInset: 0.065 },
          { zNorm: -0.9, halfWidth: 0.98, bottomY: 0.3, creaseY: 0.7, beltY: 0.97, crownY: 1.01, crownInset: 0.12, bottomInset: 0.055 },
          { zNorm: -0.55, halfWidth: 1.03, bottomY: 0.29, creaseY: 0.73, beltY: 1.03, crownY: 1.06, crownInset: 0.1, bottomInset: 0.05 },
          { zNorm: 0.0, halfWidth: 1.04, bottomY: 0.29, creaseY: 0.74, beltY: 1.04, crownY: 1.07, crownInset: 0.1, bottomInset: 0.05 },
          { zNorm: 0.6, halfWidth: 1.04, bottomY: 0.29, creaseY: 0.75, beltY: 1.05, crownY: 1.07, crownInset: 0.11, bottomInset: 0.05 },
          { zNorm: 1.0, halfWidth: 0.98, bottomY: 0.33, creaseY: 0.72, beltY: 1.0, crownY: 1.02, crownInset: 0.12, bottomInset: 0.06 },
        ],
      },
      cabin: {
        zStart: -0.92,
        zWindshieldTop: -0.32,
        zRoofRear: 1.54,
        zEnd: 2.08,
        baseHalfWidth: 0.88,
        roofHalfWidth: 0.75,
        baseY: 1.01,
        roofY: 1.58,
        windshieldCurve: 0.62,
      },
      grilleY: 0.68,
      grilleW: 0.96,
      grilleH: 0.3,
      headY: 0.77,
      headX: 0.66,
      tailY: 0.9,
      plateY: 0.66,
      exhaustXs: [-0.56, 0.56],
      fullWidthTail: false,
    };
  }

  // Toyota Fortuner Legender — Athletic Swept Sport 4x4 SUV (Photo 1 #4)
  if (modelId === 'spectre_proto') {
    return {
      bodyWidth: 1.98,
      bodyLength: 4.78,
      wheelRadius: 0.385,
      wheelWidth: 0.26,
      trackHalf: 0.88,
      wheelbaseHalf: 1.42,
      hull: {
        length: 4.78,
        frontArch: { zCenter: -1.42, radius: 0.485, depth: 0.56 },
        rearArch: { zCenter: 1.42, radius: 0.49, depth: 0.56 },
        archFlare: 0.062,
        stations: [
          { zNorm: -1.0, halfWidth: 0.81, bottomY: 0.29, creaseY: 0.59, beltY: 0.82, crownY: 0.86, crownInset: 0.14, bottomInset: 0.065 },
          { zNorm: -0.9, halfWidth: 0.92, bottomY: 0.27, creaseY: 0.64, beltY: 0.9, crownY: 0.94, crownInset: 0.13, bottomInset: 0.055 },
          { zNorm: -0.55, halfWidth: 0.98, bottomY: 0.26, creaseY: 0.68, beltY: 0.97, crownY: 1.0, crownInset: 0.11, bottomInset: 0.05 },
          { zNorm: 0.0, halfWidth: 0.99, bottomY: 0.26, creaseY: 0.69, beltY: 0.98, crownY: 1.01, crownInset: 0.11, bottomInset: 0.05 },
          { zNorm: 0.6, halfWidth: 0.99, bottomY: 0.27, creaseY: 0.71, beltY: 1.01, crownY: 1.03, crownInset: 0.12, bottomInset: 0.05 },
          { zNorm: 1.0, halfWidth: 0.92, bottomY: 0.31, creaseY: 0.68, beltY: 0.95, crownY: 0.97, crownInset: 0.13, bottomInset: 0.06 },
        ],
      },
      cabin: {
        zStart: -0.96,
        zWindshieldTop: -0.28,
        zRoofRear: 1.32,
        zEnd: 1.96,
        baseHalfWidth: 0.82,
        roofHalfWidth: 0.68,
        baseY: 0.95,
        roofY: 1.49,
        windshieldCurve: 0.75,
      },
      grilleY: 0.5,
      grilleW: 0.96,
      grilleH: 0.3,
      headY: 0.73,
      headX: 0.61,
      tailY: 0.85,
      plateY: 0.62,
      exhaustXs: [-0.5, 0.5],
      fullWidthTail: true,
    };
  }

  // Toyota Hiace — Semi-Bonnet High-Roof Commuter Van (Photo 1 #6)
  if (modelId === 'toyota_hiace') {
    return {
      bodyWidth: 1.98,
      bodyLength: 5.12,
      wheelRadius: 0.345,
      wheelWidth: 0.225,
      trackHalf: 0.88,
      wheelbaseHalf: 1.56,
      hull: {
        length: 5.12,
        frontArch: { zCenter: -1.56, radius: 0.435, depth: 0.51 },
        rearArch: { zCenter: 1.56, radius: 0.435, depth: 0.51 },
        archFlare: 0.036,
        stations: [
          { zNorm: -1.0, halfWidth: 0.82, bottomY: 0.24, creaseY: 0.56, beltY: 0.82, crownY: 0.86, crownInset: 0.12, bottomInset: 0.06 },
          { zNorm: -0.84, halfWidth: 0.94, bottomY: 0.23, creaseY: 0.63, beltY: 0.96, crownY: 1.0, crownInset: 0.1, bottomInset: 0.05 },
          { zNorm: -0.42, halfWidth: 0.99, bottomY: 0.23, creaseY: 0.66, beltY: 1.01, crownY: 1.04, crownInset: 0.08, bottomInset: 0.045 },
          { zNorm: 0.4, halfWidth: 0.99, bottomY: 0.23, creaseY: 0.66, beltY: 1.01, crownY: 1.04, crownInset: 0.08, bottomInset: 0.045 },
          { zNorm: 0.88, halfWidth: 0.97, bottomY: 0.24, creaseY: 0.65, beltY: 1.0, crownY: 1.02, crownInset: 0.09, bottomInset: 0.05 },
          { zNorm: 1.0, halfWidth: 0.9, bottomY: 0.26, creaseY: 0.64, beltY: 0.98, crownY: 1.0, crownInset: 0.1, bottomInset: 0.055 },
        ],
      },
      cabin: {
        zStart: -1.86,
        zWindshieldTop: -1.24,
        zRoofRear: 2.04,
        zEnd: 2.4,
        baseHalfWidth: 0.9,
        roofHalfWidth: 0.77,
        baseY: 0.98,
        roofY: 1.84,
        windshieldCurve: 0.45,
      },
      grilleY: 0.46,
      grilleW: 1.02,
      grilleH: 0.22,
      headY: 0.73,
      headX: 0.63,
      tailY: 0.86,
      plateY: 0.62,
      exhaustXs: [-0.52],
      fullWidthTail: false,
    };
  }

  // Honda City Aspire — Crisp Wedge Sedan with Chrome Solid-Wing Grille (Photo 2 #2 & #4)
  if (modelId === 'honda_city') {
    return {
      bodyWidth: 1.84,
      bodyLength: 4.42,
      wheelRadius: 0.315,
      wheelWidth: 0.21,
      trackHalf: 0.825,
      wheelbaseHalf: 1.32,
      hull: {
        length: 4.42,
        frontArch: { zCenter: -1.32, radius: 0.405, depth: 0.5 },
        rearArch: { zCenter: 1.32, radius: 0.405, depth: 0.5 },
        archFlare: 0.044,
        stations: [
          { zNorm: -1.0, halfWidth: 0.72, bottomY: 0.19, creaseY: 0.42, beltY: 0.56, crownY: 0.59, crownInset: 0.14, bottomInset: 0.06 },
          { zNorm: -0.9, halfWidth: 0.84, bottomY: 0.18, creaseY: 0.48, beltY: 0.68, crownY: 0.71, crownInset: 0.12, bottomInset: 0.05 },
          { zNorm: -0.56, halfWidth: 0.91, bottomY: 0.18, creaseY: 0.55, beltY: 0.79, crownY: 0.82, crownInset: 0.11, bottomInset: 0.045 },
          { zNorm: 0.0, halfWidth: 0.91, bottomY: 0.18, creaseY: 0.56, beltY: 0.8, crownY: 0.83, crownInset: 0.11, bottomInset: 0.045 },
          { zNorm: 0.58, halfWidth: 0.92, bottomY: 0.19, creaseY: 0.57, beltY: 0.82, crownY: 0.84, crownInset: 0.11, bottomInset: 0.05 },
          { zNorm: 1.0, halfWidth: 0.84, bottomY: 0.22, creaseY: 0.55, beltY: 0.78, crownY: 0.8, crownInset: 0.13, bottomInset: 0.055 },
        ],
      },
      cabin: {
        zStart: -0.86,
        zWindshieldTop: -0.2,
        zRoofRear: 0.78,
        zEnd: 1.44,
        baseHalfWidth: 0.76,
        roofHalfWidth: 0.62,
        baseY: 0.78,
        roofY: 1.27,
        windshieldCurve: 0.78,
      },
      grilleY: 0.34,
      grilleW: 0.96,
      grilleH: 0.18,
      headY: 0.53,
      headX: 0.55,
      tailY: 0.66,
      plateY: 0.5,
      exhaustXs: [-0.42],
      fullWidthTail: false,
    };
  }

  // Suzuki Alto — Tall-Boy Rounded Kei Hatchback (Photo 2 #5 White)
  if (modelId === 'suzuki_alto') {
    return {
      bodyWidth: 1.66,
      bodyLength: 3.64,
      wheelRadius: 0.275,
      wheelWidth: 0.185,
      trackHalf: 0.745,
      wheelbaseHalf: 1.15,
      hull: {
        length: 3.64,
        frontArch: { zCenter: -1.15, radius: 0.355, depth: 0.43 },
        rearArch: { zCenter: 1.15, radius: 0.355, depth: 0.43 },
        archFlare: 0.036,
        stations: [
          { zNorm: -1.0, halfWidth: 0.68, bottomY: 0.18, creaseY: 0.41, beltY: 0.59, crownY: 0.62, crownInset: 0.11, bottomInset: 0.055 },
          { zNorm: -0.88, halfWidth: 0.78, bottomY: 0.17, creaseY: 0.46, beltY: 0.69, crownY: 0.72, crownInset: 0.1, bottomInset: 0.05 },
          { zNorm: -0.5, halfWidth: 0.83, bottomY: 0.17, creaseY: 0.5, beltY: 0.75, crownY: 0.78, crownInset: 0.09, bottomInset: 0.045 },
          { zNorm: 0.1, halfWidth: 0.83, bottomY: 0.17, creaseY: 0.51, beltY: 0.76, crownY: 0.79, crownInset: 0.09, bottomInset: 0.045 },
          { zNorm: 0.65, halfWidth: 0.83, bottomY: 0.18, creaseY: 0.51, beltY: 0.76, crownY: 0.79, crownInset: 0.09, bottomInset: 0.05 },
          { zNorm: 1.0, halfWidth: 0.77, bottomY: 0.2, creaseY: 0.49, beltY: 0.74, crownY: 0.76, crownInset: 0.1, bottomInset: 0.055 },
        ],
      },
      cabin: {
        zStart: -0.78,
        zWindshieldTop: -0.24,
        zRoofRear: 1.1,
        zEnd: 1.54,
        baseHalfWidth: 0.72,
        roofHalfWidth: 0.6,
        baseY: 0.74,
        roofY: 1.32,
        windshieldCurve: 0.55,
      },
      grilleY: 0.32,
      grilleW: 0.78,
      grilleH: 0.14,
      headY: 0.55,
      headX: 0.5,
      tailY: 0.64,
      plateY: 0.42,
      exhaustXs: [-0.34],
      fullWidthTail: false,
    };
  }

  // Suzuki Mehran — Classic 80s Boxy 5-Door Hatchback (Photo 2 #1 Mint Sage)
  if (modelId === 'suzuki_mehran') {
    return {
      bodyWidth: 1.6,
      bodyLength: 3.52,
      wheelRadius: 0.26,
      wheelWidth: 0.175,
      trackHalf: 0.715,
      wheelbaseHalf: 1.1,
      hull: {
        length: 3.52,
        frontArch: { zCenter: -1.1, radius: 0.34, depth: 0.4 },
        rearArch: { zCenter: 1.1, radius: 0.34, depth: 0.4 },
        archFlare: 0.028,
        stations: [
          { zNorm: -1.0, halfWidth: 0.7, bottomY: 0.18, creaseY: 0.39, beltY: 0.54, crownY: 0.57, crownInset: 0.09, bottomInset: 0.05 },
          { zNorm: -0.88, halfWidth: 0.76, bottomY: 0.17, creaseY: 0.44, beltY: 0.64, crownY: 0.67, crownInset: 0.08, bottomInset: 0.045 },
          { zNorm: -0.58, halfWidth: 0.79, bottomY: 0.17, creaseY: 0.47, beltY: 0.7, crownY: 0.72, crownInset: 0.08, bottomInset: 0.045 },
          { zNorm: 0.1, halfWidth: 0.8, bottomY: 0.17, creaseY: 0.48, beltY: 0.71, crownY: 0.73, crownInset: 0.08, bottomInset: 0.045 },
          { zNorm: 0.68, halfWidth: 0.8, bottomY: 0.18, creaseY: 0.48, beltY: 0.71, crownY: 0.73, crownInset: 0.08, bottomInset: 0.05 },
          { zNorm: 1.0, halfWidth: 0.75, bottomY: 0.19, creaseY: 0.47, beltY: 0.69, crownY: 0.71, crownInset: 0.09, bottomInset: 0.05 },
        ],
      },
      cabin: {
        zStart: -0.7,
        zWindshieldTop: -0.2,
        zRoofRear: 1.02,
        zEnd: 1.44,
        baseHalfWidth: 0.69,
        roofHalfWidth: 0.57,
        baseY: 0.69,
        roofY: 1.21,
        windshieldCurve: 0.35,
      },
      grilleY: 0.46,
      grilleW: 0.64,
      grilleH: 0.12,
      headY: 0.465,
      headX: 0.47,
      tailY: 0.55,
      plateY: 0.4,
      exhaustXs: [-0.33],
      fullWidthTail: false,
    };
  }

  // Default: apex_rs — Honda Civic RS Turbo Fastback Sport Sedan (Photo 1 #2 Dark Gray)
  return {
    bodyWidth: 1.92,
    bodyLength: 4.62,
    wheelRadius: 0.34,
    wheelWidth: 0.24,
    trackHalf: 0.865,
    wheelbaseHalf: 1.38,
    hull: {
      length: 4.62,
      frontArch: { zCenter: -1.38, radius: 0.435, depth: 0.55 },
      rearArch: { zCenter: 1.38, radius: 0.44, depth: 0.55 },
      archFlare: 0.058,
      stations: [
        { zNorm: -1.0, halfWidth: 0.76, bottomY: 0.19, creaseY: 0.42, beltY: 0.57, crownY: 0.6, crownInset: 0.15, bottomInset: 0.06 },
        { zNorm: -0.9, halfWidth: 0.88, bottomY: 0.18, creaseY: 0.48, beltY: 0.68, crownY: 0.71, crownInset: 0.13, bottomInset: 0.05 },
        { zNorm: -0.56, halfWidth: 0.95, bottomY: 0.17, creaseY: 0.55, beltY: 0.8, crownY: 0.83, crownInset: 0.12, bottomInset: 0.045 },
        { zNorm: 0.0, halfWidth: 0.95, bottomY: 0.17, creaseY: 0.56, beltY: 0.82, crownY: 0.85, crownInset: 0.11, bottomInset: 0.045 },
        { zNorm: 0.58, halfWidth: 0.96, bottomY: 0.18, creaseY: 0.58, beltY: 0.84, crownY: 0.86, crownInset: 0.12, bottomInset: 0.05 },
        { zNorm: 1.0, halfWidth: 0.89, bottomY: 0.21, creaseY: 0.55, beltY: 0.8, crownY: 0.82, crownInset: 0.14, bottomInset: 0.055 },
      ],
    },
    cabin: {
      zStart: -0.92,
      zWindshieldTop: -0.18,
      zRoofRear: 0.66,
      zEnd: 1.54,
      baseHalfWidth: 0.79,
      roofHalfWidth: 0.63,
      baseY: 0.79,
      roofY: 1.24,
      windshieldCurve: 0.85,
    },
    grilleY: 0.34,
    grilleW: 1.02,
    grilleH: 0.18,
    headY: 0.525,
    headX: 0.58,
    tailY: 0.66,
    plateY: 0.5,
    exhaustXs: [-0.46, 0.46],
    fullWidthTail: false,
  };
}

export function buildPlayerCar(
  modelId: CarModelId,
  paintHex: string,
  accentHex: string,
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
): BuiltVehicle {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const design = getPlayerCarDesign(modelId);
  const { bodyWidth, bodyLength, wheelRadius, wheelWidth, trackHalf, wheelbaseHalf } = design;

  // Ground contact shadow plane
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(bodyWidth + 1.15, bodyLength + 1.75),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0.08, 0.024, 0.28);
  root.add(shadowPlane);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paintHex),
    metalness: 0.68,
    roughness: 0.17,
    normalMap: textures.carPanelNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    clearcoatNormalMap: textures.carClearcoatNormal,
    clearcoatNormalScale: new THREE.Vector2(0.06, 0.06),
    envMapIntensity: 1.35,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex === '#18181b' ? '#14151a' : accentHex),
    roughness: 0.36,
    metalness: 0.42,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x101115,
    roughness: 0.72,
    metalness: 0.18,
  });

  const linerMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c0f,
    roughness: 0.9,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x091320,
    metalness: 0.16,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    opacity: isSoftwareGl ? 0.76 : 0.72,
    transparent: true,
    depthWrite: false,
    envMapIntensity: 1.5,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    metalness: 0.94,
    roughness: 0.12,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.8,
    roughness: 0.1,
  });

  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xbae6fd,
    emissiveIntensity: 0.72,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.58,
    roughness: 0.16,
  });

  // 1. Sculpted Parametric Lower Hull with Wheel Arches & Fender Flares
  const hullGeo = toThreeBufferGeometry(generateLoftedHullBuffers(design.hull, 40));
  const hullMesh = new THREE.Mesh(hullGeo, paintMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  bodyGroup.add(hullMesh);

  const isVanModel = modelId === 'toyota_hiace';
  const isSuvModel =
    modelId === 'titan_v8' ||
    modelId === 'spectre_proto' ||
    modelId === 'toyota_prado';

  // Recessed Wheel Wells & Painted/Rugged Fender Lips
  addWheelWellAndArchTrim(
    bodyGroup,
    trackHalf,
    wheelbaseHalf,
    wheelRadius,
    wheelWidth,
    darkTrimMat,
    linerMat,
    -wheelbaseHalf,
    wheelbaseHalf,
    isSuvModel,
  );

  // 2. Real 3D Interior + Tinted Clearcoat Greenhouse + Roof & Pillars
  const dashZ = isVanModel ? -1.42 : Math.max(design.cabin.zStart + 0.24, -0.52);
  const seatZ = isVanModel ? -0.78 : Math.max(dashZ + 0.58, 0.12);
  const dashW = Math.min(1.36, design.cabin.baseHalfWidth * 1.54);
  addCabinInterior(
    bodyGroup,
    seatZ,
    dashZ,
    design.cabin.baseY - 0.42,
    dashW,
    true,
    darkTrimMat,
    paintHex,
  );

  const cabinGeo = toThreeBufferGeometry(generateGlassGreenhouseBuffers(design.cabin, 22));
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  cabinMesh.castShadow = true;
  bodyGroup.add(cabinMesh);

  const glossBlackRoofMat = new THREE.MeshStandardMaterial({
    color: 0x111317,
    roughness: 0.22,
    metalness: 0.52,
    envMapIntensity: 1.25,
  });

  addGreenhousePillarsAndTrim(
    bodyGroup,
    design.cabin,
    modelId === 'spectre_proto' ? glossBlackRoofMat : paintMat,
    darkTrimMat,
    isSuvModel,
    isVanModel,
  );

  // 3. Lower Trim / Front Chin Lip / SUV Running Boards
  if (isSuvModel) {
    // 4x4 Aluminum Side Running Boards & Front Skid Plate
    const skid = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 0.045, 0.28),
      chromeMat,
    );
    skid.position.set(0, 0.26, -bodyLength * 0.5 + 0.09);
    skid.rotation.x = 0.22;
    bodyGroup.add(skid);

    for (const side of [-1, 1]) {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.045, 1.98),
        darkTrimMat,
      );
      board.position.set(side * (bodyWidth * 0.48), 0.27, 0);
      bodyGroup.add(board);

      const boardTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.048, 1.95),
        chromeMat,
      );
      boardTrim.position.set(side * (bodyWidth * 0.515), 0.27, 0);
      bodyGroup.add(boardTrim);
    }
  } else if (!isVanModel && modelId !== 'suzuki_mehran' && modelId !== 'suzuki_alto') {
    // Tucked lower chin lip & side skirts flush with rocker sill
    const frontLip = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.78, 0.028, 0.12),
      carbonMat,
    );
    frontLip.position.set(0, 0.175, -bodyLength * 0.5 + 0.1);
    bodyGroup.add(frontLip);

    for (const side of [-1, 1]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.76), carbonMat);
      skirt.position.set(side * (bodyWidth * 0.45), 0.175, 0);
      bodyGroup.add(skirt);
    }
  }

  // 4. Model-Specific Authentic Trim & Reference Photo Signatures
  if (modelId === 'apex_rs') {
    // Honda Civic: sleek chrome-black Solid Wing upper crossbar
    const upperWing = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.66, 0.052, 0.055),
      darkTrimMat,
    );
    upperWing.position.set(0, 0.535, -bodyLength * 0.5 + 0.014);
    bodyGroup.add(upperWing);
    const wingChrome = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.62, 0.018, 0.05),
      chromeMat,
    );
    wingChrome.position.set(0, 0.558, -bodyLength * 0.5 + 0.009);
    bodyGroup.add(wingChrome);
  } else if (modelId === 'veloce_gt') {
    // Toyota Corolla: sweeping Keen-Look upper brow + trapezoidal lower slats
    const upperBrow = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.02, 0.04), chromeMat);
    upperBrow.position.set(0, 0.555, -bodyLength * 0.5 + 0.008);
    bodyGroup.add(upperBrow);
    for (const sy of [0.28, 0.34, 0.4]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.015, 0.04), darkTrimMat);
      slat.position.set(0, sy, -bodyLength * 0.5 + 0.004);
      bodyGroup.add(slat);
    }
    for (const side of [-1, 1]) {
      const beltChrome = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 1.98), chromeMat);
      beltChrome.position.set(side * 0.785, design.cabin.baseY + 0.004, 0.22);
      bodyGroup.add(beltChrome);
    }
  } else if (modelId === 'toyota_prado') {
    // Toyota Land Cruiser Prado: Bold 5-bar vertical waterfall chrome grille + silver hexagonal frame + flush roof rails
    for (const vx of [-0.3, -0.15, 0, 0.15, 0.3]) {
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.29, 0.05), chromeMat);
      vBar.position.set(vx, design.grilleY, -bodyLength * 0.5 + 0.002);
      bodyGroup.add(vBar);
    }
    const lowerIntake = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.11, 0.045), darkTrimMat);
    lowerIntake.position.set(0, 0.42, -bodyLength * 0.5 + 0.014);
    bodyGroup.add(lowerIntake);

    for (const rx of [-0.62, 0.62]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.034, 1.72), chromeMat);
      rail.position.set(rx, design.cabin.roofY + 0.022, 0.62);
      bodyGroup.add(rail);
    }
  } else if (modelId === 'titan_v8') {
    // Toyota Land Cruiser V8: Commanding 3 twin-slat horizontal chrome grille bars + lower chrome fog surrounds
    for (const sy of [0.58, 0.68, 0.78]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.03, 0.05), chromeMat);
      slat.position.set(0, sy, -bodyLength * 0.5 + 0.002);
      bodyGroup.add(slat);
    }
    const lowerIntake = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.12, 0.045), darkTrimMat);
    lowerIntake.position.set(0, 0.42, -bodyLength * 0.5 + 0.014);
    bodyGroup.add(lowerIntake);

    for (const rx of [-0.64, 0.64]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.036, 1.7), chromeMat);
      rail.position.set(rx, design.cabin.roofY + 0.022, 0.6);
      bodyGroup.add(rail);
    }
  } else if (modelId === 'spectre_proto') {
    // Toyota Fortuner Legender: Gloss black split spindle center bar + sweeping chrome boomerang trim
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.062, 0.055), darkTrimMat);
    midBar.position.set(0, 0.55, -bodyLength * 0.5 + 0.012);
    bodyGroup.add(midBar);
    for (const side of [-1, 1]) {
      const boomerang = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.045), chromeMat);
      boomerang.position.set(side * 0.52, 0.54, -bodyLength * 0.5 + 0.004);
      boomerang.rotation.z = side * 0.34;
      bodyGroup.add(boomerang);
    }
    for (const rx of [-0.58, 0.58]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.034, 1.52), darkTrimMat);
      rail.position.set(rx, design.cabin.roofY + 0.022, 0.52);
      bodyGroup.add(rail);
    }
  } else if (modelId === 'toyota_hiace') {
    // Toyota Hiace: Wide twin chrome upper bars + black trapezoidal lower bumper mouth
    for (const hy of [0.63, 0.71]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.028, 0.05), chromeMat);
      bar.position.set(0, hy, -bodyLength * 0.5 + 0.006);
      bodyGroup.add(bar);
    }
    const frontStep = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.78, 0.11, 0.07), darkTrimMat);
    frontStep.position.set(0, 0.31, -bodyLength * 0.5 + 0.018);
    bodyGroup.add(frontStep);
  } else if (modelId === 'honda_city') {
    // Honda City Aspire: Signature thick Solid-Wing chrome bar linking swept headlamps + chrome trunk garnish
    const wingBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.056, 0.055), chromeMat);
    wingBar.position.set(0, 0.535, -bodyLength * 0.5 + 0.012);
    bodyGroup.add(wingBar);
    const trunkChrome = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.022, 0.03), chromeMat);
    trunkChrome.position.set(0, 0.67, bodyLength * 0.5 - 0.025);
    bodyGroup.add(trunkChrome);
  } else if (modelId === 'suzuki_alto') {
    // Suzuki Alto: Iconic 4 vertical upper intake slots on driver side + wide lower license plate grille
    for (const vx of [-0.24, -0.15, -0.06, 0.03]) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.075, 0.035), darkTrimMat);
      slot.position.set(vx, 0.49, -bodyLength * 0.5 + 0.008);
      bodyGroup.add(slot);
    }
  } else if (modelId === 'suzuki_mehran') {
    // Suzuki Mehran: Classic wraparound matte-black bumpers, thin side rubbing strip, horizontal grille bar & amber corners
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.86, 0.115, 0.09), darkTrimMat);
    frontBumper.position.set(0, 0.24, -bodyLength * 0.5 + 0.024);
    bodyGroup.add(frontBumper);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.86, 0.115, 0.09), darkTrimMat);
    rearBumper.position.set(0, 0.25, bodyLength * 0.5 - 0.035);
    bodyGroup.add(rearBumper);

    const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(design.grilleW, 0.018, 0.035), darkTrimMat);
    grilleBar.position.set(0, design.grilleY, -bodyLength * 0.5 - 0.004);
    bodyGroup.add(grilleBar);

    const amberMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.32,
      roughness: 0.2,
    });
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.034, 1.48), darkTrimMat);
      strip.position.set(side * (bodyWidth * 0.495), 0.41, 0);
      bodyGroup.add(strip);

      const cornerAmber = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.07, 0.055), amberMat);
      cornerAmber.position.set(side * (design.headX + 0.135), design.headY, -bodyLength * 0.5 + 0.032);
      bodyGroup.add(cornerAmber);
    }
  }

  // 5. Model-Appropriate Flush Rear Spoiler (Trunk Lip on Civic RS, Subtle Roof Overhang Lip on SUVs)
  const wingZ = bodyLength * 0.5 - 0.15;
  if (modelId === 'apex_rs') {
    const rsLip = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.64, 0.04, 0.1),
      darkTrimMat,
    );
    rsLip.position.set(0, 0.825, wingZ);
    rsLip.rotation.x = 0.18;
    rsLip.castShadow = true;
    bodyGroup.add(rsLip);
  } else if (isSuvModel) {
    const roofWing = new THREE.Mesh(
      new THREE.BoxGeometry(design.cabin.roofHalfWidth * 1.88, 0.042, 0.16),
      modelId === 'spectre_proto' ? darkTrimMat : paintMat,
    );
    roofWing.position.set(0, design.cabin.roofY + 0.004, design.cabin.zRoofRear + 0.02);
    roofWing.rotation.x = 0.06;
    roofWing.castShadow = true;
    bodyGroup.add(roofWing);
  }

  // 6. Sculpted Side Mirrors & Flush Door Handles
  addSculptedMirrorsAndHandles(
    bodyGroup,
    bodyWidth * 0.45,
    design.cabin.baseY + 0.03,
    isVanModel ? -1.24 : -0.46,
    design.cabin.baseY - 0.11,
    isVanModel ? -0.58 : 0.22,
    paintMat,
    darkTrimMat,
    chromeMat,
  );

  // 7. Model-Matched Grille, Emblem Badge, Lower Fog Pods & Multi-Element Headlights
  addMultiElementHeadlightsAndGrille(
    bodyGroup,
    -bodyLength * 0.5,
    design.grilleY,
    design.grilleW,
    design.grilleH,
    design.headY,
    design.headX,
    textures,
    darkTrimMat,
    chromeMat,
    headlightMat,
    drlMat,
    {
      hideChromeBezel:
        modelId === 'apex_rs' ||
        modelId === 'suzuki_alto' ||
        modelId === 'suzuki_mehran' ||
        modelId === 'honda_city',
      sweptAngle:
        modelId === 'suzuki_mehran'
          ? 0.05
          : isSuvModel || isVanModel
            ? 0.18
            : 0.3,
      lampW:
        modelId === 'suzuki_mehran'
          ? 0.21
          : modelId === 'suzuki_alto'
            ? 0.24
            : isSuvModel
              ? 0.31
              : 0.33,
      lampH:
        modelId === 'suzuki_mehran' || modelId === 'suzuki_alto'
          ? 0.1
          : modelId === 'spectre_proto' || modelId === 'apex_rs'
            ? 0.072
            : 0.09,
      emblemY:
        modelId === 'toyota_prado' || modelId === 'titan_v8'
          ? design.grilleY + 0.05
          : modelId === 'suzuki_mehran'
            ? design.grilleY
            : design.headY - 0.01,
      fogLights: modelId !== 'suzuki_mehran',
      fogY: isSuvModel ? 0.44 : 0.31,
      fogX: design.headX + 0.01,
      plateBumperY: modelId === 'suzuki_mehran' ? 0.34 : isSuvModel ? 0.44 : 0.33,
      singleHalogen: modelId === 'suzuki_mehran',
    },
  );

  // 8. Rear Taillights, License Plate, Diffuser & Bevelled Hollow Exhausts
  const rearBottomY = design.hull.stations[design.hull.stations.length - 1].bottomY;
  const nitroFlames = addDetailedTailAndExhaust(
    bodyGroup,
    bodyLength * 0.5,
    bodyWidth,
    design.tailY,
    design.plateY,
    rearBottomY,
    design.exhaustXs,
    textures,
    darkTrimMat,
    chromeMat,
    taillightMat,
    undefined,
    undefined,
    design.fullWidthTail,
  );

  // Subtle projected headlight glow cone on asphalt
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.016,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 12.5), beamMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.04, -bodyLength * 0.5 - 5.8);
  root.add(beam);

  // 9. Four High-Detail Wheels (FL, FR, RL, RR) with steering pivots
  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];
  const caliperColor =
    paintHex === '#e11d48' || paintHex === '#881c28' ? 0xf59e0b : 0xef4444;

  const wheelPositions: [number, number, boolean][] = [
    [-trackHalf, -wheelbaseHalf, true],
    [trackHalf, -wheelbaseHalf, true],
    [-trackHalf, wheelbaseHalf, false],
    [trackHalf, wheelbaseHalf, false],
  ];

  wheelPositions.forEach(([wx, wz, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wheelRadius, wz);
    const wheelMesh = buildWheel(wheelRadius, wheelWidth, textures, caliperColor, true);
    if (wx > 0) {
      wheelMesh.rotation.y = Math.PI;
    }
    pivot.add(wheelMesh);
    root.add(pivot);
    wheels.push(wheelMesh);
    if (isFront) frontSteerPivots.push(pivot);
  });

  return {
    group: root,
    wheels,
    frontSteerPivots,
    bodyGroup,
    brakeMaterials: [taillightMat],
    nitroFlames,
    paintMaterial: paintMat,
    wheelRadius,
    halfWidth: bodyWidth * 0.5,
    halfLength: bodyLength * 0.5,
  };
}

export function buildTrafficVehicle(
  kind: TrafficKind,
  colorHex: string,
  textures: ProceduralTextures,
): BuiltVehicle {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    metalness: kind === 'truck' ? 0.25 : 0.58,
    roughness: kind === 'truck' ? 0.45 : 0.22,
    normalMap: textures.carPanelNormal,
    normalScale: new THREE.Vector2(0.14, 0.14),
    clearcoat: kind === 'truck' ? 0.25 : 0.9,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.2,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1320,
    metalness: 0.15,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
    envMapIntensity: 1.35,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x141519,
    roughness: 0.78,
    metalness: 0.12,
  });

  const linerMat = new THREE.MeshStandardMaterial({
    color: 0x0a0b0e,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.9,
    roughness: 0.16,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.68,
  });

  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.55,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.48,
  });

  const leftBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
  });

  const rightBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
  });

  let width = 1.94;
  let length = 4.44;
  let wheelRadius = 0.34;
  let wheelWidth = 0.23;
  let trackHalf = 0.87;
  let wheelbaseHalf = 1.34;

  if (kind === 'suv') {
    width = 2.04;
    length = 4.66;
    wheelRadius = 0.39;
    wheelWidth = 0.26;
    trackHalf = 0.91;
    wheelbaseHalf = 1.4;
  } else if (kind === 'van') {
    width = 2.02;
    length = 5.05;
    wheelRadius = 0.35;
    wheelWidth = 0.23;
    trackHalf = 0.89;
    wheelbaseHalf = 1.54;
  } else if (kind === 'hatch') {
    width = 1.7;
    length = 3.62;
    wheelRadius = 0.28;
    wheelWidth = 0.19;
    trackHalf = 0.75;
    wheelbaseHalf = 1.14;
  } else if (kind === 'sports') {
    width = 1.98;
    length = 4.38;
    wheelRadius = 0.34;
    wheelWidth = 0.25;
    trackHalf = 0.885;
    wheelbaseHalf = 1.32;
  } else if (kind === 'truck') {
    width = 2.26;
    length = 6.2;
    wheelRadius = 0.44;
    wheelWidth = 0.27;
    trackHalf = 0.99;
    wheelbaseHalf = 1.95;
  }

  // Contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.85, length + 0.95),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  if (kind === 'truck') {
    // Sculpted aerodynamic tractor cab front + cargo box
    const cabHullSpec: LoftedCarSpec = {
      length: 2.35,
      frontArch: { zCenter: -0.35, radius: 0.5, depth: 0.58 },
      rearArch: { zCenter: 10, radius: 0.2, depth: 0 },
      archFlare: 0.05,
      stations: [
        { zNorm: -1.0, halfWidth: 0.94, bottomY: 0.34, creaseY: 0.72, beltY: 1.08, crownY: 1.12, crownInset: 0.14, bottomInset: 0.1 },
        { zNorm: -0.25, halfWidth: 1.08, bottomY: 0.34, creaseY: 0.82, beltY: 1.24, crownY: 1.28, crownInset: 0.1, bottomInset: 0.1 },
        { zNorm: 0.3, halfWidth: 1.1, bottomY: 0.34, creaseY: 0.88, beltY: 1.88, crownY: 1.94, crownInset: 0.12, bottomInset: 0.1 },
        { zNorm: 1.0, halfWidth: 1.1, bottomY: 0.34, creaseY: 0.88, beltY: 1.94, crownY: 1.98, crownInset: 0.12, bottomInset: 0.1 },
      ],
    };
    const cabGeo = toThreeBufferGeometry(generateLoftedHullBuffers(cabHullSpec, 20));
    const cab = new THREE.Mesh(cabGeo, paintMat);
    cab.position.set(0, 0, -length * 0.5 + 1.18);
    cab.castShadow = true;
    cab.receiveShadow = true;
    bodyGroup.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.58, 0.12), glassMat);
    windshield.position.set(0, 1.56, -length * 0.5 + 0.95);
    windshield.rotation.x = -0.22;
    bodyGroup.add(windshield);

    const cargoMat = new THREE.MeshStandardMaterial({
      color: 0xe4e4e7,
      roughness: 0.64,
      metalness: 0.14,
    });
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(width, 2.2, 3.85), cargoMat);
    cargo.position.set(0, 1.66, 1.05);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    bodyGroup.add(cargo);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.02, 0.22, 3.78),
      paintMat,
    );
    stripe.position.set(0, 1.4, 1.05);
    bodyGroup.add(stripe);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.26, length - 0.4), trimMat);
    chassis.position.set(0, 0.44, 0.1);
    bodyGroup.add(chassis);

    // Dual diesel fuel tanks & chrome exhaust stacks
    for (const side of [-1, 1]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 1.1, 12), chromeMat);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(side * (width * 0.43), 0.44, -0.35);
      bodyGroup.add(tank);

      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.75, 10), chromeMat);
      stack.position.set(side * (width * 0.48), 1.65, -0.78);
      bodyGroup.add(stack);
    }

    addWheelWellAndArchTrim(
      bodyGroup,
      trackHalf,
      wheelbaseHalf,
      wheelRadius,
      wheelWidth,
      trimMat,
      linerMat,
      -wheelbaseHalf,
      wheelbaseHalf,
    );

    addMultiElementHeadlightsAndGrille(
      bodyGroup,
      -length * 0.5,
      0.68,
      1.18,
      0.44,
      0.72,
      width * 0.34,
      textures,
      trimMat,
      chromeMat,
      headlightMat,
      drlMat,
    );

    addDetailedTailAndExhaust(
      bodyGroup,
      length * 0.5 - 0.1,
      width,
      0.78,
      0.56,
      0.32,
      [],
      textures,
      trimMat,
      chromeMat,
      taillightMat,
      leftBlinkerMat,
      rightBlinkerMat,
      false,
    );
  } else {
    // Sculpted Sedan / Taxi / SUV / Sports traffic car
    const isSuv = kind === 'suv';
    const isVan = kind === 'van';
    const isHatch = kind === 'hatch';
    const isSports = kind === 'sports';

    const hullSpec: LoftedCarSpec = isSuv
      ? {
          length,
          frontArch: { zCenter: -wheelbaseHalf, radius: 0.47, depth: 0.55 },
          rearArch: { zCenter: wheelbaseHalf, radius: 0.47, depth: 0.55 },
          archFlare: 0.055,
          stations: [
            { zNorm: -1.0, halfWidth: 0.88, bottomY: 0.28, creaseY: 0.62, beltY: 0.86, crownY: 0.9, crownInset: 0.14, bottomInset: 0.09 },
            { zNorm: -0.55, halfWidth: 0.99, bottomY: 0.27, creaseY: 0.68, beltY: 0.98, crownY: 1.02, crownInset: 0.12, bottomInset: 0.08 },
            { zNorm: 0.0, halfWidth: 0.99, bottomY: 0.27, creaseY: 0.69, beltY: 1.0, crownY: 1.03, crownInset: 0.12, bottomInset: 0.09 },
            { zNorm: 0.6, halfWidth: 1.0, bottomY: 0.27, creaseY: 0.7, beltY: 1.01, crownY: 1.03, crownInset: 0.13, bottomInset: 0.09 },
            { zNorm: 1.0, halfWidth: 0.9, bottomY: 0.31, creaseY: 0.68, beltY: 0.96, crownY: 0.98, crownInset: 0.14, bottomInset: 0.11 },
          ],
        }
      : isVan
        ? {
            length,
            frontArch: { zCenter: -wheelbaseHalf, radius: 0.43, depth: 0.5 },
            rearArch: { zCenter: wheelbaseHalf, radius: 0.43, depth: 0.5 },
            archFlare: 0.04,
            stations: [
              { zNorm: -1.0, halfWidth: 0.86, bottomY: 0.25, creaseY: 0.6, beltY: 0.95, crownY: 0.99, crownInset: 0.11, bottomInset: 0.06 },
              { zNorm: -0.6, halfWidth: 0.99, bottomY: 0.24, creaseY: 0.68, beltY: 1.02, crownY: 1.05, crownInset: 0.09, bottomInset: 0.05 },
              { zNorm: 0.2, halfWidth: 1.0, bottomY: 0.24, creaseY: 0.69, beltY: 1.03, crownY: 1.06, crownInset: 0.09, bottomInset: 0.05 },
              { zNorm: 1.0, halfWidth: 0.92, bottomY: 0.27, creaseY: 0.67, beltY: 0.99, crownY: 1.01, crownInset: 0.1, bottomInset: 0.06 },
            ],
          }
        : isHatch
          ? {
              length,
              frontArch: { zCenter: -wheelbaseHalf, radius: 0.34, depth: 0.42 },
              rearArch: { zCenter: wheelbaseHalf, radius: 0.34, depth: 0.42 },
              archFlare: 0.036,
              stations: [
                { zNorm: -1.0, halfWidth: 0.74, bottomY: 0.19, creaseY: 0.43, beltY: 0.62, crownY: 0.65, crownInset: 0.1, bottomInset: 0.055 },
                { zNorm: -0.5, halfWidth: 0.84, bottomY: 0.18, creaseY: 0.52, beltY: 0.76, crownY: 0.79, crownInset: 0.09, bottomInset: 0.045 },
                { zNorm: 0.4, halfWidth: 0.84, bottomY: 0.18, creaseY: 0.53, beltY: 0.77, crownY: 0.79, crownInset: 0.09, bottomInset: 0.05 },
                { zNorm: 1.0, halfWidth: 0.8, bottomY: 0.2, creaseY: 0.51, beltY: 0.74, crownY: 0.76, crownInset: 0.1, bottomInset: 0.055 },
              ],
            }
          : isSports
            ? {
                length,
                frontArch: { zCenter: -wheelbaseHalf, radius: 0.42, depth: 0.54 },
                rearArch: { zCenter: wheelbaseHalf, radius: 0.43, depth: 0.54 },
                archFlare: 0.065,
                stations: [
                  { zNorm: -1.0, halfWidth: 0.82, bottomY: 0.19, creaseY: 0.44, beltY: 0.6, crownY: 0.63, crownInset: 0.16, bottomInset: 0.09 },
                  { zNorm: -0.58, halfWidth: 0.97, bottomY: 0.18, creaseY: 0.55, beltY: 0.8, crownY: 0.83, crownInset: 0.14, bottomInset: 0.08 },
                  { zNorm: 0.0, halfWidth: 0.96, bottomY: 0.18, creaseY: 0.56, beltY: 0.82, crownY: 0.85, crownInset: 0.13, bottomInset: 0.09 },
                  { zNorm: 0.6, halfWidth: 0.98, bottomY: 0.19, creaseY: 0.58, beltY: 0.85, crownY: 0.87, crownInset: 0.14, bottomInset: 0.09 },
                  { zNorm: 1.0, halfWidth: 0.87, bottomY: 0.24, creaseY: 0.55, beltY: 0.8, crownY: 0.82, crownInset: 0.16, bottomInset: 0.12 },
                ],
              }
            : {
                length,
                frontArch: { zCenter: -wheelbaseHalf, radius: 0.42, depth: 0.52 },
                rearArch: { zCenter: wheelbaseHalf, radius: 0.42, depth: 0.52 },
                archFlare: 0.045,
                stations: [
                  { zNorm: -1.0, halfWidth: 0.82, bottomY: 0.22, creaseY: 0.48, beltY: 0.68, crownY: 0.71, crownInset: 0.14, bottomInset: 0.09 },
                  { zNorm: -0.56, halfWidth: 0.95, bottomY: 0.21, creaseY: 0.57, beltY: 0.84, crownY: 0.88, crownInset: 0.12, bottomInset: 0.08 },
                  { zNorm: 0.0, halfWidth: 0.95, bottomY: 0.21, creaseY: 0.58, beltY: 0.86, crownY: 0.89, crownInset: 0.12, bottomInset: 0.08 },
                  { zNorm: 0.58, halfWidth: 0.96, bottomY: 0.22, creaseY: 0.59, beltY: 0.88, crownY: 0.9, crownInset: 0.12, bottomInset: 0.09 },
                  { zNorm: 1.0, halfWidth: 0.84, bottomY: 0.26, creaseY: 0.57, beltY: 0.84, crownY: 0.86, crownInset: 0.14, bottomInset: 0.11 },
                ],
              };

    const cabinSpec: CabinGreenhouseSpec = isSuv
      ? {
          zStart: -0.95,
          zWindshieldTop: -0.32,
          zRoofRear: 1.38,
          zEnd: 1.88,
          baseHalfWidth: 0.84,
          roofHalfWidth: 0.71,
          baseY: 0.97,
          roofY: 1.53,
          windshieldCurve: 0.65,
        }
      : isVan
        ? {
            zStart: -1.9,
            zWindshieldTop: -1.28,
            zRoofRear: 2.04,
            zEnd: 2.42,
            baseHalfWidth: 0.9,
            roofHalfWidth: 0.78,
            baseY: 1.0,
            roofY: 1.84,
            windshieldCurve: 0.45,
          }
        : isHatch
          ? {
              zStart: -0.75,
              zWindshieldTop: -0.22,
              zRoofRear: 1.1,
              zEnd: 1.52,
              baseHalfWidth: 0.73,
              roofHalfWidth: 0.6,
              baseY: 0.75,
              roofY: 1.31,
              windshieldCurve: 0.5,
            }
          : isSports
            ? {
                zStart: -0.92,
                zWindshieldTop: -0.26,
                zRoofRear: 0.56,
                zEnd: 1.24,
                baseHalfWidth: 0.79,
                roofHalfWidth: 0.64,
                baseY: 0.8,
                roofY: 1.24,
                windshieldCurve: 0.85,
              }
            : {
                zStart: -0.86,
                zWindshieldTop: -0.22,
                zRoofRear: 0.86,
                zEnd: 1.48,
                baseHalfWidth: 0.81,
                roofHalfWidth: 0.67,
                baseY: 0.83,
                roofY: 1.32,
                windshieldCurve: 0.75,
              };

    const hullGeo = toThreeBufferGeometry(generateLoftedHullBuffers(hullSpec, 26));
    const hullMesh = new THREE.Mesh(hullGeo, paintMat);
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;
    bodyGroup.add(hullMesh);

    addWheelWellAndArchTrim(
      bodyGroup,
      trackHalf,
      wheelbaseHalf,
      wheelRadius,
      wheelWidth,
      trimMat,
      linerMat,
    );

    const trafficDashZ = Math.max(cabinSpec.zStart + 0.24, isVan ? -1.38 : -0.52);
    const trafficSeatZ = isVan ? -0.78 : Math.max(trafficDashZ + 0.56, 0.14);
    addCabinInterior(
      bodyGroup,
      trafficSeatZ,
      trafficDashZ,
      cabinSpec.baseY - 0.42,
      Math.min(1.36, cabinSpec.baseHalfWidth * 1.54),
      false,
      trimMat,
      '#18181b',
    );

    const cabinGeo = toThreeBufferGeometry(generateGlassGreenhouseBuffers(cabinSpec, 14));
    const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
    cabinMesh.castShadow = true;
    bodyGroup.add(cabinMesh);

    addGreenhousePillarsAndTrim(bodyGroup, cabinSpec, paintMat, trimMat, isSuv, isVan);

    addSculptedMirrorsAndHandles(
      bodyGroup,
      width * 0.45,
      cabinSpec.baseY + 0.03,
      isVan ? -1.2 : -0.46,
      cabinSpec.baseY - 0.11,
      isVan ? -0.58 : 0.18,
      paintMat,
      trimMat,
      chromeMat,
    );

    if (kind === 'taxi') {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.15, 0.22),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xfacc15,
          emissiveIntensity: 0.85,
        }),
      );
      sign.position.set(0, cabinSpec.roofY + 0.08, 0.12);
      bodyGroup.add(sign);
    } else if (kind === 'sports') {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.045, 0.22), trimMat);
      wing.position.set(0, 0.9, length * 0.45);
      bodyGroup.add(wing);
    } else if (kind === 'suv') {
      // Roof rack rails like real Los Santos SUVs
      for (const rx of [-0.54, 0.54]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 1.55), chromeMat);
        rail.position.set(rx, cabinSpec.roofY + 0.03, 0.52);
        bodyGroup.add(rail);
      }
    }

    addMultiElementHeadlightsAndGrille(
      bodyGroup,
      -length * 0.5,
      isSuv ? 0.54 : isVan ? 0.58 : isHatch ? 0.36 : 0.4,
      width * 0.5,
      isSuv ? 0.26 : isVan ? 0.28 : isHatch ? 0.16 : 0.18,
      isSuv ? 0.72 : isVan ? 0.68 : isHatch ? 0.52 : 0.58,
      width * 0.34,
      textures,
      trimMat,
      chromeMat,
      headlightMat,
      drlMat,
    );

    addDetailedTailAndExhaust(
      bodyGroup,
      length * 0.5,
      width,
      isSuv ? 0.82 : isVan ? 0.84 : isHatch ? 0.62 : 0.68,
      isSuv ? 0.6 : isVan ? 0.62 : isHatch ? 0.45 : 0.52,
      isSuv ? 0.31 : isVan ? 0.26 : isHatch ? 0.2 : 0.23,
      isSports ? [-0.46, 0.46] : [-0.48],
      textures,
      trimMat,
      chromeMat,
      taillightMat,
      leftBlinkerMat,
      rightBlinkerMat,
      isSports,
    );
  }

  // Soft asphalt headlight glow cone in front of traffic vehicle
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.012,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 8.5), beamMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.035, -length * 0.5 - 4.0);
  root.add(beam);

  // Wheels
  const wheels: THREE.Object3D[] = [];
  const wheelCoords: [number, number][] = [
    [-trackHalf, -wheelbaseHalf],
    [trackHalf, -wheelbaseHalf],
    [-trackHalf, wheelbaseHalf],
    [trackHalf, wheelbaseHalf],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const wMesh = buildWheel(
      wheelRadius,
      wheelWidth,
      textures,
      kind === 'sports' ? 0xef4444 : 0x52525b,
      kind === 'sports' || kind === 'suv',
    );
    wMesh.position.set(wx, wheelRadius, wz);
    if (wx > 0) wMesh.rotation.y = Math.PI;
    root.add(wMesh);
    wheels.push(wMesh);
  });

  return {
    group: root,
    wheels,
    frontSteerPivots: [],
    bodyGroup,
    brakeMaterials: [taillightMat],
    leftBlinkerMat,
    rightBlinkerMat,
    nitroFlames: [],
    paintMaterial: paintMat,
    wheelRadius,
    halfWidth: width * 0.5,
    halfLength: length * 0.5,
  };
}
