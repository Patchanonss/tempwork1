# Archer Report — ผลตรวจและเกณฑ์ปัจจุบัน

อัปเดต 3 ธันวาคม 2026 · [สถานะงาน](implement.md)

## ✅ ทำแล้ว — รายงานหลักและไฟล์ส่งออก

ตรวจ Chrome โดยปิด AI นำเข้า workbook เลือกเดือน เปิดรายการต้นทาง และเทียบยอดกับ PDF 3 หน้า A4 แนวนอน เมื่อเปลี่ยนเดือน รายการต้นทางของเดือนเดิมจะถูกล้าง วันที่กำกวมต้องเลือก Date order ก่อนเลือกเดือนหรือส่งออก

| ไฟล์ / เคส | ค่าที่ตรวจผ่าน |
| --- | --- |
| Case 8 · March 2037 | งานรวม `12 Issues / 8 CRs` ปิดหรือ Reject `9 / 2` ส่งต่อ `3 / 6` เปิด Tracking ID ฝั่งส่งต่อ CRs ได้ `C08-CR-03` ถึง `C08-CR-08` Within SLA `12/12` Defect Type จำแนกได้ `9/12` |
| Case 9 · March 2037 | เปิดใหม่ `12 Issues / 4 CRs` ปิดหรือ Reject `8 / 1` ยกมา งานรวม ยอดค้าง และส่งต่อขึ้น `Unverified` ส่วนรายละเอียด Issue ที่เปิดและค้างในเดือนนี้มี 4 รายการ |
| Case 11 · March 2037 | CRs ยกมา `1` เปิดใหม่ `8` งานรวม `9` ปิดหรือ Reject `3` ส่งต่อ `6` ฝั่ง Issues เป็น `0` และ SLA ขึ้น `N/A` |
| `mock-defect-data.xlsx` · May 2037 | จากต้นทาง 2,000 Issues ยกมา `10` เปิดใหม่ `10` งานรวม `20` ปิด `3` ส่งต่อ `17` และเปิด Tracking ID ตรงทั้ง 17 รายการ Beyond SLA `10/10` |
| `mock-defect-data.xlsx` · June 2026 | เปิดใหม่ `12` ปิด `4` ยอดส่งต่อ `Unverified` เพราะเป็นเดือนแรกในไฟล์ Beyond SLA `6/12` |

- **ผลเทสก่อนถอด XLSX export** คำนวณ 5/5 และ Chrome ที่เลือก 10/10 (Case 9 ผ่านเมื่อรันซ้ำหลัง localhost เปิดหน้าเกินเวลารอบแรก) ตรวจจาก workbook เดิมเพิ่มเติมทั้ง Dashboard, PDF และ XLSX
- **ผลเทสหลังถอด XLSX export** Chrome ผ่าน 19/19 ในชุดรายงานและ AI analysis ตรวจนำเข้า Excel เลือกเดือน ดาวน์โหลด PDF 3 หน้า และยืนยันว่าไม่มีปุ่ม Download XLSX
- **SLA outcomes** ค่ากลางกราฟมีป้าย Beyond SLA ตรวจ Case 8 `0% Beyond SLA` คู่กับ Within SLA `12` และ Case 11 `N/A` บนเดสก์ท็อป จอ 320 px และ PDF หน้า 1 แล้ว
- **เกณฑ์เมื่อแก้สูตร** เปิดรายการต้นทางให้ตรงยอดที่แสดง รักษาฐานเปอร์เซ็นต์ของแต่ละตาราง และแยกยอดที่ยืนยันไม่ได้จากศูนย์ ยอดปิดหรือ Reject ใน Table 2 ใช้สถานะของงานที่เปิดในเดือนรายงาน

## Phase 4 — AI

**✅ ทำแล้ว — checkbox, PDF และสรุปยอด Table 2**

| ตรวจ | ผลล่าสุด |
| --- | --- |
| Live Dashboard · Case 11 | กล่องหน้าแรกขึ้นงานรวม `0 Issues / 9 CRs` และส่งต่อ `0 Issues / 6 CRs` AI อธิบาย SLA N/A จาก 0 Issues ถูก ข้อความ AI เรื่อง CRs ยังพูดรวม ๆ ว่า 8–9 |
| Live Dashboard · Case 8 | กล่องหน้าแรกขึ้นงานรวม `12 Issues / 8 CRs` และส่งต่อ `3 Issues / 6 CRs` AI อ่านค้างฝั่ง Issues `3/12` และ Within SLA `12/12` ถูก ข้อความ workload ของ AI ยังกล่าวเฉพาะ Issues |
| PDF · คำตอบจำลอง | ตรวจไฟล์จาก Cases 8 และ 11 จริง กล่องหน้าแรกใช้ยอด Table 2 ชุดเดียวกับ Dashboard และแสดงข้อความจำลองยาวประมาณ 320 ตัวอักษรครบ PDF ของรอบ Live ล่าสุดยังไม่มีในหลักฐาน |
| Chrome · คำตอบจำลอง | ตรวจการล้างผลเมื่อเปลี่ยนเดือน การลองใหม่ การเอาติ๊กออก และการติ๊กกลับ การสรุปยอดรายงานรองรับ `Unverified` และยังแสดงเมื่อ AI ส่งข้อสังเกตเฉพาะ SLA |
| API · ผู้ให้บริการจำลอง | ส่งเฉพาะเดือน ยอดสรุป Tables 1–7 หมายเหตุและรหัสแถว เกิน 32 KiB ได้ 413 ตรวจ 504, 429, รูปแบบผิดและรหัสหลักฐานที่ไม่มีจริงตามที่กำหนด |

ผล Live ทั้งสองเคสอ้างอิงภาพ Dashboard ที่ผู้ใช้ส่ง การยืนยันยอด CRs ที่แอปแสดงครบแล้ว [บันทึก Case 8 และ 11](docs/implementation-ai-plans.md)

## เทสสำหรับงานที่แก้ต่อ

| เรื่อง | เทสที่เกี่ยวข้อง |
| --- | --- |
| ยอดและรายการต้นทาง | [archer-report.test.mjs](tests/archer-report.test.mjs) |
| นำเข้า, Dashboard, ตาราง และส่งออก | [archer-browser.test.mjs](tests/archer-browser.test.mjs) |
| Checkbox และสรุป Table 2 | [archer-report-analysis.test.mjs](tests/archer-report-analysis.test.mjs) |
| API และหลักฐานของ AI | [archer-analyze-route.test.mjs](tests/archer-analyze-route.test.mjs) และ [archer-insight-validation.test.mjs](tests/archer-insight-validation.test.mjs) |

รันเฉพาะเทสที่เกี่ยวกับ diff ตาม [AGENTS.md](AGENTS.md) ใช้ `npx tsc --noEmit` และ lint เฉพาะไฟล์ที่แก้เมื่อมีการเปลี่ยนโค้ด

## รอหลักฐาน

เทียบ Excel export กับรายงานที่ทีมทำมือของเดือนเดียวกัน เมื่อมีไฟล์คู่เทียบที่ได้รับอนุญาต รอบนี้ยืนยันด้วยยอดจาก mock โดยตรง
