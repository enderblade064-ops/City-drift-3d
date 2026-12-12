import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateWheelArchAtZ,
  generateGlassGreenhouseBuffers,
  generateLoftedHullBuffers,
  LoftedCarSpec,
  sampleHullStation,
} from './carGeometryMath';

const SAMPLE_CAR: LoftedCarSpec = {
  length: 4.5,
  frontArch: { zCenter: -1.35, radius: 0.44, depth: 0.34 },
  rearArch: { zCenter: 1.35, radius: 0.45, depth: 0.34 },
  archFlare: 0.06,
  stations: [
    { zNorm: -1.0, halfWidth: 0.84, bottomY: 0.24, creaseY: 0.48, beltY: 0.62, crownY: 0.64, crownInset: 0.16, bottomInset: 0.1 },
    { zNorm: -0.6, halfWidth: 0.99, bottomY: 0.2, creaseY: 0.56, beltY: 0.78, crownY: 0.82, crownInset: 0.14, bottomInset: 0.08 },
    { zNorm: 0.0, halfWidth: 0.98, bottomY: 0.2, creaseY: 0.56, beltY: 0.82, crownY: 0.84, crownInset: 0.12, bottomInset: 0.09 },
    { zNorm: 0.6, halfWidth: 1.01, bottomY: 0.21, creaseY: 0.58, beltY: 0.86, crownY: 0.88, crownInset: 0.14, bottomInset: 0.08 },
    { zNorm: 1.0, halfWidth: 0.88, bottomY: 0.28, creaseY: 0.58, beltY: 0.82, crownY: 0.83, crownInset: 0.16, bottomInset: 0.12 },
  ],
};

test('evaluateWheelArchAtZ lifts rocker sill cleanly at arch center and tapers flare outside', () => {
  const atCenter = evaluateWheelArchAtZ(-1.35, SAMPLE_CAR.frontArch, 0.2, 0.06);
  assert.ok(atCenter.bottomLiftY > 0.5, 'Arch apex should lift bottom sill above wheel radius');
  assert.ok(Math.abs(atCenter.flareOut - 0.06) < 1e-6, 'Fender flare peaks at wheel center');

  const farAway = evaluateWheelArchAtZ(0, SAMPLE_CAR.frontArch, 0.2, 0.06);
  assert.equal(farAway.bottomLiftY, 0.2);
  assert.equal(farAway.flareOut, 0);
});

test('sampleHullStation interpolates smoothly within station bounds', () => {
  const mid = sampleHullStation(SAMPLE_CAR.stations, -0.3);
  assert.ok(mid.halfWidth > 0.97 && mid.halfWidth < 1.0);
  assert.ok(mid.beltY > 0.78 && mid.beltY < 0.82);

  const clampedFront = sampleHullStation(SAMPLE_CAR.stations, -2);
  assert.equal(clampedFront.halfWidth, 0.84);
});

test('generateLoftedHullBuffers produces valid finite indexed geometry with outward winding', () => {
  const buffers = generateLoftedHullBuffers(SAMPLE_CAR, 28);
  assert.ok(buffers.vertexCount > 250);
  assert.ok(buffers.triangleCount > 400);
  for (let i = 0; i < buffers.positions.length; i++) {
    assert.ok(Number.isFinite(buffers.positions[i]), 'All vertex coordinates must be finite');
  }
  for (let i = 0; i < buffers.indices.length; i++) {
    assert.ok(buffers.indices[i] < buffers.vertexCount, 'All indices must reference valid vertices');
  }

  // Signed volume of closed mesh must be positive when all faces are outward CCW
  let signedVol6 = 0;
  for (let t = 0; t < buffers.triangleCount; t++) {
    const i0 = buffers.indices[t * 3] * 3;
    const i1 = buffers.indices[t * 3 + 1] * 3;
    const i2 = buffers.indices[t * 3 + 2] * 3;
    const x0 = buffers.positions[i0], y0 = buffers.positions[i0 + 1], z0 = buffers.positions[i0 + 2];
    const x1 = buffers.positions[i1], y1 = buffers.positions[i1 + 1], z1 = buffers.positions[i1 + 2];
    const x2 = buffers.positions[i2], y2 = buffers.positions[i2 + 1], z2 = buffers.positions[i2 + 2];
    signedVol6 += x0 * (y1 * z2 - y2 * z1) - y0 * (x1 * z2 - x2 * z1) + z0 * (x1 * y2 - x2 * y1);
  }
  assert.ok(signedVol6 > 1.0, `Expected positive outward volume, got ${signedVol6 / 6}`);
});

