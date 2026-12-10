# รายงานสรุปงาน: Ebbflow (Phase 0 → GitHub)

อัปเดตล่าสุด: 7 ธันวาคม 2026

เอกสารนี้สรุปสิ่งที่ Claude ทำในโปรเจกต์ Ebbflow ตั้งแต่เริ่ม Phase 0 จนถึงการ push ขึ้น GitHub

---

## 1. ภาพรวม

| หัวข้อ                                              | สถานะ                                          |
| ------------------------------------------------- | ---------------------------------------------- |
| วางโครงโปรเจกต์ (scaffold) และติดตั้งไลบรารี           | ✅ เสร็จ                                        |
| ระบบ SEO (prerender หน้าสาธารณะ พร้อม metadata ครบ) | ✅ เสร็จ                                        |
| เปลี่ยนไปใช้ Node 24                                 | ✅ เสร็จ (ต้องตั้งค่า PowerShell profile เอง ดูข้อ 7) |
| ตั้ง Git และ push ขึ้น GitHub                         | ✅ เสร็จ                                        |
| CI บน GitHub Actions                              | ✅ ผ่าน                                         |
| Deploy ขึ้น Vercel                                  | ⏳ รอผู้ใช้ทำ (ดูข้อ 7)                             |

Repo: <https://github.com/PacharaponK/ebbflow-app>

---

## 2. Phase 0: โครงโปรเจกต์และเครื่องมือ

**Stack หลัก**

- **ภาษาและ build:** TypeScript 7 (tsgo), Vite 8, React 19
- **Routing:** React Router 8 แบบ framework mode
- **UI:** Tailwind CSS 4, shadcn/ui
- **ข้อมูลและการจัดตาราง:** Dexie 4 (IndexedDB), ts-fsrs 6 (อัลกอริทึม FSRS), Zustand

**เครื่องมือ**

- **Lint/format:** oxlint และ Prettier
  - ใช้ oxlint แทน ESLint เพราะ ESLint ยังไม่รองรับ TypeScript 7
- **Test:** Vitest (unit test) และ Playwright (end-to-end test)
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) มี 2 job
  1. ตรวจ format, lint, typecheck, unit test แล้ว build
  2. รัน end-to-end test ด้วย Playwright

---

## 3. ระบบ SEO

React แบบ SPA ปกติจะส่ง HTML ว่าง ๆ ให้ search engine จึงย้ายไปใช้ React Router 8 framework mode เพื่อ **prerender** หน้าสาธารณะเป็น HTML สำเร็จรูปตอน build

**สิ่งที่ได้**

- หน้า `/` และ `/how-fsrs-works` มี HTML ครบตั้งแต่ตอนโหลด ได้แก่
  - title, description, canonical
  - Open Graph และ Twitter card
  - JSON-LD (structured data)
- หน้า `/app` เป็น SPA และตั้ง `noindex` ไว้ เพราะเป็นข้อมูลส่วนตัวของผู้ใช้
- สร้าง `sitemap.xml`, `robots.txt` และหน้า `404.html` (ส่ง status 404 จริง) อัตโนมัติตอน build
- รูปพรีวิวสำหรับโซเชียล (OG image) และไอคอนแอป สร้างด้วยสคริปต์ `npm run images`
- คะแนน Lighthouse 100/100/100/100 ทั้งสองหน้า

**ไฟล์สำคัญ**

| ไฟล์                          | หน้าที่                                         |
| ---------------------------- | -------------------------------------------- |
| `site.config.ts`             | รายชื่อหน้าสาธารณะ (หน้าใหม่ต้องเพิ่มที่นี่)             |
| `react-router.config.ts`     | ตั้งค่า prerender และขั้นตอนหลัง build             |
| `src/components/Seo.tsx`     | คอมโพเนนต์ใส่ meta tag ทุกหน้า                   |
| `src/lib/structured-data.ts` | ตัวสร้าง JSON-LD                               |
| `vercel.json`                | การ route บน Vercel และ header ต่าง ๆ         |
| `scripts/serve.mjs`          | เซิร์ฟเวอร์จำลอง Vercel สำหรับ `npm run preview` |

> **กฎสำคัญ:** โค้ดที่หน้า prerender import เข้ามา จะถูกรันใน Node ตอน build
> จึง **ห้ามเรียก `window`, IndexedDB หรือ Dexie ที่ระดับบนสุดของ module**
> ให้ย้ายไปไว้ใน `useEffect` หรือ `clientLoader` แทน

---

## 4. Node 24

- ติดตั้ง Node 24.23.0 ผ่าน fnm และตั้งเป็นค่าเริ่มต้น
- เหตุผล: ts-fsrs 6 และ React Router 8 ต้องใช้ Node 24 ขึ้นไป
- ตั้ง `.nvmrc` เป็น 24 และ `engines.node` ใน `package.json` เป็น `>=24.0.0`

---

## 5. Git และ GitHub

**ลำดับเหตุการณ์**

