export const WORLD_SIZE = 6400;
export const WORLD_HALF = WORLD_SIZE / 2;
export const WATER_LEVEL = -2.2;
export const SKY_CITY_Y = 128;
export const SKY_CITY_RADIUS = 860;

export interface RampDef {
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  yaw: number; // ramp rises along local -Z
}

export interface SkyViaductDef {
  x: number;
  zStart: number; // ground end (y = 0)
  zEnd: number;   // sky city gate end (y = SKY_CITY_Y)
  width: number;
}

export interface BuildingDef {
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  tint: number;
  hasHelipad: boolean;
  hasSpire: boolean;
  tierRatio: number;
}

export interface SkyIslandDef {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface RingGateDef {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  radius: number;
}

// Sleek arched launch ramps placed cleanly away from spawn center
export const RAMP_DEFS: RampDef[] = [
  { x: 0, z: -215, width: 18, length: 38, height: 7.5, yaw: 0 },
  { x: 0, z: 215, width: 18, length: 38, height: 7.5, yaw: Math.PI },
  { x: 205, z: 0, width: 14, length: 34, height: 6.5, yaw: Math.PI / 2 },
  { x: -205, z: 0, width: 14, length: 34, height: 6.5, yaw: -Math.PI / 2 },
];

// Two grand elevated sky-viaduct highways driving directly from ground city up onto the 20x Sky City
export const SKY_VIADUCT_DEFS: SkyViaductDef[] = [
  { x: 0, zStart: -370, zEnd: -852, width: 24 },
  { x: 0, zStart: 370, zEnd: 852, width: 24 },
];

export const SKY_ISLAND_DEFS: SkyIslandDef[] = [
  { x: 0, y: 158, z: -1160, radius: 54 },
  { x: 1020, y: 172, z: -610, radius: 50 },
  { x: -1050, y: 164, z: -560, radius: 48 },
  { x: 1060, y: 185, z: 620, radius: 56 },
  { x: -990, y: 150, z: 660, radius: 46 },
  { x: 0, y: 205, z: 1190, radius: 60 },
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateBuildings(): BuildingDef[] {
  const rand = mulberry32(20261205);
  const buildings: BuildingDef[] = [];

  const gridAngles = 28;
  for (let ring = 0; ring < 3; ring++) {
    const baseR = 275 + ring * 82;
    const count = gridAngles + ring * 10;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + ring * 0.13;
      const r = baseR + (rand() - 0.5) * 24;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      if (Math.abs(x) < 62 || Math.abs(z) < 46) continue;
      if (x < -190 && z > 190) continue;

      const width = 18 + rand() * 20;
      const depth = 18 + rand() * 20;
      const distFactor = 1 - ring * 0.16;
      const height = (32 + Math.pow(rand(), 1.35) * 82) * distFactor;
      const tint = 0.78 + rand() * 0.28;

      buildings.push({
        x,
        y: 0,
        z,
        width,
        depth,
        height,
        tint,
        hasHelipad: height > 60 && rand() > 0.52,
        hasSpire: height > 72 && rand() > 0.45,
        tierRatio: 0.58 + rand() * 0.24,
      });
    }
  }
  return buildings;
}

export function generateSkyBuildings(): BuildingDef[] {
  const rand = mulberry32(88442291);
  const skyBuildings: BuildingDef[] = [];

  // 4 huge concentric architectural rings across the 20x Sky City (avoiding cross avenues & 3 sky ring highways at r=280, 520, 760)
  const bandRadii = [145, 205, 390, 635, 818];
  const counts = [14, 18, 30, 42, 34];

  for (let bIdx = 0; bIdx < bandRadii.length; bIdx++) {
    const baseR = bandRadii[bIdx];
    const count = counts[bIdx];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + bIdx * 0.17;
      const r = baseR + (rand() - 0.5) * 26;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      // Keep main Sky City cross boulevards (width 36 + sidewalks) completely clear
      if (Math.abs(x) < 48 || Math.abs(z) < 48) continue;
      // Keep away from Sky Fuel Stations
      if (Math.hypot(x - 115, z - 115) < 44) continue;
      if (Math.hypot(x + 415, z + 175) < 44) continue;
      if (Math.hypot(x - 415, z - 175) < 44) continue;
      // Avoid diagonal intersections at (280, 280) and (-280, -280)
      if (Math.hypot(x - 280, z - 280) < 45) continue;
      if (Math.hypot(x + 280, z + 280) < 45) continue;

      const width = 22 + rand() * 26;
      const depth = 22 + rand() * 26;
      const centerEmphasis = 1.15 - (bIdx / bandRadii.length) * 0.35;
      const height = (38 + Math.pow(rand(), 1.2) * 145) * centerEmphasis;
      const tint = 0.8 + rand() * 0.26;

      skyBuildings.push({
        x,
        y: SKY_CITY_Y,
        z,
        width,
        depth,
        height,
        tint,
        hasHelipad: height > 75 && rand() > 0.45,
        hasSpire: height > 95 && rand() > 0.4,
        tierRatio: 0.56 + rand() * 0.24,
      });
    }
  }

