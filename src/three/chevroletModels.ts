import * as THREE from 'three';
import { CarModelType } from './types';

export interface ChevroletChassisRefs {
  bodyGeo: THREE.BufferGeometry;
  baseBodyPositions: Float32Array;
  canopyGeo: THREE.BufferGeometry;
  baseCanopyPositions: Float32Array;
  crackedOverlay: THREE.Mesh;
  frontLip: THREE.Mesh;
  frontLipBaseY: number;
  sideSkirts: THREE.Mesh[];
  wheelRadius: number;
  wheelTrack: number;
  frontWheelZ: number;
  rearWheelZ: number;
  spoilerPos: THREE.Vector3;
  thrusterZ: number;
  thrusterY: number;
  thrusterX: number;
}

export interface ChevroletMaterials {
  paintMaterial: THREE.MeshPhysicalMaterial;
  solidPaintMaterial: THREE.MeshPhysicalMaterial;
  matteTrimMat: THREE.MeshStandardMaterial;
  brushedChromeMat: THREE.MeshPhysicalMaterial;
  goldBowtieMat: THREE.MeshStandardMaterial;
  canopyGlassMat: THREE.MeshPhysicalMaterial;
  crackedGlassMat: THREE.MeshBasicMaterial;
  headlightMaterial: THREE.MeshStandardMaterial;
  amberSignalMat: THREE.MeshStandardMaterial;
  brakeLightMaterial: THREE.MeshStandardMaterial;
  reverseLightMat: THREE.MeshStandardMaterial;
  plateMat: THREE.MeshStandardMaterial;
}

export function isChevroletModel(model: CarModelType): boolean {
  return (
    model === 'lacetti' ||
    model === 'cobalt' ||
    model === 'gentra' ||
    model === 'spark'
  );
}

interface ChevySpec {
  halfW: number;
  frontZ: number;
  rearZ: number;
  chinY: number;
  noseY: number;
  hoodFrontZ: number;
  cowlZ: number;
  cowlY: number;
  beltRearZ: number;
  beltRearY: number;
  trunkZ: number;
  trunkY: number;
  rearBotY: number;
  sillY: number;
  wheelRadius: number;
  archRadius: number;
  wheelTrack: number;
  frontWheelZ: number;
  rearWheelZ: number;
  cabinHalfW: number;
  aTopZ: number;
  cTopZ: number;
  roofY: number;
  bPillarZ: number;
  tumblehome: number;
  isHatch: boolean;
}

function makeTrapezoidShape(topW: number, bottomW: number, height: number): THREE.Shape {
  const s = new THREE.Shape();
  const ht = topW * 0.5;
  const hb = bottomW * 0.5;
  const hh = height * 0.5;
  s.moveTo(-hb, -hh);
  s.lineTo(hb, -hh);
  s.lineTo(ht, hh);
  s.lineTo(-ht, hh);
  s.closePath();
  return s;
}

function makeCobaltHeadlightShape(sx: -1 | 1): THREE.Shape {
  const pts: Array<[number, number]> = [
    [0.0, 0.025],
    [0.15, 0.0],
    [0.39, 0.05],
    [0.44, 0.215],
    [0.27, 0.255],
    [0.03, 0.145],
  ];
  const oriented = sx === 1 ? pts : [...pts].reverse().map(([u, v]): [number, number] => [-u, v]);
  const s = new THREE.Shape();
  s.moveTo(oriented[0][0], oriented[0][1]);
  for (let i = 1; i < oriented.length; i++) {
    s.lineTo(oriented[i][0], oriented[i][1]);
  }
  s.closePath();
  return s;
}

function getChevySpec(model: CarModelType): ChevySpec {
  if (model === 'cobalt') {
    // Chevrolet Cobalt: Upright rounded nose, balanced beltline, sleek sloping C-pillar, compact tapered rear deck
    return {
      halfW: 0.87,
      frontZ: -2.22,
      rearZ: 2.12,
      chinY: 0.21,
      noseY: 0.79,
      hoodFrontZ: -2.01,
      cowlZ: -0.92,
      cowlY: 0.94,
      beltRearZ: 1.46,
      beltRearY: 0.97,
      trunkZ: 2.02,
      trunkY: 0.93,
      rearBotY: 0.35,
      sillY: 0.21,
      wheelRadius: 0.35,
      archRadius: 0.43,
      wheelTrack: 0.84,
      frontWheelZ: -1.36,
      rearWheelZ: 1.32,
      cabinHalfW: 0.76,
      aTopZ: -0.28,
      cTopZ: 0.86,
      roofY: 1.50,
      bPillarZ: 0.16,
      tumblehome: 0.165,
      isHatch: false,
    };
  }

  if (model === 'spark') {
    // Chevrolet Spark (M300): Short steep hood, tall sporty arched roof, vertical 5-door hatchback tail
    return {
      halfW: 0.81,
      frontZ: -1.82,
      rearZ: 1.82,
      chinY: 0.19,
      noseY: 0.64,
      hoodFrontZ: -1.66,
      cowlZ: -0.82,
      cowlY: 0.92,
      beltRearZ: 1.38,
      beltRearY: 0.98,
      trunkZ: 1.78,
      trunkY: 0.90,
      rearBotY: 0.28,
      sillY: 0.19,
      wheelRadius: 0.32,
      archRadius: 0.39,
      wheelTrack: 0.78,
      frontWheelZ: -1.20,
      rearWheelZ: 1.18,
      cabinHalfW: 0.72,
      aTopZ: -0.14,
      cTopZ: 1.18,
      roofY: 1.51,
      bPillarZ: 0.24,
      tumblehome: 0.17,
      isHatch: true,
    };
  }

  if (model === 'gentra') {
    // Chevrolet Gentra (Lacetti Premier Facelift): Sleek Pininfarina wedge + clean tapered sedan tail
    return {
      halfW: 0.86,
      frontZ: -2.25,
      rearZ: 2.16,
      chinY: 0.20,
      noseY: 0.69,
      hoodFrontZ: -2.08,
      cowlZ: -0.96,
      cowlY: 0.88,
      beltRearZ: 1.48,
      beltRearY: 0.90,
      trunkZ: 2.06,
      trunkY: 0.86,
      rearBotY: 0.34,
      sillY: 0.20,
      wheelRadius: 0.34,
      archRadius: 0.42,
      wheelTrack: 0.83,
      frontWheelZ: -1.38,
      rearWheelZ: 1.34,
      cabinHalfW: 0.75,
      aTopZ: -0.28,
      cTopZ: 0.82,
      roofY: 1.40,
      bPillarZ: 0.12,
      tumblehome: 0.17,
      isHatch: false,
    };
  }

  // Chevrolet Lacetti (J200 Sedan): Sleek sloping hood, crisp low notchback profile
  return {
    halfW: 0.86,
    frontZ: -2.25,
    rearZ: 2.16,
    chinY: 0.20,
    noseY: 0.63,
    hoodFrontZ: -2.06,
    cowlZ: -0.98,
    cowlY: 0.85,
    beltRearZ: 1.48,
    beltRearY: 0.88,
    trunkZ: 2.06,
    trunkY: 0.84,
    rearBotY: 0.33,
    sillY: 0.20,
    wheelRadius: 0.34,
    archRadius: 0.42,
    wheelTrack: 0.83,
    frontWheelZ: -1.38,
    rearWheelZ: 1.34,
    cabinHalfW: 0.75,
    aTopZ: -0.28,
    cTopZ: 0.80,
    roofY: 1.38,
    bPillarZ: 0.12,
    tumblehome: 0.17,
    isHatch: false,
  };
}

