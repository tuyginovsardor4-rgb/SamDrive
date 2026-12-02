/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlOverlay } from './components/ControlOverlay';
import { SamoDriveEngine } from './three/engine';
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
} from './three/types';

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  speedKmh: 0,
  altitudeM: 0,
  mode: 'drive',
  role: 'driver',
  sirenActive: false,
  autopilot: false,
  engineRunning: true,
  inVehicle: true,
  survivalMode: true,
  fuelPct: 100,
  survivalSec: 0,
  bestSurvivalSec: 0,
  wantedStars: 0,
  violationLabel: null,
  roleNotification: null,
  trafficStopStage: 'none',
  trafficStopProgress: 0,
  activeFine: null,
  totalFinesCount: 0,
  totalFinesSom: 0,
  policeArrests: 0,
  policeFinesCollectedSom: 0,
  nearestViolatorDist: null,
  nearestViolatorReason: null,
  speedLimitKmh: 60,
  skyCityActive: false,
  nearFuelStation: false,
  refueling: false,
  nearVehicle: false,
  waveLevel: 1,
  gameOver: false,
  gameOverReason: null,
  flightBlend: 0,
  boostEnergy: 100,
  integrityPct: 100,
  isBoosting: false,
  ringsCollected: 0,
  totalRings: 20,
  headingDeg: 0,
  pitchDeg: 0,
  zoneName: 'Markaziy Aerodrom',
  grounded: true,
  minimap: {
    playerX: 0,
    playerY: 0,
    playerZ: 85,
    playerYaw: 0,
    carX: 0,
    carZ: 85,
    police: [],
    violators: [],
    fuelStations: [],
    trafficLights: [],
    speedRadars: [],
    airplanes: [],
  },
};

