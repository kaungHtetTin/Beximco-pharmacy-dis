import test from "node:test";
import assert from "node:assert/strict";
import { distributionRows, formatQuantity } from "../src/distribution.js";

const item = { product: 1, name: "A", unit: "Box", factor: 10 };
const order = {
  dist: "GHI",
  lines: [
    item,
    { ...item, free: true },
    { ...item, unit: "Strip", factor: 1 },
    { ...item, product: 2, name: "B", free: true },
  ],
};
const deliveries = [
  { order, type: "deliver", qtys: [4, 1, 2, 3] },
  { order, type: "deliver", qtys: [6, 1, 0, 0] },
];
const returned = { order, type: "return", qtys: [3, 1, 0, 3] };
test("Partial deliveries and actual returns merge units by product but keep FOC separate", () => {
  const rows = distributionRows([...deliveries, returned]);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0].sale, { delivered: 102, returned: 30, net: 72 });
  assert.deepEqual(rows[0].foc, { delivered: 20, returned: 10, net: 10 });
  assert.equal(
    formatQuantity(rows[0].sale.net, rows[0].units),
    "7 Box\n2 Strip",
  );
  assert.equal(rows[1].foc.net, 0);
  assert.equal(distributionRows(deliveries, "2").length, 1);
});
test("Return-only periods and zero quantities", () => {
  const rows = distributionRows([returned], "1");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].sale.net, -30);
  assert.equal(rows[0].foc.net, -10);
  assert.deepEqual(
    distributionRows([{ order, type: "deliver", qtys: [0, 0, 0, 0] }]),
    [],
  );
});

test("Delivery, returns and FOC carry across all pack sizes", () => {
  const units = [
    { unit: "Tablet", factor: 1 },
    { unit: "Box", factor: 100 },
    { unit: "Strip", factor: 10 },
  ];
  const order = {
    dist: "A",
    lines: [
      { ...item, factor: 100 },
      { ...item, unit: "Tablet", factor: 1 },
      { ...item, unit: "Strip", factor: 10, free: true },
    ],
  };
  const [r] = distributionRows(
    [
      { order, type: "deliver", qtys: [9, 101, 1] },
      { order, type: "return", qtys: [0, 2, 0] },
    ],
    null,
    { 1: units },
  );
  assert.equal(formatQuantity(r.sale.delivered, r.units), "10 Box\n1 Tablet");
  assert.equal(formatQuantity(r.sale.net, r.units), "9 Box\n9 Strip\n9 Tablet");
  assert.equal(
    formatQuantity(r.sale.net + r.foc.net, r.units),
    "10 Box\n9 Tablet",
  );
  assert.equal(formatQuantity(-101, r.units), "-(1 Box\n1 Tablet)");
  assert.equal(formatQuantity(0, r.units), "0");
});
test("Historical line factors are respected when the display factor changes", () => {
  const [r] = distributionRows(deliveries, 1, {
    1: [
      { unit: "Box", factor: 20 },
      { unit: "Strip", factor: 1 },
    ],
  });
  assert.equal(formatQuantity(r.sale.delivered, r.units), "5 Box\n2 Strip");
});

test("Discounted line amounts use original units and exclude free goods", () => {
  const order = {
    dist: "GHI",
    lines: [
      { ...item, qty: 2, amount: 3600, price: 2000, discount: 10 },
      { ...item, unit: "Strip", factor: 1, qty: 10, amount: 2500 },
      { ...item, product: 2, free: true, qty: 5, amount: 0 },
    ],
  };
  const events = [
    { order, type: "deliver", qtys: [2, 10, 5] },
    { order, type: "return", qtys: [1, 2, 1] },
  ];
  const rows = distributionRows(events);
  assert.equal(rows[0].netAmount, 3800);
  assert.equal(rows[1].netAmount, 0);
  assert.equal(distributionRows(events, "2")[0].netAmount, 0);
});

test("Filtered partial deliveries and returns retain prior cumulative rounding", () => {
  const order = { dist: "GHI", lines: [{ ...item, qty: 3, amount: 100 }] };
  const history = [
    "deliver",
    "deliver",
    "deliver",
    "return",
    "return",
    "return",
  ].map((type, i) => ({
    order,
    type,
    at: "2026-12-0" + (i + 1) + " 09:00:00",
    qtys: [1],
  }));
  const daily = history.map(({ at }) => {
    const day = at.slice(0, 10);
    return distributionRows(history, null, {}, { from: day, to: day })[0]
      .netAmount;
  });
  assert.deepEqual(daily, [33, 34, 33, -33, -34, -33]);
  assert.equal(distributionRows(history)[0].netAmount, 0);
});
