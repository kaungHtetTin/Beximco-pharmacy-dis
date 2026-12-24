export function monthlyKpis(users, targets, monthly, month) {
  const goals = new Map(
    targets.filter((t) => t.month === month).map((t) => [t.owner, t.target]),
  );
  const reps = users
    .filter((u) => u.role === "MPO")
    .map((u) => {
      const target = goals.get(u.code);
      const net = monthly?.[u.code]?.[month] ?? 0;
      return { ...u, month, target, net, rate: achievement(net, target) };
    });
  return reps;
}

function achievement(net, target) {
  return target ? Math.floor((net * 1000) / target) / 10 : null;
}

export function teamKpi(reps, manager) {
  return {
    manager,
    ...summarizeKpi(reps.filter((u) => u.tm === manager.code)),
  };
}

export function summarizeKpi(members) {
  const target = members.reduce((sum, u) => sum + (u.target || 0), 0);
  const net = members.reduce((sum, u) => sum + u.net, 0);
  return {
    count: members.length,
    unset: members.filter((u) => !u.target).length,
    target,
    net,
    rate: achievement(net, target),
  };
}

export function regionKpi(reps, manager, users) {
  const teams = new Set(
    users
      .filter((u) => u.role === "TM" && u.rsm === manager.code)
      .map((u) => u.code),
  );
  return { manager, ...summarizeKpi(reps.filter((u) => teams.has(u.tm))) };
}

// Narrow visible branches only. A manager's totals always cover their full team.
export function kpiTree(users, rows, filters = {}, query = "") {
  const regions = users.filter((u) => u.role === "RSM");
  const teams = users.filter((u) => u.role === "TM");
  const ids = new Set(regions.map((u) => u.code));
  const teamIds = new Set(teams.map((u) => u.code));
  const missing = (role) => ({ role, code: null, name: "Unassigned " + role });
  if (rows.some((r) => !teamIds.has(r.tm))) teams.push(missing("TM"));
  if (teams.some((t) => !ids.has(t.rsm))) regions.push(missing("RSM"));
  const term = query.trim().toLowerCase();
  const match = (u) => [u.code, u.name].join(" ").toLowerCase().includes(term);
  return regions.flatMap((region) => {
    if (filters.rsm && filters.rsm !== region.code) return [];
    const members = [];
    const children = teams.flatMap((team) => {
      if ((ids.has(team.rsm) ? team.rsm : null) !== region.code) return [];
      const reps = rows.filter((r) =>
        team.code ? r.tm === team.code : !teamIds.has(r.tm),
      );
      members.push(...reps);
      if (filters.tm && filters.tm !== team.code) return [];
      const found = match(region) || match(team);
      const visible = reps.filter(
        (r) =>
          (!filters.owner || r.code === filters.owner) && (found || match(r)),
      );
      if (!visible.length && (filters.owner || !found)) return [];
      return [{ ...team, ...summarizeKpi(reps), children: visible }];
    });
    if (!children.length && (filters.tm || filters.owner || !match(region)))
      return [];
    return [{ ...region, ...summarizeKpi(members), children }];
  });
}

// Keep the signed-in manager as the root, including TMs without an RSM.
export function visibleKpiTree(viewer, users, rows, filters, query) {
  const tree = kpiTree(users, rows, filters, query);
  switch (viewer.role) {
    case "Office":
      return tree;
    case "RSM":
      return tree.filter((region) => region.code === viewer.code);
    case "TM":
      return tree.flatMap((region) =>
        region.children.filter((team) => team.code === viewer.code),
      );
    default:
      return [];
  }
}