test('generateGlassGreenhouseBuffers produces outward-wound sloped canopy geometry', () => {
  const glass = generateGlassGreenhouseBuffers({
    zStart: -0.95,
    zWindshieldTop: -0.25,
    zRoofRear: 0.65,
    zEnd: 1.25,
    baseHalfWidth: 0.82,
    roofHalfWidth: 0.64,
    baseY: 0.8,
    roofY: 1.26,
    windshieldCurve: 1.0,
  });
  assert.ok(glass.vertexCount > 100);
  assert.ok(glass.triangleCount > 150);
  for (let i = 0; i < glass.positions.length; i++) {
    assert.ok(Number.isFinite(glass.positions[i]));
  }
  // Check top roof face normal points +Y
  let upDotSum = 0;
  for (let t = 0; t < glass.triangleCount; t++) {
    const i0 = glass.indices[t * 3] * 3;
    const i1 = glass.indices[t * 3 + 1] * 3;
    const i2 = glass.indices[t * 3 + 2] * 3;
    const ux = glass.positions[i1] - glass.positions[i0];
    const uy = glass.positions[i1 + 1] - glass.positions[i0 + 1];
    const uz = glass.positions[i1 + 2] - glass.positions[i0 + 2];
    const vx = glass.positions[i2] - glass.positions[i0];
    const vy = glass.positions[i2 + 1] - glass.positions[i0 + 1];
    const vz = glass.positions[i2 + 2] - glass.positions[i0 + 2];
    const ny = uz * vx - ux * vz;
    if (glass.positions[i0 + 1] > 1.15) upDotSum += ny;
    void uy;
    void vy;
  }
  assert.ok(upDotSum > 0, 'Roof/upper greenhouse triangles must face upward (+Y)');
});

test('all 9 CAR_SPECS models generate finite outward-wound hull and greenhouse meshes', async () => {
  const { CAR_SPECS } = await import('./types');
  const { getPlayerCarDesign } = await import('./carBuilder');

  assert.equal(CAR_SPECS.length, 9, 'Expected 9 playable vehicles across both lineups');
  for (const spec of CAR_SPECS) {
    const design = getPlayerCarDesign(spec.id);
    const hull = generateLoftedHullBuffers(design.hull, 24);
    const glass = generateGlassGreenhouseBuffers(design.cabin, 12);
    assert.ok(hull.vertexCount > 200, `${spec.id} hull vertex count`);
    assert.ok(glass.vertexCount > 80, `${spec.id} glass vertex count`);

    let signedVol6 = 0;
    for (let t = 0; t < hull.triangleCount; t++) {
      const i0 = hull.indices[t * 3] * 3;
      const i1 = hull.indices[t * 3 + 1] * 3;
      const i2 = hull.indices[t * 3 + 2] * 3;
      const x0 = hull.positions[i0], y0 = hull.positions[i0 + 1], z0 = hull.positions[i0 + 2];
      const x1 = hull.positions[i1], y1 = hull.positions[i1 + 1], z1 = hull.positions[i1 + 2];
      const x2 = hull.positions[i2], y2 = hull.positions[i2 + 1], z2 = hull.positions[i2 + 2];
      signedVol6 += x0 * (y1 * z2 - y2 * z1) - y0 * (x1 * z2 - x2 * z1) + z0 * (x1 * y2 - x2 * y1);
    }
    assert.ok(signedVol6 > 1.0, `${spec.id} hull must have positive outward volume`);

    // Verify wheel arch cutouts clear the top of the tire (2 * wheelRadius) and glass stays under painted roof
    let frontArchMaxBottomY = 0;
    let rearArchMaxBottomY = 0;
    const ringCount = 15;
    const rowCount = hull.vertexCount / ringCount;
    for (let r = 0; r < rowCount; r++) {
      const baseIdx = r * ringCount;
      const z = hull.positions[baseIdx * 3 + 2];
      const yBottom = hull.positions[(baseIdx + 1) * 3 + 1];
      const yLowerTuck = hull.positions[(baseIdx + 2) * 3 + 1];
      const yBelly = hull.positions[(baseIdx + 3) * 3 + 1];
      const yCrease = hull.positions[(baseIdx + 4) * 3 + 1];
      const yUpper = hull.positions[(baseIdx + 5) * 3 + 1];
      const yShoulder = hull.positions[(baseIdx + 6) * 3 + 1];

      assert.ok(
        yBottom <= yLowerTuck + 1e-5 &&
          yLowerTuck <= yBelly + 1e-5 &&
          yBelly <= yCrease + 1e-5 &&
          yCrease <= yUpper + 1e-5 &&
          yUpper <= yShoulder + 1e-5,
        `${spec.id} side hull ring at z=${z.toFixed(2)} must stay monotonically ordered in Y`,
      );
      if (Math.abs(z - design.hull.frontArch.zCenter) < 0.25) {
        frontArchMaxBottomY = Math.max(frontArchMaxBottomY, yBottom);
      }
      if (Math.abs(z - design.hull.rearArch.zCenter) < 0.25) {
        rearArchMaxBottomY = Math.max(rearArchMaxBottomY, yBottom);
      }
    }
    assert.ok(
      frontArchMaxBottomY > design.wheelRadius * 2 + 0.01,
      `${spec.id} front wheel arch (${frontArchMaxBottomY.toFixed(3)}) must clear tire top (${(design.wheelRadius * 2).toFixed(3)})`,
    );
    assert.ok(
      rearArchMaxBottomY > design.wheelRadius * 2 + 0.01,
      `${spec.id} rear wheel arch (${rearArchMaxBottomY.toFixed(3)}) must clear tire top (${(design.wheelRadius * 2).toFixed(3)})`,
    );

    let maxGlassY = 0;
    for (let i = 1; i < glass.positions.length; i += 3) {
      maxGlassY = Math.max(maxGlassY, glass.positions[i]);
    }
    assert.ok(
      maxGlassY <= design.cabin.roofY,
      `${spec.id} glass crown (${maxGlassY.toFixed(3)}) must stay under painted roof (${design.cabin.roofY.toFixed(3)})`,
    );
  }
});
