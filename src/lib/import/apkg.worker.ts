/// <reference lib="webworker" />
// Reads an Anki package off the main thread: unzipping, SQLite and replaying review
// history can take seconds for a large deck. The result (Blobs included) is posted back.
import initSqlJs from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import { type Locale, setLocale, t } from '@/lib/i18n'
import { AnkiImportError, readAnkiPackage } from './apkg'

export interface AnkiWorkerRequest {
  data: ArrayBuffer
  fileName: string
  locale?: Locale
}

declare const self: DedicatedWorkerGlobalScope

self.addEventListener('message', async (event: MessageEvent<AnkiWorkerRequest>) => {
  const locale = event.data.locale ?? 'th'
  setLocale(locale)
  try {
    const sql = await initSqlJs({ locateFile: () => wasmUrl })
    const result = await readAnkiPackage(new Uint8Array(event.data.data), sql, {
      fileName: event.data.fileName,
    })
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has no origin to name
    self.postMessage({ ok: result })
  } catch (error) {
    const message =
      error instanceof AnkiImportError
        ? error.message
        : t(
            'อ่านสำรับนี้ไม่ได้ ไฟล์อาจเสียหายหรือมาจาก Anki รุ่นที่ยังไม่รองรับ',
            'Could not read this package. The file may be corrupted or from an unsupported Anki version.',
            locale,
          )
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- as above
    self.postMessage({ error: message })
  }
})
