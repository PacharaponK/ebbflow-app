import { CardState, type ReviewLog } from '@/db/types'

/** One card's answers since it was last new, oldest first. */
export type CardHistory = readonly ReviewLog[]

/**
 * Splits answers into per-card histories that start with the card's first answer as a new
 * card. A card reset to new starts over from that answer; a card whose history does not
 * begin as new (such as one imported with its memory) is left out, as there is nothing to
 * learn its memory from.
 */
export function learningHistories(logs: readonly ReviewLog[]): CardHistory[] {
  const byCard = new Map<string, ReviewLog[]>()
  for (const log of logs) {
    const list = byCard.get(log.cardId)
    if (list) list.push(log)
    else byCard.set(log.cardId, [log])
  }
  const histories: CardHistory[] = []
  for (const list of byCard.values()) {
    list.sort((a, b) => a.reviewedAt - b.reviewedAt)
    const start = list.findLastIndex((log) => log.before.state === CardState.New)
    if (start !== -1) histories.push(list.slice(start))
  }
  return histories
}

export const countReviews = (histories: readonly CardHistory[]): number =>
  histories.reduce((sum, history) => sum + history.length, 0)

/** Answers in the layout the FSRS trainer reads: Anki's review log, one array per column. */
export interface TrainingSet {
  /** Card number, the same for all of a card's answers. */
  cids: BigInt64Array
  /** The rating, 1–4. */
  eases: Uint8Array
  /** When it was answered, in epoch ms. */
  ids: BigInt64Array
  /** 0 learning, 1 review, 2 relearning: where the card stood when answered. */
  types: Uint8Array
}

const REVLOG_TYPE: Record<CardState, number> = {
  [CardState.New]: 0,
  [CardState.Learning]: 0,
  [CardState.Review]: 1,
  [CardState.Relearning]: 2,
}

export function toTrainingSet(histories: readonly CardHistory[]): TrainingSet {
  const total = countReviews(histories)
  const set: TrainingSet = {
    cids: new BigInt64Array(total),
    eases: new Uint8Array(total),
    ids: new BigInt64Array(total),
    types: new Uint8Array(total),
  }
  let i = 0
  histories.forEach((history, card) => {
    for (const log of history) {
      set.cids[i] = BigInt(card + 1)
      set.eases[i] = log.rating
      set.ids[i] = BigInt(log.reviewedAt)
      set.types[i] = REVLOG_TYPE[log.before.state]
      i++
    }
  })
  return set
}

/**
 * Minutes to add to UTC so that days start at the rollover hour in the user's time zone:
 * the trainer counts days in whole days from these shifted times.
 */
export function minuteOffset(at: Date, rolloverHour: number): number {
  return -at.getTimezoneOffset() - rolloverHour * 60
}