  return skyBuildings;
}

export const BUILDING_DEFS: BuildingDef[] = generateBuildings();
export const SKY_BUILDING_DEFS: BuildingDef[] = generateSkyBuildings();

// Smooth scenic aerial ring loop weaving through ground & Sky City skyline
export const RING_GATE_DEFS: RingGateDef[] = [
  { id: 1, x: 0, y: 26, z: -120, yaw: 0, pitch: 0.08, radius: 12 },
  { id: 2, x: 0, y: 58, z: -480, yaw: 0, pitch: 0.14, radius: 13 },
  { id: 3, x: 0, y: 146, z: -760, yaw: -0.25, pitch: 0, radius: 14 },
  { id: 4, x: 280, y: 150, z: -520, yaw: -0.8, pitch: 0, radius: 14 },
  { id: 5, x: 520, y: 162, z: -280, yaw: -1.1, pitch: 0.06, radius: 14 },
  { id: 6, x: 760, y: 154, z: 0, yaw: 0, pitch: 0, radius: 14 },
  { id: 7, x: 520, y: 168, z: 420, yaw: 0.7, pitch: 0, radius: 14 },
  { id: 8, x: 280, y: 152, z: 680, yaw: 1.2, pitch: 0.06, radius: 14 },
  { id: 9, x: 0, y: 148, z: 760, yaw: Math.PI / 2, pitch: 0, radius: 14 },
  { id: 10, x: -340, y: 165, z: 540, yaw: 2.0, pitch: 0, radius: 14 },
  { id: 11, x: -580, y: 184, z: 240, yaw: 2.6, pitch: 0.05, radius: 14 },
  { id: 12, x: -760, y: 158, z: 0, yaw: Math.PI, pitch: 0, radius: 14 },
  { id: 13, x: -520, y: 164, z: -380, yaw: -2.4, pitch: 0, radius: 14 },
  { id: 14, x: -240, y: 185, z: -240, yaw: -1.8, pitch: 0, radius: 14 },
  { id: 15, x: 0, y: 215, z: 0, yaw: 0, pitch: 0, radius: 16 },
  { id: 16, x: 430, y: 78, z: 0, yaw: 0, pitch: -0.08, radius: 12 },
  { id: 17, x: 240, y: 42, z: 320, yaw: 1.2, pitch: -0.08, radius: 12 },
  { id: 18, x: -260, y: 44, z: 240, yaw: 2.2, pitch: 0, radius: 12 },
  { id: 19, x: -210, y: 34, z: -40, yaw: -1.4, pitch: 0, radius: 12 },
  { id: 20, x: 0, y: 28, z: 160, yaw: 0, pitch: 0, radius: 12 },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const cityBlend = smoothstep(420, 680, dist);
  const bayDist = Math.hypot(x + 920, z - 680);
  const bayMask = 1 - smoothstep(220, 680, bayDist);

  const n1 = Math.sin(x * 0.0032) * Math.cos(z * 0.0032) * 32;
  const n2 = Math.sin(x * 0.0085 + 1.4) * Math.sin(z * 0.0075 - 0.8) * 16;
  const n3 = Math.cos((x + z) * 0.015) * 6.5;
  const ridge = Math.abs(Math.sin(x * 0.0038 - z * 0.0028)) * 28;

  let h = (n1 + n2 + n3 + ridge * 0.7 + 4) * cityBlend;
  h = h * (1 - bayMask * 0.92) - bayMask * 11.5 * cityBlend;

  const rimBlend = smoothstep(2100, 3050, dist);
  const rimPeaks =
    (110 + Math.sin(Math.atan2(z, x) * 9) * 38 + Math.cos(dist * 0.012) * 20) * rimBlend;

  return h + rimPeaks;
}

