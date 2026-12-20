import type { CreateDeckNoteInput } from '@/db/repositories'
import type { Locale } from '@/lib/i18n'
import { type BilingualVocabEntry, buildDomainVocabNotes } from './types'

const ENTRIES: readonly BilingualVocabEntry[] = [
  // discovery (10)
  {
    front: 'User persona (n.)',
    meaningTh: 'ตัวละครจำลองตัวแทนกลุ่มผู้ใช้จริงที่สรุปเป้าหมาย พฤติกรรม และข้อจำกัดจากงานวิจัย',
    meaningEn: 'A research-based archetype representing a key segment of product users',
    example:
      'We created a user persona for busy commuters who study flashcards on the train.',
    subtopic: 'discovery',
  },
  {
    front: 'Pain point (n.)',
    meaningTh: 'ปัญหาหรือความหงุดหงิดที่ผู้ใช้ต้องเจอซ้ำ ๆ และอยากให้มีวิธีแก้',
    meaningEn:
      'A recurring frustration or obstacle users face while trying to get a job done',
    example: 'Importing old Anki decks on mobile was the top pain point in interviews.',
    subtopic: 'discovery',
  },
  {
    front: 'User journey (n.)',
    meaningTh: 'เส้นทางประสบการณ์ของผู้ใช้ตั้งแต่เริ่มรู้จัก ใช้งาน ไปจนถึงทำเป้าหมายสำเร็จ',
    meaningEn:
      'The end-to-end sequence of steps and feelings a user experiences with a product',
    example: 'Mapping the user journey revealed two unnecessary screens during signup.',
    subtopic: 'discovery',
  },
  {
    front: 'Jobs to be done (n.)',
    meaningTh: 'กรอบคิดที่มองว่าผู้ใช้ "จ้าง" สินค้ามาช่วยแก้ภารกิจชีวิตจริงอะไร ไม่ใช่แค่ดูคุณสมบัติผู้ใช้',
    meaningEn:
      'A framework focusing on the real-life outcome users hire a product to achieve',
    example:
      'Using jobs to be done helped us focus on exam recall rather than gamified badges.',
    subtopic: 'discovery',
  },
  {
    front: 'User interview (n.)',
    meaningTh: 'การสัมภาษณ์ผู้ใช้แบบเจาะลึกเพื่อเข้าใจพฤติกรรมจริงและเหตุผลเบื้องหลังการใช้งาน',
    meaningEn:
      'A one-on-one conversation with a user to uncover real habits, needs, and motivations',
    example:
      'Five focused user interviews revealed why beginners stopped after day three.',
    subtopic: 'discovery',
  },
  {
    front: 'Empathy map (n.)',
    meaningTh: 'แผนภาพสรุปสิ่งที่ผู้ใช้พูด คิด ทำ และรู้สึก เพื่อให้ทีมเข้าใจมุมมองผู้ใช้ตรงกัน',
    meaningEn:
      'A visual chart capturing what users say, think, do, and feel to build shared understanding',
    example:
      'We filled out an empathy map right after watching the recorded support calls.',
    subtopic: 'discovery',
  },
  {
    front: 'Problem statement (n.)',
    meaningTh: 'ประโยคสรุปปัญหาหลักอย่างชัดเจนว่าใครเจอปัญหาอะไรและทำไมจึงสำคัญ ก่อนเริ่มออกแบบวิธีแก้',
    meaningEn:
      'A concise description of who faces a specific problem and why solving it matters',
    example: 'Align on the problem statement first before sketching any UI solutions.',
    subtopic: 'discovery',
  },
  {
    front: 'Product-market fit (n.)',
    meaningTh: 'จุดที่สินค้าตอบโจทย์ตลาดจริงจนลูกค้าใช้งานต่อเนื่องและบอกต่อเองโดยไม่ต้องฝืนผลักดัน',
    meaningEn:
      'The stage where a product satisfies strong market demand and retains users organically',
    example: 'Strong organic retention is the clearest sign of true product-market fit.',
    subtopic: 'discovery',
  },
  {
    front: 'Validation (n.)',
    meaningTh: 'การพิสูจน์สมมติฐานด้วยหลักฐานหรือพฤติกรรมผู้ใช้จริงก่อนลงแรงสร้างเต็มระบบ',
    meaningEn:
      'Testing an idea with real user evidence before investing heavily in full development',
    example:
      'We ran a clickable prototype test for quick validation before writing backend code.',
    subtopic: 'discovery',
  },
  {
    front: 'Insight (n.)',
    meaningTh: 'ข้อค้นพบเชิงลึกจากข้อมูลหรือการสังเกตที่นำไปสู่การตัดสินใจออกแบบที่ดีขึ้นได้จริง',
    meaningEn:
      'A non-obvious finding from research that points directly to a better product decision',
    example:
      'The biggest insight was that learners prefer short five-minute sessions over long drills.',
    subtopic: 'discovery',
  },

  // ux-ui (10)
  {
    front: 'Wireframe (n.)',
    meaningTh: 'ภาพร่างโครงสร้างหน้าจอแบบเรียบง่าย เน้นการจัดวางและลำดับข้อมูลก่อนลงสีจริง',
    meaningEn:
      'A low-fidelity layout sketch focusing on structure and flow before visual polish',
    example:
      'Let us review the mobile wireframe first so we can agree on the navigation layout.',
    subtopic: 'ux-ui',
  },
  {
    front: 'Mockup (n.)',
    meaningTh: 'ภาพออกแบบหน้าจอความละเอียดสูงที่ใส่สี ฟอนต์ และองค์ประกอบใกล้เคียงของจริงแล้ว',
    meaningEn:
      'A static high-fidelity visual design showing final colors, typography, and spacing',
    example: 'The designer shared updated dark-mode mockups for the settings page.',
    subtopic: 'ux-ui',
  },
  {
    front: 'Prototype (n.)',
    meaningTh: 'ต้นแบบที่กดโต้ตอบได้เพื่อจำลองการใช้งานจริงและนำไปทดสอบกับผู้ใช้ก่อนพัฒนา',
    meaningEn:
      'An interactive model of a product used to test flows and interactions before building',
    example:
      'Testing the Figma prototype saved us two weeks of rework on the filter bar.',
    subtopic: 'ux-ui',
  },
  {
    front: 'Design system (n.)',
    meaningTh: 'ชุดคอมโพเนนต์ โทเคนสี ฟอนต์ และแนวทางออกแบบกลางที่ช่วยให้ทั้งแอปหน้าตาเป็นเอกภาพ',
    meaningEn:
      'A reusable library of UI components, tokens, and guidelines that keep an interface consistent',
    example:
      'Pulling buttons from our design system guarantees consistent focus states everywhere.',
    subtopic: 'ux-ui',
  },
  {
    front: 'Affordance (n.)',
    meaningTh: 'ลักษณะทางสายตาที่สื่อให้ผู้ใช้รู้ได้ทันทีว่าองค์ประกอบนั้นกด ลาก หรือใช้งานอย่างไร',
    meaningEn:
      'A visual cue that naturally communicates how a user can interact with an element',
    example: 'Adding a subtle handle gives the drawer a clear affordance for dragging.',
    subtopic: 'ux-ui',
  },
  {
    front: 'Visual hierarchy (n.)',
    meaningTh: 'การจัดลำดับความเด่นด้วยขนาด น้ำหนัก สี และช่องว่าง เพื่อนำสายตาผู้ใช้ไปจุดสำคัญก่อน',
    meaningEn:
      'Arranging elements by size, contrast, and spacing to guide attention in order of importance',
    example: 'Stronger visual hierarchy makes the primary action stand out immediately.',
    subtopic: 'ux-ui',
  },
  {
    front: 'Microcopy (n.)',
    meaningTh: 'ข้อความสั้น ๆ บนอินเทอร์เฟซ เช่น ชื่อปุ่ม ข้อความช่วยกรอก หรือแจ้งเตือนความผิดพลาด',
    meaningEn:
      'Small bits of UI text such as button labels, hints, and error messages that guide users',
    example: 'Rewriting the error microcopy cut failed form submissions in half.',
    subtopic: 'ux-ui',
  },
  {
    front: 'Empty state (n.)',
    meaningTh: 'หน้าจอตอนที่ยังไม่มีข้อมูล (เช่น เพิ่งเปิดแอปครั้งแรก) ซึ่งควรบอกทางต่อให้ผู้ใช้ทันที',
    meaningEn:
      'The screen shown when no data exists yet, designed to guide the user’s first action',
    example: 'A helpful empty state lets new users start the tutorial deck in one tap.',
    subtopic: 'ux-ui',
  },
  {
    front: 'Responsive design (n.)',
    meaningTh: 'การออกแบบหน้าจอให้ปรับขนาดและจัดวางได้อย่างลงตัวทั้งบนมือถือ แท็บเล็ต และเดสก์ท็อป',
    meaningEn:
      'Designing layouts that adapt smoothly across phones, tablets, and desktop screens',
    example:
      'Good responsive design keeps every toolbar button reachable on a 320px phone.',
    subtopic: 'ux-ui',
  },
  {
    front: 'Information architecture (n.)',
    meaningTh: 'โครงสร้างการจัดหมวดหมู่ เมนู และลำดับข้อมูลให้ผู้ใช้หาสิ่งที่ต้องการเจอได้ง่าย',
    meaningEn:
      'The structural organization and labeling of content so users can navigate effortlessly',
    example:
      'We simplified the information architecture from nine sidebar items down to five.',
    subtopic: 'ux-ui',
  },

  // roadmap (10)
  {
    front: 'Backlog (n.)',
    meaningTh: 'รายการฟีเจอร์ งานปรับปรุง และบั๊กที่รวบรวมไว้รอจัดลำดับความสำคัญเพื่อนำเข้าแผนพัฒนา',
    meaningEn:
      'A prioritized list of upcoming features, improvements, and bug fixes waiting to be built',
    example: 'We groom the backlog every Monday to keep upcoming work clear and sized.',
    subtopic: 'roadmap',
  },
  {
    front: 'Prioritization (n.)',
    meaningTh: 'การจัดลำดับความสำคัญว่าควรทำเรื่องไหนก่อนหลังโดยชั่งน้ำหนักผลลัพธ์กับแรงที่ต้องใช้',
    meaningEn:
      'Deciding which initiatives to tackle first based on user impact and effort',
    example: 'Ruthless prioritization helped us ship offline sync before adding themes.',
    subtopic: 'roadmap',
  },
  {
    front: 'MVP (abbr.)',
    meaningTh: 'Minimum Viable Product — เวอร์ชันเล็กที่สุดที่แก้ปัญหาหลักได้จริงเพื่อทดสอบกับผู้ใช้เร็วที่สุด',
    meaningEn:
      'Minimum Viable Product — the simplest working version built to validate core value quickly',
    example:
      'Our MVP launched with basic flashcards only, then added cloze cards based on feedback.',
    subtopic: 'roadmap',
  },
  {
    front: 'PRD (abbr.)',
    meaningTh:
      'Product Requirements Document — เอกสารระบุเป้าหมาย ขอบเขต พฤติกรรม และเกณฑ์ความสำเร็จของฟีเจอร์',
    meaningEn:
      'Product Requirements Document — a spec outlining a feature’s goals, scope, and behavior',
    example:
      'Engineers and designers reviewed the PRD together before estimating the sprint.',
    subtopic: 'roadmap',
  },
  {
    front: 'User story (n.)',
    meaningTh: 'คำอธิบายฟีเจอร์สั้น ๆ จากมุมมองผู้ใช้ว่าใครต้องการทำอะไรเพื่อประโยชน์ใด',
    meaningEn:
      'A brief description of a feature written from the user’s perspective and desired outcome',
    example:
      'Each user story explains why the capability matters before listing technical tasks.',
    subtopic: 'roadmap',
  },
  {
    front: 'Acceptance criteria (n.)',
    meaningTh: 'เงื่อนไขชัดเจนที่ต้องผ่านครบถ้วนจึงจะถือว่าฟีเจอร์นั้นทำเสร็จพร้อมส่งมอบ',
    meaningEn:
      'Specific, testable conditions a feature must satisfy to be considered complete',
    example:
      'Clear acceptance criteria prevented misunderstandings between product and QA.',
    subtopic: 'roadmap',
  },
  {
    front: 'Trade-off (n.)',
    meaningTh: 'การแลกเปลี่ยนที่ได้สิ่งหนึ่งแต่ต้องยอมเสียหรือชะลออีกสิ่งหนึ่งอย่างมีเหตุผล',
    meaningEn: 'A deliberate balance where gaining one benefit means giving up another',
    example:
      'Keeping decks local-first is a trade-off that favors speed and privacy over cloud search.',
    subtopic: 'roadmap',
  },
  {
    front: 'North Star metric (n.)',
    meaningTh: 'ตัวชี้วัดหลักเพียงตัวเดียวที่สะท้อนคุณค่าแท้จริงซึ่งสินค้าส่งมอบให้ผู้ใช้ในระยะยาว',
    meaningEn:
      'The single primary metric that best captures the core value delivered to customers',
    example:
      'Weekly active learners completing at least three reviews is our North Star metric.',
    subtopic: 'roadmap',
  },
  {
    front: 'Feature parity (n.)',
    meaningTh: 'ความครบถ้วนของฟีเจอร์ที่เท่าเทียมกันระหว่างสองแพลตฟอร์มหรือเมื่อเทียบกับระบบเดิม',
    meaningEn:
      'Having an equivalent set of capabilities across platforms or compared to a legacy version',
    example:
      'We reached feature parity between mobile web and desktop before retiring the old app.',
    subtopic: 'roadmap',
  },
  {
    front: 'Sunset (v.)',
    meaningTh: 'ยุติการให้บริการหรือค่อย ๆ ปิดฟีเจอร์เก่าอย่างเป็นขั้นตอนพร้อมแจ้งผู้ใช้ล่วงหน้า',
    meaningEn:
      'To intentionally phase out and retire an older feature or product over time',
    example:
      'We gave customers ninety days’ notice before sunsetting the legacy export format.',
    subtopic: 'roadmap',
  },

  // delivery (10)
  {
    front: 'Sprint (n.)',
    meaningTh: 'รอบการทำงานสั้น ๆ ที่มีกรอบเวลาชัดเจน (มัก 1–2 สัปดาห์) เพื่อส่งมอบงานตามเป้าหมาย',
    meaningEn:
      'A fixed, short work cycle—usually one or two weeks—focused on shipping planned items',
    example: 'Our goal for this sprint is finishing the starter deck preview and tests.',
    subtopic: 'delivery',
  },
  {
    front: 'Iteration (n.)',
    meaningTh: 'การปรับปรุงพัฒนาซ้ำเป็นรอบ ๆ จากผลตอบรับจริงเพื่อให้ดีขึ้นทีละขั้น',
    meaningEn:
      'A cycle of refining and improving a design or feature based on real feedback',
    example:
      'After two quick iterations, users understood the shuffle toggle immediately.',
    subtopic: 'delivery',
  },
  {
    front: 'Velocity (n.)',
    meaningTh: 'อัตราความเร็วในการส่งมอบงานเฉลี่ยของทีมในแต่ละรอบการทำงาน',
    meaningEn:
      'The typical amount of work a team completes during a sprint or release cycle',
    example: 'Tracking team velocity helps us forecast release dates more realistically.',
    subtopic: 'delivery',
  },
  {
    front: 'Retrospective (n.)',
    meaningTh: 'การประชุมทบทวนหลังจบรอบงานว่าอะไรทำได้ดี อะไรติดขัด และรอบหน้าจะปรับปรุงอย่างไร',
    meaningEn:
      'A team reflection after a sprint or launch to identify what worked and what to improve',
    example: 'In our retrospective, we agreed to write smaller PRs to speed up reviews.',
    subtopic: 'delivery',
  },
  {
    front: 'Feature flag (n.)',
    meaningTh: 'สวิตช์เปิด-ปิดฟีเจอร์ในระบบที่ช่วยให้ค่อย ๆ ปล่อยให้ผู้ใช้บางกลุ่มโดยไม่ต้อง deploy ใหม่',
    meaningEn:
      'A configuration switch that turns a feature on or off without redeploying code',
    example:
      'We shipped the new sync engine behind a feature flag for beta testers first.',
    subtopic: 'delivery',
  },
  {
    front: 'Beta release (n.)',
    meaningTh: 'การปล่อยเวอร์ชันทดลองให้ผู้ใช้กลุ่มแรกได้ลองใช้จริงเพื่อเก็บฟีดแบ็กและหาบั๊กก่อนเปิดทั่วไป',
    meaningEn:
      'An early pre-launch release shared with a limited group to gather real-world feedback',
    example:
      'Our beta release uncovered two iOS Safari audio quirks before public launch.',
    subtopic: 'delivery',
  },
  {
    front: 'Rollout (n.)',
    meaningTh: 'กระบวนการทยอยปล่อยฟีเจอร์ใหม่สู่ผู้ใช้ทีละกลุ่มจนครบ 100%',
    meaningEn: 'The staged introduction of a new feature or update to users over time',
    example:
      'We started a gradual rollout to 10% of accounts while monitoring error rates.',
    subtopic: 'delivery',
  },
  {
    front: 'Handoff (n.)',
    meaningTh: 'การส่งต่องานออกแบบพร้อมสเปกและรายละเอียดครบถ้วนจากทีมดีไซน์ไปยังทีมวิศวกรรม',
    meaningEn:
      'Passing finalized designs, specs, and edge-case details from design to engineering',
    example:
      'A thorough design handoff includes hover states, mobile breakpoints, and copy.',
    subtopic: 'delivery',
  },
  {
    front: 'QA (abbr.)',
    meaningTh: 'Quality Assurance — กระบวนการตรวจสอบคุณภาพและทดสอบการใช้งานก่อนปล่อยฟีเจอร์จริง',
    meaningEn:
      'Quality Assurance — systematic testing to ensure a release meets quality standards',
    example: 'The checkout update passed QA on both Android and iPhone devices.',
    subtopic: 'delivery',
  },
  {
    front: 'Blocker (n.)',
    meaningTh: 'อุปสรรคสำคัญที่ทำให้งานหยุดชะงักและเดินหน้าต่อไม่ได้จนกว่าจะแก้ไข',
    meaningEn:
      'An urgent issue or dependency that prevents a team from making further progress',
    example: 'Waiting on app store certificate renewal is our only blocker for release.',
    subtopic: 'delivery',
  },

  // usability (10)
  {
    front: 'Usability testing (n.)',
    meaningTh: 'การทดสอบให้ผู้ใช้จริงลองทำภารกิจบนหน้าจอเพื่อสังเกตจุดที่สับสนหรือติดขัด',
    meaningEn:
      'Observing real users complete tasks in a product to uncover confusion or design flaws',
    example:
      'Usability testing showed users expected the save button at the bottom of the form.',
    subtopic: 'usability',
  },
  {
    front: 'Heuristic evaluation (n.)',
    meaningTh: 'การตรวจประเมินอินเทอร์เฟซโดยผู้เชี่ยวชาญเทียบกับหลักการออกแบบใช้งานที่ยอมรับกันทั่วไป',
    meaningEn:
      'An expert review of an interface against established usability principles',
    example:
      'A quick heuristic evaluation flagged missing undo confirmations on delete actions.',
    subtopic: 'usability',
  },
  {
    front: 'Accessibility (n.)',
    meaningTh:
      'การออกแบบให้ทุกคนใช้งานได้เท่าเทียม รวมถึงผู้ใช้คีย์บอร์ด โปรแกรมอ่านหน้าจอ หรือมีปัญหาสายตา',
    meaningEn:
      'Designing products so people of all abilities can perceive, navigate, and use them',
    example:
      'Checking color contrast and keyboard focus is part of our accessibility checklist.',
    subtopic: 'usability',
  },
  {
    front: 'Onboarding (n.)',
    meaningTh: 'ประสบการณ์ช่วงแรกที่พาผู้ใช้ใหม่เข้าใจคุณค่าของแอปและเริ่มใช้งานจริงได้สำเร็จเร็วที่สุด',
    meaningEn:
      'The first-run experience that helps new users reach core value quickly and confidently',
    example:
      'A five-card interactive onboarding deck gets new learners reviewing in ten seconds.',
    subtopic: 'usability',
  },
  {
    front: 'Friction (n.)',
    meaningTh: 'ความติดขัดหรือขั้นตอนจุกจิกที่ไม่จำเป็นซึ่งทำให้ผู้ใช้เหนื่อยหรือเลิกใช้งานกลางคัน',
    meaningEn: 'Any unnecessary effort, delay, or confusion that slows users down',
    example:
      'Removing mandatory account creation eliminated the biggest friction on day one.',
    subtopic: 'usability',
  },
  {
    front: 'Cognitive load (n.)',
    meaningTh: 'ภาระทางความคิด — ปริมาณข้อมูลหรือตัวเลือกที่ผู้ใช้ต้องประมวลผลในสมองพร้อมกัน',
    meaningEn:
      'The amount of mental effort required for a user to understand and use an interface',
    example:
      'Hiding advanced filters on mobile keeps cognitive load low on small screens.',
    subtopic: 'usability',
  },
  {
    front: 'Task completion rate (n.)',
    meaningTh: 'อัตราการทำภารกิจสำเร็จ — สัดส่วนผู้ใช้ที่ทำขั้นตอนเป้าหมายจนจบได้โดยไม่หลงทาง',
    meaningEn:
      'The percentage of users who successfully finish a target task without failing',
    example: 'Our redesign boosted the deck-import task completion rate from 68% to 94%.',
    subtopic: 'usability',
  },
  {
    front: 'Heatmap (n.)',
    meaningTh: 'แผนภาพสีแสดงบริเวณที่ผู้ใช้คลิก แตะ หรือเลื่อนดูบ่อยที่สุดบนหน้าเว็บ',
    meaningEn:
      'A visual overlay showing where users click, tap, or scroll most frequently on a page',
    example:
      'The heatmap revealed that visitors kept clicking a non-interactive pricing badge.',
    subtopic: 'usability',
  },
  {
    front: 'NPS (abbr.)',
    meaningTh: 'Net Promoter Score — ดัชนีวัดความพึงพอใจและแนวโน้มที่ลูกค้าจะแนะนำสินค้าให้คนอื่น',
    meaningEn:
      'Net Promoter Score — a metric gauging customer loyalty by asking how likely they are to recommend you',
    example: 'Our NPS jumped 15 points after we improved offline reliability.',
    subtopic: 'usability',
  },
  {
    front: 'Card sorting (n.)',
    meaningTh: 'วิธีวิจัย UX ที่ให้ผู้ใช้จัดกลุ่มหัวข้อด้วยตัวเองเพื่อออกแบบโครงสร้างเมนูให้ตรงวิธีคิดจริง',
    meaningEn:
      'A UX research technique where users group topics to inform intuitive menu structure',
    example:
      'Card sorting confirmed users expect backup settings right alongside import tools.',
    subtopic: 'usability',
  },
]

export function getProductUxVocabNotes(locale: Locale): readonly CreateDeckNoteInput[] {
  return buildDomainVocabNotes('product-ux', ENTRIES, locale)
}
