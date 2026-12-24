import React, { useState } from "react";
import { ChevronRight, Pencil, ClipboardList } from "lucide-react";
import SearchInput from "./SearchInput";
import { visibleKpiTree } from "./kpi";

const amount = (value) => value.toLocaleString("en-US");

function Branch({ node, expanded, onMpo, office, root = false }) {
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
            ? office
              ? "Set monthly target"
              : "View monthly orders"
            : undefined
        }
      >
        <span className="kpi-person">
          {leaf ? (
            office ? (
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
              {unset > 0 && " · " + unset + " unset"}
            </sub>
          </span>
        </span>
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
      </button>
      {!leaf &&
        open &&
        children.map((child) => (
          <Branch
            key={child.code}
            node={child}
            expanded={expanded}
            office={office}
            onMpo={onMpo}
          />
        ))}
    </div>
  );
}

export default function KpiTree({
  viewer,
  users,
  rows,
  filters,
  query,
  search,
  onMpo,
}) {
  const office = viewer.role === "Office";
  const tree = visibleKpiTree(viewer, users, rows, filters, query);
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
    <section className="card kpi-tree">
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
        </div>
      </div>
      <div className="kpi-line kpi-head">
        <span>Sales team</span>
        <span>Target (Ks)</span>
        <span>Net sales (Ks)</span>
        <span>Remaining (Ks)</span>
        <span>Achievement</span>
        <span>Status</span>
      </div>
      <div key={filterKey + "-" + all?.seq}>
        {tree.map((node) => (
          <Branch
            root={!office}
            node={node}
            key={node.code}
            expanded={expanded}
            office={office}
            onMpo={onMpo}
          />
        ))}
        {!tree.length && <p className="empty">No records to show</p>}
      </div>
    </section>
  );
}
