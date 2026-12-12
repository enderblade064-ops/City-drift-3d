import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Flame,
  Footprints,
  Gauge,
} from 'lucide-react';
import { ControlInputState, PlayerMode } from '../game/types';

interface TouchControlsProps {
  onControlChange: (partial: Partial<ControlInputState>) => void;
  nitroPct: number;
  playerMode: PlayerMode;
  isOpenWorld: boolean;
  nearVehicleName: string | null;
  autoGas: boolean;
  onToggleVehicle: () => void;
  onToggleAutoGas: () => void;
}

interface HoldButtonProps {
  label: string;
  onPressChange: (pressed: boolean) => void;
  className?: string;
  activeClassName?: string;
  children: React.ReactNode;
}

function HoldPad({
  label,
  onPressChange,
  className = '',
  activeClassName = 'bg-amber-500/35 border-amber-400 text-white scale-95',
  children,
}: HoldButtonProps) {
  const [pressed, setPressed] = useState(false);

  const handleDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if synthetic
    }
    setPressed(true);
    onPressChange(true);
  };

  const handleUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setPressed(false);
    onPressChange(false);
  };

  return (
    <button
      type="button"
      aria-label={label}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
      className={`touch-none select-none flex flex-col items-center justify-center rounded-lg border transition-transform duration-75 cursor-pointer ${
        pressed
          ? activeClassName
          : 'bg-zinc-950/80 border-white/15 text-zinc-100 hover:border-white/30'
      } ${className}`}
    >
      {children}
    </button>
  );
}

interface AnalogJoystickProps {
  isOnFoot: boolean;
  onAxisChange: (steerAxis: number, moveAxis: number) => void;
}

