import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GameOverModal,
  PauseModal,
} from './components/PauseAndGameOverModal';
import { PlayMenuOverlay } from './components/PlayMenuOverlay';
import { RacingHud } from './components/RacingHud';
import { TouchControls } from './components/TouchControls';
import { RacingAudio } from './game/audio';
import { RacingEngine } from './game/RacingEngine';
import {
  CalloutEvent,
  CAR_SPECS,
  CarModelId,
  ControlInputState,
  GamePhase,
  HudSnapshot,
  MenuScreen,
  PAINT_OPTIONS,
  PaintOption,
  RunSummary,
  TimeOfDay,
  TrafficMode,
  WeatherType,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  gear: 1,
  rpmRatio: 0.2,
  score: 0,
  bestScore: 0,
  distanceKm: 0,
  combo: 1,
  comboTimerRatio: 0,
  nitro: 100,
  isBoosting: false,
  isSlipstreaming: false,
  integrity: 3,
  maxIntegrity: 3,
  isOncoming: false,
  nearMissCount: 0,
  topSpeedReachedKmh: 0,
  cameraMode: 'chase',
  isOpenWorld: true,
  playerMode: 'driving',
  weather: 'clear',
  nearVehicleName: null,
  isSprinting: false,
  autoGas: false,
  districtName: 'West Vinewood · Gentry Ln',
  playerX: 1.8,
  playerZ: 96,
  playerHeading: 0,
  minimapBlips: [],
};

