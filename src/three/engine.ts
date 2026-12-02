import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SynthAudioEngine } from './audio';
import { createFlyingCar } from './flyingCar';
import { createHumanAvatar } from './humanAvatar';
import {
  BUILDING_DEFS,
  RING_GATE_DEFS,
  SKY_BUILDING_DEFS,
  SKY_CITY_RADIUS,
  SKY_CITY_Y,
  WATER_LEVEL,
  WORLD_HALF,
  getZoneName,
  surfaceHeightAt,
} from './terrain';
import { createProceduralTextures } from './textures';
import {
  CameraMode,
  CarModelType,
  ControlInputs,
  FineTicketInfo,
  PAINT_FINISHES,
  PaintFinish,
  PlayerRole,
  SkyTheme,
  TelemetrySnapshot,
  TrafficStopStage,
  VehicleMode,
} from './types';
import { buildFreeRoamWorld } from './worldBuilder';

interface DriveHandlingSpec {
  maxSpeed: number;
  boostMaxSpeed: number;
  accel: number;
  boostAccel: number;
  brakeDecel: number;
  reverseMax: number;
  steerRate: number;
  highSpeedSteerDamp: number;
  gravity: number;
  lateralGrip: number;
  rollFactor: number;
}

function getDriveHandling(model: CarModelType): DriveHandlingSpec {
  if (model === 'cobalt') {
    return {
      maxSpeed: 52,
      boostMaxSpeed: 66,
      accel: 19.5,
      boostAccel: 30,
      brakeDecel: 42,
      reverseMax: 18,
      steerRate: 1.46,
      highSpeedSteerDamp: 0.38,
      gravity: 42,
      lateralGrip: 7.4,
      rollFactor: -0.055,
    };
  }
  if (model === 'lacetti' || model === 'gentra') {
    return {
      maxSpeed: 54,
      boostMaxSpeed: 68,
      accel: 20.5,
      boostAccel: 32,
      brakeDecel: 43,
      reverseMax: 19,
      steerRate: 1.50,
      highSpeedSteerDamp: 0.36,
      gravity: 42,
      lateralGrip: 7.6,
      rollFactor: -0.055,
    };
  }
  if (model === 'spark') {
    return {
      maxSpeed: 46,
      boostMaxSpeed: 58,
      accel: 18.5,
      boostAccel: 28,
      brakeDecel: 40,
      reverseMax: 16,
      steerRate: 1.66,
      highSpeedSteerDamp: 0.32,
      gravity: 39,
      lateralGrip: 7.8,
      rollFactor: -0.06,
    };
  }
  if (model === 'cybertruck') {
    return {
      maxSpeed: 74,
      boostMaxSpeed: 92,
      accel: 34,
      boostAccel: 54,
      brakeDecel: 54,
      reverseMax: 24,
      steerRate: 1.5,
      highSpeedSteerDamp: 0.25,
      gravity: 44,
      lateralGrip: 8.2,
      rollFactor: -0.06,
    };
  }
  return {
    maxSpeed: 84,
    boostMaxSpeed: 106,
    accel: 42,
    boostAccel: 66,
    brakeDecel: 60,
    reverseMax: 26,
    steerRate: 1.85,
    highSpeedSteerDamp: 0.2,
    gravity: 36,
    lateralGrip: 8.6,
    rollFactor: -0.075,
  };
}

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _desiredLookAt = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _impactLocal = new THREE.Vector3();
const _debrisDummy = new THREE.Object3D();

interface DebrisPiece {
  active: boolean;
  life: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: THREE.Vector3;
}

export interface SimulationCallbacks {
  onTelemetry: (snapshot: TelemetrySnapshot) => void;
  onRingCollected?: (collected: number, total: number) => void;
  onContextLostChange?: (lost: boolean) => void;
}

export class SamoDriveEngine {
  private container: HTMLElement;
  private callbacks: SimulationCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private orbitControls!: OrbitControls;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private audio = new SynthAudioEngine();
  private textures!: ReturnType<typeof createProceduralTextures>;
  private carRig!: ReturnType<typeof createFlyingCar>;
  private civilianRig!: ReturnType<typeof createHumanAvatar>;
  private policePlayerRig!: ReturnType<typeof createHumanAvatar>;
  private presidentPlayerRig!: ReturnType<typeof createHumanAvatar>;
  private officerRig!: ReturnType<typeof createHumanAvatar>;
  private world!: ReturnType<typeof buildFreeRoamWorld>;

  private get humanRig() {
    if (this.role === 'police') return this.policePlayerRig;
    if (this.role === 'president') return this.presidentPlayerRig;
    return this.civilianRig;
  }
  private contactShadowMesh!: THREE.Mesh;
  private speedParticles!: THREE.Points;
  private particlePositions!: Float32Array;
  private crashSparks!: THREE.Points;
  private sparkPositions!: Float32Array;
  private sparkVelocities: THREE.Vector3[] = [];
  private sparkLife = 0;

  // Physics 3D crash debris chunks
  private debrisInst!: THREE.InstancedMesh;
  private debrisPool: DebrisPiece[] = [];
  private debrisSpawnCursor = 0;

  // Damaged engine smoke plume
  private smokePoints!: THREE.Points;
  private smokePositions!: Float32Array;
  private smokeVelocities: THREE.Vector3[] = [];
  private smokeAges: Float32Array = new Float32Array(44);
  private smokeCursor = 0;
  private smokeTimer = 0;

  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private pos = new THREE.Vector3(0, 0.05, 85);
  private vel = new THREE.Vector3(0, 0, 0);
  private yaw = 0;
  private pitchAngle = 0;
  private rollAngle = 0;
  private angVelYaw = 0;
  private angVelPitch = 0;
  private angVelRoll = 0;
  private steerAngle = 0;
  private mode: VehicleMode = 'drive';
  private autopilot = false;
  private engineRunning = true;
  private inVehicle = true;
  private humanPos = new THREE.Vector3(-2, 0.05, 85);
  private humanVel = new THREE.Vector3(0, 0, 0);
  private humanYaw = 0;
  private humanGrounded = true;

  private role: PlayerRole = 'driver';
  private sirenActive = false;
  private roleNotification: string | null = null;
  private roleNotificationTimer = 0;
  private policeArrests = 0;
  private policeFinesCollectedSom = 0;
  private policeBustTimer = 0;
  private nearestViolatorDist: number | null = null;
  private nearestViolatorReason: string | null = null;
  private currentSpeedLimitKmh = 60;
  private trafficCrashSoundTimer = 0;

  private survivalMode = true;
  private fuelPct = 100;
  private survivalSec = 0;
  private bestSurvivalSec = 0;
  private waveLevel = 1;
  private wantedStars = 0;
  private violationLabel: string | null = null;
  private violationBannerTimer = 0;
  private stopStage: TrafficStopStage = 'none';
  private stopTimer = 0;
  private stopDuration = 0;
  private stopPoliceIdx = 0;
  private stopPendingFine: FineTicketInfo | null = null;
  private driverExitStart = new THREE.Vector3();
  private driverExitTarget = new THREE.Vector3();
  private officerStart = new THREE.Vector3();
  private officerTarget = new THREE.Vector3();
  private officerPos = new THREE.Vector3();
  private officerYaw = 0;
  private activeFine: FineTicketInfo | null = null;
  private totalFinesCount = 0;
  private totalFinesSom = 0;
  private escapeTimer = 0;
  private bustedTimer = 0;
  private speedingTimer = 0;
  private wrongWayTimer = 0;
  private trafficLightCooldowns = new Map<number, number>();
  private radarCooldowns = new Map<number, number>();
  private stopCooldowns = new Map<number, number>();
  private nearFuelStation = false;
  private refueling = false;
  private nearVehicle = false;
  private fuelPumpSoundTimer = 0;

  private gameOver = false;
  private gameOverReason: 'crash' | 'fuel' | 'busted' | null = null;
  private strandedTimer = 0;
  private scrapeSparkTimer = 0;
  private autopilotWaypointIdx = 0;
  private flightBlend = 0;
  private boostEnergy = 100;
  private integrityPct = 100;
  private crashCooldown = 0;
  private cameraShake = 0;
  private cameraMode: CameraMode = 'chase';
  private grounded = true;
  private ringsCollected = 0;
  private lastTelemetryTime = 0;
  private currentPaint: PaintFinish = PAINT_FINISHES[1];
  private currentModel: CarModelType = 'cobalt';

