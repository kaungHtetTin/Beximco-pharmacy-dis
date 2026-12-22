// Each event stores quantities in the same order as its immutable order lines.
export function distributionRows(events, product, unitSets = {}) {
  const groups = new Map();
  for (const { order, qtys, type } of events) {
    if (type !== "deliver" && type !== "return") continue;
    order.lines.forEach((line, i) => {
      const qty = Number(qtys[i] || 0);
      if (!qty || (product && String(line.product) !== String(product))) return;
      const key = JSON.stringify([line.product, order.dist]);
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          product: line.product,
          name: line.name,
          units: [...(unitSets[line.product] || [])],
          dist: order.dist,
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
  const text = parts.join(" . ");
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