export function surfaceHeightAt(x: number, z: number, currentY: number): number {
  let maxY = groundHeightAt(x, z);

  for (let i = 0; i < RAMP_DEFS.length; i++) {
    const r = RAMP_DEFS[i];
    const dx = x - r.x;
    const dz = z - r.z;
    const cos = Math.cos(-r.yaw);
    const sin = Math.sin(-r.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    if (Math.abs(lx) <= r.width * 0.5 && Math.abs(lz) <= r.length * 0.5) {
      const t = 1 - Math.abs(lz) / (r.length * 0.5);
      const rampY = Math.max(0, Math.min(1, t)) * r.height;
      if (currentY >= rampY - 2.5 && rampY > maxY) {
        maxY = rampY;
      }
    }
  }

  // Grand Sky Viaducts (ground <-> Sky City Deck)
  for (let i = 0; i < SKY_VIADUCT_DEFS.length; i++) {
    const v = SKY_VIADUCT_DEFS[i];
    if (Math.abs(x - v.x) <= v.width * 0.54) {
      const minZ = Math.min(v.zStart, v.zEnd);
      const maxZ = Math.max(v.zStart, v.zEnd);
      if (z >= minZ && z <= maxZ) {
        const t = (z - v.zStart) / (v.zEnd - v.zStart);
        const viaductY = Math.max(0, Math.min(1, t)) * SKY_CITY_Y;
        if (currentY >= viaductY - 4.2 && viaductY > maxY) {
          maxY = viaductY;
        }
      }
    }
  }

  // Colossal 20x Sky City Mega-Deck
  const skyDist = Math.hypot(x, z);
  const onGateApron = Math.abs(x) < 58 && Math.abs(z) <= SKY_CITY_RADIUS + 18;
  if ((skyDist <= SKY_CITY_RADIUS || onGateApron) && currentY >= SKY_CITY_Y - 4.5) {
    if (SKY_CITY_Y > maxY) maxY = SKY_CITY_Y;
  }

  // Sky City Skyscrapers Rooftops
  if (currentY >= SKY_CITY_Y) {
    for (let i = 0; i < SKY_BUILDING_DEFS.length; i++) {
      const b = SKY_BUILDING_DEFS[i];
      const topY = b.y + b.height;
      if (
        Math.abs(x - b.x) <= b.width * 0.52 &&
        Math.abs(z - b.z) <= b.depth * 0.52 &&
        currentY >= topY - 2.5
      ) {
        if (topY > maxY) maxY = topY;
      }
    }
  }

  for (let i = 0; i < SKY_ISLAND_DEFS.length; i++) {
    const isl = SKY_ISLAND_DEFS[i];
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d <= isl.radius * 0.92 && currentY >= isl.y - 2.2) {
      if (isl.y > maxY) maxY = isl.y;
    }
  }

  for (let i = 0; i < BUILDING_DEFS.length; i++) {
    const b = BUILDING_DEFS[i];
    if (
      Math.abs(x - b.x) <= b.width * 0.52 &&
      Math.abs(z - b.z) <= b.depth * 0.52 &&
      currentY >= b.height - 2.0
    ) {
      if (b.height > maxY) maxY = b.height;
    }
  }

  return maxY;
}

export function getZoneName(x: number, z: number, y: number): string {
  const dist = Math.hypot(x, z);
  if (y > 270) return 'Yuqori Stratosfera';
  if (y >= SKY_CITY_Y - 14 && dist < SKY_CITY_RADIUS + 60) {
    if (dist < 220) return 'Osmon Shahri · Markaz';
    if (dist < 540) return 'Osmon Shahri · Shohko‘cha';
    return 'Osmon Shahri · Qanot';
  }
  for (let i = 0; i < SKY_ISLAND_DEFS.length; i++) {
    const isl = SKY_ISLAND_DEFS[i];
    if (Math.hypot(x - isl.x, z - isl.z) < isl.radius * 2.1 && y > isl.y - 18) {
      return 'Bulutli Orollar';
    }
  }
  if (dist < 220) return 'Markaziy Aerodrom';
  if (dist < 500) return 'Neo-Toshkent Shahri';
  if (x < -380 && z > 220) return 'Qirg‘oq Ko‘rfazi';
  if (dist > 2000) return 'Tog‘ Kanyoni';
  return 'Yashil Vodiy';
}
