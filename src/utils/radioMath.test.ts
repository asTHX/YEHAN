import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampFrequency,
  computeMagneticSnap,
  computeSignalMetrics,
  formatFrequency,
  formatNocturnalClock,
  scrambleText,
  stepInertiaPhysics,
} from './radioMath';

const MOCK_STATIONS = [
  { id: 'night-shift', frequency: 88.6 },
  { id: 'concrete-echo', frequency: 91.4 },
  { id: 'number-station', frequency: 94.0, hidden: true },
  { id: 'permafrost-met', frequency: 96.2 },
  { id: 'after-lights', frequency: 102.8 },
  { id: 'rail-signal', frequency: 106.4 },
];

test('clampFrequency bounds dial strictly within 87.5–108.0 MHz', () => {
  assert.equal(clampFrequency(80.0, true), 87.5);
  assert.equal(clampFrequency(112.4, true), 108.0);
  assert.equal(clampFrequency(106.44, true), 106.4);
  assert.equal(formatFrequency(106.4), '106.4');
});

test('computeSignalMetrics locks all 5 official stations and drops to 0 in void', () => {
  const locked = computeSignalMetrics(88.6, MOCK_STATIONS);
  assert.equal(locked.nearestStation?.id, 'night-shift');
  assert.equal(locked.signal, 1);
  assert.equal(locked.isLocked, true);
  assert.equal(locked.isHiddenLock, false);
  assert.equal(locked.heterodyneHz, 0);

  const rail = computeSignalMetrics(106.4, MOCK_STATIONS);
  assert.equal(rail.nearestStation?.id, 'rail-signal');
  assert.equal(rail.isLocked, true);

  const approaching = computeSignalMetrics(89.0, MOCK_STATIONS);
  assert.equal(approaching.isLocked, false);
  assert.ok(approaching.signal > 0.2 && approaching.signal < 0.8);
  assert.ok(approaching.heterodyneHz >= 160 && approaching.heterodyneHz <= 900);

  const closer = computeSignalMetrics(88.8, MOCK_STATIONS);
  assert.ok(closer.heterodyneHz < approaching.heterodyneHz);
  assert.ok(closer.heterodyneHz <= 900);

  // Even near outer skirt of any band, heterodyne must NEVER exceed 900 Hz
  const outerSkirt = computeSignalMetrics(89.6, MOCK_STATIONS);
  assert.ok(outerSkirt.heterodyneHz <= 900);

  const empty = computeSignalMetrics(99.5, MOCK_STATIONS);
  assert.equal(empty.signal, 0);
  assert.equal(empty.isLocked, false);
  assert.equal(empty.heterodyneHz, 0);
});

test('hidden 94.0 MHz Number Station locks strictly within ±0.05 MHz and rejects wide snap', () => {
  const exact = computeSignalMetrics(94.0, MOCK_STATIONS);
  assert.equal(exact.nearestStation?.id, 'number-station');
  assert.equal(exact.isLocked, true);
  assert.equal(exact.isHiddenLock, true);
  assert.equal(exact.heterodyneHz, 0);

  const edgeInside = computeSignalMetrics(94.04, MOCK_STATIONS);
  assert.equal(edgeInside.nearestStation?.id, 'number-station');
  assert.equal(edgeInside.isLocked, true);
  assert.equal(edgeInside.isHiddenLock, true);

  const edgeOutside = computeSignalMetrics(94.1, MOCK_STATIONS);
  assert.equal(edgeOutside.isLocked, false);
  assert.equal(edgeOutside.isHiddenLock, false);
  assert.ok(edgeOutside.heterodyneHz <= 900);

  // Magnetic snap should NOT pull from 94.3 onto hidden 94.0
  assert.equal(computeMagneticSnap(94.3, MOCK_STATIONS), null);
  // Only micro-seats when already within ±0.05 MHz
  assert.equal(computeMagneticSnap(94.03, MOCK_STATIONS)?.id, 'number-station');
});

test('computeMagneticSnap captures nearby public station within ±0.35 MHz and ignores far bands', () => {
  const near = computeMagneticSnap(91.74, MOCK_STATIONS);
  assert.equal(near?.id, 'concrete-echo');

  const outsideSnap = computeMagneticSnap(91.85, MOCK_STATIONS);
  assert.equal(outsideSnap, null);

  const railNear = computeMagneticSnap(106.1, MOCK_STATIONS);
  assert.equal(railNear?.id, 'rail-signal');

  const far = computeMagneticSnap(99.5, MOCK_STATIONS);
  assert.equal(far, null);
});

test('stepInertiaPhysics decays velocity smoothly and stops at boundaries', () => {
  const step1 = stepInertiaPhysics(90.0, 4.0, 0.016);
  assert.ok(step1.frequency > 90.0);
  assert.ok(step1.velocity < 4.0 && step1.velocity > 0);
  assert.equal(step1.stopped, false);

  const clampedLow = stepInertiaPhysics(87.51, -10.0, 0.05);
  assert.equal(clampedLow.frequency, 87.5);
  assert.equal(clampedLow.velocity, 0);
  assert.equal(clampedLow.stopped, true);
});

test('scrambleText is lossless when locked and garbled when signal drops', () => {
  const prose = '凌晨两点，暖气管在墙角敲了三下。';
  assert.equal(scrambleText(prose, 1.0, 42), prose);
  assert.equal(scrambleText(prose, 0.97, 42), prose);

  const degraded = scrambleText(prose, 0.2, 42);
  assert.equal(Array.from(degraded).length, Array.from(prose).length);
  assert.notEqual(degraded, prose);
});

test('formatNocturnalClock always stays inside 23:00–04:59 shift window', () => {
  const afternoon = new Date('2026-12-22T14:23:09');
  const { timeString } = formatNocturnalClock(afternoon);
  const hour = Number(timeString.slice(0, 2));
  assert.ok(hour === 23 || (hour >= 0 && hour <= 4));
  assert.ok(timeString.endsWith(':23:09'));
});
