// Day/night clock. One loop is CYCLE.dayLength seconds; the first
// dayFraction of it is daylight. darkness() returns 0 at noon and 1 at
// midnight, easing through dawn and dusk so the overlay never snaps.
import { CYCLE } from './game-config.js';

export function makeClock(startPhase = 0.12) {
  return {
    phase: startPhase, // 0..1 around the loop; 0 = dawn
    day: 1,
  };
}

export function advanceClock(clock, dt) {
  clock.phase += dt / CYCLE.dayLength;
  if (clock.phase >= 1) {
    clock.phase -= 1;
    clock.day += 1;
    return true; // a new day began
  }
  return false;
}

/** True while the sun is up (wolves stay away). */
export function isDaytime(clock) {
  return clock.phase < CYCLE.dayFraction;
}

/** 0 = full daylight, 1 = deepest night. Smoothstepped at both edges. */
export function darkness(clock) {
  const p = clock.phase;
  const duskStart = CYCLE.dayFraction - 0.06;
  const duskEnd = CYCLE.dayFraction + 0.05;
  const dawnStart = 0.93;
  const smooth = (t) => t * t * (3 - 2 * t);
  if (p < duskStart) return 0;
  if (p < duskEnd) return smooth((p - duskStart) / (duskEnd - duskStart));
  if (p < dawnStart) return 1;
  return 1 - smooth((p - dawnStart) / (1 - dawnStart));
}

/** Human label for the HUD: "Day 2 · Night". */
export function clockLabel(clock) {
  const p = clock.phase;
  let part = 'Day';
  if (p >= CYCLE.dayFraction - 0.06 && p < CYCLE.dayFraction + 0.05) part = 'Dusk';
  else if (p >= CYCLE.dayFraction + 0.05 && p < 0.93) part = 'Night';
  else if (p >= 0.93) part = 'Dawn';
  return `Day ${clock.day} · ${part}`;
}
