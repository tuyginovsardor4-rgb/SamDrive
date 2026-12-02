import React, { useState } from 'react';
import {
  Building2,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  DoorOpen,
  FileText,
  Fuel,
  Gamepad2,
  HelpCircle,
  Moon,
  Navigation,
  Plane,
  PlaneTakeoff,
  Power,
  RotateCcw,
  Shield,
  ShieldAlert,
  Siren,
  Star,
  Sun,
  Sunset,
  User,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  CameraMode,
  CarModelType,
  ControlInputs,
  PAINT_FINISHES,
  PaintFinish,
  PlayerRole,
  SkyTheme,
  TelemetrySnapshot,
  VehicleMode,
} from '../three/types';
import { Minimap } from './Minimap';

interface ControlOverlayProps {
  telemetry: TelemetrySnapshot;
  cameraMode: CameraMode;
  skyTheme: SkyTheme;
  activePaint: PaintFinish;
  activeModel: CarModelType;
  muted: boolean;
  dockCollapsed: boolean;
  onToggleDock: () => void;
  onToggleIgnition: () => void;
  onLaunchTakeoff: () => void;
  onInteract: () => void;
  onToggleAutopilot: () => void;
  onToggleSurvival: () => void;
  onSelectMode: (mode: VehicleMode) => void;
  onSelectCamera: (cam: CameraMode) => void;
  onSelectSky: (sky: SkyTheme) => void;
  onSelectPaint: (paint: PaintFinish) => void;
  onSelectModel: (model: CarModelType) => void;
  onToggleMute: () => void;
  onRepair: () => void;
  onReset: () => void;
  onAcknowledgeFine: () => void;
  onSelectRole: (role: PlayerRole) => void;
  onToggleSiren: () => void;
  onJumpSkyCity: () => void;
  onVirtualInput: (key: keyof ControlInputs, active: boolean) => void;
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const CAR_MODELS: Array<{ id: CarModelType; label: string; tag: string; group: 'street' | 'super' }> = [
  { id: 'lacetti', label: 'Chevrolet Lacetti', tag: 'Sedan', group: 'street' },
  { id: 'cobalt', label: 'Chevrolet Cobalt', tag: 'Sedan', group: 'street' },
  { id: 'gentra', label: 'Chevrolet Gentra', tag: 'Sedan', group: 'street' },
  { id: 'spark', label: 'Chevrolet Spark', tag: 'Xetchbek', group: 'street' },
  { id: 'roadster', label: 'Roadster', tag: 'Superkar', group: 'super' },
  { id: 'cybertruck', label: 'Cybertruck', tag: 'Pikap', group: 'super' },
  { id: 'interceptor', label: 'Aero-GT', tag: 'Uchar GT', group: 'super' },
];

export const ControlOverlay: React.FC<ControlOverlayProps> = ({
  telemetry,
  cameraMode,
  skyTheme,
  activePaint,
  activeModel,
  muted,
  dockCollapsed,
  onToggleDock,
  onToggleIgnition,
  onLaunchTakeoff,
  onInteract,
  onToggleAutopilot,
  onToggleSurvival,
  onSelectMode,
  onSelectCamera,
  onSelectSky,
  onSelectPaint,
  onSelectModel,
  onToggleMute,
  onRepair,
  onReset,
  onAcknowledgeFine,
  onSelectRole,
  onToggleSiren,
  onJumpSkyCity,
  onVirtualInput,
}) => {
  const [showHelp, setShowHelp] = useState(false);
  const [showGarage, setShowGarage] = useState(false);
  const [showTouchPad, setShowTouchPad] = useState(false);

  const currentCarMeta = CAR_MODELS.find((m) => m.id === activeModel) ?? CAR_MODELS[0];

  const isFlight = telemetry.mode === 'flight';
  const damaged = telemetry.integrityPct < 100;

  const holdProps = (key: keyof ControlInputs) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onVirtualInput(key, true);
    },
    onPointerUp: () => onVirtualInput(key, false),
    onPointerLeave: () => onVirtualInput(key, false),
    onPointerCancel: () => onVirtualInput(key, false),
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Top-Left Minimal Brand & Clean Unboxed Telemetry */}
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-6 pt-5 pr-56">
        <h1 className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 drop-shadow-sm">
          SamoDrive
        </h1>
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-200/95 font-mono-tabular">
          <span
            className={`font-semibold ${
              telemetry.role === 'driver' && telemetry.speedKmh > telemetry.speedLimitKmh + 8
                ? 'text-rose-400'
                : 'text-sky-300'
            }`}
          >
            {telemetry.speedKmh} km/soat
          </span>
          <span className="text-slate-400 text-[11px]">
            (Limit {telemetry.speedLimitKmh})
          </span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span>
            Balandlik: <strong className="text-white font-semibold">{telemetry.altitudeM} m</strong>
          </span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span>
            Kuzov:{' '}
            <strong
              className={`font-semibold ${
                telemetry.integrityPct > 65
                  ? 'text-emerald-300'
                  : telemetry.integrityPct > 30
                    ? 'text-amber-300'
                    : 'text-rose-400'
              }`}
            >
              {telemetry.integrityPct}%
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span>
            Halqalar: <strong className="text-amber-300 font-semibold">{telemetry.ringsCollected}/{telemetry.totalRings}</strong>
          </span>
          {telemetry.survivalMode && (
            <>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span>
                Yoqilg‘i:{' '}
                <strong
                  className={`font-semibold ${
                    telemetry.fuelPct > 45
                      ? 'text-emerald-300'
                      : telemetry.fuelPct > 20
                        ? 'text-amber-300'
                        : 'text-rose-400'
                  }`}
                >
                  {telemetry.fuelPct}%
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span>
                Vaqt <strong className="text-white font-semibold">{formatClock(telemetry.survivalSec)}</strong>
              </span>
            </>
          )}
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span
            className={`font-sans font-medium ${
              !telemetry.inVehicle
                ? 'text-sky-300'
                : telemetry.engineRunning
                  ? 'text-emerald-300'
                  : 'text-amber-300'
            }`}
          >
            {!telemetry.inVehicle
              ? 'Piyoda rejimi (E — kirish)'
              : telemetry.engineRunning
                ? 'Dvigatel yoqilgan'
                : 'Dvigatel o‘chiq (Z)'}
          </span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span className={`font-sans ${telemetry.skyCityActive ? 'text-sky-300 font-semibold' : 'text-slate-100'}`}>
            {telemetry.zoneName}
          </span>
          {telemetry.role === 'police' && (
            <>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="font-sans text-sky-300 font-semibold">
                YPX: {telemetry.policeArrests} ushlangan ({telemetry.policeFinesCollectedSom.toLocaleString('ru-RU')} so‘m)
              </span>
            </>
          )}
          {telemetry.role === 'president' && (
            <>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="font-sans text-amber-300 font-semibold">
                Prezident Korteji · Imtiyozli
              </span>
            </>
          )}
          {telemetry.role === 'driver' && telemetry.totalFinesCount > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="font-sans text-amber-300 font-medium">
                Jarima: {telemetry.totalFinesCount} ({telemetry.totalFinesSom.toLocaleString('ru-RU')} so‘m)
              </span>
            </>
          )}
          {telemetry.autopilot && (
            <>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="font-sans text-emerald-300 font-medium">Avtopilot</span>
            </>
          )}
        </div>
      </header>

      {/* Top-Right Live Minimap & Role / Pursuit Status */}
      <div className="pointer-events-none fixed top-4 right-5 z-20 flex flex-col items-end gap-2">
        <Minimap
          data={telemetry.minimap}
          wantedStars={telemetry.wantedStars}
          inVehicle={telemetry.inVehicle}
          role={telemetry.role}
        />

        {telemetry.role === 'driver' && telemetry.wantedStars > 0 && !telemetry.gameOver && (
          <div className="rounded-xl bg-[#1a0b14]/94 border border-rose-500/50 px-3.5 py-2 text-right shadow-xl">
            <div className="flex items-center justify-end gap-1.5 text-rose-300 text-xs font-semibold">
              <Siren className="w-3.5 h-3.5 text-rose-400" />
              <span>YPX Ta’qibi</span>
              <span className="flex items-center gap-0.5 pl-1">
                {[1, 2, 3].map((star) => (
                  <Star
                    key={star}
                    className={`w-3.5 h-3.5 ${
                      star <= telemetry.wantedStars
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-600'
                    }`}
                  />
                ))}
              </span>
            </div>
            {telemetry.violationLabel && (
              <div className="mt-0.5 text-[11px] text-rose-200/90">
                {telemetry.violationLabel}
              </div>
            )}
          </div>
        )}

        {telemetry.role === 'police' && telemetry.nearestViolatorDist !== null && !telemetry.gameOver && (
          <div className="rounded-xl bg-[#0b162c]/95 border border-sky-400/50 px-3.5 py-2 text-right shadow-xl max-w-[230px]">
            <div className="flex items-center justify-end gap-1.5 text-sky-300 text-xs font-semibold">
              <Siren className="w-3.5 h-3.5 text-rose-400" />
              <span>Qoidabuzar · {telemetry.nearestViolatorDist} m</span>
            </div>
            {telemetry.nearestViolatorReason && (
              <div className="mt-0.5 text-[11px] text-amber-200/95 truncate">
                {telemetry.nearestViolatorReason} (yaqinlashing)
              </div>
            )}
          </div>
        )}

        {telemetry.role === 'president' && !telemetry.gameOver && (
          <div className="rounded-xl bg-[#1a1406]/95 border border-amber-400/55 px-3.5 py-2 text-right shadow-xl">
            <div className="flex items-center justify-end gap-1.5 text-amber-300 text-xs font-semibold">
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              <span>Prezident Korteji · 2x YPX</span>
            </div>
            <div className="mt-0.5 text-[11px] text-amber-100/85">
              Yo‘llar ochiq · Qoidalar daxlsiz
            </div>
          </div>
        )}
      </div>

      {/* Role Switch / Arrest Notification Toast */}
      {!telemetry.gameOver &&
        telemetry.roleNotification &&
        telemetry.trafficStopStage === 'none' && (
          <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-20">
            <div className="rounded-xl bg-[#0a0f1c]/95 border border-sky-400/45 px-4 py-2 text-xs font-semibold text-white shadow-xl whitespace-nowrap">
              {telemetry.roleNotification}
            </div>
          </div>
        )}

      {/* Contextual Fuel Station / Vehicle Enter Prompt */}
      {!telemetry.gameOver &&
        (telemetry.refueling ||
          telemetry.nearFuelStation ||
          (!telemetry.inVehicle && telemetry.nearVehicle)) && (
          <div className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 z-20">
            <div className="flex items-center gap-2 rounded-xl bg-[#0a0f1c]/94 border border-emerald-400/40 px-4 py-2 text-xs font-medium text-white shadow-xl whitespace-nowrap">
              {telemetry.refueling ? (
                <>
                  <Fuel className="w-4 h-4 text-emerald-400" />
                  <span>Yoqilg‘i quyilmoqda ({telemetry.fuelPct}%)...</span>
                </>
              ) : telemetry.nearFuelStation ? (
                <>
                  <Fuel className="w-4 h-4 text-sky-400" />
                  <span>AYoQSh: to‘xtang yoki E bosib yoqilg‘i quying</span>
                </>
              ) : (
                <>
                  <DoorOpen className="w-4 h-4 text-amber-300" />
                  <span>Mashinaga o‘tirish uchun E bosing</span>
                </>
              )}
            </div>
          </div>
        )}

      {/* Live 3D Traffic Stop Progress Banner (keeps viewport center completely open) */}
      {!telemetry.gameOver &&
        (telemetry.trafficStopStage === 'exiting' ||
          telemetry.trafficStopStage === 'approaching' ||
          telemetry.trafficStopStage === 'writing') && (
          <div className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 z-30 w-[min(460px,92vw)]">
            <div className="rounded-2xl bg-[#0a0f1c]/95 border border-amber-400/50 px-4 py-3 shadow-2xl">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300">
                    {telemetry.trafficStopStage === 'exiting' ? (
                      <DoorOpen className="w-4 h-4" />
                    ) : telemetry.trafficStopStage === 'approaching' ? (
                      <Siren className="w-4 h-4" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {telemetry.trafficStopStage === 'exiting'
                        ? '1/3 · Haydovchi mashinadan tushmoqda...'
                        : telemetry.trafficStopStage === 'approaching'
                          ? '2/3 · YPX inspektori yaqinlashmoqda...'
                          : '3/3 · YPX jarima qog‘ozi tayyorlanmoqda...'}
                    </div>
                    <div className="text-[11px] text-amber-200/90 truncate">
                      {telemetry.violationLabel ?? 'Yo‘l harakati qoidasi tekshiruvi'}
                    </div>
                  </div>
                </div>
                <span className="font-mono-tabular text-[11px] font-semibold text-amber-300 shrink-0">
                  {Math.round(telemetry.trafficStopProgress * 100)}%
                </span>
              </div>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-100"
                  style={{ width: `${Math.round(telemetry.trafficStopProgress * 100)}%` }}
                />
              </div>

              {telemetry.trafficStopStage === 'writing' && (
                <div className="mt-2.5 rounded-xl bg-slate-900/90 border border-white/10 px-3 py-2 text-[11px] text-slate-200 space-y-1 font-mono-tabular">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400 font-sans">Hujjat:</span>
                    <span className="font-sans font-medium text-white">YPX Ma’muriy Bayonnoma</span>
                  </div>
                  {telemetry.trafficStopProgress >= 0.25 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400 font-sans">Modda:</span>
                      <span className="font-sans font-semibold text-rose-300 truncate">
                        {telemetry.violationLabel ?? 'Qoidabuzarlik'}
                      </span>
                    </div>
                  )}
                  {telemetry.trafficStopProgress >= 0.6 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400 font-sans">Holat:</span>
                      <span className="font-sans text-emerald-300">
                        Inspektor imzo va muhr qo‘ymoqda...
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

      {/* Official YPX Fine / Ticket Protocol Paper Modal */}
      {telemetry.activeFine && !telemetry.gameOver && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center p-6">
          <div className="pointer-events-auto w-full max-w-md rounded-2xl bg-[#0a0f1c]/96 border border-amber-400/55 p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-white leading-tight">
                    YPX Jarima Bayonnomasi
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Inspektor tomonidan joyida rasmiylashtirildi
                  </p>
                </div>
              </div>
              <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                TAYYOR
              </span>
            </div>

            <div className="rounded-xl bg-[#f8fafc] text-slate-900 border border-slate-300 p-4 text-left shadow-inner">
              <div className="flex items-center justify-between border-b border-slate-300 pb-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  IIV YPX · Ma’muriy Protokol
                </div>
                <div className="rounded border border-sky-700/60 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sky-800">
                  YPX MUHR
                </div>
              </div>

              <div className="mt-2.5 space-y-2 text-xs">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-slate-500">Avtomobil:</span>
                  <span className="font-semibold text-slate-900">{currentCarMeta.label}</span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-slate-500">Qoidabuzarlik:</span>
                  <span className="font-semibold text-rose-700 text-right">
                    {telemetry.activeFine.violation}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2 border-t border-dashed border-slate-300 pt-2">
                  <span className="text-slate-600 font-medium">Jarima summasi:</span>
                  <span className="font-mono-tabular text-sm font-bold text-slate-950">
                    {telemetry.activeFine.amountSom.toLocaleString('ru-RU')} so‘m
                  </span>
                </div>
              </div>

              <p className="mt-2.5 border-t border-slate-200 pt-2 text-[11px] leading-relaxed text-slate-600">
                {telemetry.activeFine.officerNote}
              </p>
            </div>

            <div className="mt-3 text-center text-[11px] text-slate-400">
              Jarimani imzolab to‘lagach <strong className="text-slate-200">E</strong> bosib mashinaga qaytishingiz mumkin.
            </div>

            <button
              type="button"
              onClick={onAcknowledgeFine}
              className="mt-3 w-full rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors"
            >
              Imzolash va jarimani to‘lash (Enter)
            </button>
          </div>
        </div>
      )}

      {/* Survival Game Over Card */}
      {telemetry.gameOver && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center p-6">
          <div className="pointer-events-auto w-full max-w-md rounded-2xl bg-[#0a0f1c]/95 border border-rose-500/40 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h2 className="font-display text-xl font-bold text-white">
              {telemetry.gameOverReason === 'busted'
                ? 'YPX qo‘lga oldi!'
                : telemetry.gameOverReason === 'crash'
                  ? 'Halokat! Mashina yaroqsiz holatga keldi'
                  : 'Yoqilg‘i tugadi!'}
            </h2>
            <p className="mt-1.5 text-xs text-slate-300">
              {telemetry.gameOverReason === 'busted'
                ? 'Yo‘l harakati qoidasini buzganingiz sababli YPX patruli sizni to‘xtatdi.'
                : telemetry.gameOverReason === 'crash'
                  ? 'Qattiq zarbalar kuzovni butunlay ishdan chiqardi.'
                  : 'Zaxira yoqilg‘i qolmagani sababli dvigatel to‘xtadi.'}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5 text-left font-mono-tabular">
              <div className="rounded-xl bg-slate-900/90 border border-white/10 px-3.5 py-2.5">
                <div className="text-[11px] font-sans text-slate-400">Omon qolish vaqti</div>
                <div className="mt-0.5 text-base font-semibold text-white">
                  {formatClock(telemetry.survivalSec)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-white/10 px-3.5 py-2.5">
                <div className="text-[11px] font-sans text-slate-400">Eng yaxshi rekord</div>
                <div className="mt-0.5 text-base font-semibold text-amber-300">
                  {formatClock(telemetry.bestSurvivalSec)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-white/10 px-3.5 py-2.5">
                <div className="text-[11px] font-sans text-slate-400">Avtomobil</div>
                <div className="mt-0.5 text-sm font-semibold text-rose-300 truncate">
                  {currentCarMeta.label}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-white/10 px-3.5 py-2.5">
                <div className="text-[11px] font-sans text-slate-400">Yig‘ilgan halqalar</div>
                <div className="mt-0.5 text-base font-semibold text-sky-300">
                  {telemetry.ringsCollected}/{telemetry.totalRings}
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-2 rounded-xl bg-rose-500 hover:bg-rose-400 px-4 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Qayta boshlash (R)</span>
              </button>
              <button
                type="button"
                onClick={onToggleSurvival}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                Erkin rejimga o‘tish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Optional On-Screen Touch / Mouse Driving Pad */}
      {showTouchPad && (
        <div className="pointer-events-none px-6 pb-28 flex items-end justify-between w-full">
          <div className="pointer-events-auto grid grid-cols-3 gap-1.5 bg-[#0a0f1c]/90 border border-white/12 p-2 rounded-xl">
            <div />
            <button
              type="button"
              {...holdProps('forward')}
              className="h-11 w-11 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-sky-600 text-white font-semibold text-sm flex items-center justify-center"
              aria-label="Oldinga"
            >
              W
            </button>
            <div />
            <button
              type="button"
              {...holdProps('left')}
              className="h-11 w-11 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-sky-600 text-white font-semibold text-sm flex items-center justify-center"
              aria-label="Chapga"
            >
              A
            </button>
            <button
              type="button"
              {...holdProps('backward')}
              className="h-11 w-11 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-sky-600 text-white font-semibold text-sm flex items-center justify-center"
              aria-label="Orqaga"
            >
              S
            </button>
            <button
              type="button"
              {...holdProps('right')}
              className="h-11 w-11 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-sky-600 text-white font-semibold text-sm flex items-center justify-center"
              aria-label="O'ngga"
            >
              D
            </button>
          </div>

          <div className="pointer-events-auto flex flex-col gap-1.5 bg-[#0a0f1c]/90 border border-white/12 p-2 rounded-xl">
            <button
              type="button"
              {...holdProps('up')}
              className="h-11 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-sky-600 text-white text-xs font-semibold whitespace-nowrap"
            >
              Ko‘tarilish (Space)
            </button>
            <button
              type="button"
              {...holdProps('down')}
              className="h-11 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-sky-600 text-white text-xs font-semibold whitespace-nowrap"
            >
              Pasayish (C)
            </button>
            <button
              type="button"
              {...holdProps('boost')}
              className="h-11 px-4 rounded-lg bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 active:bg-amber-500 text-amber-200 text-xs font-semibold whitespace-nowrap"
            >
              Turbo (Shift)
            </button>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        className="pointer-events-none fixed left-1/2 bottom-5 z-20 flex flex-col items-center transition-transform duration-300 ease-out"
        style={{
          transform: dockCollapsed
            ? 'translate(-50%, calc(100% - 22px))'
            : 'translate(-50%, 0)',
          width: 'min(1160px, 97vw)',
        }}
      >
        {showGarage && !dockCollapsed && (
          <div className="pointer-events-auto mb-2.5 w-full max-w-2xl rounded-xl bg-[#0a0f1c]/95 border border-white/15 px-5 py-4 text-xs text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <span className="font-display font-semibold text-sm text-white">
                Avtomobil tanlash (M)
              </span>
              <button
                type="button"
                onClick={() => setShowGarage(false)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 rounded hover:bg-white/10"
              >
                Yopish
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                  Shahar avtomobillari
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CAR_MODELS.filter((m) => m.group === 'street').map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        onSelectModel(m.id);
                        setShowGarage(false);
                      }}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg border text-left transition-colors whitespace-nowrap ${
                        activeModel === m.id
                          ? 'bg-sky-500/20 border-sky-400/50 text-white'
                          : 'bg-slate-900/90 border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                      }`}
                    >
                      <span className="font-semibold">{m.label}</span>
                      <span className="text-[10px] text-slate-400">{m.tag}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                  Uchar superkarlar
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {CAR_MODELS.filter((m) => m.group === 'super').map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        onSelectModel(m.id);
                        setShowGarage(false);
                      }}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg border text-left transition-colors whitespace-nowrap ${
                        activeModel === m.id
                          ? 'bg-sky-500/20 border-sky-400/50 text-white'
                          : 'bg-slate-900/90 border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                      }`}
                    >
                      <span className="font-semibold">{m.label}</span>
                      <span className="text-[10px] text-slate-400">{m.tag}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {showHelp && !dockCollapsed && (
          <div className="pointer-events-auto mb-2.5 w-full max-w-2xl rounded-xl bg-[#0a0f1c]/95 border border-white/15 px-5 py-4 text-xs text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <span className="font-display font-semibold text-sm text-white">
                Boshqaruv tugmalari
              </span>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 rounded hover:bg-white/10"
              >
                Yopish
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-x-4 gap-y-2.5">
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">Z</span>
                <p className="text-slate-400 mt-0.5">Zavod (yoqish / o‘chirish)</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">E</span>
                <p className="text-slate-400 mt-0.5">Tushish / Kirish / Yoqilg‘i</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">U</span>
                <p className="text-slate-400 mt-0.5">Uchirish (tezkor start)</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">P</span>
                <p className="text-slate-400 mt-0.5">Avtopilot (o‘zi uchadi)</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">W / S</span>
                <p className="text-slate-400 mt-0.5">Gaz va Tormoz / Yurish</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">A / D</span>
                <p className="text-slate-400 mt-0.5">Chap / O‘ng burilish</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">F</span>
                <p className="text-slate-400 mt-0.5">Uchish / Yer rejimi</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">Space / C</span>
                <p className="text-slate-400 mt-0.5">Sakrash / Yuqoriga / Pastga</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">Shift</span>
                <p className="text-slate-400 mt-0.5">Turbo / Tez yugurish</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">T</span>
                <p className="text-slate-400 mt-0.5">Pachoq kuzovni ta’mirlash</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">M</span>
                <p className="text-slate-400 mt-0.5">Mashinani almashtirish</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">K / B</span>
                <p className="text-slate-400 mt-0.5">Rol (YPX/Prezident) / Sirena</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">O</span>
                <p className="text-slate-400 mt-0.5">20x Osmon Shahri (tepada)</p>
              </div>
              <div>
                <span className="font-mono-tabular text-sky-300 font-semibold">V / H / R</span>
                <p className="text-slate-400 mt-0.5">Kamera / Panel / Qayta</p>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleDock}
          className="pointer-events-auto flex items-center gap-1.5 rounded-t-lg bg-[#0a0f1c]/92 border border-b-0 border-white/15 px-3.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
          title="Panelni yashirish yoki ko'rsatish (H)"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-sky-400" />
              <span>Boshqaruv</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              <span>Yashirish (H)</span>
            </>
          )}
        </button>

        <div className="pointer-events-auto w-full rounded-2xl bg-[#0a0f1c]/92 border border-white/15 px-3 py-2 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* 1. Ignition (Zavod) + Exit/Enter (E) + Takeoff Launch (Uchirish) */}
            <div className="flex items-center gap-1 bg-slate-900/90 border border-white/10 p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={onToggleIgnition}
                title="Dvigatelni zavod qilish (Z)"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  telemetry.engineRunning
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-rose-500/20 text-rose-200 border border-rose-400/40 hover:bg-rose-500/30'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>Zavod (Z)</span>
              </button>
              <button
                type="button"
                onClick={onInteract}
                title="Mashinadan tushish yoki kirish (E)"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  !telemetry.inVehicle
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-white/10 text-white hover:bg-white/15'
                }`}
              >
                <DoorOpen className="w-3.5 h-3.5" />
                <span>{telemetry.inVehicle ? 'Tushish (E)' : 'Kirish (E)'}</span>
              </button>
              <button
                type="button"
                onClick={onLaunchTakeoff}
                title="Tezkor osmonga uchirish (U)"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 text-amber-200 border border-amber-400/35 hover:bg-amber-500 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                <PlaneTakeoff className="w-3.5 h-3.5" />
                <span>Uchirish (U)</span>
              </button>
            </div>

            {/* 1b. Playable Role Switcher (Haydovchi / YPX Politsiya / Prezident) + Siren + Sky City */}
            <div className="flex items-center gap-1 bg-slate-900/90 border border-white/10 p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => onSelectRole('driver')}
                title="Oddiy haydovchi roli (K)"
                className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  telemetry.role === 'driver'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Haydovchi</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectRole('police')}
                title="YPX Politsiyachi bo‘lish (K)"
                className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  telemetry.role === 'police'
                    ? 'bg-blue-500 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>YPX</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectRole('president')}
                title="Prezident korteji roli (K)"
                className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  telemetry.role === 'president'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Prezident</span>
              </button>
              {telemetry.role !== 'driver' && (
                <button
                  type="button"
                  onClick={onToggleSiren}
                  title="Sirena va mayoqchalar (B)"
                  className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    telemetry.sirenActive
                      ? 'bg-rose-500 text-white'
                      : 'bg-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  <Siren className="w-3.5 h-3.5" />
                  <span>Sirena (B)</span>
                </button>
              )}
              <button
                type="button"
                onClick={onJumpSkyCity}
                title="20x Osmon Shahriga chiqish yoki pastga tushish (O)"
                className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  telemetry.skyCityActive
                    ? 'bg-indigo-500 text-white'
                    : 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/35 hover:bg-indigo-500 hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>{telemetry.skyCityActive ? 'Pastga (O)' : 'Osmon Shahri (O)'}</span>
              </button>
            </div>

            {/* 2. Autopilot + Drive/Flight Switch */}
            <div className="flex items-center gap-1 bg-slate-900/90 border border-white/10 p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={onToggleAutopilot}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  telemetry.autopilot
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Avtopilot (P)</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('drive')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  !isFlight && !telemetry.autopilot
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Car className="w-3.5 h-3.5" />
                <span>Yer (F)</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('flight')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isFlight && !telemetry.autopilot
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Plane className="w-3.5 h-3.5" />
                <span>Parvoz (F)</span>
              </button>
              <button
                type="button"
                onClick={onToggleSurvival}
                title="Survival yoki Erkin rejim (G)"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  telemetry.survivalMode
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{telemetry.survivalMode ? 'Survival (G)' : 'Erkin (G)'}</span>
              </button>
            </div>

            {/* 3. Playable Car Model Garage Switcher */}
            <div className="flex items-center gap-1 bg-slate-900/90 border border-white/10 p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowGarage((v) => !v);
                  setShowHelp(false);
                }}
                title="Avtomobilni almashtirish (M)"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  showGarage
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-white/10 text-white hover:bg-white/15'
                }`}
              >
                <Car className="w-3.5 h-3.5 text-sky-300" />
                <span>{currentCarMeta.label}</span>
                <ChevronUp
                  className={`w-3.5 h-3.5 transition-transform ${
                    showGarage ? 'rotate-180 text-slate-950' : 'text-slate-400'
                  }`}
                />
              </button>
            </div>

            {/* 4. Camera Mode Selector */}
            <div className="flex items-center gap-1 bg-slate-900/90 border border-white/10 p-1 rounded-xl shrink-0">
              <Camera className="w-3.5 h-3.5 text-slate-400 ml-1 mr-0.5 shrink-0" />
              {(
                [
                  { id: 'chase', label: 'Ta’qib' },
                  { id: 'cinematic', label: 'Kino' },
                  { id: 'cockpit', label: 'Kabina' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCamera(c.id)}
                  className={`px-2 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    cameraMode === c.id
                      ? 'bg-white/15 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* 5. Sky Atmosphere Theme */}
            <div className="flex items-center gap-1 bg-slate-900/90 border border-white/10 p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => onSelectSky('day')}
                aria-label="Kunduz"
                title="Kunduzgi osmon"
                className={`p-1.5 rounded-lg transition-colors ${
                  skyTheme === 'day'
                    ? 'bg-amber-400/20 text-amber-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sun className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSelectSky('sunset')}
                aria-label="Shom"
                title="Shom payti"
                className={`p-1.5 rounded-lg transition-colors ${
                  skyTheme === 'sunset'
                    ? 'bg-orange-400/20 text-orange-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sunset className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSelectSky('night')}
                aria-label="Tun"
                title="Tungi shahar"
                className={`p-1.5 rounded-lg transition-colors ${
                  skyTheme === 'night'
                    ? 'bg-sky-400/20 text-sky-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Moon className="w-4 h-4" />
              </button>
            </div>

            {/* 6. Paint Swatches */}
            <div className="flex items-center gap-1.5 px-1 shrink-0" role="group" aria-label="Mashina rangi">
              {PAINT_FINISHES.map((finish) => {
                const selected = finish.id === activePaint.id;
                return (
                  <button
                    key={finish.id}
                    type="button"
                    onClick={() => onSelectPaint(finish)}
                    title={finish.label}
                    aria-label={finish.label}
                    className={`w-4 h-4 rounded-full transition-transform border border-white/25 ${
                      selected
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0a0f1c] scale-110'
                        : 'opacity-80 hover:opacity-100 hover:scale-105'
                    }`}
                    style={{ backgroundColor: finish.hex }}
                  />
                );
              })}
            </div>

            {/* 7. Utility Actions + Repair */}
            <div className="flex items-center gap-1 shrink-0">
              {damaged && (
                <button
                  type="button"
                  onClick={onRepair}
                  title="Kuzovni ta'mirlash (T)"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 hover:bg-amber-500/30 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Ta’mirlash</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowTouchPad((v) => !v)}
                title="Ekran boshqaruvi"
                aria-label="Ekran boshqaruvi"
                className={`p-2 rounded-lg border transition-colors ${
                  showTouchPad
                    ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                    : 'bg-slate-900/90 border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                <Gamepad2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                title={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
                aria-label={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
                className="p-2 rounded-lg bg-slate-900/90 border border-white/10 text-slate-300 hover:text-white transition-colors"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-sky-300" />}
              </button>

              <button
                type="button"
                onClick={onReset}
                title="Qayta parvoz (R)"
                aria-label="Qayta parvoz"
                className="p-2 rounded-lg bg-slate-900/90 border border-white/10 text-slate-300 hover:text-white transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowHelp((v) => !v);
                  setShowGarage(false);
                }}
                title="Tugmalar qo'llanmasi"
                aria-label="Tugmalar qo'llanmasi"
                className={`p-2 rounded-lg border transition-colors ${
                  showHelp
                    ? 'bg-white/15 border-white/25 text-white'
                    : 'bg-slate-900/90 border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              <div
                className="hidden md:flex items-center gap-1 pl-1 text-[11px] font-mono-tabular text-slate-400"
                title="Yo'nalish"
              >
                <Compass className="w-3.5 h-3.5 text-slate-400" />
                <span>{telemetry.headingDeg}°</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
