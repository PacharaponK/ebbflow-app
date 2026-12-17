/**
 * Just enough protocol-buffer reading for Anki's newer packages: the `meta` file, the
 * `media` list and the notetype/template settings stored as protobuf in the collection.
 * Reads one message level; callers decode nested messages by reading their bytes again.
 */

export type ProtoValue = number | Uint8Array

/** Field number → values (a repeated field has several). */
export type ProtoMessage = Map<number, ProtoValue[]>

function readVarint(bytes: Uint8Array, start: number): [value: number, next: number] {
  let value = 0
  let shift = 0
  let i = start
  for (;;) {
    if (i >= bytes.length) throw new Error('protobuf: truncated varint')
    const byte = bytes[i++]!
    // Multiply rather than shift: shifts are 32-bit in JavaScript.
    value += (byte & 0x7f) * 2 ** shift
    if ((byte & 0x80) === 0) return [value, i]
    shift += 7
    if (shift > 63) throw new Error('protobuf: varint too long')
  }
}

export function readMessage(bytes: Uint8Array): ProtoMessage {
  const message: ProtoMessage = new Map()
  let i = 0
  while (i < bytes.length) {
    const [key, afterKey] = readVarint(bytes, i)
    const field = Math.floor(key / 8)
    const wire = key % 8
    let value: ProtoValue
    if (wire === 0) {
      ;[value, i] = readVarint(bytes, afterKey)
    } else if (wire === 2) {
      const [length, afterLength] = readVarint(bytes, afterKey)
      value = bytes.subarray(afterLength, afterLength + length)
      i = afterLength + length
    } else if (wire === 1) {
      value = bytes.subarray(afterKey, afterKey + 8)
      i = afterKey + 8
    } else if (wire === 5) {
      value = bytes.subarray(afterKey, afterKey + 4)
      i = afterKey + 4
    } else {
      throw new Error(`protobuf: unsupported wire type ${wire}`)
    }
    const values = message.get(field)
    if (values) values.push(value)
    else message.set(field, [value])
  }
  return message
}

export function protoNumber(message: ProtoMessage, field: number, fallback = 0): number {
  const value = message.get(field)?.[0]
  return typeof value === 'number' ? value : fallback
}

export function protoBytes(message: ProtoMessage, field: number): Uint8Array[] {
  return (message.get(field) ?? []).filter(
    (value): value is Uint8Array => value instanceof Uint8Array,
  )
}

export function protoString(message: ProtoMessage, field: number): string {
  const value = protoBytes(message, field)[0]
  return value ? new TextDecoder().decode(value) : ''
}

// ---- writing, for building test packages ------------------------------------------

function varint(value: number): number[] {
  const out: number[] = []
  let rest = value
  while (rest >= 0x80) {
    out.push((rest % 0x80) | 0x80)
    rest = Math.floor(rest / 0x80)
  }
  out.push(rest)
  return out
}

/** Encodes fields in order: numbers as varints, strings and bytes as length-delimited. */
export function writeMessage(
  fields: readonly [field: number, value: number | string | Uint8Array][],
): Uint8Array {
  const out: number[] = []
  for (const [field, value] of fields) {
    if (typeof value === 'number') {
      out.push(...varint(field * 8), ...varint(value))
    } else {
      const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value
      out.push(...varint(field * 8 + 2), ...varint(bytes.length), ...bytes)
    }
  }
  return new Uint8Array(out)
}
