import React from "react";
import { Download, Search } from "lucide-react";
import { distributionRows, formatQuantity } from "./distribution";

export default function DistributionReport({
  events,
  filters,
  username,
  products,
  reportUnits,
  query,
  search,
}) {
  const [exporting, setExporting] = React.useState(false);
  const [error, setError] = React.useState("");
  async function download() {
    setExporting(true);
    setError("");
    try {
      const { exportDistribution } = await import("./exportDistribution");
      await exportDistribution({
        rows,
        totalAmount,
        productCodes,
        username,
        scope,
        query,
        filters,
      });
    } catch {
      setError("Excel export failed. Check your connection and try again.");
    } finally {
      setExporting(false);
    }
  }
  const productCodes = new Map(products.map((p) => [p.id, p.code]));
  const unitSets =
    reportUnits ?? Object.fromEntries(products.map((p) => [p.id, p.units]));
  const rows = distributionRows(
    events,
    filters.product,
    unitSets,
    filters,
  ).filter((r) =>
    [
      r.name,
      productCodes.get(r.product),
      ...r.units.map((u) => u.unit),
      r.dist,
      username(r.dist),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const totalAmount = rows.reduce((sum, row) => sum + row.netAmount, 0);
  const { from, to, dist, owner, tm } = filters;
  const range =
    from && from === to
      ? from
      : from && to
        ? from + " – " + to
        : from
          ? "From " + from
          : to
            ? "Through " + to
            : "All dates";
  const scope = [
    range,
    dist && username(dist),
    tm && "TM · " + username(tm),
    owner && "MPO · " + username(owner),
    filters.product &&
      (rows[0]?.name ||
        productCodes.get(Number(filters.product)) ||
        "Medicine #" + filters.product),
  ]
    .filter(Boolean)
    .join("  /  ");
  return (
    <div className="card distribution">
      <div className="bar">
        <div>
          <h2>Delivered quantities</h2>
          <sub>{scope}</sub>
        </div>
        <div className="search">
          <Search />
          <input
            aria-label="Search distribution"
            placeholder="Search medicine or unit"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="primary"
          onClick={download}
          disabled={exporting || !rows.length}
        >
          <Download />
          {exporting ? "Exporting…" : "Export Excel"}
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <p className="distribution-note">
        Net quantity is delivered minus returned. The date range applies to each
        delivery and return on its own date.
      </p>
      <div
        className="scroll"
        tabIndex={0}
        role="region"
        aria-label="Distribution quantities"
      >
        <table aria-label="Distribution report">
          <thead>
            <tr>
              <th rowSpan={2} scope="col">
                Medicine
              </th>
              <th colSpan={3} scope="colgroup" className="sale-head">
                Sale
              </th>
              <th colSpan={3} scope="colgroup" className="foc-head">
                FOC
              </th>
              <th scope="col" rowSpan={2}>
                Total net qty
              </th>
              <th scope="col" rowSpan={2}>
                Net sale amount
                <br />
                (Ks)
              </th>
            </tr>
            <tr>
              {["sale", "FOC"].map((label) => (
                <React.Fragment key={label}>
                  <th scope="col">Delivered</th>
                  <th scope="col">Returned</th>
                  <th scope="col">Net {label}</th>
                </React.Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>
                  <strong>{r.name}</strong>
                  <sub>
                    {[productCodes.get(r.product), username(r.dist)]
                      .filter(Boolean)
                      .join(" · ")}
                  </sub>
                </td>

                {[r.sale, r.foc].map((qty, i) => (
                  <React.Fragment key={i}>
                    <td>
                      <span className="compact-label">
                        {i ? "FOC" : "Sale"} delivered
                      </span>
                      {formatQuantity(qty.delivered, r.units)}
                    </td>
                    <td>
                      <span className="compact-label">Returned</span>
                      {formatQuantity(qty.returned, r.units)}
                    </td>
                    <td className={i ? "foc-head" : "sale-head"}>
                      <span className="compact-label">
                        Net {i ? "FOC" : "sale"}
                      </span>
                      {formatQuantity(qty.net, r.units)}
                    </td>
                  </React.Fragment>
                ))}
                <td>
                  <span className="compact-label">Total net qty</span>
                  <b>{formatQuantity(r.sale.net + r.foc.net, r.units)}</b>
                </td>
                <td className="net-amount">
                  <span className="compact-label">Net sale amount (Ks)</span>
                  <b>{r.netAmount.toLocaleString("en-US")}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <p className="empty">No deliveries or returns match your filters.</p>
      )}
      {rows.length > 0 && (
        <div className="bar">
          <sub>
            Medicines: {new Set(rows.map((r) => r.product)).size} · Quantities
            are grouped by medicine and distributor, largest unit first.
          </sub>
        </div>
      )}
      <div className="bar distribution-total">
        <strong>Total net sale amount</strong>
        <strong>{totalAmount.toLocaleString("en-US")} Ks</strong>
      </div>
    </div>
  );
}
