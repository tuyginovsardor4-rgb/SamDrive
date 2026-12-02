import * as THREE from 'three';
import {
  buildChevroletVehicle,
  isChevroletModel,
} from './chevroletModels';
import { CarModelType, PaintFinish, PlayerRole } from './types';

export interface WheelPod {
  armPivot: THREE.Group;
  steerPivot: THREE.Group;
  tiltPivot: THREE.Group;
  spinGroup: THREE.Group;
  hoverRingMat: THREE.MeshStandardMaterial;
  downwashCone: THREE.Mesh;
  caliperGroup: THREE.Group;
  isFront: boolean;
  side: -1 | 1;
  baseX: number;
  baseArmX: number;
  baseZ: number;
  damageCamber: number;
  damageToe: number;
  damageDrop: number;
  wobbleAmp: number;
}

export interface ImpactDeformResult {
  detachedLeftWing: boolean;
  detachedRightWing: boolean;
  detachedBumper: boolean;
  detachedSpoiler: boolean;
}

export interface FlyingCarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  modelType: CarModelType;
  paintMaterial: THREE.MeshPhysicalMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  brakeLightMaterial: THREE.MeshStandardMaterial;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  spoilerWing: THREE.Group;
  wheelPods: WheelPod[];
  flameCones: THREE.Mesh[];
  flameMaterial: THREE.MeshBasicMaterial;
  underGlowLight: THREE.PointLight;
  applyImpactDeformation: (
    localImpactDir: THREE.Vector3,
    severity: number,
    integrityAfter: number
  ) => ImpactDeformResult;
  partialRepair: (fraction: number) => void;
  repairDamage: () => void;
  updateVisuals: (params: {
    dt: number;
    elapsed: number;
    flightBlend: number;
    speedMps: number;
    steerAngle: number;
    braking: boolean;
    boosting: boolean;
    engineRunning: boolean;
    pitchVisual: number;
    rollVisual: number;
    integrityPct: number;
  }) => void;
  setPaint: (finish: PaintFinish) => void;
  setRoleVisuals: (role: PlayerRole, sirenActive: boolean, elapsed: number) => void;
  dispose: () => void;
}

interface BodyStation {
  z: number;
  halfWidth: number;
  topY: number;
  bottomY: number;
  shoulderBias: number;
  tumblehome: number;
}

