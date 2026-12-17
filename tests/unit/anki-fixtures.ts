import { zstdCompressSync } from 'node:zlib'
import { strToU8, zipSync } from 'fflate'
import initSqlJs, { type Database } from 'sql.js'
import { writeMessage } from '@/lib/import/protobuf'

/**
 * Builds small Anki packages for the tests, in the older layout (`collection.anki2`, JSON
 * models, JSON media list) and the newer one (`meta`, zstd, protobuf). Only the columns
 * the importer reads are filled with meaning; the rest get Anki's defaults.
 */

export interface FixtureModel {
  id: number
  name: string
  cloze?: boolean
  fields: string[]
  /** Question formats, one per card. */
  templates: string[]
  /** Answer formats; none when left out. */
  answers?: string[]
}

export interface FixtureNote {
  id: number
  guid: string
  mid: number
  fields: string[]
  tags?: string
  mod?: number
}

export interface FixtureCard {
  id: number
  nid: number
  did: number
  ord: number
  type?: number
  queue?: number
  due?: number
  ivl?: number
  factor?: number
  reps?: number
  lapses?: number
  mod?: number
  data?: string
  odid?: number
  odue?: number
  flags?: number
}

export interface FixtureReview {
  id: number
  cid: number
  ease: number
  type: number
  time?: number
}

export interface Fixture {
  crt: number
  models: FixtureModel[]
  decks: { id: number; name: string }[]
  notes: FixtureNote[]
  cards: FixtureCard[]
  revlog?: FixtureReview[]
  media?: { name: string; bytes: Uint8Array }[]
}

export const BASIC: FixtureModel = {
  id: 100,
  name: 'Basic',
  fields: ['Front', 'Back'],
  templates: ['{{Front}}'],
}
export const REVERSED: FixtureModel = {
  id: 101,
  name: 'Basic (and reversed card)',
  fields: ['Front', 'Back'],
  templates: ['{{Front}}', '{{Back}}'],
}
export const CLOZE: FixtureModel = {
  id: 102,
  name: 'Cloze',
  cloze: true,
  fields: ['Text', 'Back Extra'],
  templates: ['{{cloze:Text}}'],
}
export const VOCAB: FixtureModel = {
  id: 103,
  name: 'Vocabulary',
  fields: ['Word', 'Reading', 'Meaning'],
  templates: ['{{Word}}', '{{Meaning}}', '{{Reading}}'],
}

let sql: Awaited<ReturnType<typeof initSqlJs>> | null = null
async function sqlJs() {
  sql ??= await initSqlJs()
  return sql
}

function fillShared(db: Database, fixture: Fixture) {
  db.exec(`
    create table notes (id integer primary key, guid text, mid integer, mod integer, usn integer,
      tags text, flds text, sfld text, csum integer, flags integer, data text);
    create table cards (id integer primary key, nid integer, did integer, ord integer,
      mod integer, usn integer, type integer, queue integer, due integer, ivl integer,
      factor integer, reps integer, lapses integer, left integer, odue integer, odid integer,
      flags integer, data text);
    create table revlog (id integer primary key, cid integer, usn integer, ease integer,
      ivl integer, lastIvl integer, factor integer, time integer, type integer);
  `)
  for (const note of fixture.notes) {
    db.run('insert into notes values (?,?,?,?,0,?,?,?,0,0,"")', [
      note.id,
      note.guid,
      note.mid,
      note.mod ?? Math.floor(note.id / 1000),
      note.tags ?? '',
      note.fields.join('\x1f'),
      note.fields[0] ?? '',
    ])
  }
  for (const card of fixture.cards) {
    db.run('insert into cards values (?,?,?,?,?,0,?,?,?,?,?,?,?,0,?,?,?,?)', [
      card.id,
      card.nid,
      card.did,
      card.ord,
      card.mod ?? Math.floor(card.id / 1000),
      card.type ?? 0,
      card.queue ?? card.type ?? 0,
      card.due ?? 0,
      card.ivl ?? 0,
      card.factor ?? 0,
      card.reps ?? 0,
      card.lapses ?? 0,
      card.odue ?? 0,
      card.odid ?? 0,
      card.flags ?? 0,
      card.data ?? '',
    ])
  }
  for (const review of fixture.revlog ?? []) {
    db.run('insert into revlog values (?,?,0,?,0,0,0,?,?)', [
      review.id,
      review.cid,
      review.ease,
      review.time ?? 5000,
      review.type,
    ])
  }
}

