import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGearAndRpm,
  computeNearMissReward,
  computeOpenWorldGroundHeight,
  computeSpeedKmh,
  computeStuntJumpBonus,
  getLosSantosDistrictInfo,
  getTrafficModeMultiplier,
} from './rules';

test('computeSpeedKmh converts internal speed units consistently', () => {
  assert.equal(computeSpeedKmh(0), 0);
  assert.equal(computeSpeedKmh(20), 85);
  assert.equal(computeSpeedKmh(-10), 42.5);
});

test('computeGearAndRpm maps speed to gears 1..6 and bounded RPM', () => {
  const g1 = computeGearAndRpm(10);
  assert.equal(g1.gear, 1);
  assert.ok(g1.rpmRatio >= 0.18 && g1.rpmRatio <= 0.98);

  const g3 = computeGearAndRpm(110);
  assert.equal(g3.gear, 3);

  const g6 = computeGearAndRpm(280);
  assert.equal(g6.gear, 6);
});

test('computeNearMissReward caps combo at 6 and scales by mode multiplier', () => {
  const first = computeNearMissReward(1, 'open_world');
  assert.equal(first.nextCombo, 2);
  assert.equal(first.bonus, Math.round(250 * 2 * 1.2));

  const capped = computeNearMissReward(6, 'rush');
  assert.equal(capped.nextCombo, 6);
  assert.equal(getTrafficModeMultiplier('rush'), 1.35);
  assert.equal(capped.bonus, Math.round(250 * 6 * 1.35));
});

test('computeStuntJumpBonus scales with air time and combo', () => {
  assert.equal(computeStuntJumpBonus(1.0, 2), (250 + 420) * 2);
});

test('getLosSantosDistrictInfo resolves West Vinewood Gentry Lane at spawn', () => {
  const info = getLosSantosDistrictInfo(1.8, 96);
  assert.equal(info.neighborhood, 'West Vinewood');
  assert.equal(info.street, 'Gentry Lane');

  const pier = getLosSantosDistrictInfo(-260, 0);
  assert.equal(pier.neighborhood, 'Del Perro Pier');
});

test('computeOpenWorldGroundHeight models road, sidewalk, Gentry on-ramp, and stunt ramps', () => {
  const ramps = [
    { x: 0, z: 42, width: 6.4, length: 16, height: 3.1, dirX: 0, dirZ: -1 },
  ];

  // Road center at spawn
  assert.equal(computeOpenWorldGroundHeight(1.8, 96, ramps), 0.02);

  // West Vinewood Gentry Lane right-side sloped on-ramp ascends northwards
  const rampStart = computeOpenWorldGroundHeight(12, 84, ramps);
  const rampMid = computeOpenWorldGroundHeight(12, 53, ramps);
  const rampTop = computeOpenWorldGroundHeight(12, 22, ramps);
  assert.ok(rampStart < rampMid && rampMid < rampTop);
  assert.ok(rampTop > 4.0);

  // Stunt ramp mid-point elevation
  const stuntMid = computeOpenWorldGroundHeight(0, 42, ramps);
  assert.ok(stuntMid > 1.4 && stuntMid < 1.7);
});
