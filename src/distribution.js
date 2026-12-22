// Each event stores quantities in the same order as its immutable order lines.
export function distributionRows(
  events,
  product,
  unitSets = {},
  { from, to } = {},
) {
  const groups = new Map();
  // Process the full history in order so date filters preserve partial-delivery
  // rounding from Sales.php. Returns and deliveries have independent counters.
  const history = new Map();
  for (const { order, qtys, type, at } of events) {
    if (type !== "deliver" && type !== "return") continue;
    const date = at?.slice(0, 10);
    if (to && date > to) continue;
    if (!history.has(order)) history.set(order, { deliver: [], return: [] });
    const prior = history.get(order)[type];
    order.lines.forEach((line, i) => {
      const qty = Number(qtys[i] || 0);
      if (!qty || (product && String(line.product) !== String(product))) return;
      const before = prior[i] ?? 0;
      prior[i] = before + qty;
      if (from && date < from) return;
      const key = JSON.stringify([line.product, order.dist]);
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          product: line.product,
          name: line.name,
          units: [...(unitSets[line.product] || [])],
          dist: order.dist,
          netAmount: 0,
          sale: { delivered: 0, returned: 0, net: 0 },
          foc: { delivered: 0, returned: 0, net: 0 },
        });
      }
      const row = groups.get(key);
      // Preserve the conversion sold, even if the pack size later changed.
      const factor =
        line.factor ?? row.units.find((u) => u.unit === line.unit)?.factor ?? 1;
      if (!row.units.some((u) => u.unit === line.unit))
        row.units.push({ unit: line.unit, factor });
      const baseQty = qty * factor;
      if (!line.free && line.amount) {
        const amountAt = (count) =>
          Math.round((line.amount * count) / line.qty);
        const amount = amountAt(prior[i]) - amountAt(before);
        row.netAmount += type === "deliver" ? amount : -amount;
      }
      const bucket = line.free ? row.foc : row.sale;
      if (type === "deliver") bucket.delivered += baseQty;
      else bucket.returned += baseQty;
      bucket.net = bucket.delivered - bucket.returned;
    });
  }
  for (const row of groups.values()) {
    row.units.sort((a, b) => b.factor - a.factor);
  }
  return [...groups.values()].sort(
    (a, b) => a.name.localeCompare(b.name) || a.dist.localeCompare(b.dist),
  );
}

export function formatQuantity(value, units) {
  if (!value) return "0";
  let remainder = Math.abs(value);
  const parts = [];
  for (const { unit, factor } of units) {
    const count = Math.floor(remainder / factor);
    if (count) parts.push(count.toLocaleString("en-US") + " " + unit);
    remainder %= factor;
    if (!remainder) break;
  }
  if (remainder) parts.push(remainder + " base units");
  const text = parts.join("\n");
  return value < 0 ? (parts.length > 1 ? "-(" + text + ")" : "-" + text) : text;
}

export function reportProducts(orders, products) {
  const options = new Map();
  for (const order of orders) {
    for (const line of order.lines) options.set(line.product, line.name);
  }
  for (const p of products) options.set(p.id, p.name + " · " + p.code);
  return [...options].sort((a, b) => a[1].localeCompare(b[1]));
}