1. เดิมมี commit ในเครื่อง 4 ตัว และ push ขึ้น `PacharaponK/ebbflow-app` ได้สำเร็จ
2. ผู้ใช้ขอให้ลบประวัติเดิมแล้วเริ่มใหม่
   - ลบ `.git` แล้ว `git init` ใหม่
   - commit ไฟล์ทั้งหมดเป็น `first commit`
   - `force push` ทับประวัติเดิมบน GitHub
   - สำรอง `.git` เดิมไว้ที่ scratchpad (อาจถูกลบเมื่อรีสตาร์ทเครื่อง)
3. งานที่ยังไม่ได้ commit ถูกแยกเป็น commit ตามหน้าที่ แล้ว push ขึ้นไป

**ประวัติ commit ปัจจุบันบน `main`**

| Commit    | ข้อความ                                                   | เนื้อหา                                                                                           |
| --------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `9bc9829` | `first commit`                                           | โปรเจกต์ทั้งหมด ณ ตอนเริ่มใหม่                                                                        |
| `67c787a` | `build: add Anuphan Thai font to the type stacks`        | ฟอนต์ไทย Anuphan เป็น fallback ในทุก font stack                                                    |
| `ba7214f` | `feat(marketing): animate ribbons and add scroll reveal` | ริบบิ้น hero แบบใหม่พร้อมแอนิเมชัน, ริบบิ้นข้าง CTA และคอมโพเนนต์ `Reveal` (เฟดตอนเลื่อนหน้าจอ)                |
| `0724fd9` | `feat(i18n): translate the site to Thai`                 | แปลข้อความทั้งเว็บเป็นภาษาไทย, ปรับ `lang="th"` และ `th_TH`, ปรับระยะบรรทัดให้เหมาะกับอักษรไทย, อัปเดต test |

**หมายเหตุเรื่องการแยก commit**

- การเรียกใช้แอนิเมชันใน `LandingPage.tsx` และ `AppHomePage.tsx` อยู่ปนกับข้อความภาษาไทยในบรรทัดเดียวกัน แยกออกจากกันไม่ได้อย่างสะอาด จึงรวมไว้ใน commit แปลภาษา (ระบุไว้ในข้อความ commit แล้ว)
- ทุก commit ผ่านการตรวจ format, lint, typecheck และ unit test แยกกันทีละตัว
- commit สุดท้ายผ่าน end-to-end test ครบทั้ง 11 ข้อ

**เหตุการณ์ระหว่างทำ**

- มีอีก session หนึ่งแก้ไฟล์พร้อมกัน (แก้ `RibbonMotif.tsx` และสร้าง `Reveal.tsx`)
- ได้รวมการแก้ไขนั้นกลับเข้ามาครบ ไม่มีงานหาย
- ผู้ใช้หยุด session นั้นก่อน commit

---

## 6. ผลการทดสอบล่าสุด

| การตรวจ                      | ผล           |
| ---------------------------- | ------------ |
| Prettier (format)            | ✅ ผ่าน       |
| oxlint                       | ✅ 0 warning |
| Typecheck                    | ✅ ผ่าน       |
| Unit test (Vitest)           | ✅ 18/18     |
| End-to-end test (Playwright) | ✅ 11/11     |
| CI บน GitHub Actions         | ✅ ผ่าน       |

---

## 7. สิ่งที่ผู้ใช้ต้องทำต่อ

1. **Deploy ขึ้น Vercel**
   - ไปที่ vercel.com แล้วเลือก Add New → Project → Import `ebbflow-app`
   - ใช้ค่าเริ่มต้นได้เลย เพราะ `vercel.json` ตั้งค่าไว้ครบแล้ว
2. **(ไม่บังคับ) ตั้ง `SITE_URL`**
   - ตั้งเป็น environment variable ใน Vercel ถ้าจะใช้โดเมนของตัวเอง
   - ถ้าไม่ตั้ง ระบบจะใช้โดเมน production ของ Vercel อัตโนมัติ
3. **ให้ PowerShell ใช้ Node 24 อัตโนมัติ**
   - รันคำสั่งนี้หนึ่งครั้ง แล้วเปิด terminal ใหม่

   ```powershell
   New-Item -ItemType Directory -Force (Split-Path $PROFILE) | Out-Null
   Add-Content -Path $PROFILE -Value 'fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression'
   ```

4. **ตัดสินใจเรื่องต่าง ๆ**
   - **ข้อความการตลาด:** ตรวจคำสัญญาที่เว็บให้ไว้ เช่น "ฟรี", "ไม่ต้องสมัครบัญชี" และ "ข้อมูลไม่ออกจากเครื่อง"
   - **SEO ภาษาไทย:** ตอนนี้ภาษาหลักของเว็บเป็นภาษาไทยแล้ว ถ้าต้องการรองรับทั้งไทยและอังกฤษ ต้องวางโครง i18n และ `hreflang` เพิ่ม
5. **ก่อนเริ่ม Phase 1**
   - แก้หัวข้อ §4.2 และ §6.2 ใน `IMPLEMENTATION_PLAN.md` ให้ตรงกับ API ของ ts-fsrs 6