  public inputs: ControlInputs = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
    boost: false,
  };

  constructor(container: HTMLElement, callbacks: SimulationCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.init();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private init(): void {
    this.isSoftwareGl = this.detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.72;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.25, 3600);
    this.camera.position.set(1.8, 3.1, 93);
    _camTarget.set(0, 1.4, 85);
    this.camera.lookAt(_camTarget);

    this.orbitControls = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbitControls.enableDamping = !this.isSoftwareGl;
    this.orbitControls.dampingFactor = 0.07;
    this.orbitControls.minDistance = 5;
    this.orbitControls.maxDistance = 38;
    this.orbitControls.maxPolarAngle = Math.PI * 0.48;
    this.orbitControls.enabled = false;

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAnisotropy);
    this.world = buildFreeRoamWorld(this.scene, this.textures, this.isSoftwareGl, {
      onTrafficCrash: (crashPos) => {
        const focus = this.inVehicle ? this.pos : this.humanPos;
        if (focus.distanceTo(crashPos) < 220) {
          this.spawnCrashSparks(crashPos, 0.55);
          if (this.trafficCrashSoundTimer <= 0) {
            this.trafficCrashSoundTimer = 0.7;
            this.audio.playCrash(0.42);
          }
        }
      },
    });
    this.carRig = createFlyingCar(
      this.textures.carbonFiber,
      this.textures.crackedGlass,
      this.currentPaint,
      this.currentModel,
      this.isSoftwareGl
    );
    this.carRig.root.position.copy(this.pos);
    this.scene.add(this.carRig.root);

    this.civilianRig = createHumanAvatar({
      shirtHex: 0x0f172a,
      pantsHex: 0x1e293b,
      hairHex: 0x18181b,
    });
    this.civilianRig.root.visible = false;
    this.scene.add(this.civilianRig.root);

    this.policePlayerRig = createHumanAvatar({
      isPoliceOfficer: true,
      hairHex: 0x111827,
    });
    this.policePlayerRig.root.visible = false;
    this.scene.add(this.policePlayerRig.root);

    this.presidentPlayerRig = createHumanAvatar({
      isPresident: true,
      hairHex: 0x1f2937,
    });
    this.presidentPlayerRig.root.visible = false;
    this.scene.add(this.presidentPlayerRig.root);

    this.officerRig = createHumanAvatar({
      isPoliceOfficer: true,
      hairHex: 0x111827,
    });
    this.officerRig.root.visible = false;
    this.scene.add(this.officerRig.root);

    const shadowGeo = new THREE.PlaneGeometry(5.8, 7.6);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.scene.add(this.contactShadowMesh);

    this.initSpeedParticles();
    this.initCrashSparks();
    this.initCrashDebris();
    this.initEngineSmoke();

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.16,
        0.35,
        1.15
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.clock.start();
    this.tick();
  }

  private initSpeedParticles(): void {
    const count = 180;
    this.particlePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.particlePositions[i * 3] = (Math.random() - 0.5) * 44;
      this.particlePositions[i * 3 + 1] = Math.random() * 24 - 6;
      this.particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.5,
      map: this.textures.sparkSprite,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xbae6fd,
    });
    this.speedParticles = new THREE.Points(geo, mat);
    this.speedParticles.frustumCulled = false;
    this.scene.add(this.speedParticles);
  }

  private initCrashSparks(): void {
    const count = 48;
    this.sparkPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.sparkVelocities.push(new THREE.Vector3());
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.85,
      map: this.textures.sparkSprite,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xfbbf24,
    });
    this.crashSparks = new THREE.Points(geo, mat);
    this.crashSparks.frustumCulled = false;
    this.scene.add(this.crashSparks);
  }

  private initCrashDebris(): void {
    const count = 28;
    const geo = new THREE.BoxGeometry(0.32, 0.08, 0.42);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.48,
      metalness: 0.65,
    });
    this.debrisInst = new THREE.InstancedMesh(geo, mat, count);
    this.debrisInst.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      this.debrisPool.push({
        active: false,
        life: 0,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        scale: new THREE.Vector3(1, 1, 1),
      });
      _debrisDummy.position.set(0, -100, 0);
      _debrisDummy.scale.setScalar(0.001);
      _debrisDummy.updateMatrix();
      this.debrisInst.setMatrixAt(i, _debrisDummy.matrix);
      c.setHex(i % 3 === 0 ? 0x1e293b : i % 3 === 1 ? 0x94a3b8 : 0x38bdf8);
      this.debrisInst.setColorAt(i, c);
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;
    if (this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;
    this.scene.add(this.debrisInst);
  }

  private initEngineSmoke(): void {
    const count = this.smokeAges.length;
    this.smokePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.smokePositions[i * 3 + 1] = -200;
      this.smokeVelocities.push(new THREE.Vector3());
      this.smokeAges[i] = 99;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.smokePositions, 3));
    const mat = new THREE.PointsMaterial({
      size: 2.6,
      map: this.textures.smokeSprite,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      color: 0x3f4756,
    });
    this.smokePoints = new THREE.Points(geo, mat);
    this.smokePoints.frustumCulled = false;
    this.scene.add(this.smokePoints);
  }

  private spawnDetachedPart(localX: number, localY: number, localZ: number, scaleX: number, scaleY: number, scaleZ: number): void {
    const piece = this.debrisPool[this.debrisSpawnCursor % this.debrisPool.length];
    this.debrisSpawnCursor++;
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    const wx = localX * cos + localZ * sin;
    const wz = -localX * sin + localZ * cos;

    piece.active = true;
    piece.life = 3.8;
    piece.pos.set(this.pos.x + wx, this.pos.y + localY, this.pos.z + wz);
    piece.vel.set(
      this.vel.x * 0.55 + wx * 4.5 + (Math.random() - 0.5) * 8,
      6 + Math.random() * 8,
      this.vel.z * 0.55 + wz * 4.5 + (Math.random() - 0.5) * 8
    );
    piece.rot.set(Math.random() * 2, this.yaw, Math.random() * 2);
    piece.rotVel.set(
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 10
    );
    piece.scale.set(scaleX, scaleY, scaleZ);
  }

  private spawnCrashDebris(origin: THREE.Vector3, severity: number): void {
    const burstCount = Math.min(12, Math.max(4, Math.round(severity * 12)));
    for (let k = 0; k < burstCount; k++) {
      const piece = this.debrisPool[this.debrisSpawnCursor % this.debrisPool.length];
      this.debrisSpawnCursor++;
      piece.active = true;
      piece.life = 2.6 + Math.random() * 1.4;
      piece.pos.set(
        origin.x + (Math.random() - 0.5) * 1.8,
        origin.y + 0.6 + Math.random() * 0.7,
        origin.z + (Math.random() - 0.5) * 1.8
      );
      piece.vel.set(
        this.vel.x * 0.4 + (Math.random() - 0.5) * (12 + severity * 14),
        4 + Math.random() * (8 + severity * 10),
        this.vel.z * 0.4 + (Math.random() - 0.5) * (12 + severity * 14)
      );
      piece.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      piece.rotVel.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      piece.scale.set(
        0.5 + Math.random() * 1.1,
        0.5 + Math.random() * 1.0,
        0.6 + Math.random() * 1.3
      );
    }
  }

  private spawnCrashSparks(origin: THREE.Vector3, severity: number): void {
    this.sparkLife = 0.75;
    const count = this.sparkVelocities.length;
    for (let i = 0; i < count; i++) {
      this.sparkPositions[i * 3] = origin.x + (Math.random() - 0.5) * 1.4;
      this.sparkPositions[i * 3 + 1] = origin.y + 0.5 + (Math.random() - 0.5) * 0.8;
      this.sparkPositions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 1.4;
      this.sparkVelocities[i].set(
        (Math.random() - 0.5) * (14 + severity * 18),
        4 + Math.random() * (10 + severity * 12),
        (Math.random() - 0.5) * (14 + severity * 18)
      );
    }
    this.crashSparks.geometry.attributes.position.needsUpdate = true;
  }

  private triggerImpact(
    worldDirX: number,
    worldDirY: number,
    worldDirZ: number,
    impactSpeed: number
  ): void {
    if (this.crashCooldown > 0 || impactSpeed < 7.0) return;
    this.crashCooldown = 0.2;

    const severity = THREE.MathUtils.clamp((impactSpeed - 6) / 48, 0.25, 1.0);
    // Transform world impact vector into local car coordinates (-yaw around Y)
    const cos = Math.cos(-this.yaw);
    const sin = Math.sin(-this.yaw);
    _impactLocal.set(
      worldDirX * cos - worldDirZ * sin,
      worldDirY,
      worldDirX * sin + worldDirZ * cos
    );

    // Rigid-body rotational kick from off-center collision torque
    const torqueYaw = _impactLocal.x * (0.8 + severity * 2.8) * (Math.random() > 0.35 ? 1 : -1);
    this.angVelYaw += torqueYaw + (_impactLocal.z < 0 ? _impactLocal.x * 2.4 : 0);
    this.angVelPitch += (_impactLocal.z < 0 ? -1 : 1) * severity * 1.4;
    this.angVelRoll += -_impactLocal.x * severity * 2.2;

    const minFloor = this.survivalMode ? 0 : 5;
    const nextIntegrity = Math.max(
      minFloor,
      Math.round(this.integrityPct - severity * 24)
    );
    this.integrityPct = nextIntegrity;

    const deformRes = this.carRig.applyImpactDeformation(
      _impactLocal,
      severity,
      nextIntegrity
    );
    if (deformRes.detachedLeftWing) {
      this.spawnDetachedPart(-1.4, 0.55, 0.25, 4.2, 0.8, 1.8);
    }
    if (deformRes.detachedRightWing) {
      this.spawnDetachedPart(1.4, 0.55, 0.25, 4.2, 0.8, 1.8);
    }
    if (deformRes.detachedBumper) {
      this.spawnDetachedPart(0, 0.28, -2.3, 4.4, 0.7, 1.2);
    }
    if (deformRes.detachedSpoiler) {
      this.spawnDetachedPart(0, 0.9, 2.25, 4.2, 0.6, 0.8);
    }

    this.cameraShake = Math.min(0.95, severity * 0.8);
    this.spawnCrashSparks(this.pos, severity);
    this.spawnCrashDebris(this.pos, severity);

    if (this.survivalMode && nextIntegrity <= 0 && !this.gameOver) {
      this.gameOver = true;
      this.gameOverReason = 'crash';
      this.engineRunning = false;
      this.autopilot = false;
      this.bestSurvivalSec = Math.max(this.bestSurvivalSec, Math.floor(this.survivalSec));
      this.audio.playWreck();
    } else {
      this.audio.playCrash(severity);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored
    );
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
    this.bloomPass?.setSize(width, height);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLostChange?.(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLostChange?.(false);
  };

  public toggleIgnition(): boolean {
    if (this.gameOver || this.stopStage !== 'none') return false;
    this.audio.unlock();
    if (!this.engineRunning && this.survivalMode && this.fuelPct <= 0.5) {
      return false;
    }
    this.engineRunning = !this.engineRunning;
    if (this.engineRunning) {
      this.audio.playIgnition();
    } else {
      this.autopilot = false;
      this.audio.playShutdown();
    }
    return this.engineRunning;
  }

  public toggleSurvivalMode(): boolean {
    this.survivalMode = !this.survivalMode;
    this.world.setSurvivalVisuals(this.survivalMode);
    if (this.survivalMode) {
      this.resetVehicle();
    } else {
      this.gameOver = false;
      this.gameOverReason = null;
      this.fuelPct = 100;
      this.wantedStars = 0;
      this.violationLabel = null;
      this.stopStage = 'none';
      this.stopTimer = 0;
      this.stopPendingFine = null;
      this.activeFine = null;
      this.officerRig.setPoseIdle();
      this.officerRig.root.visible = false;
      this.humanRig.setPoseIdle();
      this.audio.updatePoliceSiren(false, 0, 0);
      if (this.integrityPct < 10) {
        this.repairVehicle();
      }
    }
    return this.survivalMode;
  }

  public handleInteract(): void {
    if (this.gameOver || this.stopStage !== 'none') return;
    this.audio.unlock();

    if (this.inVehicle) {
      const groundY = surfaceHeightAt(this.pos.x, this.pos.z, this.pos.y);
      if (this.pos.y - groundY > 4.2 || this.vel.length() > 19) {
        return;
      }
      this.vel.multiplyScalar(0.25);
      _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const exitX = this.pos.x - _right.x * 1.95;
      const exitZ = this.pos.z - _right.z * 1.95;
      const exitY = Math.max(WATER_LEVEL + 0.1, surfaceHeightAt(exitX, exitZ, this.pos.y + 1.5));

      this.humanPos.set(exitX, exitY, exitZ);
      this.humanVel.set(0, 0, 0);
      this.humanYaw = this.yaw;
      this.humanGrounded = true;
      this.inVehicle = false;
      this.autopilot = false;
      this.humanRig.root.position.copy(this.humanPos);
      this.humanRig.root.rotation.set(0, this.humanYaw, 0);
      this.humanRig.setPoseIdle();
      this.humanRig.root.visible = true;
      this.audio.playDoorLatch(true);
    } else {
      const distToCar = Math.hypot(
        this.humanPos.x - this.pos.x,
        this.humanPos.z - this.pos.z
      );
      if (distToCar < 5.6 && Math.abs(this.humanPos.y - this.pos.y) < 3.6) {
        this.inVehicle = true;
        this.humanRig.root.visible = false;
        this.audio.playDoorLatch(false);
      } else if (this.nearFuelStation && this.fuelPct < 99.8) {
        this.fuelPct = Math.min(100, this.fuelPct + 18);
        this.audio.playFuelPump();
      }
    }
  }

  public launchTakeoff(): void {
    if (this.gameOver || this.stopStage !== 'none') return;
    if (!this.inVehicle) {
      this.inVehicle = true;
      this.humanRig.root.visible = false;
    }
    if (this.survivalMode && this.fuelPct <= 0.5) return;
    this.audio.unlock();
    if (!this.engineRunning) {
      this.engineRunning = true;
      this.audio.playIgnition();
    }
    this.autopilot = false;
    if (this.mode !== 'flight') {
      this.mode = 'flight';
      this.audio.playTransform(true);
    }
    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.vel.y = Math.max(this.vel.y, 17.5);
    const fwdSpd = this.vel.dot(_forward);
    if (fwdSpd < 34) {
      this.vel.addScaledVector(_forward, 34 - fwdSpd);
    }
    this.grounded = false;
  }

  public setAutopilot(enabled: boolean): void {
    if (this.stopStage !== 'none') return;
    this.autopilot = enabled;
    if (enabled) {
      if (!this.inVehicle) {
        this.inVehicle = true;
        this.humanRig.root.visible = false;
      }
      if (!this.engineRunning) {
        this.engineRunning = true;
        this.audio.playIgnition();
      }
      if (this.mode !== 'flight') {
        this.setMode('flight');
      }
    }
  }

  public toggleAutopilot(): boolean {
    if (this.stopStage !== 'none') return this.autopilot;
    this.setAutopilot(!this.autopilot);
    return this.autopilot;
  }

  public notifyManualControl(): void {
    if (this.autopilot) {
      this.autopilot = false;
    }
  }

  public setMode(nextMode: VehicleMode): void {
    if (this.mode === nextMode || this.stopStage !== 'none') return;
    if (!this.inVehicle && nextMode === 'flight') {
      this.inVehicle = true;
      this.humanRig.root.visible = false;
    }
    this.mode = nextMode;
    if (nextMode === 'drive') {
      this.autopilot = false;
    }
    this.audio.unlock();
    this.audio.playTransform(nextMode === 'flight');
    if (nextMode === 'flight' && this.grounded && this.engineRunning) {
      this.vel.y = Math.max(this.vel.y, 12);
      this.grounded = false;
    }
  }

  public toggleMode(): VehicleMode {
    const next: VehicleMode = this.mode === 'drive' ? 'flight' : 'drive';
    this.setMode(next);
    return next;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.orbitControls.enabled = mode === 'cinematic';
    const focus = this.inVehicle ? this.pos : this.humanPos;
    if (mode === 'cinematic') {
      _tmpVec.copy(focus).add(new THREE.Vector3(0, 1.2, 0));
      this.orbitControls.target.copy(_tmpVec);
      this.camera.position.set(focus.x + 7.5, focus.y + 3.2, focus.z + 8.5);
      this.orbitControls.update();
    }
  }

  public setSkyTheme(theme: SkyTheme): void {
    this.world.applyTheme(theme, this.scene);
  }

  public setPaintFinish(finish: PaintFinish): void {
    this.currentPaint = finish;
    this.carRig.setPaint(finish);
  }

  public setCarModel(model: CarModelType): void {
    if (this.currentModel === model) return;
    this.currentModel = model;
    this.scene.remove(this.carRig.root);
    this.carRig.dispose();
    this.carRig = createFlyingCar(
      this.textures.carbonFiber,
      this.textures.crackedGlass,
      this.currentPaint,
      this.currentModel,
      this.isSoftwareGl
    );
    this.carRig.root.position.copy(this.pos);
    this.carRig.root.rotation.set(0, this.yaw, 0);
    this.carRig.setRoleVisuals(this.role, this.sirenActive, this.clock.elapsedTime);
    this.scene.add(this.carRig.root);
    this.integrityPct = 100;
  }

  private showRoleNotice(msg: string, durationSec = 3.8): void {
    this.roleNotification = msg;
    this.roleNotificationTimer = durationSec;
  }

  public getRole(): PlayerRole {
    return this.role;
  }

  public setRole(nextRole: PlayerRole): void {
    if (this.role === nextRole) return;
    this.audio.unlock();

    this.civilianRig.root.visible = false;
    this.policePlayerRig.root.visible = false;
    this.presidentPlayerRig.root.visible = false;

    this.role = nextRole;

    if (!this.inVehicle) {
      this.humanRig.root.position.copy(this.humanPos);
      this.humanRig.root.rotation.set(0, this.humanYaw, 0);
      this.humanRig.setPoseIdle();
      this.humanRig.root.visible = true;
    }

    if (nextRole !== 'driver') {
      // Clear any active traffic stop / fine if stepping up as YPX Police or President
      this.wantedStars = 0;
      this.violationLabel = null;
      this.violationBannerTimer = 0;
      this.stopStage = 'none';
      this.stopTimer = 0;
      this.stopPendingFine = null;
      this.activeFine = null;
      this.bustedTimer = 0;
      this.escapeTimer = 0;
      this.officerRig.setWritingPose(false, 0);
      this.officerRig.setPoseIdle();
      this.officerRig.root.visible = false;
    }

    if (nextRole === 'driver') {
      this.sirenActive = false;
      this.showRoleNotice('Oddiy haydovchi rejimi: Yo‘l qoidalariga amal qiling!', 3.2);
    } else if (nextRole === 'police') {
      this.sirenActive = true;
      this.showRoleNotice('YPX Politsiyachi rejimi: Qoidabuzar va avariya mashinalarni ushlang!', 4.4);
    } else {
      this.sirenActive = true;
      this.showRoleNotice('Prezident Korteji: 2 ta YPX eskorti va to‘liq imtiyoz yoqildi!', 4.4);
    }

    this.carRig.setRoleVisuals(this.role, this.sirenActive, this.clock.elapsedTime);
  }

  public toggleSiren(): boolean {
    if (this.role === 'driver') return false;
    this.audio.unlock();
    this.sirenActive = !this.sirenActive;
    this.carRig.setRoleVisuals(this.role, this.sirenActive, this.clock.elapsedTime);
    this.showRoleNotice(
      this.sirenActive ? 'Sirena va mayoqchalar yoqildi' : 'Sirena o‘chirildi',
      2.0
    );
    return this.sirenActive;
  }

  public jumpToSkyCity(): void {
    if (this.gameOver || this.stopStage !== 'none') return;
    this.audio.unlock();
    const currentlySky = this.pos.y >= SKY_CITY_Y - 14;
    if (currentlySky) {
      this.pos.set(0, 0.05, 85);
      this.yaw = 0;
      this.showRoleNotice('Pastki Neo-Toshkent shahriga tushildi', 3.0);
    } else {
      this.pos.set(0, SKY_CITY_Y + 0.1, 610);
      this.yaw = 0;
      this.showRoleNotice('20x Osmon Shahriga xush kelibsiz!', 3.6);
    }
    this.vel.set(0, 0, 0);
    this.pitchAngle = 0;
    this.rollAngle = 0;
    this.mode = 'drive';
    this.flightBlend = 0;
    this.autopilot = false;
    this.grounded = true;
    this.inVehicle = true;
    this.humanRig.root.visible = false;
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public repairVehicle(): void {
    this.carRig.repairDamage();
    this.integrityPct = 100;
  }

  public acknowledgeFine(): void {
    if (!this.activeFine && this.stopStage !== 'ticket') return;
    this.activeFine = null;
    this.stopPendingFine = null;
    this.stopStage = 'none';
    this.stopTimer = 0;
    this.stopDuration = 0;
    this.officerRig.setWritingPose(false, 0);
    this.officerRig.setPoseIdle();
    this.officerRig.root.visible = false;
    this.humanRig.setPoseIdle();
    this.wantedStars = 0;
    this.violationLabel = null;
    this.violationBannerTimer = 0;
    this.bustedTimer = 0;
    this.escapeTimer = 0;
    this.audio.updatePoliceSiren(false, 0, this.clock.elapsedTime);
  }

  public resetVehicle(): void {
    this.pos.set(0, 0.05, 85);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.pitchAngle = 0;
    this.rollAngle = 0;
    this.angVelYaw = 0;
    this.angVelPitch = 0;
    this.angVelRoll = 0;
    this.steerAngle = 0;
    this.mode = 'drive';
    this.autopilot = false;
    this.engineRunning = true;
    this.inVehicle = true;
    this.humanPos.set(-2, 0.05, 85);
    this.humanVel.set(0, 0, 0);
    this.humanYaw = 0;
    this.humanRig.setPoseIdle();
    this.humanRig.root.visible = false;
    this.officerRig.setPoseIdle();
    this.officerRig.root.visible = false;
    this.stopStage = 'none';
    this.stopTimer = 0;
    this.stopDuration = 0;
    this.stopPendingFine = null;
    this.fuelPct = 100;
    this.survivalSec = 0;
    this.waveLevel = 1;
    this.wantedStars = 0;
    this.violationLabel = null;
    this.violationBannerTimer = 0;
    this.activeFine = null;
    this.totalFinesCount = 0;
    this.totalFinesSom = 0;
    this.escapeTimer = 0;
    this.bustedTimer = 0;
    this.speedingTimer = 0;
    this.wrongWayTimer = 0;
    this.policeBustTimer = 0;
    this.policeArrests = 0;
    this.policeFinesCollectedSom = 0;
    this.trafficLightCooldowns.clear();
    this.radarCooldowns.clear();
    this.stopCooldowns.clear();
    this.gameOver = false;
    this.gameOverReason = null;
    this.strandedTimer = 0;
    this.autopilotWaypointIdx = 0;
    this.flightBlend = 0;
    this.boostEnergy = 100;
    this.integrityPct = 100;
    this.carRig.repairDamage();
    this.carRig.setRoleVisuals(this.role, this.sirenActive, 0);
    this.grounded = true;
    this.ringsCollected = 0;
    this.audio.updatePoliceSiren(false, 0, 0);
    this.world.resetRings();
    this.world.resetSurvivalEntities();
    this.world.setSurvivalVisuals(this.survivalMode);
    this.callbacks.onRingCollected?.(0, this.world.ringGates.length);
  }

  private computeAutopilotControls(): {
    throttle: number;
    steer: number;
    vertical: number;
    boost: boolean;
  } {
    let targetGate = this.world.ringGates[this.autopilotWaypointIdx];
    if (!targetGate || targetGate.collected) {
      const nextUncollected = this.world.ringGates.findIndex((g) => !g.collected);
      if (nextUncollected !== -1) {
        this.autopilotWaypointIdx = nextUncollected;
      } else {
        if (this.pos.distanceTo(targetGate.position) < 28) {
          this.autopilotWaypointIdx =
            (this.autopilotWaypointIdx + 1) % this.world.ringGates.length;
        }
      }
      targetGate = this.world.ringGates[this.autopilotWaypointIdx];
    }

    const def = RING_GATE_DEFS[this.autopilotWaypointIdx] ?? RING_GATE_DEFS[0];
    _toTarget.set(def.x - this.pos.x, def.y - this.pos.y, def.z - this.pos.z);

    const targetYaw = Math.atan2(-_toTarget.x, -_toTarget.z);
    let yawError = targetYaw - this.yaw;
    while (yawError > Math.PI) yawError -= Math.PI * 2;
    while (yawError < -Math.PI) yawError += Math.PI * 2;

    const steer = THREE.MathUtils.clamp(yawError * 1.45, -1, 1);

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const aheadGround = surfaceHeightAt(
      this.pos.x + _forward.x * 38,
      this.pos.z + _forward.z * 38,
      this.pos.y + 40
    );
    const minSafeAlt = Math.max(def.y, aheadGround + 15);
    const altError = minSafeAlt - this.pos.y;
    const vertical = THREE.MathUtils.clamp(altError * 0.12, -0.85, 1.0);

    const distToGate = Math.hypot(_toTarget.x, _toTarget.z);
    const aligned = Math.abs(yawError) < 0.45;
    const boost = aligned && distToGate > 130 && this.boostEnergy > 42;

    return {
      throttle: aligned ? 0.96 : 0.68,
      steer,
      vertical,
      boost,
    };
  }

  private updatePhysics(dt: number, elapsed: number): void {
    this.crashCooldown = Math.max(0, this.crashCooldown - dt);
    this.cameraShake = Math.max(0, this.cameraShake - 2.4 * dt);
    this.roleNotificationTimer = Math.max(0, this.roleNotificationTimer - dt);
    this.trafficCrashSoundTimer = Math.max(0, this.trafficCrashSoundTimer - dt);
    if (this.roleNotificationTimer <= 0) {
      this.roleNotification = null;
    }

    // Survival Fuel Drain & Escalating Survival Timer
    if (this.survivalMode && !this.gameOver) {
      this.survivalSec += dt;
      this.waveLevel = Math.min(4, 1 + Math.floor(this.survivalSec / 30));
      if (this.engineRunning && this.inVehicle) {
        const drainRate =
          (this.mode === 'flight'
            ? this.inputs.boost
              ? 2.4
              : 1.1
            : this.inputs.boost
              ? 1.9
              : 0.72) / 3.0;
        this.fuelPct = Math.max(0, this.fuelPct - drainRate * dt);
        if (this.fuelPct <= 0) {
          this.engineRunning = false;
          this.autopilot = false;
          this.audio.playShutdown();
        }
      }
      if (this.fuelPct <= 0 && this.vel.length() < 2.2 && !this.nearFuelStation) {
        this.strandedTimer += dt;
        if (this.strandedTimer > 4.5) {
          this.gameOver = true;
          this.gameOverReason = 'fuel';
          this.bestSurvivalSec = Math.max(this.bestSurvivalSec, Math.floor(this.survivalSec));
        }
      } else {
        this.strandedTimer = 0;
      }
    }

    const targetBlend = this.mode === 'flight' ? 1 : 0;
    this.flightBlend = THREE.MathUtils.damp(this.flightBlend, targetBlend, 5.2, dt);

    const controlsLocked =
      this.gameOver || this.activeFine !== null || this.stopStage !== 'none';
    if (this.stopStage !== 'none') {
      this.vel.x *= Math.exp(-9 * dt);
      this.vel.z *= Math.exp(-9 * dt);
    }

    let throttle =
      controlsLocked || !this.inVehicle
        ? 0
        : (this.inputs.forward ? 1 : 0) - (this.inputs.backward ? 1 : 0);
    let steerInput =
      controlsLocked || !this.inVehicle
        ? 0
        : (this.inputs.left ? 1 : 0) - (this.inputs.right ? 1 : 0);
    let verticalInput =
      controlsLocked || !this.inVehicle
        ? 0
        : (this.inputs.up ? 1 : 0) - (this.inputs.down ? 1 : 0);
    let wantsBoost =
      !controlsLocked &&
      this.inVehicle &&
      this.inputs.boost &&
      (throttle !== 0 || this.mode === 'flight');

    if (
      this.autopilot &&
      this.inVehicle &&
      this.mode === 'flight' &&
      this.engineRunning &&
      !controlsLocked
    ) {
      const ai = this.computeAutopilotControls();
      throttle = ai.throttle;
      steerInput = ai.steer;
      verticalInput = ai.vertical;
      wantsBoost = ai.boost;
    }

    // Engine off cuts thrust and vertical lift, allowing natural braking/gliding
    if (!this.engineRunning) {
      if (throttle > 0) throttle = 0;
      verticalInput = 0;
      wantsBoost = false;
    }

    const isBoosting = wantsBoost && this.boostEnergy > 1;
    if (isBoosting) {
      this.boostEnergy = Math.max(0, this.boostEnergy - 20 * dt);
    } else {
      this.boostEnergy = Math.min(100, this.boostEnergy + 16 * dt);
    }

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const forwardSpeed = this.vel.dot(_forward);
    const lateralSpeed = this.vel.dot(_right);

    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, steerInput * 0.40, 8.5, dt);
    const handling = getDriveHandling(this.currentModel);

    if (this.mode === 'drive') {
      const maxSpeed = isBoosting ? handling.boostMaxSpeed : handling.maxSpeed;
      const accel = isBoosting ? handling.boostAccel : handling.accel;

      if (throttle > 0 && this.engineRunning) {
        const speedFactor = Math.max(0.08, 1 - Math.max(0, forwardSpeed) / maxSpeed);
        this.vel.addScaledVector(_forward, throttle * accel * speedFactor * dt);
      } else if (throttle < 0) {
        if (forwardSpeed > 2) {
          this.vel.addScaledVector(_forward, -handling.brakeDecel * dt);
        } else if (this.engineRunning) {
          const revFactor = Math.max(0.08, 1 - Math.max(0, -forwardSpeed) / handling.reverseMax);
          this.vel.addScaledVector(_forward, -16 * revFactor * dt);
        }
      }

      const drag = throttle === 0 ? 1.25 : 0.24;
      this.vel.addScaledVector(_forward, -forwardSpeed * drag * dt);
      const grip = this.grounded ? handling.lateralGrip : 0.9;
      this.vel.addScaledVector(_right, -lateralSpeed * grip * dt);

      const speedTurnScale = Math.min(1, Math.abs(forwardSpeed) / 7.5);
      const highSpeedDamp =
        1 / (1 + Math.max(0, Math.abs(forwardSpeed) - 18) * 0.018 * (handling.highSpeedSteerDamp / 0.35));
      const turnDir = forwardSpeed >= -0.5 ? 1 : -1;
      this.yaw += steerInput * handling.steerRate * speedTurnScale * highSpeedDamp * turnDir * dt;

      this.vel.y -= handling.gravity * dt;
    } else {
      const maxAirSpeed = isBoosting ? 138 : 82;
      const thrustAccel = isBoosting ? 84 : 50;

      if (throttle !== 0) {
        if (throttle > 0 && this.engineRunning) {
          const factor = Math.max(0.08, 1 - Math.max(0, forwardSpeed) / maxAirSpeed);
          this.vel.addScaledVector(_forward, throttle * thrustAccel * factor * dt);
        } else if (throttle < 0) {
          if (forwardSpeed > 2) {
            // Airbrake deceleration
            this.vel.addScaledVector(_forward, -48 * dt);
          } else if (this.engineRunning) {
            const revFactor = Math.max(0.08, 1 - Math.max(0, -forwardSpeed) / 34);
            this.vel.addScaledVector(_forward, -28 * revFactor * dt);
          }
        }
      }

      this.vel.addScaledVector(_forward, -forwardSpeed * (throttle === 0 ? 0.52 : 0.14) * dt);
      this.vel.addScaledVector(_right, -lateralSpeed * 3.0 * dt);

      this.yaw += steerInput * 1.6 * dt;

      if (this.engineRunning) {
        const targetVy = verticalInput * (isBoosting ? 38 : 28);
        this.vel.y = THREE.MathUtils.damp(this.vel.y, targetVy, 4.6, dt);
      } else {
        // Gentle powerless glide downward
        this.vel.y = Math.max(-24, this.vel.y - 12 * dt);
      }
    }

    // Apply & damp rigid-body angular velocities from crash torques
    this.yaw += this.angVelYaw * dt;
    this.angVelYaw *= Math.exp(-4.2 * dt);
    this.angVelPitch *= Math.exp(-5.0 * dt);
    this.angVelRoll *= Math.exp(-5.0 * dt);

    this.pos.addScaledVector(this.vel, dt);

    // 1. Building Lateral Collisions (Ground + 20x Sky City) + Real Rigid-Body Crash Crumpling
    const carRadius = 2.1;
    const collideCarWithBuildings = (defs: typeof BUILDING_DEFS) => {
      for (let i = 0; i < defs.length; i++) {
        const b = defs[i];
        const baseY = b.y;
        const topY = b.y + b.height;
        if (this.pos.y >= baseY - 1.8 && this.pos.y < topY - 0.8) {
          const halfW = b.width * 0.5 + carRadius;
          const halfD = b.depth * 0.5 + carRadius;
          const dx = this.pos.x - b.x;
          const dz = this.pos.z - b.z;
          if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
            const overlapX = halfW - Math.abs(dx);
            const overlapZ = halfD - Math.abs(dz);
            if (overlapX < overlapZ) {
              const nx = dx >= 0 ? 1 : -1;
              const impactSpeed = Math.abs(this.vel.x);
              this.pos.x += nx * overlapX;
              this.vel.x *= -0.45;
              this.vel.z *= 0.82;
              this.triggerImpact(-nx, 0, 0, impactSpeed);
            } else {
              const nz = dz >= 0 ? 1 : -1;
              const impactSpeed = Math.abs(this.vel.z);
              this.pos.z += nz * overlapZ;
              this.vel.z *= -0.45;
              this.vel.x *= 0.82;
              this.triggerImpact(0, 0, -nz, impactSpeed);
            }
          }
        }
      }
    };
    collideCarWithBuildings(BUILDING_DEFS);
    if (this.pos.y >= SKY_CITY_Y - 10) {
      collideCarWithBuildings(SKY_BUILDING_DEFS);
    }

    // 2. AI Traffic Car Collisions (All Vehicle Types across Ground & Sky City)
    for (let i = 0; i < this.world.trafficCars.length; i++) {
      const tc = this.world.trafficCars[i];
      if (tc.hitCooldown > 0) continue;
      const dx = this.pos.x - tc.position.x;
      const dy = this.pos.y - tc.position.y;
      const dz = this.pos.z - tc.position.z;
      const dist = Math.hypot(dx, dy * 1.4, dz);
      if (dist < 3.7 && dist > 0.001) {
        tc.hitCooldown = 0.45;
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;
        const relVx = this.vel.x - tc.velocity.x;
        const relVz = this.vel.z - tc.velocity.z;
        const impactSpeed = Math.hypot(relVx, relVz);

        this.pos.x += nx * (3.7 - dist);
        this.pos.z += nz * (3.7 - dist);
        this.vel.x = this.vel.x * 0.52 + nx * 13;
        this.vel.z = this.vel.z * 0.52 + nz * 13;
        tc.knockVel.set(-nx * 10, tc.isFlying ? -ny * 5 : 0, -nz * 10);

        this.triggerImpact(-nx, -ny, -nz, Math.max(12, impactSpeed));
        if (this.inVehicle && impactSpeed > 11) {
          if (this.role === 'driver') {
            this.addViolation('Yo‘l-transport hodisasi!');
          } else if (this.role === 'police' && tc.violatorReason) {
            tc.crashedTimer = Math.max(tc.crashedTimer, 4.0);
          }
        }
      }
    }

    // 2b. On-Foot Human Avatar Movement Physics
    let activeSpeedMps = Math.abs(forwardSpeed);
    if (!this.inVehicle && !controlsLocked) {
      const walkThrottle = (this.inputs.forward ? 1 : 0) - (this.inputs.backward ? 1 : 0);
      const walkSteer = (this.inputs.left ? 1 : 0) - (this.inputs.right ? 1 : 0);
      this.humanYaw += walkSteer * 2.8 * dt;

      const targetWalkSpeed = walkThrottle * (this.inputs.boost ? 10.5 : 5.2);
      const hxFwd = -Math.sin(this.humanYaw);
      const hzFwd = -Math.cos(this.humanYaw);

      this.humanVel.x = THREE.MathUtils.damp(this.humanVel.x, hxFwd * targetWalkSpeed, 11, dt);
      this.humanVel.z = THREE.MathUtils.damp(this.humanVel.z, hzFwd * targetWalkSpeed, 11, dt);

      if (this.inputs.up && this.humanGrounded) {
        this.humanVel.y = 8.4;
        this.humanGrounded = false;
      }
      this.humanVel.y -= 24 * dt;

      this.humanPos.addScaledVector(this.humanVel, dt);

      // Building collision for human (Ground + Sky City)
      const hRad = 0.48;
      const collideHumanWithBuildings = (defs: typeof BUILDING_DEFS) => {
        for (let i = 0; i < defs.length; i++) {
          const b = defs[i];
          if (this.humanPos.y >= b.y - 1.5 && this.humanPos.y < b.y + b.height - 0.5) {
            const hw = b.width * 0.5 + hRad;
            const hd = b.depth * 0.5 + hRad;
            const dx = this.humanPos.x - b.x;
            const dz = this.humanPos.z - b.z;
            if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
              if (hw - Math.abs(dx) < hd - Math.abs(dz)) {
                this.humanPos.x += (dx >= 0 ? 1 : -1) * (hw - Math.abs(dx));
              } else {
                this.humanPos.z += (dz >= 0 ? 1 : -1) * (hd - Math.abs(dz));
              }
            }
          }
        }
      };
      collideHumanWithBuildings(BUILDING_DEFS);
      if (this.humanPos.y >= SKY_CITY_Y - 10) {
        collideHumanWithBuildings(SKY_BUILDING_DEFS);
      }

      // Parked car bump separation
      const cdx = this.humanPos.x - this.pos.x;
      const cdz = this.humanPos.z - this.pos.z;
      const cdist = Math.hypot(cdx, cdz);
      if (cdist < 2.2 && cdist > 0.001 && Math.abs(this.humanPos.y - this.pos.y) < 2.2) {
        this.humanPos.x += (cdx / cdist) * (2.2 - cdist);
        this.humanPos.z += (cdz / cdist) * (2.2 - cdist);
      }

      const hGround = Math.max(
        WATER_LEVEL + 0.1,
        surfaceHeightAt(this.humanPos.x, this.humanPos.z, this.humanPos.y + 0.8)
      );
      if (this.humanPos.y <= hGround + 0.05 && this.humanVel.y <= 0.4) {
        this.humanPos.y = hGround;
        this.humanVel.y = 0;
        this.humanGrounded = true;
      } else {
        this.humanGrounded = false;
      }

      const hMoveSpeed = Math.hypot(this.humanVel.x, this.humanVel.z);
      activeSpeedMps = hMoveSpeed;
      this.humanRig.root.position.copy(this.humanPos);
      this.humanRig.root.rotation.set(0, this.humanYaw, 0);
      this.humanRig.updateWalk(dt, walkThrottle >= 0 ? hMoveSpeed : -hMoveSpeed, !this.humanGrounded);
    }

    // 3. World Perimeter Cushion
    const maxPlayRadius = WORLD_HALF - 130;
    const distFromCenter = Math.hypot(this.pos.x, this.pos.z);
    if (distFromCenter > maxPlayRadius) {
      const nx = this.pos.x / distFromCenter;
      const nz = this.pos.z / distFromCenter;
      this.pos.x = nx * maxPlayRadius;
      this.pos.z = nz * maxPlayRadius;
      const outDot = this.vel.x * nx + this.vel.z * nz;
      if (outDot > 0) {
        this.vel.x -= nx * outDot * 1.3;
        this.vel.z -= nz * outDot * 1.3;
      }
    }

    if (this.pos.y > 420) {
      this.pos.y = 420;
      if (this.vel.y > 0) this.vel.y = 0;
    }

    // 4. Ground / Rooftop Contact & Water Floating Buoyancy Physics
    const rawGroundY = surfaceHeightAt(this.pos.x, this.pos.z, this.pos.y);
    const groundY = Math.max(WATER_LEVEL + 0.15, rawGroundY);
    const isWater = rawGroundY <= WATER_LEVEL + 0.15;

    if (isWater && this.pos.y <= WATER_LEVEL + 1.2) {
      const waveY = WATER_LEVEL + Math.sin(elapsed * 3.8 + this.pos.x * 0.14) * 0.32;
      const targetWaterY = waveY + 0.35;
      this.pos.y = THREE.MathUtils.damp(this.pos.y, targetWaterY, 8.5, dt);
      this.vel.y = Math.sin(elapsed * 4.2 + this.pos.z * 0.12) * 0.6;
      this.vel.x *= Math.exp(-2.8 * dt);
      this.vel.z *= Math.exp(-2.8 * dt);
      this.grounded = true;
    } else {
      const hoverClearance = this.engineRunning ? this.flightBlend * 1.35 : 0;
      const minY = groundY + hoverClearance;

      if (this.pos.y <= minY + 0.08 && this.vel.y <= 1.2) {
        if (this.vel.y < -15) {
          const downSpeed = Math.abs(this.vel.y);
          this.triggerImpact(0, -1, 0, downSpeed);
          this.pos.y = minY;
          // Natural elastic rebound on hard slam
          this.vel.y = Math.min(8, downSpeed * 0.25);
          this.grounded = false;
        } else {
          this.pos.y = minY;
          this.vel.y = Math.max(0, this.vel.y);
          this.grounded = this.mode === 'drive' || !this.engineRunning;
        }
      } else {
        this.grounded = false;
      }
    }

    let targetPitch = 0;
    let targetRoll = 0;
    if (this.grounded && this.flightBlend < 0.35) {
      const aheadY = surfaceHeightAt(
        this.pos.x + _forward.x * 2.1,
        this.pos.z + _forward.z * 2.1,
        this.pos.y + 1.5
      );
      const behindY = surfaceHeightAt(
        this.pos.x - _forward.x * 2.1,
        this.pos.z - _forward.z * 2.1,
        this.pos.y + 1.5
      );
      const brakingDive = throttle < 0 && forwardSpeed > 3 ? -0.022 : throttle > 0 ? 0.015 : 0;
      targetPitch =
        THREE.MathUtils.clamp(Math.atan2(aheadY - behindY, 4.2), -0.45, 0.45) + brakingDive;
      targetRoll = steerInput * Math.min(1, Math.abs(forwardSpeed) / 36) * handling.rollFactor;
    } else {
      targetPitch =
        THREE.MathUtils.clamp(this.vel.y * 0.016, -0.35, 0.35) -
        throttle * 0.06 * this.flightBlend;
      targetRoll = steerInput * 0.42 * this.flightBlend;
    }

    this.pitchAngle = THREE.MathUtils.damp(
      this.pitchAngle,
      targetPitch + this.angVelPitch * 0.28,
      8,
      dt
    );
    this.rollAngle = THREE.MathUtils.damp(
      this.rollAngle,
      targetRoll + this.angVelRoll * 0.28,
      7,
      dt
    );

    this.carRig.root.position.copy(this.pos);
    this.carRig.root.rotation.set(0, this.yaw, 0);

    this.carRig.setRoleVisuals(this.role, this.sirenActive, elapsed);
    const braking = throttle < 0 && forwardSpeed > 1.5;
    this.carRig.updateVisuals({
      dt,
      elapsed,
      flightBlend: this.flightBlend,
      speedMps: forwardSpeed,
      steerAngle: this.steerAngle,
      braking,
      boosting: isBoosting,
      engineRunning: this.engineRunning,
      pitchVisual: this.pitchAngle,
      rollVisual: this.rollAngle,
      integrityPct: this.integrityPct,
    });

    const altAboveSurface = Math.max(0, this.pos.y - groundY);
    this.contactShadowMesh.position.set(this.pos.x, groundY + 0.06, this.pos.z);
    this.contactShadowMesh.rotation.y = this.yaw;
    this.contactShadowMesh.scale.setScalar(1 + Math.min(1.8, altAboveSurface * 0.04));
    (this.contactShadowMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.05,
      0.56 - altAboveSurface * 0.022
    );

    const sunFocus = this.inVehicle ? this.pos : this.humanPos;
    this.world.sunLight.position.set(
      sunFocus.x + 160,
      sunFocus.y + 210,
      sunFocus.z + 120
    );
    this.world.sunLight.target.position.copy(sunFocus);
    this.world.sunLight.target.updateMatrixWorld();

    for (let i = 0; i < this.world.ringGates.length; i++) {
      const rg = this.world.ringGates[i];
      if (!rg.collected && this.pos.distanceTo(rg.position) < rg.radius + 2.2) {
        rg.collected = true;
        rg.innerRingMat.color.setHex(0x10b981);
        rg.innerRingMat.emissive.setHex(0x10b981);
        this.ringsCollected++;
        this.boostEnergy = Math.min(100, this.boostEnergy + 35);
        if (this.survivalMode) {
          this.fuelPct = Math.min(100, this.fuelPct + 16);
          if (this.integrityPct < 100) {
            this.integrityPct = Math.min(100, this.integrityPct + 10);
            this.carRig.partialRepair(0.2);
          }
        }
        this.audio.playRingCollect();
        this.callbacks.onRingCollected?.(
          this.ringsCollected,
          this.world.ringGates.length
        );
      }
    }

    // Fuel Station Detection & Auto/Manual Refueling (Ground + Sky City)
    const playerRefPos = this.inVehicle ? this.pos : this.humanPos;
    this.nearVehicle =
      !this.inVehicle &&
      Math.hypot(this.humanPos.x - this.pos.x, this.humanPos.z - this.pos.z) < 5.6 &&
      Math.abs(this.humanPos.y - this.pos.y) < 3.6;

    this.nearFuelStation = false;
    this.refueling = false;
    for (let i = 0; i < this.world.fuelStations.length; i++) {
      const fs = this.world.fuelStations[i];
      const dPlayer = Math.hypot(playerRefPos.x - fs.bayPos.x, playerRefPos.z - fs.bayPos.z);
      const dCar = Math.hypot(this.pos.x - fs.bayPos.x, this.pos.z - fs.bayPos.z);
      if (dPlayer < fs.radius && Math.abs(playerRefPos.y - fs.bayPos.y) < 4.8) {
        this.nearFuelStation = true;
        if (
          dCar < fs.radius + 4 &&
          Math.abs(this.pos.y - fs.bayPos.y) < 4.8 &&
          this.vel.length() < 4.5 &&
          this.fuelPct < 99.9
        ) {
          this.refueling = true;
          this.fuelPct = Math.min(100, this.fuelPct + 32 * dt);
          this.fuelPumpSoundTimer -= dt;
          if (this.fuelPumpSoundTimer <= 0) {
            this.fuelPumpSoundTimer = 0.45;
            this.audio.playFuelPump();
          }
        }
      }
    }

    // Survival Mode: Supply Pickups (Fuel & Repair)
    if (this.survivalMode) {
      for (let i = 0; i < this.world.supplyPickups.length; i++) {
        const sp = this.world.supplyPickups[i];
        sp.group.visible = !sp.collected;
        if (!sp.collected && !this.gameOver && this.pos.distanceTo(sp.position) < 5.8) {
          sp.collected = true;
          sp.respawnTimer = 20;
          sp.group.visible = false;
          if (sp.kind === 'fuel') {
            this.fuelPct = Math.min(100, this.fuelPct + 45);
            this.boostEnergy = Math.min(100, this.boostEnergy + 40);
            this.audio.playPickup('fuel');
          } else {
            this.integrityPct = Math.min(100, this.integrityPct + 42);
            if (this.integrityPct >= 99) {
              this.integrityPct = 100;
              this.carRig.repairDamage();
            } else {
              this.carRig.partialRepair(0.55);
            }
            this.audio.playPickup('repair');
          }
        }
      }
    }

    // Lawful Traffic Rules, Pedestrians & YPX Police Pursuit (ONLY pursues on rule violations!)
    this.updatePoliceAndRules(dt, elapsed, forwardSpeed);

    // Ground-scraping sparks when driving fast with a bent/damaged chassis
    this.scrapeSparkTimer = Math.max(0, this.scrapeSparkTimer - dt);
    if (this.grounded && this.integrityPct < 55 && Math.abs(forwardSpeed) > 15 && this.scrapeSparkTimer <= 0) {
      this.scrapeSparkTimer = 0.24;
      if (this.sparkLife <= 0.1) {
        this.spawnCrashSparks(this.pos, 0.25);
      }
    }

    this.updateSpeedParticles(dt, forwardSpeed, isBoosting);
    this.updateCrashSparks(dt);
    this.updateCrashDebris(dt);
    this.updateEngineSmoke(dt, _forward);
    this.audio.update({
      speedMps: this.inVehicle ? forwardSpeed : 0,
      flightBlend: this.flightBlend,
      throttle,
      braking,
      grounded: this.grounded,
      boosting: isBoosting,
      engineRunning: this.engineRunning && this.inVehicle,
    });
    this.updateCamera(dt, activeSpeedMps, isBoosting);

    if (elapsed - this.lastTelemetryTime > 0.065) {
      this.lastTelemetryTime = elapsed;
      const totalSpeedMps = this.inVehicle ? this.vel.length() : activeSpeedMps;
      const activePos = this.inVehicle ? this.pos : this.humanPos;
      const activeYaw = this.inVehicle ? this.yaw : this.humanYaw;
      const headingDeg = (((-activeYaw * 180) / Math.PI) % 360 + 360) % 360;
      const skyCityActive =
        activePos.y >= SKY_CITY_Y - 14 &&
        Math.hypot(activePos.x, activePos.z) <= SKY_CITY_RADIUS + 80;
      const violators: Array<{ x: number; z: number; y: number; reason: string }> = [];
      for (let i = 0; i < this.world.trafficCars.length; i++) {
        const tc = this.world.trafficCars[i];
        if (tc.violatorReason) {
          violators.push({
            x: tc.position.x,
            z: tc.position.z,
            y: tc.position.y,
            reason: tc.violatorReason,
          });
        }
      }

      this.callbacks.onTelemetry({
        speedKmh: Math.round(totalSpeedMps * 3.6),
        altitudeM: Math.max(0, Math.round(activePos.y)),
        mode: this.mode,
        role: this.role,
        sirenActive: this.sirenActive,
        autopilot: this.autopilot,
        engineRunning: this.engineRunning,
        inVehicle: this.inVehicle,
        survivalMode: this.survivalMode,
        fuelPct: Math.round(this.fuelPct),
        survivalSec: Math.floor(this.survivalSec),
        bestSurvivalSec: Math.max(this.bestSurvivalSec, Math.floor(this.survivalSec)),
        wantedStars: this.wantedStars,
        violationLabel:
          this.violationBannerTimer > 0 || this.wantedStars > 0 || this.stopStage !== 'none'
            ? this.violationLabel
            : null,
        roleNotification: this.roleNotificationTimer > 0 ? this.roleNotification : null,
        trafficStopStage: this.stopStage,
        trafficStopProgress:
          this.stopStage === 'none'
            ? 0
            : this.stopStage === 'ticket'
              ? 1
              : Math.min(1, this.stopTimer / Math.max(0.01, this.stopDuration)),
        activeFine: this.activeFine,
        totalFinesCount: this.totalFinesCount,
        totalFinesSom: this.totalFinesSom,
        policeArrests: this.policeArrests,
        policeFinesCollectedSom: this.policeFinesCollectedSom,
        nearestViolatorDist:
          this.nearestViolatorDist !== null ? Math.round(this.nearestViolatorDist) : null,
        nearestViolatorReason: this.nearestViolatorReason,
        speedLimitKmh: this.currentSpeedLimitKmh,
        skyCityActive,
        nearFuelStation: this.nearFuelStation,
        refueling: this.refueling,
        nearVehicle: this.nearVehicle,
        waveLevel: this.waveLevel,
        gameOver: this.gameOver,
        gameOverReason: this.gameOverReason,
        flightBlend: this.flightBlend,
        boostEnergy: Math.round(this.boostEnergy),
        integrityPct: this.integrityPct,
        isBoosting,
        ringsCollected: this.ringsCollected,
        totalRings: this.world.ringGates.length,
        headingDeg: Math.round(headingDeg),
        pitchDeg: Math.round((this.pitchAngle * 180) / Math.PI),
        zoneName: getZoneName(activePos.x, activePos.z, activePos.y),
        grounded: this.inVehicle ? this.grounded : this.humanGrounded,
        minimap: {
          playerX: activePos.x,
          playerY: activePos.y,
          playerZ: activePos.z,
          playerYaw: activeYaw,
          carX: this.pos.x,
          carZ: this.pos.z,
          police: this.world.policeCars.map((pc) => ({
            x: pc.position.x,
            z: pc.position.z,
            y: pc.position.y,
            chasing: pc.chasing || pc.targetTrafficId !== null,
          })),
          violators,
          fuelStations: this.world.fuelStations.map((fs) => ({
            x: fs.position.x,
            z: fs.position.z,
            y: fs.position.y,
          })),
          trafficLights: this.world.trafficLights.map((tl) => ({
            x: tl.position.x,
            z: tl.position.z,
            y: tl.position.y,
            state: tl.state,
          })),
          speedRadars: this.world.speedRadars.map((rd) => ({
            x: rd.position.x,
            z: rd.position.z,
            y: rd.position.y,
            limitKmh: rd.limitKmh,
          })),
          airplanes: this.world.airplanes.map((ap) => ({
            x: ap.position.x,
            z: ap.position.z,
            yaw: ap.yaw,
          })),
        },
      });
    }
  }

  private addViolation(label: string): void {
    if (this.gameOver) return;
    this.wantedStars = Math.min(3, this.wantedStars + 1);
    this.violationLabel = label;
    this.violationBannerTimer = 5.0;
    this.escapeTimer = 0;
    this.audio.playViolationAlert();
  }

  private computeFineTicket(): FineTicketInfo {
    const label = this.violationLabel ?? 'Yo‘l harakati qoidasi buzildi!';
    let baseAmount = 510000;
    let officerNote =
      'YPX inspektori sizni to‘xtatib, ma’muriy jarima bayonnomasi rasmiylashtirdi.';

    if (label.includes('Qizil chiroq')) {
      baseAmount = 680000;
      officerNote =
        'Svetoforning taqiqlovchi qizil chirog‘idan o‘tganingiz uchun ma’muriy jarima yozildi.';
    } else if (label.includes('Piyoda')) {
      baseAmount = 1020000;
      officerNote =
        'Piyodalar xavfsizligiga xavf tug‘dirilgani uchun oshirilgan jarima rasmiylashtirildi.';
    } else if (label.includes('hodisasi')) {
      baseAmount = 850000;
      officerNote =
        'Yo‘l-transport hodisasi sodir etilgani yuzasidan YPX bayonnomasi tuzildi.';
    } else if (label.includes('STOP')) {
      baseAmount = 540000;
      officerNote =
        'STOP nazorat belgisida to‘xtamasdan harakatlanganingiz uchun jarima rasmiylashtirildi.';
    } else if (label.includes('Qarama-qarshi')) {
      baseAmount = 1190000;
      officerNote =
        'Qarama-qarshi harakatlanish bo‘lagiga chiqilgani uchun qat’iy ma’muriy bayonnoma tuzildi.';
    } else if (label.includes('Radar') || label.includes('Tezlik')) {
      baseAmount = 510000;
      officerNote =
        'Radar yoki shahar hududida belgilangan tezlik me’yoridan oshganingiz uchun jarima yozildi.';
    }

    const mult = 1 + Math.max(0, this.wantedStars - 1) * 0.5;
    const amountSom = Math.round(baseAmount * mult);
    return {
      violation: label,
      amountSom,
      officerNote,
    };
  }

  private beginOfficerApproach(): void {
    const pc = this.world.policeCars[this.stopPoliceIdx] ?? this.world.policeCars[0];
    const prx = Math.cos(pc.yaw);
    const prz = -Math.sin(pc.yaw);
    const startX = pc.position.x - prx * 1.45;
    const startZ = pc.position.z - prz * 1.45;
    const startY = Math.max(WATER_LEVEL + 0.1, surfaceHeightAt(startX, startZ, pc.position.y + 1.5));

    this.officerStart.set(startX, startY, startZ);

    let dx = this.officerStart.x - this.humanPos.x;
    let dz = this.officerStart.z - this.humanPos.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;

    let tx = this.humanPos.x + dx * 1.45;
    let tz = this.humanPos.z + dz * 1.45;

    // Keep officer clear of the player's car body
    const carDx = tx - this.pos.x;
    const carDz = tz - this.pos.z;
    const carDist = Math.hypot(carDx, carDz);
    if (carDist < 2.25 && carDist > 0.001) {
      tx = this.pos.x + (carDx / carDist) * 2.25;
      tz = this.pos.z + (carDz / carDist) * 2.25;
    }

    const ty = Math.max(WATER_LEVEL + 0.1, surfaceHeightAt(tx, tz, this.humanPos.y + 1.5));
    this.officerTarget.set(tx, ty, tz);
    this.officerPos.copy(this.officerStart);
    this.officerYaw = Math.atan2(
      -(this.officerTarget.x - this.officerStart.x),
      -(this.officerTarget.z - this.officerStart.z)
    );
    this.officerRig.setPoseIdle();
    this.officerRig.root.position.copy(this.officerPos);
    this.officerRig.root.rotation.set(0, this.officerYaw, 0);
    this.officerRig.root.visible = true;
    this.audio.playDoorLatch(true);

    this.stopStage = 'approaching';
    this.stopTimer = 0;
    this.stopDuration = 2.35;
  }

  private startLiveTrafficStop(policeIdx: number): void {
    if (this.stopStage !== 'none' || this.gameOver) return;
    this.stopPendingFine = this.computeFineTicket();
    this.stopPoliceIdx = policeIdx;
    this.bustedTimer = 0;
    this.autopilot = false;
    this.engineRunning = false;
    this.vel.set(0, 0, 0);

    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);

    if (this.inVehicle) {
      this.inVehicle = false;
      const sx = this.pos.x - rx * 1.15;
      const sz = this.pos.z - rz * 1.15;
      const sy = Math.max(WATER_LEVEL + 0.1, surfaceHeightAt(sx, sz, this.pos.y + 1.5));
      const ex = this.pos.x - rx * 2.75 + fx * 0.45;
      const ez = this.pos.z - rz * 2.75 + fz * 0.45;
      const ey = Math.max(WATER_LEVEL + 0.1, surfaceHeightAt(ex, ez, this.pos.y + 1.5));

      this.driverExitStart.set(sx, sy, sz);
      this.driverExitTarget.set(ex, ey, ez);
      this.humanPos.copy(this.driverExitStart);
      this.humanVel.set(0, 0, 0);
      this.humanGrounded = true;
      this.humanYaw = Math.atan2(-(ex - sx), -(ez - sz));
      this.humanRig.setPoseIdle();
      this.humanRig.root.position.copy(this.humanPos);
      this.humanRig.root.rotation.set(0, this.humanYaw, 0);
      this.humanRig.root.visible = true;
      this.audio.playDoorLatch(true);

      this.stopStage = 'exiting';
      this.stopTimer = 0;
      this.stopDuration = 1.45;
    } else {
      this.driverExitTarget.copy(this.humanPos);
      this.humanVel.set(0, 0, 0);
      this.beginOfficerApproach();
    }
  }

  private updateTrafficStopSequence(dt: number, elapsed: number): void {
    if (this.stopStage === 'none') return;
    this.stopTimer += dt;
    const rawT = Math.min(1, this.stopTimer / Math.max(0.01, this.stopDuration));
    const smoothT = rawT * rawT * (3 - 2 * rawT);

    if (this.stopStage === 'exiting') {
      this.humanPos.lerpVectors(this.driverExitStart, this.driverExitTarget, smoothT);
      const pc = this.world.policeCars[this.stopPoliceIdx] ?? this.world.policeCars[0];
      const exitYaw = Math.atan2(
        -(this.driverExitTarget.x - this.driverExitStart.x),
        -(this.driverExitTarget.z - this.driverExitStart.z)
      );
      const facePoliceYaw = Math.atan2(
        -(pc.position.x - this.humanPos.x),
        -(pc.position.z - this.humanPos.z)
      );
      let targetYaw = exitYaw;
      if (rawT > 0.65) {
        let diff = facePoliceYaw - exitYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        targetYaw = exitYaw + diff * ((rawT - 0.65) / 0.35);
      }
      this.humanYaw = targetYaw;
      this.humanRig.root.position.copy(this.humanPos);
      this.humanRig.root.rotation.set(0, this.humanYaw, 0);
      this.humanRig.updateWalk(dt, rawT < 0.88 ? 2.35 : 0, false);

      if (this.stopTimer >= this.stopDuration) {
        this.beginOfficerApproach();
      }
    } else if (this.stopStage === 'approaching') {
      this.officerPos.lerpVectors(this.officerStart, this.officerTarget, smoothT);
      this.officerYaw = Math.atan2(
        -(this.officerTarget.x - this.officerStart.x),
        -(this.officerTarget.z - this.officerStart.z)
      );
      this.officerRig.root.position.copy(this.officerPos);
      this.officerRig.root.rotation.set(0, this.officerYaw, 0);
      this.officerRig.updateWalk(dt, rawT < 0.9 ? 2.55 : 0, false);

      const faceOfficerYaw = Math.atan2(
        -(this.officerPos.x - this.humanPos.x),
        -(this.officerPos.z - this.humanPos.z)
      );
      let diff = faceOfficerYaw - this.humanYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.humanYaw += diff * Math.min(1, dt * 6.5);
      this.humanRig.root.position.copy(this.humanPos);
      this.humanRig.root.rotation.set(0, this.humanYaw, 0);
      this.humanRig.updateWalk(dt, 0, false);

      if (this.stopTimer >= this.stopDuration) {
        this.stopStage = 'writing';
        this.stopTimer = 0;
        this.stopDuration = 3.6;
      }
    } else if (this.stopStage === 'writing') {
      this.officerYaw = Math.atan2(
        -(this.humanPos.x - this.officerPos.x),
        -(this.humanPos.z - this.officerPos.z)
      );
      this.humanYaw = Math.atan2(
        -(this.officerPos.x - this.humanPos.x),
        -(this.officerPos.z - this.humanPos.z)
      );
      this.officerRig.root.position.copy(this.officerPos);
      this.officerRig.root.rotation.set(0, this.officerYaw, 0);
      this.officerRig.setWritingPose(true, elapsed);

      this.humanRig.root.position.copy(this.humanPos);
      this.humanRig.root.rotation.set(0, this.humanYaw, 0);
      this.humanRig.setTalkingPose(elapsed);

      if (this.stopTimer >= this.stopDuration) {
        const ticket = this.stopPendingFine ?? this.computeFineTicket();
        this.stopStage = 'ticket';
        this.stopTimer = 0;
        this.stopDuration = 1;
        this.totalFinesCount += 1;
        this.totalFinesSom += ticket.amountSom;
        this.activeFine = ticket;
        this.bustedTimer = 0;
        this.audio.playViolationAlert();
      }
    } else if (this.stopStage === 'ticket') {
      this.officerRig.root.position.copy(this.officerPos);
      this.officerRig.root.rotation.set(0, this.officerYaw, 0);
      this.officerRig.setWritingPose(true, elapsed * 0.25);
      this.humanRig.root.position.copy(this.humanPos);
      this.humanRig.root.rotation.set(0, this.humanYaw, 0);
      this.humanRig.setTalkingPose(elapsed * 0.35);
    }
  }

  private updatePoliceAndRules(dt: number, elapsed: number, forwardSpeed: number): void {
    this.violationBannerTimer = Math.max(0, this.violationBannerTimer - dt);

    // 1. Decay Rule Cooldowns
    this.trafficLightCooldowns.forEach((val, key) => {
      if (val > 0) this.trafficLightCooldowns.set(key, Math.max(0, val - dt));
    });
    this.radarCooldowns.forEach((val, key) => {
      if (val > 0) this.radarCooldowns.set(key, Math.max(0, val - dt));
    });
    this.stopCooldowns.forEach((val, key) => {
      if (val > 0) this.stopCooldowns.set(key, Math.max(0, val - dt));
    });

    const activeFocus = this.inVehicle ? this.pos : this.humanPos;
    const focusR = Math.hypot(activeFocus.x, activeFocus.z);
    const onSkyCity = activeFocus.y >= SKY_CITY_Y - 14 && focusR < SKY_CITY_RADIUS + 60;
    this.currentSpeedLimitKmh = onSkyCity
      ? focusR < 220
        ? 60
        : focusR < 560
          ? 80
          : 100
      : focusR < 260
        ? 60
        : focusR < 460
          ? 80
          : 100;

    // 2. Dense Traffic Rules (Driver role only; Police & President have official immunity)
    if (
      this.role === 'driver' &&
      this.inVehicle &&
      !this.gameOver &&
      !this.activeFine &&
      this.stopStage === 'none'
    ) {
      const speedKmh = Math.abs(forwardSpeed) * 3.6;

      // 2a. Traffic Lights (Ground + 20x Sky City)
      if (this.grounded && Math.abs(forwardSpeed) > 8.0) {
        for (let i = 0; i < this.world.trafficLights.length; i++) {
          const tl = this.world.trafficLights[i];
          if (Math.abs(this.pos.y - tl.position.y) > 6.5) continue;
          const cd = this.trafficLightCooldowns.get(tl.id) ?? 0;
          if (cd <= 0 && tl.state === 'red') {
            const dx = this.pos.x - tl.position.x;
            const dz = this.pos.z - tl.position.z;
            if (Math.hypot(dx, dz) < 15.5) {
              this.trafficLightCooldowns.set(tl.id, 6.5);
              this.addViolation('Qizil chiroqdan o‘tildi!');
            }
          }
        }
      }

      // 2b. Speed Radar Gantries (60 / 80 / 90 / 100 km/h)
      if (this.grounded) {
        for (let i = 0; i < this.world.speedRadars.length; i++) {
          const rd = this.world.speedRadars[i];
          if (Math.abs(this.pos.y - rd.position.y) > 7.5) continue;
          const cd = this.radarCooldowns.get(rd.id) ?? 0;
          if (cd <= 0 && speedKmh > rd.limitKmh + 8) {
            const dx = this.pos.x - rd.position.x;
            const dz = this.pos.z - rd.position.z;
            if (Math.hypot(dx, dz) < 15.5) {
              this.radarCooldowns.set(rd.id, 7.0);
              rd.flashTimer = 0.65;
              this.addViolation(`Radar (${rd.limitKmh} km/s): Tezlik oshirildi!`);
            }
          }
        }
      }

      // 2c. STOP Checkpoints
      if (this.grounded && speedKmh > 38) {
        for (let i = 0; i < this.world.stopZones.length; i++) {
          const sz = this.world.stopZones[i];
          if (Math.abs(this.pos.y - sz.position.y) > 6.5) continue;
          const cd = this.stopCooldowns.get(sz.id) ?? 0;
          if (cd <= 0) {
            const dx = this.pos.x - sz.position.x;
            const dz = this.pos.z - sz.position.z;
            if (Math.hypot(dx, dz) < 13.5) {
              this.stopCooldowns.set(sz.id, 8.0);
              this.addViolation('STOP belgisi talabi buzildi!');
            }
          }
        }
      }

      // 2d. Zone Speeding Enforcement
      const inEnforcedCity = onSkyCity || focusR < 340;
      if (this.grounded && inEnforcedCity && speedKmh > this.currentSpeedLimitKmh + 22) {
        this.speedingTimer += dt;
        if (this.speedingTimer > 1.5) {
          this.speedingTimer = -6.0;
          this.addViolation(`Tezlik me’yoridan oshdi (${this.currentSpeedLimitKmh} km/s)!`);
        }
      } else {
        this.speedingTimer = Math.max(0, this.speedingTimer - dt * 0.6);
      }

      // 2e. Wrong-Way Ring Lane Check
      let wrongWayNow = false;
      if (this.grounded && Math.abs(forwardSpeed) > 10) {
        const angularMom = this.pos.x * this.vel.z - this.pos.z * this.vel.x;
        if (!onSkyCity && this.pos.y < 6 && focusR > 209 && focusR < 239) {
          const outer = focusR > 224;
          wrongWayNow = outer ? angularMom < -800 : angularMom > 800;
        } else if (onSkyCity && Math.abs(this.pos.y - SKY_CITY_Y) < 6) {
          for (const rr of [280, 520, 760]) {
            if (focusR > rr - 15 && focusR < rr + 15) {
              const outer = focusR > rr;
              wrongWayNow = outer ? angularMom < -1200 : angularMom > 1200;
              break;
            }
          }
        }
      }
      if (wrongWayNow) {
        this.wrongWayTimer += dt;
        if (this.wrongWayTimer > 2.2) {
          this.wrongWayTimer = -6.0;
          this.addViolation('Qarama-qarshi yo‘lakda yurildi!');
        }
      } else {
        this.wrongWayTimer = Math.max(0, this.wrongWayTimer - dt * 0.7);
      }

      // 2f. Pedestrian Safety Check (Ground + Sky City)
      if (Math.abs(forwardSpeed) > 4.0) {
        for (let i = 0; i < this.world.pedestrians.length; i++) {
          const pd = this.world.pedestrians[i];
          if (pd.hitCooldown > 0 || Math.abs(this.pos.y - pd.position.y) > 2.8) continue;
          const dx = pd.position.x - this.pos.x;
          const dz = pd.position.z - this.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 2.35 && dist > 0.001) {
            pd.hitCooldown = 2.5;
            pd.knockVel.set((dx / dist) * 7, 0, (dz / dist) * 7);
            this.audio.playCrash(0.35);
            this.addViolation('Piyoda xavfsizligi buzildi!');
          }
        }
      }
    } else {
      this.wantedStars = 0;
      this.speedingTimer = 0;
      this.wrongWayTimer = 0;
    }

    // 3. Police Player Intercept Mechanics & President Motorcade VIP Yield
    let nearestViolDist = Infinity;
    let nearestViolReason: string | null = null;
    let bustedTargetIdx = -1;

    for (let i = 0; i < this.world.trafficCars.length; i++) {
      const tc = this.world.trafficCars[i];
      // Presidential Motorcade: nearby AI cars gently yield out of the convoy lane
      if (
        this.role === 'president' &&
        !tc.isFlying &&
        Math.abs(tc.position.y - activeFocus.y) < 5
      ) {
        const dx = tc.position.x - activeFocus.x;
        const dz = tc.position.z - activeFocus.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 28 && dist > 0.5) {
          tc.knockVel.x += (dx / dist) * 14 * dt;
          tc.knockVel.z += (dz / dist) * 14 * dt;
        }
      }

      if (tc.violatorReason) {
        const d3 = activeFocus.distanceTo(tc.position);
        if (d3 < nearestViolDist) {
          nearestViolDist = d3;
          nearestViolReason = tc.violatorReason;
        }
        if (this.role === 'police' && d3 < 10.5 && bustedTargetIdx === -1) {
          bustedTargetIdx = i;
        }
      }
    }

    this.nearestViolatorDist = nearestViolDist < 4000 ? nearestViolDist : null;
    this.nearestViolatorReason = nearestViolReason;

    if (this.role === 'police' && bustedTargetIdx !== -1 && !this.gameOver) {
      const tc = this.world.trafficCars[bustedTargetIdx];
      tc.crashedTimer = Math.max(tc.crashedTimer, 2.5);
      this.policeBustTimer += dt;
      if (this.policeBustTimer >= 0.48) {
        this.policeBustTimer = 0;
        const fineAmt = tc.violatorReason?.includes('YTH')
          ? 850000
          : tc.violatorReason?.includes('Qizil')
            ? 680000
            : 510000;
        this.policeArrests += 1;
        this.policeFinesCollectedSom += fineAmt;
        this.spawnCrashSparks(tc.position, 0.5);
        this.audio.playViolationAlert();
        this.showRoleNotice(
          `Qoidabuzar ushlandi (${tc.violatorReason}) · +${fineAmt.toLocaleString('ru-RU')} so‘m`,
          3.4
        );
        tc.violatorReason = null;
        tc.crashedTimer = 0;
        tc.fineCooldown = 18.0;
        tc.beaconMesh.visible = false;
      }
    } else {
      this.policeBustTimer = Math.max(0, this.policeBustTimer - dt * 1.5);
    }

    // 4. YPX Police Patrol AI: Player Pursuit / President Escort / AI Violator Attack!
    const targetPos = this.inVehicle ? this.pos : this.humanPos;
    const targetSpeed = this.inVehicle
      ? this.vel.length()
      : Math.hypot(this.humanVel.x, this.humanVel.z);

    let minPoliceDist = 9999;
    let nearestPoliceIdx = 0;
    const chasingActive = this.role === 'driver' && this.wantedStars > 0 && !this.gameOver;
    const chaseSpeed = 28 + this.wantedStars * 8;

    for (let i = 0; i < this.world.policeCars.length; i++) {
      const pc = this.world.policeCars[i];

      // 4a. Presidential Kortej Escort (Patrol 0 leads, Patrol 1 guards rear)
      if (this.role === 'president' && (i === 0 || i === 1) && !this.gameOver) {
        pc.chasing = true;
        pc.targetTrafficId = null;
        const leadDist = i === 0 ? 12.5 : -11.5;
        const sideDist = i === 0 ? -3.0 : 3.0;
        const fx = -Math.sin(this.yaw);
        const fz = -Math.cos(this.yaw);
        const rx = Math.cos(this.yaw);
        const rz = -Math.sin(this.yaw);

        const slotX = this.pos.x + fx * leadDist + rx * sideDist;
        const slotZ = this.pos.z + fz * leadDist + rz * sideDist;

        // Re-snap if player teleported across map
        if (Math.hypot(slotX - pc.position.x, slotZ - pc.position.z) > 220) {
          pc.position.set(slotX, this.pos.y, slotZ);
          pc.yaw = this.yaw;
        }

        const sdx = slotX - pc.position.x;
        const sdz = slotZ - pc.position.z;
        const slotDist = Math.hypot(sdx, sdz);

        if (slotDist > 0.6) {
          const desiredYaw = slotDist > 12 ? Math.atan2(-sdx, -sdz) : this.yaw;
          let yawDiff = desiredYaw - pc.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          pc.yaw += THREE.MathUtils.clamp(yawDiff, -3.5 * dt, 3.5 * dt);

          const escortSpd = Math.min(82, Math.max(targetSpeed * 1.05, slotDist * 2.6));
          pc.velocity.x = THREE.MathUtils.damp(pc.velocity.x, (sdx / slotDist) * escortSpd, 7.5, dt);
          pc.velocity.z = THREE.MathUtils.damp(pc.velocity.z, (sdz / slotDist) * escortSpd, 7.5, dt);
          pc.position.x += pc.velocity.x * dt;
          pc.position.z += pc.velocity.z * dt;
        } else {
          pc.yaw = this.yaw;
          pc.velocity.multiplyScalar(0.8);
        }

        const escortSurf = Math.max(
          WATER_LEVEL + 0.15,
          surfaceHeightAt(pc.position.x, pc.position.z, this.pos.y + 4)
        );
        const targetAlt = Math.max(escortSurf, this.pos.y);
        pc.position.y = THREE.MathUtils.damp(pc.position.y, targetAlt, 8.0, dt);
        pc.group.position.copy(pc.position);
        pc.group.rotation.set(0, pc.yaw, 0);
        continue;
      }

      // 4b. Chasing Wanted Driver
      if (chasingActive) {
        pc.chasing = true;
        pc.targetTrafficId = null;

        if (this.activeFine || this.stopStage !== 'none') {
          pc.velocity.multiplyScalar(0.85);
          continue;
        }

        const sideOffset = (i % 2 === 0 ? 1 : -1) * 4.4;
        const rearOffset = 4.5 + i * 2.2;
        const slotX = targetPos.x + Math.cos(this.yaw) * sideOffset + Math.sin(this.yaw) * rearOffset;
        const slotZ = targetPos.z - Math.sin(this.yaw) * sideOffset + Math.cos(this.yaw) * rearOffset;

        const sdx = slotX - pc.position.x;
        const sdz = slotZ - pc.position.z;
        const slotDist = Math.hypot(sdx, sdz);

        const pdx = targetPos.x - pc.position.x;
        const pdz = targetPos.z - pc.position.z;
        const dist = Math.hypot(pdx, pdz);
        if (Math.abs(targetPos.y - pc.position.y) < 35 && dist < minPoliceDist) {
          minPoliceDist = dist;
          nearestPoliceIdx = i;
        }

        if (slotDist > 0.25) {
          const desiredYaw = Math.atan2(-sdx, -sdz);
          let yawDiff = desiredYaw - pc.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          pc.yaw += THREE.MathUtils.clamp(yawDiff, -2.8 * dt, 2.8 * dt);

          let curSpeed = chaseSpeed;
          if (dist < 16) {
            const approachFactor = THREE.MathUtils.clamp((dist - 5.2) / 10.8, 0, 1);
            curSpeed = targetSpeed * 0.92 + chaseSpeed * 0.45 * approachFactor;
            if (dist < 5.6 && targetSpeed < 6.0) {
              curSpeed = 0;
            }
          }
          pc.velocity.x = THREE.MathUtils.damp(pc.velocity.x, -Math.sin(pc.yaw) * curSpeed, 5.5, dt);
          pc.velocity.z = THREE.MathUtils.damp(pc.velocity.z, -Math.cos(pc.yaw) * curSpeed, 5.5, dt);
        } else {
          pc.velocity.multiplyScalar(0.8);
        }

        pc.position.x += pc.velocity.x * dt;
        pc.position.z += pc.velocity.z * dt;

        const carDx = pc.position.x - this.pos.x;
        const carDz = pc.position.z - this.pos.z;
        const carDist = Math.hypot(carDx, carDz);
        if (carDist < 4.5 && carDist > 0.001 && Math.abs(this.pos.y - pc.position.y) < 2.5) {
          const push = 4.5 - carDist;
          pc.position.x += (carDx / carDist) * push;
          pc.position.z += (carDz / carDist) * push;
          pc.velocity.multiplyScalar(0.5);
        }

        const activeDefs = pc.layer === 'sky' ? SKY_BUILDING_DEFS : BUILDING_DEFS;
        for (let bIdx = 0; bIdx < activeDefs.length; bIdx++) {
          const b = activeDefs[bIdx];
          const hw = b.width * 0.5 + 1.8;
          const hd = b.depth * 0.5 + 1.8;
          const bdx = pc.position.x - b.x;
          const bdz = pc.position.z - b.z;
          if (Math.abs(bdx) < hw && Math.abs(bdz) < hd) {
            if (hw - Math.abs(bdx) < hd - Math.abs(bdz)) {
              pc.position.x += (bdx >= 0 ? 1 : -1) * (hw - Math.abs(bdx));
            } else {
              pc.position.z += (bdz >= 0 ? 1 : -1) * (hd - Math.abs(bdz));
            }
          }
        }

        const baseY = pc.layer === 'sky' ? SKY_CITY_Y + 0.05 : 0.05;
        pc.position.y = Math.max(
          WATER_LEVEL + 0.15,
          surfaceHeightAt(pc.position.x, pc.position.z, baseY + 4)
        );
        pc.group.position.copy(pc.position);
        pc.group.rotation.set(0, pc.yaw, 0);
        continue;
      }

      // 4c. AI Police Attack / Intercept on Crashed or Rule-Breaking AI Cars!
      pc.chasing = false;
      let targetCar =
        pc.targetTrafficId !== null
          ? this.world.trafficCars[pc.targetTrafficId]
          : undefined;
      if (!targetCar || !targetCar.violatorReason || targetCar.layer !== pc.layer) {
        pc.targetTrafficId = null;
        pc.attackTimer = 0;
        let bestDist = 420;
        for (let tIdx = 0; tIdx < this.world.trafficCars.length; tIdx++) {
          const tc = this.world.trafficCars[tIdx];
          if (tc.layer !== pc.layer || !tc.violatorReason) continue;
          const d = Math.hypot(tc.position.x - pc.position.x, tc.position.z - pc.position.z);
          if (d < bestDist) {
            bestDist = d;
            pc.targetTrafficId = tc.id;
            targetCar = tc;
          }
        }
      }

      if (targetCar && targetCar.violatorReason) {
        const dx = targetCar.position.x - pc.position.x;
        const dz = targetCar.position.z - pc.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 4.9) {
          const desiredYaw = Math.atan2(-dx, -dz);
          let yawDiff = desiredYaw - pc.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          pc.yaw += THREE.MathUtils.clamp(yawDiff, -3.2 * dt, 3.2 * dt);

          const atkSpeed = dist > 18 ? 44 : 26;
          pc.velocity.x = THREE.MathUtils.damp(pc.velocity.x, -Math.sin(pc.yaw) * atkSpeed, 6.0, dt);
          pc.velocity.z = THREE.MathUtils.damp(pc.velocity.z, -Math.cos(pc.yaw) * atkSpeed, 6.0, dt);
          pc.position.x += pc.velocity.x * dt;
          pc.position.z += pc.velocity.z * dt;
        } else {
          // Intercept / Takedown Block!
          pc.velocity.multiplyScalar(0.75);
          targetCar.crashedTimer = Math.max(targetCar.crashedTimer, 3.2);
          if (pc.hitCooldown <= 0) {
            pc.hitCooldown = 0.85;
            const nx = dist > 0.01 ? dx / dist : 1;
            const nz = dist > 0.01 ? dz / dist : 0;
            targetCar.knockVel.set(nx * 5.2, 0, nz * 5.2);
            if (activeFocus.distanceTo(targetCar.position) < 200) {
              this.spawnCrashSparks(targetCar.position, 0.4);
            }
          }
          pc.attackTimer += dt;
          if (pc.attackTimer >= 1.9) {
            targetCar.violatorReason = null;
            targetCar.crashedTimer = 0;
            targetCar.fineCooldown = 16.0;
            targetCar.beaconMesh.visible = false;
            pc.targetTrafficId = null;
            pc.attackTimer = 0;
          }
        }

        const baseY = pc.layer === 'sky' ? SKY_CITY_Y + 0.05 : 0.05;
        pc.position.y = Math.max(
          WATER_LEVEL + 0.15,
          surfaceHeightAt(pc.position.x, pc.position.z, baseY + 4)
        );
        pc.group.position.copy(pc.position);
        pc.group.rotation.set(0, pc.yaw, 0);
        continue;
      }

      // 4d. Calm Ring Patrol (Ground + Sky City)
      pc.patrolAngle += pc.patrolSpeed * dt;
      const tx = Math.cos(pc.patrolAngle) * pc.patrolRadius;
      const tz = Math.sin(pc.patrolAngle) * pc.patrolRadius;
      pc.position.set(tx, pc.layer === 'sky' ? SKY_CITY_Y + 0.05 : 0.05, tz);
      const dirSign = pc.patrolSpeed > 0 ? 1 : -1;
      pc.yaw = -pc.patrolAngle + (dirSign > 0 ? 0 : Math.PI);
      pc.group.position.copy(pc.position);
      pc.group.rotation.set(0, pc.yaw, 0);
    }

    // Advance active live cutscene if running
    if (this.stopStage !== 'none') {
      this.updateTrafficStopSequence(dt, elapsed);
    }

    // Siren audio proximity (Driver pursuit OR Player Police/President active siren)
    const driverSiren = chasingActive && this.stopStage === 'none' && !this.activeFine;
    const roleSiren = this.role !== 'driver' && this.sirenActive && !this.gameOver;
    const sirenRunning = driverSiren || roleSiren;
    const sirenProx = roleSiren
      ? 0.85
      : driverSiren
        ? Math.max(0, 1 - minPoliceDist / 160)
        : 0;
    this.audio.updatePoliceSiren(sirenRunning, sirenProx, elapsed);

    // Pull-Over -> Live 4-Stage Traffic Stop Sequence (Driver role)
    if (chasingActive && !this.activeFine && this.stopStage === 'none') {
      const playerAirborneEscape = this.inVehicle && this.mode === 'flight' && this.pos.y - surfaceHeightAt(this.pos.x, this.pos.z, this.pos.y) > 35;
      if (!playerAirborneEscape && minPoliceDist < 8.4 && targetSpeed < 6.8) {
        this.bustedTimer += dt;
        if (this.bustedTimer >= 0.65) {
          this.startLiveTrafficStop(nearestPoliceIdx);
        }
      } else {
        this.bustedTimer = Math.max(0, this.bustedTimer - dt * 0.8);
      }

      if (minPoliceDist > 155 || playerAirborneEscape) {
        this.escapeTimer += dt;
        if (this.escapeTimer > 9.0) {
          this.wantedStars = 0;
          this.violationLabel = null;
          this.escapeTimer = 0;
          this.bustedTimer = 0;
          this.audio.updatePoliceSiren(false, 0, elapsed);
        }
      } else {
        this.escapeTimer = 0;
      }
    } else {
      this.bustedTimer = 0;
      this.escapeTimer = 0;
    }
  }

  private updateSpeedParticles(
    dt: number,
    forwardSpeed: number,
    isBoosting: boolean
  ): void {
    const absSpeed = Math.abs(forwardSpeed);
    const pMat = this.speedParticles.material as THREE.PointsMaterial;
    const targetOpacity =
      absSpeed > 22 || isBoosting
        ? Math.min(0.8, (absSpeed - 18) / 48 + (isBoosting ? 0.35 : 0))
        : 0;
    pMat.opacity = THREE.MathUtils.damp(pMat.opacity, targetOpacity, 6, dt);
    if (pMat.opacity < 0.02) return;

    this.speedParticles.position.copy(this.pos);
    this.speedParticles.rotation.y = this.yaw;

    const flow = Math.max(28, absSpeed * 1.25) * dt;
    for (let i = 0; i < this.particlePositions.length; i += 3) {
      this.particlePositions[i + 2] += flow;
      if (this.particlePositions[i + 2] > 30) {
        this.particlePositions[i] = (Math.random() - 0.5) * 44;
        this.particlePositions[i + 1] = Math.random() * 22 - 4;
        this.particlePositions[i + 2] = -30 - Math.random() * 12;
      }
    }
    this.speedParticles.geometry.attributes.position.needsUpdate = true;
  }

  private updateCrashSparks(dt: number): void {
    const sMat = this.crashSparks.material as THREE.PointsMaterial;
    if (this.sparkLife <= 0) {
      sMat.opacity = 0;
      return;
    }
    this.sparkLife = Math.max(0, this.sparkLife - dt);
    sMat.opacity = Math.min(1, this.sparkLife / 0.45);
    for (let i = 0; i < this.sparkVelocities.length; i++) {
      const sv = this.sparkVelocities[i];
      sv.y -= 24 * dt;
      this.sparkPositions[i * 3] += sv.x * dt;
      this.sparkPositions[i * 3 + 1] += sv.y * dt;
      this.sparkPositions[i * 3 + 2] += sv.z * dt;
    }
    this.crashSparks.geometry.attributes.position.needsUpdate = true;
  }

  private updateCrashDebris(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.debrisPool.length; i++) {
      const p = this.debrisPool[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _debrisDummy.position.set(0, -100, 0);
        _debrisDummy.scale.setScalar(0.001);
        _debrisDummy.updateMatrix();
        this.debrisInst.setMatrixAt(i, _debrisDummy.matrix);
        continue;
      }
      p.vel.y -= 26 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.rotVel.x * dt;
      p.rot.y += p.rotVel.y * dt;
      p.rot.z += p.rotVel.z * dt;

      const gy = surfaceHeightAt(p.pos.x, p.pos.z, p.pos.y);
      if (p.pos.y < gy + 0.08) {
        p.pos.y = gy + 0.08;
        p.vel.y = Math.abs(p.vel.y) * 0.35;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
        p.rotVel.multiplyScalar(0.65);
      }

      const fade = Math.min(1, p.life * 1.5);
      _debrisDummy.position.copy(p.pos);
      _debrisDummy.rotation.copy(p.rot);
      _debrisDummy.scale.copy(p.scale).multiplyScalar(fade);
      _debrisDummy.updateMatrix();
      this.debrisInst.setMatrixAt(i, _debrisDummy.matrix);
    }
    if (anyChanged) {
      this.debrisInst.instanceMatrix.needsUpdate = true;
    }
  }

  private updateEngineSmoke(dt: number, forwardVec: THREE.Vector3): void {
    const isSmoking =
      (this.integrityPct < 65 && this.engineRunning) ||
      (this.gameOver && this.gameOverReason === 'crash');
    this.smokeTimer += dt;
    if (isSmoking && this.smokeTimer > (this.integrityPct < 30 ? 0.035 : 0.055)) {
      this.smokeTimer = 0;
      const idx = this.smokeCursor % this.smokeAges.length;
      this.smokeCursor++;
      this.smokeAges[idx] = 0;
      this.smokePositions[idx * 3] =
        this.pos.x - forwardVec.x * 1.6 + (Math.random() - 0.5) * 0.6;
      this.smokePositions[idx * 3 + 1] = this.pos.y + 0.9;
      this.smokePositions[idx * 3 + 2] =
        this.pos.z - forwardVec.z * 1.6 + (Math.random() - 0.5) * 0.6;
      this.smokeVelocities[idx].set(
        (Math.random() - 0.5) * 1.5,
        2.5 + Math.random() * 2.0,
        (Math.random() - 0.5) * 1.5
      );
    }

    let moved = false;
    for (let i = 0; i < this.smokeAges.length; i++) {
      if (this.smokeAges[i] > 2.2) {
        this.smokePositions[i * 3 + 1] = -200;
        continue;
      }
      moved = true;
      this.smokeAges[i] += dt;
      this.smokePositions[i * 3] += this.smokeVelocities[i].x * dt;
      this.smokePositions[i * 3 + 1] += this.smokeVelocities[i].y * dt;
      this.smokePositions[i * 3 + 2] += this.smokeVelocities[i].z * dt;
    }
    if (moved || isSmoking) {
      this.smokePoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  private updateCamera(dt: number, forwardSpeed: number, isBoosting: boolean): void {
    const focusPos = this.inVehicle ? this.pos : this.humanPos;
    const focusYaw = this.inVehicle ? this.yaw : this.humanYaw;
    const speedRatio = Math.min(1, Math.abs(forwardSpeed) / 105);
    const targetFov =
      this.cameraMode === 'cockpit' && this.inVehicle
        ? 74 + speedRatio * 12
        : 60 + speedRatio * 18 + (isBoosting ? 10 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();

    if (this.stopStage !== 'none') {
      if (this.stopStage === 'exiting') {
        const rx = Math.cos(this.yaw);
        const rz = -Math.sin(this.yaw);
        const fx = -Math.sin(this.yaw);
        const fz = -Math.cos(this.yaw);
        _desiredLookAt.set(
          (this.pos.x + this.humanPos.x) * 0.5,
          this.humanPos.y + 1.05,
          (this.pos.z + this.humanPos.z) * 0.5
        );
        _desiredCamPos.set(
          this.humanPos.x - rx * 4.4 + fx * 2.4,
          this.humanPos.y + 1.85,
          this.humanPos.z - rz * 4.4 + fz * 2.4
        );
      } else if (this.stopStage === 'approaching') {
        const midX = (this.humanPos.x + this.officerPos.x) * 0.5;
        const midY = (this.humanPos.y + this.officerPos.y) * 0.5 + 1.05;
        const midZ = (this.humanPos.z + this.officerPos.z) * 0.5;
        let dx = this.officerPos.x - this.humanPos.x;
        let dz = this.officerPos.z - this.humanPos.z;
        const dist = Math.hypot(dx, dz) || 1;
        dx /= dist;
        dz /= dist;
        // Side perpendicular offset (choose outside away from car)
        let sideX = -dz;
        let sideZ = dx;
        if ((midX + sideX - this.pos.x) * (midX + sideX - this.pos.x) + (midZ + sideZ - this.pos.z) * (midZ + sideZ - this.pos.z) <
            (midX - sideX - this.pos.x) * (midX - sideX - this.pos.x) + (midZ - sideZ - this.pos.z) * (midZ - sideZ - this.pos.z)) {
          sideX = -sideX;
          sideZ = -sideZ;
        }
        _desiredLookAt.set(midX, midY, midZ);
        _desiredCamPos.set(
          midX + sideX * 5.2 + dx * 1.4,
          midY + 0.95,
          midZ + sideZ * 5.2 + dz * 1.4
        );
      } else {
        const midX = (this.humanPos.x + this.officerPos.x) * 0.5;
        const midY = (this.humanPos.y + this.officerPos.y) * 0.5 + 1.18;
        const midZ = (this.humanPos.z + this.officerPos.z) * 0.5;
        let dx = this.officerPos.x - this.humanPos.x;
        let dz = this.officerPos.z - this.humanPos.z;
        const dist = Math.hypot(dx, dz) || 1;
        dx /= dist;
        dz /= dist;
        let sideX = -dz;
        let sideZ = dx;
        if ((midX + sideX - this.pos.x) * (midX + sideX - this.pos.x) + (midZ + sideZ - this.pos.z) * (midZ + sideZ - this.pos.z) <
            (midX - sideX - this.pos.x) * (midX - sideX - this.pos.x) + (midZ - sideZ - this.pos.z) * (midZ - sideZ - this.pos.z)) {
          sideX = -sideX;
          sideZ = -sideZ;
        }
        // Close roadside shot showing officer clipboard, ticket paper, moving pen, and driver
        _desiredLookAt.set(midX, midY, midZ);
        _desiredCamPos.set(
          midX + sideX * 3.15 - dx * 0.45,
          midY + 0.38,
          midZ + sideZ * 3.15 - dz * 0.45
        );
      }

      const camG = surfaceHeightAt(_desiredCamPos.x, _desiredCamPos.z, _desiredCamPos.y);
      if (_desiredCamPos.y < camG + 0.9) _desiredCamPos.y = camG + 0.9;
      this.camera.position.lerp(_desiredCamPos, 1 - Math.exp(-5.8 * dt));
      _camTarget.lerp(_desiredLookAt, 1 - Math.exp(-7.5 * dt));
      this.camera.lookAt(_camTarget);
      return;
    }

    if (this.cameraMode === 'cinematic') {
      _tmpVec.copy(focusPos).add(new THREE.Vector3(0, 1.2, 0));
      const deltaMoveX = _tmpVec.x - this.orbitControls.target.x;
      const deltaMoveY = _tmpVec.y - this.orbitControls.target.y;
      const deltaMoveZ = _tmpVec.z - this.orbitControls.target.z;
      this.orbitControls.target.copy(_tmpVec);
      this.camera.position.x += deltaMoveX;
      this.camera.position.y += deltaMoveY;
      this.camera.position.z += deltaMoveZ;
      this.orbitControls.update();
      return;
    }

    _forward.set(-Math.sin(focusYaw), 0, -Math.cos(focusYaw));

    if (this.cameraMode === 'cockpit' && this.inVehicle) {
      _desiredCamPos
        .copy(focusPos)
        .addScaledVector(_forward, 0.25)
        .add(new THREE.Vector3(0, 1.42 + this.flightBlend * 0.14, 0));
      _desiredLookAt
        .copy(_desiredCamPos)
        .addScaledVector(_forward, 24)
        .add(new THREE.Vector3(0, this.pitchAngle * 14, 0));

      this.camera.position.copy(_desiredCamPos);
      this.camera.lookAt(_desiredLookAt);
      return;
    }

    const chaseDist = this.inVehicle ? 7.6 + this.flightBlend * 2.0 + speedRatio * 1.6 : 4.2;
    const chaseHeight = this.inVehicle ? 2.5 + this.flightBlend * 0.9 : 2.15;

    _desiredCamPos
      .copy(focusPos)
      .addScaledVector(_forward, -chaseDist)
      .add(new THREE.Vector3(0, chaseHeight, 0));

    const camGround = surfaceHeightAt(_desiredCamPos.x, _desiredCamPos.z, _desiredCamPos.y);
    if (_desiredCamPos.y < camGround + 1.4) {
      _desiredCamPos.y = camGround + 1.4;
    }

    const dampFactor = 1 - Math.exp(-8.5 * dt);
    this.camera.position.lerp(_desiredCamPos, dampFactor);

    const shakeMag = this.cameraShake + (isBoosting ? 0.045 : 0);
    if (shakeMag > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * shakeMag;
      this.camera.position.y += (Math.random() - 0.5) * shakeMag;
    }

    _desiredLookAt
      .copy(focusPos)
      .addScaledVector(_forward, this.inVehicle ? 8.5 : 4.5)
      .add(new THREE.Vector3(0, this.inVehicle ? 1.25 : 1.4, 0));
    _camTarget.lerp(_desiredLookAt, 1 - Math.exp(-11 * dt));
    this.camera.lookAt(_camTarget);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    this.updatePhysics(dt, elapsed);
    this.world.updateWorld(dt, elapsed);

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.handleContextLost
    );
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored
    );
    this.orbitControls.dispose();
    this.composer?.dispose();
    this.carRig.dispose();
    this.civilianRig.dispose();
    this.policePlayerRig.dispose();
    this.presidentPlayerRig.dispose();
    this.officerRig.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.contactShadowMesh.geometry.dispose();
    (this.contactShadowMesh.material as THREE.Material).dispose();
    this.speedParticles.geometry.dispose();
    (this.speedParticles.material as THREE.Material).dispose();
    this.crashSparks.geometry.dispose();
    (this.crashSparks.material as THREE.Material).dispose();
    this.debrisInst.geometry.dispose();
    (this.debrisInst.material as THREE.Material).dispose();
    this.smokePoints.geometry.dispose();
    (this.smokePoints.material as THREE.Material).dispose();
    this.envRenderTarget?.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
