import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
import { hierarchyWorkbook } from "../src/exportHierarchy.js";
import { visibleKpiTree } from "../src/kpi.js";

test("KPI export groups only matching descendants below the signed-in manager", async () => {
  const viewer = { role: "TM", code: "T1", name: "My manager" };
  const rows = ["Alex", "Hidden"].map((name) => ({
    name,
    role: "MPO",
    code: name,
    tm: "T1",
    target: 100,
    net: 50,
    rate: 50,
  }));
  const query = "Alex";
  const tree = visibleKpiTree(viewer, [viewer], rows, {}, query);
  const { bytes, name } = await hierarchyWorkbook({
    tree,
    period: { month: "2026-12" },
    filters: {},
    query,
  });
  assert.match(name, /2026-12.xlsx$/);
  const files = unzipSync(bytes);
  const xml = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.match(xml, /summaryBelow="0"/);
  assert.match(xml, /<row r="5" outlineLevel="1"/);
  assert.match(xml, /<c r="F4"[^>]*><v>200<\/v>/);
  assert.match(xml, /<c r="I5"[^>]*><v>0.5<\/v>/);
  assert.doesNotMatch(strFromU8(files["xl/sharedStrings.xml"]), /Hidden/);
});
