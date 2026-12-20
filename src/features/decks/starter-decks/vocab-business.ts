import type { CreateDeckNoteInput } from '@/db/repositories'
import type { Locale } from '@/lib/i18n'
import { type BilingualVocabEntry, buildDomainVocabNotes } from './types'

const ENTRIES: readonly BilingualVocabEntry[] = [
  // meeting (10)
  {
    front: 'Agenda (n.)',
    meaningTh: 'วาระการประชุม — รายการหัวข้อที่จะหารือตามลำดับ',
    meaningEn: 'A structured list of topics to be discussed during a meeting',
    example: 'Please share the meeting agenda at least one day in advance.',
    subtopic: 'meeting',
  },
  {
    front: 'Minutes (n.)',
    meaningTh: 'รายงานการประชุม — บันทึกสรุปประเด็นและมติสำคัญจากการประชุม',
    meaningEn: 'The written record of key discussions and decisions made in a meeting',
    example: 'I will circulate the meeting minutes to everyone this afternoon.',
    subtopic: 'meeting',
  },
  {
    front: 'Action item (n.)',
    meaningTh: 'งานที่ต้องนำไปทำต่อ — รายการงานที่มอบหมายผู้รับผิดชอบและกำหนดส่งชัดเจน',
    meaningEn: 'A specific task assigned to someone as an outcome of a meeting',
    example: 'Let us confirm all action items and owners before ending the call.',
    subtopic: 'meeting',
  },
  {
    front: 'Consensus (n.)',
    meaningTh: 'มติเอกฉันท์หรือความเห็นพ้องร่วมกันของกลุ่ม',
    meaningEn: 'General agreement reached by all or most members of a group',
    example: 'We reached consensus on the launch date after reviewing the risks.',
    subtopic: 'meeting',
  },
  {
    front: 'Adjourn (v.)',
    meaningTh: 'ปิดการประชุม หรือพักการประชุมไว้ชั่วคราว',
    meaningEn: 'To formally close or pause a meeting until a later time',
    example: 'Since we have covered every topic, let us adjourn the meeting.',
    subtopic: 'meeting',
  },
  {
    front: 'Facilitate (v.)',
    meaningTh: 'อำนวยความสะดวกและนำการประชุมหรือเวิร์กช็อปให้ราบรื่น',
    meaningEn: 'To guide a discussion or process so participants can work smoothly',
    example: 'She will facilitate tomorrow’s cross-team planning workshop.',
    subtopic: 'meeting',
  },
  {
    front: 'Wrap up (phr.)',
    meaningTh: 'สรุปจบ — ปิดประเด็นหรือปิดการประชุมให้เรียบร้อย',
    meaningEn: 'To summarize final points and bring a meeting or task to a close',
    example: 'We have five minutes left, so let us wrap up with the next steps.',
    subtopic: 'meeting',
  },
  {
    front: 'Recap (n.)',
    meaningTh: 'บทสรุปย่อ — การทวนประเด็นสำคัญสั้น ๆ หลังจบการคุยหรือประชุม',
    meaningEn: 'A brief summary restating the main points of a discussion',
    example: 'Here is a quick recap of what we agreed on during the kickoff.',
    subtopic: 'meeting',
  },
  {
    front: 'Takeaway (n.)',
    meaningTh: 'ข้อคิดหรือประเด็นสำคัญที่ได้กลับไปใช้งานต่อ',
    meaningEn: 'A key fact, insight, or lesson to remember from a discussion',
    example: 'My main takeaway from the client review is that speed matters most.',
    subtopic: 'meeting',
  },
  {
    front: 'Follow up (phr.)',
    meaningTh: 'ติดตามผล — ติดต่อสอบถามความคืบหน้าหรือดำเนินการต่อจากเรื่องก่อนหน้า',
    meaningEn: 'To check in on progress or take the next step after an earlier contact',
    example: 'I will follow up with the vendor if we do not hear back by Friday.',
    subtopic: 'meeting',
  },

  // communication (10)
  {
    front: 'Touch base (phr.)',
    meaningTh: 'แวะคุยอัปเดตสั้น ๆ เพื่อให้ข้อมูลตรงกัน',
    meaningEn: 'To briefly check in with someone to share updates or stay aligned',
    example: 'Let us touch base next Tuesday to review the client feedback.',
    subtopic: 'communication',
  },
  {
    front: 'Loop in (phr.)',
    meaningTh: 'ดึงเข้ามามีส่วนร่วมในวงสนทนาหรืออีเมลเพื่อให้รับทราบเรื่องเดียวกัน',
    meaningEn: 'To include someone in an email thread, chat, or discussion',
    example: 'I am looping in the legal team to review the revised contract.',
    subtopic: 'communication',
  },
  {
    front: 'Clarify (v.)',
    meaningTh: 'ชี้แจงให้ชัดเจนขึ้นเพื่อลดความเข้าใจคลาดเคลื่อน',
    meaningEn: 'To explain something more clearly to remove confusion',
    example: 'Could you clarify whether the budget covers travel expenses?',
    subtopic: 'communication',
  },
  {
    front: 'Escalate (v.)',
    meaningTh: 'ยกระดับปัญหาขึ้นไปยังผู้มีอำนาจตัดสินใจหรือระดับที่สูงกว่า',
    meaningEn: 'To raise an urgent or unresolved issue to a higher level of authority',
    example: 'If the outage lasts another hour, we must escalate it to leadership.',
    subtopic: 'communication',
  },
  {
    front: 'Align (v.)',
    meaningTh: 'ปรับความเข้าใจและเป้าหมายของทุกฝ่ายให้ตรงกัน',
    meaningEn: 'To ensure people or teams share the same understanding and priorities',
    example: 'Sales and support need to align on how we handle renewal requests.',
    subtopic: 'communication',
  },
  {
    front: 'Briefing (n.)',
    meaningTh: 'การสรุปข้อมูลสำคัญสั้น ๆ ก่อนเริ่มงานหรือก่อนตัดสินใจ',
    meaningEn: 'A short session or document giving essential information before action',
    example: 'The executive briefing covered Q4 targets in under ten minutes.',
    subtopic: 'communication',
  },
  {
    front: 'Correspondence (n.)',
    meaningTh: 'การติดต่อสื่อสารทางเอกสารหรืออีเมลอย่างเป็นทางการ',
    meaningEn: 'Written communication exchanged via emails, letters, or formal messages',
    example: 'Please keep all client correspondence stored in the project folder.',
    subtopic: 'communication',
  },
  {
    front: 'Concise (adj.)',
    meaningTh: 'กระชับ ได้ใจความ ไม่เยิ่นเย้อ',
    meaningEn: 'Giving clear information in as few words as necessary',
    example: 'Keep the executive summary concise so busy readers grasp it quickly.',
    subtopic: 'communication',
  },
  {
    front: 'Transparent (adj.)',
    meaningTh: 'โปร่งใส เปิดเผยข้อมูลและเหตุผลอย่างตรงไปตรงมา',
    meaningEn: 'Open and honest about processes, numbers, and decisions',
    example: 'Being transparent about delays builds more trust with customers.',
    subtopic: 'communication',
  },
  {
    front: 'FYI (abbr.)',
    meaningTh: 'For Your Information — แจ้งเพื่อทราบ (ไม่จำเป็นต้องตอบหรือลงมือทำทันที)',
    meaningEn:
      'For Your Information — shared to keep someone informed without requiring action',
    example: 'FYI, the office will close early this Friday for maintenance.',
    subtopic: 'communication',
  },

  // project (10)
  {
    front: 'Deliverable (n.)',
    meaningTh: 'ชิ้นงานหรือผลลัพธ์ที่ต้องส่งมอบตามข้อตกลงของโครงการ',
    meaningEn: 'A tangible output or result that must be completed and handed over',
    example: 'The final audit report is our main deliverable for phase one.',
    subtopic: 'project',
  },
  {
    front: 'Milestone (n.)',
    meaningTh: 'หมุดหมายสำคัญที่ใช้วัดความก้าวหน้าในแต่ละช่วงของโครงการ',
    meaningEn: 'A major checkpoint marking significant progress on a project timeline',
    example: 'Signing off on the pilot contract is our biggest milestone this quarter.',
    subtopic: 'project',
  },
  {
    front: 'Timeline (n.)',
    meaningTh: 'กรอบเวลาหรือตารางกำหนดการของงานตั้งแต่ต้นจนจบ',
    meaningEn: 'A schedule showing when each phase or task is planned to happen',
    example: 'We had to adjust the timeline after the supplier delayed shipment.',
    subtopic: 'project',
  },
  {
    front: 'Bottleneck (n.)',
    meaningTh: 'คอขวด — จุดที่ทำให้งานทั้งกระบวนการช้าลงหรือติดขัด',
    meaningEn: 'A point in a workflow that slows down overall progress',
    example: 'Manual invoice approval has become our biggest operational bottleneck.',
    subtopic: 'project',
  },
  {
    front: 'Scope creep (n.)',
    meaningTh: 'ขอบเขตงานบานปลาย — การเพิ่มงานนอกแผนเดิมทีละน้อยจนกระทบเวลาและงบ',
    meaningEn: 'Uncontrolled expansion of project requirements beyond the original plan',
    example: 'Strict change requests help prevent scope creep during delivery.',
    subtopic: 'project',
  },
  {
    front: 'Delegate (v.)',
    meaningTh: 'มอบหมายงานและอำนาจการตัดสินใจบางส่วนให้คนในทีมดูแล',
    meaningEn: 'To assign tasks or responsibilities to other team members',
    example: 'As the team grew, she learned to delegate daily reporting.',
    subtopic: 'project',
  },
  {
    front: 'Contingency (n.)',
    meaningTh: 'แผนสำรองหรือเงินสำรองสำหรับรับมือเหตุไม่คาดฝัน',
    meaningEn: 'A backup plan or reserve prepared for unexpected problems',
    example: 'Always include a contingency plan in case the primary venue falls through.',
    subtopic: 'project',
  },
  {
    front: 'Feasible (adj.)',
    meaningTh: 'เป็นไปได้ในทางปฏิบัติ คุ้มค่าและทำได้จริงภายใต้ทรัพยากรที่มี',
    meaningEn: 'Practical and achievable given current time, budget, and resources',
    example: 'We need to verify whether a two-week turnaround is truly feasible.',
    subtopic: 'project',
  },
  {
    front: 'Allocate (v.)',
    meaningTh: 'จัดสรรทรัพยากร เช่น งบประมาณ เวลา หรือกำลังคน ให้แต่ละงาน',
    meaningEn:
      'To distribute resources such as budget, time, or staff to specific purposes',
    example: 'Management decided to allocate more budget to customer onboarding.',
    subtopic: 'project',
  },
  {
    front: 'Handover (n.)',
    meaningTh: 'การส่งมอบงานและข้อมูลทั้งหมดต่อให้อีกทีมหรือผู้รับช่วงดูแลต่อ',
    meaningEn:
      'The structured transfer of responsibilities and knowledge to another person or team',
    example: 'She prepared a clear handover document before leaving for vacation.',
    subtopic: 'project',
  },

  // negotiation (10)
  {
    front: 'Leverage (n.)',
    meaningTh: 'อำนาจต่อรอง หรือแต้มต่อที่ใช้สร้างความได้เปรียบในการเจรจา',
    meaningEn: 'Strategic advantage or bargaining power used to influence an outcome',
    example: 'Having two competing offers gave us strong leverage in pricing talks.',
    subtopic: 'negotiation',
  },
  {
    front: 'Concession (n.)',
    meaningTh: 'การยอมถอยหรือผ่อนปรนเงื่อนไขบางส่วนเพื่อให้เจรจาเดินต่อได้',
    meaningEn: 'Something given up or compromised during a negotiation to reach a deal',
    example:
      'They offered a small price concession in exchange for a two-year commitment.',
    subtopic: 'negotiation',
  },
  {
    front: 'Counteroffer (n.)',
    meaningTh: 'ข้อเสนอโต้กลับ — ข้อเสนอเงื่อนไขใหม่ที่เสนอตอบแทนข้อเสนอเดิม',
    meaningEn: 'A revised offer made in response to an initial proposal',
    example:
      'After reviewing the quote, we sent a counteroffer with flexible payment terms.',
    subtopic: 'negotiation',
  },
  {
    front: 'Clause (n.)',
    meaningTh: 'ข้อกำหนดหรือเงื่อนไขเฉพาะข้อในสัญญา',
    meaningEn: 'A specific section or condition written into a legal contract',
    example: 'Check the termination clause carefully before signing the agreement.',
    subtopic: 'negotiation',
  },
  {
    front: 'NDA (abbr.)',
    meaningTh: 'Non-Disclosure Agreement — สัญญารักษาความลับทางธุรกิจ',
    meaningEn:
      'Non-Disclosure Agreement — a legal contract restricting sharing of confidential information',
    example: 'Both parties signed an NDA before sharing financial projections.',
    subtopic: 'negotiation',
  },
  {
    front: 'SLA (abbr.)',
    meaningTh:
      'Service Level Agreement — ข้อตกลงระดับการให้บริการ เช่น เวลาตอบกลับหรือความพร้อมใช้งาน',
    meaningEn:
      'Service Level Agreement — a formal commitment defining expected service standards',
    example: 'Our enterprise SLA guarantees a response within two hours.',
    subtopic: 'negotiation',
  },
  {
    front: 'Proposal (n.)',
    meaningTh: 'ข้อเสนอโครงการหรือข้อเสนอทางธุรกิจที่ระบุแผน งาน และราคา',
    meaningEn: 'A formal written plan or offer presented for approval or sale',
    example: 'The agency submitted a detailed proposal for the regional campaign.',
    subtopic: 'negotiation',
  },
  {
    front: 'Binding (adj.)',
    meaningTh: 'มีผลผูกพันทางกฎหมาย ต้องปฏิบัติตามข้อตกลง',
    meaningEn: 'Legally enforceable and obligating the parties to fulfill the terms',
    example: 'The letter of intent is non-binding until the final contract is signed.',
    subtopic: 'negotiation',
  },
  {
    front: 'Deadlock (n.)',
    meaningTh: 'ทางตันในการเจรจา — สถานการณ์ที่ทั้งสองฝ่ายไม่ยอมถอยจนตกลงกันไม่ได้',
    meaningEn: 'A standoff where neither side will budge and progress stalls',
    example:
      'Bringing in a neutral mediator helped break the deadlock over licensing fees.',
    subtopic: 'negotiation',
  },
  {
    front: 'Mutually beneficial (adj.)',
    meaningTh: 'ได้ประโยชน์ร่วมกันทั้งสองฝ่าย (วิน-วิน)',
    meaningEn: 'Producing clear advantages for every party involved in a deal',
    example: 'We aim to structure a mutually beneficial partnership for the long term.',
    subtopic: 'negotiation',
  },

  // strategy (10)
  {
    front: 'Stakeholder (n.)',
    meaningTh: 'ผู้มีส่วนได้ส่วนเสีย — บุคคลหรือกลุ่มที่มีผลต่อหรือได้รับผลกระทบจากโครงการ',
    meaningEn:
      'Any person, team, or organization with an interest in a project’s outcome',
    example: 'We need to align all key stakeholders before locking the Q3 roadmap.',
    subtopic: 'strategy',
  },
  {
    front: 'Benchmark (n.)',
    meaningTh: 'เกณฑ์มาตรฐานอ้างอิงสำหรับใช้วัดและเปรียบเทียบผลงาน',
    meaningEn: 'A standard or reference point against which performance is measured',
    example: 'We use industry benchmarks to evaluate our customer support speed.',
    subtopic: 'strategy',
  },
  {
    front: 'KPI (abbr.)',
    meaningTh: 'Key Performance Indicator — ตัวชี้วัดผลการดำเนินงานหลักที่ใช้วัดความสำเร็จ',
    meaningEn:
      'Key Performance Indicator — a measurable metric tracking progress toward a goal',
    example: 'On-time delivery rate is the operations team’s primary KPI this year.',
    subtopic: 'strategy',
  },
  {
    front: 'OKR (abbr.)',
    meaningTh: 'Objectives and Key Results — กรอบการตั้งเป้าหมายหลักพร้อมผลลัพธ์ที่วัดได้',
    meaningEn:
      'Objectives and Key Results — a goal-setting framework pairing ambitions with measurable outcomes',
    example: 'Each department reviews its quarterly OKRs during the all-hands meeting.',
    subtopic: 'strategy',
  },
  {
    front: 'Synergy (n.)',
    meaningTh: 'พลังผสาน — การทำงานร่วมกันแล้วได้ผลลัพธ์มากกว่าต่างคนต่างทำ',
    meaningEn:
      'Combined value created when two teams or businesses work together effectively',
    example:
      'The merger created strong synergy between logistics and retail distribution.',
    subtopic: 'strategy',
  },
  {
    front: 'Competitive advantage (n.)',
    meaningTh: 'ความได้เปรียบทางการแข่งขัน — จุดแข็งที่ทำให้ธุรกิจเหนือกว่าคู่แข่ง',
    meaningEn: 'A distinct edge that allows a company to outperform its rivals',
    example: 'Local customer service in Thai is our strongest competitive advantage.',
    subtopic: 'strategy',
  },
  {
    front: 'Core competency (n.)',
    meaningTh: 'ขีดความสามารถหลักที่เป็นความเชี่ยวชาญเฉพาะตัวขององค์กร',
    meaningEn: 'A defining strength or capability that sets an organization apart',
    example: 'We outsourced payroll so we could stay focused on our core competency.',
    subtopic: 'strategy',
  },
  {
    front: 'Turnaround (n.)',
    meaningTh: 'ระยะเวลาดำเนินการตั้งแต่รับงานจนเสร็จ หรือการพลิกฟื้นธุรกิจให้กลับมาดีขึ้น',
    meaningEn:
      'The time taken to complete a task, or a decisive recovery in business performance',
    example: 'Our new supplier cut the average order turnaround from five days to two.',
    subtopic: 'strategy',
  },
  {
    front: 'Scalable (adj.)',
    meaningTh: 'ขยายตัวรองรับการเติบโตได้ง่ายโดยต้นทุนไม่พุ่งตามเป็นเงาตามตัว',
    meaningEn: 'Capable of growing in volume or reach without losing efficiency',
    example:
      'We need a scalable onboarding process before expanding to three new regions.',
    subtopic: 'strategy',
  },
  {
    front: 'Value proposition (n.)',
    meaningTh: 'คุณค่าหลักที่สินค้าหรือบริการมอบให้ลูกค้าอย่างชัดเจนและแตกต่าง',
    meaningEn:
      'A clear statement of the unique benefit a product or service delivers to buyers',
    example:
      'Our value proposition is saving small clinics five hours of paperwork a week.',
    subtopic: 'strategy',
  },
]

export function getBusinessVocabNotes(locale: Locale): readonly CreateDeckNoteInput[] {
  return buildDomainVocabNotes('business', ENTRIES, locale)
}
