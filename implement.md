# Archer Report — สถานะการพัฒนา

อัปเดต 3 ธันวาคม 2026 · เครื่องมือทำรายงาน AMS รายเดือนจาก Excel ที่ export จาก Archer

## ✅ ทำแล้ว — รายงานหลัก (Phase 0–3.1)

| ส่วน | พฤติกรรมปัจจุบัน |
| --- | --- |
| นำเข้าและเลือกเดือน | อ่าน Excel ในเบราว์เซอร์ เลือกเดือนจากวันที่เปิดรายการ วันที่กำกวมมีตัวเลือก Date order |
| Dashboard | Workload & Backlog แยก Issues กับ CRs ตาม Table 2 พร้อมแนวโน้ม SLA บริษัท Severity และ Defect Type กดดู Tracking ID และเปิด Tables 1–7 ได้ |
| ส่งออก | PDF 3 หน้า A4 แนวนอนตาม Dashboard |
| ตรวจความถูกต้อง | เทียบกับแถวต้นทางด้วย mock 2,000 Issues และ Cases 8, 9, 11 ครอบคลุมยอดส่งต่อ วันที่/เดือน และ `Unverified` เมื่อขาดข้อมูลเดือนก่อน |
| ป้าย SLA | ค่ากลางวงกำกับ **Beyond SLA** บน Dashboard และ PDF ตรวจทั้ง `0%` และ `N/A` แล้ว |

## ✅ ทำแล้ว — AI Insight (Phase 4)

- **Include AI insights in preview and PDF** ใช้ผลของเดือนที่เลือก กล่อง Insight อยู่ท้ายส่วนของรายงาน เปิดข้อสังเกตและหลักฐานทั้งหมดที่ **Review AI observations and evidence**
- API รับยอดสรุป Tables 1–7 หมายเหตุ และรหัสแถวสรุปไม่เกิน 32 KiB Workbook, Tracking ID และ Notes รายเคสอยู่ในเบราว์เซอร์
- กล่องหน้าแรกดึง **Total Workload** และ **Carry Forward** แยก Issues กับ CRs จาก Table 2 เมื่อเปิด checkbox และได้ผลวิเคราะห์สำเร็จ ข้อสังเกต AI ยังอยู่ในกล่องตามตารางที่อ้าง
- ยอดที่แสดงบน Dashboard ผ่าน Live ทั้ง Cases 8 และ 11 PDF รุ่นเดียวกันผ่านด้วยคำตอบจำลอง รายละเอียดอยู่ใน [Test-criteria.md](Test-criteria.md#phase-4--ai)

## งานค้างและงานที่พักไว้

| สถานะ | งาน | ทำเมื่อ |
| --- | --- | --- |
| รอไฟล์ | ยืนยันรายงานเทียบกับงานมือของทีม | ได้ Excel export และรายงานมือของเดือนเดียวกันที่อนุญาตให้ใช้ ตัวเลขจาก mock ผ่านแล้ว |
| เลือกทำได้ | ปรับข้อความ AI ให้ระบุขอบเขตของ Issues กับ CRs ชัด | ผู้ใช้เลือกทำเรื่องคุณภาพข้อความต่อ ยอดหลักในกล่องแสดงถูกแล้ว |
| พักไว้ | RCA/Table 8 | ทีมยืนยันโจทย์ ผู้ใช้รายงาน และหลักฐานที่อนุญาตให้ใช้ |
| พักไว้ | เดโมและการใช้งานกับทีมจริง | ผู้ใช้เปิดงานนี้ต่อ ข้อมูลจริงกับ AI ต้องใช้ผู้ให้บริการที่บริษัทอนุมัติ |

## จุดเริ่มสำหรับงานถัดไป

- [AGENTS.md](AGENTS.md) — คำสั่งและกติกา repo
- [Handoff และ prompt ขึ้นแชทใหม่](docs/archer-handoff.md) — ภาพรวมของ workspace นี้
- [Test-criteria.md](Test-criteria.md) — ค่าคาดหวัง ผลตรวจ และไฟล์เทสหลัก
- คำนวณรายงานใน `lib/archer-report.ts` ประกอบ Dashboard ใน `lib/archer-dashboard.ts` แสดงผลใน `components/archer-dashboard.tsx` และส่งออกด้วย `lib/export-archer-dashboard-pdf.ts`
