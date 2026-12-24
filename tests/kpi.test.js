import test from "node:test";
import assert from "node:assert/strict";
import { monthlyKpis, teamKpi, summarizeKpi } from "../src/kpi.js";

const manager = { code: "T", role: "TM" };
const users = [
  manager,
  ...["A", "B", "C"].map((code) => ({
    code,
    role: "MPO",
    tm: code === "C" ? "Z" : "T",
  })),
];
const month = "2026-12";
const goals = [100, 300, 900].map((target, i) => ({
  month,
  owner: users[i + 1].code,
  target,
}));
const totals = {
  A: { [month]: 100 },
  B: { [month]: -20 },
  C: { [month]: 800 },
};
const calculate = (targets, period = month) =>
  teamKpi(monthlyKpis(users, targets, totals, period), manager);

test("TM uses combined targets and net sales with returns, excluding other teams", () => {
  assert.deepEqual(calculate(goals), {
    manager,
    count: 2,
    target: 400,
    net: 80,
    rate: 20,
    unset: 0,
  });
});
test("Missing targets do not remove sales or create artificial percentages", () => {
  assert.equal(calculate(goals.slice(0, 1)).rate, 80);
  assert.equal(calculate(goals.slice(0, 1)).unset, 1);
  assert.equal(calculate(goals, "2027-01").rate, null);
  assert.equal(calculate(goals, "2027-01").net, 0);
  assert.equal(teamKpi([], manager).rate, null);
});

test("Office combines all MPOs once across teams, including unassigned sales and excluding TM totals", () => {
  const rows = monthlyKpis(
    [...users, { code: "D", role: "MPO" }],
    goals,
    { ...totals, D: { [month]: 30 }, T: { [month]: 80 } },
    month,
  );
  assert.deepEqual(summarizeKpi(rows), {
    count: 4,
    unset: 1,
    target: 1300,
    net: 910,
    rate: 70,
  });
  assert.equal(summarizeKpi([]).rate, null);
});
