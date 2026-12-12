import React from 'react';
import { CarFront, Play, RotateCcw, Trophy } from 'lucide-react';
import { RunSummary } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onReturnToGarage: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onReturnToGarage,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-sm border border-white/12 border-t-[3px] border-t-amber-400 bg-zinc-950/95 p-6">
        <h2 className="font-display text-2xl font-bold text-white">Paused</h2>
        <p className="mt-1 text-xs text-zinc-400">
          Press Escape or Resume to return to Los Santos.
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="flex h-11 items-center justify-center gap-2 rounded-sm bg-white px-4 font-display text-sm font-bold text-zinc-950 hover:bg-amber-400 transition-colors cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Resume Game</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex h-11 items-center justify-center gap-2 rounded-sm border border-white/12 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Restart Session</span>
          </button>

          <button
            type="button"
            onClick={onReturnToGarage}
            className="flex h-11 items-center justify-center gap-2 rounded-sm border border-white/10 bg-transparent px-4 text-sm font-medium text-zinc-300 hover:bg-zinc-900 hover:text-white transition-colors cursor-pointer"
          >
            <CarFront className="h-4 w-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  summary: RunSummary;
  onPlayAgain: () => void;
  onReturnToGarage: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  onPlayAgain,
  onReturnToGarage,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-sm border border-white/12 border-t-[3px] border-t-amber-400 bg-zinc-950/95 p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              Wasted · Run Complete
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              {summary.carName} ·{' '}
              {summary.trafficMode === 'open_world'
                ? 'Los Santos Open World'
                : summary.trafficMode === 'one_way'
                  ? 'One-Way Highway'
                  : summary.trafficMode === 'rush'
                    ? 'Metro Rush Hour'
                    : 'Two-Way Express'}
            </p>
          </div>
          {summary.isNewBest && (
            <div className="flex items-center gap-1.5 font-display text-xs font-bold text-amber-400">
              <Trophy className="h-4 w-4" />
              <span>New Record</span>
            </div>
          )}
        </div>

        <div className="mt-5 rounded-sm border border-white/10 bg-zinc-900/75 p-4">
          <div className="text-xs font-medium text-zinc-400">Final Score</div>
          <div className="mt-0.5 font-mono text-4xl font-bold tabular-nums text-white">
            {summary.score.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-zinc-400">
            Best Score:{' '}
            <span className="font-mono tabular-nums text-amber-400">
              {summary.bestScore.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-sm border border-white/10 bg-zinc-900/55 p-3">
            <div className="text-[11px] text-zinc-400">Distance</div>
            <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-zinc-100">
              {summary.distanceKm.toFixed(2)} km
            </div>
          </div>

          <div className="rounded-sm border border-white/10 bg-zinc-900/55 p-3">
            <div className="text-[11px] text-zinc-400">Top Speed</div>
            <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-zinc-100">
              {summary.topSpeedKmh} km/h
            </div>
          </div>

          <div className="rounded-sm border border-white/10 bg-zinc-900/55 p-3">
            <div className="text-[11px] text-zinc-400">Near Misses</div>
            <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-cyan-300">
              {summary.nearMissCount}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-sm bg-white px-4 font-display text-sm font-bold text-zinc-950 hover:bg-amber-400 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>

          <button
            type="button"
            onClick={onReturnToGarage}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-sm border border-white/12 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <CarFront className="h-4 w-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
