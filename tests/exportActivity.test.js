import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
import { activityWorkbook } from "../src/exportActivity.js";

async function report(page, rows) {
  const { file, name } = activityWorkbook({
    page,
    rows,
    filters: { from: "2026-12-01", to: "2026-12-31" },
    query: "",
    username: (x) => x,
    distance: () => "25 m",
    orderId: ({ id }) => "ORD-" + id,
  });
  assert.match(name, /2026-12-01 to 2026-12-31.xlsx$/);
  const files = unzipSync(
    new Uint8Array(await (await file.toBlob()).arrayBuffer()),
  );
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.equal(sheet.match(/<row /g).length, rows.length + 3);
  assert.doesNotMatch(sheet, /<f[ >]/);
  return strFromU8(files["xl/sharedStrings.xml"]);
}
test("Visits keep all matching pages, order numbers and text values", async () => {
  const xml = await report(
    "Visits",
    Array.from({ length: 23 }, (_, i) => ({
      phone: "09123",
      note: "=1+1",
      orderId: i,
    })),
  );
  for (const text of ["09123", "=1+1", "No order", "ORD-22", "25 m"])
    assert.ok(xml.includes(text));
});
test("Doctor calls retain multiple samples per call and calls without samples", async () => {
  const xml = await report("Calls", [
    {
      promoted: ["Med A"],
      items: [
        { name: "Med B", qty: 1, unit: "Box" },
        { name: "Med C", qty: 2, unit: "Tablet" },
      ],
    },
    { name: "Dr. မိုး" },
  ]);
  for (const text of ["Med A", "Med B × 1 Box", "Med C × 2 Tablet", "Dr. မိုး"])
    assert.ok(xml.includes(text));
});
