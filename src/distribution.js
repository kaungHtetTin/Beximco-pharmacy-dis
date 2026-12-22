// Each event stores quantities in the same order as its immutable order lines.
export function distributionRows(events, product) {
  const groups = new Map();
  for (const { order, qtys, type } of events) {
    if (type !== "deliver" && type !== "return") continue;
    order.lines.forEach((line, i) => {
      const qty = Number(qtys[i] || 0);
      if (!qty || (product && String(line.product) !== String(product))) return;
      const key = JSON.stringify([line.product, line.unit, order.dist]);
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          product: line.product,
          name: line.name,
          unit: line.unit,
          dist: order.dist,
          sale: { delivered: 0, returned: 0, net: 0 },
          foc: { delivered: 0, returned: 0, net: 0 },
        });
      }
      const row = groups.get(key);
      const bucket = line.free ? row.foc : row.sale;
      if (type === "deliver") bucket.delivered += qty;
      else bucket.returned += qty;
      bucket.net = bucket.delivered - bucket.returned;
    });
  }
  return [...groups.values()].sort(
    (a, b) =>
      a.name.localeCompare(b.name) ||
      a.unit.localeCompare(b.unit) ||
      a.dist.localeCompare(b.dist),
  );
}

export function reportProducts(orders, products) {
  const options = new Map();
  for (const order of orders) {
    for (const line of order.lines) options.set(line.product, line.name);
  }
  for (const p of products) options.set(p.id, p.name + " · " + p.code);
  return [...options].sort((a, b) => a[1].localeCompare(b[1]));
}