function applyLateralAutomotiveSculpting(
  geo: THREE.BufferGeometry,
  spec: ChevySpec
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const maxHalfW = spec.halfW + 0.05;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);

    // Taper bumper corners smoothly in plan-view (front & rear)
    let planScale = 1.0;
    if (z < spec.frontWheelZ - 0.35) {
      const t = THREE.MathUtils.clamp(
        (spec.frontWheelZ - 0.35 - z) / (spec.frontWheelZ - 0.35 - spec.frontZ),
        0,
        1
      );
      planScale = 1 - 0.17 * t * t;
    } else if (z > spec.rearWheelZ + 0.28) {
      const t = THREE.MathUtils.clamp(
        (z - (spec.rearWheelZ + 0.28)) / (spec.rearZ - (spec.rearWheelZ + 0.28)),
        0,
        1
      );
      planScale = 1 - 0.19 * t * t;
    }

    // Subtle upper shoulder bevel (beltline narrower than wheel arches)
    const upperT = THREE.MathUtils.clamp((y - 0.54) / 0.44, 0, 1);
    const shoulderScale = 1 - 0.075 * upperT;

    // Slight rocker tuck near bottom sill
    const lowerT = THREE.MathUtils.clamp((0.32 - y) / 0.14, 0, 1);
    const rockerScale = 1 - 0.05 * lowerT;

    // Gently sculpt rear trunk shoulders downward toward edges so rear never looks boxy/humped
    if (!spec.isHatch && z > spec.rearWheelZ && y > 0.72) {
      const edgeT = THREE.MathUtils.clamp((Math.abs(x) - 0.38) / 0.50, 0, 1);
      const rearT = THREE.MathUtils.clamp((z - spec.rearWheelZ) / (spec.rearZ - spec.rearWheelZ), 0, 1);
      y -= 0.032 * edgeT * rearT;
    }

    x = THREE.MathUtils.clamp(x, -maxHalfW, maxHalfW);
    pos.setX(i, x * planScale * shoulderScale * rockerScale);
    pos.setY(i, y);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function applyCabinTumblehome(
  geo: THREE.BufferGeometry,
  beltY: number,
  roofY: number,
  taperRatio: number
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const span = Math.max(0.1, roofY - beltY);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp((y - beltY) / span, 0, 1);
    const scaleX = 1 - taperRatio * Math.pow(t, 1.12);
    pos.setX(i, x * scaleX);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

export function buildChevroletVehicle(
  modelType: CarModelType,
  bodyGroup: THREE.Group,
  mats: ChevroletMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): ChevroletChassisRefs {
  const spec = getChevySpec(modelType);

  // 1. Sculpted Side-Profile Chassis WITH Semicircular Wheel-Arch Cutouts!
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(spec.frontZ + 0.10, spec.chinY);
  bodyShape.lineTo(spec.frontZ + 0.02, spec.chinY + 0.14);
  if (modelType === 'cobalt') {
    bodyShape.lineTo(spec.frontZ, spec.noseY * 0.72);
    bodyShape.lineTo(spec.frontZ + 0.04, spec.noseY * 0.93);
  } else {
    bodyShape.lineTo(spec.frontZ, spec.noseY * 0.85);
  }
  bodyShape.lineTo(spec.hoodFrontZ, spec.noseY);
  bodyShape.lineTo(spec.cowlZ, spec.cowlY);
  bodyShape.lineTo(spec.beltRearZ, spec.beltRearY);
  bodyShape.lineTo(spec.trunkZ, spec.trunkY);
  bodyShape.lineTo(spec.rearZ, spec.trunkY - 0.12);
  bodyShape.lineTo(spec.rearZ - 0.02, spec.rearBotY + 0.10);
  bodyShape.lineTo(spec.rearZ - 0.12, spec.rearBotY);

  // Rear wheel arch cutout (carved upward from sillY)
  bodyShape.lineTo(spec.rearWheelZ + spec.archRadius, spec.sillY);
  bodyShape.absarc(
    spec.rearWheelZ,
    spec.wheelRadius + 0.02,
    spec.archRadius,
    0,
    Math.PI,
    false
  );
  // Bottom rocker sill between wheels
  bodyShape.lineTo(spec.frontWheelZ + spec.archRadius, spec.sillY);
  // Front wheel arch cutout
  bodyShape.absarc(
    spec.frontWheelZ,
    spec.wheelRadius + 0.02,
    spec.archRadius,
    0,
    Math.PI,
    false
  );
  bodyShape.lineTo(spec.frontZ + 0.10, spec.chinY);
  bodyShape.closePath();

  const bodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: spec.halfW * 2 - 0.08,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.032,
      bevelSegments: 3,
      curveSegments: 16,
    })
  );
  bodyGeo.translate(0, 0, -(spec.halfW - 0.04));
  bodyGeo.rotateY(-Math.PI / 2);
  applyLateralAutomotiveSculpting(bodyGeo, spec);

  const posLen = (bodyGeo.attributes.position.array as Float32Array).length;
  const baseBodyPositions = new Float32Array(posLen);
  baseBodyPositions.set(bodyGeo.attributes.position.array as Float32Array);

  const bodyColors = new Float32Array(posLen);
  bodyColors.fill(1.0);
  bodyGeo.setAttribute('color', new THREE.BufferAttribute(bodyColors, 3));

  const bodyMesh = new THREE.Mesh(bodyGeo, mats.paintMaterial);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyGroup.add(bodyMesh);

  // Dark Inner Wheel-Well Backing Tubs (so tires sit inside real shadowed arches)
  const wellGeo = trackGeo(
    new THREE.CylinderGeometry(
      spec.archRadius - 0.015,
      spec.archRadius - 0.015,
      spec.halfW * 1.72,
      18,
      1,
      false,
      0,
      Math.PI
    )
  );
  wellGeo.rotateZ(Math.PI / 2);
  for (const wz of [spec.frontWheelZ, spec.rearWheelZ]) {
    const well = new THREE.Mesh(wellGeo, mats.matteTrimMat);
    well.position.set(0, spec.wheelRadius + 0.02, wz);
    bodyGroup.add(well);
  }

  // Sculpted Hood Center Bulge + Twin Hood Character Creases
  const hoodLen = Math.abs(spec.cowlZ - spec.hoodFrontZ) * 0.84;
  const hoodCenterZ = (spec.hoodFrontZ + spec.cowlZ) * 0.5;
  const hoodSlope = Math.atan2(spec.cowlY - spec.noseY, spec.cowlZ - spec.hoodFrontZ);
  const hoodCenterY = (spec.noseY + spec.cowlY) * 0.5 + 0.025;
  const hoodBulge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(spec.halfW * 0.88, 0.032, hoodLen)),
    mats.solidPaintMaterial
  );
  hoodBulge.position.set(0, hoodCenterY, hoodCenterZ);
  hoodBulge.rotation.x = -hoodSlope;
  bodyGroup.add(hoodBulge);

  if (modelType === 'cobalt') {
    const creaseGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.022, hoodLen * 0.94));
    for (const sx of [-1, 1]) {
      const crease = new THREE.Mesh(creaseGeo, mats.solidPaintMaterial);
      crease.position.set(sx * 0.43, hoodCenterY + 0.014, hoodCenterZ + 0.02);
      crease.rotation.x = -hoodSlope;
      crease.rotation.y = sx * -0.15;
      bodyGroup.add(crease);
    }
  }

  // 2. Realistic Tumblehome Greenhouse (Roof, Pillars, Tinted Side Windows, B-Pillars, Windshield + Rear Glass)
  const beltAvgY = (spec.cowlY + spec.beltRearY) * 0.5 - 0.03;
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(spec.cowlZ + 0.02, spec.cowlY - 0.03);
  cabinShape.lineTo(spec.aTopZ, spec.roofY);
  cabinShape.lineTo((spec.aTopZ + spec.cTopZ) * 0.5, spec.roofY + 0.025);
  cabinShape.lineTo(spec.cTopZ, spec.roofY);
  cabinShape.lineTo(spec.isHatch ? spec.trunkZ - 0.04 : spec.beltRearZ + 0.04, spec.beltRearY - 0.02);
  cabinShape.closePath();

  const cabinGeo = trackGeo(
    new THREE.ExtrudeGeometry(cabinShape, {
      depth: spec.cabinHalfW * 2,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.025,
      bevelSegments: 2,
    })
  );
  cabinGeo.translate(0, 0, -spec.cabinHalfW);
  cabinGeo.rotateY(-Math.PI / 2);
  applyCabinTumblehome(cabinGeo, beltAvgY, spec.roofY, spec.tumblehome);
  const cabinMesh = new THREE.Mesh(cabinGeo, mats.solidPaintMaterial);
  cabinMesh.castShadow = true;
  cabinMesh.receiveShadow = true;
  bodyGroup.add(cabinMesh);

  // Cobalt signature front-roof black whip antenna
  if (modelType === 'cobalt') {
    const antBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.03, 0.025, 10)),
      mats.matteTrimMat
    );
    antBase.position.set(0, spec.roofY + 0.02, spec.aTopZ + 0.08);
    const antMast = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.006, 0.012, 0.24, 8)),
      mats.matteTrimMat
    );
    antMast.position.set(0, spec.roofY + 0.12, spec.aTopZ + 0.14);
    antMast.rotation.x = 0.55;
    bodyGroup.add(antBase, antMast);
  }

  // Side Glasshouse Windows (flush with black window seal trim)
  const winShape = new THREE.Shape();
  winShape.moveTo(spec.cowlZ + 0.16, spec.cowlY + 0.03);
  winShape.lineTo(spec.aTopZ + 0.05, spec.roofY - 0.045);
  winShape.lineTo(spec.cTopZ - 0.06, spec.roofY - 0.045);
  winShape.lineTo(
    (spec.isHatch ? spec.trunkZ - 0.14 : spec.beltRearZ - 0.12),
    spec.beltRearY + 0.03
  );
  winShape.closePath();

  const sideWinGeo = trackGeo(
    new THREE.ExtrudeGeometry(winShape, {
      depth: spec.cabinHalfW * 2 + 0.078,
      bevelEnabled: false,
    })
  );
  sideWinGeo.translate(0, 0, -(spec.cabinHalfW + 0.039));
  sideWinGeo.rotateY(-Math.PI / 2);
  applyCabinTumblehome(sideWinGeo, beltAvgY, spec.roofY, spec.tumblehome);
  bodyGroup.add(new THREE.Mesh(sideWinGeo, mats.canopyGlassMat));

  // Black B-Pillar & Rear Quarter Window Dividers
  const pillarH = spec.roofY - beltAvgY - 0.04;
  const bPillarGeo = trackGeo(new THREE.BoxGeometry(0.045, pillarH, 0.11));
  const qBarGeo = trackGeo(new THREE.BoxGeometry(0.036, pillarH * 0.88, 0.045));
  for (const sx of [-1, 1]) {
    const bPillar = new THREE.Mesh(bPillarGeo, mats.matteTrimMat);
    bPillar.position.set(
      sx * (spec.cabinHalfW * (1 - spec.tumblehome * 0.48) + 0.026),
      beltAvgY + pillarH * 0.5 + 0.02,
      spec.bPillarZ
    );
    bPillar.rotation.z = sx * spec.tumblehome * 0.56;
    bodyGroup.add(bPillar);

    // Cobalt rear door / C-pillar quarter glass vertical bar
    if (modelType === 'cobalt') {
      const qBar = new THREE.Mesh(qBarGeo, mats.matteTrimMat);
      qBar.position.set(
        sx * (spec.cabinHalfW * (1 - spec.tumblehome * 0.5) + 0.022),
        beltAvgY + pillarH * 0.48 + 0.02,
        0.84
      );
      qBar.rotation.z = sx * spec.tumblehome * 0.56;
      qBar.rotation.x = 0.18;
      bodyGroup.add(qBar);
    }
  }

  // Front Sloped Windshield + Wipers + Cracked Glass Overlay
  const wsLen = Math.hypot(spec.aTopZ - spec.cowlZ, spec.roofY - spec.cowlY);
  const wsAngle = Math.atan2(spec.aTopZ - spec.cowlZ, spec.roofY - spec.cowlY);
  const canopyGeo = trackGeo(
    new THREE.PlaneGeometry(spec.cabinHalfW * 1.66, wsLen * 0.88, 8, 6)
  );
  canopyGeo.rotateX(-wsAngle);
  canopyGeo.translate(
    0,
    (spec.cowlY + spec.roofY) * 0.5,
    (spec.cowlZ + spec.aTopZ) * 0.5 - 0.038
  );
  const baseCanopyPositions = new Float32Array(
    (canopyGeo.attributes.position.array as Float32Array).length
  );
  baseCanopyPositions.set(canopyGeo.attributes.position.array as Float32Array);
  bodyGroup.add(new THREE.Mesh(canopyGeo, mats.canopyGlassMat));

  const crackedOverlay = new THREE.Mesh(canopyGeo, mats.crackedGlassMat);
  crackedOverlay.position.z = -0.012;
  crackedOverlay.renderOrder = 3;
  crackedOverlay.visible = false;
  bodyGroup.add(crackedOverlay);

  // Windshield Wiper Blades + Black Cowl Panel
  const cowlPanel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(spec.cabinHalfW * 1.72, 0.04, 0.12)),
    mats.matteTrimMat
  );
  cowlPanel.position.set(0, spec.cowlY + 0.01, spec.cowlZ + 0.01);
  bodyGroup.add(cowlPanel);

  const wiperGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.015, 0.02));
  for (const wx of [-0.26, 0.22]) {
    const wiper = new THREE.Mesh(wiperGeo, mats.matteTrimMat);
    wiper.position.set(wx, spec.cowlY + 0.032, spec.cowlZ + 0.03);
    wiper.rotation.z = -0.07;
    bodyGroup.add(wiper);
  }

  // Rear Window
  const rwEndZ = spec.isHatch ? spec.trunkZ - 0.04 : spec.beltRearZ + 0.04;
  const rwLen = Math.hypot(rwEndZ - spec.cTopZ, spec.roofY - spec.beltRearY);
  const rwAngle = Math.atan2(rwEndZ - spec.cTopZ, spec.roofY - spec.beltRearY);
  const rearWinGeo = trackGeo(
    new THREE.PlaneGeometry(spec.cabinHalfW * 1.60, rwLen * 0.84)
  );
  rearWinGeo.rotateX(rwAngle);
  const rearWin = new THREE.Mesh(rearWinGeo, mats.canopyGlassMat);
  rearWin.position.set(
    0,
    (spec.beltRearY + spec.roofY) * 0.5,
    (spec.cTopZ + rwEndZ) * 0.5 + 0.038
  );
  bodyGroup.add(rearWin);

  // 3. Body-Side Details: Triangular Mirror Mounts, Rounded Mirrors, Door Handles, Side Repeaters
  const mirrorY = spec.cowlY + 0.048;
  const mirrorZ = spec.cowlZ + 0.14;
  const mirrorGussetGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.095, 0.11));
  const mirrorArmGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.03, 0.05));
  const mirrorShellGeo = trackGeo(new THREE.SphereGeometry(0.076, 12, 10));
  mirrorShellGeo.scale(1.16, 0.7, 0.92);
  const handleGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.034, 0.15));
  const handleMat =
    modelType === 'gentra' || modelType === 'cobalt'
      ? mats.brushedChromeMat
      : mats.solidPaintMaterial;

  for (const sx of [-1, 1]) {
    const gusset = new THREE.Mesh(mirrorGussetGeo, mats.matteTrimMat);
    gusset.position.set(sx * (spec.cabinHalfW + 0.015), mirrorY, mirrorZ);
    const arm = new THREE.Mesh(mirrorArmGeo, mats.matteTrimMat);
    arm.position.set(sx * (spec.cabinHalfW + 0.085), mirrorY + 0.005, mirrorZ + 0.015);
    const shell = new THREE.Mesh(mirrorShellGeo, mats.solidPaintMaterial);
    shell.position.set(sx * (spec.cabinHalfW + 0.165), mirrorY + 0.02, mirrorZ + 0.025);
    bodyGroup.add(gusset, arm, shell);

    // Front Door Handle
    const fh = new THREE.Mesh(handleGeo, handleMat);
    fh.position.set(
      sx * (spec.halfW - 0.015),
      beltAvgY - 0.10,
      spec.isHatch ? -0.02 : -0.08
    );
    bodyGroup.add(fh);

    // Rear Door Handle (Spark has signature high C-pillar handle!)
    if (spec.isHatch) {
      const rh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.035, 0.12, 0.055)),
        mats.matteTrimMat
      );
      rh.position.set(
        sx * (spec.cabinHalfW * 0.88 + 0.035),
        beltAvgY + 0.19,
        1.06
      );
      bodyGroup.add(rh);
    } else {
      const rh = new THREE.Mesh(handleGeo, handleMat);
      rh.position.set(sx * (spec.halfW - 0.015), beltAvgY - 0.09, 0.74);
      bodyGroup.add(rh);
    }

    // Gentra & Lacetti crisp black side rub-strip molding
    if (modelType === 'gentra' || modelType === 'lacetti') {
      const rubStrip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.025, 0.038, 1.82)),
        mats.matteTrimMat
      );
      rubStrip.position.set(sx * (spec.halfW - 0.01), 0.45, 0.02);
      bodyGroup.add(rubStrip);
    }

    // Cobalt front fender side-repeater blinker + lower door rocker crease
    if (modelType === 'cobalt') {
      const sideRepeater = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.02, 0.024, 0.055)),
        mats.reverseLightMat
      );
      sideRepeater.position.set(sx * (spec.halfW - 0.02), 0.69, -0.92);
      const lowerCrease = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.026, 0.032, 1.56)),
        mats.solidPaintMaterial
      );
      lowerCrease.position.set(sx * (spec.halfW - 0.012), 0.34, -0.02);
      bodyGroup.add(sideRepeater, lowerCrease);
    }
  }

  // 4. Front Lip & Side Skirts (Deformable/Detachable Trim Refs)
  const frontLipBaseY = spec.chinY;
  const frontLip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(spec.halfW * 1.62, 0.052, 0.30)),
    mats.matteTrimMat
  );
  frontLip.position.set(0, frontLipBaseY, spec.frontZ + 0.16);
  frontLip.castShadow = true;
  bodyGroup.add(frontLip);

  const sideSkirts: THREE.Mesh[] = [];
  const skirtLen = spec.rearWheelZ - spec.frontWheelZ - spec.archRadius * 2.02;
  const skirtGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.06, Math.max(0.8, skirtLen)));
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(skirtGeo, mats.matteTrimMat);
    skirt.position.set(
      sx * (spec.halfW - 0.06),
      spec.sillY + 0.01,
      (spec.frontWheelZ + spec.rearWheelZ) * 0.5
    );
    bodyGroup.add(skirt);
    sideSkirts.push(skirt);
  }

  // 5. AUTHENTIC MODEL-SPECIFIC GM CHEVROLET FRONT FASCIA (Grille + 3D Gold Bowtie + Headlights + Fog Lights)
  const frontFaceZ = spec.frontZ - 0.012;

  if (modelType === 'cobalt') {
    // Cobalt Dual-Port Trapezoidal Grille (Thin satin/dark surround + body-colored crossbar + 3D gold bowtie)
    const upRimGeo = trackGeo(
      new THREE.ExtrudeGeometry(makeTrapezoidShape(0.92, 0.84, 0.155), {
        depth: 0.04,
        bevelEnabled: false,
      })
    );
    const upRim = new THREE.Mesh(upRimGeo, mats.matteTrimMat);
    upRim.position.set(0, 0.625, frontFaceZ - 0.012);

    const upCoreGeo = trackGeo(
      new THREE.ExtrudeGeometry(makeTrapezoidShape(0.86, 0.79, 0.125), {
        depth: 0.05,
        bevelEnabled: false,
      })
    );
    const upCore = new THREE.Mesh(upCoreGeo, mats.matteTrimMat);
    upCore.position.set(0, 0.625, frontFaceZ - 0.022);
    bodyGroup.add(upRim, upCore);

    // Subtle satin grille louver bars inside upper port
    for (const ly of [0.60, 0.65]) {
      const slat = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.80, 0.012, 0.02)),
        mats.brushedChromeMat
      );
      slat.position.set(0, ly, frontFaceZ - 0.026);
      bodyGroup.add(slat);
    }

    // Lower Inverted Trapezoidal Grille
    const loRimGeo = trackGeo(
      new THREE.ExtrudeGeometry(makeTrapezoidShape(0.92, 0.78, 0.215), {
        depth: 0.045,
        bevelEnabled: false,
      })
    );
    const loRim = new THREE.Mesh(loRimGeo, mats.brushedChromeMat);
    loRim.position.set(0, 0.405, frontFaceZ - 0.016);

    const loCoreGeo = trackGeo(
      new THREE.ExtrudeGeometry(makeTrapezoidShape(0.87, 0.73, 0.185), {
        depth: 0.055,
        bevelEnabled: false,
      })
    );
    const loCore = new THREE.Mesh(loCoreGeo, mats.matteTrimMat);
    loCore.position.set(0, 0.405, frontFaceZ - 0.028);
    bodyGroup.add(loRim, loCore);

    // Horizontal louver ribs inside lower grille
    for (const ly of [0.355, 0.405, 0.455]) {
      const slat = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.74, 0.014, 0.02)),
        mats.matteTrimMat
      );
      slat.position.set(0, ly, frontFaceZ - 0.032);
      bodyGroup.add(slat);
    }

    // Iconic Body-Colored Center Crossbar + Bowtie Pad
    const crossbar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.96, 0.068, 0.072)),
      mats.solidPaintMaterial
    );
    crossbar.position.set(0, 0.525, frontFaceZ - 0.016);
    bodyGroup.add(crossbar);

    // 3D Chevrolet Gold + Chrome Bowtie
    const bowtieBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.175, 0.056, 0.022)),
      mats.brushedChromeMat
    );
    bowtieBack.position.set(0, 0.526, frontFaceZ - 0.050);
    const bowtieBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.155, 0.036, 0.026)),
      mats.goldBowtieMat
    );
    bowtieBar.position.set(0, 0.526, frontFaceZ - 0.055);
    const bowtieCenter = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.058, 0.066, 0.026)),
      mats.goldBowtieMat
    );
    bowtieCenter.position.set(0, 0.526, frontFaceZ - 0.055);
    bodyGroup.add(bowtieBack, bowtieBar, bowtieCenter);

    // Lower Bumper Chin Air Intake + Wide Front License Plate
    const chinIntake = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.84, 0.082, 0.045)),
      mats.matteTrimMat
    );
    chinIntake.position.set(0, 0.245, frontFaceZ + 0.012);
    bodyGroup.add(chinIntake);

    const fPlateFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.49, 0.118, 0.018)),
      mats.matteTrimMat
    );
    fPlateFrame.position.set(0, 0.275, frontFaceZ - 0.028);
    const fPlate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.46, 0.10, 0.022)),
      mats.plateMat
    );
    fPlate.position.set(0, 0.275, frontFaceZ - 0.034);
    bodyGroup.add(fPlateFrame, fPlate);

    // Tall Swept-Back Cobalt Crystal Reflector Headlights + Corner Fog-Light Recesses
    const fogPocketGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.11, 0.07));
    const fogBezelGeo = trackGeo(new THREE.TorusGeometry(0.05, 0.009, 8, 18));
    const fogBulbGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.046, 0.036, 14));
    fogBulbGeo.rotateX(Math.PI / 2);

    for (const sx of [-1, 1] as const) {
      const hlGroup = new THREE.Group();
      hlGroup.position.set(sx * 0.43, 0.54, -2.15);
      hlGroup.rotation.y = sx * -0.56;
      hlGroup.rotation.x = 0.22;

      const hlShape = makeCobaltHeadlightShape(sx);
      const darkBezelGeo = trackGeo(
        new THREE.ExtrudeGeometry(hlShape, {
          depth: 0.12,
          bevelEnabled: true,
          bevelThickness: 0.01,
          bevelSize: 0.01,
          bevelSegments: 2,
        })
      );
      const darkBezel = new THREE.Mesh(darkBezelGeo, mats.matteTrimMat);
      darkBezel.position.z = -0.02;
      hlGroup.add(darkBezel);

      const reflectorGeo = trackGeo(
        new THREE.ExtrudeGeometry(hlShape, {
          depth: 0.09,
          bevelEnabled: false,
        })
      );
      const reflector = new THREE.Mesh(reflectorGeo, mats.brushedChromeMat);
      reflector.scale.set(0.89, 0.87, 1);
      reflector.position.set(sx * 0.02, 0.014, -0.035);
      hlGroup.add(reflector);

      // Large Main Crystal H4 Reflector + Inner Bulb
      const mainOptic = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.062, 0.068, 0.045, 18)),
        mats.headlightMaterial
      );
      mainOptic.rotation.x = Math.PI / 2;
      mainOptic.position.set(sx * 0.19, 0.115, -0.052);
      const innerOptic = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.04, 14)),
        mats.headlightMaterial
      );
      innerOptic.rotation.x = Math.PI / 2;
      innerOptic.position.set(sx * 0.08, 0.082, -0.048);
      hlGroup.add(mainOptic, innerOptic);

      // Upper-Outer Amber Turn Indicator
      const sig = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.085, 0.065, 0.045)),
        mats.amberSignalMat
      );
      sig.position.set(sx * 0.34, 0.17, -0.045);
      sig.rotation.z = sx * -0.25;
      hlGroup.add(sig);

      // Glossy Crystal Outer Lens Cover
      const lens = new THREE.Mesh(reflectorGeo, mats.canopyGlassMat);
      lens.scale.set(0.95, 0.94, 0.3);
      lens.position.set(sx * 0.01, 0.008, -0.068);
      hlGroup.add(lens);

      bodyGroup.add(hlGroup);

      // Deep Lower Bumper Corner Fog-Light Pocket + Projector Bulb
      const fogPod = new THREE.Group();
      fogPod.position.set(sx * 0.64, 0.285, -2.10);
      fogPod.rotation.y = sx * -0.32;
      const pocket = new THREE.Mesh(fogPocketGeo, mats.matteTrimMat);
      const fBezel = new THREE.Mesh(fogBezelGeo, mats.brushedChromeMat);
      fBezel.position.set(sx * 0.025, 0, -0.034);
      const fBulb = new THREE.Mesh(fogBulbGeo, mats.headlightMaterial);
      fBulb.position.set(sx * 0.025, 0, -0.028);
      fogPod.add(pocket, fBezel, fBulb);
      bodyGroup.add(fogPod);
    }
  } else {
    const grilleY =
      modelType === 'spark' ? 0.44 : modelType === 'gentra' ? 0.47 : 0.45;
    const upperW = modelType === 'spark' ? 0.70 : 0.82;
    const upperH = modelType === 'spark' ? 0.09 : 0.12;
    const lowerW = modelType === 'spark' ? 0.92 : 0.90;
    const lowerH = modelType === 'spark' ? 0.21 : 0.14;

    // Upper grille chrome ring + recessed honeycomb
    const upFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(upperW + 0.055, upperH + 0.04, 0.05)),
      mats.brushedChromeMat
    );
    upFrame.position.set(0, grilleY + 0.075, frontFaceZ);
    const upCore = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(upperW, upperH, 0.06)),
      mats.matteTrimMat
    );
    upCore.position.set(0, grilleY + 0.075, frontFaceZ - 0.008);
    bodyGroup.add(upFrame, upCore);

    // Lower grille chrome/trim frame + mesh
    const loFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(lowerW + 0.05, lowerH + 0.035, 0.05)),
      modelType === 'gentra' ? mats.brushedChromeMat : mats.matteTrimMat
    );
    loFrame.position.set(0, grilleY - 0.14, frontFaceZ - 0.005);
    const loCore = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(lowerW, lowerH, 0.06)),
      mats.matteTrimMat
    );
    loCore.position.set(0, grilleY - 0.14, frontFaceZ - 0.012);
    bodyGroup.add(loFrame, loCore);

    // Horizontal Chevrolet crossbar + crisp 3D Gold Bowtie
    const crossbar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(upperW + 0.14, 0.058, 0.075)),
      modelType === 'gentra' ? mats.brushedChromeMat : mats.solidPaintMaterial
    );
    crossbar.position.set(0, grilleY - 0.025, frontFaceZ - 0.014);
    bodyGroup.add(crossbar);

    const bowtieBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.052, 0.02)),
      mats.brushedChromeMat
    );
    bowtieBack.position.set(0, grilleY - 0.024, frontFaceZ - 0.048);
    const bowtieBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.034, 0.026)),
      mats.goldBowtieMat
    );
    bowtieBar.position.set(0, grilleY - 0.024, frontFaceZ - 0.052);
    const bowtieCenter = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.062, 0.026)),
      mats.goldBowtieMat
    );
    bowtieCenter.position.set(0, grilleY - 0.024, frontFaceZ - 0.052);
    bodyGroup.add(bowtieBack, bowtieBar, bowtieCenter);

    // Front License Plate
    const fPlate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.46, 0.105, 0.02)),
      mats.plateMat
    );
    fPlate.position.set(0, grilleY - 0.145, frontFaceZ - 0.048);
    bodyGroup.add(fPlate);

    // Model-Specific Headlight Assemblies + Fog Lamps
    if (modelType === 'gentra') {
      const housingGeo = trackGeo(new THREE.BoxGeometry(0.41, 0.125, 0.24));
      const fogPodGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.09, 0.055));
      const fogBulbGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12));
      fogBulbGeo.rotateX(Math.PI / 2);
      for (const sx of [-1, 1]) {
        const hl = new THREE.Mesh(housingGeo, mats.headlightMaterial);
        hl.position.set(sx * 0.61, 0.58, -2.09);
        hl.rotation.y = sx * -0.36;
        hl.rotation.z = sx * 0.22;
        const sig = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.11, 0.08, 0.14)),
          mats.amberSignalMat
        );
        sig.position.set(sx * 0.75, 0.62, -2.00);
        sig.rotation.y = sx * -0.45;
        const fogBezel = new THREE.Mesh(fogPodGeo, mats.matteTrimMat);
        fogBezel.position.set(sx * 0.64, 0.33, -2.15);
        fogBezel.rotation.y = sx * -0.24;
        const fogBulb = new THREE.Mesh(fogBulbGeo, mats.headlightMaterial);
        fogBulb.position.set(sx * 0.64, 0.33, -2.17);
        bodyGroup.add(hl, sig, fogBezel, fogBulb);
      }
    } else if (modelType === 'spark') {
      const hlGeo = trackGeo(new THREE.BoxGeometry(0.31, 0.135, 0.44));
      const fogGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.062, 0.05, 14));
      fogGeo.rotateX(Math.PI / 2);
      for (const sx of [-1, 1]) {
        const hl = new THREE.Mesh(hlGeo, mats.headlightMaterial);
        hl.position.set(sx * 0.56, 0.60, -1.52);
        hl.rotation.y = sx * -0.30;
        hl.rotation.x = 0.44;
        const sig = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.085, 0.09, 0.16)),
          mats.amberSignalMat
        );
        sig.position.set(sx * 0.68, 0.68, -1.36);
        const fog = new THREE.Mesh(fogGeo, mats.headlightMaterial);
        fog.position.set(sx * 0.58, 0.32, -1.75);
        bodyGroup.add(hl, sig, fog);
      }
    } else {
      // Lacetti: Sleek Pininfarina almond projector headlights + twin fog lights
      const hlGeo = trackGeo(new THREE.BoxGeometry(0.39, 0.115, 0.24));
      const fogGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.048, 0.04, 12));
      fogGeo.rotateX(Math.PI / 2);
      for (const sx of [-1, 1]) {
        const hl = new THREE.Mesh(hlGeo, mats.headlightMaterial);
        hl.position.set(sx * 0.61, 0.55, -2.09);
        hl.rotation.y = sx * -0.35;
        hl.rotation.z = sx * 0.08;
        const sig = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.10, 0.08, 0.14)),
          mats.amberSignalMat
        );
        sig.position.set(sx * 0.74, 0.57, -2.01);
        sig.rotation.y = sx * -0.44;
        const fog = new THREE.Mesh(fogGeo, mats.headlightMaterial);
        fog.position.set(sx * 0.64, 0.32, -2.15);
        bodyGroup.add(hl, sig, fog);
      }
    }
  }

  // 6. AUTHENTIC REAR FASCIA (Trunk Bowtie, Chrome Garnish, Plate, Signature Taillights)
  const rearFaceZ = spec.rearZ + 0.008;
  const plateY =
    modelType === 'cobalt' ? 0.56 : spec.isHatch ? 0.50 : 0.55;
  const rPlate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.105, 0.02)),
    mats.plateMat
  );
  rPlate.position.set(0, plateY, rearFaceZ + 0.01);
  bodyGroup.add(rPlate);

  // Rear Gold Bowtie
  const rBowtie = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 0.034, 0.02)),
    mats.goldBowtieMat
  );
  rBowtie.position.set(0, plateY + (spec.isHatch ? 0.22 : 0.165), rearFaceZ + 0.008);
  bodyGroup.add(rBowtie);

  if (!spec.isHatch) {
    const garnish = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.76, 0.028, 0.025)),
      mats.brushedChromeMat
    );
    garnish.position.set(0, plateY + 0.105, rearFaceZ);
    bodyGroup.add(garnish);
  }

  if (modelType === 'spark') {
    // Spark: Signature tall vertical twin-round-circle ruby taillights
    const tlHousingGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.34, 0.09));
    const jewelGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 14));
    jewelGeo.rotateX(Math.PI / 2);
    for (const sx of [-1, 1]) {
      const h = new THREE.Mesh(tlHousingGeo, mats.matteTrimMat);
      h.position.set(sx * 0.60, 0.75, spec.rearZ - 0.04);
      h.rotation.y = sx * 0.24;
      const topJ = new THREE.Mesh(jewelGeo, mats.brakeLightMaterial);
      topJ.position.set(sx * 0.60, 0.83, spec.rearZ - 0.01);
      const botJ = new THREE.Mesh(jewelGeo, mats.brakeLightMaterial);
      botJ.position.set(sx * 0.60, 0.69, spec.rearZ - 0.005);
      bodyGroup.add(h, topJ, botJ);
    }
  } else if (modelType === 'cobalt') {
    // Cobalt: Sleek compact two-tier red/white square taillights aligned with tapered trunk
    const tlGeo = trackGeo(new THREE.BoxGeometry(0.30, 0.20, 0.11));
    const revGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.075, 0.04));
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(tlGeo, mats.brakeLightMaterial);
      tl.position.set(sx * 0.59, 0.76, spec.rearZ - 0.065);
      tl.rotation.y = sx * 0.26;
      const rev = new THREE.Mesh(revGeo, mats.reverseLightMat);
      rev.position.set(sx * 0.53, 0.73, spec.rearZ - 0.015);
      bodyGroup.add(tl, rev);
    }
  } else {
    // Lacetti & Gentra: Horizontal wrap-around sedan taillights
    const tlGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.135, 0.13));
    const revGeo = trackGeo(new THREE.BoxGeometry(0.17, 0.048, 0.04));
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(tlGeo, mats.brakeLightMaterial);
      tl.position.set(sx * 0.58, 0.71, spec.rearZ - 0.065);
      tl.rotation.y = sx * 0.28;
      const rev = new THREE.Mesh(revGeo, mats.reverseLightMat);
      rev.position.set(sx * 0.50, 0.69, spec.rearZ - 0.01);
      bodyGroup.add(tl, rev);
    }
  }

  return {
    bodyGeo,
    baseBodyPositions,
    canopyGeo,
    baseCanopyPositions,
    crackedOverlay,
    frontLip,
    frontLipBaseY,
    sideSkirts,
    wheelRadius: spec.wheelRadius,
    wheelTrack: spec.wheelTrack,
    frontWheelZ: spec.frontWheelZ,
    rearWheelZ: spec.rearWheelZ,
    spoilerPos: new THREE.Vector3(
      0,
      spec.isHatch ? spec.roofY - 0.04 : spec.trunkY + 0.03,
      spec.isHatch ? spec.trunkZ - 0.34 : spec.trunkZ - 0.08
    ),
    thrusterZ: spec.rearZ - 0.14,
    thrusterY: spec.rearBotY + 0.05,
    thrusterX: 0.44,
  };
}
