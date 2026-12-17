import { readFile } from 'node:fs/promises'
import { betterAuth } from 'better-auth'
import { getMigrations } from 'better-auth/db/migration'
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node'
import { magicLink } from 'better-auth/plugins'
import { createTransport } from 'nodemailer'
import { Pool } from 'pg'
import { isMediaName, isSoundName } from '../src/lib/media-name.ts'

const env = process.env
const origin = new URL(env.BETTER_AUTH_URL).origin
const database = new Pool()
const mail = env.SMTP_URL && env.MAIL_FROM && createTransport(env.SMTP_URL)
const socialProviders = {}
for (const provider of ['google', 'github']) {
  const clientId = env[provider.toUpperCase() + '_CLIENT_ID']
  const clientSecret = env[provider.toUpperCase() + '_CLIENT_SECRET']
  if (clientId && clientSecret) socialProviders[provider] = { clientId, clientSecret }
}
const auth = betterAuth({
  baseURL: origin,
  database,
  socialProviders,
  plugins: mail
    ? [
        magicLink({
          storeToken: 'hashed',
          async sendMagicLink({ email, url }) {
            await mail.sendMail({
              from: env.MAIL_FROM,
              to: email,
              subject: 'เข้าสู่ระบบ Ebbflow',
              text: 'ลิงก์เข้าสู่ระบบ Ebbflow\n' + url,
            })
          },
        }),
      ]
    : [],
})
const handler = toNodeHandler(auth)
await (await getMigrations(auth.options)).runMigrations()
await database.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'))

const stamps = {
  decks: 'updatedAt',
  deckConfigs: 'updatedAt',
  notes: 'updatedAt',
  cards: 'updatedAt',
  reviewLogs: 'reviewedAt',
  media: 'updatedAt',
  undo: 'updatedAt',
}
const text = (value) => typeof value === 'string' && value.length > 0
function memory(row) {
  return (
    [0, 1, 2, 3].includes(row?.state) &&
    [row.due, row.stability, row.difficulty].every(Number.isFinite)
  )
}
function valid(change) {
  const { kind, payload: row } = change ?? {}
  if (
    typeof kind !== 'string' ||
    !Object.hasOwn(stamps, kind) ||
    !text(row?.id) ||
    row.id.length > 512 ||
    !Number.isSafeInteger(row[stamps[kind]])
  )
    return false
  switch (kind) {
    case 'decks':
      return text(row.name)
    case 'notes':
      return (
        text(row.deckId) &&
        ['basic', 'basic-reversed', 'cloze'].includes(row.type) &&
        Boolean(row.fields) &&
        typeof row.fields === 'object' &&
        !Array.isArray(row.fields) &&
        Object.values(row.fields).every((v) => typeof v === 'string')
      )
    case 'cards':
      return (
        text(row.deckId) &&
        text(row.noteId) &&
        Number.isSafeInteger(row.ordinal) &&
        memory(row)
      )
    case 'reviewLogs':
      return (
        text(row.deckId) &&
        text(row.noteId) &&
        text(row.cardId) &&
        [1, 2, 3, 4].includes(row.rating) &&
        memory(row.before)
      )
    case 'media':
      return (
        row.name === row.id &&
        text(row.mime) &&
        ((isSoundName(row.name) && row.mime.startsWith('audio/')) ||
          (isMediaName(row.name) && row.mime.startsWith('image/'))) &&
        typeof row.data === 'string' &&
        Buffer.from(row.data, 'base64').toString('base64') === row.data
      )
    default:
      return true
  }
}

async function exchange(user, cursor, changes) {
  const client = await database.connect()
  try {
    await client.query('begin')
    // Serialize each account's commits so no later revision can hide an uncommitted one.
    await client.query(
      "select set_config('app.user_id',$1,true),pg_advisory_xact_lock(hashtextextended($1,0))",
      [user],
    )
    if (changes.length)
      await client.query(
        `
      insert into sync_records(user_id,kind,id,updated_at,payload)
      select $1, kind, payload->>'id', (payload->>case when kind='reviewLogs' then 'reviewedAt' else 'updatedAt' end)::bigint, payload
      from jsonb_to_recordset($2) as rows(kind text,payload jsonb)
      on conflict (user_id,kind,id) do update
      set updated_at=excluded.updated_at, payload=excluded.payload, revision=default
      where sync_records.kind not in ('reviewLogs','undo') and excluded.updated_at > sync_records.updated_at`,
        [user, JSON.stringify(changes)],
      )
    // Bound the response even when there are many large audio files.
    const { rows } = await client.query(
      `
      with page as (
        select kind, payload, revision, pg_column_size(payload) as bytes
        from sync_records where user_id=$1 and revision>$2 order by revision limit 500
      )
      select kind, payload, revision::text as rev from (
        select *, sum(bytes) over (order by revision) as total from page
      ) batch where total-bytes < 1048576 order by revision`,
      [user, cursor],
    )
    await client.query('commit')
    return rows
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(data))
}

export async function api(req, res, path) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (path.startsWith('/api/auth/')) return await handler(req, res)
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) })
    if (path === '/api/account' && req.method === 'GET')
      return json(res, 200, {
        providers: [...Object.keys(socialProviders), ...(mail ? ['email'] : [])],
        user: session ? { id: session.user.id, email: session.user.email } : null,
      })
    if (path !== '/api/sync' || req.method !== 'POST') return json(res, 404, null)
    if (!session) return json(res, 401, null)
    if (
      req.headers.origin !== origin ||
      req.headers['content-type'] !== 'application/json'
    )
      return json(res, 403, null)
    let size = 0
    const chunks = []
    for await (const chunk of req) {
      size += chunk.length
      if (size > 16 * 1024 * 1024) return json(res, 413, null)
      chunks.push(chunk)
    }
    const { account, cursor, changes } =
      JSON.parse(Buffer.concat(chunks).toString()) ?? {}
    if (account !== session.user.id) return json(res, 403, null)
    if (
      typeof cursor !== 'string' ||
      !/^\d{1,18}$/.test(cursor) ||
      !Array.isArray(changes) ||
      changes.length > 500 ||
      !changes.every(valid) ||
      new Set(changes.map(({ kind, payload }) => kind + ':' + payload.id)).size !==
        changes.length
    )
      return json(res, 400, null)
    return json(res, 200, await exchange(session.user.id, cursor, changes))
  } catch (error) {
    if (error instanceof SyntaxError) return json(res, 400, null)
    console.error('API error', error.code ?? error.name)
    return json(res, 500, null)
  }
}
