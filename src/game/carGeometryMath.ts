export interface CarHullStation {
  /** Normalized longitudinal position from -1 (front bumper) to +1 (rear bumper) */
  zNorm: number;
  /** Half width at beltline (meters) */
  halfWidth: number;
  /** Bottom rocker/valance height (meters) */
  bottomY: number;
  /** Mid-door character crease height (meters) */
  creaseY: number;
  /** Window beltline / fender top edge height (meters) */
  beltY: number;
  /** Centerline hood / deck height (meters) */
  crownY: number;
  /** Lateral inset at top edge (tumblehome, meters) */
  crownInset: number;
  /** Lateral inset at bottom rocker (tuck-under, meters) */
  bottomInset: number;
}

export interface WheelArchSpec {
  zCenter: number;
  radius: number;
  depth: number;
}

export interface LoftedCarSpec {
  length: number;
  stations: CarHullStation[];
  frontArch: WheelArchSpec;
  rearArch: WheelArchSpec;
  /** Extra outward fender flare around wheel arches (meters) */
  archFlare: number;
}

export interface CabinGreenhouseSpec {
  zStart: number;
  zWindshieldTop: number;
  zRoofRear: number;
  zEnd: number;
  baseHalfWidth: number;
  roofHalfWidth: number;
  baseY: number;
  roofY: number;
  windshieldCurve: number;
}

export interface RawBufferData {
  positions: Float32Array;
  uvs: Float32Array;
  indices: Uint16Array;
  vertexCount: number;
  triangleCount: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes wheel-arch cutout height and muscular fender flare at a given world Z.
 */
export function evaluateWheelArchAtZ(
  z: number,
  arch: WheelArchSpec,
  baseBottomY: number,
  archFlare: number,
): { bottomLiftY: number; flareOut: number } {
  const dz = Math.abs(z - arch.zCenter);
  if (dz >= arch.radius * 1.38) {
    return { bottomLiftY: baseBottomY, flareOut: 0 };
  }

  let bottomLiftY = baseBottomY;
  if (dz < arch.radius) {
    const norm = dz / arch.radius;
    const archCurve = Math.sqrt(Math.max(0, 1 - norm * norm));
    bottomLiftY = Math.max(baseBottomY, baseBottomY + archCurve * arch.depth);
  }

  const flareBlend = 1 - smoothstep(arch.radius * 0.45, arch.radius * 1.38, dz);
  return {
    bottomLiftY,
    flareOut: flareBlend * archFlare,
  };
}

/**
 * Samples interpolated hull station parameters at normalized Z (-1 front .. +1 rear).
 */
export function sampleHullStation(
  stations: CarHullStation[],
  zNorm: number,
): CarHullStation {
  if (stations.length === 0) {
    throw new Error('Hull stations array must not be empty');
  }
  if (zNorm <= stations[0].zNorm) return { ...stations[0] };
  const last = stations[stations.length - 1];
  if (zNorm >= last.zNorm) return { ...last };

  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i];
    const b = stations[i + 1];
    if (zNorm >= a.zNorm && zNorm <= b.zNorm) {
      const span = Math.max(1e-5, b.zNorm - a.zNorm);
      const t = (zNorm - a.zNorm) / span;
      // Smooth hermite blend along longitudinals for organic automotive curvature
      const s = t * t * (3 - 2 * t);
      return {
        zNorm,
        halfWidth: lerp(a.halfWidth, b.halfWidth, s),
        bottomY: lerp(a.bottomY, b.bottomY, t),
        creaseY: lerp(a.creaseY, b.creaseY, s),
        beltY: lerp(a.beltY, b.beltY, s),
        crownY: lerp(a.crownY, b.crownY, s),
        crownInset: lerp(a.crownInset, b.crownInset, s),
        bottomInset: lerp(a.bottomInset, b.bottomInset, s),
      };
    }
  }
  return { ...last };
}

/**
 * Builds a closed, sculpted automotive lower-body buffer geometry with:
 * - rounded sculpted front/rear bumper apron & beveled overhang nose
 * - tucked rocker sills, convex door belly & crisp mid-door character crease
 * - circular wheel-arch cutouts & flared fender shoulders
 * - smooth crowned hood & rear decklid
 */
