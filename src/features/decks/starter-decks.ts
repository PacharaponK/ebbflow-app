import type { EbbflowDB } from '@/db/db'
import { createDeckWithNotes, type CreateDeckNoteInput } from '@/db/repositories'

export type StarterDeckCategory = 'เริ่มต้น' | 'ภาษา' | 'การแพทย์' | 'วิทยาการคอมพิวเตอร์'

export interface StarterDeckTemplate {
  id: string
  name: string
  category: StarterDeckCategory
  badgeClass: string
  description: string
  notes: readonly CreateDeckNoteInput[]
}

export const STARTER_DECK_CATEGORIES: readonly ('ทั้งหมด' | StarterDeckCategory)[] = [
  'ทั้งหมด',
  'เริ่มต้น',
  'ภาษา',
  'การแพทย์',
  'วิทยาการคอมพิวเตอร์',
]

export const STARTER_DECKS: readonly StarterDeckTemplate[] = [
  {
    id: 'tutorial',
    name: 'รู้จัก Ebbflow ใน 5 ใบ',
    category: 'เริ่มต้น',
    badgeClass: 'bg-secondary text-secondary-foreground',
    description: 'ลองตอบ พลิกการ์ด และเลือกคะแนนเพื่อฝึกทบทวนครั้งแรก',
    notes: [
      {
        type: 'basic',
        front: 'ลองนึกคำตอบก่อน แล้วกด “แสดงคำตอบ” หรือ Space — 2 + 3 เท่ากับเท่าไร?',
        back: '5 ถ้านึกออกทันที เลือก “ง่าย” ถ้าจำได้ตามปกติ เลือก “ดี”',
      },
      {
        type: 'basic',
        front: 'ถ้านึกคำตอบไม่ออก ควรเลือกคะแนนไหน?',
        back: 'เลือก “อีกครั้ง” เพื่อฝึกซ้ำ ส่วน “ยาก” ใช้เมื่อจำได้แต่ต้องคิดนาน',
      },
      {
        type: 'basic',
        front: 'ใช้แป้นพิมพ์เลือกคะแนนได้อย่างไร?',
        back: 'หลังดูคำตอบ กด 1 ถึง 4 ตามลำดับปุ่มจากซ้ายไปขวา',
      },
      {
        type: 'basic',
        front: 'ต้องตั้งวันทบทวนเองไหม?',
        back: 'ไม่ต้อง Ebbflow ใช้คะแนนแต่ละครั้งคำนวณวันทบทวนให้ กลับมาดูการ์ดที่ถึงกำหนดได้ทุกวัน',
      },
      {
        type: 'basic',
        front: 'พร้อมสร้างการ์ดของตัวเองแล้วหรือยัง?',
        back: 'กลับไปที่ “สำรับการ์ด” เลือก “สร้างสำรับใหม่” แล้วเพิ่มคำถามสั้น ๆ ทีละข้อ อย่าลืมสำรองข้อมูลด้วย',
      },
    ],
  },
  {
    id: 'jlpt-n5-basics',
    name: 'คำศัพท์ภาษาญี่ปุ่นพื้นฐาน (JLPT N5)',
    category: 'ภาษา',
    badgeClass: 'bg-[#F06CA8]/20 text-[#9D225C] dark:text-[#F7A8CB]',
    description: 'คำศัพท์ที่ใช้บ่อยในระดับ N5 พร้อมตัวคันจิ คำอ่านฮิรางานะ และการ์ดแบบไป-กลับ',
    notes: [
      {
        type: 'basic-reversed',
        front: '食べる (たべる)',
        back: 'กิน, รับประทาน',
        tags: ['jlpt-n5', 'verb'],
      },
      {
        type: 'basic-reversed',
        front: '飲む (のむ)',
        back: 'ดื่ม',
        tags: ['jlpt-n5', 'verb'],
      },
      {
        type: 'basic-reversed',
        front: '行く (いく)',
        back: 'ไป',
        tags: ['jlpt-n5', 'verb'],
      },
      {
        type: 'basic-reversed',
        front: '見る (みる)',
        back: 'ดู, มอง',
        tags: ['jlpt-n5', 'verb'],
      },
      {
        type: 'basic-reversed',
        front: '読む (よむ)',
        back: 'อ่าน',
        tags: ['jlpt-n5', 'verb'],
      },
      {
        type: 'basic-reversed',
        front: '書く (かく)',
        back: 'เขียน',
        tags: ['jlpt-n5', 'verb'],
      },
      {
        type: 'basic-reversed',
        front: '学校 (がっこう)',
        back: 'โรงเรียน',
        tags: ['jlpt-n5', 'noun'],
      },
      {
        type: 'basic-reversed',
        front: '時間 (じかん)',
        back: 'เวลา',
        tags: ['jlpt-n5', 'noun'],
      },
      {
        type: 'basic-reversed',
        front: '友達 (ともだち)',
        back: 'เพื่อน',
        tags: ['jlpt-n5', 'noun'],
      },
      {
        type: 'basic-reversed',
        front: '新しい (あたらしい)',
        back: 'ใหม่',
        tags: ['jlpt-n5', 'adjective'],
      },
    ],
  },
  {
    id: 'academic-english-vocab',
    name: 'คำศัพท์ภาษาอังกฤษเชิงวิชาการ',
    category: 'ภาษา',
    badgeClass: 'bg-[#3E63DD]/15 text-[#2241A8] dark:bg-[#7B96FF]/20 dark:text-[#B4C3FF]',
    description: 'คำศัพท์สำคัญสำหรับการอ่านบทความวิชาการและข้อสอบ IELTS พร้อมความหมายภาษาไทย',
    notes: [
      {
        type: 'basic',
        front: 'Ubiquitous (adj.)',
        back: 'มีอยู่ทั่วไปทุกหนทุกแห่ง',
        tags: ['academic', 'ielts'],
      },
      {
        type: 'basic',
        front: 'Mitigate (v.)',
        back: 'บรรเทา, ลดความรุนแรงของปัญหาหรือผลกระทบ',
        tags: ['academic', 'ielts'],
      },
      {
        type: 'basic',
        front: 'Empirical (adj.)',
        back: 'เชิงประจักษ์ — อิงจากการสังเกตและการทดลองจริง',
        tags: ['academic', 'research'],
      },
      {
        type: 'basic',
        front: 'Ambiguous (adj.)',
        back: 'กำกวม, ตีความได้หลายความหมาย',
        tags: ['academic', 'ielts'],
      },
      {
        type: 'basic',
        front: 'Corroborate (v.)',
        back: 'ยืนยันหรือสนับสนุนด้วยหลักฐานเพิ่มเติม',
        tags: ['academic', 'research'],
      },
      {
        type: 'basic',
        front: 'Discrepancy (n.)',
        back: 'ความคลาดเคลื่อน, ความไม่สอดคล้องกันของข้อมูล',
        tags: ['academic', 'ielts'],
      },
      {
        type: 'basic',
        front: 'Pragmatic (adj.)',
        back: 'เน้นผลลัพธ์และการใช้งานจริงมากกว่าทฤษฎีล้วน',
        tags: ['academic', 'ielts'],
      },
      {
        type: 'basic',
        front: 'Synthesize (v.)',
        back: 'สังเคราะห์, รวมแนวคิดหรือข้อมูลหลายส่วนเข้าด้วยกัน',
        tags: ['academic', 'research'],
      },
      {
        type: 'basic',
        front: 'Prevalent (adj.)',
        back: 'แพร่หลาย, พบเห็นได้ทั่วไปในวงกว้าง',
        tags: ['academic', 'ielts'],
      },
      {
        type: 'basic',
        front: 'Inherent (adj.)',
        back: 'ติดตัวมาแต่เดิม, เป็นธรรมชาติของสิ่งนั้นเอง',
        tags: ['academic', 'ielts'],
      },
    ],
  },
  {
    id: 'medical-anatomy-vocab',
    name: 'คำศัพท์การแพทย์และกายวิภาคศาสตร์',
    category: 'การแพทย์',
    badgeClass: 'bg-[#A78BFA]/20 text-[#5B35B8] dark:text-[#CDBEFD]',
    description: 'คำศัพท์พื้นฐานด้านกายวิภาคศาสตร์ เส้นประสาทสมอง และคำบอกทิศทางทางการแพทย์',
    notes: [
      {
        type: 'basic',
        front: 'Anterior vs. Posterior',
        back: 'Anterior = ด้านหน้า (Ventral) / Posterior = ด้านหลัง (Dorsal)',
        tags: ['anatomy', 'directional'],
      },
      {
        type: 'basic',
        front: 'Proximal vs. Distal',
        back: 'Proximal = ใกล้จุดเริ่มต้นของรยางค์มากกว่า / Distal = ไกลจุดเริ่มต้นมากกว่า',
        tags: ['anatomy', 'directional'],
      },
      {
        type: 'basic',
        front: 'CN VII (Facial nerve) ออกจากกะโหลกศีรษะผ่านช่องใด?',
        back: 'Stylomastoid foramen — ควบคุมกล้ามเนื้อแสดงสีหน้าและการรับรส 2/3 หน้าของลิ้น',
        tags: ['neuroanatomy', 'cranial-nerve'],
      },
      {
        type: 'basic',
        front: 'CN X (Vagus nerve) มีบทบาทหลักอย่างไร?',
        back: 'เส้นประสาทสมองคู่ที่ 10 — ควบคุมระบบพาราซิมพาเทติกไปยังหัวใจ ปอด และทางเดินอาหาร',
        tags: ['neuroanatomy', 'cranial-nerve'],
      },
      {
        type: 'basic',
        front: 'SA Node (Sinoatrial node) อยู่ที่ใดและทำหน้าที่อะไร?',
        back: 'ผนังหัวใจห้องบนขวา (Right atrium) — ทำหน้าที่เป็นตัวกำหนดจังหวะการเต้นหัวใจหลัก (Pacemaker)',
        tags: ['cardiology'],
      },
      {
        type: 'basic',
        front: 'Homeostasis หมายถึงอะไร?',
        back: 'การรักษาสมดุลของสภาพแวดล้อมภายในร่างกาย เช่น อุณหภูมิ ค่า pH และระดับน้ำตาล',
        tags: ['physiology'],
      },
      {
        type: 'basic',
        front: 'Tachycardia กับ Bradycardia ต่างกันอย่างไร?',
        back: 'Tachycardia = หัวใจเต้นเร็วกว่าปกติ (>100 ครั้ง/นาที) / Bradycardia = ช้ากว่าปกติ (<60 ครั้ง/นาที)',
        tags: ['cardiology', 'terminology'],
      },
      {
        type: 'basic',
        front: 'Dyspnea หมายถึงอาการใด?',
        back: 'อาการหายใจลำบาก หรือรู้สึกเหนื่อยหอบ',
        tags: ['terminology'],
      },
      {
        type: 'basic',
        front: 'Nephron คืออะไร?',
        back: 'หน่วยทำงานพื้นฐานของไต ทำหน้าที่กรองเลือด ดูดกลับ และขับของเสียออกเป็นปัสสาวะ',
        tags: ['renal', 'anatomy'],
      },
      {
        type: 'basic',
        front: 'Mitral (Bicuspid) valve กั้นระหว่างห้องใดของหัวใจ?',
        back: 'กั้นระหว่างหัวใจห้องบนซ้าย (Left atrium) และหัวใจห้องล่างซ้าย (Left ventricle)',
        tags: ['cardiology', 'anatomy'],
      },
    ],
  },
  {
    id: 'algorithms-data-structures',
    name: 'อัลกอริทึมและโครงสร้างข้อมูล',
    category: 'วิทยาการคอมพิวเตอร์',
    badgeClass: 'bg-[#F5A63B]/20 text-state-learn-ink',
    description: 'สรุปความซับซ้อนเชิงเวลา (Big-O) และหลักการทำงานของโครงสร้างข้อมูลยอดนิยม',
    notes: [
      {
        type: 'basic',
        front: 'Time complexity ของ Binary Search ในอาร์เรย์ที่เรียงลำดับแล้วคือเท่าใด?',
        back: 'O(log n) ในกรณีเฉลี่ยและกรณีแย่ที่สุด เพราะตัดขอบเขตการค้นหาลงครึ่งหนึ่งทุกรอบ',
        tags: ['algorithms', 'search'],
      },
      {
        type: 'basic',
        front: 'Time complexity ของ Dijkstra เมื่อใช้ Binary Heap คือเท่าใด?',
        back: 'O((V + E) log V) สำหรับกราฟที่น้ำหนักเส้นเชื่อมไม่เป็นลบ',
        tags: ['algorithms', 'graph'],
      },
      {
        type: 'basic',
        front: 'Hash Table มี Time complexity ของการค้นหาและแทรกข้อมูลเป็นเท่าใด?',
        back: 'เฉลี่ย O(1) และกรณีแย่ที่สุด O(n) เมื่อเกิด Hash collision จำนวนมาก',
        tags: ['data-structures'],
      },
      {
        type: 'basic',
        front: 'Stack กับ Queue แตกต่างกันที่หลักการลำดับข้อมูลอย่างไร?',
        back: 'Stack ใช้ LIFO (เข้าหลังออกก่อน) ส่วน Queue ใช้ FIFO (เข้าก่อนออกก่อน)',
        tags: ['data-structures'],
      },
      {
        type: 'basic',
        front: 'Merge Sort มี Time และ Space complexity เท่าใด?',
        back: 'Time: O(n log n) ทุกกรณี (Best, Average, Worst) และ Space: O(n)',
        tags: ['algorithms', 'sorting'],
      },
      {
        type: 'basic',
        front: 'การท่องต้นไม้แบบ BFS (Breadth-First Search) ใช้โครงสร้างข้อมูลใดช่วยจำลองคิว?',
        back: 'Queue เพื่อเยี่ยมชมโหนดทีละระดับจากใกล้รากที่สุดออกไป',
        tags: ['algorithms', 'graph'],
      },
      {
        type: 'basic',
        front: 'In-order traversal บน Binary Search Tree (BST) จะให้ลำดับค่าแบบใด?',
        back: 'ให้ลำดับค่าที่เรียงจากน้อยไปมาก (Sorted ascending order)',
        tags: ['data-structures', 'tree'],
      },
      {
        type: 'basic',
        front: 'Dynamic Programming ใช้แก้ปัญหาที่มีคุณสมบัติสำคัญ 2 ข้อใด?',
        back: 'Optimal Substructure (ปัญหาย่อยดีที่สุด) และ Overlapping Subproblems (ปัญหาย่อยซ้ำซ้อน)',
        tags: ['algorithms', 'dp'],
      },
    ],
  },
]

export const TUTORIAL_DECK: StarterDeckTemplate = STARTER_DECKS[0]!

export function countStarterCards(template: StarterDeckTemplate): number {
  return template.notes.reduce(
    (sum, note) => sum + (note.type === 'basic-reversed' ? 2 : 1),
    0,
  )
}

/** Installs a ready-to-use starter deck into IndexedDB atomically. */
export async function installStarterDeck(
  template: StarterDeckTemplate,
  now = Date.now(),
  database?: EbbflowDB,
) {
  return createDeckWithNotes(
    {
      name: template.name,
      description: template.description,
      notes: template.notes,
    },
    now,
    database,
  )
}
