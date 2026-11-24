import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    const originUrl = origin ? new URL(origin) : null;
    if (!host || !originUrl || originUrl.host !== host || !["http:", "https:"].includes(originUrl.protocol)) {
      return Response.json({ error: "Invalid origin" }, { status: 403 });
    }
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !/\.(xlsx|xls)$/i.test(file.name)) {
      return Response.json({ error: "กรุณาเลือกไฟล์ Excel" }, { status: 400 });
    }
    if (file.size > 50_000_000) {
      return Response.json({ error: "ไฟล์ใหญ่เกิน 50 MB" }, { status: 413 });
    }
    const directory = join(homedir(), "Downloads");
    await mkdir(directory, { recursive: true });
    const extension = file.name.toLowerCase().endsWith(".xlsx") ? ".xlsx" : ".xls";
    const path = join(directory, `workbook-${randomUUID()}${extension}`);
    await writeFile(path, Buffer.from(await file.arrayBuffer()), { flag: "wx", mode: 0o600 });
    return Response.json({ path });
  } catch {
    return Response.json({ error: "บันทึกตัวอย่างไม่สำเร็จ" }, { status: 500 });
  }
}