export function generateLoftedHullBuffers(
  spec: LoftedCarSpec,
  zSteps = 40,
): RawBufferData {
  const halfLen = spec.length * 0.5;
  // 15 cross-section profile points going clockwise around the hull cross-section:
  // 0: bottom center, 1: right bottom sill, 2: right lower tuck, 3: right mid-door belly,
  // 4: right crease, 5: right upper fender, 6: right belt shoulder, 7: top center crown,
  // 8: left belt shoulder, 9: left upper fender, 10: left crease,
  // 11: left mid-door belly, 12: left lower tuck, 13: left bottom sill, 14: bottom center
  const ringCount = 15;

  // Build non-uniform Z samples concentrated around rounded bumper ends and wheel arches
  const zSet = new Set<number>();
  for (let i = 0; i <= zSteps; i++) {
    zSet.add(Number((-1 + (2 * i) / zSteps).toFixed(4)));
  }
  // Extra bumper bevel stations near front (-1) & rear (+1) for realistic rounded fascia tips
  for (const tipZ of [-0.988, -0.968, -0.935, 0.935, 0.968, 0.988]) {
    zSet.add(tipZ);
  }
  // Inject arch edge & apex samples for clean circular wheel wells
  for (const arch of [spec.frontArch, spec.rearArch]) {
    for (const offset of [-1.04, -0.8, -0.45, 0, 0.45, 0.8, 1.04]) {
      const zn = (arch.zCenter + offset * arch.radius) / halfLen;
      if (zn > -0.96 && zn < 0.96) {
        const candidate = Number(zn.toFixed(4));
        let tooClose = false;
        for (const existing of zSet) {
          if (Math.abs(existing - candidate) < 0.022) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) {
          zSet.add(candidate);
        }
      }
    }
  }
  const zSamples = Array.from(zSet).sort((a, b) => a - b);
  const rowCount = zSamples.length;

  const totalVerts = rowCount * ringCount;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  for (let r = 0; r < rowCount; r++) {
    const zNorm = zSamples[r];
    const z = zNorm * halfLen;
    const st = sampleHullStation(spec.stations, zNorm);

    const frontEval = evaluateWheelArchAtZ(z, spec.frontArch, st.bottomY, spec.archFlare);
    const rearEval = evaluateWheelArchAtZ(z, spec.rearArch, st.bottomY, spec.archFlare);

    const sideBottomY = Math.max(frontEval.bottomLiftY, rearEval.bottomLiftY);
    const flare = Math.max(frontEval.flareOut, rearEval.flareOut);
    const inArchZone = sideBottomY > st.bottomY + 0.008;

    // Subtle plan-view nose/tail rounding curve so bumpers wrap smoothly around corners
    const tipTaper =
      zNorm < -0.9
        ? 1 - Math.pow((-0.9 - zNorm) / 0.1, 2) * 0.085
        : zNorm > 0.9
          ? 1 - Math.pow((zNorm - 0.9) / 0.1, 2) * 0.065
          : 1.0;

    // Nose & tail vertical bevel tuck on bottom lip
    const noseLowerLift =
      zNorm < -0.94 ? Math.pow((-0.94 - zNorm) / 0.06, 1.5) * 0.05 : 0;

    const hwMax = st.halfWidth * tipTaper + flare;
    const hwCrease = hwMax * 0.995;
    const hwBelly = hwMax * 1.012;
    const hwUpperFender = hwMax * 0.978;
    const hwBelt = st.halfWidth * tipTaper - st.crownInset * 0.44 + flare * 0.65;
    // Keep rocker tuck tighter outside wheel arches, while letting the arch cutout edge sit flush with the fender flare
    const effectiveBottomInset = inArchZone ? st.bottomInset * 0.25 : st.bottomInset;
    const hwLowerTuck = Math.max(0.18, hwMax - effectiveBottomInset * 0.42);
    const hwBottom = Math.max(0.15, hwMax - effectiveBottomInset - flare * 0.15);

    const shoulderCapY = lerp(st.creaseY, st.beltY, 0.92);
    const bottomBaseY = Math.min(sideBottomY + noseLowerLift, shoulderCapY - 0.036);
    const shoulderY = Math.max(bottomBaseY + 0.036, shoulderCapY);
    const creaseY = Math.min(
      shoulderY - 0.018,
      Math.max(bottomBaseY + (shoulderY - bottomBaseY) * 0.46, st.creaseY),
    );
    const lowerTuckY = lerp(bottomBaseY, creaseY, 0.34);
    const bellyY = lerp(bottomBaseY, creaseY, 0.72);
    const upperFenderY = lerp(creaseY, shoulderY, 0.56);
    const uCoord = (zNorm + 1) * 0.5;

    const ringPts: [number, number, number][] = [
      [0, st.bottomY + 0.02 + noseLowerLift, z],
      [hwBottom, bottomBaseY, z],
      [hwLowerTuck, lowerTuckY, z],
      [hwBelly, bellyY, z],
      [hwCrease, creaseY, z],
      [hwUpperFender, upperFenderY, z],
      [hwBelt, shoulderY, z],
      [0, st.crownY, z],
      [-hwBelt, shoulderY, z],
      [-hwUpperFender, upperFenderY, z],
      [-hwCrease, creaseY, z],
      [-hwBelly, bellyY, z],
      [-hwLowerTuck, lowerTuckY, z],
      [-hwBottom, bottomBaseY, z],
      [0, st.bottomY + 0.02 + noseLowerLift, z],
    ];

    for (let c = 0; c < ringCount; c++) {
      const vIdx = r * ringCount + c;
      positions[vIdx * 3] = ringPts[c][0];
      positions[vIdx * 3 + 1] = ringPts[c][1];
      positions[vIdx * 3 + 2] = ringPts[c][2];

      uvs[vIdx * 2] = uCoord;
      uvs[vIdx * 2 + 1] = c / (ringCount - 1);
    }
  }

  // Side skin quads + front/rear endcap triangles
  const quadCount = (rowCount - 1) * (ringCount - 1);
  const capTris = (ringCount - 2) * 2;
  const indices = new Uint16Array(quadCount * 6 + capTris * 3);
  let ptr = 0;

  for (let r = 0; r < rowCount - 1; r++) {
    for (let c = 0; c < ringCount - 1; c++) {
      const a = r * ringCount + c;
      const b = r * ringCount + (c + 1);
      const d = (r + 1) * ringCount + c;
      const e = (r + 1) * ringCount + (c + 1);

      // Outward counter-clockwise winding when viewed from outside the hull
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = d;

      indices[ptr++] = b;
      indices[ptr++] = e;
      indices[ptr++] = d;
    }
  }

  // Front cap (row 0, outward normal pointing -Z)
  for (let c = 1; c < ringCount - 1; c++) {
    indices[ptr++] = 0;
    indices[ptr++] = c + 1;
    indices[ptr++] = c;
  }

  // Rear cap (last row, outward normal pointing +Z)
  const lastBase = (rowCount - 1) * ringCount;
  for (let c = 1; c < ringCount - 1; c++) {
    indices[ptr++] = lastBase;
    indices[ptr++] = lastBase + c;
    indices[ptr++] = lastBase + c + 1;
  }

  return {
    positions,
    uvs,
    indices,
    vertexCount: totalVerts,
    triangleCount: ptr / 3,
  };
}

