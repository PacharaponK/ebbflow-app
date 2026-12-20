import type { CreateDeckNoteInput } from '@/db/repositories'
import type { Locale } from '@/lib/i18n'
import { type BilingualVocabEntry, buildDomainVocabNotes } from './types'

const ENTRIES: readonly BilingualVocabEntry[] = [
  // funnel (10)
  {
    front: 'Lead (n.)',
    meaningTh: 'ผู้ที่แสดงความสนใจและให้ข้อมูลติดต่อไว้ มีโอกาสพัฒนาเป็นลูกค้า',
    meaningEn: 'A person or company that has shown interest and shared contact details',
    example: 'The free webinar generated over 400 qualified leads for the sales team.',
    subtopic: 'funnel',
  },
  {
    front: 'Prospect (n.)',
    meaningTh: 'ผู้มุ่งหวังที่ผ่านการคัดกรองแล้วว่าตรงกลุ่มเป้าหมายและมีแนวโน้มซื้อจริง',
    meaningEn: 'A vetted potential customer who fits the buyer profile and may purchase',
    example: 'Our reps prioritize prospects who downloaded the enterprise pricing guide.',
    subtopic: 'funnel',
  },
  {
    front: 'Conversion (n.)',
    meaningTh: 'การที่ผู้ใช้ทำตามเป้าหมายที่วางไว้สำเร็จ เช่น สมัครสมาชิก กรอกฟอร์ม หรือซื้อสินค้า',
    meaningEn: 'When a visitor completes a desired goal such as signing up or purchasing',
    example: 'Simplifying the checkout form lifted conversion by 14% last month.',
    subtopic: 'funnel',
  },
  {
    front: 'CTA (abbr.)',
    meaningTh: 'Call to Action — ข้อความหรือปุ่มกระตุ้นให้ผู้ใช้ลงมือทำทันที เช่น "ทดลองใช้ฟรี"',
    meaningEn:
      'Call to Action — a prompt or button encouraging users to take a specific next step',
    example: 'Put a clear primary CTA above the fold so visitors know where to click.',
    subtopic: 'funnel',
  },
  {
    front: 'Landing page (n.)',
    meaningTh: 'หน้าเว็บเฉพาะกิจที่ออกแบบมารับคนจากแคมเปญและชวนให้ทำเป้าหมายเดียวชัดเจน',
    meaningEn:
      'A standalone web page designed to capture traffic from a campaign and drive one action',
    example: 'We built a dedicated landing page for the holiday promotion.',
    subtopic: 'funnel',
  },
  {
    front: 'Bounce rate (n.)',
    meaningTh: 'อัตราการตีกลับ — สัดส่วนผู้เข้าชมที่เปิดหน้าเดียวแล้วปิดออกโดยไม่โต้ตอบต่อ',
    meaningEn: 'The percentage of visitors who leave a site after viewing only one page',
    example: 'Slow mobile load times caused a high bounce rate on our ad traffic.',
    subtopic: 'funnel',
  },
  {
    front: 'Drop-off (n.)',
    meaningTh: 'จุดที่ผู้ใช้หลุดออกจากขั้นตอนก่อนทำสำเร็จ เช่น ออกจากหน้าชำระเงินกลางคัน',
    meaningEn: 'The point in a funnel where users abandon the flow before completing it',
    example: 'Most drop-off happens on the step asking for a credit card upfront.',
    subtopic: 'funnel',
  },
  {
    front: 'Nurturing (n.)',
    meaningTh: 'การดูแลและส่งเนื้อหาให้ความรู้กลุ่มผู้สนใจอย่างต่อเนื่องจนพร้อมตัดสินใจซื้อ',
    meaningEn:
      'Building relationships with leads over time through helpful content until they are ready to buy',
    example: 'A five-part email nurturing sequence doubled our trial-to-paid rate.',
    subtopic: 'funnel',
  },
  {
    front: 'MQL (abbr.)',
    meaningTh:
      'Marketing Qualified Lead — ผู้สนใจที่ผ่านเกณฑ์ความพร้อมทางการตลาดและควรส่งต่อให้ฝ่ายขาย',
    meaningEn:
      'Marketing Qualified Lead — a lead whose engagement signals strong readiness for sales outreach',
    example: 'Visitors who request a live demo are automatically scored as MQLs.',
    subtopic: 'funnel',
  },
  {
    front: 'Lead magnet (n.)',
    meaningTh: 'ของแจกฟรีมีคุณค่า (เช่น คู่มือ เทมเพลต เครื่องคิดเลข) เพื่อแลกกับอีเมลผู้สนใจ',
    meaningEn:
      'A valuable free resource offered in exchange for a visitor’s contact information',
    example: 'Our interactive ROI calculator became our highest-converting lead magnet.',
    subtopic: 'funnel',
  },

  // metrics (10)
  {
    front: 'CTR (abbr.)',
    meaningTh: 'Click-Through Rate — อัตราการคลิกเทียบกับจำนวนครั้งที่โฆษณาหรือลิงก์ถูกมองเห็น',
    meaningEn:
      'Click-Through Rate — the percentage of viewers who click a link or ad after seeing it',
    example: 'Rewriting the headline raised our search ad CTR from 2.1% to 3.8%.',
    subtopic: 'metrics',
  },
  {
    front: 'CPC (abbr.)',
    meaningTh: 'Cost Per Click — ค่าใช้จ่ายโฆษณาเฉลี่ยต่อการคลิก 1 ครั้ง',
    meaningEn: 'Cost Per Click — the average amount paid each time someone clicks an ad',
    example: 'Long-tail keywords gave us a much lower CPC than generic terms.',
    subtopic: 'metrics',
  },
  {
    front: 'CPM (abbr.)',
    meaningTh: 'Cost Per Mille — ค่าใช้จ่ายโฆษณาต่อการแสดงผลครบ 1,000 ครั้ง',
    meaningEn: 'Cost Per Mille — the cost to serve 1,000 ad impressions',
    example: 'CPM usually climbs in December as more brands compete for ad space.',
    subtopic: 'metrics',
  },
  {
    front: 'ROAS (abbr.)',
    meaningTh: 'Return on Ad Spend — รายได้ที่ทำได้กลับมาเทียบกับงบยิงโฆษณาที่จ่ายไป',
    meaningEn:
      'Return on Ad Spend — revenue generated for every unit of currency spent on ads',
    example: 'We paused the campaign once its ROAS dropped below 2.5x.',
    subtopic: 'metrics',
  },
  {
    front: 'Impression (n.)',
    meaningTh: 'จำนวนครั้งที่โฆษณาหรือโพสต์ถูกแสดงบนหน้าจอ (นับซ้ำได้หากคนเดิมเห็นหลายครั้ง)',
    meaningEn: 'A single instance of an ad or post being displayed on a user’s screen',
    example: 'The launch video earned 250,000 impressions in its first 48 hours.',
    subtopic: 'metrics',
  },
  {
    front: 'Reach (n.)',
    meaningTh: 'จำนวนคนที่ไม่ซ้ำกันซึ่งมองเห็นโฆษณาหรือคอนเทนต์นั้น',
    meaningEn: 'The total number of unique people who see a piece of content or an ad',
    example:
      'High impressions with flat reach means the same people are seeing our ad repeatedly.',
    subtopic: 'metrics',
  },
  {
    front: 'Engagement rate (n.)',
    meaningTh: 'อัตราการมีส่วนร่วม เช่น กดถูกใจ คอมเมนต์ แชร์ หรือบันทึก เทียบกับผู้เห็นโพสต์',
    meaningEn:
      'The proportion of viewers who interact with content via likes, comments, or shares',
    example: 'Behind-the-scenes posts consistently earn our highest engagement rate.',
    subtopic: 'metrics',
  },
  {
    front: 'Organic traffic (n.)',
    meaningTh: 'ผู้เข้าชมเว็บที่เข้ามาเองจากการค้นหาหรือช่องทางธรรมชาติโดยไม่ได้ซื้อโฆษณา',
    meaningEn: 'Visitors who arrive at a site naturally through unpaid search or content',
    example:
      'Publishing weekly how-to guides steadily grew our organic traffic all year.',
    subtopic: 'metrics',
  },
  {
    front: 'Attribution (n.)',
    meaningTh: 'การวัดและให้เครดิตว่าช่องทางหรือโฆษณาใดมีส่วนทำให้เกิดยอดขายจริง',
    meaningEn:
      'The process of crediting marketing touchpoints for driving a conversion or sale',
    example:
      'Adding a "How did you hear about us?" field improved our podcast attribution.',
    subtopic: 'metrics',
  },
  {
    front: 'Share of voice (n.)',
    meaningTh: 'สัดส่วนการถูกพูดถึงหรือพื้นที่การมองเห็นของแบรนด์เทียบกับคู่แข่งในตลาด',
    meaningEn: 'A brand’s share of visibility or conversation compared with competitors',
    example: 'Our PR push increased our share of voice across Thai tech media.',
    subtopic: 'metrics',
  },

  // content (10)
  {
    front: 'Copywriting (n.)',
    meaningTh: 'การเขียนข้อความสื่อสารเพื่อโน้มน้าวให้ผู้อ่านเข้าใจคุณค่าและตัดสินใจลงมือทำ',
    meaningEn:
      'Writing persuasive text for ads, landing pages, and emails to drive action',
    example:
      'Sharp copywriting speaks in the customer’s exact words rather than buzzwords.',
    subtopic: 'content',
  },
  {
    front: 'SEO (abbr.)',
    meaningTh:
      'Search Engine Optimization — การปรับแต่งเว็บไซต์และเนื้อหาให้ติดอันดับต้น ๆ บนเครื่องมือค้นหา',
    meaningEn:
      'Search Engine Optimization — improving pages and content to rank higher in search results',
    example: 'Good technical SEO ensures search engines can crawl and index every guide.',
    subtopic: 'content',
  },
  {
    front: 'Backlink (n.)',
    meaningTh: 'ลิงก์จากเว็บไซต์อื่นที่ชี้กลับมาหาเว็บของเรา ช่วยเพิ่มความน่าเชื่อถือด้าน SEO',
    meaningEn: 'An incoming link from another website pointing to one of your pages',
    example: 'Original industry surveys naturally attract high-authority backlinks.',
    subtopic: 'content',
  },
  {
    front: 'Evergreen content (n.)',
    meaningTh: 'คอนเทนต์ที่ไม่ตกยุค อ่านได้นานและดึงทราฟฟิกได้ต่อเนื่องตลอดทั้งปี',
    meaningEn:
      'Timeless content that stays relevant and drives steady traffic long after publication',
    example: 'Our beginner’s guide to spaced repetition is strong evergreen content.',
    subtopic: 'content',
  },
  {
    front: 'Editorial calendar (n.)',
    meaningTh: 'ตารางแผนผลิตและเผยแพร่คอนเทนต์ล่วงหน้าในแต่ละช่องทาง',
    meaningEn: 'A schedule organizing upcoming content topics, owners, and publish dates',
    example: 'Check the editorial calendar to see which blog posts go live next week.',
    subtopic: 'content',
  },
  {
    front: 'Keyword intent (n.)',
    meaningTh: 'เจตนาที่แท้จริงของผู้ค้นหาเบื้องหลังคำค้น เช่น หาความรู้ เปรียบเทียบ หรือพร้อมซื้อ',
    meaningEn:
      'The underlying goal behind a user’s search query, such as learning or buying',
    example: 'Match each landing page to the exact keyword intent before writing copy.',
    subtopic: 'content',
  },
  {
    front: 'UGC (abbr.)',
    meaningTh: 'User-Generated Content — คอนเทนต์ รีวิว หรือคลิปที่ลูกค้าตัวจริงสร้างขึ้นเอง',
    meaningEn:
      'User-Generated Content — reviews, photos, or videos created by real customers',
    example: 'Authentic UGC videos outperformed our studio commercials on TikTok.',
    subtopic: 'content',
  },
  {
    front: 'Case study (n.)',
    meaningTh: 'กรณีศึกษาลูกค้าจริงที่เล่าปัญหา วิธีแก้ และผลลัพธ์เชิงตัวเลขที่เกิดขึ้น',
    meaningEn:
      'A detailed story showing how a real customer solved a problem with your product',
    example: 'Enterprise buyers often ask for a case study from their own industry.',
    subtopic: 'content',
  },
  {
    front: 'Thought leadership (n.)',
    meaningTh: 'การสร้างความน่าเชื่อถือผ่านมุมมองเชิงลึกและบทวิเคราะห์ที่เชี่ยวชาญในวงการ',
    meaningEn:
      'Establishing authority by sharing original expertise and informed industry insights',
    example: 'Our founder’s monthly essays built strong thought leadership in fintech.',
    subtopic: 'content',
  },
  {
    front: 'Tone of voice (n.)',
    meaningTh: 'น้ำเสียงและบุคลิกภาษาที่แบรนด์ใช้สื่อสารให้เป็นเอกลักษณ์เดียวกันทุกช่องทาง',
    meaningEn:
      'The consistent personality and style a brand uses across all written communication',
    example: 'Our tone of voice should feel warm and direct, never stiff or corporate.',
    subtopic: 'content',
  },

  // campaigns (10)
  {
    front: 'Retargeting (n.)',
    meaningTh: 'การยิงโฆษณาติดตามคนที่เคยเข้าเว็บหรือดูสินค้าแล้วแต่ยังไม่ซื้อ',
    meaningEn:
      'Serving ads to people who previously visited your site or interacted with your brand',
    example: 'Retargeting cart abandoners with a reminder recovered 12% of lost orders.',
    subtopic: 'campaigns',
  },
  {
    front: 'Lookalike audience (n.)',
    meaningTh: 'กลุ่มเป้าหมายใหม่ที่แพลตฟอร์มคัดเลือกให้มีพฤติกรรมคล้ายคลึงกับลูกค้าเดิมที่ดีที่สุด',
    meaningEn:
      'A target audience built from users who share traits with your best existing customers',
    example: 'We built a 1% lookalike audience based on our highest-value subscribers.',
    subtopic: 'campaigns',
  },
  {
    front: 'Segmentation (n.)',
    meaningTh: 'การแบ่งกลุ่มลูกค้าตามลักษณะหรือพฤติกรรมเพื่อสื่อสารให้ตรงใจแต่ละกลุ่ม',
    meaningEn: 'Dividing an audience into distinct groups to tailor messaging and offers',
    example: 'Email segmentation by industry lifted our open and reply rates.',
    subtopic: 'campaigns',
  },
  {
    front: 'Omnichannel (adj.)',
    meaningTh: 'การเชื่อมประสบการณ์ลูกค้าข้ามทุกช่องทาง (เว็บ แอป หน้าร้าน แชต) ให้ต่อเนื่องเป็นหนึ่งเดียว',
    meaningEn:
      'Providing a unified, seamless customer experience across online and offline channels',
    example:
      'An omnichannel loyalty program lets members earn points in-store and online.',
    subtopic: 'campaigns',
  },
  {
    front: 'Go-to-market (n.)',
    meaningTh: 'แผนการนำสินค้าออกสู่ตลาด ครอบคลุมกลุ่มเป้าหมาย ช่องทาง ราคา และการสื่อสารเปิดตัว',
    meaningEn:
      'A strategic plan outlining how a company launches and delivers a product to buyers',
    example: 'Product and sales finalized the go-to-market plan six weeks before launch.',
    subtopic: 'campaigns',
  },
  {
    front: 'Affiliate marketing (n.)',
    meaningTh: 'การตลาดแบบแบ่งค่าคอมมิชชันให้พาร์ตเนอร์หรือครีเอเตอร์เมื่อช่วยแนะนำจนเกิดยอดขาย',
    meaningEn:
      'A partnership model paying commissions to creators or sites that drive sales',
    example: 'Affiliate marketing now contributes 18% of our monthly new subscriptions.',
    subtopic: 'campaigns',
  },
  {
    front: 'Referral program (n.)',
    meaningTh: 'โปรแกรมชวนเพื่อน — มอบสิทธิพิเศษให้ลูกค้าเดิมที่แนะนำเพื่อนมาสมัครหรือซื้อ',
    meaningEn:
      'A system rewarding existing customers for bringing new buyers to a product',
    example:
      'Our "give one month, get one month" referral program lowered acquisition costs.',
    subtopic: 'campaigns',
  },
  {
    front: 'Viral loop (n.)',
    meaningTh: 'กลไกที่การใช้งานของลูกค้า 1 คนดึงดูดให้คนรอบตัวเข้ามาลองใช้ต่อเป็นวงจรอัตโนมัติ',
    meaningEn:
      'A self-reinforcing cycle where each user’s activity naturally attracts new users',
    example:
      'Shareable study decks create a natural viral loop among university classmates.',
    subtopic: 'campaigns',
  },
  {
    front: 'Teaser (n.)',
    meaningTh: 'คอนเทนต์เรียกน้ำย่อยที่ปล่อยก่อนเปิดตัวจริงเพื่อสร้างความตื่นเต้นและอยากติดตาม',
    meaningEn:
      'A short preview campaign released early to build curiosity before a launch',
    example: 'We posted a 15-second teaser clip three days before revealing the new app.',
    subtopic: 'campaigns',
  },
  {
    front: 'Ad fatigue (n.)',
    meaningTh: 'ภาวะกลุ่มเป้าหมายเบื่อโฆษณาชิ้นเดิมเพราะเห็นซ้ำบ่อยจนคลิกลดลงและต้นทุนพุ่งขึ้น',
    meaningEn:
      'Declining ad performance when an audience sees the same creative too many times',
    example: 'We refresh ad creatives every two weeks to prevent ad fatigue.',
    subtopic: 'campaigns',
  },

  // branding (10)
  {
    front: 'Brand awareness (n.)',
    meaningTh: 'การรับรู้แบรนด์ — ระดับที่กลุ่มเป้าหมายรู้จักและจดจำชื่อหรือภาพลักษณ์แบรนด์ได้',
    meaningEn:
      'How familiar a target audience is with a brand’s name, look, and offering',
    example:
      'Sponsoring local meetups steadily boosted brand awareness among developers.',
    subtopic: 'branding',
  },
  {
    front: 'Brand equity (n.)',
    meaningTh: 'คุณค่าแบรนด์ — มูลค่าเพิ่มจากความเชื่อถือและภาพจำที่ดีจนลูกค้ายอมจ่ายแพงกว่าหรือเลือกซ้ำ',
    meaningEn:
      'The commercial value a brand gains from customer trust, recognition, and goodwill',
    example:
      'Years of reliable quality built strong brand equity that protects our margins.',
    subtopic: 'branding',
  },
  {
    front: 'Positioning (n.)',
    meaningTh: 'การวางตำแหน่งแบรนด์ในใจลูกค้าว่าเราแตกต่างและเหมาะกับใครเมื่อเทียบกับตัวเลือกอื่น',
    meaningEn:
      'How a brand defines its distinct place and value in the minds of target customers',
    example: 'Clear positioning helped us stand out from bloated all-in-one suites.',
    subtopic: 'branding',
  },
  {
    front: 'Target audience (n.)',
    meaningTh: 'กลุ่มเป้าหมายหลักที่แคมเปญหรือสินค้าออกแบบมาเพื่อสื่อสารด้วยโดยตรง',
    meaningEn: 'The specific group of people a product or campaign is meant to reach',
    example:
      'Tailor the visuals and language to match our young professional target audience.',
    subtopic: 'branding',
  },
  {
    front: 'ICP (abbr.)',
    meaningTh: 'Ideal Customer Profile — ภาพจำลองลูกค้าในอุดมคติที่เหมาะกับสินค้าและสร้างคุณค่าสูงสุด',
    meaningEn:
      'Ideal Customer Profile — a description of the customer type that gets the most value from your product',
    example: 'Focusing ads strictly on our ICP cut wasted spend by 35%.',
    subtopic: 'branding',
  },
  {
    front: 'USP (abbr.)',
    meaningTh: 'Unique Selling Proposition — จุดขายเฉพาะตัวที่คู่แข่งเลียนแบบได้ยาก',
    meaningEn:
      'Unique Selling Proposition — the standout benefit that makes an offer uniquely compelling',
    example: 'Offline-first speed with zero subscription lock-in is our clearest USP.',
    subtopic: 'branding',
  },
  {
    front: 'Tagline (n.)',
    meaningTh: 'สโลแกนหรือวลีสั้นติดหูที่สื่อสารแก่นของแบรนด์ได้ทันที',
    meaningEn: 'A short, memorable phrase summarizing a brand’s core promise',
    example: 'Test three tagline candidates with real users before printing the banners.',
    subtopic: 'branding',
  },
  {
    front: 'Brand loyalty (n.)',
    meaningTh: 'ความภักดีต่อแบรนด์ — การที่ลูกค้าเลือกซื้อซ้ำและไม่เปลี่ยนใจไปหาคู่แข่งง่าย ๆ',
    meaningEn:
      'Customers’ consistent preference to keep buying from the same brand over time',
    example: 'Fast, empathetic support does more for brand loyalty than flash discounts.',
    subtopic: 'branding',
  },
  {
    front: 'Word of mouth (n.)',
    meaningTh: 'การบอกต่อแบบปากต่อปากจากผู้ใช้จริงที่ประทับใจสินค้า',
    meaningEn:
      'Organic recommendations passed from satisfied customers to friends or colleagues',
    example: 'Word of mouth remains our strongest growth channel among medical students.',
    subtopic: 'branding',
  },
  {
    front: 'Social proof (n.)',
    meaningTh: 'หลักฐานทางสังคม เช่น รีวิว เรตติ้ง ยอดผู้ใช้ หรือโลโก้ลูกค้า ที่ช่วยสร้างความมั่นใจ',
    meaningEn:
      'Evidence such as reviews, testimonials, or user counts that builds buyer trust',
    example:
      'Adding verified customer quotes near the signup form provided strong social proof.',
    subtopic: 'branding',
  },
]

export function getMarketingVocabNotes(locale: Locale): readonly CreateDeckNoteInput[] {
  return buildDomainVocabNotes('marketing', ENTRIES, locale)
}
