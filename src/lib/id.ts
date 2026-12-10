import type { ID } from '@/db/types'

/** Generates a random UUID for local-first records. */
export function newId(): ID {
  return crypto.randomUUID()
}
