import type { Locale } from '@/lib/i18n'

export interface FaqItem {
  question: string
  answer: string
}

/** Frequently asked questions rendered in HTML and FAQPage structured data. */
export const FAQ_BY_LOCALE: Record<Locale, FaqItem[]> = {
  th: [
    {
      question: 'FSRS คืออะไร?',
      answer:
        'FSRS (Free Spaced Repetition Scheduler) คืออัลกอริทึมการทบทวนแบบเว้นระยะแบบโอเพนซอร์ส โดยจำลองความจำของการ์ดแต่ละใบด้วยตัวเลขสามค่า ได้แก่ ความยาก (Difficulty) ความเสถียรของความจำ (Stability) และโอกาสในการนึกออก (Retrievability) เพื่อจัดตารางทบทวนในช่วงเวลาที่โอกาสนึกออกลดลงถึงเป้าหมายที่คุณกำหนดไว้',
    },
    {
      question: 'FSRS แตกต่างจากอัลกอริทึมเก่าอย่าง SM-2 อย่างไร?',
      answer:
        'SM-2 คูณช่วงเวลาทบทวนด้วยค่าคงที่และไม่เคยประเมินความน่าจะเป็นในการจำได้จริง แต่ FSRS คาดการณ์โอกาสจำได้โดยตรง ผ่านการเทรนจากข้อมูลการทบทวนจริงจำนวนมาก และสามารถปรับให้เข้ากับสถิติส่วนตัวของคุณได้ จึงทำนายช่วงเวลาลืมได้แม่นยำกว่าและลดการทบทวนที่สูญเปล่า',
    },
    {
      question: 'จำเป็นต้องสมัครบัญชีไหม?',
      answer:
        'ไม่ต้อง Ebbflow เก็บข้อมูลทั้งหมดไว้ในเบราว์เซอร์ของคุณและใช้งานได้ทันทีโดยไม่ต้องลงชื่อเข้าใช้ การซิงก์ข้ามอุปกรณ์เป็นตัวเลือกเสริมที่ขึ้นอยู่กับผู้ให้บริการโฮสต์ หากโฮสต์เปิดใช้งานและตั้งค่าวิธีเข้าสู่ระบบไว้ คุณจึงจะเลือกเข้าสู่ระบบและเปิดซิงก์ได้',
    },
    {
      question: 'ข้อมูลของฉันเป็นส่วนตัวหรือไม่?',
      answer:
        'โดยปกติการ์ดและประวัติการทบทวนจะอยู่ในเบราว์เซอร์ หากคุณเปิดซิงก์ แอปจะส่งสำรับ การ์ด ไฟล์ และประวัติไปยังเซิร์ฟเวอร์ที่ให้บริการ Ebbflow นี้ การปรับค่า FSRS ทำในเครื่องเสมอ',
    },
    {
      question: 'ถ้าล้างข้อมูลเบราว์เซอร์ การ์ดของฉันจะหายไหม?',
      answer:
        'การล้างข้อมูลเว็บไซต์จะลบการ์ดในเครื่อง รวมถึงการแก้ไขที่ยังไม่ได้ซิงก์ แนะนำให้ดาวน์โหลดไฟล์สำรองจากหน้านำเข้าและสำรองข้อมูลเป็นประจำ',
    },
    {
      question: 'นำเข้าแฟลชการ์ดที่มีอยู่แล้วได้ไหม?',
      answer:
        'ได้ นำเข้าไฟล์ CSV และสำรับ Anki (.apkg) ได้ที่หน้านำเข้าและสำรองข้อมูล พร้อมรูปภาพ เสียง และประวัติการทบทวนเดิม เพื่อให้ FSRS คำนวณต่อจากสิ่งที่คุณเรียนรู้ไปแล้วได้ทันที',
    },
    {
      question: 'ตอนนี้ Ebbflow พร้อมใช้งานจริงแล้วหรือยัง?',
      answer:
        'พร้อมใช้งานในเบราว์เซอร์แล้ว ทั้งการสร้างสำรับและการ์ด (พื้นฐาน ไป-กลับ เติมคำ สมการ LaTeX รูปภาพ เสียง) การจัดตารางด้วย FSRS-7 การนำเข้าไฟล์ CSV และ Anki (.apkg) การส่งออก CSV และสำรองข้อมูล JSON สถิติพร้อมคาดการณ์ 30 วัน การปรับน้ำหนัก FSRS ในเครื่อง และการใช้งานแบบออฟไลน์ ส่วนซิงก์ข้ามอุปกรณ์เป็นตัวเลือกเสริมแบบโฮสต์เองขึ้นอยู่กับผู้ให้บริการโฮสต์',
    },
  ],
  en: [
    {
      question: 'What is FSRS?',
      answer:
        'FSRS (Free Spaced Repetition Scheduler) is an open-source spaced repetition algorithm. It models each card with three numbers — Difficulty, Stability, and Retrievability — and schedules the next review right when your recall probability drops to your target.',
    },
    {
      question: 'How does FSRS differ from older algorithms like SM-2?',
      answer:
        'SM-2 multiplies intervals by fixed factors and never estimates your actual recall probability. FSRS predicts recall directly, is trained on large real-world review datasets, and can be optimised to your own review history — reducing unnecessary reviews while keeping retention high.',
    },
    {
      question: 'Do I need an account?',
      answer:
        'No. Ebbflow stores everything locally in your browser and works right away without signing in. Cross-device sync is optional and depends on the host — if your host enables sync and configures sign-in methods, you can opt in whenever you like.',
    },
    {
      question: 'Is my data private?',
      answer:
        'By default your cards and review history stay in your browser. If you opt in to sync, your decks, cards, media, and review history are synced with the server hosting this Ebbflow instance. FSRS parameter optimisation always runs locally in your browser.',
    },
    {
      question: 'Will clearing browser data delete my cards?',
      answer:
        'Clearing site data removes local cards, including any unsynced changes. We recommend downloading a full JSON backup from the Import & Backup page periodically.',
    },
    {
      question: 'Can I import my existing flashcards?',
      answer:
        'Yes. You can import CSV files and Anki (.apkg) packages on the Import & Backup page — including images, audio, and review history — so FSRS picks up right where you left off.',
    },
    {
      question: 'Is Ebbflow ready for daily use?',
      answer:
        'Yes. Decks, Basic/Reversed/Cloze notes, LaTeX math, images and audio, FSRS-7 scheduling, CSV and Anki (.apkg) import, CSV export and full JSON backup, statistics with a 30-day forecast, in-browser FSRS parameter optimisation, and offline PWA support are all available now. Optional self-hosted sync depends on the host.',
    },
  ],
}

export const FAQ: FaqItem[] = FAQ_BY_LOCALE.th

export function getFaq(locale: Locale): FaqItem[] {
  return FAQ_BY_LOCALE[locale]
}
