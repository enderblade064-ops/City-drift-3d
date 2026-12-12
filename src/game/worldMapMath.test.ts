import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMapDistrictName,
  ISLAND_COAST_POLYGON,
  isInsideIslandCoast,
  isPointInPolygon,
  SALTON_SEA_POLYGON,
} from './worldMapMath';

test('ISLAND_COAST_POLYGON and SALTON_SEA_POLYGON enclose expected coordinates', () => {
  assert.ok(isInsideIslandCoast(0, 0), 'Downtown LA center is inside island');
  assert.ok(isInsideIslandCoast(0, -340), 'Salton Sea basin is within island outline');
  assert.ok(isInsideIslandCoast(-158, 252), 'LAIS Airport peninsula is inside island');
  assert.ok(isInsideIslandCoast(-320, 0), 'Santa Monica Pier extends inside playable coast');
  assert.ok(!isInsideIslandCoast(-450, 0), 'Deep Pacific Ocean is outside island coast');
  assert.ok(!isInsideIslandCoast(0, -700), 'Far north ocean is outside island coast');

  assert.ok(
    isPointInPolygon(50, -340, SALTON_SEA_POLYGON),
    'Salton Sea center lies inside inland lake polygon',
  );
  assert.ok(
    !isPointInPolygon(50, -260, SALTON_SEA_POLYGON),
    'Salton City sits south of Salton Sea water basin',
  );
  assert.ok(ISLAND_COAST_POLYGON.length >= 18);
});

test('getMapDistrictName maps coordinates accurately to all 23 Southern California map regions', () => {
  const expectedSamples: [number, number, string][] = [
    [-55, -510, 'Fillmore'],
    [-160, -430, 'Bixby'],
    [10, -440, 'Mount San Jacinto'],
    [175, -400, 'Bakersfield'],
    [-170, -320, 'Vandenberg'],
    [45, -340, 'Salton Sea'],
    [45, -265, 'Salton City'],
    [150, -265, 'Slab City'],
    [45, -200, 'Victorville'],
    [240, -180, 'San Jacinto Range'],
    [-120, -160, 'Taponga Canyon'],
    [20, -130, 'Griffith Park'],
    [135, -130, 'Glendale'],
    [-220, -140, 'Malibu'],
    [-210, 60, 'Santa Monica'],
    [-290, 0, 'Santa Monica Pier'],
    [-95, -35, 'Beverly Hills'],
    [-95, 75, 'IW · Inglewood'],
    [20, -10, 'LA · Downtown'],
    [150, -10, 'Paramount'],
    [10, 130, 'Compton'],
    [160, 140, 'Long Beach'],
    [-160, 255, 'LAIS Airport'],
    [20, 260, 'Terminal Island'],
  ];

  for (const [x, z, expected] of expectedSamples) {
    assert.equal(
      getMapDistrictName(x, z),
      expected,
      `Expected (${x}, ${z}) to resolve to ${expected}`,
    );
  }
});
