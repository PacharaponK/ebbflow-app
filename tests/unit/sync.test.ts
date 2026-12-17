import { EbbflowDB } from '@/db/db'
import {
  createDeck,
  createNote,
  deleteNote,
  recordReview,
  undoReview,
} from '@/db/repositories'
import { enableSync, synchronize, type Exchange } from '@/lib/sync'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { getScheduler } from '@/scheduler/fsrs'

it('merges two offline collections, retrying an interrupted push without duplicating answers', async () => {
  const a = new EbbflowDB('sync-a'),
    b = new EbbflowDB('sync-b')
  const rows = new Map<string, Awaited<ReturnType<Exchange>>[number]>()
  let revision = 0
  const exchange: Exchange = async (cursor, changes) => {
    for (const change of changes) {
      const key = change.kind + ':' + change.payload.id
      const prior = rows.get(key)
      if (prior && (change.payload.updatedAt ?? 0) <= (prior.payload.updatedAt ?? 0))
        continue
      rows.set(key, { ...change, rev: String(++revision) })
    }
    return [...rows.values()]
      .filter((r) => Number(r.rev) > Number(cursor))
      .toSorted((x, y) => Number(x.rev) - Number(y.rev))
      .slice(0, 2)
  }
  try {
    await enableSync(a, 'owner')
    await enableSync(b, 'owner')
    await expect(enableSync(a, 'other')).rejects.toThrow(/บัญชีอื่น/)
    const now = Date.now()
    const deck = await createDeck({ name: 'Words' }, now, a)
    const { cards, note } = await createNote(
      { deckId: deck.id, type: 'basic', front: 'front', back: 'back' },
      now,
      a,
    )
    const sync = (db: EbbflowDB) => synchronize(db, 'owner', exchange)
    await sync(a)
    await sync(b)
    const scheduler = await getScheduler(DEFAULT_DECK_CONFIG)
    const rate = (db: EbbflowDB, time: number) =>
      recordReview(
        { card: cards[0]!, rating: 3, now: time, scheduler, durationMs: 2000 },
        db,
      )
    await rate(a, now + 1)
    const later = await rate(b, now + 2)
    await expect(
      synchronize(a, 'owner', async (cursor, changes) => {
        const response = await exchange(cursor, changes)
        if (changes.some((c) => c.kind === 'reviewLogs')) throw new Error('offline')
        return response
      }),
    ).rejects.toThrow('offline')
    await sync(b)
    await sync(a)
    await sync(b)
    expect(await a.reviewLogs.count()).toBe(2)
    expect(await b.reviewLogs.count()).toBe(2)
    expect((await a.cards.get(cards[0]!.id))?.lastReview).toBe(now + 2)
    await undoReview(later.undo, b)
    await sync(b)
    await sync(a)
    expect(await a.reviewLogs.count()).toBe(1)
    await deleteNote(note.id, now + 100, a)
    await sync(a)
    await sync(b)
    expect((await b.notes.get(note.id))?.deletedAt).toBe(now + 100)
  } finally {
    await a.delete()
    await b.delete()
  }
})
