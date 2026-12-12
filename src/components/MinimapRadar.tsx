import React from 'react';
import { OPEN_AVENUE_XS, OPEN_STREET_ZS } from '../game/openWorldBuilder';
import { MinimapBlip } from '../game/types';
import { ISLAND_COAST_POLYGON, SALTON_SEA_POLYGON } from '../game/worldMapMath';

interface MinimapRadarProps {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  districtName: string;
  blips: MinimapBlip[];
  integrity?: number;
  maxIntegrity?: number;
  nitro?: number;
  compact?: boolean;
}

const ISLAND_POINTS_STR = ISLAND_COAST_POLYGON.map(([x, z]) => `${x},${z}`).join(' ');
const SALTON_POINTS_STR = SALTON_SEA_POLYGON.map(([x, z]) => `${x},${z}`).join(' ');

export const MinimapRadar: React.FC<MinimapRadarProps> = ({
  playerX,
  playerZ,
  playerHeading,
  districtName,
  blips,
  integrity = 3,
  maxIntegrity = 3,
  nitro = 100,
  compact = false,
}) => {
  const deg = (playerHeading * 180) / Math.PI;
  const healthRatio = Math.max(0, Math.min(1, integrity / Math.max(1, maxIntegrity)));
  const nitroRatio = Math.max(0, Math.min(1, nitro / 100));

  return (
    <div
      className={`overflow-hidden rounded-sm border-2 border-black/85 bg-zinc-950/92 shadow-lg ${
        compact ? 'w-[148px]' : 'w-[206px]'
      }`}
    >
      <div className="flex items-center justify-between border-b border-white/10 bg-zinc-950/90 px-2 py-0.5">
        <span className="font-display text-[10px] font-bold tracking-wide text-amber-300 truncate">
          {districtName}
        </span>
      </div>

      <div className="relative">
        <svg
          viewBox="-138 -92 276 184"
          className={`block w-full bg-[#124563] ${compact ? 'h-[96px]' : 'h-[126px]'}`}
          aria-label="San Andreas Southern California Radar Minimap"
        >
          <g transform={`rotate(${deg}) translate(${-playerX}, ${-playerZ})`}>
            {/* Pacific Ocean Background */}
            <rect x={-900} y={-900} width={1800} height={1800} fill="#145172" />

            {/* Southern California Island Landmass */}
            <polygon
              points={ISLAND_POINTS_STR}
              fill="#466838"
              stroke="#09090b"
              strokeWidth={4}
              strokeLinejoin="round"
            />

            {/* Mojave / Salton Desert Basin */}
            <polygon
              points="-65,-310 175,-315 215,-225 145,-190 -45,-195"
              fill="#b89962"
              opacity={0.85}
            />

            {/* Salton Sea Inland Lake */}
            <polygon
              points={SALTON_POINTS_STR}
              fill="#19668c"
              stroke="#0f172a"
              strokeWidth={2.5}
            />

            {/* Fillmore North Beach Tip & Malibu / Santa Monica Coast */}
            <polygon points="-98,-522 -62,-558 18,-518 -54,-480" fill="#c7ab76" />
            <rect x={-248} y={-190} width={48} height={375} fill="#c4a672" opacity={0.8} />

            {/* Urban Los Santos Metro Concrete Basin */}
            <rect x={-199} y={-196} width={402} height={412} fill="#2b303a" opacity={0.92} />

            {/* LAIS Airport Peninsula & Runway */}
            <rect x={-224} y={208} width={138} height={92} fill="#363c48" />
            <line x1={-216} y1={272} x2={-96} y2={272} stroke="#cbd5e1" strokeWidth={8} />

            {/* Vandenberg Northern Airbase Runway */}
            <line x1={-222} y1={-318} x2={-112} y2={-344} stroke="#cbd5e1" strokeWidth={7} />

            {/* Terminal Island Docks */}
            <rect x={-55} y={225} width={155} height={66} fill="#383e4a" />

            {/* Santa Monica / Del Perro Pier */}
            <rect x={-354} y={-7} width={156} height={14} fill="#78563a" />
            <rect x={-354} y={-14} width={28} height={28} fill="#78563a" />

            {/* Core 5x5 City Roads */}
            {OPEN_AVENUE_XS.map((ax) => (
              <line
                key={`ax-${ax}`}
                x1={ax}
                y1={-204}
                x2={ax}
                y2={204}
                stroke="#6b7280"
                strokeWidth={13}
              />
            ))}
            {OPEN_STREET_ZS.map((sz) => (
              <line
                key={`sz-${sz}`}
                x1={-204}
                y1={sz}
                x2={204}
                y2={sz}
                stroke="#6b7280"
                strokeWidth={13}
              />
            ))}

            {/* Extended Island Highways (North to Fillmore/Salton/Vandenberg & South to LAIS/Terminal Island) */}
            <line x1={0} y1={-518} x2={0} y2={260} stroke="#818cf8" strokeWidth={11} opacity={0.85} />
            <line x1={-192} y1={-395} x2={-192} y2={268} stroke="#6b7280" strokeWidth={11} />
            <line x1={192} y1={-430} x2={192} y2={256} stroke="#6b7280" strokeWidth={11} />
            <line x1={-202} y1={-265} x2={198} y2={-265} stroke="#6b7280" strokeWidth={11} />
            <line x1={-196} y1={-395} x2={196} y2={-395} stroke="#6b7280" strokeWidth={11} />
            <line x1={-202} y1={252} x2={196} y2={252} stroke="#6b7280" strokeWidth={11} />

            {/* Landmarks: Maze Bank & Griffith Marble Monument */}
            <circle cx={48} cy={-48} r={17} fill="#3f4654" stroke="#ef4444" strokeWidth={2.5} />
            <rect x={28} y={-236} width={28} height={28} fill="#f8fafc" stroke="#1e293b" strokeWidth={2} />

            {/* Dynamic Blips */}
            {blips.map((b, idx) => {
              if (b.kind === 'repair') {
                return (
                  <rect
                    key={`rep-${idx}`}
                    x={b.x - 7}
                    y={b.z - 7}
                    width={14}
                    height={14}
                    rx={2}
                    fill="#10b981"
                    stroke="#022c22"
                    strokeWidth={2}
                  />
                );
              }
              if (b.kind === 'ramp') {
                return (
                  <polygon
                    key={`ramp-${idx}`}
                    points={`${b.x},${b.z - 7} ${b.x + 6},${b.z + 5} ${b.x - 6},${b.z + 5}`}
                    fill="#f59e0b"
                    stroke="#18181b"
                    strokeWidth={1.5}
                  />
                );
              }
              if (b.kind === 'parked_car') {
                return (
                  <rect
                    key={`pk-${idx}`}
                    x={b.x - 4.5}
                    y={b.z - 4.5}
                    width={9}
                    height={9}
                    rx={2}
                    fill="#38bdf8"
                    stroke="#09090b"
                    strokeWidth={1.6}
                  />
                );
              }
              if (b.kind === 'nitro') {
                return (
                  <circle
                    key={`nit-${idx}`}
                    cx={b.x}
                    cy={b.z}
                    r={3.5}
                    fill="#22d3ee"
                  />
                );
              }
              return (
                <circle
                  key={`tr-${idx}`}
                  cx={b.x}
                  cy={b.z}
                  r={2.8}
                  fill="#e4e4e7"
                  opacity={0.78}
                />
              );
            })}
          </g>

          <polygon points="0,0 -24,-46 24,-46" fill="rgba(255,255,255,0.08)" />
          <polygon
            points="0,-9 6.5,7 0,3.5 -6.5,7"
            fill="#f8fafc"
            stroke="#09090b"
            strokeWidth={1.8}
          />
        </svg>

        <span className="pointer-events-none absolute right-1.5 bottom-1 rounded-full bg-black/80 px-1 text-[9px] font-bold leading-tight text-zinc-200">
          N
        </span>
      </div>

      <div className="grid grid-cols-4 gap-0.5 border-t border-black bg-black p-0.5">
        <div className="col-span-2 h-1.5 overflow-hidden bg-emerald-950/90">
          <div
            className="h-full bg-emerald-500 transition-transform duration-150 origin-left"
            style={{ transform: `scaleX(${healthRatio})` }}
          />
        </div>
        <div className="h-1.5 overflow-hidden bg-sky-950/90">
          <div
            className="h-full bg-sky-400 transition-transform duration-150 origin-left"
            style={{ transform: `scaleX(${healthRatio})` }}
          />
        </div>
        <div className="h-1.5 overflow-hidden bg-amber-950/90">
          <div
            className="h-full bg-amber-400 transition-transform duration-100 origin-left"
            style={{ transform: `scaleX(${nitroRatio})` }}
          />
        </div>
      </div>
    </div>
  );
};