/** The package as Anki 2.1 exported it before 2.1.50 ("support older Anki versions"). */
export async function legacyPackage(fixture: Fixture): Promise<Uint8Array> {
  const SQL = await sqlJs()
  const db = new SQL.Database()
  db.exec(
    'create table col (id integer, crt integer, mod integer, scm integer, ver integer, dty integer, usn integer, ls integer, conf text, models text, decks text, dconf text, tags text)',
  )
  const models = Object.fromEntries(
    fixture.models.map((model) => [
      String(model.id),
      {
        id: model.id,
        name: model.name,
        type: model.cloze ? 1 : 0,
        flds: model.fields.map((name, ord) => ({ name, ord })),
        tmpls: model.templates.map((qfmt, ord) => ({
          name: `Card ${ord + 1}`,
          ord,
          qfmt,
          afmt: model.answers?.[ord] ?? '',
        })),
      },
    ]),
  )
  const decks = Object.fromEntries(fixture.decks.map((deck) => [String(deck.id), deck]))
  db.run('insert into col values (1,?,0,0,11,0,0,0,"{}",?,?,"{}","{}")', [
    fixture.crt,
    JSON.stringify(models),
    JSON.stringify(decks),
  ])
  fillShared(db, fixture)
  const files: Record<string, Uint8Array> = { 'collection.anki2': db.export() }
  const mediaMap: Record<string, string> = {}
  fixture.media?.forEach((item, index) => {
    files[String(index)] = item.bytes
    mediaMap[String(index)] = item.name
  })
  files.media = strToU8(JSON.stringify(mediaMap))
  db.close()
  return zipSync(files)
}

const zstd = (bytes: Uint8Array) => new Uint8Array(zstdCompressSync(bytes))

/** The package as current Anki exports it: zstd-compressed, with protobuf metadata. */
export async function modernPackage(fixture: Fixture): Promise<Uint8Array> {
  const SQL = await sqlJs()
  const db = new SQL.Database()
  db.exec(`
    create table col (id integer, crt integer, mod integer, scm integer, ver integer,
      dty integer, usn integer, ls integer, conf text, models text, decks text, dconf text,
      tags text);
    create table notetypes (id integer not null primary key,
      name text not null collate nocase, mtime_secs integer, usn integer, config blob);
    create unique index idx_notetypes_name on notetypes (name);
    create table fields (ntid integer not null, ord integer not null,
      name text not null collate nocase, config blob not null,
      primary key (ntid, ord)) without rowid;
    create unique index idx_fields_name_ntid on fields (name, ntid);
    create table templates (ntid integer not null, ord integer not null,
      name text not null collate nocase, mtime_secs integer, usn integer,
      config blob not null, primary key (ntid, ord)) without rowid;
    create unique index idx_templates_name_ntid on templates (name, ntid);
    create table decks (id integer primary key not null,
      name text not null collate nocase, mtime_secs integer, usn integer,
      common blob, kind blob);
    create unique index idx_decks_name on decks (name);
  `)
  db.run('insert into col values (1,?,0,0,18,0,0,0,"","","","","")', [fixture.crt])
  for (const model of fixture.models) {
    db.run('insert into notetypes values (?,?,0,0,?)', [
      model.id,
      model.name,
      writeMessage([[1, model.cloze ? 1 : 0]]),
    ])
    model.fields.forEach((name, ord) =>
      db.run('insert into fields values (?,?,?,?)', [
        model.id,
        ord,
        name,
        new Uint8Array(),
      ]),
    )
    model.templates.forEach((qfmt, ord) =>
      db.run('insert into templates values (?,?,?,0,0,?)', [
        model.id,
        ord,
        `Card ${ord + 1}`,
        writeMessage([
          [1, qfmt],
          [2, model.answers?.[ord] ?? ''],
        ]),
      ]),
    )
  }
  for (const deck of fixture.decks) {
    db.run('insert into decks values (?,?,0,0,?,?)', [
      deck.id,
      deck.name.replaceAll('::', '\x1f'),
      new Uint8Array(),
      new Uint8Array(),
    ])
  }
  fillShared(db, fixture)
  // Anki declares these names with its own "unicase" collation, which sql.js does not
  // have; write that into the schema the way Anki's files carry it.
  const [[schemaVersion]] = db.exec('pragma schema_version')[0]!.values as [[number]]
  db.exec(`
    pragma writable_schema = on;
    update sqlite_master set sql = replace(sql, 'collate nocase', 'COLLATE unicase');
    pragma writable_schema = off;
    pragma schema_version = ${schemaVersion + 1};
  `)

  const files: Record<string, Uint8Array> = {
    meta: writeMessage([[1, 3]]),
    'collection.anki21b': zstd(db.export()),
    // Current exports also carry an old-format collection that only says "please update".
    'collection.anki2': new Uint8Array([1, 2, 3]),
  }
  const entries = (fixture.media ?? []).map((item, index) => {
    files[String(index)] = zstd(item.bytes)
    return writeMessage([
      [1, item.name],
      [2, item.bytes.length],
    ])
  })
  files.media = zstd(
    writeMessage(entries.map((entry) => [1, entry] as [number, Uint8Array])),
  )
  db.close()
  return zipSync(files)
}

export async function sqlJsForTests() {
  return sqlJs()
}
