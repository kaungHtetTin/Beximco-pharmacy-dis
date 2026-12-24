import { performanceTree } from "./performance";
import React, { useState } from "react";
import { Download, ChevronRight, Pencil, ClipboardList } from "lucide-react";
import SearchInput from "./SearchInput";
import { summarizeKpi, visibleKpiTree } from "./kpi";

const amount = (value) => value.toLocaleString("en-US");

const metrics = [
  ["visits", "Visited"],
  ["shops", "Ordered shops"],
  ["noOrder", "No order"],
  ["calls", "Calls"],
  ["ordered", "Ordered"],
  ["sent", "Delivered"],
  ["back", "Returns"],
  ["netSales", "Net sales"],
];
function PerformanceValues({ node }) {
  return metrics.map(([key, label]) => (
    <span key={key}>
      <small>{label}</small>
      {amount(node[key])}
    </span>
  ));
}

function Branch({ node, expanded, onMpo, office, performance, root = false }) {
  const [open, setOpen] = useState(expanded ?? root);
  const { name, role, code, target, net, rate, children, count, unset } = node;
  const leaf = role === "MPO";
  const empty = !leaf && !children.length;
  const status = !target ? "Unset" : rate >= 100 ? "Achieved" : "In progress";
  return (
    <div className={"kpi-node level-" + role}>
      <button
        type="button"
        className="kpi-line"
        aria-expanded={leaf || empty ? undefined : open}
        disabled={empty}
        onClick={() => (leaf ? onMpo(node) : setOpen(!open))}
        title={
          leaf
            ? performance
              ? "View sales orders"
              : office
                ? "Set monthly target"
                : "View monthly orders"
            : undefined
        }
      >
        <span className="kpi-person">
          {leaf ? (
            office && !performance ? (
              <Pencil />
            ) : (
              <ClipboardList />
            )
          ) : (
            <ChevronRight
              className={empty ? "invisible" : open ? "rotate-90" : ""}
            />
          )}
          <span>
            <b>{name}</b>
            <sub>
              {code && role + " · " + code}
              {!leaf &&
                (code ? " · " : "") + count + " MPO" + (count === 1 ? "" : "s")}
              {!performance && unset > 0 && " · " + unset + " unset"}
            </sub>
          </span>
        </span>
        {performance ? (
          <PerformanceValues node={node} />
        ) : (
          <>
            <span>
              <small>Target</small>
              {target ? amount(target) : "Unset"}
            </span>
            <span>
              <small>Net sales</small>
              {amount(net)}
            </span>
            <span>
              <small>Remaining</small>
              {target ? amount(Math.max(0, target - net)) : "—"}
            </span>
            <span className="kpi-rate">
              <small>Achievement</small>
              {rate == null ? "—" : rate + "%"}
              {target > 0 && (
                <progress
                  aria-label={name + " achievement"}
                  max="100"
                  value={Math.min(100, Math.max(0, rate))}
                />
              )}
            </span>
            <span className="kpi-status">{status}</span>
          </>
        )}
      </button>
      {performance &&
        !leaf &&
        (open || empty) &&
        node.own &&
        (node.own.visits > 0 || node.own.calls > 0) && (
          <div className="personal-activity">
            {role} personal activity · {node.own.visits} visited ·{" "}
            {node.own.calls} doctor calls
          </div>
        )}
      {!leaf &&
        open &&
        children.map((child) => (
          <Branch
            key={child.code}
            node={child}
            expanded={expanded}
            performance={performance}
            office={office}
            onMpo={onMpo}
          />
        ))}
    </div>
  );
}

export default function KpiTree({
  viewer,
  period,
  performance,
  users,
  rows,
  filters,
  query,
  search,
  onMpo,
}) {
  const office = viewer.role === "Office";
  const { tree, total } = performance
    ? performanceTree(viewer, users, rows, filters, query)
    : { tree: visibleKpiTree(viewer, users, rows, filters, query) };
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const { exportHierarchy } = await import("./exportHierarchy");
      await exportHierarchy({
        tree,
        period,
        filters,
        query,
        metrics: performance ? metrics : null,
        company: office ? (performance ? total : summarizeKpi(rows)) : null,
      });
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  const [all, setAll] = useState(null);
  const filterKey = JSON.stringify([
    filters.rsm,
    filters.tm,
    filters.owner,
    query,
  ]);
  const auto = !!(query.trim() || filters.rsm || filters.tm || filters.owner);
  const expanded = all?.filterKey === filterKey ? all.value : auto || undefined;
  return (
    <section
      className={"card kpi-tree" + (performance ? " performance-tree" : "")}
    >
      <div className="bar">
        <SearchInput
          placeholder={
            viewer.role === "TM" ? "Search TM or MPO" : "Search RSM, TM or MPO"
          }
          value={query}
          onChange={search}
        />
        <div className="actions">
          {[true, false].map((value) => (
            <button
              key={String(value)}
              type="button"
              onClick={() =>
                setAll({ filterKey, value, seq: (all?.seq || 0) + 1 })
              }
            >
              {value ? "Expand all" : "Collapse all"}
            </button>
          ))}
          <button
            type="button"
            disabled={busy || !tree.length}
            onClick={download}
          >
            <Download />
            {busy ? "Exporting…" : "Export Excel"}
          </button>
        </div>
      </div>
      {failed && (
        <p role="alert" className="error">
          Excel export failed. Please try again.
        </p>
      )}
      {performance && (
        <p className="perf-note">
          Amounts in Ks. Shop counts are unique per person. Team totals include
          manager visits and calls. Search narrows the list only.
        </p>
      )}
      <div className="kpi-line kpi-head">
        <span>Sales team</span>
        {performance ? (
          metrics.map(([key, label]) => <span key={key}>{label}</span>)
        ) : (
          <>
            <span>Target (Ks)</span>
            <span>Net sales (Ks)</span>
            <span>Remaining (Ks)</span>
            <span>Achievement</span>
            <span>Status</span>
          </>
        )}
      </div>
      {performance && office && (
        <div className="kpi-line perf-total">
          <b>
            {" "}
            {filters.owner || filters.tm || filters.rsm
              ? "Filtered total"
              : "Company total"}
          </b>
          <PerformanceValues node={total} />
        </div>
      )}
      <div key={filterKey + "-" + all?.seq}>
        {tree.map((node) => (
          <Branch
            root={!office}
            node={node}
            key={node.code}
            expanded={expanded}
            performance={performance}
            office={office}
            onMpo={onMpo}
          />
        ))}
        {!tree.length && <p className="empty">No records to show</p>}
      </div>
    </section>
  );
}
