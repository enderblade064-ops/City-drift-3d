import React from 'react';
import {
  Camera,
  CarFront,
  CloudFog,
  CloudRain,
  CloudSun,
  Flame,
  Footprints,
  Gamepad2,
  Maximize2,
  Minimize2,
  Pause,
  Shield,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { CalloutEvent, HudSnapshot } from '../game/types';
import { MinimapRadar } from './MinimapRadar';

interface RacingHudProps {
  hud: HudSnapshot;
  callout: CalloutEvent | null;
  muted: boolean;
  isFullscreen: boolean;
  showTouchControls: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onCycleCamera: () => void;
  onCycleWeather: () => void;
  onToggleVehicle: () => void;
  onPause: () => void;
  onToggleTouchControls: () => void;
}

const CALLOUT_TONES: Record<CalloutEvent['tone'], string> = {
  cyan: 'text-cyan-300 border-cyan-400/40 bg-zinc-950/85',
  amber: 'text-amber-300 border-amber-400/40 bg-zinc-950/85',
  emerald: 'text-emerald-300 border-emerald-400/40 bg-zinc-950/85',
  red: 'text-red-300 border-red-400/40 bg-zinc-950/85',
};

export const RacingHud: React.FC<RacingHudProps> = ({
  hud,
  callout,
  muted,
  isFullscreen,
  showTouchControls,
  onToggleMute,
  onToggleFullscreen,
  onCycleCamera,
  onCycleWeather,
  onToggleVehicle,
  onPause,
  onToggleTouchControls,
}) => {
  const cameraLabel =
    hud.cameraMode === 'chase'
      ? 'Chase'
      : hud.cameraMode === 'close'
        ? 'Close'
        : 'Hood';

  const WeatherIcon =
    hud.weather === 'rain'
      ? CloudRain
      : hud.weather === 'fog'
        ? CloudFog
        : CloudSun;
  const weatherLabel =
    hud.weather === 'rain' ? 'Rain' : hud.weather === 'fog' ? 'Fog' : 'Clear';

  const isOnFoot = hud.playerMode === 'on_foot';
  const canToggleVehicle = !isOnFoot || hud.nearVehicleName !== null;

  // SVG tachometer arc geometry
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 0.75; // 270 deg gauge
  const dashLength = circumference * arcFraction;
  const filledDash = dashLength * Math.max(0, Math.min(1, hud.rpmRatio));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top HUD Bar */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-3">
        {/* Left: Score, Combo & Distance */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-4 rounded-xl border border-white/10 bg-zinc-950/80 px-2.5 py-1.5 sm:px-4 sm:py-2.5">
          <div>
            <div className="text-[10px] sm:text-[11px] font-medium text-zinc-400">Score</div>
            <div className="font-mono text-base sm:text-2xl font-bold leading-tight tabular-nums text-white">
              {hud.score.toLocaleString()}
            </div>
          </div>

          <div className="h-7 sm:h-8 w-px bg-white/10" />

          <div className="max-w-[96px] sm:max-w-none truncate">
            <div className="text-[10px] sm:text-[11px] font-medium text-zinc-400 truncate">
              {hud.isOpenWorld ? hud.districtName : 'Distance'}
            </div>
            <div className="font-mono text-xs sm:text-base font-semibold tabular-nums text-zinc-100">
              {hud.distanceKm.toFixed(2)} km
            </div>
          </div>

          {hud.combo > 1 && (
            <>
              <div className="h-7 sm:h-8 w-px bg-white/10" />
              <div className="min-w-[44px] sm:min-w-[54px]">
                <div className="font-display text-xs sm:text-base font-bold leading-tight text-amber-400">
                  {hud.combo}x Combo
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-amber-400 transition-transform duration-75 origin-left"
                    style={{ transform: `scaleX(${hud.comboTimerRatio})` }}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Center: Integrity Shield + Status Tags */}
        <div className="hidden sm:flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-950/80 px-3.5 py-2">
            <Shield className="h-4 w-4 text-zinc-300" />
            <div className="flex items-center gap-1.5">
              {Array.from({ length: hud.maxIntegrity }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-2.5 w-6 rounded-sm transition-colors ${
                    idx < hud.integrity ? 'bg-amber-400' : 'bg-zinc-800'
                  }`}
                />
              ))}
            </div>
          </div>
          {hud.isOncoming && (
            <div className="font-display text-xs font-bold tracking-wider text-amber-400">
              Oncoming Lane · Risk Bonus
            </div>
          )}
          {hud.isSlipstreaming && (
            <div className="flex items-center gap-1 font-display text-xs font-bold tracking-wider text-cyan-300">
              <Wind className="h-3.5 w-3.5" />
              <span>Slipstream Active</span>
            </div>
          )}
        </div>

        {/* Right: Utility Action Controls */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 shrink-0">
          {hud.isOpenWorld && (
            <button
              type="button"
              disabled={!canToggleVehicle}
              onClick={onToggleVehicle}
              title={
                isOnFoot
                  ? hud.nearVehicleName
                    ? `Enter ${hud.nearVehicleName} (E)`
                    : 'Walk near a vehicle to enter (E)'
                  : 'Exit Vehicle (E)'
              }
              aria-label={isOnFoot ? 'Enter Vehicle' : 'Exit Vehicle'}
              className={`flex h-8 w-8 sm:h-10 sm:w-auto items-center justify-center gap-1.5 rounded-xl border sm:px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                canToggleVehicle
                  ? isOnFoot
                    ? 'border-amber-400/75 bg-zinc-950/92 text-amber-300 hover:bg-zinc-900 cursor-pointer'
                    : 'border-white/15 bg-zinc-950/88 text-zinc-200 hover:border-white/30 hover:text-white cursor-pointer'
                  : 'border-white/10 bg-zinc-950/75 text-zinc-500 cursor-not-allowed'
              }`}
            >
              {isOnFoot ? (
                <CarFront className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-400" />
              ) : (
                <Footprints className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-400" />
              )}
              <span className="hidden sm:inline">
                {isOnFoot ? 'Enter' : 'Exit'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onCycleWeather}
            title={`Weather: ${weatherLabel} (V)`}
            aria-label={`Cycle Weather (${weatherLabel})`}
            className="flex h-8 w-8 sm:h-10 sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-zinc-950/80 sm:px-3 text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0 hover:border-white/25 hover:text-white transition-colors cursor-pointer"
          >
            <WeatherIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-sky-300" />
            <span className="hidden md:inline">{weatherLabel}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTouchControls}
            title="Toggle On-Screen Joystick & Pedals"
            aria-label="Toggle On-Screen Joystick and Pedals"
            className={`flex h-8 w-8 sm:h-10 sm:w-auto items-center justify-center gap-1.5 rounded-xl border sm:px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              showTouchControls
                ? 'border-amber-400/75 bg-zinc-950/92 text-amber-300 hover:bg-zinc-900'
                : 'border-white/15 bg-zinc-950/88 text-zinc-300 hover:border-white/30 hover:text-white'
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden lg:inline">Joystick</span>
          </button>

          {!isOnFoot && (
            <button
              type="button"
              onClick={onCycleCamera}
              title="Switch Camera (C)"
              aria-label="Switch Camera"
              className="flex h-8 w-8 sm:h-10 sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-zinc-950/80 sm:px-3 text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0 hover:border-white/25 hover:text-white transition-colors cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">{cameraLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/10 bg-zinc-950/80 text-zinc-200 hover:border-white/25 hover:text-white transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-zinc-950/80 text-zinc-200 hover:border-white/25 hover:text-white transition-colors cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onPause}
            title="Pause Game (Esc)"
            aria-label="Pause Game"
            className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/10 bg-zinc-950/80 text-zinc-200 hover:border-white/25 hover:text-white transition-colors cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      {/* Mobile Shield + Compact Telemetry bar row (clears touch controls cleanly) */}
      <div className="flex sm:hidden items-center justify-between gap-2 mt-1.5">
        <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-950/80 px-2.5 py-1">
          <Shield className="h-3.5 w-3.5 text-zinc-300" />
          <div className="flex items-center gap-1">
            {Array.from({ length: hud.maxIntegrity }).map((_, idx) => (
              <span
                key={idx}
                className={`h-2 w-4 rounded-sm ${
                  idx < hud.integrity ? 'bg-amber-400' : 'bg-zinc-800'
                }`}
              />
            ))}
          </div>
          {hud.isOncoming && (
            <span className="ml-1 font-display text-[10px] font-bold text-amber-400">
              Oncoming
            </span>
          )}
          {hud.isSlipstreaming && (
            <span className="ml-1 font-display text-[10px] font-bold text-cyan-300">
              Draft
            </span>
          )}
        </div>

        {showTouchControls && (
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-950/85 px-2.5 py-1 text-xs">
            <span className="font-mono font-bold tabular-nums text-white">
              {hud.speedKmh} <span className="text-[10px] font-normal text-zinc-400">km/h</span>
            </span>
            {!isOnFoot && (
              <>
                <span className="text-zinc-600">·</span>
                <span className="font-display font-bold text-amber-400">G{hud.gear}</span>
                <span className="text-zinc-600">·</span>
                <span className="font-mono text-[11px] font-semibold text-cyan-300">
                  {hud.nitro}%
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Floating Touch-Mode Compact Minimap (top-left under score so it clears touch steering pads) */}
      {hud.isOpenWorld && showTouchControls && (
        <div className="mt-2 self-start">
          <MinimapRadar
            playerX={hud.playerX}
            playerZ={hud.playerZ}
            playerHeading={hud.playerHeading}
            districtName={hud.districtName}
            blips={hud.minimapBlips}
            integrity={hud.integrity}
            maxIntegrity={hud.maxIntegrity}
            nitro={hud.nitro}
            compact
          />
        </div>
      )}

      {/* Center-Top Floating Callouts + Near-Vehicle Interaction Prompt */}
      <div className="flex flex-1 flex-col items-center justify-between py-4">
        <div className="pt-2">
          {callout && (
            <div
              key={callout.id}
              className={`animate-callout flex items-center gap-2.5 rounded-xl border px-4 py-2 ${CALLOUT_TONES[callout.tone]}`}
            >
              <span className="font-display text-sm font-bold tracking-wide sm:text-base">
                {callout.label}
              </span>
              {callout.pointsText && (
                <span className="font-mono text-sm font-bold tabular-nums">
                  {callout.pointsText}
                </span>
              )}
            </div>
          )}
        </div>

        {hud.isOpenWorld && isOnFoot && hud.nearVehicleName && (
          <button
            type="button"
            onClick={onToggleVehicle}
            className="pointer-events-auto flex items-center gap-2 rounded-xl border border-amber-400/60 bg-zinc-950/90 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-zinc-900 transition-colors cursor-pointer"
          >
            <CarFront className="h-4 w-4 text-amber-400" />
            <span>Press E · Enter {hud.nearVehicleName}</span>
          </button>
        )}
      </div>

      {/* Bottom Radar Minimap + Speedometer + Controls Hint */}
      <div
        className={`items-end gap-4 ${
          showTouchControls
            ? 'hidden sm:flex justify-center pb-4'
            : 'flex justify-between'
        }`}
      >
        {!showTouchControls && (
          <div className="flex items-end gap-3">
            {hud.isOpenWorld && (
              <MinimapRadar
                playerX={hud.playerX}
                playerZ={hud.playerZ}
                playerHeading={hud.playerHeading}
                districtName={hud.districtName}
                blips={hud.minimapBlips}
                integrity={hud.integrity}
                maxIntegrity={hud.maxIntegrity}
                nitro={hud.nitro}
              />
            )}

            <div className="hidden lg:flex items-center gap-2.5 rounded-xl border border-white/10 bg-zinc-950/75 px-3.5 py-2 text-xs text-zinc-300">
              <span>
                {isOnFoot ? 'WASD · Walk · Shift Sprint' : 'WASD · Drive · Space Nitro'}
              </span>
              {!isOnFoot && (
                <>
                  <span aria-hidden="true" className="text-zinc-600">
                    ·
                  </span>
                  <span>G · Auto Gas</span>
                </>
              )}
              {hud.isOpenWorld && (
                <>
                  <span aria-hidden="true" className="text-zinc-600">
                    ·
                  </span>
                  <span>{isOnFoot ? 'E · Enter Car' : 'E · Exit Car'}</span>
                </>
              )}
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span>V · Weather</span>
              {!isOnFoot && (
                <>
                  <span aria-hidden="true" className="text-zinc-600">
                    ·
                  </span>
                  <span>C · Camera</span>
                </>
              )}
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span>F · Fullscreen</span>
            </div>
          </div>
        )}

        {/* Right Bottom: District Location Caption + Speedometer / On-Foot Cluster */}
        <div className="flex flex-col items-end gap-1.5">
          {hud.isOpenWorld && (
            <div className="px-1 text-right font-display text-xs font-semibold italic tracking-wide text-zinc-100 drop-shadow">
              {hud.districtName}
            </div>
          )}

          {isOnFoot ? (
            <div className="flex items-center gap-3.5 rounded-xl border border-white/10 bg-zinc-950/85 px-4 py-2.5 sm:px-5 sm:py-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300 shrink-0">
                <Footprints className="h-5 w-5" />
              </div>

              <div className="h-9 w-px bg-white/10" />

              <div className="min-w-[88px] sm:min-w-[104px]">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-bold leading-none tabular-nums text-white sm:text-4xl">
                    {hud.speedKmh}
                  </span>
                  <span className="text-xs font-medium text-zinc-400">km/h</span>
                </div>
                <div className="mt-1 text-[10px] font-medium text-amber-300">
                  {hud.isSprinting ? 'Sprinting (Shift)' : 'On Foot · Hold Shift to Run'}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3.5 rounded-xl border border-white/10 bg-zinc-950/85 px-4 py-2.5 sm:px-5 sm:py-3">
              {/* Circular Tachometer Arc + Gear */}
              <div className="relative flex h-12 w-12 items-center justify-center shrink-0">
                <svg className="h-12 w-12 rotate-[135deg]" viewBox="0 0 48 48">
                  <circle
                    cx="24"
                    cy="24"
                    r={radius}
                    fill="none"
                    stroke="#27272a"
                    strokeWidth="4"
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeLinecap="round"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r={radius}
                    fill="none"
                    stroke={hud.rpmRatio > 0.85 ? '#ef4444' : '#f59e0b'}
                    strokeWidth="4"
                    strokeDasharray={`${filledDash} ${circumference}`}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute font-display text-lg font-bold text-white">
                  {hud.gear}
                </span>
              </div>

              <div className="h-9 w-px bg-white/10" />

              {/* Digital Speed */}
              <div className="min-w-[88px] sm:min-w-[104px]">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-bold leading-none tabular-nums text-white sm:text-4xl">
                    {hud.speedKmh}
                  </span>
                  <span className="text-xs font-medium text-zinc-400">km/h</span>
                </div>
                <div className="mt-1 text-[10px] font-medium text-zinc-400">
                  {hud.isSlipstreaming ? 'Slipstream +12%' : `Top ${hud.topSpeedReachedKmh} km/h`}
                </div>
              </div>

              <div className="h-9 w-px bg-white/10" />

              {/* Nitro Gauge */}
              <div className="min-w-[68px]">
                <div className="flex items-center justify-between text-[11px] font-medium">
                  <span className="flex items-center gap-1 text-cyan-300">
                    <Flame className="h-3.5 w-3.5" />
                    Nitro
                  </span>
                  <span className="font-mono tabular-nums text-zinc-200">
                    {hud.nitro}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full transition-transform duration-75 origin-left ${
                      hud.isBoosting ? 'bg-white' : 'bg-cyan-400'
                    }`}
                    style={{ transform: `scaleX(${hud.nitro / 100})` }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