function readInitialBestScore(): number {
  try {
    const raw = localStorage.getItem('apex_metro_best_score_v1');
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);
  const audioRef = useRef<RacingAudio | null>(null);
  const phaseRef = useRef<GamePhase>('menu');
  const calloutTimerRef = useRef<number | null>(null);
  const viewportDragRef = useRef<{
    pointerId: number;
    lastX: number;
    lastY: number;
    moved: number;
  } | null>(null);

  const [phase, setPhase] = useState<GamePhase>('menu');
  const [menuScreen, setMenuScreen] = useState<MenuScreen>('main');
  const [selectedCarId, setSelectedCarId] = useState<CarModelId>(CAR_SPECS[0].id);
  const [selectedPaint, setSelectedPaint] = useState<PaintOption>(PAINT_OPTIONS[0]);
  const [trafficMode, setTrafficMode] = useState<TrafficMode>('open_world');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('dusk');
  const [weather, setWeather] = useState<WeatherType>('clear');
  const [muted, setMuted] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );
  const [contextLost, setContextLost] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    bestScore: readInitialBestScore(),
  }));
  const [callout, setCallout] = useState<CalloutEvent | null>(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
    document.body.dataset.state = phase === 'menu' ? 'title' : phase;
  }, [phase]);

  useEffect(() => {
    const syncFullscreen = () => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
      window.dispatchEvent(new Event('resize'));
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const audio = new RacingAudio();
    audioRef.current = audio;

    const engine = new RacingEngine(container, audio, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onCallout: (event) => {
        setCallout(event);
        if (calloutTimerRef.current) {
          window.clearTimeout(calloutTimerRef.current);
        }
        calloutTimerRef.current = window.setTimeout(() => {
          setCallout(null);
        }, 1450);
      },
      onGameOver: (runSummary) => {
        setSummary(runSummary);
        setPhase('gameover');
      },
      onContextLost: (lost) => {
        setContextLost(lost);
      },
    });

    engineRef.current = engine;

    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        setSummary(null);
        setCallout(null);
        setPhase('playing');
        engine.startGame();
      }
    } catch {
      // ignore invalid URL search
    }

    return () => {
      if (calloutTimerRef.current) {
        window.clearTimeout(calloutTimerRef.current);
      }
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, []);

  const handleChangeMenuScreen = useCallback((screen: MenuScreen) => {
    setMenuScreen(screen);
    engineRef.current?.setMenuScreen(screen);
  }, []);

  const handleSelectCar = useCallback(
    (id: CarModelId) => {
      setSelectedCarId(id);
      const spec = CAR_SPECS.find((c) => c.id === id);
      const matchingPaint =
        PAINT_OPTIONS.find((p) => p.hex === spec?.defaultColor) ?? selectedPaint;
      setSelectedPaint(matchingPaint);
      engineRef.current?.rebuildPlayerCar(
        id,
        matchingPaint.hex,
        matchingPaint.accentHex,
      );
    },
    [selectedPaint],
  );

  const handleSelectPaint = useCallback(
    (paint: PaintOption) => {
      setSelectedPaint(paint);
      engineRef.current?.rebuildPlayerCar(
        selectedCarId,
        paint.hex,
        paint.accentHex,
      );
    },
    [selectedCarId],
  );

  const handleSelectTrafficMode = useCallback((mode: TrafficMode) => {
    setTrafficMode(mode);
    engineRef.current?.setTrafficMode(mode);
  }, []);

  const handleSelectTimeOfDay = useCallback((tod: TimeOfDay) => {
    setTimeOfDay(tod);
    engineRef.current?.applyTimeOfDay(tod);
  }, []);

  const handleSelectWeather = useCallback((w: WeatherType) => {
    setWeather(w);
    engineRef.current?.setWeather(w);
  }, []);

  const enterFullscreenIfNeeded = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (doc.fullscreenElement || doc.webkitFullscreenElement) return;
    if (root.requestFullscreen) {
      void root.requestFullscreen().catch(() => {});
    } else if (root.webkitRequestFullscreen) {
      try {
        root.webkitRequestFullscreen();
      } catch {
        // ignore
      }
    }
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const active = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
    if (!active) {
      enterFullscreenIfNeeded();
    } else if (doc.exitFullscreen) {
      void doc.exitFullscreen().catch(() => {});
    } else if (doc.webkitExitFullscreen) {
      try {
        doc.webkitExitFullscreen();
      } catch {
        // ignore
      }
    }
  }, [enterFullscreenIfNeeded]);

  const handleStartRace = useCallback(() => {
    enterFullscreenIfNeeded();
    setSummary(null);
    setCallout(null);
    setPhase('playing');
    engineRef.current?.startGame();
  }, [enterFullscreenIfNeeded]);

  const handlePause = useCallback(() => {
    if (phaseRef.current === 'playing') {
      setPhase('paused');
      engineRef.current?.setPhase('paused');
    } else if (phaseRef.current === 'paused') {
      setPhase('playing');
      engineRef.current?.setPhase('playing');
    }
  }, []);

  const handleReturnToMenu = useCallback(() => {
    setSummary(null);
    setCallout(null);
    setMenuScreen('main');
    setPhase('menu');
    engineRef.current?.setMenuScreen('main');
    engineRef.current?.setPhase('menu');
  }, []);

  const handleToggleMute = useCallback(() => {
    audioRef.current?.unlock();
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCameraMode();
  }, []);

  const handleCycleWeather = useCallback(() => {
    const next = engineRef.current?.cycleWeather();
    if (next) setWeather(next);
  }, []);

  const handleToggleVehicle = useCallback(() => {
    audioRef.current?.unlock();
    engineRef.current?.toggleEnterExitVehicle();
  }, []);

  const handleNudgeCameraYaw = useCallback((deltaRad: number) => {
    engineRef.current?.nudgeMenuYaw(deltaRad);
  }, []);

  const handleControlChange = useCallback((partial: Partial<ControlInputState>) => {
    audioRef.current?.unlock();
    engineRef.current?.setControlInput(partial);
  }, []);

  const handleToggleAutoGas = useCallback(() => {
    audioRef.current?.unlock();
    engineRef.current?.toggleAutoGas();
  }, []);

  useEffect(() => {
    const keyMap: Record<string, keyof ControlInputState> = {
      ArrowUp: 'accelerate',
      KeyW: 'accelerate',
      ArrowDown: 'brake',
      KeyS: 'brake',
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      Space: 'nitro',
      ShiftLeft: 'nitro',
      ShiftRight: 'nitro',
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const mapped = keyMap[e.code];
      if (mapped && (e.code !== 'Space' || phaseRef.current === 'playing')) {
        if (phaseRef.current === 'playing') {
          e.preventDefault();
        }
        audioRef.current?.unlock();
        engineRef.current?.setControlInput({ [mapped]: true });
        return;
      }

      if (e.repeat) return;

      if (e.code === 'KeyC' && phaseRef.current === 'playing') {
        engineRef.current?.cycleCameraMode();
      } else if (e.code === 'KeyE' && phaseRef.current === 'playing') {
        handleToggleVehicle();
      } else if (e.code === 'KeyG' && phaseRef.current === 'playing') {
        handleToggleAutoGas();
      } else if (e.code === 'KeyV') {
        handleCycleWeather();
      } else if (e.code === 'KeyM') {
        handleToggleMute();
      } else if (e.code === 'KeyF') {
        handleToggleFullscreen();
      } else if (
        (e.code === 'Escape' || e.code === 'KeyP') &&
        (phaseRef.current === 'playing' || phaseRef.current === 'paused')
      ) {
        handlePause();
      } else if (
        e.code === 'Enter' ||
        (e.code === 'Space' && (phaseRef.current === 'menu' || phaseRef.current === 'gameover'))
      ) {
        if (phaseRef.current === 'menu' || phaseRef.current === 'gameover') {
          e.preventDefault();
          handleStartRace();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = keyMap[e.code];
      if (mapped) {
        engineRef.current?.setControlInput({ [mapped]: false });
      }
    };

    const onBlur = () => {
      engineRef.current?.setControlInput({
        accelerate: false,
        brake: false,
        left: false,
        right: false,
        nitro: false,
        steerAxis: 0,
        moveAxis: 0,
      });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    handleCycleWeather,
    handlePause,
    handleStartRace,
    handleToggleAutoGas,
    handleToggleFullscreen,
    handleToggleMute,
    handleToggleVehicle,
  ]);

  return (
    <div className="fixed inset-0 h-dvh w-screen overflow-hidden bg-zinc-950">
      <div
        ref={canvasMountRef}
        onPointerDown={(e) => {
          if (phase !== 'playing') return;
          viewportDragRef.current = {
            pointerId: e.pointerId,
            lastX: e.clientX,
            lastY: e.clientY,
            moved: 0,
          };
          engineRef.current?.setViewportDragging(true);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerMove={(e) => {
          const drag = viewportDragRef.current;
          if (!drag || drag.pointerId !== e.pointerId || phase !== 'playing') return;
          const dx = e.clientX - drag.lastX;
          const dy = e.clientY - drag.lastY;
          drag.lastX = e.clientX;
          drag.lastY = e.clientY;
          drag.moved += Math.hypot(dx, dy);
          engineRef.current?.orbitViewportCamera(-dx * 0.0068, dy * 0.0045);
        }}
        onPointerUp={(e) => {
          const drag = viewportDragRef.current;
          if (!drag || drag.pointerId !== e.pointerId) return;
          viewportDragRef.current = null;
          engineRef.current?.setViewportDragging(false);
          if (drag.moved <= 10 && phase === 'playing') {
            engineRef.current?.faceTowardScreenPoint(e.clientX, e.clientY);
          }
        }}
        onPointerCancel={() => {
          viewportDragRef.current = null;
          engineRef.current?.setViewportDragging(false);
        }}
        className="fixed inset-0 z-0 h-full w-full touch-none"
        aria-label="3D City Racing Viewport"
      />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/95 p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-white/10 bg-zinc-900 p-6">
            <h2 className="font-display text-xl font-bold text-white">
              Graphics Context Paused
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Your browser temporarily paused WebGL rendering. Reload the page if
              the 3D road does not resume automatically.
            </p>
          </div>
        </div>
      )}

      {phase === 'menu' && (
        <PlayMenuOverlay
          menuScreen={menuScreen}
          selectedCarId={selectedCarId}
          selectedPaint={selectedPaint}
          trafficMode={trafficMode}
          timeOfDay={timeOfDay}
          weather={weather}
          bestScore={hud.bestScore}
          muted={muted}
          isFullscreen={isFullscreen}
          onChangeScreen={handleChangeMenuScreen}
          onSelectCar={handleSelectCar}
          onSelectPaint={handleSelectPaint}
          onSelectTrafficMode={handleSelectTrafficMode}
          onSelectTimeOfDay={handleSelectTimeOfDay}
          onSelectWeather={handleSelectWeather}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onNudgeCameraYaw={handleNudgeCameraYaw}
          onStartRace={handleStartRace}
        />
      )}

      {(phase === 'playing' || phase === 'paused') && (
        <>
          <RacingHud
            hud={hud}
            callout={callout}
            muted={muted}
            isFullscreen={isFullscreen}
            showTouchControls={showTouchControls}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleToggleFullscreen}
            onCycleCamera={handleCycleCamera}
            onCycleWeather={handleCycleWeather}
            onToggleVehicle={handleToggleVehicle}
            onPause={handlePause}
            onToggleTouchControls={() => setShowTouchControls((v) => !v)}
          />
          {showTouchControls && phase === 'playing' && (
            <TouchControls
              onControlChange={handleControlChange}
              nitroPct={hud.nitro}
              playerMode={hud.playerMode}
              isOpenWorld={hud.isOpenWorld}
              nearVehicleName={hud.nearVehicleName}
              autoGas={hud.autoGas}
              onToggleVehicle={handleToggleVehicle}
              onToggleAutoGas={handleToggleAutoGas}
            />
          )}
        </>
      )}

      {phase === 'paused' && (
        <PauseModal
          onResume={handlePause}
          onRestart={handleStartRace}
          onReturnToGarage={handleReturnToMenu}
        />
      )}

      {phase === 'gameover' && summary && (
        <GameOverModal
          summary={summary}
          onPlayAgain={handleStartRace}
          onReturnToGarage={handleReturnToMenu}
        />
      )}
    </div>
  );
}
