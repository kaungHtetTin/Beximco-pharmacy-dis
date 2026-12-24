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
