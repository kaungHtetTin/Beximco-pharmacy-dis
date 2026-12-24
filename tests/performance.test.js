import test from "node:test";
import assert from "node:assert/strict";
import { performanceTree } from "../src/performance.js";

const office = { role: "Office" };
const region = { role: "RSM", code: "R", visits: 2, calls: 1 };
const tm = { role: "TM", code: "T", rsm: "R", visits: 3, calls: 2 };
const a = {
  role: "MPO",
  code: "A",
  tm: "T",
  visits: 4,
  shops: 2,
  noOrder: 2,
  calls: 1,
  ordered: 100,
  sent: 80,
  back: 10,
};
const b = { role: "MPO", code: "B", tm: "T", sent: 40, back: 5 };
const outside = { role: "MPO", code: "X", tm: "Other", sent: 900 };
const staff = [region, tm, a, b, outside];
const view = (viewer, query = "") =>
  performanceTree(viewer, staff, staff, {}, query);
test("Company counts manager activity and unassigned sales once", () => {
  const { total } = view(office);
  assert.deepEqual(
    [total.visits, total.calls, total.shops, total.noOrder],
    [9, 4, 2, 2],
  );
  assert.deepEqual(
    [total.ordered, total.sent, total.back, total.netSales],
    [100, 1020, 15, 1005],
  );
});
test("Regional and team totals are scoped and preserved during search", () => {
  const { tree, total } = view(region, "A");
  assert.equal(tree[0].children[0].children.length, 1);
  assert.equal(total.netSales, 105);
  assert.equal(total.visits, 9);
  assert.equal(view(tm).total.visits, 7);
  assert.equal(view(tm).total.calls, 3);
  assert.equal(view(tm, "X").tree.length, 0);
  assert.equal(view(a).tree.length, 0);
});