function buildLoftedBody(
  stations: BodyStation[],
  isCyberWedge = false
): THREE.BufferGeometry {
  const radialSegs = 36;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    const vCoord = s / (stations.length - 1);
    const midY = (st.topY + st.bottomY) * 0.5;
    const halfH = (st.topY - st.bottomY) * 0.5;

    for (let j = 0; j <= radialSegs; j++) {
      const uCoord = j / radialSegs;
      const theta = uCoord * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const upperFactor = Math.max(0, cosT);
      const lowerFactor = Math.max(0, -cosT);
      const shoulder = st.shoulderBias * Math.exp(-Math.pow((cosT - 0.35) * 3.2, 2));
      const widthScale = 1 - st.tumblehome * Math.pow(upperFactor, 1.8) + shoulder;

      const xExp = isCyberWedge ? 0.52 : 0.72;
      const x =
        Math.sign(sinT) * Math.pow(Math.abs(sinT), xExp) * st.halfWidth * widthScale;

      const hoodValley =
        !isCyberWedge && st.z < -0.7 && st.z > -2.25 && cosT > 0.65
          ? -0.025 * Math.exp(-Math.pow(sinT * 3.5, 2))
          : 0;

      const yShape =
        cosT >= 0
          ? Math.pow(upperFactor, isCyberWedge ? 1.15 : 0.75) * halfH
          : -Math.pow(lowerFactor, 0.52) * halfH;

      const y = midY + yShape + hoodValley;

      positions.push(x, y, st.z);
      uvs.push(uCoord, vCoord);
    }
  }

  const stride = radialSegs + 1;
  for (let s = 0; s < stations.length - 1; s++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = s * stride + j;
      const b = s * stride + j + 1;
      const c = (s + 1) * stride + j;
      const d = (s + 1) * stride + j + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function getSupercarStations(model: CarModelType): BodyStation[] {
  if (model === 'cybertruck') {
    return [
      { z: -2.56, halfWidth: 0.52, topY: 0.68, bottomY: 0.34, shoulderBias: 0.0, tumblehome: 0.04 },
      { z: -2.44, halfWidth: 0.88, topY: 0.74, bottomY: 0.32, shoulderBias: 0.02, tumblehome: 0.05 },
      { z: -2.20, halfWidth: 1.02, topY: 0.82, bottomY: 0.30, shoulderBias: 0.04, tumblehome: 0.06 },
      { z: -1.92, halfWidth: 1.06, topY: 0.90, bottomY: 0.29, shoulderBias: 0.04, tumblehome: 0.07 },
      { z: -1.62, halfWidth: 1.08, topY: 0.98, bottomY: 0.29, shoulderBias: 0.04, tumblehome: 0.08 },
      { z: -1.32, halfWidth: 1.08, topY: 1.08, bottomY: 0.29, shoulderBias: 0.04, tumblehome: 0.10 },
      { z: -1.02, halfWidth: 1.06, topY: 1.24, bottomY: 0.29, shoulderBias: 0.03, tumblehome: 0.14 },
      { z: -0.72, halfWidth: 1.05, topY: 1.42, bottomY: 0.29, shoulderBias: 0.02, tumblehome: 0.18 },
      { z: -0.42, halfWidth: 1.05, topY: 1.56, bottomY: 0.29, shoulderBias: 0.02, tumblehome: 0.20 },
      { z: -0.15, halfWidth: 1.05, topY: 1.62, bottomY: 0.29, shoulderBias: 0.02, tumblehome: 0.20 },
      { z: 0.15, halfWidth: 1.05, topY: 1.52, bottomY: 0.29, shoulderBias: 0.02, tumblehome: 0.18 },
      { z: 0.45, halfWidth: 1.06, topY: 1.40, bottomY: 0.29, shoulderBias: 0.02, tumblehome: 0.16 },
      { z: 0.78, halfWidth: 1.07, topY: 1.28, bottomY: 0.29, shoulderBias: 0.02, tumblehome: 0.14 },
      { z: 1.12, halfWidth: 1.08, topY: 1.17, bottomY: 0.30, shoulderBias: 0.02, tumblehome: 0.12 },
      { z: 1.48, halfWidth: 1.08, topY: 1.08, bottomY: 0.31, shoulderBias: 0.02, tumblehome: 0.10 },
      { z: 1.84, halfWidth: 1.06, topY: 1.02, bottomY: 0.32, shoulderBias: 0.02, tumblehome: 0.08 },
      { z: 2.16, halfWidth: 1.03, topY: 0.98, bottomY: 0.34, shoulderBias: 0.02, tumblehome: 0.06 },
      { z: 2.42, halfWidth: 0.98, topY: 0.96, bottomY: 0.38, shoulderBias: 0.01, tumblehome: 0.05 },
      { z: 2.54, halfWidth: 0.56, topY: 0.88, bottomY: 0.46, shoulderBias: 0.0, tumblehome: 0.04 },
    ];
  }

  if (model === 'interceptor') {
    return [
      { z: -2.62, halfWidth: 0.18, topY: 0.32, bottomY: 0.25, shoulderBias: 0.0, tumblehome: 0.12 },
      { z: -2.44, halfWidth: 0.46, topY: 0.40, bottomY: 0.23, shoulderBias: 0.05, tumblehome: 0.16 },
      { z: -2.20, halfWidth: 0.76, topY: 0.50, bottomY: 0.22, shoulderBias: 0.12, tumblehome: 0.20 },
      { z: -1.94, halfWidth: 0.98, topY: 0.60, bottomY: 0.21, shoulderBias: 0.22, tumblehome: 0.24 },
      { z: -1.64, halfWidth: 1.08, topY: 0.68, bottomY: 0.20, shoulderBias: 0.24, tumblehome: 0.24 },
      { z: -1.32, halfWidth: 1.02, topY: 0.72, bottomY: 0.20, shoulderBias: 0.18, tumblehome: 0.22 },
      { z: -1.00, halfWidth: 0.90, topY: 0.75, bottomY: 0.20, shoulderBias: 0.10, tumblehome: 0.20 },
      { z: -0.66, halfWidth: 0.84, topY: 0.78, bottomY: 0.20, shoulderBias: 0.06, tumblehome: 0.18 },
      { z: -0.32, halfWidth: 0.82, topY: 0.80, bottomY: 0.20, shoulderBias: 0.06, tumblehome: 0.18 },
      { z: 0.00, halfWidth: 0.84, topY: 0.81, bottomY: 0.20, shoulderBias: 0.08, tumblehome: 0.18 },
      { z: 0.36, halfWidth: 0.90, topY: 0.82, bottomY: 0.20, shoulderBias: 0.12, tumblehome: 0.20 },
      { z: 0.74, halfWidth: 1.02, topY: 0.86, bottomY: 0.21, shoulderBias: 0.20, tumblehome: 0.22 },
      { z: 1.12, halfWidth: 1.12, topY: 0.91, bottomY: 0.22, shoulderBias: 0.24, tumblehome: 0.22 },
      { z: 1.50, halfWidth: 1.12, topY: 0.93, bottomY: 0.23, shoulderBias: 0.22, tumblehome: 0.20 },
      { z: 1.88, halfWidth: 1.04, topY: 0.89, bottomY: 0.26, shoulderBias: 0.14, tumblehome: 0.18 },
      { z: 2.20, halfWidth: 0.90, topY: 0.83, bottomY: 0.30, shoulderBias: 0.08, tumblehome: 0.14 },
      { z: 2.42, halfWidth: 0.70, topY: 0.76, bottomY: 0.36, shoulderBias: 0.04, tumblehome: 0.10 },
      { z: 2.52, halfWidth: 0.26, topY: 0.62, bottomY: 0.42, shoulderBias: 0.0, tumblehome: 0.05 },
    ];
  }

  return [
    { z: -2.48, halfWidth: 0.22, topY: 0.34, bottomY: 0.27, shoulderBias: 0.0, tumblehome: 0.15 },
    { z: -2.40, halfWidth: 0.54, topY: 0.42, bottomY: 0.25, shoulderBias: 0.04, tumblehome: 0.20 },
    { z: -2.26, halfWidth: 0.78, topY: 0.51, bottomY: 0.23, shoulderBias: 0.10, tumblehome: 0.23 },
    { z: -2.06, halfWidth: 0.93, topY: 0.61, bottomY: 0.22, shoulderBias: 0.14, tumblehome: 0.24 },
    { z: -1.82, halfWidth: 1.00, topY: 0.68, bottomY: 0.21, shoulderBias: 0.17, tumblehome: 0.22 },
    { z: -1.56, halfWidth: 1.03, topY: 0.73, bottomY: 0.21, shoulderBias: 0.18, tumblehome: 0.20 },
    { z: -1.30, halfWidth: 1.01, topY: 0.76, bottomY: 0.21, shoulderBias: 0.16, tumblehome: 0.19 },
    { z: -1.02, halfWidth: 0.98, topY: 0.78, bottomY: 0.21, shoulderBias: 0.12, tumblehome: 0.18 },
    { z: -0.74, halfWidth: 0.95, topY: 0.80, bottomY: 0.21, shoulderBias: 0.09, tumblehome: 0.18 },
    { z: -0.46, halfWidth: 0.94, topY: 0.81, bottomY: 0.21, shoulderBias: 0.08, tumblehome: 0.18 },
    { z: -0.18, halfWidth: 0.93, topY: 0.82, bottomY: 0.21, shoulderBias: 0.08, tumblehome: 0.18 },
    { z: 0.12, halfWidth: 0.93, topY: 0.82, bottomY: 0.21, shoulderBias: 0.09, tumblehome: 0.18 },
    { z: 0.42, halfWidth: 0.95, topY: 0.83, bottomY: 0.21, shoulderBias: 0.12, tumblehome: 0.19 },
    { z: 0.72, halfWidth: 0.99, topY: 0.86, bottomY: 0.21, shoulderBias: 0.16, tumblehome: 0.21 },
    { z: 1.02, halfWidth: 1.04, topY: 0.89, bottomY: 0.22, shoulderBias: 0.20, tumblehome: 0.22 },
    { z: 1.32, halfWidth: 1.06, topY: 0.91, bottomY: 0.22, shoulderBias: 0.21, tumblehome: 0.22 },
    { z: 1.60, halfWidth: 1.04, topY: 0.92, bottomY: 0.24, shoulderBias: 0.19, tumblehome: 0.21 },
    { z: 1.88, halfWidth: 1.00, topY: 0.90, bottomY: 0.26, shoulderBias: 0.15, tumblehome: 0.19 },
    { z: 2.12, halfWidth: 0.93, topY: 0.87, bottomY: 0.29, shoulderBias: 0.10, tumblehome: 0.16 },
    { z: 2.30, halfWidth: 0.84, topY: 0.83, bottomY: 0.33, shoulderBias: 0.06, tumblehome: 0.13 },
    { z: 2.42, halfWidth: 0.72, topY: 0.78, bottomY: 0.37, shoulderBias: 0.03, tumblehome: 0.10 },
    { z: 2.46, halfWidth: 0.24, topY: 0.64, bottomY: 0.44, shoulderBias: 0.0, tumblehome: 0.05 },
  ];
}

function buildGlassCanopy(model: CarModelType): THREE.BufferGeometry {
  const stations =
    model === 'cybertruck'
      ? [
          { z: -1.35, hw: 0.78, topY: 1.08, baseY: 0.94 },
          { z: -0.98, hw: 0.80, topY: 1.28, baseY: 1.02 },
          { z: -0.58, hw: 0.81, topY: 1.48, baseY: 1.12 },
          { z: -0.15, hw: 0.82, topY: 1.63, baseY: 1.18 },
          { z: 0.28, hw: 0.80, topY: 1.49, baseY: 1.12 },
          { z: 0.72, hw: 0.76, topY: 1.32, baseY: 1.06 },
          { z: 1.10, hw: 0.70, topY: 1.18, baseY: 1.02 },
        ]
      : [
          { z: -1.18, hw: 0.40, topY: 0.76, baseY: 0.71 },
          { z: -0.96, hw: 0.64, topY: 0.92, baseY: 0.73 },
          { z: -0.68, hw: 0.72, topY: 1.08, baseY: 0.75 },
          { z: -0.36, hw: 0.74, topY: 1.19, baseY: 0.76 },
          { z: -0.02, hw: 0.74, topY: 1.24, baseY: 0.77 },
          { z: 0.34, hw: 0.73, topY: 1.22, baseY: 0.78 },
          { z: 0.70, hw: 0.70, topY: 1.15, baseY: 0.79 },
          { z: 1.06, hw: 0.65, topY: 1.07, baseY: 0.81 },
          { z: 1.42, hw: 0.56, topY: 0.98, baseY: 0.83 },
          { z: 1.78, hw: 0.38, topY: 0.90, baseY: 0.84 },
        ];

  const segs = 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    const v = s / (stations.length - 1);
    for (let j = 0; j <= segs; j++) {
      const u = j / segs;
      const t = u * Math.PI - Math.PI / 2;
      const x = Math.sin(t) * st.hw;
      const dome = Math.pow(Math.cos(t), model === 'cybertruck' ? 0.35 : 0.78);
      const y = st.baseY + (st.topY - st.baseY) * dome;
      positions.push(x, y, st.z);
      uvs.push(u, v);
    }
  }

  const stride = segs + 1;
  for (let s = 0; s < stations.length - 1; s++) {
    for (let j = 0; j < segs; j++) {
      const a = s * stride + j;
      const b = s * stride + j + 1;
      const c = (s + 1) * stride + j;
      const d = (s + 1) * stride + j + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCoilSpringGeometry(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const turns = 4.5;
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * Math.PI * 2 * turns;
    pts.push(
      new THREE.Vector3(Math.cos(angle) * 0.045, t * 0.28, Math.sin(angle) * 0.045)
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 36, 0.011, 6, false);
}

export function createFlyingCar(
  carbonTexture: THREE.Texture,
  crackedGlassTexture: THREE.Texture,
  initialPaint: PaintFinish,
  modelType: CarModelType,
  isSoftwareGl: boolean
): FlyingCarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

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

  const isCyber = modelType === 'cybertruck';
  const isChevy = isChevroletModel(modelType);
  const isSpark = modelType === 'spark';

  const paintMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(isCyber ? '#8a94a2' : initialPaint.hex),
      vertexColors: true,
      metalness: isCyber ? 0.86 : isChevy ? 0.42 : 0.68,
      roughness: isCyber ? 0.28 : isChevy ? 0.24 : 0.22,
      clearcoat: isCyber ? 0.35 : 0.86,
      clearcoatRoughness: 0.1,
      envMapIntensity: 0.76,
    })
  );

  const solidPaintMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(isCyber ? '#8a94a2' : initialPaint.hex),
      metalness: isCyber ? 0.86 : isChevy ? 0.42 : 0.68,
      roughness: isCyber ? 0.28 : isChevy ? 0.24 : 0.22,
      clearcoat: isCyber ? 0.35 : 0.86,
      clearcoatRoughness: 0.1,
      envMapIntensity: 0.76,
    })
  );

  const carbonMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x151922,
      map: carbonTexture,
      roughness: 0.68,
      metalness: 0.18,
    })
  );

  const matteTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x13171f,
      roughness: 0.8,
      metalness: 0.12,
    })
  );

  const brushedChromeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      metalness: 0.92,
      roughness: 0.18,
      anisotropy: isSoftwareGl ? 0 : 0.65,
      envMapIntensity: 0.9,
    })
  );

  const goldBowtieMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdca732,
      metalness: 0.82,
      roughness: 0.22,
    })
  );

  const copperCoilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb86214,
      metalness: 0.88,
      roughness: 0.3,
      envMapIntensity: 0.85,
    })
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc81e1e,
      metalness: 0.42,
      roughness: 0.32,
    })
  );

  const canopyGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x09111d,
      metalness: 0.12,
      roughness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: isChevy ? 0.88 : 0.84,
      depthWrite: !isChevy,
      envMapIntensity: 1.0,
    })
  );

  const crackedGlassMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: crackedGlassTexture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  const accentMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialPaint.accentHex),
      emissive: new THREE.Color(initialPaint.accentHex),
      emissiveIntensity: 1.25,
      roughness: 0.22,
    })
  );

  const headlightMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeef6ff,
      emissive: isChevy ? 0xfef3c7 : 0xbae6fd,
      emissiveIntensity: isChevy ? 1.05 : 1.15,
      roughness: 0.14,
    })
  );

  const amberSignalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );

  const brakeLightMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    })
  );

  const reverseLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.2,
    })
  );

  const plateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.55,
      metalness: 0.1,
    })
  );

  const interiorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.78,
      metalness: 0.05,
    })
  );

  const darkInteriorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x11151d,
      roughness: 0.84,
      metalness: 0.05,
    })
  );

  let bodyGeo: THREE.BufferGeometry;
  let baseBodyPositions: Float32Array;
  let canopyGeo: THREE.BufferGeometry;
  let baseCanopyPositions: Float32Array;
  let crackedOverlay: THREE.Mesh;
  let frontLip: THREE.Mesh;
  let frontLipBaseY: number;
  let sideSkirts: THREE.Mesh[];
  let wheelRadius: number;
  let wheelTrack: number;
  let rearTrack: number;
  let frontWheelZ: number;
  let rearWheelZ: number;
  let spoilerPos: THREE.Vector3;
  let thrusterZ: number;
  let thrusterY: number;
  let thrusterX: number;

  if (isChevy) {
    const chevy = buildChevroletVehicle(
      modelType,
      bodyGroup,
      {
        paintMaterial,
        solidPaintMaterial,
        matteTrimMat,
        brushedChromeMat,
        goldBowtieMat,
        canopyGlassMat,
        crackedGlassMat,
        headlightMaterial,
        amberSignalMat,
        brakeLightMaterial,
        reverseLightMat,
        plateMat,
      },
      trackGeo
    );
    bodyGeo = chevy.bodyGeo;
    baseBodyPositions = chevy.baseBodyPositions;
    canopyGeo = chevy.canopyGeo;
    baseCanopyPositions = chevy.baseCanopyPositions;
    crackedOverlay = chevy.crackedOverlay;
    frontLip = chevy.frontLip;
    frontLipBaseY = chevy.frontLipBaseY;
    sideSkirts = chevy.sideSkirts;
    wheelRadius = chevy.wheelRadius;
    wheelTrack = chevy.wheelTrack;
    rearTrack = chevy.wheelTrack;
    frontWheelZ = chevy.frontWheelZ;
    rearWheelZ = chevy.rearWheelZ;
    spoilerPos = chevy.spoilerPos;
    thrusterZ = chevy.thrusterZ;
    thrusterY = chevy.thrusterY;
    thrusterX = chevy.thrusterX;
  } else {
    bodyGeo = trackGeo(buildLoftedBody(getSupercarStations(modelType), isCyber));
    const posLen = (bodyGeo.attributes.position.array as Float32Array).length;
    baseBodyPositions = new Float32Array(posLen);
    baseBodyPositions.set(bodyGeo.attributes.position.array as Float32Array);
    const bodyColors = new Float32Array(posLen);
    bodyColors.fill(1.0);
    bodyGeo.setAttribute('color', new THREE.BufferAttribute(bodyColors, 3));

    const bodyMesh = new THREE.Mesh(bodyGeo, paintMaterial);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyGroup.add(bodyMesh);

    frontLipBaseY = isCyber ? 0.30 : 0.21;
    frontLip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(isCyber ? 1.84 : 1.56, 0.06, 0.48, 8, 1, 4)),
      carbonMaterial
    );
    frontLip.position.set(0, frontLipBaseY, isCyber ? -2.32 : -2.28);
    frontLip.castShadow = true;
    bodyGroup.add(frontLip);

    const canardGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.02, 0.34));
    for (const cx of [-0.90, 0.90]) {
      const canard = new THREE.Mesh(canardGeo, carbonMaterial);
      canard.position.set(cx, isCyber ? 0.42 : 0.31, -2.06);
      canard.rotation.y = cx < 0 ? 0.32 : -0.32;
      canard.rotation.z = cx < 0 ? 0.18 : -0.18;
      bodyGroup.add(canard);
    }

    const sideSkirtGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.075, 2.4));
    sideSkirts = [];
    for (const sx of [-0.96, 0.96]) {
      const skirt = new THREE.Mesh(sideSkirtGeo, carbonMaterial);
      skirt.position.set(sx, isCyber ? 0.29 : 0.20, 0.0);
      bodyGroup.add(skirt);
      sideSkirts.push(skirt);
    }

    const diffuserBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.52, 0.14, 0.48)),
      carbonMaterial
    );
    diffuserBase.position.set(0, isCyber ? 0.38 : 0.30, 2.24);
    bodyGroup.add(diffuserBase);

    const finGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.2, 0.44));
    for (let i = -3; i <= 3; i++) {
      const fin = new THREE.Mesh(finGeo, carbonMaterial);
      fin.position.set(i * 0.2, isCyber ? 0.36 : 0.28, 2.28);
      bodyGroup.add(fin);
    }

    if (modelType === 'cybertruck') {
      const vaultMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.72, metalness: 0.2 })
      );
      const vaultBed = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.56, 0.08, 1.36)),
        vaultMat
      );
      vaultBed.position.set(0, 1.04, 1.56);
      vaultBed.rotation.x = 0.14;
      bodyGroup.add(vaultBed);
    } else if (modelType === 'interceptor') {
      const boomGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 3.6, 14));
      boomGeo.rotateX(Math.PI / 2);
      for (const bx of [-1.06, 1.06]) {
        const boom = new THREE.Mesh(boomGeo, solidPaintMaterial);
        boom.position.set(bx, 0.56, 0.25);
        boom.castShadow = true;
        bodyGroup.add(boom);
      }
    } else {
      const stalkGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.035, 0.08));
      const camPodGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.045, 0.16));
      for (const mx of [-0.96, 0.96]) {
        const stalk = new THREE.Mesh(stalkGeo, carbonMaterial);
        stalk.position.set(mx, 0.78, -0.78);
        const pod = new THREE.Mesh(camPodGeo, solidPaintMaterial);
        pod.position.set(mx + (mx < 0 ? -0.06 : 0.06), 0.79, -0.76);
        bodyGroup.add(stalk, pod);
      }
    }

    canopyGeo = trackGeo(buildGlassCanopy(modelType));
    baseCanopyPositions = new Float32Array(
      (canopyGeo.attributes.position.array as Float32Array).length
    );
    baseCanopyPositions.set(canopyGeo.attributes.position.array as Float32Array);

    const canopyMesh = new THREE.Mesh(canopyGeo, canopyGlassMat);
    canopyMesh.renderOrder = 2;
    bodyGroup.add(canopyMesh);

    crackedOverlay = new THREE.Mesh(canopyGeo, crackedGlassMat);
    crackedOverlay.scale.setScalar(1.004);
    crackedOverlay.renderOrder = 3;
    crackedOverlay.visible = false;
    bodyGroup.add(crackedOverlay);

    const cabinFloor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.18, 0.12, 1.85)),
      darkInteriorMat
    );
    cabinFloor.position.set(0, isCyber ? 0.85 : 0.68, 0.08);
    bodyGroup.add(cabinFloor);

    const seatGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.38, 0.12));
    for (const sx of [-0.28, 0.28]) {
      const seat = new THREE.Mesh(seatGeo, interiorMat);
      seat.position.set(sx, isCyber ? 1.06 : 0.85, 0.34);
      seat.rotation.x = 0.24;
      bodyGroup.add(seat);
    }

    const statorGeo = trackGeo(new THREE.TorusGeometry(0.16, 0.032, 10, 24));
    statorGeo.rotateX(Math.PI / 2);
    const bayY = isCyber ? 1.04 : 0.84;
    for (const sx of [-0.26, 0.26]) {
      const stator = new THREE.Mesh(statorGeo, copperCoilMat);
      stator.position.set(sx, bayY, 1.48);
      bodyGroup.add(stator);
    }

    const frontLightBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(isCyber ? 1.72 : 1.38, 0.035, 0.08)),
      headlightMaterial
    );
    frontLightBar.position.set(0, isCyber ? 0.68 : 0.44, isCyber ? -2.42 : -2.35);
    bodyGroup.add(frontLightBar);

    const rearLightBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(isCyber ? 1.86 : 1.52, 0.048, 0.06)),
      brakeLightMaterial
    );
    rearLightBar.position.set(0, isCyber ? 0.86 : 0.72, isCyber ? 2.48 : 2.41);
    bodyGroup.add(rearLightBar);

    wheelRadius = isCyber ? 0.44 : 0.39;
    wheelTrack = 0.96;
    rearTrack = 0.99;
    frontWheelZ = -1.46;
    rearWheelZ = 1.44;
    spoilerPos = new THREE.Vector3(0, isCyber ? 1.04 : 0.87, 2.26);
    thrusterZ = isCyber ? 2.34 : 2.24;
    thrusterY = isCyber ? 0.60 : 0.50;
    thrusterX = 0.34;
  }

  // Rear Spoiler (Spark roof spoiler / Aero spoiler)
  const spoilerWing = new THREE.Group();
  spoilerWing.position.copy(spoilerPos);
  const spoilerBlade = new THREE.Mesh(
    trackGeo(
      new THREE.BoxGeometry(
        isCyber ? 1.72 : isSpark ? 1.24 : isChevy ? 1.32 : 1.48,
        0.038,
        isSpark ? 0.24 : isChevy ? 0.16 : 0.24
      )
    ),
    isChevy ? solidPaintMaterial : carbonMaterial
  );
  spoilerBlade.castShadow = true;
  spoilerWing.add(spoilerBlade);
  if (!isSpark) {
    for (const sx of [-0.46, 0.46]) {
      const actuator = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.14, 8)),
        brushedChromeMat
      );
      actuator.position.set(sx, -0.06, 0);
      spoilerWing.add(actuator);
    }
  }
  if (modelType === 'interceptor') {
    const finGeoV = trackGeo(new THREE.BoxGeometry(0.04, 0.42, 0.48));
    for (const fx of [-0.72, 0.72]) {
      const vFin = new THREE.Mesh(finGeoV, solidPaintMaterial);
      vFin.position.set(fx, 0.18, 0);
      vFin.rotation.z = fx < 0 ? 0.28 : -0.28;
      spoilerWing.add(vFin);
    }
  }
  bodyGroup.add(spoilerWing);

  // Concealed Swept Aero Wings (100% hidden inside sills when driving Chevrolet on ground!)
  function createWing(side: -1 | 1): THREE.Group {
    const wingGroup = new THREE.Group();
    const wShape = new THREE.Shape();
    const wingSpan = modelType === 'interceptor' ? 1.95 : isSpark ? 1.35 : 1.60;
    wShape.moveTo(0, 0.34);
    wShape.lineTo(wingSpan * side, -0.20);
    wShape.lineTo(wingSpan * side, -0.44);
    wShape.lineTo(0.16 * side, -0.34);
    wShape.closePath();

    const wGeo = trackGeo(
      new THREE.ExtrudeGeometry(wShape, {
        depth: 0.04,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2,
      })
    );
    wGeo.rotateX(-Math.PI / 2);
    const blade = new THREE.Mesh(wGeo, solidPaintMaterial);
    blade.castShadow = true;
    wingGroup.add(blade);

    const edgeStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wingSpan * 0.88, 0.024, 0.038)),
      accentMaterial
    );
    edgeStrip.position.set(wingSpan * 0.5 * side, 0.022, 0.10);
    edgeStrip.rotation.y = side * -0.34;
    wingGroup.add(edgeStrip);

    const navMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: side === -1 ? 0xef4444 : 0x22c55e,
        emissive: side === -1 ? 0xef4444 : 0x22c55e,
        emissiveIntensity: 1.4,
      })
    );
    const navTip = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.042, 10, 10)),
      navMat
    );
    navTip.position.set(wingSpan * side, 0.03, 0.30);
    wingGroup.add(navTip);

    wingGroup.position.set(
      side * (isChevy ? 0.52 : 0.42),
      isCyber ? 0.58 : 0.42,
      isSpark ? 0.12 : 0.24
    );
    return wingGroup;
  }

  const leftWing = createWing(-1);
  const rightWing = createWing(1);
  bodyGroup.add(leftWing, rightWing);

  // Dual Rear Exhaust / Flight Thrusters
  const nozzlePoints = [
    new THREE.Vector2(isChevy ? 0.055 : 0.13, 0),
    new THREE.Vector2(isChevy ? 0.075 : 0.18, 0.06),
    new THREE.Vector2(isChevy ? 0.068 : 0.16, 0.22),
    new THREE.Vector2(isChevy ? 0.052 : 0.12, 0.28),
  ];
  const nozzleGeo = trackGeo(new THREE.LatheGeometry(nozzlePoints, 18));
  nozzleGeo.rotateX(Math.PI / 2);

  const flameGeo = trackGeo(
    new THREE.ConeGeometry(isChevy ? 0.07 : 0.13, 1.45, 16, 1, true)
  );
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.72);

  const flameMaterial = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(initialPaint.accentHex),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const flameCones: THREE.Mesh[] = [];
  for (const tx of [-thrusterX, thrusterX]) {
    const nozzle = new THREE.Mesh(nozzleGeo, brushedChromeMat);
    nozzle.position.set(tx, thrusterY, thrusterZ);
    bodyGroup.add(nozzle);

    const core = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(isChevy ? 0.048 : 0.115, 14)),
      isChevy ? matteTrimMat : accentMaterial
    );
    core.position.set(tx, thrusterY, thrusterZ + 0.15);
    bodyGroup.add(core);

    const flame = new THREE.Mesh(flameGeo, flameMaterial);
    flame.position.set(tx, thrusterY, thrusterZ + 0.13);
    bodyGroup.add(flame);
    flameCones.push(flame);
  }

  // Wheel & Alloy Rim Assemblies (Sit flush inside wheel arches when grounded!)
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x12151c,
      roughness: 0.88,
      metalness: 0.05,
    })
  );

  const tireWidth = isChevy ? 0.21 : 0.28;
  const tireGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, tireWidth, 28));
  tireGeo.rotateZ(Math.PI / 2);
  const rimLipGeo = trackGeo(new THREE.TorusGeometry(wheelRadius * 0.72, 0.03, 10, 26));
  rimLipGeo.rotateY(Math.PI / 2);
  const aeroSpokeGeo = trackGeo(
    new THREE.BoxGeometry(0.022, wheelRadius * 1.28, isChevy ? 0.048 : 0.075)
  );
  const brakeRotorGeo = trackGeo(
    new THREE.CylinderGeometry(wheelRadius * 0.56, wheelRadius * 0.56, 0.04, 22)
  );
  brakeRotorGeo.rotateZ(Math.PI / 2);
  const caliperGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.13, 0.085));
  const centerCapGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 12));
  centerCapGeo.rotateZ(Math.PI / 2);

  const upperArmGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.032, 0.075));
  const lowerArmGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.036, 0.10));
  const springGeo = trackGeo(buildCoilSpringGeometry());
  const damperRodGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 8));

  const downwashGeo = trackGeo(new THREE.ConeGeometry(wheelRadius, 1.3, 18, 1, true));
  downwashGeo.translate(0, -0.65, 0);

  const downwashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(initialPaint.accentHex),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const podConfigs: Array<{ x: number; z: number; isFront: boolean; side: -1 | 1 }> = [
    { x: -wheelTrack, z: frontWheelZ, isFront: true, side: -1 },
    { x: wheelTrack, z: frontWheelZ, isFront: true, side: 1 },
    { x: -rearTrack, z: rearWheelZ, isFront: false, side: -1 },
    { x: rearTrack, z: rearWheelZ, isFront: false, side: 1 },
  ];

  const wheelPods: WheelPod[] = podConfigs.map((cfg) => {
    const baseArmX = Math.max(0.42, Math.abs(cfg.x) - 0.26);
    const armPivot = new THREE.Group();
    armPivot.position.set(cfg.side * baseArmX, wheelRadius, cfg.z);

    const upperArm = new THREE.Mesh(upperArmGeo, carbonMaterial);
    upperArm.position.set(cfg.side * 0.12, 0.08, 0);
    upperArm.rotation.z = cfg.side * -0.18;
    armPivot.add(upperArm);

    const lowerArm = new THREE.Mesh(lowerArmGeo, brushedChromeMat);
    lowerArm.position.set(cfg.side * 0.13, -0.05, 0);
    armPivot.add(lowerArm);

    const springGroup = new THREE.Group();
    springGroup.position.set(cfg.side * 0.10, -0.02, 0);
    springGroup.rotation.z = cfg.side * 0.32;
    springGroup.add(new THREE.Mesh(springGeo, caliperMat));
    const damper = new THREE.Mesh(damperRodGeo, brushedChromeMat);
    damper.position.y = 0.14;
    springGroup.add(damper);
    armPivot.add(springGroup);

    const steerPivot = new THREE.Group();
    steerPivot.position.set(cfg.side * 0.26, 0, 0);
    armPivot.add(steerPivot);

    const tiltPivot = new THREE.Group();
    steerPivot.add(tiltPivot);

    const caliperGroup = new THREE.Group();
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(cfg.side * 0.03, 0.11, 0.11);
    caliperGroup.add(caliper);
    tiltPivot.add(caliperGroup);

    const spinGroup = new THREE.Group();
    tiltPivot.add(spinGroup);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spinGroup.add(tire);

    const rotor = new THREE.Mesh(brakeRotorGeo, brushedChromeMat);
    rotor.position.x = cfg.side * 0.02;
    spinGroup.add(rotor);

    const rim = new THREE.Mesh(rimLipGeo, brushedChromeMat);
    rim.position.x = cfg.side * 0.068;
    spinGroup.add(rim);

    if (modelType === 'cobalt' || modelType === 'spark') {
      // 5 true radial Y/twin-spokes (72 deg apart) + center hub plate matching real Cobalt wheel covers
      const hubDisc = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(wheelRadius * 0.24, wheelRadius * 0.24, 0.022, 16)),
        brushedChromeMat
      );
      hubDisc.rotation.z = Math.PI / 2;
      hubDisc.position.x = cfg.side * 0.072;
      spinGroup.add(hubDisc);

      const radialSpan = wheelRadius * 0.56;
      const twinSpokeGeo = trackGeo(new THREE.BoxGeometry(0.024, radialSpan, 0.036));
      twinSpokeGeo.translate(0, wheelRadius * 0.42, 0);

      for (let s = 0; s < 5; s++) {
        const baseAngle = (s * Math.PI * 2) / 5;
        for (const splay of [-0.14, 0.14]) {
          const armPivotSpoke = new THREE.Group();
          armPivotSpoke.position.x = cfg.side * 0.070;
          armPivotSpoke.rotation.x = baseAngle + splay;
          const spokeMesh = new THREE.Mesh(twinSpokeGeo, brushedChromeMat);
          spokeMesh.rotation.x = -splay * 0.45;
          armPivotSpoke.add(spokeMesh);
          spinGroup.add(armPivotSpoke);
        }
      }
    } else {
      const spokeCount = 8;
      for (let s = 0; s < spokeCount; s++) {
        const spoke = new THREE.Mesh(aeroSpokeGeo, brushedChromeMat);
        spoke.rotation.x = (s * Math.PI) / spokeCount;
        spoke.position.x = cfg.side * 0.068;
        spinGroup.add(spoke);
      }
    }

    if (isChevy) {
      const cap = new THREE.Mesh(centerCapGeo, goldBowtieMat);
      cap.position.x = cfg.side * 0.079;
      spinGroup.add(cap);
    }

    const hoverRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(initialPaint.accentHex),
        emissive: new THREE.Color(initialPaint.accentHex),
        emissiveIntensity: 0,
        roughness: 0.22,
      })
    );
    const hoverRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(wheelRadius * 0.62, 0.024, 8, 20)),
      hoverRingMat
    );
    hoverRing.rotation.y = Math.PI / 2;
    hoverRing.position.x = -cfg.side * 0.095;
    tiltPivot.add(hoverRing);

    const downwashCone = new THREE.Mesh(downwashGeo, downwashMat);
    downwashCone.visible = false;
    steerPivot.add(downwashCone);

    bodyGroup.add(armPivot);

    return {
      armPivot,
      steerPivot,
      tiltPivot,
      spinGroup,
      hoverRingMat,
      downwashCone,
      caliperGroup,
      isFront: cfg.isFront,
      side: cfg.side,
      baseX: cfg.x,
      baseArmX,
      baseZ: cfg.z,
      damageCamber: 0,
      damageToe: 0,
      damageDrop: 0,
      wobbleAmp: 0,
    };
  });

  const underGlowLight = new THREE.PointLight(
    new THREE.Color(initialPaint.accentHex),
    0,
    14,
    2
  );
  underGlowLight.position.set(0, 0.25, 0);
  bodyGroup.add(underGlowLight);

  const engineFireLight = new THREE.PointLight(0xff521b, 0, 9, 2);
  engineFireLight.position.set(0, 0.72, -1.6);
  bodyGroup.add(engineFireLight);

  // YPX Police Cruiser Lightbar + Grille Strobes (shown when role === 'police')
  const policeKitGroup = new THREE.Group();
  policeKitGroup.visible = false;
  const policeRoofY =
    modelType === 'cobalt'
      ? 1.44
      : modelType === 'spark'
        ? 1.42
        : modelType === 'cybertruck'
          ? 1.63
          : isChevy
            ? 1.36
            : 1.24;
  const policeRoofZ = modelType === 'spark' ? 0.24 : modelType === 'cybertruck' ? -0.15 : 0.04;
  const policeBarMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.45 })
  );
  const policeRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.6,
      roughness: 0.18,
    })
  );
  const policeBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x2563eb,
      emissiveIntensity: 0.6,
      roughness: 0.18,
    })
  );
  const pBarBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.06, 0.055, 0.26)),
    policeBarMat
  );
  pBarBase.position.set(0, policeRoofY + 0.03, policeRoofZ);
  const pRedBeacon = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.44, 0.095, 0.22)),
    policeRedMat
  );
  pRedBeacon.position.set(-0.27, policeRoofY + 0.085, policeRoofZ);
  const pBlueBeacon = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.44, 0.095, 0.22)),
    policeBlueMat
  );
  pBlueBeacon.position.set(0.27, policeRoofY + 0.085, policeRoofZ);
  const pCenterBadge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 0.095, 0.23)),
    brushedChromeMat
  );
  pCenterBadge.position.set(0, policeRoofY + 0.085, policeRoofZ);

  const pNavyStripeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f2557, roughness: 0.35, metalness: 0.35 })
  );
  const pDoorWidth = isChevy ? 1.76 : 1.98;
  const pSideStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(pDoorWidth, 0.16, 1.85)),
    pNavyStripeMat
  );
  pSideStripe.position.set(0, 0.56, 0.02);
  policeKitGroup.add(pBarBase, pRedBeacon, pBlueBeacon, pCenterBadge, pSideStripe);
  bodyGroup.add(policeKitGroup);

  // Presidential Kortej Kit: Twin Front Fender Flags & Grille Escort Strobes (shown when role === 'president')
  const presidentKitGroup = new THREE.Group();
  presidentKitGroup.visible = false;
  const flagTopMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.55 })
  );
  const flagMidMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 })
  );
  const flagBotMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.55 })
  );
  const flagPivots: THREE.Group[] = [];
  const fenderY = isChevy ? 0.78 : 0.66;
  const fenderZ = isSpark ? -1.45 : -1.86;
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.42, 8)),
      brushedChromeMat
    );
    pole.position.set(sx * 0.74, fenderY + 0.21, fenderZ);
    const fin = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.026, 8, 8)),
      goldBowtieMat
    );
    fin.position.set(sx * 0.74, fenderY + 0.43, fenderZ);

    const flagPivot = new THREE.Group();
    flagPivot.position.set(sx * 0.74, fenderY + 0.32, fenderZ);
    const bandTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.014, 0.052, 0.26)),
      flagTopMat
    );
    bandTop.position.set(0, 0.052, 0.13);
    const bandMid = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.014, 0.052, 0.26)),
      flagMidMat
    );
    bandMid.position.set(0, 0, 0.13);
    const bandBot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.014, 0.052, 0.26)),
      flagBotMat
    );
    bandBot.position.set(0, -0.052, 0.13);
    flagPivot.add(bandTop, bandMid, bandBot);
    flagPivots.push(flagPivot);
    presidentKitGroup.add(pole, fin, flagPivot);
  }
  const vipStrobeL = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 0.05, 0.04)),
    policeBlueMat
  );
  vipStrobeL.position.set(-0.26, 0.56, isSpark ? -1.84 : -2.23);
  const vipStrobeR = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 0.05, 0.04)),
    policeRedMat
  );
  vipStrobeR.position.set(0.26, 0.56, isSpark ? -1.84 : -2.23);
  presidentKitGroup.add(vipStrobeL, vipStrobeR);
  bodyGroup.add(presidentKitGroup);

  let damageSkewZ = 0;
  let damageSkewX = 0;
  let leftWingBent = 0;
  let rightWingBent = 0;
  let leftWingDetached = false;
  let rightWingDetached = false;
  let bumperDetached = false;
  let spoilerDetached = false;

  const applyImpactDeformation = (
    localImpactDir: THREE.Vector3,
    severity: number,
    integrityAfter: number
  ): ImpactDeformResult => {
    const impactCenter = localImpactDir.clone().normalize();
    impactCenter.x *= isSpark ? 0.82 : 0.96;
    impactCenter.y = 0.62 + impactCenter.y * 0.4;
    impactCenter.z *= isSpark ? 1.82 : 2.25;

    const deformRadius = 2.05;
    const maxDent = Math.min(0.76, 0.25 + severity * 0.52);

    const posAttr = bodyGeo.attributes.position as THREE.BufferAttribute;
    const colAttr = bodyGeo.attributes.color as THREE.BufferAttribute;

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);

      const dx = vx - impactCenter.x;
      const dy = vy - impactCenter.y;
      const dz = vz - impactCenter.z;
      const dist = Math.hypot(dx, dy, dz);

      if (dist < deformRadius) {
        const normDist = dist / deformRadius;
        const falloff = Math.pow(1 - normDist, 1.38);
        const fold =
          1 +
          0.42 * Math.sin(vx * 16 + vz * 12) * Math.cos(vy * 18) +
          0.18 * Math.cos(vz * 24 - vx * 14);
        const push = maxDent * falloff * fold;

        const coreRadius = Math.hypot(vx, vy - 0.5, vz * 0.42);
        const safePush = Math.min(push, Math.max(0, coreRadius - 0.22));
        const invLen = 1 / Math.max(0.25, coreRadius);

        posAttr.setXYZ(
          i,
          vx - vx * invLen * safePush,
          vy - (vy - 0.5) * invLen * safePush * 0.58 + falloff * 0.055 * severity,
          vz - vz * 0.42 * invLen * safePush
        );

        const scrapeShade = Math.max(
          0.2,
          1 - falloff * (0.45 + 0.42 * severity) * (0.75 + 0.25 * Math.sin(vz * 22))
        );
        const curR = colAttr.getX(i);
        const curG = colAttr.getY(i);
        const curB = colAttr.getZ(i);
        colAttr.setXYZ(
          i,
          Math.min(curR, scrapeShade),
          Math.min(curG, scrapeShade * 0.96),
          Math.min(curB, scrapeShade * 0.94)
        );
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    bodyGeo.computeVertexNormals();

    const cPos = canopyGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
      const vx = cPos.getX(i);
      const vy = cPos.getY(i);
      const vz = cPos.getZ(i);
      const dist = Math.hypot(vx - impactCenter.x, vy - impactCenter.y, vz - impactCenter.z);
      if (dist < deformRadius) {
        const falloff = Math.pow(1 - dist / deformRadius, 1.45);
        const push = maxDent * falloff * 0.42;
        const coreRadius = Math.hypot(vx, vy - 0.5, vz * 0.42);
        const safePush = Math.min(push, Math.max(0, coreRadius - 0.28));
        const invLen = 1 / Math.max(0.25, coreRadius);
        cPos.setXYZ(
          i,
          vx - vx * invLen * safePush,
          vy - (vy - 0.5) * invLen * safePush * 0.48,
          vz - vz * 0.42 * invLen * safePush
        );
      }
    }
    cPos.needsUpdate = true;
    canopyGeo.computeVertexNormals();

    const hitSignX = impactCenter.x >= 0 ? 1 : -1;
    damageSkewZ = THREE.MathUtils.clamp(
      damageSkewZ + hitSignX * (0.14 + Math.random() * 0.14) * severity,
      -0.36,
      0.36
    );
    damageSkewX = THREE.MathUtils.clamp(
      damageSkewX + (Math.random() - 0.5) * 0.28 * severity,
      -0.38,
      0.38
    );

    const result: ImpactDeformResult = {
      detachedLeftWing: false,
      detachedRightWing: false,
      detachedBumper: false,
      detachedSpoiler: false,
    };

    if (!bumperDetached && impactCenter.z < -0.9 && integrityAfter < 35 && severity > 0.55) {
      bumperDetached = true;
      frontLip.visible = false;
      result.detachedBumper = true;
    } else {
      frontLip.rotation.z = damageSkewZ;
      frontLip.rotation.x = damageSkewX * 0.7;
      frontLip.position.y = frontLipBaseY - Math.abs(damageSkewZ) * 0.22;
    }

    if (!spoilerDetached && impactCenter.z > 0.9 && integrityAfter < 38 && severity > 0.55) {
      spoilerDetached = true;
      spoilerWing.visible = false;
      result.detachedSpoiler = true;
    }

    if (impactCenter.x < -0.35) {
      sideSkirts[0].rotation.z = THREE.MathUtils.clamp(
        sideSkirts[0].rotation.z - 0.16 * severity,
        -0.45,
        0.45
      );
      leftWingBent = THREE.MathUtils.clamp(leftWingBent + 0.18 * severity, -0.5, 0.5);
      if (!leftWingDetached && integrityAfter < 42 && severity > 0.52) {
        leftWingDetached = true;
        leftWing.visible = false;
        result.detachedLeftWing = true;
      }
    } else if (impactCenter.x > 0.35) {
      sideSkirts[1].rotation.z = THREE.MathUtils.clamp(
        sideSkirts[1].rotation.z + 0.16 * severity,
        -0.45,
        0.45
      );
      rightWingBent = THREE.MathUtils.clamp(rightWingBent - 0.18 * severity, -0.5, 0.5);
      if (!rightWingDetached && integrityAfter < 42 && severity > 0.52) {
        rightWingDetached = true;
        rightWing.visible = false;
        result.detachedRightWing = true;
      }
    }

    for (const pod of wheelPods) {
      const dCorner = Math.hypot(
        impactCenter.x - pod.baseX,
        impactCenter.z - pod.baseZ
      );
      if (dCorner < 2.35) {
        const wFactor = (1 - dCorner / 2.35) * severity;
        pod.damageCamber = THREE.MathUtils.clamp(
          pod.damageCamber + pod.side * wFactor * 0.44,
          -0.48,
          0.48
        );
        pod.damageToe = THREE.MathUtils.clamp(
          pod.damageToe + (Math.random() - 0.5) * wFactor * 0.48,
          -0.38,
          0.38
        );
        pod.damageDrop = THREE.MathUtils.clamp(
          pod.damageDrop + wFactor * 0.11,
          0,
          0.16
        );
        pod.wobbleAmp = THREE.MathUtils.clamp(
          pod.wobbleAmp + wFactor * 0.14,
          0,
          0.22
        );
      }
    }

    return result;
  };

  const partialRepair = (fraction: number) => {
    const f = THREE.MathUtils.clamp(fraction, 0, 1);
    const bAttr = bodyGeo.attributes.position as THREE.BufferAttribute;
    const bArr = bAttr.array as Float32Array;
    const colAttr = bodyGeo.attributes.color as THREE.BufferAttribute;
    const cArr = colAttr.array as Float32Array;
    for (let i = 0; i < bArr.length; i++) {
      bArr[i] = THREE.MathUtils.lerp(bArr[i], baseBodyPositions[i], f);
      cArr[i] = THREE.MathUtils.lerp(cArr[i], 1.0, f);
    }
    bAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    bodyGeo.computeVertexNormals();

    const canAttr = canopyGeo.attributes.position as THREE.BufferAttribute;
    const canArr = canAttr.array as Float32Array;
    for (let i = 0; i < canArr.length; i++) {
      canArr[i] = THREE.MathUtils.lerp(canArr[i], baseCanopyPositions[i], f);
    }
    canAttr.needsUpdate = true;
    canopyGeo.computeVertexNormals();

    damageSkewZ *= 1 - f;
    damageSkewX *= 1 - f;
    leftWingBent *= 1 - f;
    rightWingBent *= 1 - f;

    if (f > 0.35) {
      bumperDetached = false;
      spoilerDetached = false;
      leftWingDetached = false;
      rightWingDetached = false;
      frontLip.visible = true;
      spoilerWing.visible = true;
      leftWing.visible = true;
      rightWing.visible = true;
    }

    frontLip.rotation.z = damageSkewZ;
    frontLip.rotation.x = damageSkewX * 0.7;
    frontLip.position.y = frontLipBaseY - Math.abs(damageSkewZ) * 0.22;
    sideSkirts[0].rotation.z *= 1 - f;
    sideSkirts[1].rotation.z *= 1 - f;

    for (const pod of wheelPods) {
      pod.damageCamber *= 1 - f;
      pod.damageToe *= 1 - f;
      pod.damageDrop *= 1 - f;
      pod.wobbleAmp *= 1 - f;
    }
  };

  const repairDamage = () => {
    (bodyGeo.attributes.position.array as Float32Array).set(baseBodyPositions);
    bodyGeo.attributes.position.needsUpdate = true;
    (bodyGeo.attributes.color.array as Float32Array).fill(1.0);
    bodyGeo.attributes.color.needsUpdate = true;
    bodyGeo.computeVertexNormals();

    (canopyGeo.attributes.position.array as Float32Array).set(baseCanopyPositions);
    canopyGeo.attributes.position.needsUpdate = true;
    canopyGeo.computeVertexNormals();

    damageSkewZ = 0;
    damageSkewX = 0;
    leftWingBent = 0;
    rightWingBent = 0;
    leftWingDetached = false;
    rightWingDetached = false;
    bumperDetached = false;
    spoilerDetached = false;

    frontLip.visible = true;
    frontLip.rotation.set(0, 0, 0);
    frontLip.position.y = frontLipBaseY;
    sideSkirts.forEach((s) => s.rotation.set(0, 0, 0));
    spoilerWing.visible = true;
    leftWing.visible = true;
    rightWing.visible = true;
    crackedOverlay.visible = false;
    crackedGlassMat.opacity = 0;

    for (const pod of wheelPods) {
      pod.damageCamber = 0;
      pod.damageToe = 0;
      pod.damageDrop = 0;
      pod.wobbleAmp = 0;
    }
  };

  return {
    root,
    bodyGroup,
    modelType,
    paintMaterial,
    accentMaterial,
    brakeLightMaterial,
    leftWing,
    rightWing,
    spoilerWing,
    wheelPods,
    flameCones,
    flameMaterial,
    underGlowLight,
    applyImpactDeformation,
    partialRepair,
    repairDamage,
    updateVisuals: ({
      dt,
      elapsed,
      flightBlend,
      speedMps,
      steerAngle,
      braking,
      boosting,
      engineRunning,
      pitchVisual,
      rollVisual,
      integrityPct,
    }) => {
      bodyGroup.rotation.x = pitchVisual + damageSkewX * 0.14;
      bodyGroup.rotation.z = rollVisual + damageSkewZ * 0.18;

      const hoverBob =
        engineRunning && flightBlend > 0.05 ? Math.sin(elapsed * 2.5) * 0.08 * flightBlend : 0;
      bodyGroup.position.y = hoverBob;

      if (isChevy) {
        const wingDeploy = THREE.MathUtils.clamp((flightBlend - 0.05) / 0.95, 0, 1);
        leftWing.visible = !leftWingDetached && wingDeploy > 0.02;
        rightWing.visible = !rightWingDetached && wingDeploy > 0.02;
        leftWing.scale.set(Math.max(0.01, wingDeploy), 1, 0.5 + 0.5 * wingDeploy);
        rightWing.scale.set(Math.max(0.01, wingDeploy), 1, 0.5 + 0.5 * wingDeploy);

        if (!isSpark) {
          spoilerWing.visible = !spoilerDetached && flightBlend > 0.12;
          spoilerWing.scale.setScalar(Math.max(0.01, flightBlend));
        } else {
          spoilerWing.visible = !spoilerDetached;
        }
      } else {
        const wingSweep = 0.22 + flightBlend * 0.78;
        leftWing.scale.set(wingSweep, 1, 0.65 + flightBlend * 0.35);
        rightWing.scale.set(wingSweep, 1, 0.65 + flightBlend * 0.35);
      }

      leftWing.rotation.z = -0.08 * (1 - flightBlend) + leftWingBent;
      rightWing.rotation.z = 0.08 * (1 - flightBlend) + rightWingBent;

      if (!spoilerDetached) {
        if (isSpark) {
          spoilerWing.rotation.x = 0.08 + flightBlend * 0.12 + (braking ? 0.18 : 0);
        } else {
          const spoilerDrop = (100 - integrityPct) * 0.004;
          spoilerWing.position.y =
            spoilerPos.y +
            flightBlend * 0.09 +
            (braking ? 0.06 : 0) -
            spoilerDrop;
          spoilerWing.rotation.x =
            (braking ? 0.42 : flightBlend * 0.12) + damageSkewX * 0.3;
          spoilerWing.rotation.z = damageSkewZ * 0.35;
        }
      }

      if (integrityPct < 82) {
        crackedOverlay.visible = true;
        crackedGlassMat.opacity = Math.min(0.88, ((82 - integrityPct) / 72) * 0.88);
      } else {
        crackedOverlay.visible = false;
        crackedGlassMat.opacity = 0;
      }

      if (integrityPct < 38) {
        const ember = 0.5 + 0.5 * Math.sin(elapsed * 22);
        engineFireLight.intensity = (1 - integrityPct / 38) * (0.9 + ember * 1.4);
      } else {
        engineFireLight.intensity = 0;
      }

      if (!engineRunning) {
        headlightMaterial.emissiveIntensity = 0.14;
        accentMaterial.emissiveIntensity = 0.22;
        brakeLightMaterial.emissiveIntensity = braking ? 1.8 : 0.18;
      } else {
        if (integrityPct < 45) {
          const flickerOn = Math.sin(elapsed * 37) > -0.35;
          headlightMaterial.emissiveIntensity = flickerOn ? 1.1 : 0.15;
        } else {
          headlightMaterial.emissiveIntensity = isChevy ? 1.05 : 1.15;
        }
        accentMaterial.emissiveIntensity = boosting ? 1.65 : 1.2;
        brakeLightMaterial.emissiveIntensity = braking ? 2.6 : 1.15;
      }

      for (let i = 0; i < wheelPods.length; i++) {
        const pod = wheelPods[i];
        pod.armPivot.position.x = pod.side * (pod.baseArmX + flightBlend * 0.34);
        pod.armPivot.position.y =
          wheelRadius + flightBlend * 0.12 + pod.damageDrop * (1 - flightBlend * 0.7);
        pod.tiltPivot.rotation.z =
          pod.side * (Math.PI / 2) * flightBlend + pod.damageCamber * (1 - flightBlend * 0.6);
        pod.steerPivot.rotation.y =
          (pod.isFront ? steerAngle * (1 - flightBlend * 0.85) : 0) + pod.damageToe;

        const wheelSpin = (speedMps / wheelRadius) * (1 - flightBlend);
        const turbineSpin =
          engineRunning ? (26 + Math.abs(speedMps) * 0.45) * flightBlend : 0;
        pod.spinGroup.rotation.x -= (wheelSpin + turbineSpin) * dt;
        pod.spinGroup.rotation.z =
          pod.wobbleAmp > 0.005
            ? Math.sin(pod.spinGroup.rotation.x * 2.0) * pod.wobbleAmp
            : 0;

        pod.hoverRingMat.emissiveIntensity = engineRunning
          ? isChevy
            ? flightBlend * (boosting ? 1.7 : 1.05)
            : 0.25 + flightBlend * (boosting ? 1.8 : 1.15)
          : 0.08;
        pod.downwashCone.visible = engineRunning && flightBlend > 0.25;
      }

      downwashMat.opacity = engineRunning ? flightBlend * (boosting ? 0.30 : 0.16) : 0;

      const speedNorm = Math.min(1, Math.abs(speedMps) / 85);
      const flameIntensity = !engineRunning
        ? 0
        : boosting
          ? 0.90
          : flightBlend * (0.24 + speedNorm * 0.44) + (isChevy ? 0 : speedNorm * 0.12);
      flameMaterial.opacity = Math.max(0, Math.min(0.92, flameIntensity));
      const flicker = 0.92 + Math.sin(elapsed * 44) * 0.08;
      const flameLength =
        (boosting ? 2.0 : 0.45 + speedNorm * 0.95) * (0.35 + flightBlend * 0.65) * flicker;
      for (let i = 0; i < flameCones.length; i++) {
        flameCones[i].scale.set(
          boosting ? 1.2 : 0.88,
          boosting ? 1.2 : 0.88,
          Math.max(0.05, flameLength)
        );
      }

      underGlowLight.intensity = engineRunning
        ? (isChevy ? 0 : 0.35) + flightBlend * (boosting ? 1.9 : 1.0)
        : 0;
    },
    setPaint: (finish: PaintFinish) => {
      if (!isCyber) {
        paintMaterial.color.set(finish.hex);
        solidPaintMaterial.color.set(finish.hex);
      }
      accentMaterial.color.set(finish.accentHex);
      accentMaterial.emissive.set(finish.accentHex);
      underGlowLight.color.set(finish.accentHex);
      downwashMat.color.set(finish.accentHex);
      for (const pod of wheelPods) {
        pod.hoverRingMat.color.set(finish.accentHex);
        pod.hoverRingMat.emissive.set(finish.accentHex);
      }
      flameMaterial.color.set(finish.accentHex);
    },
    setRoleVisuals: (role: PlayerRole, sirenActive: boolean, elapsed: number) => {
      policeKitGroup.visible = role === 'police';
      presidentKitGroup.visible = role === 'president';
      if (role === 'police') {
        if (sirenActive) {
          const flash = Math.sin(elapsed * 20) > 0;
          policeRedMat.emissiveIntensity = flash ? 4.2 : 0.25;
          policeBlueMat.emissiveIntensity = flash ? 0.25 : 4.2;
        } else {
          policeRedMat.emissiveIntensity = 0.65;
          policeBlueMat.emissiveIntensity = 0.65;
        }
      } else if (role === 'president') {
        const flash = Math.sin(elapsed * 16) > 0;
        policeBlueMat.emissiveIntensity = flash ? 3.5 : 0.4;
        policeRedMat.emissiveIntensity = flash ? 0.4 : 3.5;
        flagPivots.forEach((fp, i) => {
          fp.rotation.y = Math.sin(elapsed * 9 + i * 1.4) * 0.16;
        });
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