/**
 * Generates an inward-tumbled sculpted greenhouse (windshield, side glass, rear fastback glass)
 * with realistic straight-raked windshield & softly arched roofline sitting flush atop the beltline.
 */
export function generateGlassGreenhouseBuffers(
  spec: CabinGreenhouseSpec,
  zSteps = 22,
): RawBufferData {
  // Cross-section around cabin:
  // 0: bottom center, 1: right belt base, 2: right mid glass, 3: right roof rail,
  // 4: roof center, 5: left roof rail, 6: left mid glass, 7: left belt base, 8: bottom center
  const ringCount = 9;
  const zStations: number[] = [];
  // Distribute crisp Z stations across front rake, roof span, and rear slant so corners stay sharp
  const frontCount = Math.max(4, Math.round(zSteps * 0.28));
  const midCount = Math.max(6, Math.round(zSteps * 0.44));
  const rearCount = Math.max(4, Math.round(zSteps * 0.28));
  for (let i = 0; i < frontCount; i++) {
    zStations.push(lerp(spec.zStart, spec.zWindshieldTop, i / frontCount));
  }
  for (let i = 0; i < midCount; i++) {
    zStations.push(lerp(spec.zWindshieldTop, spec.zRoofRear, i / midCount));
  }
  for (let i = 0; i <= rearCount; i++) {
    zStations.push(lerp(spec.zRoofRear, spec.zEnd, i / rearCount));
  }

  const rowCount = zStations.length;
  const totalVerts = rowCount * ringCount;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  for (let r = 0; r < rowCount; r++) {
    const z = zStations[r];
    const t = (z - spec.zStart) / Math.max(0.05, spec.zEnd - spec.zStart);

    let roofBlend = 1.0;
    if (z < spec.zWindshieldTop) {
      const wt = Math.max(0, Math.min(1, (z - spec.zStart) / Math.max(0.05, spec.zWindshieldTop - spec.zStart)));
      // Linear-dominant windshield rake with subtle gentle header curve (no cartoonish bubble)
      roofBlend = wt * 0.84 + Math.sin(wt * Math.PI * 0.5) * 0.16;
    } else if (z > spec.zRoofRear) {
      const rt = Math.max(0, Math.min(1, (spec.zEnd - z) / Math.max(0.05, spec.zEnd - spec.zRoofRear)));
      roofBlend = rt * 0.86 + Math.sin(rt * Math.PI * 0.5) * 0.14;
    }

    // Subtle plan-view taper at nose & tail of cabin
    const planTaper =
      z < spec.zWindshieldTop
        ? 0.92 + 0.08 * smoothstep(spec.zStart, spec.zWindshieldTop, z)
        : z > spec.zRoofRear
          ? 0.9 + 0.1 * smoothstep(spec.zEnd, spec.zRoofRear, z)
          : 1.0;

    // Gentle arch kept strictly under painted roof cap so blue glass never protrudes above metal roof
    const midRoofArch =
      z >= spec.zWindshieldTop && z <= spec.zRoofRear
        ? Math.sin(((z - spec.zWindshieldTop) / Math.max(0.1, spec.zRoofRear - spec.zWindshieldTop)) * Math.PI) *
          0.008
        : 0;

    const yTop = lerp(spec.baseY + 0.015, spec.roofY - 0.012 + midRoofArch, roofBlend);
    const yMid = lerp(spec.baseY, yTop, 0.52);
    const hwBase = spec.baseHalfWidth * planTaper;
    const hwRoof = lerp(hwBase * 0.95, spec.roofHalfWidth * planTaper, roofBlend);
    const hwMid = lerp(hwBase, hwRoof, 0.46) + spec.windshieldCurve * 0.018;

    const ringPts: [number, number, number][] = [
      [0, spec.baseY, z],
      [hwBase, spec.baseY, z],
      [hwMid, yMid, z],
      [hwRoof, yTop - 0.012, z],
      [0, yTop - 0.004, z],
      [-hwRoof, yTop - 0.012, z],
      [-hwMid, yMid, z],
      [-hwBase, spec.baseY, z],
      [0, spec.baseY, z],
    ];

    for (let c = 0; c < ringCount; c++) {
      const vIdx = r * ringCount + c;
      positions[vIdx * 3] = ringPts[c][0];
      positions[vIdx * 3 + 1] = ringPts[c][1];
      positions[vIdx * 3 + 2] = ringPts[c][2];
      uvs[vIdx * 2] = t;
      uvs[vIdx * 2 + 1] = c / (ringCount - 1);
    }
  }

  const quadCount = (rowCount - 1) * (ringCount - 1);
  const indices = new Uint16Array(quadCount * 6);
  let ptr = 0;
  for (let r = 0; r < rowCount - 1; r++) {
    for (let c = 0; c < ringCount - 1; c++) {
      const a = r * ringCount + c;
      const b = r * ringCount + (c + 1);
      const d = (r + 1) * ringCount + c;
      const e = (r + 1) * ringCount + (c + 1);

      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = d;

      indices[ptr++] = b;
      indices[ptr++] = e;
      indices[ptr++] = d;
    }
  }

  return {
    positions,
    uvs,
    indices,
    vertexCount: totalVerts,
    triangleCount: ptr / 3,
  };
}