const CAMERA_ORDER: CameraMode[] = ['chase', 'cinematic', 'cockpit'];
const ROLE_ORDER: PlayerRole[] = ['driver', 'police', 'president'];
const MODEL_ORDER: CarModelType[] = [
  'lacetti',
  'cobalt',
  'gentra',
  'spark',
  'roadster',
  'cybertruck',
  'interceptor',
];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SamoDriveEngine | null>(null);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [skyTheme, setSkyTheme] = useState<SkyTheme>('day');
  const [activePaint, setActivePaint] = useState<PaintFinish>(PAINT_FINISHES[1]);
  const [activeModel, setActiveModel] = useState<CarModelType>('cobalt');
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new SamoDriveEngine(mount, {
      onTelemetry: (snap) => setTelemetry(snap),
      onContextLostChange: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;

    const updateKey = (code: string, active: boolean): boolean => {
      const inp = engine.inputs;
      switch (code) {
        case 'KeyW':
        case 'ArrowUp':
          inp.forward = active;
          return true;
        case 'KeyS':
        case 'ArrowDown':
          inp.backward = active;
          return true;
        case 'KeyA':
        case 'ArrowLeft':
          inp.left = active;
          return true;
        case 'KeyD':
        case 'ArrowRight':
          inp.right = active;
          return true;
        case 'Space':
          inp.up = active;
          return true;
        case 'KeyC':
        case 'KeyQ':
        case 'ControlLeft':
        case 'ControlRight':
          inp.down = active;
          return true;
        case 'ShiftLeft':
        case 'ShiftRight':
          inp.boost = active;
          return true;
        default:
          return false;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) {
        updateKey(e.code, true);
        return;
      }
      engine.unlockAudio();

      if (updateKey(e.code, true)) {
        engine.notifyManualControl();
        if (e.code === 'Space' || e.code.startsWith('Arrow')) {
          e.preventDefault();
        }
        return;
      }

      if (e.code === 'KeyZ') {
        engine.toggleIgnition();
      } else if (e.code === 'KeyE') {
        engine.handleInteract();
      } else if (e.code === 'KeyU') {
        engine.launchTakeoff();
      } else if (e.code === 'KeyP') {
        engine.toggleAutopilot();
      } else if (e.code === 'KeyF') {
        engine.notifyManualControl();
        engine.toggleMode();
      } else if (e.code === 'KeyT') {
        engine.repairVehicle();
      } else if (e.code === 'KeyG') {
        engine.toggleSurvivalMode();
      } else if (e.code === 'KeyK') {
        const cur = engine.getRole();
        const next = ROLE_ORDER[(ROLE_ORDER.indexOf(cur) + 1) % ROLE_ORDER.length];
        engine.setRole(next);
      } else if (e.code === 'KeyB') {
        engine.toggleSiren();
      } else if (e.code === 'KeyO') {
        engine.jumpToSkyCity();
      } else if (e.code === 'KeyM') {
        setActiveModel((prev) => {
          const next = MODEL_ORDER[(MODEL_ORDER.indexOf(prev) + 1) % MODEL_ORDER.length];
          engine.setCarModel(next);
          return next;
        });
      } else if (e.code === 'KeyV') {
        setCameraMode((prev) => {
          const next = CAMERA_ORDER[(CAMERA_ORDER.indexOf(prev) + 1) % CAMERA_ORDER.length];
          engine.setCameraMode(next);
          return next;
        });
      } else if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'KeyR') {
        engine.resetVehicle();
      } else if (e.code === 'Enter') {
        engine.acknowledgeFine();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      updateKey(e.code, false);
    };

    const onPointerUnlock = () => {
      engine.unlockAudio();
    };

    const onBlur = () => {
      engine.inputs.forward = false;
      engine.inputs.backward = false;
      engine.inputs.left = false;
      engine.inputs.right = false;
      engine.inputs.up = false;
      engine.inputs.down = false;
      engine.inputs.boost = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointerUnlock, { passive: true });
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointerUnlock);
      window.removeEventListener('blur', onBlur);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleToggleIgnition = useCallback(() => {
    engineRef.current?.toggleIgnition();
  }, []);

  const handleLaunchTakeoff = useCallback(() => {
    engineRef.current?.launchTakeoff();
  }, []);

  const handleInteract = useCallback(() => {
    engineRef.current?.handleInteract();
  }, []);

  const handleToggleAutopilot = useCallback(() => {
    engineRef.current?.toggleAutopilot();
  }, []);

  const handleToggleSurvival = useCallback(() => {
    engineRef.current?.toggleSurvivalMode();
  }, []);

  const handleSelectMode = useCallback((mode: VehicleMode) => {
    engineRef.current?.notifyManualControl();
    engineRef.current?.setMode(mode);
  }, []);

  const handleSelectCamera = useCallback((cam: CameraMode) => {
    setCameraMode(cam);
    engineRef.current?.setCameraMode(cam);
  }, []);

  const handleSelectSky = useCallback((sky: SkyTheme) => {
    setSkyTheme(sky);
    engineRef.current?.setSkyTheme(sky);
  }, []);

  const handleSelectPaint = useCallback((paint: PaintFinish) => {
    setActivePaint(paint);
    engineRef.current?.setPaintFinish(paint);
  }, []);

  const handleSelectModel = useCallback((model: CarModelType) => {
    setActiveModel(model);
    engineRef.current?.setCarModel(model);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleRepair = useCallback(() => {
    engineRef.current?.repairVehicle();
  }, []);

  const handleReset = useCallback(() => {
    engineRef.current?.resetVehicle();
  }, []);

  const handleAcknowledgeFine = useCallback(() => {
    engineRef.current?.acknowledgeFine();
  }, []);

  const handleSelectRole = useCallback((role: PlayerRole) => {
    engineRef.current?.setRole(role);
  }, []);

  const handleToggleSiren = useCallback(() => {
    engineRef.current?.toggleSiren();
  }, []);

  const handleJumpSkyCity = useCallback(() => {
    engineRef.current?.jumpToSkyCity();
  }, []);

  const handleVirtualInput = useCallback((key: keyof ControlInputs, active: boolean) => {
    if (!engineRef.current) return;
    engineRef.current.unlockAudio();
    if (active) engineRef.current.notifyManualControl();
    engineRef.current.inputs[key] = active;
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090d16]">
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full"
        aria-label="SamoDrive 3D sahnasi"
      />

      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d16]/95 text-center p-6">
          <div className="max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-6">
            <h2 className="font-display text-lg font-semibold text-white">
              3D grafika vaqtincha to‘xtatildi
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              WebGL konteksti tiklanmoqda yoki sahifani yangilab ko‘ring.
            </p>
          </div>
        </div>
      )}

      <ControlOverlay
        telemetry={telemetry}
        cameraMode={cameraMode}
        skyTheme={skyTheme}
        activePaint={activePaint}
        activeModel={activeModel}
        muted={muted}
        dockCollapsed={dockCollapsed}
        onToggleDock={() => setDockCollapsed((v) => !v)}
        onToggleIgnition={handleToggleIgnition}
        onLaunchTakeoff={handleLaunchTakeoff}
        onInteract={handleInteract}
        onToggleAutopilot={handleToggleAutopilot}
        onToggleSurvival={handleToggleSurvival}
        onSelectMode={handleSelectMode}
        onSelectCamera={handleSelectCamera}
        onSelectSky={handleSelectSky}
        onSelectPaint={handleSelectPaint}
        onSelectModel={handleSelectModel}
        onToggleMute={handleToggleMute}
        onRepair={handleRepair}
        onReset={handleReset}
        onAcknowledgeFine={handleAcknowledgeFine}
        onSelectRole={handleSelectRole}
        onToggleSiren={handleToggleSiren}
        onJumpSkyCity={handleJumpSkyCity}
        onVirtualInput={handleVirtualInput}
      />
    </main>
  );
}
