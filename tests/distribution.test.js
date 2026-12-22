import test from "node:test";
import assert from "node:assert/strict";
import { distributionRows } from "../src/distribution.js";

const item = { product: 1, name: "A", unit: "Box" };
const order = {
  dist: "GHI",
  lines: [
    item,
    { ...item, free: true },
    { ...item, unit: "Strip" },
    { ...item, product: 2, name: "B", free: true },
  ],
};
const deliveries = [
  { order, type: "deliver", qtys: [4, 1, 2, 3] },
  { order, type: "deliver", qtys: [6, 1, 0, 0] },
];
const returned = { order, type: "return", qtys: [3, 1, 0, 3] };
test("Partial deliveries and actual returns stay separate by product, unit and FOC", () => {
  const rows = distributionRows([...deliveries, returned]);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0].sale, { delivered: 10, returned: 3, net: 7 });
  assert.deepEqual(rows[0].foc, { delivered: 2, returned: 1, net: 1 });
  assert.equal(rows[1].unit, "Strip");
  assert.equal(rows[1].sale.net, 2);
  assert.equal(rows[2].foc.net, 0);
  assert.equal(distributionRows(deliveries, "2").length, 1);
});
test("Return-only periods and zero quantities", () => {
  const rows = distributionRows([returned], "1");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].sale.net, -3);
  assert.equal(rows[0].foc.net, -1);
  assert.deepEqual(
    distributionRows([{ order, type: "deliver", qtys: [0, 0, 0, 0] }]),
    [],
  );
});
