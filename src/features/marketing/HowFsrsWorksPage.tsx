import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { FSRS6_DEFAULT_WEIGHTS } from 'ts-fsrs/models/fsrs-6'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/button'
import { DEFAULT_DECAY, intervalForRetention } from '@/lib/memory'
import { articleSchema, breadcrumbSchema } from '@/lib/structured-data'
import { ForgettingCurveChart } from './ForgettingCurveChart'

const PATH = '/how-fsrs-works'
const PUBLISHED = '2026-12-07'
const MODIFIED = '2026-12-07'
const TITLE = 'การทำงานของ FSRS: โมเดลความจำเบื้องหลังการทบทวนแบบเว้นระยะสมัยใหม่'
const DESCRIPTION =
  'คู่มือเข้าใจง่ายเกี่ยวกับ FSRS (Free Spaced Repetition Scheduler): เส้นโค้งแห่งการลืม ค่าความยาก ความเสถียร โอกาสนึกออก วิธีอัปเดตหลังทบทวน และการเลือกเป้าหมายการจำ'
const OG_IMAGE = {
  path: '/og/how-fsrs-works.png',
  alt: 'การทำงานของ FSRS: อธิบายค่าความยาก ความเสถียร และโอกาสนึกออก',
  width: 1200,
  height: 630,
}

const SECTIONS = [
  { id: 'forgetting-curve', title: 'เส้นโค้งแห่งการลืม' },
  { id: 'three-numbers', title: 'ตัวเลขสามค่าต่อการ์ดหนึ่งใบ' },
  { id: 'reviews', title: 'การทบทวนเปลี่ยนอะไรบ้าง' },
  { id: 'desired-retention', title: 'การเลือกอัตราการจำที่ต้องการ' },
  { id: 'personalised', title: 'พารามิเตอร์เฉพาะบุคคล' },
  { id: 'versions', title: 'FSRS-6 และ FSRS-7' },
  { id: 'further-reading', title: 'อ่านเพิ่มเติม' },
] as const

const RATINGS = ['ทวนใหม่', 'ยาก', 'ดี', 'ง่าย'] as const
const EXAMPLE_STABILITY = 10
const RETENTION_ROWS = [0.8, 0.85, 0.9, 0.95, 0.97]

function formatDays(days: number): string {
  if (days < 1) return `${Math.round(days * 24)} ชั่วโมง`
  const rounded = days < 10 ? Math.round(days * 10) / 10 : Math.round(days)
  return `${rounded} วัน`
}

function Section({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2
        id={id}
        className="scroll-mt-8 font-display text-3xl leading-snug font-bold tracking-tight"
      >
        {title}
      </h2>
      {children}
    </section>
  )
}

/** สมการเส้นโค้งแห่งการลืมของ FSRS ในรูปแบบ MathML ที่เข้าถึงได้และเรนเดอร์โดยเบราว์เซอร์โดยตรง */
function ForgettingCurveFormula() {
  return (
    <div className="overflow-x-auto rounded-2xl border bg-card px-5 py-4 text-xl">
      <math display="block" className="font-serif">
        <mi>R</mi>
        <mo>(</mo>
        <mi>t</mi>
        <mo>,</mo>
        <mi>S</mi>
        <mo>)</mo>
        <mo>=</mo>
        <msup>
          <mrow>
            <mo>(</mo>
            <mn>1</mn>
            <mo>+</mo>
            <mi>F</mi>
            <mo>·</mo>
            <mfrac>
              <mi>t</mi>
              <mi>S</mi>
            </mfrac>
            <mo>)</mo>
          </mrow>
          <mrow>
            <mo>−</mo>
            <mi>d</mi>
          </mrow>
        </msup>
      </math>
    </div>
  )
}

