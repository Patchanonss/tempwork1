// Workbook source data. Report tests specify the expected counts and IDs separately.
export const aprilRows = [
  ["M-I1", "2026-03-02 08:00:00", "01_Issue_Open"],
  ["M-I2", "2026-03-31 23:59:59", "02_Issue_In_Progress"],
  ["M-I3", "2026-03-13 12:00:00", "07_Issue_Closed"],
  ["M-C1", "2026-03-25 17:00:00", "10_cr_open"],
  ["M-C2", "2026-03-31 15:00:00", "21_CR_Rejected"],
  ["A-I1", "2026-04-01 00:00:00", "01_Issue_Open"],
  ["A-I2", "2026-04-07 10:00:00", "07_Issue_Closed"],
  ["A-I3", "2026-04-17 10:00:00", "08_Issue_Rejected"],
  ["A-I4", "2026-04-30 23:59:59", "02_Issue_In_Progress"],
  ["A-C1", "2026-04-20 10:00:00", "10_CR_Open"],
  ["A-C2", "2026-04-15 10:00:00", "18_CR_Closed"],
  ["A-C3", "2026-04-21 10:00:00", "21_CR_Rejected"],
  ["Y-I1", "2025-04-12 10:00:00", "01_Issue_Open"],
  ["N-C1", "2026-05-01 00:00:00", "10_CR_Open"],
];

export async function createArcherFixture({ rows = aprilRows, headers = ["TrackingID", "Creation Date/Time", "Status"] } = {}) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const cover = workbook.addWorksheet("Summary");
  for (let row = 1; row <= 22; row++) cover.getCell(row, 1).value = "Cover information";

  const data = workbook.addWorksheet("Archer Data");
  data.getCell("B1").value = "Synthetic Archer export";
  headers.forEach((header, index) => { data.getCell(4, index + 2).value = header; });
  rows.forEach((values, index) => {
    const row = data.getRow(index + 5 + (index >= 8 ? 1 : 0));
    values.forEach((value, column) => {
      row.getCell(column + 2).value = value;
    });
  });
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
