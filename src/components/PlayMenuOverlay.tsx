import React, { useRef } from 'react';
import {
  CarFront,
  Clock,
  CloudFog,
  CloudRain,
  CloudSun,
  Maximize2,
  Minimize2,
  Moon,
  Play,
  Sun,
  Sunset,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CAR_SPECS,
  CarModelId,
  MenuScreen,
  PAINT_OPTIONS,
  PaintOption,
  TimeOfDay,
  TRAFFIC_MODE_OPTIONS,
  TrafficMode,
  WeatherType,
} from '../game/types';

interface PlayMenuOverlayProps {
  menuScreen: MenuScreen;
  selectedCarId: CarModelId;
  selectedPaint: PaintOption;
  trafficMode: TrafficMode;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  bestScore: number;
  muted: boolean;
  isFullscreen: boolean;
  onChangeScreen: (screen: MenuScreen) => void;
  onSelectCar: (id: CarModelId) => void;
  onSelectPaint: (paint: PaintOption) => void;
  onSelectTrafficMode: (mode: TrafficMode) => void;
  onSelectTimeOfDay: (tod: TimeOfDay) => void;
  onSelectWeather: (weather: WeatherType) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onNudgeCameraYaw: (deltaRad: number) => void;
  onStartRace: () => void;
}

const MENU_TABS: { id: MenuScreen; label: string }[] = [
  { id: 'main', label: 'Map & Play' },
  { id: 'garage', label: 'Garage' },
  { id: 'atmosphere', label: 'Weather & Time' },
  { id: 'guide', label: 'Brief & Controls' },
];

