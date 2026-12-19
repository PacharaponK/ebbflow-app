import { getLocale, t } from '@/lib/i18n'
import type { AnkiImport } from './apkg'

/** Reads an Anki package in a Web Worker. Rejects with a message for the user. */
export function readAnkiFile(file: File): Promise<AnkiImport> {
  const locale = getLocale()
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./apkg.worker.ts', import.meta.url), {
      type: 'module',
    })
    const finish = () => worker.terminate()
    worker.addEventListener(
      'message',
      (event: MessageEvent<{ ok: AnkiImport } | { error: string }>) => {
        finish()
        if ('ok' in event.data) resolve(event.data.ok)
        else reject(new Error(event.data.error))
      },
    )
    worker.addEventListener('error', () => {
      finish()
      reject(
        new Error(
          t(
            'อ่านสำรับนี้ไม่ได้ ลองรีเฟรชหน้าเว็บแล้วเลือกไฟล์อีกครั้ง',
            'Could not read this deck. Refresh the page and try selecting the file again.',
            locale,
          ),
        ),
      )
    })
    file.arrayBuffer().then(
      (data) => worker.postMessage({ data, fileName: file.name, locale }, [data]),
      () => {
        finish()
        reject(new Error(t('เปิดไฟล์นี้ไม่ได้', 'Could not open this file', locale)))
      },
    )
  })
}
