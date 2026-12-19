import type { EbbflowDB, MediaAsset } from '@/db/db'
import { blobToBase64 } from './backup'
import { t } from './i18n'
import { recordReaders } from './import/backup-file'
import { mediaNamesIn } from './media'

type Kind = keyof typeof recordReaders
type RecordData = {
  id: string
  updatedAt?: number
  reviewedAt?: number
  fields?: Record<string, string>
  deletedAt?: number
}
type Change = {
  kind: Kind
  payload: RecordData | (RecordData & { data: string; name: string; mime: string })
}
export type Exchange = (
  cursor: string,
  changes: Change[],
) => Promise<(Change & { rev: string })[]>
const kinds = Object.keys(recordReaders) as Kind[]
const stamp = (row: RecordData) => row.updatedAt ?? row.reviewedAt ?? 0

export async function enableSync(db: EbbflowDB, owner: string) {
  await db.transaction('rw', db.syncState, async () => {
    const prior = await db.syncState.get('local')
    if (prior && prior.owner !== owner)
      throw new Error(
        t(
          'ข้อมูลในเครื่องนี้ผูกกับบัญชีอื่น กรุณาใช้โปรไฟล์เบราว์เซอร์แยกกัน',
          'This device is linked to another account. Use a separate browser profile.',
        ),
      )
    await db.syncState.put({
      id: 'local',
      owner,
      enabled: true,
      cursor: prior?.cursor ?? '0',
    })
  })
}

async function checkOwner(db: EbbflowDB, owner: string) {
  const state = await db.syncState.get('local')
  if (!state?.enabled || state.owner !== owner)
    throw new Error(t('ยังไม่ได้เปิดซิงก์สำหรับบัญชีนี้', 'Sync is not enabled for this account'))
  return state
}

export async function synchronize(db: EbbflowDB, owner: string, exchange: Exchange) {
  let { cursor } = await checkOwner(db, owner)
  // Per-record stamps also catch old imported reviews and writes during a network request.
  const known = new Map((await db.syncMeta.toArray()).map((row) => [row.key, row.stamp]))
  async function send(changes: Change[]) {
    await checkOwner(db, owner)
    const rows = await exchange(cursor, changes)
    if (!rows.length) return false
    await db.transaction('rw', db.tables, async () => {
      if ((await checkOwner(db, owner)).cursor !== cursor)
        throw new Error(t('ข้อมูลเปลี่ยนไป กรุณาซิงก์ใหม่', 'Data changed; please sync again'))
      const metadata = []
      for (const { kind, payload, rev } of rows) {
        if (!kinds.includes(kind) || !/^\d+$/.test(rev) || BigInt(rev) <= BigInt(cursor))
          throw new Error(t('ข้อมูลซิงก์ไม่ถูกต้อง', 'Invalid sync payload'))
        const row = recordReaders[kind](payload, 0)
        const id = 'id' in row ? row.id : row.name
        const key = kind + ':' + id
        const current = await db.table<RecordData>(kind).get(id)
        const updated = 'id' in row ? stamp(row) : 0
        if (kind === 'undo') await db.reviewLogs.delete(id)
        if (kind === 'reviewLogs' && (await db.undo.get(id))) {
          await db.reviewLogs.delete(id)
        } else if (!current || (kind !== 'reviewLogs' && updated >= stamp(current))) {
          await db.table(kind).put({ ...row, id })
        }
        known.set(key, updated)
        metadata.push({ key, stamp: updated })
        cursor = rev
      }
      await db.syncMeta.bulkPut(metadata)
      await db.syncState.update('local', { cursor })
    })
    return true
  }
  const referenced = new Set<string>()
  for (const kind of kinds) {
    const records = await db.table<RecordData>(kind).toArray()
    let batch: Change[] = []
    let size = 0
    for (const record of records) {
      if (kind === 'notes' && record.fields && record.deletedAt === undefined) {
        for (const field of Object.values(record.fields)) {
          for (const name of mediaNamesIn(field)) referenced.add(name)
        }
      }
      if ((known.get(kind + ':' + record.id) ?? -Infinity) >= stamp(record)) continue
      let payload: Change['payload'] = record
      if (kind === 'media') {
        if (!referenced.has(record.id)) continue
        const { id, name, mime, blob } = record as MediaAsset
        payload = { id, name, mime, data: await blobToBase64(blob), updatedAt: 0 }
      }
      const length = JSON.stringify(payload).length
      if (batch.length && (size + length > 500000 || batch.length === 500)) {
        await send(batch)
        batch = []
        size = 0
      }
      batch.push({ kind, payload })
      size += length
    }
    if (batch.length) await send(batch)
  }
  while (await send([])) {
    /* Drain pages after the last push. */
  }
}
