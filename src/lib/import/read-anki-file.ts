import type { AnkiImport } from './apkg'

/** Reads an Anki package in a Web Worker. Rejects with a message for the user. */
export function readAnkiFile(file: File): Promise<AnkiImport> {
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
      reject(new Error('อ่านสำรับนี้ไม่ได้ ลองรีเฟรชหน้าเว็บแล้วเลือกไฟล์อีกครั้ง'))
    })
    file.arrayBuffer().then(
      (data) => worker.postMessage({ data, fileName: file.name }, [data]),
      () => {
        finish()
        reject(new Error('เปิดไฟล์นี้ไม่ได้'))
      },
    )
  })
}
