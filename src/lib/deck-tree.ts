import type { Deck, ID } from '@/db/types'
import { t } from './i18n'

/** Separates a parent deck's name from its child's: "ภาษา::ญี่ปุ่น". */
export const DECK_SEPARATOR = '::'

/**
 * Trims each part of a deck name ("ภาษา :: ญี่ปุ่น" → "ภาษา::ญี่ปุ่น"). Throws when the
 * name or any part of it is empty.
 */
export function normalizeDeckName(name: string): string {
  const parts = name.split(DECK_SEPARATOR).map((part) => part.trim())
  if (parts.every((part) => part === ''))
    throw new Error(t('กรุณาระบุชื่อสำรับ', 'Please enter a deck name'))
  if (parts.some((part) => part === ''))
    throw new Error(t('ชื่อสำรับย่อยต้องไม่ว่าง', 'Subdeck name cannot be empty'))
  return parts.join(DECK_SEPARATOR)
}

/** The last part of a deck name: what the deck is called inside its parent. */
export function leafName(name: string): string {
  const index = name.lastIndexOf(DECK_SEPARATOR)
  return index === -1 ? name : name.slice(index + DECK_SEPARATOR.length)
}

/** The parent's full name, or null for a top-level deck. */
export function parentName(name: string): string | null {
  const index = name.lastIndexOf(DECK_SEPARATOR)
  return index === -1 ? null : name.slice(0, index)
}

/** Every ancestor's full name, outermost first: "A::B::C" → ["A", "A::B"]. */
export function ancestorNames(name: string): string[] {
  const parts = name.split(DECK_SEPARATOR)
  return parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join(DECK_SEPARATOR))
}

/** True when `name` is `ancestor` itself or a deck inside it. */
export function isWithin(name: string, ancestor: string): boolean {
  return name === ancestor || name.startsWith(ancestor + DECK_SEPARATOR)
}

/** A full name for people to read: "ภาษา › ญี่ปุ่น". */
export function displayDeckName(name: string): string {
  return name.split(DECK_SEPARATOR).join(' › ')
}

export function sameName(a: string, b: string): boolean {
  return a.toLocaleLowerCase() === b.toLocaleLowerCase()
}

export interface DeckNode {
  deck: Deck
  /** The name shown inside its parent. */
  label: string
  depth: number
  parent: DeckNode | null
  children: DeckNode[]
}

/**
 * Arranges decks by name into a tree, keeping the given order among siblings. A deck whose
 * parent does not exist is shown at the top level under its full name. When two decks share
 * a name, children go under the first.
 */
export function buildDeckTree(decks: readonly Deck[]): DeckNode[] {
  const byName = new Map<string, DeckNode>()
  const nodes = decks.map((deck) => {
    const node: DeckNode = {
      deck,
      label: deck.name,
      depth: 0,
      parent: null,
      children: [],
    }
    const key = deck.name.toLocaleLowerCase()
    if (!byName.has(key)) byName.set(key, node)
    return node
  })
  const roots: DeckNode[] = []
  for (const node of nodes) {
    const parent = parentName(node.deck.name)
    const parentNode = parent ? byName.get(parent.toLocaleLowerCase()) : undefined
    if (parentNode && parentNode !== node) {
      node.parent = parentNode
      node.label = leafName(node.deck.name)
      parentNode.children.push(node)
    } else {
      roots.push(node)
    }
  }
  const setDepth = (node: DeckNode, depth: number) => {
    node.depth = depth
    for (const child of node.children) setDepth(child, depth + 1)
  }
  for (const root of roots) setDepth(root, 0)
  return roots
}

/** The node and everything under it, parents before children. */
export function flattenTree(nodes: readonly DeckNode[]): DeckNode[] {
  return nodes.flatMap((node) => [node, ...flattenTree(node.children)])
}

export function findNode(roots: readonly DeckNode[], id: ID): DeckNode | undefined {
  return flattenTree(roots).find((node) => node.deck.id === id)
}

/** The ids of a deck and every deck inside it. */
export function subtreeIds(decks: readonly Deck[], id: ID): ID[] {
  const node = findNode(buildDeckTree(decks), id)
  return node ? flattenTree([node]).map((item) => item.deck.id) : []
}
