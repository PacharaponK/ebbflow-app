import type { CreateDeckNoteInput } from '@/db/repositories'
import type { Locale } from '@/lib/i18n'
import { type BilingualVocabEntry, buildDomainVocabNotes } from './types'

const ENTRIES: readonly BilingualVocabEntry[] = [
  // code-review (10)
  {
    front: 'Refactor (v.)',
    meaningTh: 'ปรับโครงสร้างโค้ดให้อ่านง่ายและดูแลง่ายขึ้นโดยไม่เปลี่ยนพฤติกรรมภายนอก',
    meaningEn:
      'To restructure existing code to improve clarity or maintainability without changing behavior',
    example: 'Let us refactor the billing helper before adding multi-currency support.',
    subtopic: 'code-review',
  },
  {
    front: 'Deprecated (adj.)',
    meaningTh: 'เลิกแนะนำให้ใช้และเตรียมถอดออกในเวอร์ชันถัดไป',
    meaningEn: 'Marked as outdated and scheduled for removal in a future release',
    example: 'That v1 auth endpoint is deprecated; please migrate to v2.',
    subtopic: 'code-review',
  },
  {
    front: 'Technical debt (n.)',
    meaningTh: 'หนี้ทางเทคนิค — ต้นทุนการแก้โค้ดในอนาคตที่เกิดจากการเลือกทางลัดเพื่อให้ส่งงานเร็ว',
    meaningEn:
      'Future rework costs created by choosing quick shortcuts over cleaner solutions',
    example: 'We set aside 20% of each sprint to pay down critical technical debt.',
    subtopic: 'code-review',
  },
  {
    front: 'Boilerplate (n.)',
    meaningTh: 'โค้ดโครงร่างพื้นฐานที่ต้องเขียนซ้ำ ๆ ในหลายไฟล์',
    meaningEn: 'Repetitive standard code required to wire up common functionality',
    example: 'The new SDK removes most of the boilerplate around request retries.',
    subtopic: 'code-review',
  },
  {
    front: 'Edge case (n.)',
    meaningTh: 'กรณีขอบเขตหรือสถานการณ์พิเศษที่เกิดไม่บ่อยแต่ทำให้ระบบพังได้ถ้าไม่ดักไว้',
    meaningEn:
      'An unusual or extreme input scenario that occurs outside normal operating paths',
    example: 'Did we handle the edge case where a user submits an empty cart?',
    subtopic: 'code-review',
  },
  {
    front: 'Nitpick (n.)',
    meaningTh: 'ข้อสังเกตเล็ก ๆ น้อย ๆ ในการรีวิวโค้ด (เช่น ชื่อตัวแปร/จัดรูปแบบ) ที่ไม่บล็อกการ merge',
    meaningEn:
      'A minor style or naming comment in a code review that does not block approval',
    example:
      'Just one small nitpick on the variable name; otherwise looks great to merge.',
    subtopic: 'code-review',
  },
  {
    front: 'Linting (n.)',
    meaningTh: 'การตรวจโค้ดอัตโนมัติเพื่อหาจุดเสี่ยงและบังคับรูปแบบการเขียนให้ตรงมาตรฐานทีม',
    meaningEn: 'Automated static analysis that flags potential bugs and style violations',
    example: 'CI failed because linting caught an unused import in the header component.',
    subtopic: 'code-review',
  },
  {
    front: 'Code smell (n.)',
    meaningTh: 'สัญญาณบ่งชี้ว่าโค้ดอาจมีปัญหาเชิงโครงสร้าง แม้จะยังทำงานได้อยู่ก็ตาม',
    meaningEn:
      'A surface pattern in code suggesting a deeper design or maintainability issue',
    example: 'A 400-line function with six nested conditionals is a classic code smell.',
    subtopic: 'code-review',
  },
  {
    front: 'Pull request (n.)',
    meaningTh: 'คำขอรวมโค้ดเข้าสาขาหลัก เพื่อให้เพื่อนร่วมทีมตรวจสอบและคอมเมนต์ก่อน merge',
    meaningEn:
      'A proposal to merge code changes into a repository branch after peer review',
    example: 'Keep your pull request small so reviewers can inspect it thoroughly.',
    subtopic: 'code-review',
  },
  {
    front: 'Merge conflict (n.)',
    meaningTh: 'ข้อขัดแย้งของโค้ดเมื่อสองสาขาแก้ไขบรรทัดเดียวกันจน Git รวมให้อัตโนมัติไม่ได้',
    meaningEn:
      'A Git error occurring when two branches modify the same lines incompatibly',
    example: 'Please rebase onto main and resolve the merge conflict in routes.ts.',
    subtopic: 'code-review',
  },

  // architecture (10)
  {
    front: 'Idempotent (adj.)',
    meaningTh: 'เรียกซ้ำกี่ครั้งก็ได้ผลลัพธ์เหมือนเดิม ไม่สร้างข้อมูลหรือผลข้างเคียงซ้ำซ้อน',
    meaningEn:
      'Producing the exact same state whether an operation is run once or multiple times',
    example: 'Payment retries must be idempotent so we never charge a customer twice.',
    subtopic: 'architecture',
  },
  {
    front: 'Decouple (v.)',
    meaningTh: 'แยกส่วนประกอบของระบบออกจากกันเพื่อลดการพึ่งพิงและแก้ไขได้อิสระ',
    meaningEn: 'To separate system components so changes in one do not break another',
    example: 'Using an event queue lets us decouple order creation from email delivery.',
    subtopic: 'architecture',
  },
  {
    front: 'Microservice (n.)',
    meaningTh: 'สถาปัตยกรรมที่แบ่งระบบเป็นบริการย่อยอิสระแต่ละหน้าที่และ deploy แยกกันได้',
    meaningEn:
      'A small, independently deployable service focused on one business capability',
    example: 'We extracted search into its own microservice to scale it independently.',
    subtopic: 'architecture',
  },
  {
    front: 'Monolith (n.)',
    meaningTh: 'ระบบที่รวมทุกโมดูลไว้ในโค้ดเบสและหน่วย deploy เดียวกัน',
    meaningEn: 'An application built and deployed as a single unified codebase',
    example:
      'Starting with a well-structured monolith helped our small team ship faster.',
    subtopic: 'architecture',
  },
  {
    front: 'Middleware (n.)',
    meaningTh: 'ชั้นโค้ดตัวกลางที่ทำงานคั่นระหว่างรับคำขอ (request) กับส่งคำตอบ (response)',
    meaningEn:
      'Software layer that intercepts requests and responses for tasks like auth or logging',
    example: 'We added authentication middleware to protect all admin API routes.',
    subtopic: 'architecture',
  },
  {
    front: 'Payload (n.)',
    meaningTh: 'เนื้อหาข้อมูลจริงที่ส่งไปมากับคำขอหรือเหตุการณ์ (ไม่นับส่วนหัว metadata)',
    meaningEn: 'The core data carried inside an API request, response, or message',
    example: 'Trim unused fields from the JSON payload to speed up mobile loading.',
    subtopic: 'architecture',
  },
  {
    front: 'Webhook (n.)',
    meaningTh: 'การแจ้งเตือนอัตโนมัติผ่าน HTTP เมื่อเกิดเหตุการณ์ในระบบหนึ่งไปยังอีกระบบหนึ่ง',
    meaningEn: 'An automated HTTP callback sent to another service when an event occurs',
    example: 'Stripe sends a webhook to our server whenever a subscription renews.',
    subtopic: 'architecture',
  },
  {
    front: 'Rate limiting (n.)',
    meaningTh: 'การจำกัดจำนวนคำขอต่อช่วงเวลา เพื่อป้องกันระบบล่มหรือการใช้งานเกินขอบเขต',
    meaningEn: 'Restricting how many requests a client can make within a set time window',
    example:
      'We enabled rate limiting on the login endpoint to block brute-force attacks.',
    subtopic: 'architecture',
  },
  {
    front: 'Caching (n.)',
    meaningTh: 'การเก็บผลลัพธ์ที่ใช้บ่อยไว้ในหน่วยความจำที่เข้าถึงเร็วเพื่อลดภาระการคำนวณซ้ำ',
    meaningEn: 'Storing frequently accessed data in fast storage to reduce repeated work',
    example: 'Adding Redis caching cut our product catalog response time by 80%.',
    subtopic: 'architecture',
  },
  {
    front: 'Concurrency (n.)',
    meaningTh: 'ความสามารถในการจัดการหลายงานพร้อมกันในช่วงเวลาเดียวกันอย่างปลอดภัย',
    meaningEn: 'Handling multiple overlapping tasks safely within the same time period',
    example: 'High concurrency during flash sales exposed a locking bug in inventory.',
    subtopic: 'architecture',
  },

  // debugging (10)
  {
    front: 'Stack trace (n.)',
    meaningTh: 'รายงานลำดับการเรียกฟังก์ชันย้อนหลัง ณ จุดที่โปรแกรมเกิดข้อผิดพลาด',
    meaningEn: 'A report of the active function calls at the moment an error occurred',
    example: 'Attach the full stack trace to the bug ticket so we can locate the crash.',
    subtopic: 'debugging',
  },
  {
    front: 'Regression (n.)',
    meaningTh: 'บั๊กที่ทำให้ฟีเจอร์ซึ่งเคยทำงานได้ดีอยู่แล้วกลับมาพังหลังการแก้ไขโค้ดใหม่',
    meaningEn: 'A bug that breaks previously working functionality after a new change',
    example: 'Automated tests caught a login regression before it reached production.',
    subtopic: 'debugging',
  },
  {
    front: 'Reproduce (v.)',
    meaningTh: 'จำลองขั้นตอนให้เกิดบั๊กซ้ำได้จริงเพื่อหาสาเหตุและยืนยันว่าแก้หายแล้ว',
    meaningEn: 'To reliably trigger a reported bug under controlled conditions',
    example: 'I cannot reproduce the crash on Chrome, so it may be Safari-specific.',
    subtopic: 'debugging',
  },
  {
    front: 'Race condition (n.)',
    meaningTh: 'บั๊กที่ผลลัพธ์เพี้ยนขึ้นอยู่กับจังหวะเวลาที่งานสองอย่างวิ่งแข่งกันเสร็จก่อนหลัง',
    meaningEn:
      'A flaw where system behavior depends unpredictably on the timing of concurrent events',
    example:
      'Two rapid button taps triggered a race condition that created duplicate orders.',
    subtopic: 'debugging',
  },
  {
    front: 'Memory leak (n.)',
    meaningTh: 'หน่วยความจำรั่ว — โปรแกรมจองหน่วยความจำแล้วไม่คืน ทำให้กิน RAM เพิ่มขึ้นเรื่อย ๆ',
    meaningEn:
      'A bug where memory is allocated but never released, gradually degrading performance',
    example: 'Unclosed WebSocket listeners caused a memory leak after hours of use.',
    subtopic: 'debugging',
  },
  {
    front: 'Breakpoint (n.)',
    meaningTh: 'จุดหยุดชั่วคราวในเครื่องมือดีบัก เพื่อตรวจสอบค่าตัวแปรทีละบรรทัด',
    meaningEn:
      'An intentional pause point set in code to inspect runtime state during debugging',
    example: 'Set a breakpoint inside the parser to inspect the incoming token list.',
    subtopic: 'debugging',
  },
  {
    front: 'Workaround (n.)',
    meaningTh: 'วิธีแก้ขัดชั่วคราวให้ระบบพอใช้งานไปก่อนระหว่างรอแก้ที่ต้นเหตุจริง',
    meaningEn: 'A temporary solution that bypasses a bug until a proper fix is shipped',
    example: 'Clearing local cache is a quick workaround while we patch the sync bug.',
    subtopic: 'debugging',
  },
  {
    front: 'Root cause (n.)',
    meaningTh: 'สาเหตุที่แท้จริงต้นตอของปัญหา (ไม่ใช่อาการปลายเหตุ)',
    meaningEn: 'The fundamental underlying reason a failure or defect occurred',
    example: 'Our postmortem traced the root cause to an expired TLS certificate.',
    subtopic: 'debugging',
  },
  {
    front: 'Hotfix (n.)',
    meaningTh: 'การแก้โค้ดเร่งด่วนแล้วปล่อยขึ้นระบบจริงทันทีเพื่อหยุดปัญหาร้ายแรง',
    meaningEn:
      'An urgent code patch deployed immediately to fix a critical production bug',
    example: 'We shipped a hotfix within twenty minutes to restore checkout.',
    subtopic: 'debugging',
  },
  {
    front: 'Flaky test (n.)',
    meaningTh: 'เทสต์ที่ไม่เสถียร เดี๋ยวผ่านเดี๋ยวพังทั้งที่ไม่ได้แก้โค้ด',
    meaningEn:
      'An automated test that passes and fails intermittently without code changes',
    example: 'Hardcoded timeouts made the end-to-end suite fail with flaky tests.',
    subtopic: 'debugging',
  },

  // devops (10)
  {
    front: 'CI/CD (abbr.)',
    meaningTh:
      'Continuous Integration / Continuous Delivery — ระบบตรวจทดสอบและปล่อยโค้ดอัตโนมัติ',
    meaningEn:
      'Continuous Integration and Continuous Delivery — automated pipelines for testing and deploying code',
    example: 'Every pull request runs unit tests and linting through our CI/CD pipeline.',
    subtopic: 'devops',
  },
  {
    front: 'Rollback (n.)',
    meaningTh: 'การย้อนระบบกลับไปใช้เวอร์ชันก่อนหน้าอย่างรวดเร็วเมื่อเวอร์ชันใหม่มีปัญหา',
    meaningEn: 'Reverting a deployment back to its last known stable version',
    example: 'Error rates spiked after release, so we triggered an immediate rollback.',
    subtopic: 'devops',
  },
  {
    front: 'Containerization (n.)',
    meaningTh: 'การแพ็กแอปพร้อมไลบรารีและสภาพแวดล้อมลงคอนเทนเนอร์ให้รันเหมือนกันทุกเครื่อง',
    meaningEn:
      'Packaging an app with its dependencies so it runs consistently across environments',
    example: 'Containerization with Docker eliminated most "works on my machine" bugs.',
    subtopic: 'devops',
  },
  {
    front: 'Provisioning (n.)',
    meaningTh: 'การจัดเตรียมและตั้งค่าเซิร์ฟเวอร์ เครือข่าย หรือฐานข้อมูลให้พร้อมใช้งาน',
    meaningEn:
      'Setting up and configuring infrastructure resources such as servers and databases',
    example: 'Terraform automates provisioning new staging environments in minutes.',
    subtopic: 'devops',
  },
  {
    front: 'Uptime (n.)',
    meaningTh: 'ระยะเวลาที่ระบบทำงานและพร้อมให้บริการได้ตามปกติ (มักคิดเป็นเปอร์เซ็นต์)',
    meaningEn: 'The percentage of time a service stays online and operational',
    example: 'Our API maintained 99.98% uptime throughout the holiday peak.',
    subtopic: 'devops',
  },
  {
    front: 'Latency (n.)',
    meaningTh: 'ความหน่วง — ระยะเวลาตั้งแต่ส่งคำขอจนเริ่มได้รับข้อมูลตอบกลับ',
    meaningEn: 'The delay between sending a request and receiving the response',
    example: 'Moving servers to Singapore cut latency for Southeast Asian users in half.',
    subtopic: 'devops',
  },
  {
    front: 'Observability (n.)',
    meaningTh: 'ความสามารถในการมองเห็นสภาพภายในระบบผ่าน logs, metrics และ traces',
    meaningEn:
      'Understanding a system’s internal state through logs, metrics, and traces',
    example:
      'Better observability let us spot slow database queries before users complained.',
    subtopic: 'devops',
  },
  {
    front: 'Staging (n.)',
    meaningTh: 'สภาพแวดล้อมทดสอบที่จำลองเหมือนระบบจริงทุกอย่างเพื่อตรวจเช็กก่อนปล่อยจริง',
    meaningEn:
      'A pre-production environment mirroring live systems for final verification',
    example:
      'Please verify the migration script on staging before running it in production.',
    subtopic: 'devops',
  },
  {
    front: 'Load balancer (n.)',
    meaningTh: 'ตัวกระจายทราฟฟิกไปยังเซิร์ฟเวอร์หลายเครื่องเพื่อไม่ให้เครื่องใดทำงานหนักเกินไป',
    meaningEn:
      'A component that distributes incoming network traffic across multiple servers',
    example: 'The load balancer automatically routes traffic away from unhealthy nodes.',
    subtopic: 'devops',
  },
  {
    front: 'Zero-downtime (adj.)',
    meaningTh: 'อัปเดตหรือย้ายระบบได้โดยผู้ใช้ไม่สะดุดและระบบไม่หยุดให้บริการ',
    meaningEn:
      'Deploying updates or migrations without interrupting live service availability',
    example: 'Blue-green deployments let us achieve zero-downtime releases every week.',
    subtopic: 'devops',
  },

  // engineering (10)
  {
    front: 'Backward compatible (adj.)',
    meaningTh: 'เข้ากันได้กับเวอร์ชันเก่า — ระบบใหม่ยังรองรับข้อมูลหรือโค้ดเดิมโดยไม่พัง',
    meaningEn: 'Able to work seamlessly with older versions, data formats, or clients',
    example: 'Adding an optional field keeps the API response backward compatible.',
    subtopic: 'engineering',
  },
  {
    front: 'Abstraction (n.)',
    meaningTh: 'การซ่อนรายละเอียดการทำงานที่ซับซ้อนไว้หลังอินเทอร์เฟซที่เรียบง่าย',
    meaningEn: 'Hiding complex implementation details behind a simpler interface',
    example: 'A clean storage abstraction lets us swap IndexedDB adapters in tests.',
    subtopic: 'engineering',
  },
  {
    front: 'Dependency (n.)',
    meaningTh: 'ไลบรารี แพ็กเกจ หรือบริการภายนอกที่โปรเจกต์ต้องพึ่งพาในการทำงาน',
    meaningEn: 'An external library, package, or module that a codebase relies on',
    example: 'We audit every new dependency for bundle size and security risks.',
    subtopic: 'engineering',
  },
  {
    front: 'Immutable (adj.)',
    meaningTh: 'เปลี่ยนแปลงค่าเดิมไม่ได้โดยตรง — หากต้องการแก้ต้องสร้างสำเนาชุดใหม่',
    meaningEn: 'Unable to be modified after creation; updates produce a new copy instead',
    example: 'Keeping state immutable makes undo history much easier to implement.',
    subtopic: 'engineering',
  },
  {
    front: 'Asynchronous (adj.)',
    meaningTh: 'ทำงานแบบไม่ต้องรอให้คำสั่งก่อนหน้าเสร็จสมบูรณ์จึงไปทำอย่างอื่นต่อได้',
    meaningEn:
      'Executing operations independently without blocking the main flow while waiting',
    example:
      'File imports run in an asynchronous worker so the interface stays responsive.',
    subtopic: 'engineering',
  },
  {
    front: 'Serialization (n.)',
    meaningTh: 'การแปลงโครงสร้างข้อมูลในหน่วยความจำเป็นข้อความหรือไบต์เพื่อจัดเก็บหรือส่งผ่านเครือข่าย',
    meaningEn:
      'Converting in-memory objects into a format like JSON or bytes for storage or transfer',
    example: 'Dates are stored as epoch timestamps to avoid serialization timezone bugs.',
    subtopic: 'engineering',
  },
  {
    front: 'Authentication (n.)',
    meaningTh: 'การยืนยันตัวตนว่าเป็นใคร (เช่น ล็อกอินด้วยรหัสผ่านหรือโทเคน)',
    meaningEn: 'Verifying who a user or service is before granting access',
    example: 'We use OAuth 2.0 for authentication across all internal tools.',
    subtopic: 'engineering',
  },
  {
    front: 'Authorization (n.)',
    meaningTh: 'การตรวจสอบสิทธิ์ว่าผู้ใช้ที่ยืนยันตัวตนแล้วมีสิทธิ์ทำอะไรได้บ้าง',
    meaningEn:
      'Checking what actions or resources an authenticated user is allowed to access',
    example:
      'Authentication passed, but authorization failed because the user lacks admin rights.',
    subtopic: 'engineering',
  },
  {
    front: 'Open-source (adj.)',
    meaningTh: 'ซอฟต์แวร์เปิดเผยซอร์สโค้ดที่อนุญาตให้ดู ใช้งาน หรือร่วมพัฒนาต่อได้ตามสัญญาอนุญาต',
    meaningEn:
      'Software whose source code is publicly available to inspect, use, and contribute to',
    example:
      'We rely on battle-tested open-source libraries for scheduling and Markdown parsing.',
    subtopic: 'engineering',
  },
  {
    front: 'Breaking change (n.)',
    meaningTh: 'การเปลี่ยนแปลงที่ทำให้โค้ดหรือลูกค้าที่ใช้เวอร์ชันเดิมทำงานไม่ได้จนกว่าจะปรับตาม',
    meaningEn:
      'An update that requires existing callers or users to change their code to stay compatible',
    example:
      'Renaming a required API field is a breaking change and needs a major version bump.',
    subtopic: 'engineering',
  },
]

export function getDeveloperVocabNotes(locale: Locale): readonly CreateDeckNoteInput[] {
  return buildDomainVocabNotes('developer', ENTRIES, locale)
}
