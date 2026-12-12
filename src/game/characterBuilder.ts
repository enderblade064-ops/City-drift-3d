import * as THREE from 'three';

export interface HumanRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  head: THREE.Group;
  walkPhase: number;
  dispose: () => void;
}

export type CharacterOutfitStyle = 'plaid_cargo' | 'polo_shorts' | 'jacket_jeans';

export interface CharacterColors {
  jacketHex: string;
  shirtHex: string;
  pantsHex: string;
  skinHex: string;
  hairHex: string;
  shoeHex: string;
  hasSunglasses?: boolean;
  outfitStyle?: CharacterOutfitStyle;
}

export interface CharacterTextures {
  plaidFabric?: THREE.Texture;
  cargoFabric?: THREE.Texture;
}

export function buildHumanCharacter(
  colors: CharacterColors,
  contactShadowTex: THREE.Texture,
  castShadows: boolean,
  textures?: CharacterTextures,
): HumanRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const style: CharacterOutfitStyle = colors.outfitStyle ?? 'jacket_jeans';

  // Ground contact shadow
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  const shadowMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.95, 0.95)),
    shadowMat,
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  root.add(shadowMesh);

  const jacketMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(
        style === 'plaid_cargo' && textures?.plaidFabric ? '#ffffff' : colors.jacketHex,
      ),
      map: style === 'plaid_cargo' ? textures?.plaidFabric ?? null : null,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  const shirtMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colors.shirtHex),
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const pantsMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(
        style === 'plaid_cargo' && textures?.cargoFabric ? '#ede8dc' : colors.pantsHex,
      ),
      map: style === 'plaid_cargo' ? textures?.cargoFabric ?? null : null,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colors.skinHex),
      roughness: 0.64,
      metalness: 0.02,
    }),
  );

  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colors.hairHex),
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const shoeMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colors.shoeHex),
      roughness: 0.56,
      metalness: 0.08,
    }),
  );

  const soleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe4e4e7,
      roughness: 0.65,
      metalness: 0.04,
    }),
  );

  const darkDetailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.35,
      metalness: 0.55,
    }),
  );

  // === 1. ANATOMICAL PELVIS & SCULPTED TORSO ===
  const pelvisGeo = track(new THREE.CylinderGeometry(0.165, 0.175, 0.17, 14));
  pelvisGeo.scale(1.18, 1.0, 0.72);
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.position.y = 0.88;
  pelvis.castShadow = castShadows;
  bodyPivot.add(pelvis);

  const beltGeo = track(new THREE.CylinderGeometry(0.172, 0.172, 0.042, 14));
  beltGeo.scale(1.19, 1.0, 0.74);
  const belt = new THREE.Mesh(beltGeo, darkDetailMat);
  belt.position.y = 0.965;
  bodyPivot.add(belt);

  // Tapered athletic chest/waist torso (wider shoulders, slim waist)
  const torsoGeo = track(new THREE.CylinderGeometry(0.205, 0.168, 0.49, 14));
  torsoGeo.scale(1.15, 1.0, 0.68);
  const torso = new THREE.Mesh(torsoGeo, jacketMat);
  torso.position.y = 1.22;
  torso.castShadow = castShadows;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Rounded trapezius / upper chest yoke
  const yokeGeo = track(new THREE.SphereGeometry(0.215, 14, 10));
  yokeGeo.scale(1.14, 0.38, 0.66);
  const yoke = new THREE.Mesh(yokeGeo, jacketMat);
  yoke.position.y = 1.44;
  bodyPivot.add(yoke);

  if (style !== 'polo_shorts') {
    // Open overshirt / jacket revealing inner crew-neck T-shirt
    const innerGeo = track(new THREE.CylinderGeometry(0.09, 0.08, 0.46, 10));
    innerGeo.scale(1.0, 1.0, 1.5);
    const innerTee = new THREE.Mesh(innerGeo, shirtMat);
    innerTee.position.set(0, 1.22, -0.025);
    bodyPivot.add(innerTee);
  } else {
    // Polo front button placket + open V-neck skin notch + 2 buttons
    const placketMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(colors.jacketHex).multiplyScalar(0.84),
        roughness: 0.88,
        metalness: 0.02,
      }),
    );
    const placket = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.052, 0.21, 0.024)),
      placketMat,
    );
    placket.position.set(0, 1.36, -0.14);
    placket.rotation.x = -0.07;
    bodyPivot.add(placket);

    const vNeck = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.042, 0.075, 4)),
      skinMat,
    );
    vNeck.rotation.x = Math.PI;
    vNeck.rotation.y = Math.PI / 4;
    vNeck.position.set(0, 1.445, -0.132);
    bodyPivot.add(vNeck);

    for (const by of [1.385, 1.33]) {
      const btn = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0085, 0.0085, 0.01, 8)),
        darkDetailMat,
      );
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, by, -0.153);
      bodyPivot.add(btn);
    }
  }

  // Folded shirt collar
  const collarGeo = track(new THREE.TorusGeometry(0.105, 0.024, 8, 14, Math.PI * 1.45));
  collarGeo.rotateX(Math.PI / 2);
  collarGeo.rotateZ(Math.PI * 0.78);
  const collar = new THREE.Mesh(collarGeo, jacketMat);
  collar.position.set(0, 1.49, -0.01);
  bodyPivot.add(collar);

  // === 2. SCULPTED HEAD, JAW, NOSE, HAIR & SUNGLASSES ===
  const head = new THREE.Group();
  head.position.set(0, 1.5, 0);

  const neck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.058, 0.068, 0.11, 12)),
    skinMat,
  );
  neck.position.y = 0.035;
  head.add(neck);

  // Cranium + sculpted jaw
  const craniumGeo = track(new THREE.SphereGeometry(0.118, 16, 14));
  craniumGeo.scale(0.88, 1.08, 0.98);
  const cranium = new THREE.Mesh(craniumGeo, skinMat);
  cranium.position.set(0, 0.19, 0);
  cranium.castShadow = castShadows;
  head.add(cranium);

  const jawGeo = track(new THREE.SphereGeometry(0.095, 12, 10));
  jawGeo.scale(0.84, 0.92, 0.94);
  const jaw = new THREE.Mesh(jawGeo, skinMat);
  jaw.position.set(0, 0.145, -0.015);
  head.add(jaw);

  // Subtle nose bridge & brow
  const nose = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.016, 0.032, 4, 6)),
    skinMat,
  );
  nose.position.set(0, 0.185, -0.112);
  nose.rotation.x = 0.25;
  head.add(nose);

  const browRidge = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.115, 0.018, 0.032)),
    skinMat,
  );
  browRidge.position.set(0, 0.214, -0.096);
  head.add(browRidge);

  // Sculpted hair cap + swept top volume + sideburns
  const hairCapGeo = track(new THREE.SphereGeometry(0.123, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56));
  hairCapGeo.scale(0.9, 1.06, 1.02);
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.position.set(0, 0.198, 0.01);
  hairCap.rotation.x = 0.18;
  head.add(hairCap);

  const hairFront = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.038, 0.075, 5, 8)),
    hairMat,
  );
  hairFront.rotation.z = Math.PI / 2;
  hairFront.position.set(0, 0.285, -0.042);
  head.add(hairFront);

  const hairBack = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.115, 12, 10)),
    hairMat,
  );
  hairBack.scale.set(0.88, 0.85, 0.65);
  hairBack.position.set(0, 0.185, 0.045);
  head.add(hairBack);

  for (const sx of [-0.092, 0.092]) {
    const sideburn = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.02, 0.068, 0.045)),
      hairMat,
    );
    sideburn.position.set(sx, 0.205, 0.0);
    head.add(sideburn);
  }

  if (colors.hasSunglasses) {
    for (const sx of [-0.042, 0.042]) {
      const lens = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.068, 0.038, 0.025)),
        darkDetailMat,
      );
      lens.position.set(sx, 0.2, -0.115);
      head.add(lens);
    }
    const bridge = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.16, 0.012, 0.02)),
      darkDetailMat,
    );
    bridge.position.set(0, 0.212, -0.115);
    head.add(bridge);
  } else {
    // Subtle natural eyes + brow shadow
    const eyeMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.4 }),
    );
    for (const sx of [-0.038, 0.038]) {
      const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.011, 6, 6)), eyeMat);
      eye.position.set(sx, 0.2, -0.106);
      head.add(eye);
    }
  }
  bodyPivot.add(head);

  // === 3. SCULPTED ARMS WITH SHOULDER DELTOID, SLEEVE CUFF, WRISTWATCH & HANDS ===
  const buildArm = (side: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.275, 1.41, 0);

    const shoulderCap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.072, 10, 8)),
      jacketMat,
    );
    shoulderCap.castShadow = castShadows;
    armPivot.add(shoulderCap);

    const upperLen = style === 'plaid_cargo' ? 0.26 : 0.21;
    const sleeve = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.066, 0.056, upperLen, 10)),
      jacketMat,
    );
    sleeve.position.y = -upperLen * 0.5;
    sleeve.castShadow = castShadows;
    armPivot.add(sleeve);

    if (style === 'polo_shorts') {
      const bicep = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.048, 0.1, 5, 8)),
        skinMat,
      );
      bicep.position.y = -0.24;
      armPivot.add(bicep);
    }

    const forearm = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.043, 0.18, 5, 10)),
      style === 'jacket_jeans' ? jacketMat : skinMat,
    );
    forearm.position.set(0, -0.37, -0.015);
    forearm.rotation.x = 0.08;
    forearm.castShadow = castShadows;
    armPivot.add(forearm);

    // Wristwatch on left wrist (like reference screenshot)
    if (side === -1) {
      const watch = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.046, 0.046, 0.028, 10)),
        darkDetailMat,
      );
      watch.position.set(0, -0.47, -0.02);
      armPivot.add(watch);

      const watchFaceMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xd4d4d8,
          metalness: 0.85,
          roughness: 0.22,
        }),
      );
      const watchFace = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.019, 0.019, 0.014, 10)),
        watchFaceMat,
      );
      watchFace.rotation.z = Math.PI / 2;
      watchFace.position.set(-0.044, -0.47, -0.02);
      armPivot.add(watchFace);
    }

    const hand = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.042, 8, 8)),
      skinMat,
    );
    hand.scale.set(0.85, 1.25, 0.95);
    hand.position.set(0, -0.525, -0.025);
    armPivot.add(hand);

    bodyPivot.add(armPivot);
    return armPivot;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // === 4. SCULPTED LEGS (LONG CARGO/JEANS OR CHINO SHORTS) + SNEAKERS ===
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.105, 0.84, 0);

    if (style === 'polo_shorts') {
      const shortLeg = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.086, 0.078, 0.36, 12)),
        pantsMat,
      );
      shortLeg.position.y = -0.18;
      shortLeg.castShadow = castShadows;
      legPivot.add(shortLeg);

      const lowerLeg = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.056, 0.32, 6, 10)),
        skinMat,
      );
      lowerLeg.position.y = -0.52;
      lowerLeg.castShadow = castShadows;
      legPivot.add(lowerLeg);
    } else {
      const thigh = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.088, 0.072, 0.38, 12)),
        pantsMat,
      );
      thigh.position.y = -0.19;
      thigh.castShadow = castShadows;
      legPivot.add(thigh);

      if (style === 'plaid_cargo') {
        const pocket = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.032, 0.13, 0.105)),
          pantsMat,
        );
        pocket.position.set(side * 0.078, -0.25, 0);
        legPivot.add(pocket);
      }

      const shin = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.071, 0.058, 0.38, 12)),
        pantsMat,
      );
      shin.position.y = -0.55;
      shin.castShadow = castShadows;
      legPivot.add(shin);
    }

    // Sculpted sneaker (upper + rubber sole)
    const shoeUpper = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.062, 0.11, 5, 10)),
      shoeMat,
    );
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(1.0, 1.0, 0.74);
    shoeUpper.position.set(0, -0.775, -0.04);
    shoeUpper.castShadow = castShadows;
    legPivot.add(shoeUpper);

    const sole = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.125, 0.032, 0.24)),
      soleMat,
    );
    sole.position.set(0, -0.82, -0.04);
    legPivot.add(sole);

    bodyPivot.add(legPivot);
    return legPivot;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    group: root,
    bodyPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    head,
    walkPhase: Math.random() * Math.PI * 2,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function animateHumanRig(
  rig: HumanRig,
  moveSpeed: number,
  isSprinting: boolean,
  dt: number,
) {
  const absSpeed = Math.abs(moveSpeed);
  if (absSpeed < 0.2) {
    rig.walkPhase += dt * 1.8;
    const dampRate = 12;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, dampRate, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, dampRate, dt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, dampRate, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, dampRate, dt);
    rig.bodyPivot.position.y = THREE.MathUtils.damp(
      rig.bodyPivot.position.y,
      Math.sin(rig.walkPhase) * 0.012,
      10,
      dt,
    );
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, 0, 10, dt);
    return;
  }

  const freq = isSprinting ? 11.5 : 7.4;
  const amp = isSprinting ? 0.85 : 0.55;
  rig.walkPhase += dt * freq * (moveSpeed >= 0 ? 1 : -1);

  const swing = Math.sin(rig.walkPhase) * amp;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;
  rig.leftArm.rotation.x = -swing * 0.82;
  rig.rightArm.rotation.x = swing * 0.82;

  rig.bodyPivot.position.y = Math.abs(Math.cos(rig.walkPhase)) * (isSprinting ? 0.07 : 0.035);
  rig.bodyPivot.rotation.x = THREE.MathUtils.damp(
    rig.bodyPivot.rotation.x,
    isSprinting ? -0.14 : -0.05,
    10,
    dt,
  );
}
