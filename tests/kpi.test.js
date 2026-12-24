import test from "node:test";
import assert from "node:assert/strict";
import {
  kpiTree,
  visibleKpiTree,
  monthlyKpis,
  regionKpi,
  teamKpi,
  summarizeKpi,
} from "../src/kpi.js";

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

test("Company progress uses only the selected month's targets and net amounts", () => {
  const other = "2027-01";
  const targets = [...goals, { owner: "A", month: other, target: 500 }];
  const sales = { ...totals, A: { [month]: 100, [other]: 125 } };
  const selected = summarizeKpi(monthlyKpis(users, targets, sales, other));
  assert.deepEqual(selected, {
    count: 3,
    unset: 2,
    target: 500,
    net: 125,
    rate: 25,
  });
  assert.equal(
    summarizeKpi(monthlyKpis(users, targets, sales, month)).net,
    880,
  );
});

test("Regional KPI totals each MPO once across assigned teams only", () => {
  const regional = { role: "RSM", code: "R" };
  const staff = [
    ...users,
    { code: "Z", role: "TM", rsm: "R" },
    { code: "D", role: "MPO", tm: "Outside" },
  ];
  const rows = monthlyKpis(
    staff,
    [...goals, { owner: "D", month, target: 9000 }],
    { ...totals, D: { [month]: 5000 } },
    month,
  );
  assert.equal(regionKpi(rows, regional, staff).net, 800);
  const both = staff.map((u) => (u.code === "T" ? { ...u, rsm: "R" } : u));
  assert.deepEqual(regionKpi(rows, regional, both), {
    manager: regional,
    count: 3,
    unset: 0,
    target: 1300,
    net: 880,
    rate: 67.6,
  });
  assert.equal(regionKpi(rows, { code: "other" }, both).rate, null);
});

test("KPI branches keep full totals and unique MPO paths including unassigned staff", () => {
  const staff = [
    ...users.map((u) =>
      u.role === "TM" ? { ...u, rsm: "R", name: "North" } : u,
    ),
    { role: "RSM", code: "R", name: "Regional" },
    { role: "TM", code: "Z", name: "South" },
    { role: "MPO", code: "D" },
  ];
  const rows = monthlyKpis(staff, goals, totals, month);
  const all = kpiTree(staff, rows);
  assert.deepEqual(
    all
      .flatMap((r) => r.children.flatMap((t) => t.children.map((u) => u.code)))
      .sort(),
    ["A", "B", "C", "D"],
  );
  const filtered = kpiTree(staff, rows, { owner: "A" });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].target, 400);
  assert.equal(filtered[0].children[0].children.length, 1);
  assert.equal(kpiTree(staff, rows, { tm: "Z" })[0].name, "Unassigned RSM");
  assert.equal(
    kpiTree(staff, rows, {}, "north")[0].children[0].children.length,
    2,
  );
  assert.equal(kpiTree(staff, rows, { rsm: "R", tm: "Z" }).length, 0);
});

test("Managers start at their own branch and searches cannot show other teams", () => {
  const region = { code: "R", role: "RSM" };
  const staff = [
    ...users,
    region,
    { code: "Z", role: "TM", rsm: "R" },
    { code: "Other", role: "RSM" },
  ];
  const rows = monthlyKpis(staff, goals, totals, month);
  const view = (viewer, query = "") =>
    visibleKpiTree(viewer, staff, rows, {}, query);
  assert.deepEqual(
    view(region).map((n) => n.code),
    ["R"],
  );
  assert.equal(view(region)[0].count, 1);
  assert.equal(view(region)[0].children[0].code, "Z");
  assert.deepEqual(
    view(manager).map((n) => n.code),
    ["T"],
  );
  assert.equal(view(manager)[0].count, 2);
  assert.deepEqual(view(region, "B"), []);
  assert.deepEqual(view(manager, "C"), []);
  assert.deepEqual(view(users[1]), []);
});