function AnalogJoystick({ isOnFoot, onAxisChange }: AnalogJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const maxRadius = 42;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      const scale = maxRadius / dist;
      dx *= scale;
      dy *= scale;
    }
    setKnob({ x: dx, y: dy, active: true });
    onAxisChange(
      Math.max(-1, Math.min(1, dx / maxRadius)),
      Math.max(-1, Math.min(1, -dy / maxRadius)),
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    activePointerRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if synthetic
    }
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    activePointerRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onAxisChange(0, 0);
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label={isOnFoot ? 'Movement Joystick' : 'Steering Joystick'}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerRelease}
      onPointerCancel={handlePointerRelease}
      onLostPointerCapture={handlePointerRelease}
      className={`touch-none select-none relative flex h-32 w-32 sm:h-36 sm:w-36 items-center justify-center rounded-full border-2 transition-colors cursor-grab active:cursor-grabbing ${
        knob.active
          ? 'border-amber-400/70 bg-zinc-950/88'
          : 'border-white/18 bg-zinc-950/78'
      }`}
    >
      {/* Inner Guide Ring */}
      <div className="pointer-events-none absolute h-16 w-16 rounded-full border border-white/10" />

      {/* Cardinal Guide Arrows */}
      <ChevronLeft className="pointer-events-none absolute left-2.5 h-4 w-4 text-zinc-500" />
      <ChevronRight className="pointer-events-none absolute right-2.5 h-4 w-4 text-zinc-500" />
      <ArrowUp className="pointer-events-none absolute top-2.5 h-3.5 w-3.5 text-zinc-500" />
      <ArrowDown className="pointer-events-none absolute bottom-2.5 h-3.5 w-3.5 text-zinc-500" />

      {/* Movable Thumb Stick Knob */}
      <div
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
        className={`pointer-events-none flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-full border-2 transition-colors duration-75 ${
          knob.active
            ? 'border-white bg-amber-400 text-zinc-950'
            : 'border-white/35 bg-zinc-800/95 text-zinc-100'
        }`}
      >
        <div className="h-3 w-3 rounded-full bg-current opacity-80" />
      </div>
    </div>
  );
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onControlChange,
  nitroPct,
  playerMode,
  isOpenWorld,
  nearVehicleName,
  autoGas,
  onToggleVehicle,
  onToggleAutoGas,
}) => {
  const [steerLayout, setSteerLayout] = useState<'joystick' | 'buttons'>(
    'joystick',
  );
  const isOnFoot = playerMode === 'on_foot';
  const canToggleVehicle = !isOnFoot || nearVehicleName !== null;

  const handleSetSteerLayout = (next: 'joystick' | 'buttons') => {
    setSteerLayout(next);
    onControlChange({
      left: false,
      right: false,
      steerAxis: 0,
      moveAxis: 0,
    });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4 sm:px-6 sm:pb-6">
      {/* Left Hand: Analog Joystick (default) or Left/Right Steer Buttons */}
      <div className="pointer-events-auto flex flex-col items-start gap-2">
        <div className="flex items-center gap-1 rounded-sm border border-white/12 bg-zinc-950/85 p-0.5">
          <button
            type="button"
            onClick={() => handleSetSteerLayout('joystick')}
            className={`rounded-sm px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              steerLayout === 'joystick'
                ? 'bg-white text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            Joystick
          </button>
          <button
            type="button"
            onClick={() => handleSetSteerLayout('buttons')}
            className={`rounded-sm px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              steerLayout === 'buttons'
                ? 'bg-white text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            Arrows
          </button>
        </div>

        {steerLayout === 'joystick' ? (
          <AnalogJoystick
            isOnFoot={isOnFoot}
            onAxisChange={(steerAxis, moveAxis) =>
              onControlChange({ steerAxis, moveAxis })
            }
          />
        ) : (
          <div className="flex items-center gap-2.5">
            <HoldPad
              label={isOnFoot ? 'Turn Left' : 'Steer Left'}
              onPressChange={(v) => onControlChange({ left: v })}
              className="h-18 w-18 sm:h-20 sm:w-20"
            >
              <ChevronLeft className="h-8 w-8 sm:h-9 sm:w-9" />
              <span className="text-[10px] font-semibold tracking-wider text-zinc-400">
                LEFT
              </span>
            </HoldPad>

            <HoldPad
              label={isOnFoot ? 'Turn Right' : 'Steer Right'}
              onPressChange={(v) => onControlChange({ right: v })}
              className="h-18 w-18 sm:h-20 sm:w-20"
            >
              <ChevronRight className="h-8 w-8 sm:h-9 sm:w-9" />
              <span className="text-[10px] font-semibold tracking-wider text-zinc-400">
                RIGHT
              </span>
            </HoldPad>
          </div>
        )}
      </div>

      {/* Right Hand: Traffic Driving Racer Pedals (Brake, Nitro, Gas) + Auto Gas & Exit/Enter */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          {!isOnFoot && (
            <button
              type="button"
              onClick={onToggleAutoGas}
              aria-label="Toggle Auto Gas"
              className={`touch-none select-none flex h-9 items-center gap-1.5 rounded-sm border px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                autoGas
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                  : 'border-white/12 bg-zinc-950/85 text-zinc-300 hover:border-white/30'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" />
              <span>Auto Gas {autoGas ? 'On' : 'Off'}</span>
            </button>
          )}

          {isOpenWorld && (
            <button
              type="button"
              disabled={!canToggleVehicle}
              onClick={onToggleVehicle}
              aria-label={isOnFoot ? 'Enter Vehicle' : 'Exit Vehicle'}
              className={`touch-none select-none flex h-9 items-center gap-1.5 rounded-sm border px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                canToggleVehicle
                  ? isOnFoot
                    ? 'border-amber-400 bg-amber-500/25 text-amber-200 cursor-pointer'
                    : 'border-white/15 bg-zinc-950/85 text-zinc-100 hover:border-white/30 cursor-pointer'
                  : 'border-white/10 bg-zinc-950/45 text-zinc-600 cursor-not-allowed'
              }`}
            >
              {isOnFoot ? (
                <CarFront className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Footprints className="h-3.5 w-3.5 text-amber-400" />
              )}
              <span>{isOnFoot ? 'Enter' : 'Exit'}</span>
            </button>
          )}
        </div>

        <div className="flex items-end gap-2 sm:gap-2.5">
          {/* Brake / Reverse Pedal */}
          <HoldPad
            label={isOnFoot ? 'Walk Back' : 'Brake'}
            onPressChange={(v) => onControlChange({ brake: v })}
            activeClassName="bg-red-500/45 border-red-400 text-white scale-95"
            className="h-18 w-15 sm:h-20 sm:w-16"
          >
            <ArrowDown className="h-6 w-6 text-red-400" />
            <span className="mt-0.5 text-[10px] font-semibold tracking-wider text-zinc-200">
              {isOnFoot ? 'BACK' : 'BRAKE'}
            </span>
          </HoldPad>

          {/* Nitro / Sprint */}
          <HoldPad
            label={isOnFoot ? 'Sprint' : 'Nitro Boost'}
            onPressChange={(v) => onControlChange({ nitro: v })}
            activeClassName="bg-cyan-500/45 border-cyan-400 text-white scale-95"
            className={`h-18 w-15 sm:h-20 sm:w-16 ${
              !isOnFoot && nitroPct < 5 ? 'opacity-45' : ''
            }`}
          >
            {isOnFoot ? (
              <Footprints className="h-6 w-6 text-cyan-400" />
            ) : (
              <Flame className="h-6 w-6 text-cyan-400" />
            )}
            <span className="mt-0.5 text-[10px] font-semibold tracking-wider text-cyan-300">
              {isOnFoot ? 'RUN' : 'NITRO'}
            </span>
          </HoldPad>

          {/* Tall Traffic-Racer Style Accelerator Pedal */}
          <HoldPad
            label={isOnFoot ? 'Walk Forward' : 'Accelerate'}
            onPressChange={(v) => onControlChange({ accelerate: v })}
            activeClassName="bg-emerald-500/45 border-emerald-400 text-white scale-95"
            className={`h-24 w-16 sm:h-28 sm:w-18 ${
              !isOnFoot && autoGas ? 'border-emerald-400/60 bg-emerald-500/15' : ''
            }`}
          >
            <ArrowUp className="h-7 w-7 text-emerald-400" />
            <span className="mt-1 text-[11px] font-bold tracking-wider text-emerald-300">
              {isOnFoot ? 'WALK' : 'GAS'}
            </span>
          </HoldPad>
        </div>
      </div>
    </div>
  );
};
