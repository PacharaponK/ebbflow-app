import { computeDecayFactor, FSRS6_DECAY, forgettingCurve } from 'ts-fsrs/models/fsrs-6'

/** FSRS-6 default decay (w20). Used for illustrations, not for scheduling. */
export const DEFAULT_DECAY = FSRS6_DECAY

/** Probability of recall after `days` for a card with the given stability (FSRS-6 curve). */
export function retrievability(
  days: number,
  stability: number,
  decay = DEFAULT_DECAY,
): number {
  return forgettingCurve(decay, days, stability)
}

/**
 * Days until recall probability falls to `targetRetention`: the inverse of the curve.
 * By definition this equals the stability when the target is 90%.
 */
export function intervalForRetention(
  stability: number,
  targetRetention: number,
  decay = DEFAULT_DECAY,
): number {
  const { decay: d, factor } = computeDecayFactor(decay)
  return (stability / factor) * (Math.pow(targetRetention, 1 / d) - 1)
}
