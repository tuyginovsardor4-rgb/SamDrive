export type VehicleMode = 'drive' | 'flight';

export type CameraMode = 'chase' | 'cinematic' | 'cockpit';

export type SkyTheme = 'day' | 'sunset' | 'night';

export type CarModelType =
  | 'lacetti'
  | 'cobalt'
  | 'gentra'
  | 'spark'
  | 'roadster'
  | 'cybertruck'
  | 'interceptor';

export interface PaintFinish {
  id: string;
  label: string;
  hex: string;
  accentHex: string;
}

export const PAINT_FINISHES: PaintFinish[] = [
  { id: 'pearlwhite', label: 'Oq Marvarid', hex: '#d8dfe8', accentHex: '#0ea5e9' },
  { id: 'quicksilver', label: 'Quicksilver Kulrang', hex: '#6f7886', accentHex: '#0ea5e9' },
  { id: 'ultrared', label: 'Ultra Qizil', hex: '#b91c28', accentHex: '#38bdf8' },
  { id: 'deepblue', label: 'Kobalt Ko‘k', hex: '#1d4099', accentHex: '#38bdf8' },
  { id: 'stealth', label: 'Stealth Qora', hex: '#181e29', accentHex: '#38bdf8' },
  { id: 'emerald', label: 'Zumrad Yashil', hex: '#0f766e', accentHex: '#2dd4bf' },
];

export type PlayerRole = 'driver' | 'police' | 'president';

export interface MinimapViolator {
  x: number;
  z: number;
  y: number;
  reason: string;
}

export interface MinimapSnapshot {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  carX: number;
  carZ: number;
  police: Array<{ x: number; z: number; y: number; chasing: boolean }>;
  violators: MinimapViolator[];
  fuelStations: Array<{ x: number; z: number; y: number }>;
  trafficLights: Array<{ x: number; z: number; y: number; state: 'green' | 'yellow' | 'red' }>;
  speedRadars: Array<{ x: number; z: number; y: number; limitKmh: number }>;
  airplanes: Array<{ x: number; z: number; yaw: number }>;
}

export type TrafficStopStage =
  | 'none'
  | 'exiting'
  | 'approaching'
  | 'writing'
  | 'ticket';

export interface FineTicketInfo {
  violation: string;
  amountSom: number;
  officerNote: string;
}

export interface TelemetrySnapshot {
  speedKmh: number;
  altitudeM: number;
  mode: VehicleMode;
  role: PlayerRole;
  sirenActive: boolean;
  autopilot: boolean;
  engineRunning: boolean;
  inVehicle: boolean;
  survivalMode: boolean;
  fuelPct: number;
  survivalSec: number;
  bestSurvivalSec: number;
  wantedStars: number;
  violationLabel: string | null;
  roleNotification: string | null;
  trafficStopStage: TrafficStopStage;
  trafficStopProgress: number;
  activeFine: FineTicketInfo | null;
  totalFinesCount: number;
  totalFinesSom: number;
  policeArrests: number;
  policeFinesCollectedSom: number;
  nearestViolatorDist: number | null;
  nearestViolatorReason: string | null;
  speedLimitKmh: number;
  skyCityActive: boolean;
  nearFuelStation: boolean;
  refueling: boolean;
  nearVehicle: boolean;
  waveLevel: number;
  gameOver: boolean;
  gameOverReason: 'crash' | 'fuel' | 'busted' | null;
  flightBlend: number;
  boostEnergy: number;
  integrityPct: number;
  isBoosting: boolean;
  ringsCollected: number;
  totalRings: number;
  headingDeg: number;
  pitchDeg: number;
  zoneName: string;
  grounded: boolean;
  minimap: MinimapSnapshot;
}

export interface ControlInputs {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  boost: boolean;
}
