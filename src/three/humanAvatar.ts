import * as THREE from 'three';

export interface HumanAvatarPalette {
  skinHex?: number;
  hairHex?: number;
  shirtHex?: number;
  pantsHex?: number;
  shoeHex?: number;
  isPoliceOfficer?: boolean;
  isPresident?: boolean;
}

export interface HumanAvatarRig {
  root: THREE.Group;
  updateWalk: (dt: number, speedMps: number, airborne: boolean) => void;
  setWritingPose: (active: boolean, elapsed: number) => void;
  setTalkingPose: (elapsed: number) => void;
  setPoseIdle: () => void;
  dispose: () => void;
}

export function createHumanAvatar(palette: HumanAvatarPalette = {}): HumanAvatarRig {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const isOfficer = Boolean(palette.isPoliceOfficer);
  const isPresident = Boolean(palette.isPresident);

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.skinHex ?? 0xe8be9e,
      roughness: 0.72,
      metalness: 0.02,
    })
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.hairHex ?? 0x1e1b18,
      roughness: 0.85,
      metalness: 0.05,
    })
  );
  const shirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.shirtHex ?? (isOfficer ? 0x0f2557 : isPresident ? 0x0b0f19 : 0x1e40af),
      roughness: 0.75,
      metalness: 0.04,
    })
  );
  const vestMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      emissive: 0xca8a04,
      emissiveIntensity: 0.25,
      roughness: 0.48,
      metalness: 0.15,
    })
  );
  const silverBadgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.85,
    })
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.pantsHex ?? (isOfficer ? 0x0f172a : 0x1f2937),
      roughness: 0.85,
      metalness: 0.03,
    })
  );
  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.shoeHex ?? 0x0f172a,
      roughness: 0.65,
      metalness: 0.12,
    })
  );
  const eyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.25,
    })
  );
  const clipboardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.6,
      metalness: 0.2,
    })
  );
  const paperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.8,
      metalness: 0.02,
    })
  );

  // Pelvis / hips center at y = 0.88m
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.88;
  root.add(bodyPivot);

  const pelvis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.14, 0.22)), pantsMat);
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // Torso (jacket / shirt)
  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.52, 0.24)), shirtMat);
  torso.position.y = 0.32;
  torso.castShadow = true;
  bodyPivot.add(torso);

  if (isOfficer) {
    // High-visibility YPX reflective traffic vest + silver stripe + chest badge
    const vest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.40, 0.26)), vestMat);
    vest.position.y = 0.29;
    vest.castShadow = true;
    const stripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.448, 0.055, 0.268)),
      silverBadgeMat
    );
    stripe.position.y = 0.24;
    const badge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.07, 0.02)),
      silverBadgeMat
    );
    badge.position.set(-0.11, 0.39, -0.135);
    bodyPivot.add(vest, stripe, badge);
  } else if (isPresident) {
    const tieMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.1 })
    );
    const shirtFront = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.30, 0.02)),
      paperMat
    );
    shirtFront.position.set(0, 0.42, -0.118);
    const tie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.26, 0.025)), tieMat);
    tie.position.set(0, 0.40, -0.126);
    const lapelPin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.04, 0.03, 0.02)),
      vestMat
    );
    lapelPin.position.set(0.11, 0.44, -0.125);
    bodyPivot.add(shirtFront, tie, lapelPin);
  }

  // Subtle jacket collar / lapels
  const collar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.06, 0.25)), shirtMat);
  collar.position.y = 0.58;
  bodyPivot.add(collar);

  // Neck & Head
  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10)), skinMat);
  neck.position.y = 0.62;
  bodyPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.78;
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.25, 0.22)), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const hairCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.235, 0.09, 0.235)), hairMat);
  hairCap.position.y = 0.105;
  headGroup.add(hairCap);

  const hairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.23, 0.16, 0.07)), hairMat);
  hairBack.position.set(0, 0.02, 0.09);
  headGroup.add(hairBack);

  if (isOfficer) {
    // YPX peaked police cap with brim and silver emblem
    const capCrown = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.255, 0.085, 0.255)),
      shirtMat
    );
    capCrown.position.y = 0.155;
    const capBrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.02, 0.12)),
      pantsMat
    );
    capBrim.position.set(0, 0.11, -0.145);
    capBrim.rotation.x = 0.12;
    const capBadge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.045, 0.045, 0.02)),
      silverBadgeMat
    );
    capBadge.position.set(0, 0.155, -0.13);
    headGroup.add(capCrown, capBrim, capBadge);
  }

  // Eyes facing -Z (forward)
  for (const ex of [-0.052, 0.052]) {
    const eye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.026, 0.02)), eyeMat);
    eye.position.set(ex, 0.015, -0.108);
    headGroup.add(eye);
  }

  // Arms (pivoted at shoulders y = 0.54 relative to bodyPivot)
  const createArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.27, 0.54, 0);
    bodyPivot.add(shoulder);

    const upperArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.28, 0.11)), shirtMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.095, 0.24, 0.095)),
      isOfficer || isPresident ? shirtMat : skinMat
    );
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.085, 0.085)), skinMat);
    hand.position.y = -0.26;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = createArm(-1);
  const rightArm = createArm(1);

  // Ticket Clipboard + White Fine Paper (left hand) & Pen (right hand)
  const clipboardGroup = new THREE.Group();
  const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.02, 0.28)), clipboardMat);
  const sheet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.01, 0.23)), paperMat);
  sheet.position.y = 0.012;
  clipboardGroup.add(board, sheet);
  clipboardGroup.position.set(0.09, -0.27, -0.11);
  clipboardGroup.rotation.x = 0.32;
  clipboardGroup.visible = false;
  leftArm.elbow.add(clipboardGroup);

  const penMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.01, 0.008, 0.14, 6)),
    pantsMat
  );
  penMesh.rotation.x = Math.PI / 2;
  penMesh.position.set(-0.02, -0.27, -0.08);
  penMesh.visible = false;
  rightArm.elbow.add(penMesh);

  // Legs (pivoted at hips y = -0.04 relative to bodyPivot)
  const createLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.04, 0);
    bodyPivot.add(hip);

    const thigh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.145, 0.42, 0.15)), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const shin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.125, 0.38, 0.13)), pantsMat);
    shin.position.y = -0.19;
    shin.castShadow = true;
    knee.add(shin);

    const shoe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.135, 0.08, 0.24)), shoeMat);
    shoe.position.set(0, -0.40, -0.045);
    shoe.castShadow = true;
    knee.add(shoe);

    return { hip, knee };
  };

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);

  let walkPhase = 0;

  const setPoseIdle = () => {
    bodyPivot.position.y = 0.88;
    headGroup.rotation.set(0, 0, 0);
    leftLeg.hip.rotation.set(0, 0, 0);
    rightLeg.hip.rotation.set(0, 0, 0);
    leftLeg.knee.rotation.set(0, 0, 0);
    rightLeg.knee.rotation.set(0, 0, 0);
    leftArm.shoulder.rotation.set(0, 0, 0);
    rightArm.shoulder.rotation.set(0, 0, 0);
    leftArm.elbow.rotation.set(-0.08, 0, 0);
    rightArm.elbow.rotation.set(-0.08, 0, 0);
    clipboardGroup.visible = false;
    penMesh.visible = false;
  };

  const setWritingPose = (active: boolean, elapsed: number) => {
    if (!active) {
      clipboardGroup.visible = false;
      penMesh.visible = false;
      return;
    }
    clipboardGroup.visible = true;
    penMesh.visible = true;
    bodyPivot.position.y = 0.88;
    leftLeg.hip.rotation.set(0, 0, 0);
    rightLeg.hip.rotation.set(0, 0, 0);
    leftLeg.knee.rotation.set(0, 0, 0);
    rightLeg.knee.rotation.set(0, 0, 0);

    // Left arm holds clipboard steady in front of officer
    leftArm.shoulder.rotation.set(0.62, -0.25, 0);
    leftArm.elbow.rotation.set(0.82, 0, 0);

    // Right arm moves across paper writing the fine protocol
    rightArm.shoulder.rotation.set(
      0.66 + Math.sin(elapsed * 8.5) * 0.05,
      0.34 + Math.cos(elapsed * 11.0) * 0.07,
      0
    );
    rightArm.elbow.rotation.set(0.86 + Math.sin(elapsed * 13.0) * 0.08, 0, 0);
    headGroup.rotation.x = 0.18 + Math.sin(elapsed * 2.4) * 0.08;
  };

  const setTalkingPose = (elapsed: number) => {
    clipboardGroup.visible = false;
    penMesh.visible = false;
    bodyPivot.position.y = 0.88;
    leftLeg.hip.rotation.set(0, 0, 0);
    rightLeg.hip.rotation.set(0, 0, 0);
    leftLeg.knee.rotation.set(0, 0, 0);
    rightLeg.knee.rotation.set(0, 0, 0);
    leftArm.shoulder.rotation.set(0.12 + Math.sin(elapsed * 2.2) * 0.05, 0, 0);
    rightArm.shoulder.rotation.set(0.32 + Math.sin(elapsed * 3.1) * 0.14, -0.15, 0);
    leftArm.elbow.rotation.set(0.25, 0, 0);
    rightArm.elbow.rotation.set(0.45 + Math.cos(elapsed * 3.1) * 0.12, 0, 0);
    headGroup.rotation.x = Math.sin(elapsed * 2.1) * 0.06;
  };

  const updateWalk = (dt: number, speedMps: number, airborne: boolean) => {
    clipboardGroup.visible = false;
    penMesh.visible = false;
    headGroup.rotation.set(0, 0, 0);
    const absSpeed = Math.abs(speedMps);
    if (airborne) {
      leftLeg.hip.rotation.x = THREE.MathUtils.damp(leftLeg.hip.rotation.x, -0.38, 10, dt);
      rightLeg.hip.rotation.x = THREE.MathUtils.damp(rightLeg.hip.rotation.x, 0.28, 10, dt);
      leftLeg.knee.rotation.x = THREE.MathUtils.damp(leftLeg.knee.rotation.x, 0.45, 10, dt);
      rightLeg.knee.rotation.x = THREE.MathUtils.damp(rightLeg.knee.rotation.x, 0.25, 10, dt);
      leftArm.shoulder.rotation.x = THREE.MathUtils.damp(leftArm.shoulder.rotation.x, 0.5, 10, dt);
      rightArm.shoulder.rotation.x = THREE.MathUtils.damp(rightArm.shoulder.rotation.x, -0.45, 10, dt);
      return;
    }

    if (absSpeed < 0.25) {
      bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, 0.88, 12, dt);
      leftLeg.hip.rotation.x = THREE.MathUtils.damp(leftLeg.hip.rotation.x, 0, 12, dt);
      rightLeg.hip.rotation.x = THREE.MathUtils.damp(rightLeg.hip.rotation.x, 0, 12, dt);
      leftLeg.knee.rotation.x = THREE.MathUtils.damp(leftLeg.knee.rotation.x, 0, 12, dt);
      rightLeg.knee.rotation.x = THREE.MathUtils.damp(rightLeg.knee.rotation.x, 0, 12, dt);
      leftArm.shoulder.rotation.set(
        THREE.MathUtils.damp(leftArm.shoulder.rotation.x, 0, 12, dt),
        0,
        0
      );
      rightArm.shoulder.rotation.set(
        THREE.MathUtils.damp(rightArm.shoulder.rotation.x, 0, 12, dt),
        0,
        0
      );
      leftArm.elbow.rotation.x = THREE.MathUtils.damp(leftArm.elbow.rotation.x, -0.08, 12, dt);
      rightArm.elbow.rotation.x = THREE.MathUtils.damp(rightArm.elbow.rotation.x, -0.08, 12, dt);
      return;
    }

    const freq = THREE.MathUtils.clamp(absSpeed * 2.1, 4.5, 13.5);
    walkPhase += dt * freq;
    const strideAmp = THREE.MathUtils.clamp(absSpeed / 8.5, 0.28, 0.82);

    const swing = Math.sin(walkPhase) * strideAmp;
    bodyPivot.position.y = 0.88 + Math.abs(Math.cos(walkPhase)) * 0.045 * strideAmp;

    leftLeg.hip.rotation.x = swing;
    rightLeg.hip.rotation.x = -swing;
    leftLeg.knee.rotation.x = Math.max(0, -Math.cos(walkPhase)) * strideAmp * 0.85;
    rightLeg.knee.rotation.x = Math.max(0, Math.cos(walkPhase)) * strideAmp * 0.85;

    leftArm.shoulder.rotation.set(-swing * 0.85, 0, 0);
    rightArm.shoulder.rotation.set(swing * 0.85, 0, 0);
    leftArm.elbow.rotation.x = -0.25 - Math.max(0, swing) * 0.35;
    rightArm.elbow.rotation.x = -0.25 - Math.max(0, -swing) * 0.35;
  };

  return {
    root,
    updateWalk,
    setWritingPose,
    setTalkingPose,
    setPoseIdle,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