export function HowFsrsWorksPage() {
  const decay = DEFAULT_DECAY

  return (
    <>
      <Seo
        title="การทำงานของ FSRS"
        description={DESCRIPTION}
        path={PATH}
        ogType="article"
        image={OG_IMAGE}
        article={{ publishedTime: PUBLISHED, modifiedTime: MODIFIED, section: 'คู่มือ' }}
        jsonLd={[
          articleSchema({
            path: PATH,
            headline: TITLE,
            description: DESCRIPTION,
            imagePath: OG_IMAGE.path,
            datePublished: PUBLISHED,
            dateModified: MODIFIED,
          }),
          breadcrumbSchema([
            { name: 'หน้าหลัก', path: '/' },
            { name: 'การทำงานของ FSRS', path: PATH },
          ]),
        ]}
      />

      <article className="mx-auto w-full max-w-3xl px-6 pt-12 pb-24">
        <nav aria-label="เส้นทางนำทาง" className="text-sm text-muted-foreground">
          <ol className="flex gap-2">
            <li>
              <Link to="/" className="rounded-sm hover:text-foreground">
                หน้าหลัก
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-foreground">
              การทำงานของ FSRS
            </li>
          </ol>
        </nav>

        <header className="mt-8 flex flex-col gap-5 border-b pb-10">
          <h1 className="font-display text-4xl leading-[1.2] font-bold tracking-tight text-balance sm:text-5xl">
            {TITLE}
          </h1>
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            FSRS (Free Spaced Repetition Scheduler)
            เป็นผู้ตัดสินใจว่าคุณควรเห็นแฟลชการ์ดแต่ละใบอีกครั้งเมื่อใด แทนที่จะใช้กฎตายตัว FSRS
            ใช้โมเดลทางคณิตศาสตร์ของความจำ
            เพื่อทำนายช่วงเวลาที่คุณกำลังจะลืมและจัดคิวทบทวนก่อนหน้านั้นเล็กน้อย
            คู่มือนี้จะอธิบายหลักการทำงานทั้งหมดอย่างเรียบง่ายโดยไม่ต้องมีพื้นฐานคณิตศาสตร์มาก่อน
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            เผยแพร่เมื่อ <time dateTime={PUBLISHED}>7 ธันวาคม 2026</time>
          </p>
        </header>

        <nav
          aria-labelledby="toc-heading"
          className="mt-10 rounded-2xl border bg-card p-6"
        >
          <h2 id="toc-heading" className="text-sm font-semibold">
            ในหน้านี้
          </h2>
          <ol className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            {SECTIONS.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="rounded-sm text-muted-foreground hover:text-foreground"
                >
                  <span className="font-mono text-xs text-brand">{i + 1}.</span> {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-14 flex flex-col gap-14 text-[1.0625rem] leading-relaxed [&_p]:text-pretty">
          <Section id="forgetting-curve" title="เส้นโค้งแห่งการลืม">
            <p>
              ในช่วงทศวรรษ 1880 แฮร์มันน์ เอบบิงเฮาส์
              ได้วัดอัตราการลืมรายการคำพยางค์ไร้ความหมายของตนเองและพบว่าความจำลดลงเร็วในช่วงแรกแล้วค่อยๆ
              ช้าลง รูปทรงกราฟนั้นซึ่งเรียกว่า <strong>เส้นโค้งแห่งการลืม</strong>{' '}
              คือจุดตั้งต้นของระบบทบทวนแบบเว้นระยะทุกระบบ
            </p>
            <p>
              อีกครึ่งหนึ่งของแนวคิดที่ทำให้การเว้นระยะได้ผลคือ ทุกครั้งที่คุณนึกคำตอบออกได้สำเร็จ
              การลดลงในรอบถัดไปจะช้าลงกว่าเดิม
              การทบทวนจะมีคุณค่ามากที่สุดเมื่อเกิดขึ้นในจังหวะที่ความจำเริ่มเลือนราง — เร็วพอที่คุณยังจำได้
              แต่ช้าพอที่จะช่วยเสริมความจำให้แข็งแรงขึ้น
            </p>
            <ForgettingCurveChart className="rounded-2xl border bg-card p-5" />
            <p>
              FSRS อธิบายเส้นโค้งนี้ด้วยฟังก์ชันยกกำลัง (Power function) โดยความน่าจะเป็น <var>R</var>{' '}
              ที่คุณจะจำการ์ดได้หลังผ่านไป <var>t</var> วันนับจากการทบทวนล่าสุดคือ:
            </p>
            <ForgettingCurveFormula />
            <p>
              โดย <var>S</var> คือค่าเสถียรภาพของการ์ด <var>d</var> คือค่าคงที่การเสื่อม ({decay}{' '}
              เป็นค่าเริ่มต้นใน FSRS-6) และ <var>F</var> ถูกเลือกเพื่อให้ค่า <var>R</var> เท่ากับ 90%
              พอดีเมื่อ <var>t</var> = <var>S</var>{' '}
              การใช้เส้นโค้งยกกำลังแทนเอ็กซ์โพเนนเชียลมีความสำคัญมาก
              เพราะคลังความรู้ของคุณผสมผสานความจำที่จางหายด้วยความเร็วต่างกัน
              ค่าเฉลี่ยจึงมีหางยาวที่เส้นโค้งยกกำลังจำลองได้แม่นยำกว่า
            </p>
          </Section>

          <Section id="three-numbers" title="ตัวเลขสามค่าต่อการ์ดหนึ่งใบ">
            <p>
              FSRS สร้างอยู่บน <strong>โมเดล DSR</strong> ของความจำ
              โดยการ์ดแต่ละใบจะมีตัวแปรสำคัญสามค่า:
            </p>
            <dl className="grid gap-4">
              {[
                {
                  term: 'โอกาสนึกออก (Retrievability: R)',
                  def: 'ความน่าจะเป็นที่คุณจะจำการ์ดใบนี้ได้ในขณะนี้ เริ่มต้นที่ 100% หลังการทบทวนและลดลงตามเส้นโค้งแห่งการลืม',
                },
                {
                  term: 'ความเสถียร (Stability: S)',
                  def: 'ความคงทนของความจำ วัดเป็นจำนวนวัน: คือระยะเวลาที่โอกาสนึกออกจะลดจาก 100% ลงมาเหลือ 90% การ์ดที่มีเสถียรภาพ 30 วัน หมายความว่าผ่านไปหนึ่งเดือนคุณยังมีโอกาสจำได้ 90%',
                },
                {
                  term: 'ความยาก (Difficulty: D)',
                  def: 'ระดับความยากของเนื้อหาสำหรับคุณ ในสเกล 1 ถึง 10 การ์ดที่ยากจะมีค่าเสถียรภาพเพิ่มขึ้นช้ากว่าในการทบทวนแต่ละรอบ',
                },
              ].map((item) => (
                <div key={item.term} className="rounded-2xl border bg-card p-5">
                  <dt className="font-semibold">{item.term}</dt>
                  <dd className="mt-1 text-muted-foreground">{item.def}</dd>
                </div>
              ))}
            </dl>
            <p>
              การ์ดใหม่เอี่ยมยังไม่มีความจำสะสม การประเมินครั้งแรกของคุณจะเป็นตัวกำหนดค่าเสถียรภาพตั้งต้น
              ด้วยพารามิเตอร์เริ่มต้นของ FSRS-6 การ์ดใหม่จะเริ่มต้นที่:
            </p>
            <div className="overflow-x-auto rounded-2xl border bg-card">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  ค่าเสถียรภาพตั้งต้นสำหรับการประเมินครั้งแรกตามพารามิเตอร์เริ่มต้นของ FSRS-6
                </caption>
                <thead className="border-b">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      การประเมินครั้งแรก
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      ค่าเสถียรภาพตั้งต้น
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y font-mono">
                  {RATINGS.map((rating, i) => (
                    <tr key={rating}>
                      <td className="px-4 py-2.5 font-sans">{rating}</td>
                      <td className="px-4 py-2.5">
                        {formatDays(FSRS6_DEFAULT_WEIGHTS[i] ?? 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted-foreground">
              ปกติแล้วสำหรับการ์ดใหม่จะมีการแทรกขั้นการเรียนรู้ระยะสั้น (ค่าเริ่มต้น 1 และ 10 นาที) เข้าไปด้วย
              เพื่อให้คุณได้ทบทวนซ้ำสองสามครั้งภายในวันแรกที่เรียนรู้
            </p>
          </Section>

          <Section id="reviews" title="การทบทวนเปลี่ยนอะไรบ้าง">
            <p>
              ทุกครั้งที่คุณตอบการ์ด คุณจะประเมินระดับการจำได้: <strong>ทวนใหม่ ยาก ดี หรือ ง่าย</strong>{' '}
              จากนั้น FSRS จะอัปเดตสถานะความจำของการ์ด:
            </p>
            <ul className="ml-5 flex list-disc flex-col gap-3 marker:text-brand">
              <li>
                <strong>จำได้ (ยาก, ดี หรือ ง่าย):</strong> ค่าเสถียรภาพจะเพิ่มขึ้น
                และจะเพิ่มเป็นสัดส่วนที่สูงขึ้นเมื่อการ์ดนั้นง่ายสำหรับคุณ (ความยากต่ำ) เมื่อค่าเสถียรภาพยังน้อย
                และเมื่อโอกาสนึกออกลดลงไปมากแล้วก่อนการทบทวน
                ผลข้อสุดท้ายนี้คือเหตุผลที่การทบทวนตรงขอบของการลืมมีค่ามากกว่าการทบทวนซ้ำทันทีในวันถัดไป
              </li>
              <li>
                <strong>ลืม (ทวนใหม่):</strong> การ์ดจะเข้าสู่สถานะ “ลืมชั่วคราว”
                ค่าเสถียรภาพจะลดลงไปยังค่าหลังการลืมที่น้อยลงมาก
                แต่โดยทั่วไปไม่ลดกลับไปเท่าศูนย์เหมือนการ์ดใหม่ เพราะยังมีร่องรอยความจำเดิมหลงเหลืออยู่
              </li>
              <li>
                <strong>ความยาก</strong> จะขยับสูงขึ้นเมื่อเลือก ทวนใหม่ หรือ ยาก และลดลงเมื่อเลือก
                ง่าย
                พร้อมแรงดึงกลับสู่ค่ามาตรฐานอย่างนุ่มนวลเพื่อไม่ให้วันที่คุณเหนื่อยล้าเพียงวันเดียวทำให้การ์ดใบนั้นถูกตราหน้าว่ายากตลอดไป
              </li>
            </ul>
            <p>
              จากนั้นระบบจะจัดวันทบทวนครั้งถัดไปให้ตรงกับวันที่เส้นโค้งการลืมใหม่ตัดกับเป้าหมายการจำที่คุณตั้งไว้
              โดยตัวจัดตารางมักเพิ่มความผันผวนเล็กน้อย (fuzz)
              ให้กับช่วงเวลาที่ยาวขึ้นเพื่อไม่ให้การ์ดที่เพิ่มพร้อมกันมากระจุกตัวในวันเดียวกันทั้งหมด
            </p>
          </Section>

          <Section id="desired-retention" title="การเลือกอัตราการจำที่ต้องการ">
            <p>
              อัตราการจำที่ต้องการ (Desired retention) คือการตั้งค่าที่สำคัญที่สุด
              ซึ่งกำหนดว่าควรเรียกการ์ดกลับมาทบทวนเมื่อโอกาสจำได้ลดลงเหลือเท่าใด
              และเป็นตัวชี้วัดจุดสมดุลระหว่าง “ปริมาณที่จำได้” กับ “จำนวนครั้งที่ต้องทบทวน”
              สำหรับการ์ดที่มีค่าเสถียรภาพ {EXAMPLE_STABILITY} วัน FSRS-6 จะจัดตารางทบทวนรอบถัดไปใน:
            </p>
            <div className="overflow-x-auto rounded-2xl border bg-card">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  ระยะห่างจนถึงการทบทวนครั้งถัดไปของการ์ดที่มีค่าเสถียรภาพ {EXAMPLE_STABILITY} วัน
                  แยกตามอัตราการจำที่ต้องการ
                </caption>
                <thead className="border-b">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      อัตราการจำที่ต้องการ
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      ทบทวนครั้งถัดไปใน
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y font-mono">
                  {RETENTION_ROWS.map((r) => (
                    <tr key={r} className={r === 0.9 ? 'bg-brand/5' : undefined}>
                      <td className="px-4 py-2.5">
                        {Math.round(r * 100)}%{r === 0.9 ? ' (ค่าเริ่มต้น)' : ''}
                      </td>
                      <td className="px-4 py-2.5">
                        {formatDays(intervalForRetention(EXAMPLE_STABILITY, r))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              การตั้งเป้าจำได้สูงขึ้นจะทำให้ระยะห่างระหว่างรอบสั้นลงทุกใบ และภาระงานจะเพิ่มขึ้นอย่างรวดเร็ว:
              การขยับจาก 90% เป็น 97% อาจทำให้ต้องทบทวนการ์ดใบเดิมบ่อยขึ้นหลายเท่า
              ส่วนเป้าที่ต่ำลงช่วยประหยัดเวลา แต่คุณก็จะลืมและต้องเรียนรู้ใหม่บ่อยขึ้น 90% เป็นค่าเริ่มต้นที่สมดุล
              โดยช่วงระหว่าง 85% ถึง 95% เหมาะกับผู้เรียนส่วนใหญ่ขึ้นอยู่กับความสำคัญของการจำไม่ให้พลาด
            </p>
          </Section>

          <Section id="personalised" title="พารามิเตอร์เฉพาะบุคคล">
            <p>
              สมการทั้งหมดข้างต้นถูกควบคุมด้วยชุดน้ำหนัก (21 ค่าใน FSRS-6)
              ค่าเริ่มต้นถูกเทรนจากข้อมูลประวัติการทบทวนนิรนามจำนวนมหาศาลจึงทำงานได้ดีตั้งแต่วันแรก
              แต่ความจำของแต่ละคนและแต่ละวิชาก็แตกต่างกัน FSRS จึงสามารถปรับชุดน้ำหนักให้เข้ากับ{' '}
              <em>บันทึกการทบทวนของคุณ</em> โดยเลือกค่าที่ทำนายความจำจริงของคุณได้ดีที่สุด
            </p>
            <p>
              Ebbflow ออกแบบให้ตัวปรับแต่งนี้รันภายในเบราว์เซอร์ของคุณโดยตรง
              ข้อมูลประวัติของคุณจึงไม่มีวันออกจากอุปกรณ์ ระบบจะเสนอให้ปรับแต่งเมื่อคุณมีประวัติการทบทวนมากพอ
              (ราวหนึ่งพันครั้ง)
              และจะแสดงให้เห็นก่อนว่าชุดน้ำหนักใหม่ทำนายผลลัพธ์ได้ดีขึ้นเท่าใดก่อนที่คุณจะกดใช้งาน
            </p>
          </Section>

          <Section id="versions" title="FSRS-6 และ FSRS-7">
            <p>
              FSRS พัฒนาขึ้นอย่างต่อเนื่องนับตั้งแต่เปิดตัวรุ่นแรก FSRS-6 ทำให้ค่า <var>d</var>{' '}
              (ความชันของการเสื่อม) เป็นพารามิเตอร์ที่เทรนได้เพื่อให้รูปทรงเส้นโค้งเข้ากับแต่ละบุคคลยิ่งขึ้น ส่วน
              FSRS-7 เพิ่มองค์ประกอบความจำระยะสั้นที่จางหายเร็วควบคู่ไปกับความจำระยะยาว
              ช่วยจำลองการทบทวนในวันเดียวกันและช่วงสั้นๆ ได้แม่นยำขึ้นพร้อมจัดตารางเป็นเศษส่วนของวันได้
            </p>
            <p>
              Ebbflow ใช้{' '}
              <a
                href="https://github.com/open-spaced-repetition/ts-fsrs"
                className="rounded-sm underline underline-offset-4 hover:text-brand"
              >
                ts-fsrs
              </a>{' '}
              ซึ่งเป็นไลบรารี TypeScript แบบโอเพนซอร์สจากโปรเจกต์ Open Spaced Repetition
              ที่รองรับทั้งสองเวอร์ชัน สำรับใหม่ใน Ebbflow ใช้ FSRS-7
              ส่วนตัวอย่างการคำนวณในหน้านี้ใช้ค่าเริ่มต้นของ FSRS-6 เพราะสมการอ่านง่ายกว่า
            </p>
          </Section>

          <Section id="further-reading" title="อ่านเพิ่มเติม">
            <ul className="ml-5 flex list-disc flex-col gap-3 marker:text-brand">
              <li>
                Ye, J., Su, J. &amp; Cao, Y. (2022).{' '}
                <cite>
                  A Stochastic Shortest Path Algorithm for Optimizing Spaced Repetition
                  Scheduling.
                </cite>{' '}
                Proceedings of the 28th ACM SIGKDD Conference on Knowledge Discovery and
                Data Mining.
              </li>
              <li>
                Su, J., Ye, J., Nie, L., Cao, Y. &amp; Chen, Y. (2023).{' '}
                <cite>
                  Optimizing Spaced Repetition Schedule by Capturing the Dynamics of
                  Memory.
                </cite>{' '}
                IEEE Transactions on Knowledge and Data Engineering.
              </li>
              <li>
                Ebbinghaus, H. (1885). <cite>Über das Gedächtnis</cite> (Memory: A
                Contribution to Experimental Psychology).
              </li>
              <li>
                <a
                  href="https://github.com/open-spaced-repetition"
                  className="rounded-sm underline underline-offset-4 hover:text-brand"
                >
                  Open Spaced Repetition
                </a>{' '}
                : แหล่งรวมโครงการโอเพนซอร์สของ FSRS การนำไปใช้งาน และเกณฑ์มาตรฐานสาธารณะ
              </li>
            </ul>
          </Section>
        </div>

        <aside className="mt-16 flex flex-col items-start gap-4 rounded-2xl border bg-card p-8">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            นำ FSRS ไปใช้งานจริง
          </h2>
          <p className="text-muted-foreground">
            Ebbflow คือแอปแฟลชการ์ดที่ขับเคลื่อนด้วย FSRS
            ใช้งานได้ฟรีในเบราว์เซอร์และรองรับการใช้งานออฟไลน์
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="rounded-full px-6">
              <Link to="/app">เปิด Ebbflow</Link>
            </Button>
            <Button asChild variant="secondary" className="rounded-full px-6">
              <Link to="/">ทำความรู้จัก Ebbflow</Link>
            </Button>
          </div>
        </aside>
      </article>
    </>
  )
}
