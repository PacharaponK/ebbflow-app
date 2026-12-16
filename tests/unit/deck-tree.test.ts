import type { Deck } from '@/db/types'
import {
  ancestorNames,
  buildDeckTree,
  displayDeckName,
  flattenTree,
  isWithin,
  leafName,
  normalizeDeckName,
  parentName,
  subtreeIds,
} from '@/lib/deck-tree'

function deck(id: string, name: string, createdAt = 0): Deck {
  return { id, name, configId: 'default', createdAt, updatedAt: 0 }
}

describe('deck names', () => {
  it('trims each part and rejects empty parts', () => {
    expect(normalizeDeckName('  ภาษา :: ญี่ปุ่น ')).toBe('ภาษา::ญี่ปุ่น')
    expect(() => normalizeDeckName('   ')).toThrow('กรุณาระบุชื่อสำรับ')
    expect(() => normalizeDeckName('ภาษา::')).toThrow('ชื่อสำรับย่อยต้องไม่ว่าง')
    expect(() => normalizeDeckName('::ญี่ปุ่น')).toThrow('ชื่อสำรับย่อยต้องไม่ว่าง')
  })

  it('splits names into parent, leaf and ancestors', () => {
    expect(leafName('A::B::C')).toBe('C')
    expect(leafName('A')).toBe('A')
    expect(parentName('A::B::C')).toBe('A::B')
    expect(parentName('A')).toBeNull()
    expect(ancestorNames('A::B::C')).toEqual(['A', 'A::B'])
    expect(ancestorNames('A')).toEqual([])
    expect(displayDeckName('A::B')).toBe('A › B')
  })

  it('tells whether a name is inside another', () => {
    expect(isWithin('A::B', 'A')).toBe(true)
    expect(isWithin('A', 'A')).toBe(true)
    expect(isWithin('AB', 'A')).toBe(false)
  })
})

describe('buildDeckTree', () => {
  const decks = [
    deck('a', 'ภาษา'),
    deck('b', 'ภาษา::ญี่ปุ่น'),
    deck('c', 'การแพทย์'),
    deck('d', 'ภาษา::ญี่ปุ่น::คันจิ'),
    deck('e', 'ภาษา::อังกฤษ'),
    deck('f', 'ไม่มีแม่::ลูก'),
    deck('g', 'ภาษา'),
  ]

  it('nests decks by name and keeps sibling order', () => {
    const roots = buildDeckTree(decks)
    expect(roots.map((node) => node.label)).toEqual([
      'ภาษา',
      'การแพทย์',
      'ไม่มีแม่::ลูก',
      'ภาษา',
    ])
    const language = roots[0]!
    expect(language.children.map((node) => node.label)).toEqual(['ญี่ปุ่น', 'อังกฤษ'])
    expect(language.children[0]!.children[0]!.depth).toBe(2)
    expect(flattenTree(roots).map((node) => node.deck.id)).toEqual([
      'a',
      'b',
      'd',
      'e',
      'c',
      'f',
      'g',
    ])
  })

  it('lists a deck with everything inside it', () => {
    expect(subtreeIds(decks, 'a')).toEqual(['a', 'b', 'd', 'e'])
    expect(subtreeIds(decks, 'b')).toEqual(['b', 'd'])
    // The second deck with the same name gets no children.
    expect(subtreeIds(decks, 'g')).toEqual(['g'])
    expect(subtreeIds(decks, 'missing')).toEqual([])
  })
})
