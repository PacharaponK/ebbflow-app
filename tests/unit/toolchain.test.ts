import { Dexie } from 'dexie'
import { DefaultScheduler, Rating } from 'ts-fsrs'

// Smoke tests proving the Phase 1 building blocks load and run under Vitest.
describe('toolchain smoke tests', () => {
  it('ts-fsrs schedules a reviewed card into the future', async () => {
    const scheduler = await DefaultScheduler({ version: 'FSRS-6' })
    const now = new Date('2026-01-01T00:00:00Z')
    const card = scheduler.newCard({ now })
    const { card: next } = scheduler.review({ card, grade: Rating.Good, now })
    expect(next.dueAt.getTime()).toBeGreaterThan(now.getTime())
  })

  it('Dexie works against fake-indexeddb', async () => {
    const db = new Dexie('smoke-test')
    db.version(1).stores({ items: 'id' })
    await db.table('items').put({ id: 'a', value: 1 })
    expect(await db.table('items').get('a')).toEqual({ id: 'a', value: 1 })
    db.close()
    await Dexie.delete('smoke-test')
  })
})
