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

test("Sales orders keep numeric amounts, sale and FOC rows, and omit distributor access to rep location", async () => {
  const { file } = activityWorkbook({
    page: "Orders",
    role: "Distributor",
    query: "",
    filters: { status: "Delivered" },
    username: (c) => c,
    orderId: (r) => "ORD-" + r.id,
    distance: () => assert.fail("Private distance"),
    rows: [
      {
        id: 7,
        saleGps: "private coordinates",
        owner: "M1",
        status: "Delivered",
        total: 5000,
        lines: [
          { name: "A", qty: 1, price: 5000, amount: 5000, delivered: 1 },
          {
            name: "B",
            qty: 2,
            free: true,
            amount: 0,
            delivered: 2,
            returned: 1,
          },
        ],
      },
    ],
  });
  const files = unzipSync(
    new Uint8Array(await file.toBlob().then((b) => b.arrayBuffer())),
  );
  const xml = strFromU8(files["xl/sharedStrings.xml"]);
  assert.doesNotMatch(xml, /private coordinates|MPO distance/);
  assert.match(xml, /FOC/);
  assert.match(xml, /ORD-7/);
  assert.match(
    strFromU8(files["xl/worksheets/sheet1.xml"]),
    /<c r="E4"[^>]*><v>5000<\/v>/,
  );
  assert.match(
    strFromU8(files["xl/worksheets/sheet2.xml"]),
    /<c r="J5"[^>]*><v>1<\/v>/,
  );
});

test("Customer directory preserves leading zeros and all pages", async () => {
  const xml = await report(
    "Customers",
    Array.from({ length: 32 }, (_, i) => ({
      name: "ဆေးဆိုင် " + i,
      type: "Pharmacy",
      contact: "=Contact",
      phone: "0912345",
      address: "Yangon",
      gps: "16.8,96.2",
      owner: "Y-111",
      created: "2026-12-01 10:00:00",
    })),
  );
  for (const text of [
    "ဆေးဆိုင် 31",
    "Pharmacy",
    "=Contact",
    "0912345",
    "Yangon",
    "16.8,96.2",
    "Y-111",
    "2026-12-01 10:00:00",
  ])
    assert.ok(xml.includes(text));
});
test("Doctor directory exports clinic details without call history", async () => {
  const xml = await report("Doctors", [
    {
      name: "Dr. မိုး",
      speciality: "GP",
      clinic: "Central",
      gps: "16.8,96.2",
      owner: "T1",
      note: "call-only",
    },
  ]);
  for (const text of ["Dr. မိုး", "GP", "Central", "16.8,96.2", "T1"])
    assert.ok(xml.includes(text));
  assert.doesNotMatch(xml, /call-only|Samples given/);
});
test("Distributors cannot export directories", () => {
  for (const page of ["Customers", "Doctors"])
    assert.throws(
      () =>
        activityWorkbook({ page, role: "Distributor", rows: [], filters: {} }),
      /access denied/,
    );
});

test("Sample exports preserve receipt dates, remarks and numeric quantities across units", async () => {
  const { file, name } = activityWorkbook({
    page: "Samples",
    role: "Office",
    filters: { from: "2026-12-01", owner: "Y-111" },
    query: "Med A",
    username: () => "Min Min",
    rows: [
      {
        id: 33,
        owner: "Y-111",
        date: "2026-12-10",
        created: "2026-12-20 12:00:00",
        source: "HQ",
        note: "=remark",
        items: [
          { name: "Med A", qty: 3, unit: "Box" },
          { name: "Med B", qty: 7, unit: "Tablet" },
        ],
      },
    ],
  });
  assert.match(name, /Sample receipts 2026-12-01/);
  const files = unzipSync(new Uint8Array(await file.toArrayBuffer()));
  const strings = strFromU8(files["xl/sharedStrings.xml"]);
  for (const text of [
    "Min Min",
    "Y-111",
    "2026-12-10",
    "=remark",
    "Med A × 3 Box",
    "Med B × 7 Tablet",
    "Search: Med A",
  ])
    assert.ok(strings.includes(text));
  const receipts = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.equal(receipts.match(/<row /g).length, 4);
  assert.doesNotMatch(receipts, /<f[ >]/);
  const lines = strFromU8(files["xl/worksheets/sheet2.xml"]);
  assert.match(lines, /<c r="G4"[^>]*><v>3<\/v>/);
  assert.match(lines, /<c r="G5"[^>]*><v>7<\/v>/);
});
test("Distributors cannot export sample receipts", () => {
  assert.throws(
    () =>
      activityWorkbook({
        page: "Samples",
        role: "Distributor",
        rows: [],
        filters: {},
      }),
    /access denied/,
  );
});

test("Medicine export keeps filtered rows, numeric unit prices and same-distributor FOC references", async () => {
  const row = {
    id: 1,
    code: "A",
    name: "Alpha",
    active: true,
    dist: "GHI",
    method: "Highest",
    units: [
      { unit: "Strip", factor: 1, price: 100 },
      { unit: "Box", factor: 10, price: 950, discount: 2.5 },
    ],
    tiers: [
      {
        buy: 10,
        unit: "Box",
        gifts: [0, 2, 3].map((product) => ({ product, qty: 1, unit: "Strip" })),
      },
    ],
  };
  const { file, name } = activityWorkbook({
    page: "Products",
    rows: [row],
    products: [
      row,
      { id: 2, code: "B", name: "Beta", dist: "GHI" },
      { id: 3, name: "Private", dist: "JDS" },
    ],
    filters: { dist: "GHI" },
    query: "Alpha",
  });
  assert.equal(name, "Medicines.xlsx");
  const files = unzipSync(new Uint8Array(await file.toArrayBuffer()));
  const sheet = (i) => strFromU8(files["xl/worksheets/sheet" + i + ".xml"]);
  assert.deepEqual(
    [1, 2, 3].map((i) => sheet(i).match(/<row /g).length),
    [4, 5, 6],
  );
  assert.match(sheet(2), /<c r="F5"[^>]*><v>950<\/v>/);
  assert.match(sheet(2), /<c r="G5"[^>]*><v>2.5<\/v>/);
  const strings = strFromU8(files["xl/sharedStrings.xml"]);
  assert.match(strings, /Beta/);
  assert.doesNotMatch(strings, /Private|Start to Latest/);
});

test("Customer, order and visit exports distinguish pharmacy owners and clinic doctors", async () => {
  for (const page of ["Customers", "Visits", "Orders"]) {
    const xml = await report(page, [
      {
        id: 1,
        name: "Green",
        type: "Pharmacy",
        contact: "Owner Min",
        lines: [],
      },
      {
        id: 2,
        name: "Central",
        type: "Clinic",
        doctorName: "Dr. Lin",
        speciality: "Cardio",
        lines: [],
      },
    ]);
    for (const value of ["Owner Min", "Dr. Lin", "Cardio", "Central"])
      assert.ok(xml.includes(value));
  }
});

test("Customer workbook identifies the selected type and speciality", async () => {
  const { file } = activityWorkbook({
    page: "Customers",
    rows: [{ name: "City", type: "Clinic", speciality: "GP", owner: "M1" }],
    filters: { customerType: "Clinic", speciality: "GP" },
    query: "City",
    username: (c) => c,
  });
  const files = unzipSync(new Uint8Array(await file.toArrayBuffer()));
  const strings = strFromU8(files["xl/sharedStrings.xml"]);
  assert.match(strings, /Type: Clinic.*Speciality: GP.*Search: City/);
});
