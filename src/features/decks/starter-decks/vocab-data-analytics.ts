import type { CreateDeckNoteInput } from '@/db/repositories'
import type { Locale } from '@/lib/i18n'
import { type BilingualVocabEntry, buildDomainVocabNotes } from './types'

const ENTRIES: readonly BilingualVocabEntry[] = [
  // metrics (10)
  {
    front: 'DAU / MAU (abbr.)',
    meaningTh:
      'Daily / Monthly Active Users — จำนวนผู้ใช้งานรายวันและรายเดือน ใช้ดูความเหนียวแน่นของแอป',
    meaningEn:
      'Daily Active Users and Monthly Active Users — core counts used to measure engagement stickiness',
    example:
      'A 40% DAU/MAU ratio shows learners return to review almost every other day.',
    subtopic: 'metrics',
  },
  {
    front: 'Retention rate (n.)',
    meaningTh: 'อัตราการกลับมาใช้งานซ้ำของผู้ใช้กลุ่มเดิมเมื่อเวลาผ่านไป (เช่น วันที่ 7 หรือวันที่ 30)',
    meaningEn:
      'The percentage of users who continue returning to a product over a given period',
    example: 'Day-30 retention rate rose after we added daily review reminders.',
    subtopic: 'metrics',
  },
  {
    front: 'Cohort (n.)',
    meaningTh: 'กลุ่มผู้ใช้ที่มีจุดเริ่มต้นหรือลักษณะร่วมกัน (เช่น กลุ่มที่สมัครใช้งานในเดือนมกราคม)',
    meaningEn:
      'A group of users who share a common starting event or characteristic over time',
    example:
      'Comparing the March cohort against January shows onboarding is working better.',
    subtopic: 'metrics',
  },
  {
    front: 'Baseline (n.)',
    meaningTh: 'ค่าฐานอ้างอิงเดิมก่อนเริ่มการเปลี่ยนแปลงหรือทดลอง เพื่อใช้วัดผลเทียบว่าดีขึ้นจริงไหม',
    meaningEn:
      'The initial reference measurement taken before making a change or running a test',
    example:
      'Record two weeks of baseline traffic before launching the new pricing page.',
    subtopic: 'metrics',
  },
  {
    front: 'Granularity (n.)',
    meaningTh: 'ระดับความละเอียดของข้อมูล เช่น ดูรวมรายเดือน เทียบกับเจาะรายวันหรือรายชั่วโมง',
    meaningEn:
      'The level of detail in a dataset, such as hourly records versus monthly totals',
    example:
      'Daily granularity hid the evening traffic spike, so we switched to hourly charts.',
    subtopic: 'metrics',
  },
  {
    front: 'Aggregation (n.)',
    meaningTh: 'การรวบสรุปข้อมูลหลายแถวเป็นค่าเดียว เช่น ผลรวม ค่าเฉลี่ย หรือจำนวนนับตามกลุ่ม',
    meaningEn:
      'Combining detailed rows into summary values like sums, averages, or counts',
    example:
      'Pre-computing daily aggregation tables made the executive dashboard load instantly.',
    subtopic: 'metrics',
  },
  {
    front: 'Time series (n.)',
    meaningTh: 'ชุดข้อมูลที่บันทึกเรียงตามลำดับเวลาอย่างต่อเนื่องเพื่อวิเคราะห์แนวโน้มและฤดูกาล',
    meaningEn:
      'A sequence of data points recorded at regular time intervals to track trends',
    example:
      'Plotting weekly signups as a time series revealed a predictable exam-season peak.',
    subtopic: 'metrics',
  },
  {
    front: 'Anomaly (n.)',
    meaningTh: 'ค่าผิดปกติที่กระโดดต่างจากแนวโน้มเดิมอย่างชัดเจน อาจเกิดจากบั๊กหรือเหตุการณ์พิเศษ',
    meaningEn:
      'An unexpected data point or spike that deviates sharply from normal patterns',
    example:
      'An automated alert flagged a sudden anomaly in checkout errors at midnight.',
    subtopic: 'metrics',
  },
  {
    front: 'Drill-down (n.)',
    meaningTh: 'การเจาะลึกจากภาพรวมลงไปดูข้อมูลย่อยทีละชั้นเพื่อหาสาเหตุของตัวเลขที่เปลี่ยนไป',
    meaningEn:
      'Moving from high-level summary metrics down into finer segments to diagnose changes',
    example:
      'A quick drill-down by browser showed the drop came only from older iOS versions.',
    subtopic: 'metrics',
  },
  {
    front: 'Dimension (n.)',
    meaningTh: 'มิติหรือคุณสมบัติเชิงกลุ่มที่ใช้แบ่งแยกข้อมูล เช่น ประเทศ อุปกรณ์ หรือช่องทางที่มา',
    meaningEn:
      'A categorical attribute used to slice and group metrics, such as country or device',
    example: 'Break down revenue by plan tier and region as our two main dimensions.',
    subtopic: 'metrics',
  },

  // experimentation (10)
  {
    front: 'A/B testing (n.)',
    meaningTh: 'การทดลองแบ่งผู้ใช้สุ่มเป็นสองกลุ่มเพื่อเทียบว่าเวอร์ชัน A หรือ B ทำผลลัพธ์ได้ดีกว่ากัน',
    meaningEn:
      'A controlled experiment comparing two versions randomly across users to see which performs better',
    example:
      'We ran A/B testing on the button copy before rolling the winner out to everyone.',
    subtopic: 'experimentation',
  },
  {
    front: 'Hypothesis (n.)',
    meaningTh: 'สมมติฐานที่ตั้งขึ้นอย่างชัดเจนและทดสอบได้ว่าการเปลี่ยนแปลงใดจะส่งผลต่อตัวชี้วัดใดอย่างไร',
    meaningEn:
      'A specific, testable prediction about how a change will affect a chosen metric',
    example:
      'Our hypothesis is that showing sample cards will raise starter deck installs by 15%.',
    subtopic: 'experimentation',
  },
  {
    front: 'Control group (n.)',
    meaningTh: 'กลุ่มควบคุมที่ได้รับประสบการณ์แบบเดิมเพื่อใช้เป็นตัวเปรียบเทียบในการทดลอง',
    meaningEn:
      'The baseline group in an experiment that sees the existing experience unchanged',
    example:
      'Fifty percent of visitors stayed in the control group during the homepage test.',
    subtopic: 'experimentation',
  },
  {
    front: 'Treatment group (n.)',
    meaningTh: 'กลุ่มทดลองที่ได้รับเวอร์ชันใหม่หรือฟีเจอร์ใหม่เพื่อวัดผลเทียบกับกลุ่มควบคุม',
    meaningEn:
      'The experimental group exposed to the new variant or feature being tested',
    example:
      'The treatment group completed onboarding 22% faster than the control group.',
    subtopic: 'experimentation',
  },
  {
    front: 'Sample size (n.)',
    meaningTh: 'ขนาดกลุ่มตัวอย่างที่มากพอเพื่อให้ผลทดลองเชื่อถือได้และไม่เกิดจากความบังเอิญ',
    meaningEn:
      'The number of observations needed in a test to detect a real difference reliably',
    example:
      'Calculate the required sample size before starting so you do not stop the test too early.',
    subtopic: 'experimentation',
  },
  {
    front: 'Statistical significance (n.)',
    meaningTh: 'นัยสำคัญทางสถิติ — ความมั่นใจว่าความแตกต่างที่เห็นน่าจะเกิดจากผลจริงไม่ใช่ความสุ่ม',
    meaningEn:
      'Evidence that an observed difference between groups is unlikely to be due to random chance',
    example:
      'Wait until the experiment reaches statistical significance before calling a winner.',
    subtopic: 'experimentation',
  },
  {
    front: 'P-value (n.)',
    meaningTh: 'ค่าความน่าจะเป็นที่จะได้ผลต่างขนาดนี้โดยบังเอิญหากจริง ๆ แล้วไม่มีผลต่าง (ยิ่งต่ำยิ่งมั่นใจ)',
    meaningEn:
      'The probability of observing a result at least this extreme if no real effect existed',
    example: 'A p-value below 0.05 met our pre-agreed threshold to ship the new layout.',
    subtopic: 'experimentation',
  },
  {
    front: 'Confidence interval (n.)',
    meaningTh: 'ช่วงความเชื่อมั่นที่ระบุขอบเขตความเป็นไปได้ของค่าจริง (เช่น ผลต่าง +2% ถึง +6%)',
    meaningEn:
      'A range of plausible values estimating where the true metric effect likely lies',
    example: 'The lift was +4.2% with a 95% confidence interval from +1.8% to +6.6%.',
    subtopic: 'experimentation',
  },
  {
    front: 'Confounding variable (n.)',
    meaningTh: 'ตัวแปรแทรกซ้อนภายนอกที่อาจทำให้ตีความสาเหตุและผลลัพธ์ของข้อมูลผิดพลาด',
    meaningEn:
      'An outside factor that influences both the input and outcome, distorting the true relationship',
    example:
      'A national holiday acted as a confounding variable during our pricing experiment.',
    subtopic: 'experimentation',
  },
  {
    front: 'Guardrail metric (n.)',
    meaningTh: 'ตัวชี้วัดกันพลาดที่เฝ้าระวังระหว่างทดลองเพื่อให้แน่ใจว่าการเพิ่มเป้าหลักไม่ไปทำลายด้านอื่น',
    meaningEn:
      'A safety metric monitored during an experiment to ensure gains do not cause hidden harm',
    example:
      'Page load speed and unsubscribe rate are our guardrail metrics for every growth test.',
    subtopic: 'experimentation',
  },

  // statistics (10)
  {
    front: 'Median (n.)',
    meaningTh: 'ค่ามัธยฐาน — ค่าที่อยู่ตรงกลางเมื่อเรียงข้อมูลจากน้อยไปมาก ทนทานต่อค่าสุดโต่งดีกว่าค่าเฉลี่ย',
    meaningEn:
      'The middle value in a sorted dataset, far less distorted by extreme outliers than the mean',
    example:
      'Use median session duration rather than the average because a few idle tabs skew the mean.',
    subtopic: 'statistics',
  },
  {
    front: 'Percentile (n.)',
    meaningTh:
      'เปอร์เซ็นไทล์ — ตำแหน่งที่บอกสัดส่วนข้อมูลที่ต่ำกว่าค่านั้น เช่น p95 ใช้ดูความช้าของกลุ่มช้าสุด 5%',
    meaningEn:
      'A value below which a given percentage of observations fall, such as p95 latency',
    example: 'Median latency looked fine, but the 99th percentile crossed three seconds.',
    subtopic: 'statistics',
  },
  {
    front: 'Standard deviation (n.)',
    meaningTh: 'ส่วนเบี่ยงเบนมาตรฐาน — ค่าวัดว่าข้อมูลกระจายห่างจากค่าเฉลี่ยมากน้อยแค่ไหน',
    meaningEn: 'A measure of how widely values spread out around the average',
    example:
      'A low standard deviation means delivery times are consistent across orders.',
    subtopic: 'statistics',
  },
  {
    front: 'Outlier (n.)',
    meaningTh: 'ค่าผิดปกติที่สูงหรือต่ำกว่ากลุ่มข้อมูลส่วนใหญ่มากจนอาจดึงค่าเฉลี่ยเพี้ยน',
    meaningEn:
      'An extreme observation lying far outside the typical range of the dataset',
    example:
      'One wholesale test account was an outlier that inflated our average order value.',
    subtopic: 'statistics',
  },
  {
    front: 'Correlation (n.)',
    meaningTh: 'ความสัมพันธ์เชิงสถิติที่ตัวแปรสองตัวเคลื่อนไหวไปในทิศทางเดียวกันหรือตรงข้ามกัน',
    meaningEn: 'A statistical relationship showing two variables tend to move together',
    example: 'There is a strong correlation between daily streaks and 90-day retention.',
    subtopic: 'statistics',
  },
  {
    front: 'Causation (n.)',
    meaningTh: 'ความเป็นเหตุเป็นผล — การที่ตัวแปรหนึ่งเป็นต้นเหตุทำให้ตัวแปรอีกตัวเปลี่ยนแปลงจริง',
    meaningEn:
      'A direct cause-and-effect relationship where changing one factor produces the other',
    example:
      'Remember that correlation does not prove causation without a controlled test.',
    subtopic: 'statistics',
  },
  {
    front: 'Variance (n.)',
    meaningTh: 'ความแปรปรวน — ตัววัดระดับความกระจัดกระจายของข้อมูลรอบค่าเฉลี่ย',
    meaningEn:
      'The average squared distance of data points from the mean, quantifying spread',
    example: 'High variance in daily revenue means we need a longer experiment window.',
    subtopic: 'statistics',
  },
  {
    front: 'Distribution (n.)',
    meaningTh: 'การกระจายตัวของข้อมูลที่แสดงให้เห็นว่าค่าต่าง ๆ เกิดขึ้นบ่อยมากน้อยเพียงใด',
    meaningEn:
      'The overall shape showing how frequently different values occur in a dataset',
    example: 'Always plot the full distribution before choosing summary statistics.',
    subtopic: 'statistics',
  },
  {
    front: 'Sampling bias (n.)',
    meaningTh: 'ความลำเอียงของกลุ่มตัวอย่างเมื่อวิธีคัดเลือกทำให้ไม่สะท้อนประชากรจริงทั้งหมด',
    meaningEn:
      'Systematic error introduced when a sample does not fairly represent the whole population',
    example:
      'Surveying only power users created sampling bias in our feature priorities.',
    subtopic: 'statistics',
  },
  {
    front: 'Skewness (n.)',
    meaningTh: 'ความเบ้ของการกระจายข้อมูลเมื่อหางด้านหนึ่งยาวกว่าอีกด้านอย่างชัดเจน',
    meaningEn:
      'Asymmetry in a data distribution where one tail stretches much further than the other',
    example:
      'Customer spending shows heavy right skewness driven by a few enterprise clients.',
    subtopic: 'statistics',
  },

  // pipeline (10)
  {
    front: 'ETL (abbr.)',
    meaningTh: 'Extract, Transform, Load — กระบวนการดึงข้อมูลดิบ แปลงรูปแบบ และโหลดเข้าคลังข้อมูล',
    meaningEn:
      'Extract, Transform, Load — a pipeline that pulls raw data, cleans it, and loads it for analysis',
    example: 'Our nightly ETL job merges billing records with product usage events.',
    subtopic: 'pipeline',
  },
  {
    front: 'Data warehouse (n.)',
    meaningTh: 'คลังข้อมูลกลางที่จัดโครงสร้างพร้อมใช้สำหรับการวิเคราะห์และทำรายงานธุรกิจความเร็วสูง',
    meaningEn:
      'A centralized, structured database optimized for analytical queries and reporting',
    example:
      'Analysts query the data warehouse instead of hitting the live production database.',
    subtopic: 'pipeline',
  },
  {
    front: 'Data lake (n.)',
    meaningTh: 'แหล่งเก็บข้อมูลดิบขนาดใหญ่หลากหลายรูปแบบ (ทั้งมีโครงสร้างและไม่มีโครงสร้าง) ไว้ใช้ภายหลัง',
    meaningEn:
      'A large repository storing raw data in its native format before processing',
    example:
      'All raw clickstream logs land in our cloud data lake for long-term storage.',
    subtopic: 'pipeline',
  },
  {
    front: 'Schema (n.)',
    meaningTh: 'โครงสร้างพิมพ์เขียวของตารางข้อมูลที่กำหนดชื่อคอลัมน์ ชนิดข้อมูล และความสัมพันธ์',
    meaningEn:
      'The formal blueprint defining a dataset’s tables, columns, and data types',
    example:
      'Changing the event schema without versioning broke two downstream dashboards.',
    subtopic: 'pipeline',
  },
  {
    front: 'Ingestion (n.)',
    meaningTh: 'ขั้นตอนการนำเข้าข้อมูลจากแหล่งต่าง ๆ เข้าสู่ระบบหรือไปป์ไลน์ข้อมูล',
    meaningEn:
      'The process of collecting and importing data from source systems into a pipeline',
    example: 'Real-time ingestion lets operations spot payment failures within seconds.',
    subtopic: 'pipeline',
  },
  {
    front: 'Deduplication (n.)',
    meaningTh: 'การคัดกรองและลบรายการข้อมูลที่ซ้ำซ้อนออกเพื่อไม่ให้นับตัวเลขเบิ้ล',
    meaningEn:
      'Identifying and removing duplicate records so counts and totals stay accurate',
    example:
      'Adding deduplication fixed inflated signup numbers caused by retried webhooks.',
    subtopic: 'pipeline',
  },
  {
    front: 'Data lineage (n.)',
    meaningTh: 'เส้นทางที่มาของข้อมูลตั้งแต่ต้นทาง ผ่านการแปลงขั้นตอนใด จนถึงรายงานปลายทาง',
    meaningEn:
      'A traceable map of where data originated and every transformation it went through',
    example:
      'Data lineage helped us find which upstream table dropped yesterday’s refunds.',
    subtopic: 'pipeline',
  },
  {
    front: 'Backfill (v.)',
    meaningTh: 'รันคำนวณหรือเติมข้อมูลย้อนหลังสำหรับช่วงเวลาเก่าหลังจากแก้สูตรหรือเพิ่มคอลัมน์ใหม่',
    meaningEn:
      'To populate historical missing or updated data across past dates in a table',
    example:
      'After fixing the timezone bug, we had to backfill the last ninety days of metrics.',
    subtopic: 'pipeline',
  },
  {
    front: 'Data governance (n.)',
    meaningTh: 'นโยบายและมาตรฐานควบคุมคุณภาพ ความปลอดภัย สิทธิ์เข้าถึง และความเป็นส่วนตัวของข้อมูล',
    meaningEn:
      'Policies and standards ensuring data quality, security, privacy, and clear ownership',
    example:
      'Strong data governance ensures personal user fields are masked in analytics tables.',
    subtopic: 'pipeline',
  },
  {
    front: 'Batch processing (n.)',
    meaningTh: 'การประมวลผลข้อมูลรวมกันเป็นรอบตามเวลาที่กำหนด (เช่น ทุกชั่วโมงหรือทุกเที่ยงคืน)',
    meaningEn:
      'Processing large volumes of collected data together on a scheduled interval',
    example: 'Monthly invoices are generated through overnight batch processing.',
    subtopic: 'pipeline',
  },

  // modeling (10)
  {
    front: 'Feature engineering (n.)',
    meaningTh: 'การคัดเลือกและสร้างตัวแปรต้นที่มีความหมายจากข้อมูลดิบเพื่อให้โมเดลเรียนรู้ได้แม่นขึ้น',
    meaningEn:
      'Crafting informative input variables from raw data to improve model accuracy',
    example:
      'Thoughtful feature engineering improved churn prediction more than swapping algorithms.',
    subtopic: 'modeling',
  },
  {
    front: 'Overfitting (n.)',
    meaningTh: 'ภาวะที่โมเดลท่องจำข้อมูลฝึกมากเกินไปจนทำคะแนนดีตอนฝึกแต่ทายข้อมูลจริงได้แย่',
    meaningEn:
      'When a model memorizes training noise and fails to generalize to new data',
    example: 'Validation accuracy dropped sharply, a clear warning sign of overfitting.',
    subtopic: 'modeling',
  },
  {
    front: 'Underfitting (n.)',
    meaningTh: 'ภาวะที่โมเดลเรียบง่ายเกินไปจนจับรูปแบบสำคัญของข้อมูลไม่ได้ทั้งตอนฝึกและตอนใช้งานจริง',
    meaningEn:
      'When a model is too simple to capture underlying patterns even in training data',
    example: 'A plain linear model showed underfitting on seasonal demand curves.',
    subtopic: 'modeling',
  },
  {
    front: 'Precision (n.)',
    meaningTh: 'ความแม่นยำในกลุ่มที่โมเดลทายว่าใช่ — ในบรรดาที่ทายว่าเป็นบวก มีกี่เปอร์เซ็นต์ที่ถูกจริง',
    meaningEn:
      'The proportion of positive predictions made by a model that are actually correct',
    example: 'Spam filters require high precision so important emails are never hidden.',
    subtopic: 'modeling',
  },
  {
    front: 'Recall (n.)',
    meaningTh: 'ความครอบคลุม — ในบรรดากรณีที่เป็นบวกจริงทั้งหมด โมเดลจับเจอได้กี่เปอร์เซ็นต์',
    meaningEn:
      'The proportion of actual positive cases that a model successfully detects',
    example:
      'Fraud screening prioritizes high recall so risky transactions rarely slip through.',
    subtopic: 'modeling',
  },
  {
    front: 'Inference (n.)',
    meaningTh: 'ขั้นตอนการนำโมเดลที่ฝึกเสร็จแล้วไปทำนายผลลัพธ์บนข้อมูลใหม่จริง',
    meaningEn: 'Running a trained model on new real-world inputs to generate predictions',
    example:
      'Optimizing model inference kept recommendation latency under 50 milliseconds.',
    subtopic: 'modeling',
  },
  {
    front: 'Ground truth (n.)',
    meaningTh: 'คำตอบจริงที่ตรวจสอบแล้วว่าถูกต้อง ใช้เป็นเฉลยสำหรับฝึกและวัดผลโมเดล',
    meaningEn:
      'Verified real-world labels used as the authoritative benchmark for training and evaluation',
    example:
      'Domain experts labeled 2,000 support tickets to create reliable ground truth.',
    subtopic: 'modeling',
  },
  {
    front: 'Data drift (n.)',
    meaningTh: 'การเปลี่ยนแปลงลักษณะของข้อมูลจริงเมื่อเวลาผ่านไปจนไม่เหมือนข้อมูลที่เคยใช้ฝึกโมเดล',
    meaningEn:
      'Gradual shifts in live input data distributions that degrade model accuracy over time',
    example:
      'Monitoring for data drift alerted us when shopping habits shifted after the campaign.',
    subtopic: 'modeling',
  },
  {
    front: 'Supervised learning (n.)',
    meaningTh: 'การเรียนรู้ของเครื่องแบบมีเฉลย โดยฝึกโมเดลจากข้อมูลที่ติดป้ายคำตอบไว้แล้ว',
    meaningEn:
      'Machine learning trained on labeled examples pairing inputs with known correct outputs',
    example:
      'Predicting whether a loan will default is a classic supervised learning task.',
    subtopic: 'modeling',
  },
  {
    front: 'Clustering (n.)',
    meaningTh: 'การจัดกลุ่มข้อมูลที่คล้ายกันเข้าด้วยกันอัตโนมัติโดยไม่ต้องกำหนดป้ายคำตอบล่วงหน้า',
    meaningEn:
      'An unsupervised method that groups similar data points together without predefined labels',
    example: 'Clustering revealed three distinct learner habits across our study logs.',
    subtopic: 'modeling',
  },
]

export function getDataAnalyticsVocabNotes(
  locale: Locale,
): readonly CreateDeckNoteInput[] {
  return buildDomainVocabNotes('data', ENTRIES, locale)
}
