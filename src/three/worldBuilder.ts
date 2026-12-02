import * as THREE from 'three';
import {
  BUILDING_DEFS,
  RAMP_DEFS,
  RING_GATE_DEFS,
  SKY_BUILDING_DEFS,
  SKY_CITY_RADIUS,
  SKY_CITY_Y,
  SKY_ISLAND_DEFS,
  SKY_VIADUCT_DEFS,
  WATER_LEVEL,
  WORLD_SIZE,
  groundHeightAt,
} from './terrain';
import { createHumanAvatar, HumanAvatarRig } from './humanAvatar';
import { ProceduralTextures } from './textures';
import { SkyTheme } from './types';

export interface RingGateInstance {
  id: number;
  position: THREE.Vector3;
  radius: number;
  group: THREE.Group;
  innerRingMat: THREE.MeshStandardMaterial;
  collected: boolean;
}

export interface TrafficCar {
  id: number;
  group: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  isFlying: boolean;
  layer: 'ground' | 'sky' | 'air';
  laneKind: 'ring' | 'cross_z' | 'cross_x' | 'air';
  orbitRadius: number;
  angle: number;
  angularSpeed: number;
  laneCoord: number;
  laneProgress: number;
  laneSpeedMps: number;
  altitude: number;
  yaw: number;
  reckless: boolean;
  violatorReason: string | null;
  crashedTimer: number;
  fineCooldown: number;
  stoppedAtLight: boolean;
  beaconMesh: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  hitCooldown: number;
  knockVel: THREE.Vector3;
}

export interface SupplyPickup {
  id: number;
  kind: 'fuel' | 'repair';
  position: THREE.Vector3;
  baseY: number;
  group: THREE.Group;
  collected: boolean;
  respawnTimer: number;
}

export interface PolicePatrolCar {
  id: number;
  layer: 'ground' | 'sky';
  group: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  patrolAngle: number;
  patrolRadius: number;
  patrolSpeed: number;
  chasing: boolean;
  targetTrafficId: number | null;
  attackTimer: number;
  hitCooldown: number;
  redMat: THREE.MeshStandardMaterial;
  blueMat: THREE.MeshStandardMaterial;
  spawnPos: THREE.Vector3;
}

export interface FuelStationInstance {
  id: number;
  name: string;
  position: THREE.Vector3;
  bayPos: THREE.Vector3;
  radius: number;
  group: THREE.Group;
}

export interface TrafficLightInstance {
  id: number;
  position: THREE.Vector3;
  axis: 'x' | 'z';
  phaseOffset: number;
  state: 'green' | 'yellow' | 'red';
  group: THREE.Group;
  redMats: THREE.MeshStandardMaterial[];
  yellowMats: THREE.MeshStandardMaterial[];
  greenMats: THREE.MeshStandardMaterial[];
}

export interface SpeedRadarInstance {
  id: number;
  position: THREE.Vector3;
  limitKmh: number;
  flashTimer: number;
  flashMat: THREE.MeshStandardMaterial;
  group: THREE.Group;
}

export interface StopZoneInstance {
  id: number;
  position: THREE.Vector3;
  group: THREE.Group;
}

export interface AirplaneInstance {
  id: number;
  group: THREE.Group;
  position: THREE.Vector3;
  yaw: number;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  altitude: number;
  angle: number;
  angularSpeed: number;
  strobeMat: THREE.MeshStandardMaterial;
}

export interface PedestrianInstance {
  id: number;
  rig: HumanAvatarRig;
  position: THREE.Vector3;
  yaw: number;
  walkSpeed: number;
  homeX: number;
  baseY: number;
  homeZ: number;
  radius: number;
  angle: number;
  hitCooldown: number;
  knockVel: THREE.Vector3;
}

export interface WorldHandles {
  root: THREE.Group;
  ringGates: RingGateInstance[];
  trafficCars: TrafficCar[];
  supplyPickups: SupplyPickup[];
  policeCars: PolicePatrolCar[];
  fuelStations: FuelStationInstance[];
  trafficLights: TrafficLightInstance[];
  speedRadars: SpeedRadarInstance[];
  stopZones: StopZoneInstance[];
  airplanes: AirplaneInstance[];
  pedestrians: PedestrianInstance[];
  skyMaterial: THREE.ShaderMaterial;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  applyTheme: (theme: SkyTheme, scene: THREE.Scene) => void;
  setSurvivalVisuals: (enabled: boolean) => void;
  resetSurvivalEntities: () => void;
  updateWorld: (dt: number, elapsed: number) => void;
  resetRings: () => void;
  dispose: () => void;
}

const SKY_THEMES: Record<
  SkyTheme,
  {
    topColor: number;
    horizonColor: number;
    bottomColor: number;
    fogColor: number;
    fogDensity: number;
    sunColor: number;
    sunIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    sunDir: [number, number, number];
    cloudColor: number;
  }
> = {
  day: {
    topColor: 0x1648b8,
    horizonColor: 0xbae6fd,
    bottomColor: 0x7dd3fc,
    fogColor: 0xaedcf7,
    fogDensity: 0.00028,
    sunColor: 0xfff5e0,
    sunIntensity: 1.55,
    hemiSky: 0xa5d8ff,
    hemiGround: 0x2b3648,
    hemiIntensity: 0.72,
    sunDir: [160, 210, 120],
    cloudColor: 0xf8fafc,
  },
  sunset: {
    topColor: 0x1e1648,
    horizonColor: 0xfb923c,
    bottomColor: 0x7c2d12,
    fogColor: 0xd97a54,
    fogDensity: 0.00036,
    sunColor: 0xffb36b,
    sunIntensity: 1.45,
    hemiSky: 0xfdba74,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.68,
    sunDir: [-190, 68, -140],
    cloudColor: 0xfed7aa,
  },
  night: {
    topColor: 0x03060f,
    horizonColor: 0x0e254a,
    bottomColor: 0x050a14,
    fogColor: 0x0a172e,
    fogDensity: 0.0004,
    sunColor: 0x93c5fd,
    sunIntensity: 1.15,
    hemiSky: 0x38bdf8,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.58,
    sunDir: [-110, 180, 90],
    cloudColor: 0x1e293b,
  },
};

