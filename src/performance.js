import { visibleKpiTree } from "./kpi.js";

export function performanceTree(viewer, users, stats, filters, query) {
  const byCode = new Map(stats.map((row) => [row.code, row]));
  const hierarchy = visibleKpiTree(
    viewer,
    users,
    stats.filter((row) => row.role === "MPO"),
    filters,
    "",
  );
  const term = query.trim().toLowerCase();
  function rollup(node) {
    const children = node.children?.map(rollup) || [];
    const own = byCode.get(node.code);
    const result = { ...node, children, own };
    for (const key of [
      "visits",
      "shops",
      "noOrder",
      "calls",
      "ordered",
      "sent",
      "back",
    ]) {
      result[key] =
        (own?.[key] ?? 0) +
        children.reduce((sum, child) => sum + child[key], 0);
    }
    result.netSales = result.sent - result.back;
    return result;
  }
  function narrow(node) {
    if ([node.code, node.name].join(" ").toLowerCase().includes(term))
      return [node];
    const children = node.children.flatMap(narrow);
    return children.length ? [{ ...node, children }] : [];
  }
  const branches = hierarchy.map(rollup);
  return {
    total: rollup({ children: branches }),
    tree: branches.flatMap(narrow),
  };
}
