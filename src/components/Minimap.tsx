import React, { useEffect, useRef } from 'react';
import { BUILDING_DEFS, SKY_BUILDING_DEFS, SKY_CITY_Y } from '../three/terrain';
import { MinimapSnapshot, PlayerRole } from '../three/types';

interface MinimapProps {
  data: MinimapSnapshot;
  wantedStars: number;
  inVehicle: boolean;
  role: PlayerRole;
}

const SIZE = 168;
const HALF = SIZE / 2;

export const Minimap: React.FC<MinimapProps> = ({ data, wantedStars, inVehicle, role }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isSky = data.playerY >= SKY_CITY_Y - 14;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rangeMeters = isSky ? 540 : 360;
    const scale = HALF / rangeMeters;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetPx = SIZE * dpr;
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Base radar fill (subtle sky-indigo tint when in 20x Sky City)
    ctx.fillStyle = isSky ? '#0c1631' : '#0a101f';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Circular mask
    ctx.beginPath();
    ctx.arc(HALF, HALF, HALF - 2, 0, Math.PI * 2);
    ctx.clip();

    const toMap = (wx: number, wz: number): [number, number] => [
      HALF + (wx - data.playerX) * scale,
      HALF + (wz - data.playerZ) * scale,
    ];

    // Subtle concentric range rings
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (const r of [HALF * 0.45, HALF * 0.85]) {
      ctx.beginPath();
      ctx.arc(HALF, HALF, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    const [cx, cz] = toMap(0, 0);

    if (isSky) {
      // Sky City Mega-Deck disk
      ctx.fillStyle = 'rgba(30, 41, 59, 0.42)';
      ctx.beginPath();
      ctx.arc(cx, cz, 860 * scale, 0, Math.PI * 2);
      ctx.fill();

      // 3 Concentric Sky City Ring Highways
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(3, 30 * scale);
      for (const rr of [280, 520, 760]) {
        ctx.beginPath();
        ctx.arc(cx, cz, rr * scale, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Grand Sky Cross Boulevards
      ctx.fillStyle = '#334155';
      const [nsX, nsZ] = toMap(-18, -860);
      ctx.fillRect(nsX, nsZ, 36 * scale, 1720 * scale);
      const [ewX, ewZ] = toMap(-860, -18);
      ctx.fillRect(ewX, ewZ, 1720 * scale, 36 * scale);

      // Sky City Buildings
      ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
      for (let i = 0; i < SKY_BUILDING_DEFS.length; i++) {
        const b = SKY_BUILDING_DEFS[i];
        const [bx, bz] = toMap(b.x - b.width * 0.5, b.z - b.depth * 0.5);
        const bw = Math.max(1.8, b.width * scale);
        const bd = Math.max(1.8, b.depth * scale);
        if (bx + bw < 0 || bx > SIZE || bz + bd < 0 || bz > SIZE) continue;
        ctx.fillRect(bx, bz, bw, bd);
      }
    } else {
      // Ground Ring Boulevard
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(4, 32 * scale);
      ctx.beginPath();
      ctx.arc(cx, cz, 224 * scale, 0, Math.PI * 2);
      ctx.stroke();

      // Main N-S Runway & E-W Avenue
      ctx.fillStyle = '#334155';
      const [rx0, rz0] = toMap(-20, -370);
      ctx.fillRect(rx0, rz0, 40 * scale, 740 * scale);

      const [ax0, az0] = toMap(-240, -14);
      ctx.fillRect(ax0, az0, 480 * scale, 28 * scale);

      // Ground Buildings
      ctx.fillStyle = 'rgba(100, 116, 139, 0.55)';
      for (let i = 0; i < BUILDING_DEFS.length; i++) {
        const b = BUILDING_DEFS[i];
        const [bx, bz] = toMap(b.x - b.width * 0.5, b.z - b.depth * 0.5);
        const bw = Math.max(2, b.width * scale);
        const bd = Math.max(2, b.depth * scale);
        if (bx + bw < 0 || bx > SIZE || bz + bd < 0 || bz > SIZE) continue;
        ctx.fillRect(bx, bz, bw, bd);
      }
    }

    // Fuel Stations (Same altitude layer)
    for (let i = 0; i < data.fuelStations.length; i++) {
      const fs = data.fuelStations[i];
      if (Math.abs(fs.y - data.playerY) > 45) continue;
      const [fx, fz] = toMap(fs.x, fs.z);
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(fx, fz, 4.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#022c22';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Speed Radars (Amber square ticks on same altitude layer)
    for (let i = 0; i < data.speedRadars.length; i++) {
      const rd = data.speedRadars[i];
      if (Math.abs(rd.y - data.playerY) > 45) continue;
      const [rx, rz] = toMap(rd.x, rd.z);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(rx - 2.2, rz - 2.2, 4.4, 4.4);
    }

    // Traffic Lights (Same altitude layer)
    for (let i = 0; i < data.trafficLights.length; i++) {
      const tl = data.trafficLights[i];
      if (Math.abs(tl.y - data.playerY) > 45) continue;
      const [tx, tz] = toMap(tl.x, tl.z);
      ctx.fillStyle =
        tl.state === 'red' ? '#ef4444' : tl.state === 'yellow' ? '#facc15' : '#22c55e';
      ctx.beginPath();
      ctx.arc(tx, tz, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Airplanes (Sky-Blue Jet Silhouettes)
    for (let i = 0; i < data.airplanes.length; i++) {
      const ap = data.airplanes[i];
      const [px, pz] = toMap(ap.x, ap.z);
      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(-ap.yaw);
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(4, 2.5);
      ctx.lineTo(0, 1);
      ctx.lineTo(-4, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Violator / Crashed AI Cars (Red Diamonds)
    for (let i = 0; i < data.violators.length; i++) {
      const v = data.violators[i];
      if (Math.abs(v.y - data.playerY) > 65) continue;
      const [vx, vz] = toMap(v.x, v.z);
      ctx.save();
      ctx.translate(vx, vz);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
      ctx.strokeStyle = '#fef2f2';
      ctx.lineWidth = 1;
      ctx.strokeRect(-3.4, -3.4, 6.8, 6.8);
      ctx.restore();
    }

    // YPX Police Patrol Cars (Same altitude layer, or escorting)
    for (let i = 0; i < data.police.length; i++) {
      const pc = data.police[i];
      if (Math.abs(pc.y - data.playerY) > 65) continue;
      const [px, pz] = toMap(pc.x, pc.z);
      ctx.fillStyle = pc.chasing ? '#f43f5e' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(px, pz, pc.chasing ? 4.2 : 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Parked Player Car when walking on foot
    if (!inVehicle) {
      const [carX, carZ] = toMap(data.carX, data.carZ);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(carX - 3.5, carZ - 3.5, 7, 7);
    }

    // Player Heading Arrow at Radar Center
    ctx.save();
    ctx.translate(HALF, HALF);
    ctx.rotate(-data.playerYaw);
    ctx.fillStyle =
      role === 'president' ? '#fbbf24' : role === 'police' ? '#60a5fa' : '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [data, inVehicle, isSky, role]);

  return (
    <div
      className={`pointer-events-none relative rounded-full p-1 shadow-2xl border ${
        wantedStars > 0
          ? 'bg-[#1a0b14]/94 border-rose-500/60'
          : isSky
            ? 'bg-[#0b132b]/94 border-sky-400/40'
            : 'bg-[#0a0f1c]/92 border-white/15'
      }`}
      style={{ width: SIZE + 8, height: SIZE + 8 }}
    >
      <canvas
        ref={canvasRef}
        className="rounded-full block"
        style={{ width: SIZE, height: SIZE }}
      />
      <span className="absolute top-1.5 left-1/2 -translate-x-1/2 rounded bg-[#0a0f1c] px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-slate-300 border border-white/10">
        {isSky ? 'OSMON' : 'N'}
      </span>
      <div className="mt-1.5 flex items-center justify-center gap-2 text-[10px] text-slate-300 whitespace-nowrap">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
          AYoQSh
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-sky-400" />
          YPX
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rotate-45 bg-rose-500" />
          Qoidabuzar
        </span>
      </div>
    </div>
  );
};