export const PlayMenuOverlay: React.FC<PlayMenuOverlayProps> = ({
  menuScreen,
  selectedCarId,
  selectedPaint,
  trafficMode,
  timeOfDay,
  weather,
  bestScore,
  muted,
  isFullscreen,
  onChangeScreen,
  onSelectCar,
  onSelectPaint,
  onSelectTrafficMode,
  onSelectTimeOfDay,
  onSelectWeather,
  onToggleMute,
  onToggleFullscreen,
  onNudgeCameraYaw,
  onStartRace,
}) => {
  const activeSpec =
    CAR_SPECS.find((c) => c.id === selectedCarId) ?? CAR_SPECS[0];
  const activeMode =
    TRAFFIC_MODE_OPTIONS.find((m) => m.id === trafficMode) ??
    TRAFFIC_MODE_OPTIONS[0];
  const dragLastXRef = useRef<number | null>(null);

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (menuScreen !== 'garage') return;
    if (e.target !== e.currentTarget) return;
    dragLastXRef.current = e.clientX;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragLastXRef.current === null) return;
    const dx = e.clientX - dragLastXRef.current;
    dragLastXRef.current = e.clientX;
    onNudgeCameraYaw(-dx * 0.008);
  };

  const handleViewportPointerUp = () => {
    dragLastXRef.current = null;
  };

  const todLabel =
    timeOfDay === 'dusk'
      ? 'Golden Hour'
      : timeOfDay === 'night'
        ? 'Night'
        : timeOfDay === 'cycle'
          ? 'Dynamic Cycle'
          : 'Day';
  const weatherLabel =
    weather === 'rain' ? 'Rain' : weather === 'fog' ? 'Fog' : 'Clear';

  return (
    <div
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handleViewportPointerMove}
      onPointerUp={handleViewportPointerUp}
      onPointerCancel={handleViewportPointerUp}
      className={`fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 ${
        menuScreen === 'garage'
          ? 'cursor-grab active:cursor-grabbing'
          : 'pointer-events-none'
      }`}
    >
      {/* === TOP GTA V HEADER & TAB STRIP === */}
      <div className="pointer-events-none mx-auto flex w-full max-w-[1160px] flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <div className="pointer-events-auto min-w-0 rounded-sm border border-white/12 bg-zinc-950/88 px-3.5 py-2">
            <h1 className="font-display text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl">
              Apex Metro
            </h1>
            <p className="mt-0.5 text-xs text-zinc-300">
              San Andreas · LAIS, Salton Sea & Mt. San Jacinto
            </p>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <div className="flex h-11 items-center gap-2.5 rounded-sm border border-white/12 bg-zinc-950/92 px-3.5">
              <Trophy className="h-4 w-4 text-amber-400" />
              <div className="text-right leading-tight">
                <div className="text-[11px] text-zinc-400">Best Score</div>
                <div className="font-mono text-sm font-bold tabular-nums text-white">
                  {bestScore.toLocaleString()}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/12 bg-zinc-950/92 text-zinc-200 hover:border-white/30 hover:text-white transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/12 bg-zinc-950/92 text-zinc-200 hover:border-white/30 hover:text-white transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* GTA V Horizontal Tab Bar */}
        <nav
          aria-label="Main Menu Tabs"
          className="pointer-events-auto grid grid-cols-2 gap-1.5 sm:grid-cols-4"
        >
          {MENU_TABS.map((tab) => {
            const active = tab.id === menuScreen;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeScreen(tab.id)}
                className={`flex h-11 items-center justify-center rounded-sm border px-3 font-display text-sm font-bold tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'border-white/20 border-t-[3px] border-t-amber-400 bg-zinc-900/95 text-white'
                    : 'border-white/10 bg-zinc-950/88 text-zinc-400 hover:bg-zinc-900/85 hover:text-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {menuScreen === 'garage' && (
          <div className="pointer-events-none flex justify-end">
            <span className="rounded-sm border border-white/10 bg-zinc-950/85 px-3 py-1 text-xs text-zinc-300">
              Drag background to inspect vehicle
            </span>
          </div>
        )}
      </div>

      {/* === TAB 1: GTA V LEFT LIST + LIVE 3D CITY VIEW === */}
      {menuScreen === 'main' && (
        <div className="pointer-events-none mx-auto flex w-full max-w-[1160px] flex-1 items-end justify-between gap-6 pt-4">
          <div className="pointer-events-auto w-full max-w-[360px] rounded-sm border border-white/12 bg-zinc-950/92">
            {/* Primary GTA Highlighted Play Action */}
            <button
              type="button"
              data-start="true"
              onClick={onStartRace}
              className="flex h-13 w-full items-center justify-between border-b border-white/12 bg-white px-4 font-display text-base font-bold text-zinc-950 hover:bg-amber-400 active:scale-[0.99] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Play className="h-4 w-4 fill-current" />
                <span>Play Game</span>
              </span>
              <span className="font-mono text-xs font-semibold text-zinc-700">
                Enter
              </span>
            </button>

            {/* Vertical Mode Selection List */}
            <div className="p-2">
              <div className="px-2 py-1.5 text-xs font-medium text-zinc-400">
                Select Mode
              </div>
              <div className="flex flex-col gap-1">
                {TRAFFIC_MODE_OPTIONS.map((mode) => {
                  const active = mode.id === trafficMode;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onSelectTrafficMode(mode.id)}
                      className={`flex min-h-11 items-center justify-between rounded-sm px-3 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400 text-zinc-950'
                          : 'bg-zinc-900/70 text-zinc-200 hover:bg-zinc-800/90 hover:text-white'
                      }`}
                    >
                      <span className="font-display text-sm font-bold truncate pr-2">
                        {mode.label}
                      </span>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                          active ? 'text-zinc-900' : 'text-amber-400'
                        }`}
                      >
                        {mode.scoreMult}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Mode Description & Quick Links */}
            <div className="border-t border-white/10 px-4 py-3">
              <p className="text-xs leading-relaxed text-zinc-300">
                {activeMode.subtitle}
              </p>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() => onChangeScreen('garage')}
                  className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-sm border border-white/12 bg-zinc-900 px-3 text-xs font-semibold text-zinc-100 hover:border-white/30 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CarFront className="h-3.5 w-3.5 text-amber-400" />
                  <span>Change Car</span>
                </button>

                <button
                  type="button"
                  onClick={() => onChangeScreen('atmosphere')}
                  className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-sm border border-white/12 bg-zinc-900 px-3 text-xs font-semibold text-zinc-100 hover:border-white/30 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CloudSun className="h-3.5 w-3.5 text-sky-300" />
                  <span>
                    {todLabel} · {weatherLabel}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right-Bottom Active Setup Summary (Unobtrusive over 3D Road) */}
          <div className="pointer-events-auto hidden md:flex items-center gap-4 rounded-sm border border-white/12 bg-zinc-950/90 px-4 py-3">
            <span
              className="h-5 w-5 rounded-sm border border-white/25 shrink-0"
              style={{ backgroundColor: selectedPaint.hex }}
            />
            <div>
              <div className="font-display text-sm font-bold text-white">
                {activeSpec.name}
              </div>
              <div className="text-xs text-zinc-400">
                {selectedPaint.name} · {activeSpec.category} ·{' '}
                <span className="font-mono tabular-nums text-amber-400">
                  {activeSpec.topSpeedKmh} km/h
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === TAB 2: GARAGE SHOWROOM === */}
      {menuScreen === 'garage' && (
        <div className="pointer-events-auto mx-auto w-full max-w-[1060px] rounded-sm border border-white/12 bg-zinc-950/92 p-3.5 sm:p-4">
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
            {CAR_SPECS.map((car) => {
              const active = car.id === selectedCarId;
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => onSelectCar(car.id)}
                  className={`rounded-sm border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-white bg-white text-zinc-950'
                      : 'border-white/10 bg-zinc-900/75 text-zinc-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <div className="font-display text-xs sm:text-sm font-bold truncate">
                    {car.name}
                  </div>
                  <div
                    className={`mt-0.5 flex items-center justify-between text-[10px] sm:text-[11px] ${
                      active ? 'text-zinc-700' : 'text-zinc-400'
                    }`}
                  >
                    <span className="truncate">{car.category}</span>
                    <span
                      className={`font-mono font-bold tabular-nums ml-1 shrink-0 ${
                        active ? 'text-zinc-950' : 'text-amber-400'
                      }`}
                    >
                      {car.topSpeedKmh}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid grid-cols-3 gap-3 sm:gap-5 lg:min-w-[340px]">
              <div>
                <div className="flex justify-between text-[11px] text-zinc-400">
                  <span>Top Speed</span>
                  <span className="font-mono tabular-nums text-zinc-200">
                    {activeSpec.topSpeedKmh}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden bg-zinc-800">
                  <div
                    className="h-full bg-amber-400 transition-transform duration-200 origin-left"
                    style={{
                      transform: `scaleX(${activeSpec.topSpeedKmh / 330})`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-400">
                  <span>Acceleration</span>
                  <span className="font-mono tabular-nums text-zinc-200">
                    {activeSpec.accelRating}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden bg-zinc-800">
                  <div
                    className="h-full bg-cyan-400 transition-transform duration-200 origin-left"
                    style={{
                      transform: `scaleX(${activeSpec.accelRating / 100})`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-400">
                  <span>Handling</span>
                  <span className="font-mono tabular-nums text-zinc-200">
                    {activeSpec.handlingRating}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden bg-zinc-800">
                  <div
                    className="h-full bg-emerald-400 transition-transform duration-200 origin-left"
                    style={{
                      transform: `scaleX(${activeSpec.handlingRating / 100})`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-label="Paint Color"
            >
              {PAINT_OPTIONS.map((p) => {
                const isSelected = p.id === selectedPaint.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    title={p.name}
                    aria-label={p.name}
                    onClick={() => onSelectPaint(p)}
                    className={`h-7 w-7 rounded-sm border-2 transition-transform cursor-pointer ${
                      isSelected
                        ? 'scale-110 border-white'
                        : 'border-white/20 hover:scale-105'
                    }`}
                    style={{ backgroundColor: p.hex }}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={onStartRace}
              className="flex h-11 items-center justify-center gap-2 rounded-sm bg-white px-6 font-display text-sm font-bold text-zinc-950 hover:bg-amber-400 active:scale-[0.98] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Drive This Car</span>
            </button>
          </div>
        </div>
      )}

      {/* === TAB 3: WEATHER & TIME (LIVE OVER 3D WORLD) === */}
      {menuScreen === 'atmosphere' && (
        <div className="pointer-events-none mx-auto flex w-full max-w-[1160px] flex-1 items-end">
          <div className="pointer-events-auto w-full max-w-[380px] rounded-sm border border-white/12 bg-zinc-950/92 p-4 sm:p-5">
            <h2 className="font-display text-lg font-bold text-white">
              Time of Day & Weather
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Changes apply live across Los Santos roads, reflections, and sky.
            </p>

            <div className="mt-4">
              <div className="mb-2 text-xs font-medium text-zinc-400">
                Lighting & Day/Night Cycle
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'dusk', label: 'Golden Hour', Icon: Sunset },
                    { id: 'day', label: 'Day', Icon: Sun },
                    { id: 'night', label: 'Night', Icon: Moon },
                    { id: 'cycle', label: 'Dynamic Cycle', Icon: Clock },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = timeOfDay === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectTimeOfDay(id)}
                      className={`flex h-11 items-center justify-center gap-1.5 rounded-sm border px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'border-white bg-white text-zinc-950'
                          : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-2 text-xs font-medium text-zinc-400">
                Weather
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'clear', label: 'Clear', Icon: CloudSun },
                    { id: 'rain', label: 'Rain', Icon: CloudRain },
                    { id: 'fog', label: 'Fog', Icon: CloudFog },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = weather === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectWeather(id)}
                      className={`flex h-11 items-center justify-center gap-1.5 rounded-sm border px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'border-white bg-white text-zinc-950'
                          : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={onStartRace}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-white px-5 font-display text-sm font-bold text-zinc-950 hover:bg-amber-400 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Play Game</span>
            </button>
          </div>
        </div>
      )}

      {/* === TAB 4: BRIEF & CONTROLS === */}
      {menuScreen === 'guide' && (
        <div className="pointer-events-auto mx-auto w-full max-w-[780px] rounded-sm border border-white/12 bg-zinc-950/92 p-5 sm:p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <h2 className="font-display text-base font-bold text-amber-400">
                Driving & Character Controls
              </h2>
              <ul className="mt-3 divide-y divide-white/10 text-xs text-zinc-300">
                <li className="flex justify-between gap-2 py-2">
                  <span className="text-zinc-400">Drive / Walk / Turn</span>
                  <span className="font-mono text-zinc-100">WASD or Arrows</span>
                </li>
                <li className="flex justify-between gap-2 py-2">
                  <span className="text-zinc-400">Nitro Boost / Sprint</span>
                  <span className="font-mono text-zinc-100">Space / Shift</span>
                </li>
                <li className="flex justify-between gap-2 py-2">
                  <span className="text-zinc-400">Exit / Enter Vehicle</span>
                  <span className="font-mono text-zinc-100">E Key</span>
                </li>
                <li className="flex justify-between gap-2 py-2">
                  <span className="text-zinc-400">Camera / Weather / Fullscreen</span>
                  <span className="font-mono text-zinc-100">C / V / F Key</span>
                </li>
                <li className="flex justify-between gap-2 py-2">
                  <span className="text-zinc-400">Auto Gas (Traffic Cruise)</span>
                  <span className="font-mono text-zinc-100">G Key or Pedal</span>
                </li>
                <li className="flex justify-between gap-2 py-2">
                  <span className="text-zinc-400">Touch / Pointer Controls</span>
                  <span className="font-mono text-zinc-100">
                    Analog Joystick + Pedals
                  </span>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="font-display text-base font-bold text-cyan-400">
                San Andreas Open World
              </h2>
              <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-zinc-300">
                <li>
                  <strong className="text-white">Full Island Map:</strong> Drive
                  from LAIS Airport, Terminal Island & Santa Monica Pier north
                  past Griffith Park & Salton Sea to Mount San Jacinto and Fillmore.
                </li>
                <li>
                  <strong className="text-white">Full 9-Car Fleet:</strong> Step
                  out anytime with E as Michael and swap between Civic, Corolla,
                  Prado, Fortuner, Land Cruiser, Hiace, City, Alto & Mehran.
                </li>
                <li>
                  <strong className="text-white">Stunts & LS Customs:</strong>{' '}
                  Launch off runway & causeway stunt ramps or enter emerald
                  repair bays for full repair and Nitro.
                </li>
                <li>
                  <strong className="text-white">Near Miss Combos:</strong> Pass
                  closely by city traffic above 80 km/h to stack up to a 6x
                  multiplier.
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-5 flex justify-end border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onStartRace}
              className="flex h-11 items-center gap-2 rounded-sm bg-white px-6 font-display text-sm font-bold text-zinc-950 hover:bg-amber-400 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Play Game</span>
            </button>
          </div>
        </div>
      )}

      {menuScreen !== 'garage' && <div className="h-1" />}
    </div>
  );
};
