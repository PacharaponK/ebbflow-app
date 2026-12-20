import type { CreateDeckNoteInput } from '@/db/repositories'
import type { Locale } from '@/lib/i18n'
import { type BilingualVocabEntry, buildDomainVocabNotes } from './types'

const ENTRIES: readonly BilingualVocabEntry[] = [
  // revenue (10)
  {
    front: 'ARR (abbr.)',
    meaningTh: 'Annual Recurring Revenue — รายได้ประจำแบบบอกรับสมาชิกที่คาดว่าจะได้รับต่อปี',
    meaningEn:
      'Annual Recurring Revenue — the annualized predictable revenue from active subscriptions',
    example: 'Crossing $1 million in ARR marked a major turning point for the company.',
    subtopic: 'revenue',
  },
  {
    front: 'MRR (abbr.)',
    meaningTh: 'Monthly Recurring Revenue — รายได้ประจำรายเดือนจากสมาชิกที่ใช้งานอยู่',
    meaningEn:
      'Monthly Recurring Revenue — predictable subscription income normalized to a monthly amount',
    example: 'New team plans added 12% net growth to our MRR this month.',
    subtopic: 'revenue',
  },
  {
    front: 'Gross margin (n.)',
    meaningTh: 'อัตรากำไรขั้นต้น — สัดส่วนรายได้ที่เหลือหลังหักต้นทุนขายหรือต้นทุนให้บริการโดยตรง',
    meaningEn:
      'The percentage of revenue remaining after subtracting direct costs of delivering the product',
    example: 'Software businesses typically enjoy a gross margin above 75%.',
    subtopic: 'revenue',
  },
  {
    front: 'Net profit (n.)',
    meaningTh: 'กำไรสุทธิ — เงินกำไรที่เหลือจริงหลังหักต้นทุน ค่าใช้จ่ายดำเนินงาน ดอกเบี้ย และภาษีทั้งหมดแล้ว',
    meaningEn:
      'The final earnings left after all operating costs, interest, and taxes are deducted',
    example: 'Higher logistics costs squeezed our net profit despite record sales.',
    subtopic: 'revenue',
  },
  {
    front: 'Revenue stream (n.)',
    meaningTh: 'ช่องทางหรือแหล่งที่มาของรายได้หลักในโมเดลธุรกิจ เช่น สมาชิก โฆษณา หรือค่าธรรมเนียม',
    meaningEn: 'A distinct source through which a business earns income from customers',
    example:
      'Launching corporate training gave the studio a reliable second revenue stream.',
    subtopic: 'revenue',
  },
  {
    front: 'Upsell (v.)',
    meaningTh: 'เสนอขายแพ็กเกจหรือรุ่นที่สูงกว่าเดิมให้ลูกค้าปัจจุบันเพื่อเพิ่มมูลค่าและรายได้',
    meaningEn:
      'To encourage an existing customer to upgrade to a higher-tier or larger plan',
    example: 'Teams that hit the seat limit are easiest to upsell to our business plan.',
    subtopic: 'revenue',
  },
  {
    front: 'Cross-sell (v.)',
    meaningTh: 'เสนอขายสินค้าหรือบริการเสริมที่เกี่ยวข้องควบคู่กับสิ่งที่ลูกค้าซื้ออยู่แล้ว',
    meaningEn: 'To sell a related or complementary product to an existing customer',
    example:
      'Accounting software firms often cross-sell payroll tools to their small-business users.',
    subtopic: 'revenue',
  },
  {
    front: 'ARPU (abbr.)',
    meaningTh: 'Average Revenue Per User — รายได้เฉลี่ยต่อผู้ใช้งานหนึ่งรายในช่วงเวลาที่กำหนด',
    meaningEn:
      'Average Revenue Per User — total revenue divided by the number of active users or accounts',
    example: 'Introducing annual team tiers lifted our ARPU by 28% over six months.',
    subtopic: 'revenue',
  },
  {
    front: 'Recurring revenue (n.)',
    meaningTh: 'รายได้ประจำที่ไหลเข้ามาซ้ำอย่างต่อเนื่องและคาดการณ์ล่วงหน้าได้ เช่น ค่าสมาชิกรายเดือน',
    meaningEn:
      'Predictable income expected to repeat on a regular schedule such as subscriptions',
    example: 'Investors value recurring revenue more highly than one-off project fees.',
    subtopic: 'revenue',
  },
  {
    front: 'Accounts receivable (n.)',
    meaningTh: 'ลูกหนี้การค้า — ยอดเงินที่ออกใบแจ้งหนี้ให้ลูกค้าแล้วและกำลังรอรับชำระ',
    meaningEn: 'Money owed to a company by customers for invoices already billed',
    example:
      'Tightening payment terms from 60 to 30 days reduced overdue accounts receivable.',
    subtopic: 'revenue',
  },

  // costs (10)
  {
    front: 'Burn rate (n.)',
    meaningTh: 'อัตราการเผาเงิน — จำนวนเงินสดสุทธิที่สตาร์ทอัพใช้จ่ายออกไปต่อเดือนก่อนถึงจุดคุ้มทุน',
    meaningEn: 'The pace at which a company spends its cash reserves each month',
    example: 'Trimming unused cloud servers cut our monthly burn rate by 18%.',
    subtopic: 'costs',
  },
  {
    front: 'Runway (n.)',
    meaningTh: 'ระยะเวลา (เป็นเดือน) ที่บริษัทจะยังอยู่รอดด้วยเงินสดที่มีอยู่หากยังไม่ระดมทุนเพิ่มหรือทำกำไร',
    meaningEn:
      'How many months a company can operate before running out of cash at its current burn rate',
    example:
      'With 18 months of runway left, we have enough time to hit our Series A milestones.',
    subtopic: 'costs',
  },
  {
    front: 'Overhead (n.)',
    meaningTh: 'ค่าใช้จ่ายคงที่ในการดำเนินงานทั่วไปที่ไม่ผูกตรงกับการผลิตสินค้าแต่ละชิ้น เช่น ค่าเช่าออฟฟิศ',
    meaningEn:
      'Ongoing operating expenses like rent and admin costs not tied directly to making one unit',
    example:
      'Staying remote kept our fixed overhead remarkably low during our first two years.',
    subtopic: 'costs',
  },
  {
    front: 'COGS (abbr.)',
    meaningTh: 'Cost of Goods Sold — ต้นทุนทางตรงในการผลิตสินค้าหรือให้บริการแก่ลูกค้าแต่ละราย',
    meaningEn:
      'Cost of Goods Sold — direct expenses required to produce or deliver a product or service',
    example: 'Server hosting and payment gateway fees make up most of our SaaS COGS.',
    subtopic: 'costs',
  },
  {
    front: 'OPEX (abbr.)',
    meaningTh: 'Operating Expenses — ค่าใช้จ่ายดำเนินงานประจำวัน เช่น เงินเดือน การตลาด และค่าเช่า',
    meaningEn:
      'Operating Expenses — day-to-day business costs such as payroll, marketing, and software tools',
    example:
      'Finance asked every department to review OPEX before locking next year’s budget.',
    subtopic: 'costs',
  },
  {
    front: 'CAPEX (abbr.)',
    meaningTh:
      'Capital Expenditure — รายจ่ายลงทุนซื้อสินทรัพย์ระยะยาว เช่น เครื่องจักร อุปกรณ์ หรืออาคาร',
    meaningEn:
      'Capital Expenditure — upfront spending on long-term physical or fixed assets',
    example:
      'Moving to cloud infrastructure turned upfront hardware CAPEX into flexible monthly costs.',
    subtopic: 'costs',
  },
  {
    front: 'Break-even point (n.)',
    meaningTh: 'จุดคุ้มทุน — ระดับยอดขายที่รายได้รวมเท่ากับต้นทุนรวมพอดี (ไม่ขาดทุนและยังไม่มีกำไร)',
    meaningEn:
      'The sales level where total revenue exactly equals total costs, with neither profit nor loss',
    example: 'We will reach our break-even point once we pass 650 paying subscribers.',
    subtopic: 'costs',
  },
  {
    front: 'Cash flow (n.)',
    meaningTh: 'กระแสเงินสด — การไหลเข้าและไหลออกของเงินสดจริงในธุรกิจในช่วงเวลาหนึ่ง',
    meaningEn: 'The net movement of real cash entering and leaving a business over time',
    example:
      'Even a profitable business can fail if slow client payments starve its cash flow.',
    subtopic: 'costs',
  },
  {
    front: 'Depreciation (n.)',
    meaningTh: 'ค่าเสื่อมราคา — การทยอยตัดมูลค่าสินทรัพย์ถาวรลงตามอายุการใช้งานในทางบัญชี',
    meaningEn:
      'Spreading the cost of a long-term asset as an accounting expense over its useful life',
    example:
      'Laptops are recorded with three-year straight-line depreciation on our books.',
    subtopic: 'costs',
  },
  {
    front: 'Sunk cost (n.)',
    meaningTh: 'ต้นทุนจม — เงินหรือเวลาที่จ่ายไปแล้วและเรียกคืนไม่ได้ จึงไม่ควรเอามาทำให้ตัดสินใจผิดต่อ',
    meaningEn:
      'Past money or effort already spent that cannot be recovered and should not bias future choices',
    example:
      'Do not keep funding a failing feature just because of the sunk cost already invested.',
    subtopic: 'costs',
  },

  // metrics (10)
  {
    front: 'CAC (abbr.)',
    meaningTh:
      'Customer Acquisition Cost — ต้นทุนเฉลี่ยด้านการตลาดและการขายเพื่อให้ได้ลูกค้าใหม่ 1 ราย',
    meaningEn:
      'Customer Acquisition Cost — average sales and marketing spend required to win one new customer',
    example: 'Organic SEO cut our blended CAC from $120 down to $45.',
    subtopic: 'metrics',
  },
  {
    front: 'LTV (abbr.)',
    meaningTh:
      'Lifetime Value — มูลค่ารายได้หรือกำไรรวมที่คาดว่าจะได้รับจากลูกค้า 1 รายตลอดอายุการใช้งาน',
    meaningEn:
      'Lifetime Value — total expected revenue or gross profit earned from one customer over their entire stay',
    example:
      'Healthy SaaS unit economics usually aim for an LTV that is at least three times CAC.',
    subtopic: 'metrics',
  },
  {
    front: 'Churn rate (n.)',
    meaningTh: 'อัตราการยกเลิกหรือสูญเสียลูกค้า/รายได้ในช่วงเวลาที่กำหนด',
    meaningEn:
      'The percentage of customers or recurring revenue lost over a given period',
    example: 'Fixing onboarding dropped our monthly churn rate from 6% to under 3%.',
    subtopic: 'metrics',
  },
  {
    front: 'ROI (abbr.)',
    meaningTh: 'Return on Investment — ผลตอบแทนจากการลงทุน คำนวณเทียบกำไรที่ได้กับเงินที่ลงไป',
    meaningEn:
      'Return on Investment — a ratio measuring net gain relative to the amount invested',
    example: 'Automating invoice reminders delivered a 4x ROI within the first quarter.',
    subtopic: 'metrics',
  },
  {
    front: 'EBITDA (abbr.)',
    meaningTh: 'กำไรจากการดำเนินงานก่อนหักดอกเบี้ย ภาษี ค่าเสื่อมราคา และค่าตัดจำหน่าย',
    meaningEn:
      'Earnings Before Interest, Taxes, Depreciation, and Amortization — core operating profitability',
    example:
      'Buyers compared EBITDA across regional subsidiaries to evaluate operating strength.',
    subtopic: 'metrics',
  },
  {
    front: 'Unit economics (n.)',
    meaningTh: 'เศรษฐศาสตร์ต่อหน่วย — ความคุ้มค่าของรายได้เทียบต้นทุนต่อลูกค้าหรือสินค้า 1 หน่วย',
    meaningEn:
      'The direct revenues and costs associated with a single customer or unit sold',
    example:
      'Prove positive unit economics in one city before scaling ad spend nationwide.',
    subtopic: 'metrics',
  },
  {
    front: 'Payback period (n.)',
    meaningTh: 'ระยะเวลาคืนทุน — จำนวนเดือนที่รายได้จากลูกค้า 1 รายจะคุ้มกับต้นทุนที่ใช้หาลูกค้าคนนั้นมา',
    meaningEn:
      'The time it takes to earn back the upfront cost spent to acquire a customer or asset',
    example: 'Annual billing shortened our CAC payback period from nine months to three.',
    subtopic: 'metrics',
  },
  {
    front: 'Net revenue retention (n.)',
    meaningTh:
      'อัตราการรักษารายได้สุทธิจากลูกค้าเดิม (รวมอัปเกรด หักลดแพ็กเกจและยกเลิก; เกิน 100% คือโตเองได้)',
    meaningEn:
      'Percentage of recurring revenue retained from existing customers including expansions minus churn',
    example:
      'A 115% net revenue retention rate means existing customers grow even without new sales.',
    subtopic: 'metrics',
  },
  {
    front: 'YoY (abbr.)',
    meaningTh: 'Year-over-Year — การเปรียบเทียบตัวเลขช่วงเวลาเดียวกันกับปีก่อนหน้าเพื่อตัดผลจากฤดูกาล',
    meaningEn:
      'Year-over-Year — comparing a metric against the same period one year earlier',
    example: 'Q2 subscription revenue grew 42% YoY despite slower retail traffic.',
    subtopic: 'metrics',
  },
  {
    front: 'Forecasting (n.)',
    meaningTh: 'การคาดการณ์รายได้ ค่าใช้จ่าย และกระแสเงินสดล่วงหน้าจากข้อมูลจริงและสมมติฐานธุรกิจ',
    meaningEn:
      'Estimating future revenue, costs, and cash needs using historical trends and assumptions',
    example:
      'Conservative financial forecasting helps us plan hiring without risking runway.',
    subtopic: 'metrics',
  },

  // fundraising (10)
  {
    front: 'Seed round (n.)',
    meaningTh: 'การระดมทุนรอบเริ่มต้นของสตาร์ทอัพเพื่อพัฒนาสินค้าและพิสูจน์ตลาด',
    meaningEn:
      'An early fundraising round used to build the initial product and validate market traction',
    example:
      'They closed a $1.5M seed round led by two Southeast Asian angel syndicates.',
    subtopic: 'fundraising',
  },
  {
    front: 'Valuation (n.)',
    meaningTh: 'การประเมินมูลค่ากิจการของบริษัทเพื่อใช้กำหนดสัดส่วนหุ้นในการลงทุนหรือซื้อขาย',
    meaningEn:
      'The estimated monetary worth of a company used to price shares during fundraising or sale',
    example:
      'Strong revenue growth doubled the startup’s valuation between funding rounds.',
    subtopic: 'fundraising',
  },
  {
    front: 'Equity (n.)',
    meaningTh: 'ส่วนของผู้ถือหุ้น — สัดส่วนความเป็นเจ้าของในบริษัท',
    meaningEn: 'Ownership stake in a company represented by shares of stock',
    example: 'Early engineers often receive a mix of salary and company equity.',
    subtopic: 'fundraising',
  },
  {
    front: 'Dilution (n.)',
    meaningTh: 'การลดสัดส่วนการถือหุ้นของผู้ถือหุ้นเดิมเมื่อบริษัทออกหุ้นใหม่เพิ่มในรอบระดมทุน',
    meaningEn:
      'Reduction in existing shareholders’ ownership percentage when new shares are issued',
    example:
      'Founders modeled dilution across two future rounds before signing the offer.',
    subtopic: 'fundraising',
  },
  {
    front: 'Term sheet (n.)',
    meaningTh: 'เอกสารสรุปเงื่อนไขสำคัญของการลงทุน (มูลค่า สัดส่วนหุ้น สิทธิ์ต่าง ๆ) ก่อนร่างสัญญาเต็ม',
    meaningEn:
      'A non-binding summary outlining the key financial and legal terms of an investment deal',
    example:
      'Have an experienced startup lawyer review every preference clause in the term sheet.',
    subtopic: 'fundraising',
  },
  {
    front: 'Cap table (n.)',
    meaningTh: 'ตารางแสดงโครงสร้างผู้ถือหุ้นทั้งหมด สัดส่วนหุ้น และสิทธิ์ซื้อหุ้น (ESOP) ของบริษัท',
    meaningEn:
      'Capitalization table — a ledger listing every shareholder’s equity stake and option pool',
    example:
      'Keep your cap table clean and accurate before starting investor due diligence.',
    subtopic: 'fundraising',
  },
  {
    front: 'Due diligence (n.)',
    meaningTh:
      'กระบวนการตรวจสอบสถานะทางการเงิน กฎหมาย ภาษี และเทคโนโลยีอย่างละเอียดก่อนลงทุนหรือซื้อกิจการ',
    meaningEn:
      'A thorough financial, legal, and technical audit conducted before closing a deal',
    example:
      'Organizing contracts in a data room sped up investor due diligence by two weeks.',
    subtopic: 'fundraising',
  },
  {
    front: 'Bootstrapping (n.)',
    meaningTh: 'การสร้างและขยายธุรกิจด้วยเงินทุนส่วนตัวและรายได้จากลูกค้าเองโดยไม่พึ่งเงินนักลงทุนภายนอก',
    meaningEn:
      'Growing a business using personal funds and customer revenue without outside venture capital',
    example:
      'Bootstrapping let the founders stay profitable and keep full control of the roadmap.',
    subtopic: 'fundraising',
  },
  {
    front: 'Vesting (n.)',
    meaningTh: 'เงื่อนไขการทยอยได้รับสิทธิ์ถือครองหุ้นตามระยะเวลาทำงาน (เช่น ทยอยครบใน 4 ปี)',
    meaningEn:
      'Earning full ownership of granted shares gradually over a set employment schedule',
    example:
      'Our employee option grants follow a standard four-year vesting schedule with a one-year cliff.',
    subtopic: 'fundraising',
  },
  {
    front: 'Pitch deck (n.)',
    meaningTh: 'สไลด์นำเสนอธุรกิจสั้นกระชับสำหรับเล่าปัญหา โซลูชัน ตลาด และตัวเลขให้นักลงทุนฟัง',
    meaningEn:
      'A concise slide presentation summarizing a startup’s problem, product, traction, and ask',
    example:
      'Trim the pitch deck to twelve clear slides so investors stay focused on traction.',
    subtopic: 'fundraising',
  },

  // business-model (10)
  {
    front: 'SaaS (abbr.)',
    meaningTh:
      'Software as a Service — โมเดลให้บริการซอฟต์แวร์ผ่านระบบคลาวด์โดยเก็บค่าบริการเป็นรอบ',
    meaningEn:
      'Software as a Service — cloud software delivered online on a recurring subscription model',
    example:
      'Predictable billing and high margins make B2B SaaS attractive to long-term builders.',
    subtopic: 'business-model',
  },
  {
    front: 'B2B (abbr.)',
    meaningTh: 'Business-to-Business — โมเดลธุรกิจที่ขายสินค้าหรือบริการให้องค์กรและบริษัทอื่น',
    meaningEn:
      'Business-to-Business — a company selling products or services to other organizations',
    example:
      'B2B sales cycles take longer than consumer apps but bring much larger contracts.',
    subtopic: 'business-model',
  },
  {
    front: 'B2C (abbr.)',
    meaningTh: 'Business-to-Consumer — โมเดลธุรกิจที่ขายสินค้าหรือบริการตรงสู่ผู้บริโภครายบุคคล',
    meaningEn:
      'Business-to-Consumer — a company selling directly to individual end consumers',
    example:
      'In B2C apps, clear mobile onboarding matters far more than long sales calls.',
    subtopic: 'business-model',
  },
  {
    front: 'Freemium (n.)',
    meaningTh: 'โมเดลเปิดให้ใช้งานฟีเจอร์พื้นฐานฟรี และเก็บเงินเฉพาะฟีเจอร์ขั้นสูงหรือการใช้งานที่มากขึ้น',
    meaningEn:
      'A pricing model offering core features free while charging for advanced capabilities',
    example:
      'Our freemium tier lets students study locally for free and pay only for cloud sync.',
    subtopic: 'business-model',
  },
  {
    front: 'TAM (abbr.)',
    meaningTh: 'Total Addressable Market — ขนาดตลาดรวมทั้งหมดที่เป็นไปได้หากครองส่วนแบ่ง 100%',
    meaningEn:
      'Total Addressable Market — the total potential revenue opportunity for a product category',
    example:
      'Build a bottom-up TAM estimate from real customer counts rather than vague reports.',
    subtopic: 'business-model',
  },
  {
    front: 'Moat (n.)',
    meaningTh: 'คูเมืองธุรกิจ — ความได้เปรียบเชิงโครงสร้างที่ป้องกันไม่ให้คู่แข่งเข้ามาแย่งลูกค้าได้ง่าย',
    meaningEn:
      'A durable competitive barrier that protects a business’s market share from rivals',
    example:
      'Deep workflow integrations create a strong moat that discourages switching.',
    subtopic: 'business-model',
  },
  {
    front: 'Pivot (v.)',
    meaningTh: 'ปรับเปลี่ยนทิศทางสินค้า กลุ่มลูกค้า หรือโมเดลธุรกิจครั้งสำคัญเมื่อพบสัญญาณตลาดใหม่',
    meaningEn:
      'To make a strategic shift in product, target market, or business model based on learning',
    example:
      'After consumer sales stalled, the team decided to pivot toward corporate language teams.',
    subtopic: 'business-model',
  },
  {
    front: 'Economies of scale (n.)',
    meaningTh: 'การประหยัดต่อขนาด — ต้นทุนเฉลี่ยต่อหน่วยลดลงเมื่อผลิตหรือให้บริการในปริมาณที่มากขึ้น',
    meaningEn:
      'Cost advantages gained as production or usage volume grows, lowering cost per unit',
    example:
      'Economies of scale allowed the logistics network to lower delivery fees nationwide.',
    subtopic: 'business-model',
  },
  {
    front: 'Network effect (n.)',
    meaningTh: 'ผลกระทบเครือข่าย — ปรากฏการณ์ที่สินค้ามีคุณค่ามากขึ้นเมื่อมีจำนวนผู้ใช้งานเพิ่มขึ้น',
    meaningEn: 'A phenomenon where a product becomes more valuable as more people use it',
    example: 'Marketplaces thrive on a strong network effect between buyers and sellers.',
    subtopic: 'business-model',
  },
  {
    front: 'Exit strategy (n.)',
    meaningTh:
      'แผนการถอนการลงทุนในระยะยาว เช่น การขายกิจการ (M&A) หรือนำบริษัทเข้าตลาดหลักทรัพย์ (IPO)',
    meaningEn:
      'A long-term plan for founders and investors to realize returns via acquisition or IPO',
    example:
      'Strategic acquisition by an enterprise platform is a common exit strategy in this sector.',
    subtopic: 'business-model',
  },
]

export function getFinanceStartupVocabNotes(
  locale: Locale,
): readonly CreateDeckNoteInput[] {
  return buildDomainVocabNotes('finance', ENTRIES, locale)
}
