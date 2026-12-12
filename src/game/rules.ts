import { OPEN_AVENUE_XS, OPEN_HALF_ROAD, OPEN_STREET_ZS } from './openWorldConstants';
import { TrafficMode } from './types';

export interface RampGeometryDef {
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  dirX: number;
  dirZ: number;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function computeSpeedKmh(playerSpeedUnits: number): number {
  return Math.abs(playerSpeedUnits) * 4.25;
}

export function computeGearAndRpm(speedKmh: number): {
  gear: number;
  rpmRatio: number;
} {
  const thresholds = [0, 48, 92, 138, 188, 240, 340];
  let gear = 1;
  for (let g = 1; g <= 6; g++) {
    if (speedKmh >= thresholds[g - 1]) gear = g;
  }
  const low = thresholds[gear - 1];
  const high = thresholds[gear];
  const rpmRatio = clamp(
    0.24 + ((speedKmh - low) / Math.max(1, high - low)) * 0.72,
    0.18,
    0.98,
  );
  return { gear, rpmRatio };
}

export function getTrafficModeMultiplier(mode: TrafficMode): number {
  if (mode === 'rush') return 1.35;
  if (mode === 'open_world') return 1.2;
  if (mode === 'one_way') return 1.15;
  return 1.0;
}

export function computeNearMissReward(
  currentCombo: number,
  mode: TrafficMode,
): { nextCombo: number; bonus: number } {
  const nextCombo = Math.min(6, currentCombo + 1);
  const bonus = Math.round(250 * nextCombo * getTrafficModeMultiplier(mode));
  return { nextCombo, bonus };
}

export function computeStuntJumpBonus(airTimeSec: number, combo: number): number {
  return Math.round((250 + airTimeSec * 420) * Math.max(1, combo));
}

export function getLosSantosDistrictInfo(
  x: number,
  z: number,
): { neighborhood: string; street: string; combined: string } {
  if (x < -200 && Math.abs(z) < 18) {
    return {
      neighborhood: 'Del Perro Pier',
      street: 'Pacific Boardwalk',
      combined: 'Del Perro Pier · Pacific Boardwalk',
    };
  }
  if (x < -196) {
    return {
      neighborhood: 'Vespucci Beach',
      street: 'Ocean Front Walk',
      combined: 'Vespucci Beach · Ocean Front Walk',
    };
  }
  if (Math.abs(x) < 34 && z > 8 && z < 152) {
    return {
      neighborhood: 'West Vinewood',
      street: 'Gentry Lane',
      combined: 'West Vinewood · Gentry Lane',
    };
  }
  if (z < -150) {
    return {
      neighborhood: 'Vinewood Hills',
      street: 'Vinewood Blvd',
      combined: 'Vinewood Hills · Vinewood Blvd',
    };
  }
  if (x > 105 && z > 80) {
    return {
      neighborhood: 'La Mesa',
      street: 'Stunt Yard Rd',
      combined: 'La Mesa · Stunt Yard Rd',
    };
  }
  if (x > 105) {
    return {
      neighborhood: 'La Mesa',
      street: 'Popular St',
      combined: 'La Mesa · Popular St',
    };
  }
  if (Math.abs(x) < 96 && Math.abs(z) < 96) {
    return {
      neighborhood: 'Downtown Los Santos',
      street: 'Alta Street',
      combined: 'Downtown Los Santos · Alta Street',
    };
  }
  if (x <= -88) {
    return {
      neighborhood: 'Del Perro',
      street: 'Red Desert Ave',
      combined: 'Del Perro · Red Desert Ave',
    };
  }
  return {
    neighborhood: 'South Los Santos',
    street: 'Carson Avenue',
    combined: 'South Los Santos · Carson Avenue',
  };
}

export function computeOpenWorldGroundHeight(
  x: number,
  z: number,
  ramps: readonly RampGeometryDef[],
): number {
  let baseH = 0.02;

  // Del Perro Pier & entrance ramp
  if (x <= -199 && x >= -354 && Math.abs(z) <= 7.2) {
    if (x >= -215) {
      const t = (-199 - x) / 16;
      baseH = 0.04 + clamp(t, 0, 1) * 0.92;
    } else {
      baseH = 0.96;
    }
  } else if (x <= -290 && x >= -354 && Math.abs(z) <= 14.5) {
    baseH = 0.96;
  } else if (x < -200) {
    const beachSlope = (-200 - x) * 0.01;
    baseH = Math.max(-0.28, 0.04 - beachSlope);
  } else if (x >= 8.2 && x <= 17.6 && z >= 22 && z <= 84) {
    // West Vinewood sloped Gentry Lane side on-ramp (ascends toward North -Z)
    const t = clamp((84 - z) / 62, 0, 1);
    baseH = 0.02 + t * 4.4;
  } else {
    const onNSRoad = OPEN_AVENUE_XS.some(
      (ax) => Math.abs(x - ax) <= OPEN_HALF_ROAD + 0.5,
    );
    const onEWRoad = OPEN_STREET_ZS.some(
      (sz) => Math.abs(z - sz) <= OPEN_HALF_ROAD + 0.5,
    );
    if (!onNSRoad && !onEWRoad && Math.abs(x) < 192 && Math.abs(z) < 192) {
      baseH = 0.14;
    }
  }

  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    const dx = x - r.x;
    const dz = z - r.z;
    const along = dx * r.dirX + dz * r.dirZ;
    const perp = Math.abs(-dx * r.dirZ + dz * r.dirX);
    if (perp <= r.width * 0.52 && Math.abs(along) <= r.length * 0.5) {
      const t = (along + r.length * 0.5) / r.length;
      const rampBase = r.x < -200 && Math.abs(r.z) < 10 ? 0.96 : 0.04;
      const rampY = rampBase + clamp(t, 0, 1) * r.height;
      if (rampY > baseH) baseH = rampY;
    }
  }

  return baseH;
}