export function buildFreeRoamWorld(
  scene: THREE.Scene,
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
  callbacks?: { onTrafficCrash?: (pos: THREE.Vector3) => void }
): WorldHandles {
  const root = new THREE.Group();
  scene.add(root);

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

  // 1. Procedural SkyDome Shader
  const skyGeo = trackGeo(new THREE.SphereGeometry(4300, 36, 24));
  const skyMaterial = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(SKY_THEMES.day.topColor) },
        horizonColor: { value: new THREE.Color(SKY_THEMES.day.horizonColor) },
        bottomColor: { value: new THREE.Color(SKY_THEMES.day.bottomColor) },
        sunDir: { value: new THREE.Vector3(...SKY_THEMES.day.sunDir).normalize() },
        sunColor: { value: new THREE.Color(SKY_THEMES.day.sunColor) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;
          vec3 col = h >= 0.0
            ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.52))
            : mix(horizonColor, bottomColor, pow(clamp(-h, 0.0, 1.0), 0.7));
          float sunDot = max(dot(dir, normalize(sunDir)), 0.0);
          col += sunColor * pow(sunDot, 220.0) * 1.1;
          col += sunColor * pow(sunDot, 18.0) * 0.22;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  root.add(new THREE.Mesh(skyGeo, skyMaterial));

  // 2. Studio-Balanced Outdoor Lighting (Glare-Free)
  const hemiLight = new THREE.HemisphereLight(0xa5d8ff, 0x2b3648, 0.72);
  hemiLight.position.set(0, 200, 0);
  root.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff5e0, 1.55);
  sunLight.position.set(160, 210, 120);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 520;
  const d = 115;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  root.add(sunLight);
  root.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.45);
  rimLight.position.set(-140, 95, -140);
  root.add(rimLight);

  // 3. Displaced 4000x4000m Terrain Mesh
  const segs = 210;
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cCity = new THREE.Color(0x222936);
  const cSand = new THREE.Color(0xd1bc8e);
  const cGrass = new THREE.Color(0x2a6643);
  const cHighGrass = new THREE.Color(0x467948);
  const cRock = new THREE.Color(0x4b5668);
  const cPeak = new THREE.Color(0x94a3b8);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = groundHeightAt(vx, vz);
    posAttr.setY(i, vy);

    const dist = Math.hypot(vx, vz);
    if (dist < 395) {
      tmpColor.copy(cCity);
    } else if (vy < WATER_LEVEL + 2.5) {
      tmpColor.copy(cSand);
    } else if (vy < 24) {
      tmpColor.copy(cGrass).lerp(cHighGrass, Math.max(0, vy / 24));
    } else if (vy < 62) {
      tmpColor.copy(cHighGrass).lerp(cRock, (vy - 24) / 38);
    } else {
      tmpColor.copy(cRock).lerp(cPeak, Math.min(1, (vy - 62) / 70));
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.terrainColor,
      bumpMap: textures.terrainBump,
      bumpScale: 0.45,
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // 4. Coastal Ocean Water Surface
  const waterGeo = trackGeo(new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x075985,
      roughness: 0.1,
      metalness: 0.45,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.88,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  root.add(waterMesh);

  // 5. Central Runway, Cross Boulevard & Ring Highway
  const runwayMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.runway,
      roughness: 0.68,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const mainRunway = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(40, 480)),
    runwayMat
  );
  mainRunway.rotation.x = -Math.PI / 2;
  mainRunway.position.y = 0.05;
  mainRunway.receiveShadow = true;
  root.add(mainRunway);

  const crossMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b2230,
      roughness: 0.74,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const crossRoad = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(480, 28)),
    crossMat
  );
  crossRoad.rotation.x = -Math.PI / 2;
  crossRoad.position.y = 0.035;
  crossRoad.receiveShadow = true;
  root.add(crossRoad);

  const ringRoad = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(208, 240, 84)),
    crossMat
  );
  ringRoad.rotation.x = -Math.PI / 2;
  ringRoad.position.y = 0.04;
  ringRoad.receiveShadow = true;
  root.add(ringRoad);

  // Ring Road Dashed Lane Divider
  const laneMarkerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const ringLane = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(223.7, 224.3, 84)),
    laneMarkerMat
  );
  ringLane.rotation.x = -Math.PI / 2;
  ringLane.position.y = 0.055;
  root.add(ringLane);

  // Runway Edge Guide Beacons
  const beaconCount = 40;
  const beaconGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.38, 0.45, 8));
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 3.0,
      roughness: 0.2,
    })
  );
  const runwayBeacons = new THREE.InstancedMesh(beaconGeo, beaconMat, beaconCount);
  const dummy = new THREE.Object3D();
  let bIdx = 0;
  for (let i = 0; i < 20; i++) {
    const z = -228 + i * 24;
    for (const sx of [-21, 21]) {
      dummy.position.set(sx, 0.22, z);
      dummy.scale.setScalar(1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      runwayBeacons.setMatrixAt(bIdx++, dummy.matrix);
    }
  }
  runwayBeacons.instanceMatrix.needsUpdate = true;
  runwayBeacons.computeBoundingSphere();
  root.add(runwayBeacons);

  // 6. Symmetrical Arched Aero Launch Bridges
  const bridgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.48,
      metalness: 0.42,
    })
  );
  const railMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    })
  );
  for (const r of RAMP_DEFS) {
    const halfLen = r.length * 0.5;
    const archShape = new THREE.Shape();
    archShape.moveTo(-halfLen, 0);
    archShape.quadraticCurveTo(0, r.height * 1.45, halfLen, 0);
    archShape.lineTo(halfLen - 4.0, 0);
    archShape.quadraticCurveTo(0, Math.max(0, r.height * 1.45 - 1.8), -halfLen + 4.0, 0);
    archShape.closePath();

    const archGeo = trackGeo(
      new THREE.ExtrudeGeometry(archShape, {
        depth: r.width,
        bevelEnabled: true,
        bevelThickness: 0.15,
        bevelSize: 0.15,
        bevelSegments: 2,
      })
    );
    archGeo.translate(0, 0, -r.width * 0.5);
    archGeo.rotateY(Math.PI / 2);

    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(r.x, 0, r.z);
    bridgeGroup.rotation.y = r.yaw;

    const archMesh = new THREE.Mesh(archGeo, bridgeMat);
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    bridgeGroup.add(archMesh);

    for (const sx of [-r.width * 0.5 + 0.2, r.width * 0.5 - 0.2]) {
      const strip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 0.24, r.length * 0.52)),
        railMat
      );
      strip.position.set(sx, r.height * 0.42, halfLen * 0.48);
      strip.rotation.x = -0.35;
      bridgeGroup.add(strip);
    }

    root.add(bridgeGroup);
  }

  // 6b. Colossal 20x Sky City ("Osmon Shahri") Mega-Deck, Thrusters, Roads & 2 Driveable Sky Viaducts
  const skyDeckGroup = new THREE.Group();
  const skyDeckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2636,
      roughness: 0.72,
      metalness: 0.25,
    })
  );
  const skyHullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.52,
      metalness: 0.55,
    })
  );
  const skyEnergyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    })
  );
  const skyLawnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f5c3a,
      roughness: 0.88,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  // Main Floating Metropolis Deck (radius 860m -> >20x bigger sky city!)
  const skyTopSlab = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(SKY_CITY_RADIUS, SKY_CITY_RADIUS * 0.96, 8, 64)),
    skyDeckMat
  );
  skyTopSlab.position.y = SKY_CITY_Y - 4.0;
  skyTopSlab.receiveShadow = true;
  skyDeckGroup.add(skyTopSlab);

  // Tapered Structural Under-Hull & Outer Glowing Energy Rim
  const skyUnderCone = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(SKY_CITY_RADIUS * 0.94, 140, 42, 32)),
    skyHullMat
  );
  skyUnderCone.position.y = SKY_CITY_Y - 29;
  skyDeckGroup.add(skyUnderCone);

  const skyOuterGlowRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(SKY_CITY_RADIUS + 2, 1.8, 10, 96)),
    skyEnergyMat
  );
  skyOuterGlowRing.rotation.x = Math.PI / 2;
  skyOuterGlowRing.position.y = SKY_CITY_Y - 0.5;
  skyDeckGroup.add(skyOuterGlowRing);

  // 8 Giant Underside Anti-Gravity Thruster Rings
  const thrusterRingGeo = trackGeo(new THREE.TorusGeometry(46, 3.2, 10, 32));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ring = new THREE.Mesh(thrusterRingGeo, skyEnergyMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(Math.cos(a) * 520, SKY_CITY_Y - 16, Math.sin(a) * 520);
    skyDeckGroup.add(ring);
  }

  // North & South Viaduct Gate Aprons
  for (const sz of [-1, 1]) {
    const apron = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(110, 8, 48)),
      skyDeckMat
    );
    apron.position.set(0, SKY_CITY_Y - 4.0, sz * (SKY_CITY_RADIUS - 2));
    apron.receiveShadow = true;
    skyDeckGroup.add(apron);
  }

  // Sky City Green Parks + Wide Cross Boulevards + 3 Concentric Ring Highways
  const skyParkSurface = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(52, SKY_CITY_RADIUS - 32, 72)),
    skyLawnMat
  );
  skyParkSurface.rotation.x = -Math.PI / 2;
  skyParkSurface.position.y = SKY_CITY_Y + 0.025;
  skyParkSurface.receiveShadow = true;
  skyDeckGroup.add(skyParkSurface);

  const skyRoadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161d2b,
      roughness: 0.72,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const skyNsBlvd = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(36, SKY_CITY_RADIUS * 2 + 12)),
    skyRoadMat
  );
  skyNsBlvd.rotation.x = -Math.PI / 2;
  skyNsBlvd.position.y = SKY_CITY_Y + 0.05;
  skyNsBlvd.receiveShadow = true;
  const skyEwBlvd = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(SKY_CITY_RADIUS * 2 - 24, 36)),
    skyRoadMat
  );
  skyEwBlvd.rotation.x = -Math.PI / 2;
  skyEwBlvd.position.y = SKY_CITY_Y + 0.052;
  skyEwBlvd.receiveShadow = true;
  skyDeckGroup.add(skyNsBlvd, skyEwBlvd);

  for (const skyR of [280, 520, 760]) {
    const rRoad = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(skyR - 16, skyR + 16, 84)),
      skyRoadMat
    );
    rRoad.rotation.x = -Math.PI / 2;
    rRoad.position.y = SKY_CITY_Y + 0.058;
    rRoad.receiveShadow = true;
    const rLine = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(skyR - 0.35, skyR + 0.35, 84)),
      laneMarkerMat
    );
    rLine.rotation.x = -Math.PI / 2;
    rLine.position.y = SKY_CITY_Y + 0.072;
    skyDeckGroup.add(rRoad, rLine);
  }

  // Grand Sky Viaducts (Driveable elevated sky-highways from ground to y=128)
  for (const v of SKY_VIADUCT_DEFS) {
    const dz = v.zEnd - v.zStart;
    const horizLen = Math.abs(dz);
    const rampLen = Math.hypot(horizLen, SKY_CITY_Y);
    const slopeAngle = Math.atan2(SKY_CITY_Y, horizLen);
    const midZ = (v.zStart + v.zEnd) * 0.5;
    const dirSign = dz < 0 ? 1 : -1;

    const vGroup = new THREE.Group();
    vGroup.position.set(v.x, SKY_CITY_Y * 0.5 - 0.65, midZ);
    vGroup.rotation.x = dirSign * slopeAngle;

    const roadSlab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(v.width, 1.3, rampLen)),
      bridgeMat
    );
    roadSlab.receiveShadow = true;
    roadSlab.castShadow = true;
    vGroup.add(roadSlab);

    for (const sx of [-v.width * 0.5 + 0.45, v.width * 0.5 - 0.45]) {
      const curb = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.55, 0.9, rampLen)),
        railMat
      );
      curb.position.set(sx, 0.9, 0);
      vGroup.add(curb);
    }
    skyDeckGroup.add(vGroup);

    // Structural Support Pylons beneath Viaduct
    for (const frac of [0.35, 0.68, 0.92]) {
      const pz = v.zStart + dz * frac;
      const py = SKY_CITY_Y * frac - 0.8;
      if (py > 4) {
        const pylon = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(1.4, 2.2, py, 10)),
          skyHullMat
        );
        pylon.position.set(v.x, py * 0.5, pz);
        skyDeckGroup.add(pylon);
      }
    }
  }
  root.add(skyDeckGroup);

  // 7. Realistic Modern Architectural Skyscrapers (Ground + 20x Sky City)
  const ALL_BUILDINGS = [...BUILDING_DEFS, ...SKY_BUILDING_DEFS];
  const bldGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  bldGeo.translate(0, 0.5, 0);

  const glassFacadeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.buildingFacade,
      bumpMap: textures.buildingBump,
      bumpScale: 0.28,
      roughness: 0.28,
      metalness: 0.56,
      clearcoat: 0.45,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.85,
    })
  );

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4454,
      roughness: 0.85,
      metalness: 0.08,
    })
  );

  const hvacMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.65,
      metalness: 0.35,
    })
  );

  const beaconRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 3.0,
      roughness: 0.2,
    })
  );

  const totalTowers = ALL_BUILDINGS.length;
  const podiumInst = new THREE.InstancedMesh(bldGeo, concreteMat, totalTowers);
  const bldInst = new THREE.InstancedMesh(bldGeo, glassFacadeMat, totalTowers);
  const towerCrownInst = new THREE.InstancedMesh(bldGeo, glassFacadeMat, totalTowers);
  const parapetInst = new THREE.InstancedMesh(bldGeo, concreteMat, totalTowers);
  const hvacInst = new THREE.InstancedMesh(bldGeo, hvacMat, totalTowers);

  podiumInst.castShadow = true;
  podiumInst.receiveShadow = true;
  bldInst.castShadow = true;
  bldInst.receiveShadow = true;
  towerCrownInst.castShadow = true;
  towerCrownInst.receiveShadow = true;

  const helipadBuildings = ALL_BUILDINGS.filter((b) => b.hasHelipad);
  const padGeo = trackGeo(new THREE.CylinderGeometry(6.8, 7.1, 0.45, 24));
  const padMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.helipad,
      roughness: 0.78,
      metalness: 0.08,
    })
  );
  const padInst = new THREE.InstancedMesh(
    padGeo,
    padMat,
    Math.max(1, helipadBuildings.length)
  );

  const spireBuildings = ALL_BUILDINGS.filter((b) => b.hasSpire);
  const spireGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.32, 16, 8));
  spireGeo.translate(0, 8, 0);
  const spireInst = new THREE.InstancedMesh(
    spireGeo,
    hvacMat,
    Math.max(1, spireBuildings.length)
  );
  const spireLightGeo = trackGeo(new THREE.SphereGeometry(0.42, 8, 8));
  const spireLightInst = new THREE.InstancedMesh(
    spireLightGeo,
    beaconRedMat,
    Math.max(1, spireBuildings.length)
  );

  const tintColor = new THREE.Color();
  ALL_BUILDINGS.forEach((b, idx) => {
    const podiumH = 8.5;
    const lowerH = b.height * 0.72;
    const upperH = b.height * 0.28;
    const upperW = b.width * b.tierRatio;
    const upperD = b.depth * b.tierRatio;
    const baseY = b.y;

    // Stone/concrete lobby podium
    dummy.position.set(b.x, baseY, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(b.width * 1.1, podiumH, b.depth * 1.1);
    dummy.updateMatrix();
    podiumInst.setMatrixAt(idx, dummy.matrix);

    // Main architectural glass tower
    dummy.position.set(b.x, baseY + podiumH, b.z);
    dummy.scale.set(b.width, Math.max(8, lowerH - podiumH), b.depth);
    dummy.updateMatrix();
    bldInst.setMatrixAt(idx, dummy.matrix);

    // Upper setback architectural crown
    dummy.position.set(b.x, baseY + lowerH, b.z);
    dummy.scale.set(upperW, upperH, upperD);
    dummy.updateMatrix();
    towerCrownInst.setMatrixAt(idx, dummy.matrix);

    // Concrete rooftop parapet cap
    dummy.position.set(b.x, baseY + b.height, b.z);
    dummy.scale.set(upperW * 1.03, 1.1, upperD * 1.03);
    dummy.updateMatrix();
    parapetInst.setMatrixAt(idx, dummy.matrix);

    // Rooftop HVAC mechanical unit
    dummy.position.set(b.x + upperW * 0.14, baseY + b.height + 1.1, b.z - upperD * 0.12);
    dummy.scale.set(upperW * 0.36, 2.8, upperD * 0.34);
    dummy.updateMatrix();
    hvacInst.setMatrixAt(idx, dummy.matrix);

    tintColor.setRGB(b.tint * 0.9, b.tint * 0.95, b.tint);
    bldInst.setColorAt(idx, tintColor);
    towerCrownInst.setColorAt(idx, tintColor);
  });

  podiumInst.instanceMatrix.needsUpdate = true;
  bldInst.instanceMatrix.needsUpdate = true;
  towerCrownInst.instanceMatrix.needsUpdate = true;
  parapetInst.instanceMatrix.needsUpdate = true;
  hvacInst.instanceMatrix.needsUpdate = true;
  if (bldInst.instanceColor) bldInst.instanceColor.needsUpdate = true;
  if (towerCrownInst.instanceColor) towerCrownInst.instanceColor.needsUpdate = true;

  podiumInst.computeBoundingSphere();
  bldInst.computeBoundingSphere();
  towerCrownInst.computeBoundingSphere();
  parapetInst.computeBoundingSphere();
  hvacInst.computeBoundingSphere();
  root.add(podiumInst, bldInst, towerCrownInst, parapetInst, hvacInst);

  helipadBuildings.forEach((b, idx) => {
    dummy.position.set(b.x, b.y + b.height + 1.25, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    padInst.setMatrixAt(idx, dummy.matrix);
  });
  padInst.instanceMatrix.needsUpdate = true;
  padInst.computeBoundingSphere();
  root.add(padInst);

  spireBuildings.forEach((b, idx) => {
    dummy.position.set(b.x, b.y + b.height + 1.1, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    spireInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(b.x, b.y + b.height + 17.2, b.z);
    dummy.updateMatrix();
    spireLightInst.setMatrixAt(idx, dummy.matrix);
  });
  spireInst.instanceMatrix.needsUpdate = true;
  spireLightInst.instanceMatrix.needsUpdate = true;
  spireInst.computeBoundingSphere();
  spireLightInst.computeBoundingSphere();
  root.add(spireInst, spireLightInst);

  // 8. Multi-Class AI Traffic Vehicles (Lacetti, Cobalt, Gentra, Spart, SUV, Cyber, Cargo Truck & Flying Aero-Taxi)
  const trafficCars: TrafficCar[] = [];
  const carColors = [
    0xd8dfe8,
    0x7e8999,
    0x1e293b,
    0x991b1b,
    0x1d4099,
    0x475569,
    0x0f766e,
    0x334155,
  ];
  const trafficWheelGeo = trackGeo(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 14));
  trafficWheelGeo.rotateZ(Math.PI / 2);
  const trafficWheelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.88 })
  );
  const trafficGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x09111e,
      roughness: 0.12,
      metalness: 0.15,
      clearcoat: 0.7,
      envMapIntensity: 0.8,
    })
  );
  const trafficHeadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeef6ff,
      emissive: 0xfef3c7,
      emissiveIntensity: 1.1,
    })
  );
  const trafficTailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 1.3,
    })
  );
  const cargoBoxMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72, metalness: 0.12 })
  );
  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x171c26, roughness: 0.8, metalness: 0.15 })
  );
  const chromeTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 })
  );
  const chevyGoldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd4a437, roughness: 0.28, metalness: 0.82 })
  );

  type TrafficType =
    | 'lacetti'
    | 'cobalt'
    | 'gentra'
    | 'spark'
    | 'cyber'
    | 'suv'
    | 'truck'
    | 'aerotaxi';

  const sedanBodyGeo = trackGeo(new THREE.BoxGeometry(1.78, 0.56, 4.46));
  const sedanCabinGeo = trackGeo(new THREE.BoxGeometry(1.48, 0.48, 2.15));
  const cobaltBodyGeo = trackGeo(new THREE.BoxGeometry(1.80, 0.66, 4.44));
  const cobaltCabinGeo = trackGeo(new THREE.BoxGeometry(1.50, 0.50, 2.05));
  const sparkBodyGeo = trackGeo(new THREE.BoxGeometry(1.66, 0.60, 3.64));
  const sparkCabinGeo = trackGeo(new THREE.BoxGeometry(1.42, 0.52, 2.22));
  const coupeCabinGeo = trackGeo(new THREE.BoxGeometry(1.48, 0.42, 1.95));
  const bowtieTrafficGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.06, 0.04));

  const cyberBodyGeo = trackGeo(new THREE.BoxGeometry(2.08, 0.68, 4.9));
  const cyberRoofGeo = trackGeo(new THREE.CylinderGeometry(0.75, 1.15, 1.75, 4));
  cyberRoofGeo.rotateY(Math.PI / 4);
  cyberRoofGeo.scale(1.15, 0.52, 2.0);

  const suvBodyGeo = trackGeo(new THREE.BoxGeometry(2.04, 0.76, 4.65));
  const suvCabinGeo = trackGeo(new THREE.BoxGeometry(1.78, 0.62, 2.75));
  const suvRackGeo = trackGeo(new THREE.BoxGeometry(1.45, 0.06, 2.1));

  const truckCabGeo = trackGeo(new THREE.BoxGeometry(2.22, 1.48, 1.85));
  const truckBedGeo = trackGeo(new THREE.BoxGeometry(2.34, 1.88, 4.2));
  const truckChassisGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.35, 6.2));

  const aeroPodGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.62, 4.4));
  const aeroWingGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.08, 0.95));

  const trafficHeadGeo = trackGeo(new THREE.BoxGeometry(1.5, 0.08, 0.08));
  const streetLampGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.12, 0.08));
  const grilleTrafficGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.24, 0.06));

  const violatorBeaconGeo = trackGeo(new THREE.OctahedronGeometry(0.45, 0));

  const createTrafficCar = (
    id: number,
    angle: number,
    vehicleType: TrafficType,
    isFlying: boolean,
    layer: 'ground' | 'sky' | 'air',
    laneKind: 'ring' | 'cross_z' | 'cross_x' | 'air',
    orbitRadius: number,
    altitude: number,
    angularSpeed: number,
    laneCoord = 0,
    laneProgress = 0,
    laneSpeedMps = 0,
    reckless = false
  ): TrafficCar => {
    const grp = new THREE.Group();
    const paintMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color:
          vehicleType === 'cyber'
            ? 0x8a95a5
            : carColors[id % carColors.length],
        metalness: vehicleType === 'cyber' ? 0.85 : 0.48,
        roughness: vehicleType === 'cyber' ? 0.3 : 0.25,
        clearcoat: vehicleType === 'cyber' ? 0.35 : 0.82,
        envMapIntensity: 0.75,
      })
    );

    if (vehicleType === 'truck') {
      const chassis = new THREE.Mesh(truckChassisGeo, darkTrimMat);
      chassis.position.set(0, 0.52, 0.1);
      const cab = new THREE.Mesh(truckCabGeo, paintMat);
      cab.position.set(0, 1.32, -1.98);
      cab.castShadow = true;
      const windshield = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.96, 0.56, 0.12)),
        trafficGlassMat
      );
      windshield.position.set(0, 1.54, -2.88);
      const cargo = new THREE.Mesh(truckBedGeo, cargoBoxMat);
      cargo.position.set(0, 1.58, 1.15);
      cargo.castShadow = true;
      grp.add(chassis, cab, windshield, cargo);

      const hl = new THREE.Mesh(trafficHeadGeo, trafficHeadMat);
      hl.position.set(0, 0.82, -2.92);
      const tl = new THREE.Mesh(trafficHeadGeo, trafficTailMat);
      tl.position.set(0, 0.72, 3.26);
      grp.add(hl, tl);
    } else if (vehicleType === 'suv') {
      const body = new THREE.Mesh(suvBodyGeo, paintMat);
      body.position.y = 0.68;
      body.castShadow = true;
      const cabin = new THREE.Mesh(suvCabinGeo, trafficGlassMat);
      cabin.position.set(0, 1.28, 0.32);
      const roof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.66, 0.08, 2.55)),
        paintMat
      );
      roof.position.set(0, 1.6, 0.35);
      const rack = new THREE.Mesh(suvRackGeo, darkTrimMat);
      rack.position.set(0, 1.67, 0.38);
      grp.add(body, cabin, roof, rack);

      const hl = new THREE.Mesh(trafficHeadGeo, trafficHeadMat);
      hl.position.set(0, 0.72, -2.33);
      const tl = new THREE.Mesh(trafficHeadGeo, trafficTailMat);
      tl.position.set(0, 0.82, 2.33);
      grp.add(hl, tl);
    } else if (vehicleType === 'cyber') {
      const body = new THREE.Mesh(cyberBodyGeo, paintMat);
      body.position.y = 0.68;
      body.castShadow = true;
      const roof = new THREE.Mesh(cyberRoofGeo, trafficGlassMat);
      roof.position.set(0, 1.24, -0.15);
      const bed = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.75, 0.14, 1.55)),
        darkTrimMat
      );
      bed.position.set(0, 1.0, 1.48);
      grp.add(body, roof, bed);

      const hl = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.92, 0.07, 0.08)),
        trafficHeadMat
      );
      hl.position.set(0, 0.88, -2.46);
      const tl = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.92, 0.07, 0.08)),
        trafficTailMat
      );
      tl.position.set(0, 0.92, 2.46);
      grp.add(hl, tl);
    } else if (vehicleType === 'aerotaxi') {
      const pod = new THREE.Mesh(aeroPodGeo, paintMat);
      pod.position.y = 0.62;
      pod.castShadow = true;
      const dome = new THREE.Mesh(coupeCabinGeo, trafficGlassMat);
      dome.position.set(0, 1.08, 0.0);
      const wing = new THREE.Mesh(aeroWingGeo, darkTrimMat);
      wing.position.set(0, 0.56, 0.18);
      const thrusterStrip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.2, 0.06, 0.18)),
        trafficHeadMat
      );
      thrusterStrip.position.set(0, 0.48, 0.25);
      grp.add(pod, dome, wing, thrusterStrip);

      const hl = new THREE.Mesh(trafficHeadGeo, trafficHeadMat);
      hl.position.set(0, 0.64, -2.21);
      const tl = new THREE.Mesh(trafficHeadGeo, trafficTailMat);
      tl.position.set(0, 0.68, 2.21);
      grp.add(hl, tl);
    } else if (vehicleType === 'spark') {
      const body = new THREE.Mesh(sparkBodyGeo, paintMat);
      body.position.y = 0.56;
      body.castShadow = true;
      const cabin = new THREE.Mesh(sparkCabinGeo, trafficGlassMat);
      cabin.position.set(0, 1.12, 0.26);
      const roof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.36, 0.07, 2.08)),
        paintMat
      );
      roof.position.set(0, 1.4, 0.3);
      const grille = new THREE.Mesh(grilleTrafficGeo, darkTrimMat);
      grille.position.set(0, 0.44, -1.82);
      const emblem = new THREE.Mesh(bowtieTrafficGeo, chevyGoldMat);
      emblem.position.set(0, 0.52, -1.83);
      grp.add(body, cabin, roof, grille, emblem);

      for (const sx of [-0.58, 0.58]) {
        const hl = new THREE.Mesh(streetLampGeo, trafficHeadMat);
        hl.position.set(sx, 0.62, -1.8);
        const tl = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.16, 0.28, 0.08)),
          trafficTailMat
        );
        tl.position.set(sx, 0.72, 1.82);
        grp.add(hl, tl);
      }
    } else if (vehicleType === 'cobalt') {
      const body = new THREE.Mesh(cobaltBodyGeo, paintMat);
      body.position.y = 0.64;
      body.castShadow = true;
      const cabin = new THREE.Mesh(cobaltCabinGeo, trafficGlassMat);
      cabin.position.set(0, 1.18, 0.05);
      const roof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.42, 0.07, 1.68)),
        paintMat
      );
      roof.position.set(0, 1.44, 0.05);
      const grille = new THREE.Mesh(grilleTrafficGeo, chromeTrimMat);
      grille.position.set(0, 0.58, -2.22);
      const emblem = new THREE.Mesh(bowtieTrafficGeo, chevyGoldMat);
      emblem.position.set(0, 0.6, -2.24);
      grp.add(body, cabin, roof, grille, emblem);

      for (const sx of [-0.64, 0.64]) {
        const hl = new THREE.Mesh(streetLampGeo, trafficHeadMat);
        hl.position.set(sx, 0.68, -2.21);
        const tl = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.3, 0.2, 0.08)),
          trafficTailMat
        );
        tl.position.set(sx, 0.84, 2.21);
        grp.add(hl, tl);
      }
    } else {
      const body = new THREE.Mesh(sedanBodyGeo, paintMat);
      body.position.y = 0.56;
      body.castShadow = true;
      const cabin = new THREE.Mesh(sedanCabinGeo, trafficGlassMat);
      cabin.position.set(0, 1.08, 0.06);
      const roof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.4, 0.07, 1.72)),
        paintMat
      );
      roof.position.set(0, 1.34, 0.06);
      const grille = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.82, 0.18, 0.06)),
        vehicleType === 'gentra' ? chromeTrimMat : darkTrimMat
      );
      grille.position.set(0, 0.5, -2.23);
      const emblem = new THREE.Mesh(bowtieTrafficGeo, chevyGoldMat);
      emblem.position.set(0, 0.52, -2.25);
      grp.add(body, cabin, roof, grille, emblem);

      for (const sx of [-0.62, 0.62]) {
        const hl = new THREE.Mesh(streetLampGeo, trafficHeadMat);
        hl.position.set(sx, 0.56, -2.22);
        const tl = new THREE.Mesh(streetLampGeo, trafficTailMat);
        tl.position.set(sx, 0.74, 2.22);
        grp.add(hl, tl);
      }
    }

    const zWheel =
      vehicleType === 'truck'
        ? [-2.05, 1.95]
        : vehicleType === 'spark'
          ? [-1.22, 1.22]
          : [-1.4, 1.38];
    const xWheel =
      vehicleType === 'truck'
        ? 1.08
        : vehicleType === 'spark'
          ? 0.8
          : vehicleType === 'lacetti' || vehicleType === 'cobalt' || vehicleType === 'gentra'
            ? 0.86
            : 0.98;
    for (const wz of zWheel) {
      for (const wx of [-xWheel, xWheel]) {
        const w = new THREE.Mesh(trafficWheelGeo, trafficWheelMat);
        w.position.set(wx, 0.35, wz);
        if (isFlying) {
          w.rotation.z = Math.PI / 2;
        }
        grp.add(w);
      }
    }

    // Overhead Violator / Crash Alert Beacon (visible when car crashes or breaks a rule)
    const beaconMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xef4444,
        emissiveIntensity: 3.2,
        roughness: 0.2,
      })
    );
    const beaconMesh = new THREE.Mesh(violatorBeaconGeo, beaconMat);
    beaconMesh.position.set(0, 2.45, 0);
    beaconMesh.visible = false;
    grp.add(beaconMesh);

    const initX =
      laneKind === 'cross_z'
        ? laneCoord
        : laneKind === 'cross_x'
          ? laneProgress
          : Math.cos(angle) * orbitRadius;
    const initZ =
      laneKind === 'cross_z'
        ? laneProgress
        : laneKind === 'cross_x'
          ? laneCoord
          : Math.sin(angle) * orbitRadius;

    root.add(grp);
    return {
      id,
      group: grp,
      position: new THREE.Vector3(initX, altitude, initZ),
      velocity: new THREE.Vector3(),
      isFlying,
      layer,
      laneKind,
      orbitRadius,
      angle,
      angularSpeed,
      laneCoord,
      laneProgress,
      laneSpeedMps,
      altitude,
      yaw: 0,
      reckless,
      violatorReason: null,
      crashedTimer: 0,
      fineCooldown: 0,
      stoppedAtLight: false,
      beaconMesh,
      beaconMat,
      hitCooldown: 0,
      knockVel: new THREE.Vector3(),
    };
  };

  const groundTypes: TrafficType[] = [
    'lacetti',
    'cobalt',
    'gentra',
    'spark',
    'suv',
    'lacetti',
    'cobalt',
    'truck',
  ];
  // 14 ground vehicles on Ground Ring Boulevard
  for (let i = 0; i < 14; i++) {
    const outerLane = i % 2 === 0;
    const r = outerLane ? 232 : 216;
    const reckless = i % 4 === 0;
    const speed = (outerLane ? 0.115 : -0.13) * (reckless ? 1.38 : 1.0);
    const vType = groundTypes[i % groundTypes.length];
    trafficCars.push(
      createTrafficCar(
        trafficCars.length,
        (i / 14) * Math.PI * 2,
        vType,
        false,
        'ground',
        'ring',
        r,
        0.05,
        speed,
        0,
        0,
        0,
        reckless
      )
    );
  }

  // 22 Sky City Ring Highway vehicles across r=280, r=520, r=760 at y=SKY_CITY_Y
  const skyRings = [280, 520, 760];
  for (let i = 0; i < 22; i++) {
    const ringR = skyRings[i % skyRings.length];
    const outer = i % 2 === 0;
    const r = ringR + (outer ? 8 : -8);
    const reckless = i % 3 === 0;
    const baseOmega = (22 / r) * (outer ? 1 : -1) * (reckless ? 1.48 : 1.0);
    const vType = groundTypes[i % groundTypes.length];
    trafficCars.push(
      createTrafficCar(
        trafficCars.length,
        (i / 22) * Math.PI * 2,
        vType,
        false,
        'sky',
        'ring',
        r,
        SKY_CITY_Y + 0.05,
        baseOmega,
        0,
        0,
        0,
        reckless
      )
    );
  }

  // 8 Sky City Cross Boulevard vehicles (cross intersections so AI-vs-AI crashes happen naturally!)
  for (let i = 0; i < 8; i++) {
    const isZ = i % 2 === 0;
    const dir = i < 4 ? 1 : -1;
    const laneOffset = dir * 9;
    const prog = -650 + i * 175;
    const reckless = i % 2 === 1;
    const spd = dir * (reckless ? 34 : 22);
    trafficCars.push(
      createTrafficCar(
        trafficCars.length,
        0,
        groundTypes[(i + 2) % groundTypes.length],
        false,
        'sky',
        isZ ? 'cross_z' : 'cross_x',
        0,
        SKY_CITY_Y + 0.05,
        0,
        laneOffset,
        prog,
        spd,
        reckless
      )
    );
  }

  // 8 flying sky-cars cruising around Neo-City & Sky City airways
  const skyTypes: TrafficType[] = ['aerotaxi', 'cyber', 'cobalt', 'spark'];
  for (let i = 0; i < 8; i++) {
    const r = 180 + (i % 4) * 140;
    const alt = i < 4 ? 46 + i * 14 : SKY_CITY_Y + 42 + (i - 4) * 16;
    const speed = (i % 2 === 0 ? 1 : -1) * (0.12 + (i % 3) * 0.025);
    trafficCars.push(
      createTrafficCar(
        trafficCars.length,
        (i / 8) * Math.PI * 2,
        skyTypes[i % skyTypes.length],
        true,
        'air',
        'air',
        r,
        alt,
        speed
      )
    );
  }

  // 9. Floating Sky Islands
  const islandRockMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.86, metalness: 0.08 })
  );
  const islandGrassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x286f49, roughness: 0.82, metalness: 0.04 })
  );
  const crystalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.0,
      roughness: 0.12,
      metalness: 0.25,
      clearcoat: 1.0,
    })
  );

  for (const isl of SKY_ISLAND_DEFS) {
    const islGroup = new THREE.Group();
    islGroup.position.set(isl.x, isl.y, isl.z);

    const crag = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(isl.radius * 0.96, isl.radius * 0.85, 9)),
      islandRockMat
    );
    crag.rotation.x = Math.PI;
    crag.position.y = -isl.radius * 0.42 - 1.2;
    crag.castShadow = true;
    islGroup.add(crag);

    const deck = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isl.radius, isl.radius * 0.94, 2.4, 18)),
      islandGrassMat
    );
    deck.position.y = -1.2;
    deck.receiveShadow = true;
    deck.castShadow = true;
    islGroup.add(deck);

    const landingCircle = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(8, 10.8, 28)),
      crystalMat
    );
    landingCircle.rotation.x = -Math.PI / 2;
    landingCircle.position.y = 0.04;
    islGroup.add(landingCircle);

    const spire = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(3.8, 0)),
      crystalMat
    );
    spire.scale.set(0.7, 2.3, 0.7);
    spire.position.set(isl.radius * 0.62, 6.4, -isl.radius * 0.25);
    islGroup.add(spire);

    root.add(islGroup);
  }

  // 10. Atmospheric Volumetric Cloud Clusters
  const cloudCount = 85;
  const cloudGeo = trackGeo(new THREE.SphereGeometry(1, 10, 8));
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
  );
  const cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  cloudInst.frustumCulled = false;
  for (let i = 0; i < cloudCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rad = 260 + Math.random() * 1400;
    dummy.position.set(
      Math.cos(angle) * rad,
      135 + Math.random() * 95,
      Math.sin(angle) * rad
    );
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(28 + Math.random() * 44, 7 + Math.random() * 7, 18 + Math.random() * 28);
    dummy.updateMatrix();
    cloudInst.setMatrixAt(i, dummy.matrix);
  }
  cloudInst.instanceMatrix.needsUpdate = true;
  root.add(cloudInst);

  // 11. Instanced Composite Pine Trees
  const treeCount = 520;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.35, 0.55, 3.6, 6));
  trunkGeo.translate(0, 1.8, 0);
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92, metalness: 0.0 })
  );
  const crownGeo = trackGeo(new THREE.ConeGeometry(3.0, 9.5, 7));
  crownGeo.translate(0, 7.6, 0);
  const crownMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.02 })
  );

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  crownInst.castShadow = !isSoftwareGl;

  let placedTrees = 0;
  let attempts = 0;
  const treeColor = new THREE.Color();
  while (placedTrees < treeCount && attempts < 4000) {
    attempts++;
    const angle = Math.random() * Math.PI * 2;
    const radius = 435 + Math.random() * 1150;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const ty = groundHeightAt(tx, tz);
    if (ty < WATER_LEVEL + 2.5 || ty > 72) continue;

    const scale = 0.85 + Math.random() * 0.35;
    dummy.position.set(tx, ty - 0.15, tz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale * (0.9 + Math.random() * 0.25), scale);
    dummy.updateMatrix();

    trunkInst.setMatrixAt(placedTrees, dummy.matrix);
    crownInst.setMatrixAt(placedTrees, dummy.matrix);

    treeColor.setHSL(0.36 + (Math.random() - 0.5) * 0.06, 0.44, 0.22 + Math.random() * 0.1);
    crownInst.setColorAt(placedTrees, treeColor);
    placedTrees++;
  }
  trunkInst.count = placedTrees;
  crownInst.count = placedTrees;
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  root.add(trunkInst, crownInst);

  // 12. Instanced Boulders
  const rockCount = 220;
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(2.4, 0));
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.05 })
  );
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  let placedRocks = 0;
  for (let i = 0; i < 900 && placedRocks < rockCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 425 + Math.random() * 1350;
    const rx = Math.cos(angle) * radius;
    const rz = Math.sin(angle) * radius;
    const ry = groundHeightAt(rx, rz);
    if (ry < WATER_LEVEL - 1) continue;

    dummy.position.set(rx, ry + 0.4, rz);
    dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    dummy.scale.set(
      0.7 + Math.random() * 1.4,
      0.5 + Math.random() * 0.9,
      0.7 + Math.random() * 1.4
    );
    dummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, dummy.matrix);
    const g = 0.35 + Math.random() * 0.2;
    tintColor.setRGB(g, g * 1.02, g * 1.08);
    rockInst.setColorAt(placedRocks, tintColor);
    placedRocks++;
  }
  rockInst.count = placedRocks;
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  root.add(rockInst);

  // 12b. Thick, Lush 3D Instanced Grass Lawns ("qalin maysazorlar")
  // Build a 3-blade crossed grass tuft cluster with dark base -> bright tip vertex gradient
  const bladePositions: number[] = [];
  const bladeColors: number[] = [];
  const bladeNormals: number[] = [];
  const bladeIndices: number[] = [];
  const grassTipColor = new THREE.Color(0x52b358);
  const grassBaseColor = new THREE.Color(0x1b4729);
  for (let b = 0; b < 3; b++) {
    const ang = (b / 3) * Math.PI;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const bw = 0.28;
    const bh = 1.35 + (b % 2) * 0.25;
    const tilt = 0.16;
    const baseIdx = b * 5;
    // 2 lower + 2 mid + 1 tip vertex for curved grass blade
    bladePositions.push(
      -bw * cosA, 0, -bw * sinA,
      bw * cosA, 0, bw * sinA,
      -bw * 0.55 * cosA + tilt * sinA, bh * 0.52, -bw * 0.55 * sinA - tilt * cosA,
      bw * 0.55 * cosA + tilt * sinA, bh * 0.52, bw * 0.55 * sinA - tilt * cosA,
      tilt * 2.1 * sinA, bh, -tilt * 2.1 * cosA
    );
    for (let k = 0; k < 5; k++) {
      bladeNormals.push(0, 1, 0);
      const t = k < 2 ? 0 : k < 4 ? 0.55 : 1.0;
      tmpColor.copy(grassBaseColor).lerp(grassTipColor, t);
      bladeColors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
    bladeIndices.push(
      baseIdx + 0, baseIdx + 1, baseIdx + 2,
      baseIdx + 1, baseIdx + 3, baseIdx + 2,
      baseIdx + 2, baseIdx + 3, baseIdx + 4
    );
  }
  const grassTuftGeo = trackGeo(new THREE.BufferGeometry());
  grassTuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(bladePositions, 3));
  grassTuftGeo.setAttribute('normal', new THREE.Float32BufferAttribute(bladeNormals, 3));
  grassTuftGeo.setAttribute('color', new THREE.Float32BufferAttribute(bladeColors, 3));
  grassTuftGeo.setIndex(bladeIndices);

  const grassUniforms = { uTime: { value: 0 } };
  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.vertexShader =
      'uniform float uTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float sway = sin(uTime * 2.1 + instanceMatrix[3][0] * 0.12 + instanceMatrix[3][2] * 0.12) * 0.16 * max(0.0, position.y);
        transformed.x += sway;
        transformed.z += sway * 0.6;
        `
      );
  };

  const grassCount = isSoftwareGl ? 6800 : 14000;
  const grassInst = new THREE.InstancedMesh(grassTuftGeo, grassMat, grassCount);
  grassInst.receiveShadow = true;

  // Also add lush green lawn ground patches inside the city park quadrants
  const lawnPatchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x265c3a,
      roughness: 0.9,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const lawnRingGeo = trackGeo(new THREE.RingGeometry(46, 206, 64));
  lawnRingGeo.rotateX(-Math.PI / 2);
  const cityParkBase = new THREE.Mesh(lawnRingGeo, lawnPatchMat);
  cityParkBase.position.y = 0.015;
  cityParkBase.receiveShadow = true;
  root.add(cityParkBase);

  let placedGrass = 0;
  let grassTries = 0;
  while (placedGrass < grassCount && grassTries < grassCount * 4) {
    grassTries++;
    const inCityPark = placedGrass < grassCount * 0.42;
    let gx: number;
    let gz: number;
    if (inCityPark) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 32 + Math.random() * 355;
      gx = Math.cos(ang) * rad;
      gz = Math.sin(ang) * rad;
      // Avoid main runway, cross road, ring boulevard & bridge ramps
      if (Math.abs(gx) < 25 && Math.abs(gz) < 250) continue;
      if (Math.abs(gz) < 19 && Math.abs(gx) < 250) continue;
      const rDist = Math.hypot(gx, gz);
      if (rDist > 205 && rDist < 243) continue;
      let nearBld = false;
      for (let k = 0; k < BUILDING_DEFS.length; k++) {
        const b = BUILDING_DEFS[k];
        if (Math.abs(gx - b.x) < b.width * 0.65 && Math.abs(gz - b.z) < b.depth * 0.65) {
          nearBld = true;
          break;
        }
      }
      if (nearBld) continue;
    } else {
      const ang = Math.random() * Math.PI * 2;
      const rad = 395 + Math.random() * 780;
      gx = Math.cos(ang) * rad;
      gz = Math.sin(ang) * rad;
    }

    const gy = groundHeightAt(gx, gz);
    if (gy < WATER_LEVEL + 2.2 || gy > 46) continue;

    const gScale = 0.85 + Math.random() * 0.95;
    dummy.position.set(gx, gy - 0.05, gz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(gScale * 1.15, gScale * (0.85 + Math.random() * 0.55), gScale * 1.15);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);
    placedGrass++;
  }
  grassInst.count = placedGrass;
  grassInst.instanceMatrix.needsUpdate = true;
  grassInst.computeBoundingSphere();
  root.add(grassInst);

  // 13. 20 Collectible Sky Ring Gates
  const outerRingGeo = trackGeo(new THREE.TorusGeometry(1, 0.08, 12, 36));
  const innerRingGeo = trackGeo(new THREE.TorusGeometry(0.84, 0.036, 8, 32));
  const outerRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.88,
      roughness: 0.2,
    })
  );

  const ringGates: RingGateInstance[] = RING_GATE_DEFS.map((def) => {
    const group = new THREE.Group();
    group.position.set(def.x, def.y, def.z);
    group.rotation.set(def.pitch, def.yaw, 0);
    group.scale.setScalar(def.radius);

    group.add(new THREE.Mesh(outerRingGeo, outerRingMat));

    const innerRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 3.0,
        roughness: 0.18,
      })
    );
    group.add(new THREE.Mesh(innerRingGeo, innerRingMat));

    root.add(group);
    return {
      id: def.id,
      position: new THREE.Vector3(def.x, def.y, def.z),
      radius: def.radius,
      group,
      innerRingMat,
      collected: false,
    };
  });

  // 14. Survival Supply Beacons (8 Fuel Cells + 8 Repair Kits across runway, roads, rooftops & sky islands)
  const supplyPickups: SupplyPickup[] = [];
  const fuelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.4,
    })
  );
  const repairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.4,
    })
  );
  const pickupRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.8,
      roughness: 0.2,
    })
  );
  const fuelCoreGeo = trackGeo(new THREE.OctahedronGeometry(1.45, 0));
  const repairCrossA = trackGeo(new THREE.BoxGeometry(2.3, 0.72, 0.72));
  const repairCrossB = trackGeo(new THREE.BoxGeometry(0.72, 2.3, 0.72));
  const haloRingGeo = trackGeo(new THREE.TorusGeometry(2.3, 0.14, 8, 24));

  const pickupLocations: Array<{ x: number; y: number; z: number; kind: 'fuel' | 'repair' }> = [
    { x: 0, y: 2.6, z: -90, kind: 'fuel' },
    { x: 0, y: 2.6, z: 35, kind: 'repair' },
    { x: 165, y: 2.6, z: 145, kind: 'fuel' },
    { x: -165, y: 2.6, z: -145, kind: 'repair' },
    { x: 224, y: 3.0, z: 0, kind: 'fuel' },
    { x: -224, y: 3.0, z: 0, kind: 'repair' },
    { x: 0, y: 12.0, z: -215, kind: 'fuel' },
    { x: 0, y: 12.0, z: 215, kind: 'repair' },
    { x: 0, y: 82, z: -540, kind: 'fuel' },
    { x: 460, y: 116, z: -290, kind: 'repair' },
    { x: -490, y: 99, z: -250, kind: 'fuel' },
    { x: 520, y: 142, z: 420, kind: 'repair' },
    { x: 120, y: 46, z: -280, kind: 'fuel' },
    { x: -210, y: 52, z: 260, kind: 'repair' },
    { x: 320, y: 38, z: -40, kind: 'fuel' },
    { x: -340, y: 42, z: 40, kind: 'repair' },
  ];

  pickupLocations.forEach((loc, idx) => {
    const grp = new THREE.Group();
    grp.position.set(loc.x, loc.y, loc.z);
    if (loc.kind === 'fuel') {
      grp.add(new THREE.Mesh(fuelCoreGeo, fuelMat));
    } else {
      grp.add(new THREE.Mesh(repairCrossA, repairMat));
      grp.add(new THREE.Mesh(repairCrossB, repairMat));
    }
    const halo = new THREE.Mesh(haloRingGeo, pickupRingMat);
    halo.rotation.x = Math.PI / 2;
    grp.add(halo);
    root.add(grp);

    supplyPickups.push({
      id: idx,
      kind: loc.kind,
      position: new THREE.Vector3(loc.x, loc.y, loc.z),
      baseY: loc.y,
      group: grp,
      collected: false,
      respawnTimer: 0,
    });
  });

  // 15. YPX Police Patrol Cars (3 Ground + 4 Sky City patrols)
  const policeCars: PolicePatrolCar[] = [];
  const policeWhiteMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      metalness: 0.35,
      roughness: 0.25,
      clearcoat: 0.85,
      envMapIntensity: 0.8,
    })
  );
  const policeNavyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f2557,
      metalness: 0.45,
      roughness: 0.28,
      clearcoat: 0.7,
    })
  );

  const policeConfigs: Array<{
    angle: number;
    radius: number;
    speed: number;
    y: number;
    layer: 'ground' | 'sky';
  }> = [
    { angle: 0.5, radius: 224, speed: 0.14, y: 0.05, layer: 'ground' },
    { angle: 2.6, radius: 224, speed: -0.13, y: 0.05, layer: 'ground' },
    { angle: 4.5, radius: 145, speed: 0.17, y: 0.05, layer: 'ground' },
    { angle: 0.4, radius: 280, speed: 0.12, y: SKY_CITY_Y + 0.05, layer: 'sky' },
    { angle: 2.1, radius: 520, speed: -0.09, y: SKY_CITY_Y + 0.05, layer: 'sky' },
    { angle: 3.9, radius: 520, speed: 0.095, y: SKY_CITY_Y + 0.05, layer: 'sky' },
    { angle: 5.4, radius: 760, speed: -0.07, y: SKY_CITY_Y + 0.05, layer: 'sky' },
  ];

  policeConfigs.forEach((cfg, idx) => {
    const grp = new THREE.Group();
    const px = Math.cos(cfg.angle) * cfg.radius;
    const pz = Math.sin(cfg.angle) * cfg.radius;
    grp.position.set(px, cfg.y, pz);

    const lowerBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.84, 0.56, 4.48)),
      policeWhiteMat
    );
    lowerBody.position.y = 0.56;
    lowerBody.castShadow = true;
    grp.add(lowerBody);

    const sideStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.87, 0.22, 1.85)),
      policeNavyMat
    );
    sideStripe.position.set(0, 0.58, 0.02);
    grp.add(sideStripe);

    const hoodStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.5, 0.04, 1.1)),
      policeNavyMat
    );
    hoodStripe.position.set(0, 0.85, -1.42);
    grp.add(hoodStripe);

    const cabin = new THREE.Mesh(sedanCabinGeo, trafficGlassMat);
    cabin.position.set(0, 1.09, 0.06);
    grp.add(cabin);

    const roof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.42, 0.08, 1.72)),
      policeWhiteMat
    );
    roof.position.set(0, 1.35, 0.06);
    grp.add(roof);

    const grille = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.84, 0.2, 0.06)),
      chromeTrimMat
    );
    grille.position.set(0, 0.5, -2.25);
    const emblem = new THREE.Mesh(bowtieTrafficGeo, chevyGoldMat);
    emblem.position.set(0, 0.52, -2.27);
    grp.add(grille, emblem);

    for (const sx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(streetLampGeo, trafficHeadMat);
      hl.position.set(sx, 0.58, -2.24);
      const tl = new THREE.Mesh(streetLampGeo, trafficTailMat);
      tl.position.set(sx, 0.74, 2.24);
      grp.add(hl, tl);
    }

    const redMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.4,
        roughness: 0.2,
      })
    );
    const blueMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x2563eb,
        emissiveIntensity: 0.4,
        roughness: 0.2,
      })
    );
    const barBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.12, 0.06, 0.28)),
      darkTrimMat
    );
    barBase.position.set(0, 1.42, 0.05);
    const redBeacon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.24)),
      redMat
    );
    redBeacon.position.set(-0.28, 1.48, 0.05);
    const blueBeacon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.24)),
      blueMat
    );
    blueBeacon.position.set(0.28, 1.48, 0.05);
    grp.add(barBase, redBeacon, blueBeacon);

    for (const wz of [-1.4, 1.38]) {
      for (const wx of [-0.88, 0.88]) {
        const w = new THREE.Mesh(trafficWheelGeo, trafficWheelMat);
        w.position.set(wx, 0.35, wz);
        grp.add(w);
      }
    }

    root.add(grp);
    policeCars.push({
      id: idx,
      layer: cfg.layer,
      group: grp,
      position: new THREE.Vector3(px, cfg.y, pz),
      velocity: new THREE.Vector3(),
      yaw: -cfg.angle + (cfg.speed > 0 ? 0 : Math.PI),
      patrolAngle: cfg.angle,
      patrolRadius: cfg.radius,
      patrolSpeed: cfg.speed,
      chasing: false,
      targetTrafficId: null,
      attackTimer: 0,
      hitCooldown: 0,
      redMat,
      blueMat,
      spawnPos: new THREE.Vector3(px, cfg.y, pz),
    });
  });

  // 16. Realistic Fuel Stations ("UZ-PETROL" canopies, pumps, signs & refueling pads)
  const fuelStations: FuelStationInstance[] = [];
  const stationCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.55 })
  );
  const stationTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 1.6,
      roughness: 0.25,
    })
  );
  const stationPumpMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.25 })
  );
  const stationPadMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.08 })
  );
  const stationBayRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      roughness: 0.3,
    })
  );

  const stationDefs = [
    { name: 'Aerodrom AYoQSh', x: 42, y: 0.04, z: 56, yaw: 0 },
    { name: 'Janubiy AYoQSh', x: -158, y: 0.04, z: 148, yaw: Math.PI / 4 },
    { name: 'Shimoliy AYoQSh', x: 164, y: 0.04, z: -148, yaw: -Math.PI / 4 },
    { name: 'Osmon Markazi AYoQSh', x: 115, y: SKY_CITY_Y + 0.04, z: 115, yaw: Math.PI / 4 },
    { name: 'Osmon Sharq AYoQSh', x: 415, y: SKY_CITY_Y + 0.04, z: 175, yaw: 0 },
    { name: 'Osmon G‘arb AYoQSh', x: -415, y: SKY_CITY_Y + 0.04, z: -175, yaw: Math.PI / 2 },
  ];

  stationDefs.forEach((def, idx) => {
    const grp = new THREE.Group();
    grp.position.set(def.x, def.y, def.z);
    grp.rotation.y = def.yaw;

    // Concrete forecourt pad
    const forecourt = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(18, 0.14, 15)),
      stationPadMat
    );
    forecourt.position.y = 0.07;
    forecourt.receiveShadow = true;
    grp.add(forecourt);

    // Glowing refueling drive-through bay ring
    const bayOutline = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(4.8, 5.25, 32)),
      stationBayRingMat
    );
    bayOutline.rotation.x = -Math.PI / 2;
    bayOutline.position.y = 0.16;
    grp.add(bayOutline);

    // 4 Canopy Support Columns
    for (const px of [-6.4, 6.4]) {
      for (const pz of [-4.6, 4.6]) {
        const pillar = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 5.2, 12)),
          stationPumpMat
        );
        pillar.position.set(px, 2.6, pz);
        pillar.castShadow = true;
        grp.add(pillar);
      }
    }

    // Main Canopy Roof + Neon Fascia Band
    const roof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(16.2, 0.72, 12.2)),
      stationCanopyMat
    );
    roof.position.y = 5.4;
    roof.castShadow = true;
    grp.add(roof);

    const fascia = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(16.36, 0.2, 12.36)),
      stationTrimMat
    );
    fascia.position.y = 5.45;
    grp.add(fascia);

    // Center Island & 2 Multi-Part Fuel Pumps
    const island = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.5, 0.28, 1.7)),
      concreteMat
    );
    island.position.y = 0.22;
    grp.add(island);

    for (const dx of [-2.4, 2.4]) {
      const pumpBody = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.95, 1.85, 0.65)),
        stationPumpMat
      );
      pumpBody.position.set(dx, 1.22, 0);
      pumpBody.castShadow = true;
      grp.add(pumpBody);

      const pumpTop = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.02, 0.35, 0.72)),
        stationTrimMat
      );
      pumpTop.position.set(dx, 2.25, 0);
      grp.add(pumpTop);

      const screen = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.52, 0.34, 0.69)),
        stationBayRingMat
      );
      screen.position.set(dx, 1.56, 0);
      grp.add(screen);
    }

    // Tall Roadside Totem Sign
    const totemPole = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.5, 8.2, 0.45)),
      stationCanopyMat
    );
    totemPole.position.set(-8.6, 4.1, -6.2);
    totemPole.castShadow = true;
    const totemLight = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.2, 2.4, 0.5)),
      stationTrimMat
    );
    totemLight.position.set(-8.6, 6.2, -6.2);
    grp.add(totemPole, totemLight);

    root.add(grp);
    fuelStations.push({
      id: idx,
      name: def.name,
      position: new THREE.Vector3(def.x, def.y + 0.05, def.z),
      bayPos: new THREE.Vector3(def.x, def.y + 0.05, def.z),
      radius: 9.8,
      group: grp,
    });
  });

  // 17. Cycling 3D Traffic Lights ("Svetaforlar") + Crosswalk Stripes (Ground + Sky City)
  const trafficLights: TrafficLightInstance[] = [];
  const poleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 })
  );
  const housingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.25 })
  );

  const trafficLightDefs: Array<{
    x: number;
    y: number;
    z: number;
    axis: 'x' | 'z';
    phaseOffset: number;
  }> = [
    // Ground City intersections
    { x: 0, y: 0.05, z: 115, axis: 'z', phaseOffset: 0 },
    { x: 0, y: 0.05, z: -115, axis: 'z', phaseOffset: 0 },
    { x: 115, y: 0.05, z: 0, axis: 'x', phaseOffset: 11.25 },
    { x: -115, y: 0.05, z: 0, axis: 'x', phaseOffset: 11.25 },
    { x: 0, y: 0.05, z: 224, axis: 'z', phaseOffset: 5.5 },
    { x: 0, y: 0.05, z: -224, axis: 'z', phaseOffset: 16.5 },
    // Sky City intersections (y = SKY_CITY_Y)
    { x: 0, y: SKY_CITY_Y + 0.05, z: 280, axis: 'z', phaseOffset: 0 },
    { x: 0, y: SKY_CITY_Y + 0.05, z: -280, axis: 'z', phaseOffset: 0 },
    { x: 280, y: SKY_CITY_Y + 0.05, z: 0, axis: 'x', phaseOffset: 11.25 },
    { x: -280, y: SKY_CITY_Y + 0.05, z: 0, axis: 'x', phaseOffset: 11.25 },
    { x: 0, y: SKY_CITY_Y + 0.05, z: 520, axis: 'z', phaseOffset: 6.0 },
    { x: 0, y: SKY_CITY_Y + 0.05, z: -520, axis: 'z', phaseOffset: 6.0 },
    { x: 520, y: SKY_CITY_Y + 0.05, z: 0, axis: 'x', phaseOffset: 17.0 },
    { x: -520, y: SKY_CITY_Y + 0.05, z: 0, axis: 'x', phaseOffset: 17.0 },
    { x: 0, y: SKY_CITY_Y + 0.05, z: 760, axis: 'z', phaseOffset: 3.0 },
    { x: 0, y: SKY_CITY_Y + 0.05, z: -760, axis: 'z', phaseOffset: 14.0 },
  ];

  trafficLightDefs.forEach((def, idx) => {
    const grp = new THREE.Group();
    grp.position.set(def.x, def.y, def.z);
    if (def.axis === 'x') {
      grp.rotation.y = Math.PI / 2;
    }

    // Zebra Crosswalk Stripes across roadway
    for (let s = -4; s <= 4; s++) {
      const stripe = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(1.5, 4.2)),
        laneMarkerMat
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(s * 3.1, 0.04, 0);
      grp.add(stripe);
    }

    const redMats: THREE.MeshStandardMaterial[] = [];
    const yellowMats: THREE.MeshStandardMaterial[] = [];
    const greenMats: THREE.MeshStandardMaterial[] = [];

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 10)),
        poleMat
      );
      post.position.set(side * 16.5, 3.1, 0);
      post.castShadow = true;
      grp.add(post);

      const arm = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(7.2, 0.18, 0.18)),
        poleMat
      );
      arm.position.set(side * 12.9, 6.0, 0);
      grp.add(arm);

      const box = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.65, 1.85, 0.5)),
        housingMat
      );
      box.position.set(side * 10.2, 5.55, 0);
      grp.add(box);

      const rMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xdc2626,
          emissiveIntensity: 0.1,
          roughness: 0.2,
        })
      );
      const yMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xeab308,
          emissiveIntensity: 0.1,
          roughness: 0.2,
        })
      );
      const gMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x16a34a,
          emissiveIntensity: 2.5,
          roughness: 0.2,
        })
      );
      redMats.push(rMat);
      yellowMats.push(yMat);
      greenMats.push(gMat);

      const lampGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.56, 12));
      lampGeo.rotateX(Math.PI / 2);

      const rLamp = new THREE.Mesh(lampGeo, rMat);
      rLamp.position.set(side * 10.2, 6.08, 0);
      const yLamp = new THREE.Mesh(lampGeo, yMat);
      yLamp.position.set(side * 10.2, 5.55, 0);
      const gLamp = new THREE.Mesh(lampGeo, gMat);
      gLamp.position.set(side * 10.2, 5.02, 0);
      grp.add(rLamp, yLamp, gLamp);
    }

    root.add(grp);
    trafficLights.push({
      id: idx,
      position: new THREE.Vector3(def.x, def.y, def.z),
      axis: def.axis,
      phaseOffset: def.phaseOffset,
      state: 'green',
      group: grp,
      redMats,
      yellowMats,
      greenMats,
    });
  });

  // 17b. Speed Radar Gantries ("Tezlik Radar Kameralari" — Ground + Sky City)
  const speedRadars: SpeedRadarInstance[] = [];
  const radarSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xeab308,
      emissiveIntensity: 0.8,
      roughness: 0.3,
    })
  );
  const radarDefs: Array<{ x: number; y: number; z: number; yaw: number; limitKmh: number }> = [
    { x: 0, y: 0.05, z: -45, yaw: 0, limitKmh: 80 },
    { x: 224, y: 0.05, z: 0, yaw: 0, limitKmh: 80 },
    { x: -224, y: 0.05, z: 0, yaw: 0, limitKmh: 80 },
    { x: 0, y: SKY_CITY_Y + 0.05, z: -140, yaw: 0, limitKmh: 60 },
    { x: 0, y: SKY_CITY_Y + 0.05, z: 140, yaw: 0, limitKmh: 60 },
    { x: 140, y: SKY_CITY_Y + 0.05, z: 0, yaw: Math.PI / 2, limitKmh: 60 },
    { x: -140, y: SKY_CITY_Y + 0.05, z: 0, yaw: Math.PI / 2, limitKmh: 60 },
    { x: 520, y: SKY_CITY_Y + 0.05, z: 520, yaw: Math.PI / 4, limitKmh: 90 },
    { x: -520, y: SKY_CITY_Y + 0.05, z: -520, yaw: Math.PI / 4, limitKmh: 90 },
    { x: 760, y: SKY_CITY_Y + 0.05, z: 0, yaw: 0, limitKmh: 100 },
    { x: -760, y: SKY_CITY_Y + 0.05, z: 0, yaw: 0, limitKmh: 100 },
    { x: 0, y: SKY_CITY_Y + 0.05, z: -640, yaw: 0, limitKmh: 80 },
  ];

  radarDefs.forEach((def, idx) => {
    const grp = new THREE.Group();
    grp.position.set(def.x, def.y, def.z);
    grp.rotation.y = def.yaw;

    for (const side of [-17.5, 17.5]) {
      const p = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 6.8, 8)),
        poleMat
      );
      p.position.set(side, 3.4, 0);
      grp.add(p);
    }
    const span = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(35.8, 0.42, 0.55)),
      poleMat
    );
    span.position.set(0, 6.7, 0);
    grp.add(span);

    const signBox = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.9, 0.9, 0.22, 16)),
      radarSignMat
    );
    signBox.rotation.x = Math.PI / 2;
    signBox.position.set(-4.5, 6.7, 0);
    grp.add(signBox);

    const flashMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xe0f2fe,
        emissiveIntensity: 0.4,
        roughness: 0.15,
      })
    );
    const camDome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.45, 10, 10)),
      flashMat
    );
    camDome.position.set(4.5, 6.45, 0);
    grp.add(camDome);

    root.add(grp);
    speedRadars.push({
      id: idx,
      position: new THREE.Vector3(def.x, def.y, def.z),
      limitKmh: def.limitKmh,
      flashTimer: 0,
      flashMat,
      group: grp,
    });
  });

  // 17c. STOP Sign Checkpoints ("STOP Nazorat Joylari" — Ground + Sky City)
  const stopZones: StopZoneInstance[] = [];
  const stopRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.9,
      roughness: 0.35,
    })
  );
  const stopDefs: Array<{ x: number; y: number; z: number; yaw: number }> = [
    { x: 0, y: 0.05, z: 58, yaw: 0 },
    { x: 58, y: 0.05, z: 0, yaw: Math.PI / 2 },
    { x: 0, y: SKY_CITY_Y + 0.05, z: -400, yaw: 0 },
    { x: 0, y: SKY_CITY_Y + 0.05, z: 400, yaw: 0 },
    { x: 400, y: SKY_CITY_Y + 0.05, z: 0, yaw: Math.PI / 2 },
    { x: -400, y: SKY_CITY_Y + 0.05, z: 0, yaw: Math.PI / 2 },
    { x: 280, y: SKY_CITY_Y + 0.05, z: 280, yaw: Math.PI / 4 },
    { x: -280, y: SKY_CITY_Y + 0.05, z: -280, yaw: Math.PI / 4 },
  ];

  stopDefs.forEach((def, idx) => {
    const grp = new THREE.Group();
    grp.position.set(def.x, def.y, def.z);
    grp.rotation.y = def.yaw;

    const stopLine = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(24, 1.35)),
      laneMarkerMat
    );
    stopLine.rotation.x = -Math.PI / 2;
    stopLine.position.set(0, 0.04, 0);
    grp.add(stopLine);

    const post = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 3.6, 8)),
      poleMat
    );
    post.position.set(14.5, 1.8, 0);
    const oct = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.85, 0.85, 0.12, 8)),
      stopRedMat
    );
    oct.rotation.x = Math.PI / 2;
    oct.position.set(14.5, 3.4, 0);
    grp.add(post, oct);

    root.add(grp);
    stopZones.push({
      id: idx,
      position: new THREE.Vector3(def.x, def.y, def.z),
      group: grp,
    });
  });

  // 18. Realistic Twin-Jet Commercial Airplanes ("Samalyotlar")
  const airplanes: AirplaneInstance[] = [];
  const planeFuselageMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.24,
      metalness: 0.35,
      clearcoat: 0.85,
      envMapIntensity: 0.85,
    })
  );
  const planeLiveryMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.28,
      metalness: 0.4,
      clearcoat: 0.75,
    })
  );
  const planeWingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.35,
      metalness: 0.55,
    })
  );

  const fuselageGeo = trackGeo(new THREE.CylinderGeometry(1.55, 1.55, 18.0, 20));
  fuselageGeo.rotateX(Math.PI / 2);
  const noseConeGeo = trackGeo(new THREE.ConeGeometry(1.55, 4.8, 20));
  noseConeGeo.rotateX(-Math.PI / 2);
  const tailConeGeo = trackGeo(new THREE.ConeGeometry(1.55, 6.2, 20));
  tailConeGeo.rotateX(Math.PI / 2);

  // Swept Wing Shape
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, -2.5);
  wingShape.lineTo(13.5, 2.8);
  wingShape.lineTo(13.5, 4.4);
  wingShape.lineTo(0, 2.2);
  wingShape.closePath();
  const planeWingGeo = trackGeo(
    new THREE.ExtrudeGeometry(wingShape, { depth: 0.24, bevelEnabled: false })
  );
  planeWingGeo.rotateX(Math.PI / 2);

  const engineNacelleGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.62, 3.2, 14));
  engineNacelleGeo.rotateX(Math.PI / 2);

  const tailFinShape = new THREE.Shape();
  tailFinShape.moveTo(0, 0);
  tailFinShape.lineTo(4.2, 0);
  tailFinShape.lineTo(5.6, 4.8);
  tailFinShape.lineTo(3.4, 4.8);
  tailFinShape.closePath();
  const tailFinGeo = trackGeo(
    new THREE.ExtrudeGeometry(tailFinShape, { depth: 0.22, bevelEnabled: false })
  );
  tailFinGeo.rotateY(-Math.PI / 2);

  const airplaneConfigs = [
    { centerX: 0, centerZ: -60, radiusX: 980, radiusZ: 1050, altitude: 235, angle: 0.2, speed: 0.065 },
    { centerX: 120, centerZ: 40, radiusX: 1120, radiusZ: 960, altitude: 278, angle: 2.3, speed: -0.055 },
    { centerX: -140, centerZ: -140, radiusX: 840, radiusZ: 1180, altitude: 215, angle: 4.1, speed: 0.072 },
  ];

  airplaneConfigs.forEach((cfg, idx) => {
    const grp = new THREE.Group();

    const body = new THREE.Mesh(fuselageGeo, planeFuselageMat);
    body.castShadow = true;
    const nose = new THREE.Mesh(noseConeGeo, planeFuselageMat);
    nose.position.z = -11.4;
    const tailCone = new THREE.Mesh(tailConeGeo, planeFuselageMat);
    tailCone.position.z = 12.1;

    // Blue airline stripe along fuselage
    const liveryBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.58, 1.58, 17.2, 20, 1, true)),
      planeLiveryMat
    );
    liveryBand.rotateX(Math.PI / 2);
    liveryBand.scale.set(1, 0.22, 1);

    // Cockpit wrap windshield
    const cockpitGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.9, 0.55, 1.4)),
      trafficGlassMat
    );
    cockpitGlass.position.set(0, 0.65, -9.8);
    cockpitGlass.rotation.x = 0.28;

    // Swept Right & Left Main Wings + Winglets
    const rightWing = new THREE.Mesh(planeWingGeo, planeWingMat);
    rightWing.position.set(1.2, -0.25, -0.5);
    const leftWing = new THREE.Mesh(planeWingGeo, planeWingMat);
    leftWing.scale.x = -1;
    leftWing.position.set(-1.2, -0.25, -0.5);

    // Twin Under-Wing Jet Engines
    for (const ex of [-5.4, 5.4]) {
      const eng = new THREE.Mesh(engineNacelleGeo, planeWingMat);
      eng.position.set(ex, -0.95, -0.6);
      const pylon = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 0.65, 2.0)),
        planeWingMat
      );
      pylon.position.set(ex, -0.45, -0.3);
      const intake = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(0.56, 14)),
        darkTrimMat
      );
      intake.rotation.y = Math.PI;
      intake.position.set(ex, -0.95, -2.22);
      grp.add(eng, pylon, intake);
    }

    // Vertical Tail Fin + Horizontal Stabilizers
    const vTail = new THREE.Mesh(tailFinGeo, planeLiveryMat);
    vTail.position.set(0.11, 1.0, 9.2);
    const hStab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(9.6, 0.16, 2.2)),
      planeWingMat
    );
    hStab.position.set(0, 0.65, 11.4);

    // Wingtip Nav Lights & Top Strobe
    const strobeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xf8fafc,
        emissiveIntensity: 3.0,
      })
    );
    const strobe = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.28, 8, 8)),
      strobeMat
    );
    strobe.position.set(0, 1.7, 0);

    const redTip = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.24, 8, 8)),
      beaconRedMat
    );
    redTip.position.set(-14.6, 0.0, 3.3);
    const greenTip = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.24, 8, 8)),
      stationTrimMat
    );
    greenTip.position.set(14.6, 0.0, 3.3);

    grp.add(
      body,
      nose,
      tailCone,
      liveryBand,
      cockpitGlass,
      rightWing,
      leftWing,
      vTail,
      hStab,
      strobe,
      redTip,
      greenTip
    );

    const px = cfg.centerX + Math.cos(cfg.angle) * cfg.radiusX;
    const pz = cfg.centerZ + Math.sin(cfg.angle) * cfg.radiusZ;
    grp.position.set(px, cfg.altitude, pz);
    root.add(grp);

    airplanes.push({
      id: idx,
      group: grp,
      position: new THREE.Vector3(px, cfg.altitude, pz),
      yaw: 0,
      centerX: cfg.centerX,
      centerZ: cfg.centerZ,
      radiusX: cfg.radiusX,
      radiusZ: cfg.radiusZ,
      altitude: cfg.altitude,
      angle: cfg.angle,
      angularSpeed: cfg.speed,
      strobeMat,
    });
  });

  // 19. Walking City Pedestrians (14 Ground + 16 Sky City)
  const pedestrians: PedestrianInstance[] = [];
  const pedPalettes = [
    { shirtHex: 0x0284c7, pantsHex: 0x1e293b, hairHex: 0x1c1917 },
    { shirtHex: 0xb91c1c, pantsHex: 0x334155, hairHex: 0x451a03 },
    { shirtHex: 0x0f766e, pantsHex: 0x111827, hairHex: 0x09090b },
    { shirtHex: 0xd97706, pantsHex: 0x1e293b, hairHex: 0x292524 },
    { shirtHex: 0x4338ca, pantsHex: 0x374151, hairHex: 0x1c1917 },
  ];
  const pedZones = [
    { x: 32, y: 0.05, z: 78, r: 16 },
    { x: -32, y: 0.05, z: 75, r: 14 },
    { x: 32, y: 0.05, z: -75, r: 15 },
    { x: -32, y: 0.05, z: -78, r: 15 },
    { x: 95, y: 0.05, z: 32, r: 18 },
    { x: -95, y: 0.05, z: 32, r: 18 },
    { x: 95, y: 0.05, z: -32, r: 18 },
    { x: -95, y: 0.05, z: -32, r: 18 },
    { x: 140, y: 0.05, z: 135, r: 22 },
    { x: -140, y: 0.05, z: 135, r: 22 },
    { x: 140, y: 0.05, z: -135, r: 22 },
    { x: -140, y: 0.05, z: -135, r: 22 },
    { x: 65, y: 0.05, z: 145, r: 20 },
    { x: -65, y: 0.05, z: -145, r: 20 },
    // Sky City Plazas & Crosswalk Pedestrians
    { x: 34, y: SKY_CITY_Y + 0.05, z: 85, r: 18 },
    { x: -34, y: SKY_CITY_Y + 0.05, z: -85, r: 18 },
    { x: 85, y: SKY_CITY_Y + 0.05, z: 34, r: 18 },
    { x: -85, y: SKY_CITY_Y + 0.05, z: -34, r: 18 },
    { x: 34, y: SKY_CITY_Y + 0.05, z: 265, r: 16 },
    { x: -34, y: SKY_CITY_Y + 0.05, z: -265, r: 16 },
    { x: 265, y: SKY_CITY_Y + 0.05, z: 34, r: 16 },
    { x: -265, y: SKY_CITY_Y + 0.05, z: -34, r: 16 },
    { x: 34, y: SKY_CITY_Y + 0.05, z: 505, r: 18 },
    { x: -34, y: SKY_CITY_Y + 0.05, z: -505, r: 18 },
    { x: 320, y: SKY_CITY_Y + 0.05, z: 320, r: 22 },
    { x: -320, y: SKY_CITY_Y + 0.05, z: -320, r: 22 },
    { x: 420, y: SKY_CITY_Y + 0.05, z: -310, r: 22 },
    { x: -420, y: SKY_CITY_Y + 0.05, z: 310, r: 22 },
    { x: 135, y: SKY_CITY_Y + 0.05, z: 135, r: 14 },
    { x: -135, y: SKY_CITY_Y + 0.05, z: -135, r: 14 },
  ];

  pedZones.forEach((pz, idx) => {
    const pal = pedPalettes[idx % pedPalettes.length];
    const rig = createHumanAvatar(pal);
    const angle = (idx * 1.7) % (Math.PI * 2);
    const x = pz.x + Math.cos(angle) * pz.r;
    const z = pz.z + Math.sin(angle) * pz.r;
    rig.root.position.set(x, pz.y, z);
    root.add(rig.root);

    pedestrians.push({
      id: idx,
      rig,
      position: new THREE.Vector3(x, pz.y, z),
      yaw: 0,
      walkSpeed: 1.55 + (idx % 3) * 0.25,
      homeX: pz.x,
      baseY: pz.y,
      homeZ: pz.z,
      radius: pz.r,
      angle,
      hitCooldown: 0,
      knockVel: new THREE.Vector3(),
    });
  });

  const applyTheme = (theme: SkyTheme, targetScene: THREE.Scene) => {
    const cfg = SKY_THEMES[theme];
    skyMaterial.uniforms.topColor.value.setHex(cfg.topColor);
    skyMaterial.uniforms.horizonColor.value.setHex(cfg.horizonColor);
    skyMaterial.uniforms.bottomColor.value.setHex(cfg.bottomColor);
    skyMaterial.uniforms.sunColor.value.setHex(cfg.sunColor);
    skyMaterial.uniforms.sunDir.value.set(...cfg.sunDir).normalize();

    sunLight.color.setHex(cfg.sunColor);
    sunLight.intensity = cfg.sunIntensity;
    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    hemiLight.intensity = cfg.hemiIntensity;
    cloudMat.color.setHex(cfg.cloudColor);

    targetScene.background = new THREE.Color(cfg.fogColor);
    targetScene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
  };

  const setSurvivalVisuals = (enabled: boolean) => {
    for (const sp of supplyPickups) {
      sp.group.visible = enabled && !sp.collected;
    }
    for (const pc of policeCars) {
      pc.group.visible = true;
    }
  };

  const resetSurvivalEntities = () => {
    for (const sp of supplyPickups) {
      sp.collected = false;
      sp.respawnTimer = 0;
      sp.group.visible = true;
    }
    policeCars.forEach((pc, idx) => {
      const cfg = policeConfigs[idx];
      pc.patrolAngle = cfg.angle;
      pc.position.copy(pc.spawnPos);
      pc.velocity.set(0, 0, 0);
      pc.chasing = false;
      pc.targetTrafficId = null;
      pc.attackTimer = 0;
      pc.hitCooldown = 1.0;
      pc.yaw = -cfg.angle + (cfg.speed > 0 ? 0 : Math.PI);
      pc.group.position.copy(pc.spawnPos);
      pc.group.rotation.set(0, pc.yaw, 0);
    });
    trafficCars.forEach((tc) => {
      tc.violatorReason = null;
      tc.crashedTimer = 0;
      tc.fineCooldown = 0;
      tc.beaconMesh.visible = false;
    });
  };

  applyTheme('day', scene);

  return {
    root,
    ringGates,
    trafficCars,
    supplyPickups,
    policeCars,
    fuelStations,
    trafficLights,
    speedRadars,
    stopZones,
    airplanes,
    pedestrians,
    skyMaterial,
    sunLight,
    hemiLight,
    rimLight,
    applyTheme,
    setSurvivalVisuals,
    resetSurvivalEntities,
    updateWorld: (dt: number, elapsed: number) => {
      for (let i = 0; i < ringGates.length; i++) {
        const rg = ringGates[i];
        rg.group.rotation.z = elapsed * 0.7 + i * 0.4;
        if (rg.collected) {
          rg.innerRingMat.emissiveIntensity = 0.9 + Math.sin(elapsed * 3 + i) * 0.2;
        }
      }

      // Animate Supply Beacons & Respawn Timers
      for (let i = 0; i < supplyPickups.length; i++) {
        const sp = supplyPickups[i];
        if (sp.collected) {
          sp.respawnTimer -= dt;
          if (sp.respawnTimer <= 0) {
            sp.collected = false;
          }
        } else if (sp.group.visible) {
          sp.group.rotation.y = elapsed * 1.9 + i;
          sp.position.y = sp.baseY + Math.sin(elapsed * 2.4 + i) * 0.65;
          sp.group.position.y = sp.position.y;
        }
      }

      // Cycle Traffic Lights (10s Green -> 2.5s Yellow -> 10s Red)
      const cycleTotal = 22.5;
      for (let i = 0; i < trafficLights.length; i++) {
        const tl = trafficLights[i];
        const t = (elapsed + tl.phaseOffset) % cycleTotal;
        const nextState: 'green' | 'yellow' | 'red' =
          t < 10 ? 'green' : t < 12.5 ? 'yellow' : 'red';
        if (nextState !== tl.state) {
          tl.state = nextState;
          for (const m of tl.redMats) m.emissiveIntensity = nextState === 'red' ? 3.2 : 0.08;
          for (const m of tl.yellowMats) m.emissiveIntensity = nextState === 'yellow' ? 3.0 : 0.08;
          for (const m of tl.greenMats) m.emissiveIntensity = nextState === 'green' ? 3.0 : 0.08;
        }
      }

      // Decay Speed Radar Camera Flashes
      for (let i = 0; i < speedRadars.length; i++) {
        const rd = speedRadars[i];
        if (rd.flashTimer > 0) {
          rd.flashTimer = Math.max(0, rd.flashTimer - dt);
          rd.flashMat.emissiveIntensity = rd.flashTimer > 0.2 ? 6.5 : 0.4;
        }
      }

      // Update Commercial Twin-Jet Airplanes
      for (let i = 0; i < airplanes.length; i++) {
        const ap = airplanes[i];
        ap.angle += ap.angularSpeed * dt;
        const nx = ap.centerX + Math.cos(ap.angle) * ap.radiusX;
        const nz = ap.centerZ + Math.sin(ap.angle) * ap.radiusZ;
        const ny = ap.altitude + Math.sin(elapsed * 0.5 + i * 2) * 5.0;

        const vx = -Math.sin(ap.angle) * ap.radiusX * ap.angularSpeed;
        const vz = Math.cos(ap.angle) * ap.radiusZ * ap.angularSpeed;
        ap.yaw = Math.atan2(-vx, -vz);

        ap.position.set(nx, ny, nz);
        ap.group.position.copy(ap.position);
        const bank = ap.angularSpeed > 0 ? -0.18 : 0.18;
        ap.group.rotation.set(0, ap.yaw, bank);
        ap.strobeMat.emissiveIntensity = Math.sin(elapsed * 9 + i) > 0.8 ? 4.5 : 0.4;
      }

      // Update Pedestrians (Ground + Sky City)
      for (let i = 0; i < pedestrians.length; i++) {
        const pd = pedestrians[i];
        pd.hitCooldown = Math.max(0, pd.hitCooldown - dt);
        pd.angle += (pd.walkSpeed / pd.radius) * dt;
        pd.knockVel.multiplyScalar(Math.exp(-5 * dt));

        const tx = pd.homeX + Math.cos(pd.angle) * pd.radius + pd.knockVel.x;
        const tz = pd.homeZ + Math.sin(pd.angle) * pd.radius + pd.knockVel.z;
        const vx = -Math.sin(pd.angle);
        const vz = Math.cos(pd.angle);
        pd.yaw = Math.atan2(-vx, -vz);

        pd.position.set(tx, pd.baseY, tz);
        pd.rig.root.position.copy(pd.position);
        pd.rig.root.rotation.set(0, pd.yaw, 0);
        pd.rig.updateWalk(dt, pd.walkSpeed, false);
      }

      // Flash YPX Police Lightbars
      for (let i = 0; i < policeCars.length; i++) {
        const pc = policeCars[i];
        pc.hitCooldown = Math.max(0, pc.hitCooldown - dt);
        if (pc.chasing || pc.targetTrafficId !== null) {
          const flash = Math.sin(elapsed * 18 + i) > 0;
          pc.redMat.emissiveIntensity = flash ? 3.8 : 0.25;
          pc.blueMat.emissiveIntensity = flash ? 0.25 : 3.8;
        } else {
          pc.redMat.emissiveIntensity = 0.3;
          pc.blueMat.emissiveIntensity = 0.3;
        }
      }

      // Update AI Traffic Cars (Ground, Sky City Roads & Air) + Rule Checking
      for (let i = 0; i < trafficCars.length; i++) {
        const tc = trafficCars[i];
        tc.hitCooldown = Math.max(0, tc.hitCooldown - dt);
        tc.fineCooldown = Math.max(0, tc.fineCooldown - dt);

        if (tc.crashedTimer > 0) {
          tc.crashedTimer = Math.max(0, tc.crashedTimer - dt);
          if (tc.crashedTimer === 0 && tc.violatorReason === 'YTH / Avariya!') {
            tc.violatorReason = null;
          }
        }

        // Check red traffic lights on same altitude layer
        let mustStopForLight = false;
        if (!tc.isFlying && tc.crashedTimer <= 0 && tc.fineCooldown <= 0) {
          for (let lIdx = 0; lIdx < trafficLights.length; lIdx++) {
            const tl = trafficLights[lIdx];
            if (Math.abs(tl.position.y - tc.altitude) > 3.5) continue;
            if (tl.state !== 'red') continue;
            const d = Math.hypot(tc.position.x - tl.position.x, tc.position.z - tl.position.z);
            if (d < 16.5 && d > 5.5) {
              if (!tc.reckless) {
                mustStopForLight = true;
                break;
              } else if (!tc.violatorReason && d < 12) {
                tc.violatorReason = 'Qizil chiroq!';
              }
            }
          }
        }

        // Reckless speeders trigger speed radars on Sky City & Ground
        if (!tc.isFlying && tc.reckless && !tc.violatorReason && tc.fineCooldown <= 0 && tc.crashedTimer <= 0) {
          for (let rIdx = 0; rIdx < speedRadars.length; rIdx++) {
            const rd = speedRadars[rIdx];
            if (Math.abs(rd.position.y - tc.altitude) > 4.0) continue;
            const d = Math.hypot(tc.position.x - rd.position.x, tc.position.z - rd.position.z);
            if (d < 13.5 && tc.velocity.length() * 3.6 > rd.limitKmh * 0.85) {
              rd.flashTimer = 0.5;
              tc.violatorReason = 'Tezlik!';
              break;
            }
          }
        }

        tc.stoppedAtLight = mustStopForLight;
        const moveScale = tc.crashedTimer > 0 ? 0.05 : mustStopForLight ? 0.0 : 1.0;

        let targetX = tc.position.x;
        let targetZ = tc.position.z;
        let targetY = tc.altitude;
        let headingYaw = tc.yaw;

        if (tc.laneKind === 'cross_z') {
          tc.laneProgress += tc.laneSpeedMps * moveScale * dt;
          if (tc.laneProgress > 740) tc.laneProgress = -740;
          if (tc.laneProgress < -740) tc.laneProgress = 740;
          targetX = tc.laneCoord;
          targetZ = tc.laneProgress;
          headingYaw = tc.laneSpeedMps >= 0 ? Math.PI : 0;
          tc.velocity.set(0, 0, tc.laneSpeedMps * moveScale);
        } else if (tc.laneKind === 'cross_x') {
          tc.laneProgress += tc.laneSpeedMps * moveScale * dt;
          if (tc.laneProgress > 740) tc.laneProgress = -740;
          if (tc.laneProgress < -740) tc.laneProgress = 740;
          targetX = tc.laneProgress;
          targetZ = tc.laneCoord;
          headingYaw = tc.laneSpeedMps >= 0 ? -Math.PI / 2 : Math.PI / 2;
          tc.velocity.set(tc.laneSpeedMps * moveScale, 0, 0);
        } else {
          tc.angle += tc.angularSpeed * moveScale * dt;
          targetX = Math.cos(tc.angle) * tc.orbitRadius;
          targetZ = Math.sin(tc.angle) * tc.orbitRadius;
          targetY = tc.isFlying
            ? tc.altitude + Math.sin(elapsed * 1.5 + i) * 1.4
            : tc.altitude;
          const dirSign = tc.angularSpeed > 0 ? 1 : -1;
          headingYaw = -tc.angle + (dirSign > 0 ? 0 : Math.PI);
          tc.velocity.set(
            -Math.sin(tc.angle) * tc.orbitRadius * tc.angularSpeed * moveScale,
            0,
            Math.cos(tc.angle) * tc.orbitRadius * tc.angularSpeed * moveScale
          );
        }

        tc.knockVel.multiplyScalar(Math.exp(-4.2 * dt));
        tc.position.set(
          targetX + tc.knockVel.x,
          targetY + tc.knockVel.y,
          targetZ + tc.knockVel.z
        );
        tc.yaw = headingYaw;
        tc.group.position.copy(tc.position);
        const crashTilt = tc.crashedTimer > 0 ? Math.sin(i * 3.1) * 0.14 : 0;
        tc.group.rotation.set(crashTilt, headingYaw + (tc.crashedTimer > 0 ? 0.35 : 0), crashTilt);

        // Animate Overhead Violator / Crash Alert Beacon
        if (tc.violatorReason) {
          tc.beaconMesh.visible = true;
          tc.beaconMesh.rotation.y = elapsed * 4.5;
          tc.beaconMesh.position.y = 2.45 + Math.sin(elapsed * 7 + i) * 0.18;
          tc.beaconMat.emissiveIntensity = Math.sin(elapsed * 12 + i) > 0 ? 4.0 : 0.8;
        } else {
          tc.beaconMesh.visible = false;
        }
      }

      // AI-vs-AI Vehicle Collisions -> Sparks + Stall + Flag Violators for Police Attack!
      for (let i = 0; i < trafficCars.length; i++) {
        const a = trafficCars[i];
        if (a.isFlying || a.hitCooldown > 0 || a.fineCooldown > 0) continue;
        for (let j = i + 1; j < trafficCars.length; j++) {
          const b = trafficCars[j];
          if (b.isFlying || b.hitCooldown > 0 || b.fineCooldown > 0) continue;
          if (Math.abs(a.position.y - b.position.y) > 3.2) continue;

          const dx = b.position.x - a.position.x;
          const dz = b.position.z - a.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 3.9 && dist > 0.001) {
            const nx = dx / dist;
            const nz = dz / dist;
            a.knockVel.set(-nx * 6.5, 0, -nz * 6.5);
            b.knockVel.set(nx * 6.5, 0, nz * 6.5);
            a.hitCooldown = 2.4;
            b.hitCooldown = 2.4;
            a.crashedTimer = 14.0;
            b.crashedTimer = 14.0;
            a.violatorReason = 'YTH / Avariya!';
            b.violatorReason = 'YTH / Avariya!';
            callbacks?.onTrafficCrash?.(a.position);
          }
        }
      }

      waterMesh.position.y = WATER_LEVEL + Math.sin(elapsed * 0.9) * 0.08;
      grassUniforms.uTime.value = elapsed;
    },
    resetRings: () => {
      for (const rg of ringGates) {
        rg.collected = false;
        rg.innerRingMat.color.setHex(0xf59e0b);
        rg.innerRingMat.emissive.setHex(0xf59e0b);
        rg.innerRingMat.emissiveIntensity = 3.0;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      pedestrians.forEach((p) => p.rig.dispose());
    },
  };
}
