import KpiTree from "./KpiTree";
import { monthlyKpis, regionKpi, teamKpi, summarizeKpi } from "./kpi";
import Branding, { applyIcons, useIcons } from "./Branding";
import SearchInput from "./SearchInput";
import DistributionReport from "./DistributionReport";
import { reportProducts } from "./distribution";
import {
  Locations,
  RepPosition,
  devicePosition,
  mpoDistance,
} from "./Locations";
import PasswordField from "./PasswordField";
import { Avatar, ProfileFields } from "./Profile";
import SearchSelect from "./SearchSelect";
import React, { useState as state, useEffect as effect } from "react";
import { createRoot } from "react-dom/client";
import {
  Download,
  Image as ImageIcon,
  Moon,
  Sun,
  KeyRound,
  LayoutDashboard,
  ShoppingBag,
  Pill,
  Users,
  MapPin,
  Stethoscope,
  PackageOpen,
  Target,
  ChartNoAxesColumn,
  Contact,
  Hospital,
  Bell,
  PanelLeft,
  ChevronRight,
  SlidersHorizontal,
  Plus,
  ArrowRight,
  CalendarDays,
  Truck,
  Undo2,
  X,
  LogOut,
  Check,
  Trash2,
  Navigation,
  ChevronsUpDown,
  ChevronDown,
  ArrowUpRight,
  ClipboardList,
  PackageCheck,
  Boxes,
  Store,
} from "lucide-react";
import "./style.css";
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
const money = (n) => Number(n || 0).toLocaleString("en-US"),
  sum = (a, fn) => a.reduce((s, r) => s + Number(fn(r)), 0);
const day = (offset = 0) =>
    new Date(Date.now() + 23400000 + offset * 86400000)
      .toISOString()
      .slice(0, 10),
  today = day(),
  month = today.slice(0, 7);
const dateLabel = (d) =>
  new Date(d.slice(0, 10) + "T12:00").toLocaleDateString("en-GB", {
    month: "short",
    day: "numeric",
  });
const orderId = (r) => "ORD-" + String(r.id).padStart(4, "0");
const icons = {
  Overview: LayoutDashboard,
  Orders: ShoppingBag,
  Products: Pill,
  Customers: Store,
  Doctors: Contact,
  Visits: MapPin,
  Calls: Stethoscope,
  Samples: PackageOpen,
  DistributionReport: Truck,
  Performance: ChartNoAxesColumn,
  Targets: Target,
  Users: Users,
  Specialities: Stethoscope,
};
const customerTypes = ["Pharmacy", "Clinic", "Hospital"];
const fieldPages = ["Customers", "Doctors", "Visits", "Calls"];
const names = {
  Overview: "Overview",
  Orders: "Sales orders",
  Products: "Medicines",
  Customers: "Customers",
  Doctors: "Doctors",
  Visits: "Visit reports",
  Calls: "Doctor calls",
  Samples: "Sample receipts",
  DistributionReport: "Distribution report",
  Performance: "Performance",
  Targets: "Monthly KPI",
  Users: "User management",
  Specialities: "Specialities",
};
const roles = {
  HQ: "Office",
  "Y-110": "TM",
  "Y-111": "MPO",
  GHI: "Distributor",
};
const colors = ["#2469ed", "#f5a629", "#0ab499", "#9daec6"];
const group = (r) =>
  r.status === "Delivered"
    ? 0
    : r.status === "Cancelled"
      ? 3
      : r.status.includes("returned")
        ? 2
        : 1;
const events = (orders) =>
  orders.flatMap((o) => o.events.map((e) => ({ ...e, order: o })));
const value = (ev, type) =>
  sum(
    ev.filter((e) => e.type === type),
    (e) => e.amount,
  );
const total = (orders) =>
  sum(
    orders.filter((r) => r.status !== "Cancelled"),
    (r) => r.total,
  );
const within = (d, f) =>
  (!f.from || d.slice(0, 10) >= f.from) && (!f.to || d.slice(0, 10) <= f.to);
async function api(action, data = {}) {
  let r = await fetch(
    action === "Branding" ? "/branding.php" : "/api.php?route=" + action,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-App": "MedRoute" },
      body: JSON.stringify({ ...data, action }),
    },
  );
  let x = await r.json();
  if (x.error) throw Error(x.error);
  return x;
}
function ThemeToggle() {
  const [dark, setDark] = state(
    () => document.documentElement.dataset.theme === "dark",
  );
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      className="bare mode-toggle"
      type="button"
      title={label}
      aria-label={label}
      onClick={() => {
        const theme = dark ? "light" : "dark";
        document.documentElement.dataset.theme = theme;
        document.querySelector('meta[name="theme-color"]').content = dark
          ? "#155fea"
          : "#152236";
        setDark(!dark);
        localStorage.setItem("beximco-theme", theme);
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}

function Logo() {
  const icons = useIcons();
  return (
    <div className="logo">
      <img src={icons[192] || "/icon192.png"} alt="" />
      Beximco Pharma
    </div>
  );
}
function App() {
  const [data, set] = state(),
    [error, err] = state(""),
    [busy, wait] = state(false);
  async function load(action = "state", d = {}) {
    try {
      let x = await api(action, d);
      if (x.demo && !x.me && action === "state" && !sessionStorage.out)
        x = await api("login", { code: "HQ", demo: true });
      if (!x.me && !x.demo) sessionStorage.out = "1";
      set(x);
      err("");
    } catch (e) {
      err(e.message);
    }
  }
  effect(() => {
    load();
    const id = setInterval(() => {
      if (!document.hidden && !sessionStorage.out) load();
    }, 30000);
    return () => clearInterval(id);
  }, []);
  async function login(d) {
    delete sessionStorage.out;
    wait(true);
    await load("login", d);
    wait(false);
  }
  if (!data && !error)
    return (
      <main className="login">
        <Logo />
      </main>
    );
  if (!data || !data.me)
    return (
      <main className="login">
        <ThemeToggle />
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            const { code, password, remember } = Object.fromEntries(
              new FormData(e.target),
            );
            login({ code: code.trim(), password, remember: remember === "on" });
          }}
        >
          <Logo />
          <h1>Sign in</h1>
          <label>
            Account code
            <input name="code" autoComplete="username" required />
          </label>
          <PasswordField
            label="Password"
            name="password"
            autoComplete="current-password"
            required
          />
          <label className="check" style={{ gap: 8, cursor: "pointer" }}>
            <input type="checkbox" name="remember" />
            Remember Me (30 days)
          </label>
          <button className="primary" disabled={busy}>
            Sign in
          </button>
          {error && <p className="error">{error}</p>}
          {data?.demo && (
            <>
              <small>Demo accounts</small>
              {Object.entries(roles).map(([code, r]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => login({ code, demo: true })}
                >
                  {r}
                </button>
              ))}
            </>
          )}
        </form>
      </main>
    );
  return (
    <Workspace
      key={data.me.code}
      {...data}
      refresh={load}
      error={error}
      login={login}
      logout={() => {
        sessionStorage.out = "1";
        load("logout");
      }}
    />
  );
}
function Workspace({
  me,
  users,
  rows,
  monthly,
  specialities = [],
  specialityVersion,
  demo,
  refresh,
  login,
  logout,
  error,
}) {
  const office = me.role === "Office",
    rep = me.role === "MPO",
    dist = me.role === "Distributor",
    rsm = me.role === "RSM",
    tm = me.role === "TM";
  const [page, setPage] = state(dist ? "Orders" : "Overview"),
    [nav, toggle] = state(false),
    [panel, open] = state(null),
    [f, filter] = state({}),
    [q, search] = state(""),
    [notice, msg] = state(""),
    [pg, paginate] = state(0),
    [read, mark] = state(localStorage["read" + me.code] || "");
  const list = (k) => rows.filter((r) => r.kind === k);
  const groups = dist
    ? { Distribution: ["Orders", "Products"], Reports: ["DistributionReport"] }
    : {
        Workspace: ["Overview", "Orders", "Products", "Customers", "Doctors"],
        "Field activity": ["Visits", "Calls", "Samples"],
        Reports: ["Performance", "Targets", "DistributionReport"],
        ...(office ? { Administration: ["Users", "Specialities"] } : {}),
      };
  function go(k, filters = {}) {
    setPage(k);
    filter(filters);
    search("");
    open(null);
    paginate(0);
    if (innerWidth < 850) toggle(false);
    window.scrollTo(0, 0);
  }
  const reps = users.filter((u) => u.role === "MPO"),
    username = (c) => users.find((u) => u.code === c)?.name || c;
  const regionOf = new Map(
    users.filter((u) => u.role === "TM").map((u) => [u.code, u.rsm]),
  );
  const inRegion = (u) =>
    !f.rsm ||
    (u &&
      (u.code === f.rsm || u.rsm === f.rsm || regionOf.get(u.tm) === f.rsm));
  const matches = (r) =>
    (!f.rsm || inRegion(users.find((u) => u.code === r.owner))) &&
    (!f.owner || r.owner === f.owner) &&
    (!f.dist || r.dist === f.dist) &&
    (!f.status || r.status === f.status) &&
    (!f.payment || r.payment === f.payment) &&
    (!f.tm ||
      r.owner === f.tm ||
      users.find((u) => u.code === r.owner)?.tm === f.tm) &&
    (!f.product ||
      r.id == f.product ||
      r.lines?.some((x) => x.product == f.product));
  const defaultDates =
    page === "Overview"
      ? { from: day(-6), to: today }
      : page === "Performance"
        ? { from: today, to: today }
        : {};
  const period = { ...defaultDates, ...f };
  const filterCount = Object.entries(f).filter(
    ([key, value]) => value && value !== defaultDates[key],
  ).length;
  const filterButton = React.useRef(null);
  const orders = list("Orders").filter(matches),
    range = orders.filter((r) => within(r.created, period)),
    ev = events(orders).filter((e) => within(e.at, period));
  const alerts = events(list("Orders")).sort((a, b) =>
    b.at.localeCompare(a.at),
  );
  const kpiMonth = f.month || month;
  const kpiRows = monthlyKpis(reps, list("Targets"), monthly, kpiMonth);
  const performance = page === "Performance" && (office || tm || rsm);
  const people = performance
    ? [...kpiRows, ...users.filter((u) => u.role === "TM" || u.role === "RSM")]
    : kpiRows;
  const stats = people
    .filter(
      (r) =>
        inRegion(r) &&
        (!f.owner || r.code === f.owner) &&
        (!f.tm || r.tm === f.tm || r.code === f.tm),
    )
    .map((u) => {
      let by = (r) => r.owner === u.code,
        os = range.filter(by).filter((r) => r.status !== "Cancelled"),
        vs = list("Visits").filter((r) => by(r) && within(r.created, period)),
        es = ev.filter((e) => by(e.order));
      return {
        ...u,
        visits: new Set(
          [...os.filter((r) => r.logVisit === undefined), ...vs].map(
            (r) => r.customerId,
          ),
        ).size,
        noOrder: new Set(
          vs
            .filter((v) => !os.some((o) => o.customerId === v.customerId))
            .map((v) => v.customerId),
        ).size,
        shops: new Set(os.map((r) => r.customerId)).size,
        calls: list("Calls").filter((r) => by(r) && within(r.created, period))
          .length,
        ordered: total(os),
        sent: value(es, "deliver"),
        back: value(es, "return"),
      };
    });
  let data =
    page === "Specialities"
      ? specialities.map((name) => ({
          name,
          previous: name,
          version: specialityVersion,
        }))
      : page === "Users"
        ? users
        : page === "Targets" || page === "Performance"
          ? stats
          : page === "Orders"
            ? range
            : list(page).filter(
                (r) => matches(r) && within(r.date || r.created, period),
              );
  if (page === "Customers") {
    data = data.filter(
      (r) =>
        (!f.customerType || r.type === f.customerType) &&
        (!f.speciality || r.speciality === f.speciality),
    );
  }
  data = data.filter((r) =>
    [
      r.code,
      r.name,
      r.owner,
      r.role,
      r.clinic,
      r.source,
      r.id && orderId(r),
      r.address,
      r.phone,
      r.rep,
      r.contact,
      r.doctorName,
      r.speciality,
      r.items?.map((i) => i.name).join(" "),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  const canExportList =
    page === "Products" ||
    page === "Orders" ||
    (!dist && (page === "Samples" || fieldPages.includes(page)));
  const add = (k, d = {}) => open({ kind: k, d }),
    detail = (r) => open({ kind: "Detail", d: r });
  function showProfileSettings() {
    if (innerWidth <= 850) toggle(false);
    add("Profile", { name: me.name, phone: me.phone || "" });
  }
  const create = office
    ? ["Products", "Users", "Specialities", "Targets"]
    : rep
      ? [...fieldPages, "Samples", "Orders"]
      : tm || rsm
        ? fieldPages
        : [];
  const action = page === "Overview" && rep ? "Orders" : page;
  const label = {
    Orders: "New order",
    Products: "Add medicine",
    Customers: "Add customer",
    Doctors: "Add doctor",
    Calls: "Log call",
    Visits: "Log visit",
    Samples: "Record receipt",
    Users: "Add user",
    Specialities: "Add speciality",
    Targets: "Set target",
  };
  const opts = (k) =>
    users
      .filter(
        (u) => u.role === k && (u.active || page === "DistributionReport"),
      )
      .map((u) => [u.code, u.name + " · " + u.code]);
  const context = {
    me,
    specialities,
    users,
    list,
    office,
    rep,
    dist,
    tm,
    rsm,
    opts,
    username,
    add,
    go,
    detail,
    refresh,
    f,
    period,
    filter,
    open,
    done: async (text) => {
      open(null);
      await refresh();
      msg(text);
      setTimeout(() => msg(""), 3200);
    },
  };
  const displayRange =
    period.from && period.to
      ? (period.from === period.to
          ? dateLabel(period.from)
          : dateLabel(period.from) + " – " + dateLabel(period.to)) +
        ", " +
        period.to.slice(0, 4)
      : "All dates";
  return (
    <div className={"shell " + (nav ? "toggle" : "")}>
      {nav && <div className="shade mobile" onClick={() => toggle(false)} />}
      <aside>
        <Logo />
        <nav>
          {Object.entries(groups).map(([g, items]) => (
            <section key={g}>
              <small>{g}</small>
              {items.map((k) => {
                const Icon = icons[k];
                return (
                  <button
                    key={k}
                    className={k === page ? "active" : ""}
                    onClick={() => go(k)}
                  >
                    <Icon />
                    {names[k]}
                  </button>
                );
              })}
              {office && g === "Administration" && (
                <button
                  onClick={() => {
                    if (innerWidth <= 850) toggle(false);
                    add("Branding");
                  }}
                >
                  <ImageIcon /> App icons
                </button>
              )}
            </section>
          ))}
        </nav>
        {demo && (
          <label className="demo">
            Demo workspace
            <select
              aria-label="Demo role"
              value={Object.keys(roles).includes(me.code) ? me.code : ""}
              onChange={(e) => login({ code: e.target.value, demo: true })}
            >
              <option disabled value="">
                Switch role
              </option>
              {Object.entries(roles).map(([c, r]) => (
                <option value={c} key={c}>
                  {r}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="account-row">
          <button
            className="profile"
            onClick={showProfileSettings}
            title="My profile"
            aria-label="My profile"
          >
            <Avatar {...me} />
            <span>
              {me.name}
              <sub>
                {me.role === "Office"
                  ? "Company Office"
                  : me.role + " · " + me.code}
              </sub>
            </span>
          </button>
          <button
            className="bare"
            title="Sign out"
            aria-label="Sign out"
            onClick={logout}
          >
            <LogOut />
          </button>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="bare"
            aria-label="Menu"
            onClick={() => toggle(!nav)}
          >
            <PanelLeft />
          </button>
          <span className="crumb">
            {office ? "Company Office" : me.role} <ChevronRight />
          </span>
          <strong>{names[page]}</strong>
          <div className="grow" />
          <ThemeToggle />
          {!dist && (
            <button
              className="bare bell"
              aria-label="Notifications"
              onClick={() => {
                add("Notifications");
                mark((localStorage["read" + me.code] = alerts[0]?.at || ""));
              }}
            >
              <Bell />
              {alerts[0]?.at > read && <i />}
            </button>
          )}
          <button
            className="bare account-avatar"
            onClick={showProfileSettings}
            aria-label="Open profile"
            title="My profile"
          >
            <Avatar {...me} />
          </button>
        </header>
        <article>
          <div className="title">
            <h1>{page === "Overview" ? "Sales overview" : names[page]}</h1>
            <div className="actions">
              {["Overview", "Performance", "Targets"].includes(page) && (
                <button onClick={() => add("Filters")}>
                  <CalendarDays />
                  {page === "Targets" ? f.month || month : displayRange}
                  <ChevronDown size={14} />
                </button>
              )}
              {page === "Users" ? (
                <button
                  onClick={() =>
                    open({
                      kind: "Profile",
                      passwordOnly: true,
                      d: { name: me.name, phone: me.phone || "" },
                    })
                  }
                >
                  <KeyRound /> Change my password
                </button>
              ) : (
                page !== "Specialities" && (
                  <div className="filter-controls">
                    <button ref={filterButton} onClick={() => add("Filters")}>
                      <SlidersHorizontal />
                      Filters
                      {filterCount > 0 && (
                        <span className="filter-count">{filterCount}</span>
                      )}
                    </button>
                    {filterCount > 0 && (
                      <button
                        type="button"
                        aria-label="Clear all filters"
                        title="Clear all filters"
                        onClick={() => {
                          filter({});
                          paginate(0);
                          filterButton.current.focus();
                        }}
                      >
                        <X />
                      </button>
                    )}
                  </div>
                )
              )}
              {create.includes(action) && (
                <button
                  className="primary"
                  onClick={() =>
                    add(
                      action,
                      action === "Targets"
                        ? { month: kpiMonth }
                        : action === "Specialities"
                          ? { version: specialityVersion }
                          : {},
                    )
                  }
                >
                  <Plus />
                  {label[action]}
                </button>
              )}
            </div>
          </div>
          {error && <p className="error">{error}</p>}
          {office && ["Overview", "Targets"].includes(page) && (
            <KpiSummary
              summary={summarizeKpi(kpiRows)}
              month={kpiMonth}
              open={page === "Overview" ? () => go("Targets") : null}
            />
          )}
          {page === "Overview" && (tm || rsm) && (
            <KpiSummary
              summary={
                tm ? teamKpi(kpiRows, me) : regionKpi(kpiRows, me, users)
              }
              month={kpiMonth}
              open={() => go("Targets")}
            />
          )}
          {page === "Overview" ? (
            <Dashboard {...{ ev, range, stats, period, go, detail, rep }} />
          ) : performance || ((office || rsm || tm) && page === "Targets") ? (
            <KpiTree
              viewer={me}
              users={users}
              key={page}
              performance={performance}
              period={performance ? period : { month: kpiMonth }}
              rows={performance ? stats : kpiRows}
              filters={f}
              query={q}
              search={search}
              onMpo={
                performance
                  ? (r) =>
                      go("Orders", {
                        owner: r.code,
                        from: period.from,
                        to: period.to,
                      })
                  : office
                    ? (r) => add("Targets", { ...r, owner: r.code })
                    : (r) => go("Orders", monthlyOrders(r))
              }
            />
          ) : page === "DistributionReport" ? (
            <DistributionReport
              events={events(orders)}
              filters={f}
              username={username}
              products={list("Products")}
              query={q}
              search={search}
            />
          ) : (
            <div className="card">
              <div className={canExportList ? "bar activity-tools" : "bar"}>
                <SearchInput
                  placeholder={"Search " + names[page].toLowerCase()}
                  value={q}
                  onChange={(text) => {
                    search(text);
                    paginate(0);
                  }}
                />
                <span>{data.length} records</span>
                {canExportList && (
                  <ActivityExport
                    key={page}
                    page={page}
                    rows={data}
                    products={
                      page === "Products" ? list("Products") : undefined
                    }
                    role={me.role}
                    filters={f}
                    query={q}
                    username={username}
                  />
                )}
              </div>
              <Table
                {...{ page, detail, go, add, office, me, username }}
                data={data.slice(pg * 15, pg * 15 + 15)}
              />
              {data.length > 15 && (
                <div className="bar">
                  <button disabled={!pg} onClick={() => paginate(pg - 1)}>
                    Previous
                  </button>
                  <span>
                    {pg + 1} / {Math.ceil(data.length / 15)}
                  </span>
                  <button
                    disabled={(pg + 1) * 15 >= data.length}
                    onClick={() => paginate(pg + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </article>
      </main>
      {notice && (
        <div className="toast">
          <Check />
          {notice}
        </div>
      )}
      {panel && (
        <RecordPanel
          key={panel.kind + (panel.d?.id ?? "")}
          {...context}
          {...panel}
          page={page}
          alerts={alerts}
          resetPage={() => paginate(0)}
        />
      )}
    </div>
  );
}
function ActivityExport(props) {
  const [busy, setBusy] = state(false);
  const [failed, setFailed] = state(false);
  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const { exportActivity } = await import("./exportActivity");
      await exportActivity({ ...props, orderId, distance: mpoDistance });
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        disabled={busy || !props.rows.length}
        onClick={download}
      >
        <Download />
        {busy ? "Exporting…" : "Export Excel"}
      </button>
      {failed && (
        <span role="alert" className="error">
          Excel export failed. Please try again.
        </span>
      )}
    </>
  );
}
function Status({ r }) {
  return <span className={"badge b" + group(r)}>{r.status}</span>;
}
function monthlyOrders(row) {
  const [year, month] = row.month.split("-").map(Number);
  return {
    owner: row.code,
    from: row.month + "-01",
    to: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10),
  };
}
const remainingDelivery = (line) => line.qty - line.delivered - line.cancelled;
function canDeliver(order) {
  return (
    order.status !== "Cancelled" &&
    order.lines.some((line) => remainingDelivery(line) > 0)
  );
}
function DeliverAllButton({ order, add, compact }) {
  return (
    <button
      type="button"
      className={compact ? "bare link" : "primary"}
      onClick={(event) => {
        event.stopPropagation();
        add("deliver", {
          ...order,
          qtys: order.lines.map(remainingDelivery),
          close: false,
          deliverAll: true,
        });
      }}
    >
      <Truck /> Delivered All
    </button>
  );
}
function Table({
  data,
  page,
  detail,
  go,
  add,
  office,
  me,
  username = (x) => x,
}) {
  const distributorOrders = page === "Orders" && me?.role === "Distributor";
  const showDistance =
    me &&
    me.role !== "Distributor" &&
    ["Orders", "Visits", "Calls"].includes(page);
  let columns = {
    Orders: [
      "Order ID",
      "Customer",
      "MPO",
      distributorOrders ? "Delivery" : "Distributor",
      "Amount (Ks)",
      "Status",
      "Order date",
    ],
    Products: [
      "Code",
      "Medicine",
      "Distributor",
      "Units & prices (Ks)",
      "FOC tiers",
      "Status",
    ],
    Specialities: ["Speciality name"],
    Users: ["Code", "Name", "Role", "Reports to", "Status"],
    Targets: [
      "MPO",
      "Target (Ks)",
      "Net sales",
      "Remaining",
      "Achievement",
      "Status",
    ],
    Performance: [
      "MPO",
      "Visited",
      "Ordered shops",
      "No order",
      "Calls",
      "Ordered (Ks)",
      "Delivered",
      "Returns",
      "Net sales",
    ],
    Visits: ["Customer", "Recorded by", "Visit time", "Order", "Notes"],
    Calls: [
      "Doctor",
      "Clinic",
      "Recorded by",
      "Promoted",
      "Samples",
      "Visit time",
    ],
    Samples: ["Received", "MPO", "From", "Samples"],
    Customers: [
      "Customer",
      "Type",
      "Owner / Doctor",
      "Speciality",
      "Phone",
      "Address",
      "Recorded by",
    ],
    Doctors: ["Doctor", "Speciality", "Clinic", "Recorded by"],
  }[page];
  if (showDistance)
    columns.push(page === "Orders" ? "MPO distance" : "Distance");
  return (
    <div className="scroll">
      <table data-list={page}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
            <th />
          </tr>
        </thead>
        <tbody>
          {data.map((r) => {
            let items = r.items
                ?.map((i) => i.name + " × " + i.qty + " " + i.unit)
                .join(", "),
              active = r.active ? "Active" : "Inactive",
              values;
            switch (page) {
              case "Orders":
                values = [
                  <b className="link">{orderId(r)}</b>,
                  <strong>{r.name}</strong>,
                  r.owner,
                  distributorOrders ? (
                    canDeliver(r) ? (
                      <DeliverAllButton order={r} add={add} compact />
                    ) : null
                  ) : (
                    r.dist
                  ),
                  money(r.total),
                  <Status r={r} />,
                  dateLabel(r.created) + ", " + r.created.slice(0, 4),
                ];
                break;
              case "Products":
                values = [
                  r.code,
                  r.name,
                  r.dist,
                  r.units
                    .map((u) => u.unit + " · " + money(u.price))
                    .join(" / "),
                  r.tiers.length,
                  active,
                ];
                break;
              case "Specialities":
                values = [r.name];
                break;
              case "Users":
                values = [r.code, r.name, r.role, r.rsm || r.tm, active];
                break;
              case "Targets":
                values = [
                  r.name,
                  r.target ? money(r.target) : "Unset",
                  money(r.net),
                  r.target ? money(Math.max(0, r.target - r.net)) : "—",
                  r.target ? r.rate + "%" : "—",
                  r.target
                    ? r.rate >= 100
                      ? "Achieved"
                      : "In progress"
                    : "Unset",
                ];
                break;
              case "Performance":
                values = [
                  r.name,
                  r.visits,
                  r.shops,
                  r.noOrder,
                  r.calls,
                  ...[r.ordered, r.sent, r.back, r.sent - r.back].map(money),
                ];
                break;
              case "Visits":
                values = [
                  r.name,
                  r.owner,
                  r.created,
                  r.orderId ? orderId({ id: r.orderId }) : "—",
                  r.note,
                ];
                break;
              case "Calls":
                values = [
                  r.name,
                  r.clinic,
                  r.owner,
                  r.promoted.join(", "),
                  items,
                  r.created,
                ];
                break;
              case "Samples":
                values = [r.date, r.owner, r.source, items];
                break;
              case "Customers":
                values = [
                  r.name,
                  r.type,
                  (r.type === "Pharmacy" ? r.contact : r.doctorName) || "—",
                  r.speciality || "—",
                  r.phone,
                  r.address,
                  r.owner,
                ];
                break;
              case "Doctors":
                values = [r.name, r.speciality, r.clinic, r.owner];
            }
            if (showDistance) values.push(mpoDistance(r));
            function click() {
              if (page === "Targets") go("Orders", monthlyOrders(r));
              else if (page === "Performance") go("Orders", { owner: r.code });
              else if (page === "Specialities") add(page, r);
              else if (page === "Users")
                r.code === me.code
                  ? add("Profile", { name: me.name, phone: me.phone || "" })
                  : add(page, { ...r, editing: true });
              else detail(r);
            }
            return (
              <tr
                key={r.id || r.code || r.name}
                tabIndex={0}
                onKeyDown={(e) =>
                  e.target === e.currentTarget && e.key === "Enter" && click()
                }
                onClick={click}
              >
                {values.map((v, i) => (
                  <td key={i}>{v ?? "—"}</td>
                ))}
                <td>
                  <ChevronRight />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!data.length && <p className="empty">No records to show</p>}
    </div>
  );
}
function KpiSummary({ summary, month, open }) {
  const { manager, count, unset, target, net, rate } = summary;
  const scope =
    manager?.role === "RSM" ? "Regional" : manager ? "Team" : "Company";
  return (
    <section className="card team-kpi">
      <div className="between">
        <div>
          <h2>
            {manager ? scope + " KPI · " + manager.name : "Company monthly KPI"}
          </h2>
          <sub>
            {new Date(month + "-01T00:00:00").toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}{" "}
            · All {count} {count === 1 ? "MPO" : "MPOs"}
            {manager && " · " + manager.code}
          </sub>
        </div>
        {open && (
          <button className="bare link" onClick={open}>
            Monthly KPI <ChevronRight />
          </button>
        )}
      </div>
      <div className="team-values">
        <div>
          {scope} target
          <strong>{target ? money(target) + " Ks" : "Unset"}</strong>
        </div>
        <div>
          Net sales<strong>{money(net)} Ks</strong>
        </div>
        <div>
          Remaining
          <strong>
            {target ? money(Math.max(0, target - net)) + " Ks" : "—"}
          </strong>
        </div>
        <div>
          Achievement<strong>{rate == null ? "—" : rate + "%"}</strong>
        </div>
      </div>
      {target > 0 && (
        <progress
          aria-label={scope + " target progress"}
          max="100"
          value={Math.min(100, Math.max(0, rate))}
        />
      )}
      {unset > 0 && (
        <sub>
          {unset} of {count} MPOs have no target. Net sales include all MPOs.
        </sub>
      )}
      {!count && <sub>No MPOs assigned.</sub>}
    </section>
  );
}
function Dashboard({ ev, range, period, go, detail, stats, rep }) {
  let to = period.to || today,
    from =
      period.from ||
      [
        ...range.map((o) => o.created.slice(0, 10)),
        ...ev.map((e) => e.at.slice(0, 10)),
        to,
      ].sort()[0],
    days = Math.max(
      1,
      Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1,
    );
  let bins = Math.min(14, days),
    points = Array.from({ length: bins }, (_, i) => {
      let d = new Date(
          Date.parse(from) + Math.ceil((i * days) / bins) * 86400000,
        )
          .toISOString()
          .slice(0, 10),
        end = new Date(
          Date.parse(from) + Math.ceil(((i + 1) * days) / bins) * 86400000,
        )
          .toISOString()
          .slice(0, 10);
      return {
        d,
        v: total(range.filter((r) => r.created >= d && r.created < end)),
        w: value(
          ev.filter((e) => e.at >= d && e.at < end),
          "deliver",
        ),
      };
    });
  let max = Math.max(1, ...points.flatMap((p) => [p.v, p.w])),
    step = 10 ** Math.floor(Math.log10(max / 4)),
    limit = Math.ceil(max / (4 * step)) * 4 * step;
  const x = (i) => (bins === 1 ? 300 : (i * 600) / (bins - 1)),
    y = (n) => 170 - (n / limit) * 162;
  function path(k) {
    return points
      .map((p, i) =>
        i
          ? "C" +
            (x(i - 1) + x(i)) / 2 +
            " " +
            y(points[i - 1][k]) +
            " " +
            (x(i - 1) + x(i)) / 2 +
            " " +
            y(p[k]) +
            " " +
            x(i) +
            " " +
            y(p[k])
          : "M" + x(i) + " " + y(p[k]),
      )
      .join(" ");
  }
  let counts = colors.map((_, i) => range.filter((r) => group(r) === i).length),
    start = 0;
  let sent = value(ev, "deliver"),
    back = value(ev, "return");
  return (
    <div className="dash">
      <div className="metrics">
        {[
          ["Total orders", range.length, ShoppingBag, "blue"],
          ["Order amount", total(range), ClipboardList, "purple"],
          ["Delivered amount", sent, Truck, "green"],
          ["Return amount", back, Undo2, "orange"],
        ].map(([label, n, I, c], i) => (
          <div className="card metric" key={label}>
            <div>
              <span className={"tile " + c}>
                <I />
              </span>
              {label}
            </div>
            <b>
              {money(n)} {i > 0 && <em>Ks</em>}
            </b>
          </div>
        ))}
      </div>
      {rep && (
        <button className="card kpi" onClick={() => go("Targets")}>
          Monthly KPI <progress max="100" value={stats[0]?.rate || 0} />
          {stats[0]?.rate != null ? stats[0].rate + "%" : "Unset"}
          <ChevronRight />
        </button>
      )}
      <div className="graphs">
        <div className="card graph">
          <div className="bar">
            <h2>Sales trend</h2>
            <div className="key">
              <span>
                <i />
                Ordered
              </span>
              <span>
                <i style={{ background: colors[2] }} />
                Delivered
              </span>
            </div>
          </div>
          <div className="plot">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="gridline"
                style={{ top: y((i * limit) / 4) / 1.7 + "%" }}
              >
                <span>
                  {Intl.NumberFormat("en", {
                    notation: "compact",
                    maximumFractionDigits: 2,
                  }).format((i * limit) / 4)}
                </span>
              </div>
            ))}
            <svg viewBox="0 0 600 170" preserveAspectRatio="none">
              <defs>
                <linearGradient id="wash" x2="0" y2="1">
                  <stop stopColor="#2877ff" stopOpacity=".2" />
                  <stop offset="1" stopColor="#2877ff" stopOpacity=".01" />
                </linearGradient>
              </defs>
              {bins > 1 && (
                <path d={path("v") + " L600 170H0Z"} fill="url(#wash)" />
              )}
              {["v", "w"].map((k, j) => (
                <path
                  key={k}
                  d={path(k)}
                  fill="none"
                  stroke={colors[j * 2]}
                  strokeWidth="2.6"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            {points.map(({ d, v, w }, i) => (
              <div className="tick" key={d} style={{ left: x(i) / 6 + "%" }}>
                {i % Math.ceil(bins / 7) === 0 && <span>{dateLabel(d)}</span>}
                <i style={{ top: y(v) / 1.7 + "%" }} />
                <i style={{ top: y(w) / 1.7 + "%", background: colors[2] }} />
                <div style={i >= bins / 2 ? { right: 0 } : {}}>
                  {dateLabel(d)}
                  <br />
                  Ordered {money(v)} Ks
                  <br />
                  Delivered {money(w)} Ks
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="card breakdown">
          <h2>Order status</h2>
          <div className="donutwrap">
            <div className="donut">
              <svg viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="14"
                />
                {counts.map((n, i) => {
                  let pct = (n / (range.length || 1)) * 100,
                    off = start;
                  start += pct;
                  return (
                    <circle
                      key={i}
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      stroke={colors[i]}
                      strokeWidth="15"
                      pathLength="100"
                      strokeDasharray={
                        Math.max(0, pct - (pct === 100 ? 0 : 0.55)) + " 100"
                      }
                      strokeDashoffset={-off}
                      transform="rotate(-90 60 60)"
                    />
                  );
                })}
              </svg>
              <div>
                <b>{range.length}</b>Orders
              </div>
            </div>
            <div className="legend">
              {["Delivered", "Pending", "Returned", "Cancelled"].map((s, i) => (
                <div key={s}>
                  <i style={{ background: colors[i] }} />
                  {s}
                  <b>{counts[i]}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="card">
        <div className="bar">
          <h2>Recent orders</h2>
          <button className="bare link" onClick={() => go("Orders", period)}>
            View all <ArrowRight />
          </button>
        </div>
        <Table data={range.slice(0, 5)} page="Orders" detail={detail} />
      </div>
    </div>
  );
}
function Detail({ me, d: r, go, add, rep, office, dist, list, users }) {
  const ownerRole = users.find((u) => u.code === r.owner)?.role || "MPO";
  const order = r.kind === "Orders",
    product = r.kind === "Products",
    es = r.events || [];
  return (
    <div className="stack">
      {order && (
        <div className="between">
          <h2>{orderId(r)}</h2>
          <Status r={r} />
        </div>
      )}
      {Object.entries({
        Name: r.name,
        Code: r.code,
        Distributor: r.dist,
        [fieldPages.includes(r.kind) ? "Recorded by" : "MPO"]:
          !product &&
          (fieldPages.includes(r.kind) ? ownerRole + " · " + r.owner : r.owner),
        Representative: r.rep,
        TM: r.tm,
        Date: r.date || r.created,
        "Linked order": r.orderId ? orderId({ id: r.orderId }) : undefined,
        "Visit log":
          r.logVisit === undefined
            ? undefined
            : r.logVisit
              ? "Added"
              : "Not added",
        Type: r.type,
        [r.type === "Pharmacy" ? "Owner name" : "Contact"]: r.contact,
        Phone: r.phone,
        Address: r.address,
        Doctor: r.doctorName,
        Speciality: r.speciality,
        Clinic: r.clinic,
        Promoted: r.promoted?.join(", "),
        Materials: r.materials?.join(", "),
        "Received from": r.source,
        "Delivery time": r.delivery?.replace("T", " "),
        Payment: r.payment,
        Status: r.paid,
        "Due date": r.due,
        Notes: r.note,
      }).map(([k, v]) =>
        v ? (
          <div className="between" key={k}>
            <span>{k}</span>
            <strong>{v}</strong>
          </div>
        ) : null,
      )}
      <Locations rows={[{ ...r, ownerRole }]} />
      {r.units?.map((u) => (
        <div className="box" key={u.unit}>
          {u.unit} · {u.factor} base units · {money(u.price)} Ks · {u.discount}%
          off
        </div>
      ))}
      {r.tiers?.length > 0 && (
        <>
          <h2>FOC · {r.method}</h2>
          {r.tiers.map((t) => (
            <div key={t.threshold}>
              {t.buy} {t.unit} →{" "}
              {t.gifts
                .map(
                  (g) =>
                    g.qty +
                    " " +
                    g.unit +
                    " " +
                    (list("Products").find((p) => p.id === g.product)?.name ||
                      r.name),
                )
                .join(", ")}
            </div>
          ))}
        </>
      )}
      {!order &&
        r.items?.map((i, n) => (
          <div className="box" key={n}>
            {i.name} · {i.qty} {i.unit}
          </div>
        ))}
      {r.kind === "Customers" && r.owner === me.code && (
        <button type="button" onClick={() => add("Customers", r)}>
          Edit customer
        </button>
      )}
      {product && office && (
        <button type="button" onClick={() => add("Products", r)}>
          Edit medicine
        </button>
      )}
      {order && (
        <>
          <Lines quote={r} />
          <div className="between">
            Delivered<strong>{money(value(es, "deliver"))} Ks</strong>
          </div>
          <div className="between">
            Returns<strong>{money(value(es, "return"))} Ks</strong>
          </div>
          {es.map((e, i) => (
            <div className="box" key={i}>
              {e.at} · {e.type} · {money(e.amount)} Ks {e.reason}
              {e.closed ? " · Remainder closed" : ""}
              {e.qtys.map(
                (q, j) =>
                  q > 0 && (
                    <sub key={j}>
                      {r.lines[j].name} × {q} {r.lines[j].unit}{" "}
                      {r.lines[j].free ? "FOC" : ""}
                    </sub>
                  ),
              )}
            </div>
          ))}
          {rep && r.status === "Pending" && (
            <>
              <button
                type="button"
                className="primary"
                onClick={() =>
                  add("Orders", { ...r, items: r.lines.filter((l) => !l.free) })
                }
              >
                Edit order
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => add("cancel", r)}
              >
                Cancel order
              </button>
            </>
          )}
          {dist && r.status !== "Cancelled" && (
            <>
              {canDeliver(r) && (
                <>
                  <DeliverAllButton order={r} add={add} />
                  <button type="button" onClick={() => add("deliver", r)}>
                    Record delivery
                  </button>
                </>
              )}
              {r.lines.some((l) => l.delivered > l.returned) && (
                <button type="button" onClick={() => add("return", r)}>
                  Record return
                </button>
              )}
            </>
          )}
        </>
      )}
      {["Doctors", "Customers"].includes(r.kind) && (
        <>
          <h2>History</h2>
          {list(r.kind === "Doctors" ? "Calls" : "Visits")
            .concat(r.kind === "Doctors" ? [] : list("Orders"))
            .filter((x) => x.customerId === r.id || x.doctor === r.id)
            .sort((a, b) => b.id - a.id)
            .map((x) => (
              <button type="button" key={x.id} onClick={() => add("Detail", x)}>
                {x.created} · {x.kind} {x.status}
                <ChevronRight />
              </button>
            ))}
        </>
      )}
    </div>
  );
}
function ItemTable({ title, children }) {
  return (
    <>
      <div
        className="sale-scroll"
        tabIndex={0}
        role="region"
        aria-label={title}
      >
        <table aria-label={title}>{children}</table>
      </div>
      <small className="sale-hint">Scroll sideways to see all columns</small>
    </>
  );
}
function MovementLines({ order, ret, edit }) {
  const title = ret ? "Return" : "Delivery";
  const rows = order.lines.map((line, i) => {
    const prior = ret ? line.returned : line.delivered;
    const available = ret ? line.delivered - prior : remainingDelivery(line);
    const qty = order.qtys?.[i] ?? "";
    const n = Number(qty);
    // Match the cumulative rounding for partial quantities in Sales.php.
    const valueAt = (count) => Math.round((line.amount * count) / line.qty);
    const amount =
      Number.isInteger(n) && n >= 0 && n <= available
        ? valueAt(prior + n) - valueAt(prior)
        : null;
    return { line, prior, available, qty, amount };
  });
  const total = rows.some((r) => r.amount === null)
    ? null
    : rows.reduce((sum, r) => sum + r.amount, 0);
  return (
    <div className="stack sale-lines movement">
      <h2>{title} items</h2>
      <ItemTable title={title + " items"}>
        <thead>
          <tr>
            <th scope="col">Medicine</th>
            <th scope="col">Unit</th>
            <th scope="col">{title} qty</th>
            <th scope="col">Available</th>
            <th scope="col">{ret ? "Delivered" : "Ordered"}</th>
            <th scope="col">{ret ? "Returned" : "Delivered"}</th>
            <th scope="col">Price (Ks)</th>
            <th scope="col">Discount</th>
            <th scope="col">Amount (Ks)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ line, prior, available, qty, amount }, i) => (
            <tr key={i} className={line.free ? "gift-row" : undefined}>
              <td>
                <strong>{line.name}</strong>
                {line.free && (
                  <>
                    {" "}
                    <span className="badge">FOC</span>
                  </>
                )}
                {!ret && line.cancelled > 0 && (
                  <sub>Cancelled {line.cancelled}</sub>
                )}
              </td>
              <td>{line.unit}</td>
              <td>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max={available}
                  disabled={!available}
                  readOnly={order.deliverAll}
                  value={qty}
                  placeholder="0"
                  aria-label={`${title} quantity for ${line.name} · ${line.unit}${line.free ? " (FOC)" : ""} · ${available} available`}
                  onChange={(e) =>
                    edit({
                      qtys: {
                        ...order.qtys,
                        [i]:
                          e.target.value === ""
                            ? undefined
                            : Number(e.target.value),
                      },
                    })
                  }
                />
              </td>
              <td>
                <b>{available}</b>
              </td>
              <td>{ret ? line.delivered : line.qty}</td>
              <td>{prior}</td>
              <td>{money(line.price)}</td>
              <td>{line.discount}%</td>
              <td>
                <b>{amount === null ? "—" : money(amount)}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </ItemTable>
      <h2 className="between">
        {title} total{" "}
        <b aria-live="polite">{total === null ? "—" : money(total) + " Ks"}</b>
      </h2>
    </div>
  );
}
function Lines({ quote, children, addItem }) {
  const editing = !!addItem;
  const lines = (quote?.lines || []).filter((l) => !editing || l.free);
  return (
    <div className="stack sale-lines">
      <div className="between">
        <h2>Order items</h2>
        {addItem}
      </div>
      <ItemTable title="Order items">
        {" "}
        <thead>
          <tr>
            <th scope="col">Medicine</th>
            <th scope="col">Unit</th>
            <th scope="col">Qty</th>
            <th scope="col">Price (Ks)</th>
            <th scope="col">Discount</th>
            <th scope="col">Amount (Ks)</th>
            {editing && <th scope="col" aria-label="Remove item" />}
          </tr>
        </thead>
        <tbody>
          {children}
          {lines.map((l, i) => (
            <tr key={i} className={l.free ? "gift-row" : undefined}>
              <td>
                <strong>{l.name}</strong>
                {!!(l.delivered || l.returned || l.cancelled) && (
                  <sub>
                    Delivered {l.delivered} · Returned {l.returned} · Cancelled{" "}
                    {l.cancelled}
                  </sub>
                )}
              </td>
              <td>{l.unit}</td>
              <td>{l.qty}</td>
              <td>{money(l.price)}</td>
              <td>{l.discount}%</td>
              <td>
                {l.free ? (
                  <span className="badge">FOC</span>
                ) : (
                  <b>{money(l.amount)}</b>
                )}
              </td>
              {editing && <td />}
            </tr>
          ))}
        </tbody>
      </ItemTable>{" "}
      <h2 className="between">
        Order total <b>{quote ? money(quote.total) + " Ks" : "—"}</b>
      </h2>
    </div>
  );
}
function RecordPanel(props) {
  const {
    kind: k,
    d: initial,
    specialities,
    me,
    page,
    office,
    rep,
    dist,
    tm,
    rsm,
    open,
    list,
    filter,
    period,
    resetPage,
    alerts,
    opts,
    add,
    done,
  } = props;
  const headingId = React.useId();
  const [newProfile, showProfile] = state(null);
  const [createdProfiles, rememberProfiles] = state([]);
  const [d, set] = state(() =>
    k === "Filters"
      ? period
      : {
          role: "MPO",
          active: true,
          type: "Pharmacy",
          method: "Highest",
          units: [{ factor: 1, discount: 0 }],
          tiers: [],
          items: k === "Calls" ? [] : [{}],
          payment: "Cash",
          month,
          date: today,
          ...initial,
        },
  );
  const [busy, wait] = state(false),
    [error, err] = state(""),
    [quote, price] = state(null),
    [loc, locate] = state(false);
  const products = list("Products").filter(
      (p) => p.active || d.catalog?.[p.id],
    ),
    options = (rs) =>
      rs.map((p) => [
        p.id,
        p.name + " · " + (p.code || p.clinic || p.address || p.phone || p.id),
        [p.phone, p.address, p.speciality, p.contact, p.doctorName]
          .filter(Boolean)
          .join(" "),
      ]);
  const edit = (x) => set((prev) => ({ ...prev, ...x }));
  const update = (path, val) => {
    let copy = structuredClone(d),
      ptr = copy;
    for (let key of path.slice(0, -1)) ptr = ptr[key];
    ptr[path.at(-1)] = val;
    set(copy);
  };
  const remove = (path, arr, i) => (
    <button
      type="button"
      aria-label="Remove"
      className="bare danger"
      onClick={() =>
        update(
          path,
          arr.filter((_, j) => j !== i),
        )
      }
    >
      <Trash2 />
    </button>
  );
  const plus = (title, path, arr, v) => (
    <button type="button" onClick={() => update(path, [...arr, v])}>
      <Plus />
      {title}
    </button>
  );
  function field(
    label,
    key,
    choices = null,
    type = "text",
    required = true,
    obj = d,
    path = [],
    onChange = null,
    disabled = false,
  ) {
    const attrs = {
      required: required && k !== "Filters",
      disabled,
      value: obj[key] ?? "",
      onChange: (e) =>
        onChange
          ? onChange(e.target.value)
          : update([...path, key], e.target.value),
    };
    if (
      choices &&
      ([
        "product",
        "customerId",
        "doctor",
        "dist",
        "tm",
        "rsm",
        "owner",
        "speciality",
      ].includes(key) ||
        (key === "unit" && choices.length >= 8))
    ) {
      return (
        <SearchSelect
          label={label}
          choices={choices}
          value={attrs.value}
          onSelect={(v) => (onChange ? onChange(v) : update([...path, key], v))}
          disabled={disabled}
          required={attrs.required}
          onCreate={
            key === "customerId" && (k === "Orders" || k === "Visits")
              ? startCustomer
              : key === "doctor" && k === "Calls"
                ? startDoctor
                : undefined
          }
          all={k === "Filters"}
        />
      );
    }
    return (
      <label>
        <span className="field-title">{label}</span>
        {choices ? (
          <select {...attrs}>
            <option value="">{k === "Filters" ? "All" : "Select…"}</option>
            {choices.map((x) => {
              let [v, n] = Array.isArray(x) ? x : [x, x];
              return (
                <option key={v} value={v}>
                  {n}
                </option>
              );
            })}
          </select>
        ) : (
          <input
            {...attrs}
            type={type}
            min={
              type === "number"
                ? ["discount", "factor"].includes(key)
                  ? 0
                  : 1
                : undefined
            }
          />
        )}
      </label>
    );
  }
  const note = (label, key) => field(label, key, null, "text", false);
  const needsPosition =
    k === "Visits" || k === "Calls" || (k === "Orders" && !d.id);
  function gps(optional = false) {
    const site =
      k === "Calls"
        ? "Clinic"
        : k === "Orders" || k === "Visits"
          ? "Customer"
          : "";
    return (
      <>
        <div className="gps-fields">
          <label>
            {site ? site + " GPS location" : "GPS location"}{" "}
            {optional ? "(optional)" : ""}
            <input
              placeholder="Latitude,longitude"
              value={d.gps || ""}
              onChange={(e) => edit({ gps: e.target.value })}
              required={!optional}
            />
          </label>
          <button
            type="button"
            disabled={loc}
            onClick={() => {
              if (!navigator.geolocation)
                return err("GPS requires HTTPS or localhost");
              locate(true);
              navigator.geolocation.getCurrentPosition(
                (p) => {
                  locate(false);
                  err("");
                  set((prev) =>
                    prev.customerId === d.customerId &&
                    prev.doctor === d.doctor &&
                    prev.gps === d.gps
                      ? {
                          ...prev,
                          gps: p.coords.latitude + "," + p.coords.longitude,
                        }
                      : prev,
                  );
                },
                () => {
                  locate(false);
                  err("GPS unavailable. Enter coordinates manually.");
                },
                { timeout: 12000, enableHighAccuracy: true },
              );
            }}
          >
            <Navigation />
            {loc
              ? "Locating…"
              : site
                ? "Use device location for " + site.toLowerCase()
                : "Get current location"}
          </button>
        </div>
        {(needsPosition || k === "Orders") && (
          <RepPosition role={me.role} record={d} kind={k} edit={edit} />
        )}
      </>
    );
  }
  const itemChoices =
    k === "Orders" ? products.filter((p) => p.dist === d.dist) : products;
  function items() {
    const order = k === "Orders";
    const current = quote?.signature === signature ? quote : null;
    const addItem = plus("Add item", ["items"], d.items, { qty: 1 });
    const rows = d.items.map((item, i) => {
      const path = ["items", i],
        p =
          d.catalog?.[item.product] ||
          products.find((x) => x.id == item.product);
      const medicine = field(
        "Medicine",
        "product",
        options(itemChoices),
        null,
        true,
        item,
        path,
        (v) => update(path, { product: v, qty: 1 }),
      );
      const unit = field(
        "Unit",
        "unit",
        p?.units.map((u) => u.unit) || [],
        null,
        true,
        item,
        path,
      );
      const qty = field("Quantity", "qty", null, "number", true, item, path);
      const del = remove(["items"], d.items, i);
      if (!order)
        return (
          <div key={i} className="box stack">
            <div className="line">
              {medicine}
              {del}
            </div>
            <div className="line">
              {unit}
              {qty}
            </div>
          </div>
        );
      const line = current?.lines[i];
      const rate = line || p?.units.find((u) => u.unit === item.unit);
      return (
        <tr key={i}>
          <td>{medicine}</td>
          <td>{unit}</td>
          <td>{qty}</td>
          <td>{rate ? money(rate.price) : "—"}</td>
          <td>{rate ? rate.discount + "%" : "—"}</td>
          <td>
            <b>{line ? money(line.amount) : "—"}</b>
          </td>
          <td>{del}</td>
        </tr>
      );
    });
    if (order)
      return (
        <Lines quote={current} addItem={addItem}>
          {rows}
        </Lines>
      );
    return (
      <>
        <h2>Sample items</h2>
        {rows}
        {addItem}
      </>
    );
  }
  const signature = JSON.stringify([d.dist, d.items]);
  effect(() => {
    if (k !== "Orders") return;
    price(null);
    err("");
    if (
      !d.dist ||
      !d.items.length ||
      !d.items.every((i) => i.product && i.unit && +i.qty > 0)
    )
      return;
    let alive = true;
    let t = setTimeout(
      () =>
        api("quote", d)
          .then((x) => alive && price({ ...x.result, signature }))
          .catch((e) => alive && err(e.message)),
      150,
    );
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [signature]);
  async function submit(e) {
    e.preventDefault();
    if (k === "Detail" || k === "Notifications") return;
    if (k === "Filters") {
      if (d.to && d.from && d.from > d.to) return err("Check date range");
      filter(Object.fromEntries(Object.entries(d).filter(([, v]) => v)));
      resetPage();
      open(null);
      return;
    }
    wait(true);
    err("");
    try {
      if (k === "Profile" && d.newPassword !== d.confirmPassword)
        throw Error("New passwords do not match");
      const capture = needsPosition ? { saleGps: await devicePosition() } : {};
      let x = await api(k, {
        ...d,
        ...capture,
        confirmed: quote?.total,
        preview: quote?.lines,
      });
      if (!x.result) throw Error("Sign in again");
      if (k === "Branding") applyIcons(x.icons);
      if (props.onProfileSaved) {
        props.onProfileSaved({
          ...d,
          id: Number(x.result),
          name: d.name.trim(),
        });
        return;
      }
      if (k === "Specialities" || k === "DeleteSpeciality") resetPage();
      await done(
        k === "Orders"
          ? "Order saved"
          : k === "cancel"
            ? "Order cancelled"
            : k === "Profile" && d.newPassword
              ? "Password changed"
              : "Saved successfully",
      );
    } catch (e) {
      err(e.message);
    } finally {
      wait(false);
    }
  }
  const checkboxes = (key, choices) => (
    <div className="checks">
      {choices.map(([v, n]) => (
        <label key={v}>
          <input
            type="checkbox"
            checked={d[key]?.includes(v) || false}
            onChange={(e) => {
              let a = d[key] || [];
              edit({
                [key]: e.target.checked ? [...a, v] : a.filter((x) => x !== v),
                ...(v === "Sample"
                  ? { items: e.target.checked ? [{}] : [] }
                  : {}),
              });
            }}
          />
          {n}
        </label>
      ))}
    </div>
  );
  function startCustomer(search = "") {
    const phone = /^[+၀-၉0-9() -]+$/.test(search);
    showProfile({
      kind: "Customers",
      fields: phone ? { phone: search } : { name: search },
    });
  }
  function startDoctor(name = "") {
    showProfile({
      kind: "Doctors",
      fields: { name, gps: k === "Calls" && !d.doctor ? d.gps || "" : "" },
    });
  }
  function profileOptions(kind) {
    const saved = list(kind);
    const known = new Set(saved.map((row) => row.id));
    return [
      ...createdProfiles.filter(
        (row) => row.kind === kind && !known.has(row.id),
      ),
      ...saved,
    ];
  }
  function selectCustomer(customer, created = false) {
    if (!customer) return;
    const draftGps = k === "Visits" && created && !d.customerId ? d.gps : "";
    edit({
      customerId: customer.id,
      address: customer.address ?? "",
      phone: customer.phone ?? "",
      gps: draftGps || customer.gps || "",
    });
  }
  function doctorFields() {
    return (
      <>
        {field("Speciality", "speciality", specialities)}
        {field("Clinic name", "clinic")}
      </>
    );
  }
  function selectCallDoctor(doc) {
    if (!doc) return;
    edit({
      doctor: doc.id,
      speciality: specialities.includes(doc.speciality) ? doc.speciality : "",
      clinic: doc.clinic,
      gps: doc.gps,
    });
  }
  function selectNewProfile(profile) {
    rememberProfiles((items) => [
      { ...profile, kind: newProfile.kind },
      ...items,
    ]);
    if (k === "Calls") selectCallDoctor(profile);
    else selectCustomer(profile, true);
    showProfile(null);
    props.refresh();
  }
  let body,
    saveLabel = props.onProfileSaved ? "Save & select" : "Save",
    title =
      {
        Users: d.editing ? "Edit user" : "Add user",
        Products: d.id ? "Edit medicine" : "Add medicine",
        Targets: "Set monthly target",
        Customers: d.id ? "Edit customer" : "Add customer",
        Doctors: "Add doctor",
        Calls: "Log doctor call",
        Samples: "Record sample receipt",
      }[k] ||
      names[k] ||
      k;
  switch (k) {
    case "Specialities":
      title = d.previous ? "Edit speciality" : "Add speciality";
      body = (
        <>
          {field("Speciality name", "name")}
          {d.previous && (
            <>
              <sub>
                Renaming updates customer and doctor profiles. Previous reports
                stay unchanged.
              </sub>
              <button
                type="button"
                className="danger"
                onClick={() => add("DeleteSpeciality", initial)}
              >
                <Trash2 />
                Delete speciality
              </button>
            </>
          )}
        </>
      );
      break;
    case "DeleteSpeciality":
      title = "Delete speciality?";
      saveLabel = "Delete";
      body = (
        <p>
          Remove <strong>{d.previous}</strong> from new selections? Existing
          profiles and reports will keep this name.
        </p>
      );
      break;
    case "Branding":
      title = "App icons";
      saveLabel = "Save changes";
      body = <Branding {...{ d, edit, busy, wait, err }} />;
      break;
    case "Profile":
      title = props.passwordOnly ? "Change my password" : "My profile";
      saveLabel = "Save changes";
      body = (
        <ProfileFields
          passwordOnly={props.passwordOnly}
          {...{ me, d, edit, busy, wait, err }}
        />
      );
      break;
    case "Detail":
      title = names[d.kind] + " · Details";
      body = <Detail {...props} />;
      break;
    case "Notifications":
      body = alerts.length
        ? alerts.map((e, i) => (
            <button
              type="button"
              className="box alert"
              key={i}
              onClick={() => add("Detail", e.order)}
            >
              {orderId(e.order)} · {e.order.name}
              <sub>
                {e.type === "deliver" ? "Delivery" : "Return"} ·{" "}
                {money(e.amount)} Ks · {e.at}
              </sub>
            </button>
          ))
        : "No delivery updates yet";
      break;
    case "Filters":
      saveLabel = "Apply filters";
      body = (
        <>
          {page === "Targets"
            ? field("Month", "month", null, "month")
            : page !== "Products" && (
                <>
                  {field("From", "from", null, "date")}
                  {field("To", "to", null, "date")}
                  <div className="line">
                    {[1, 7, 30].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => edit({ from: day(1 - n), to: today })}
                      >
                        {n === 1 ? "Today" : n + " days"}
                      </button>
                    ))}
                  </div>
                </>
              )}
          {page === "Customers" && (
            <>
              {field(
                "Customer type",
                "customerType",
                customerTypes,
                null,
                false,
                d,
                [],
                (customerType) =>
                  edit({
                    customerType,
                    speciality: customerType === "Pharmacy" ? "" : d.speciality,
                  }),
              )}
              {d.customerType !== "Pharmacy" &&
                field("Speciality", "speciality", [
                  ...new Set([
                    ...specialities,
                    ...list("Customers")
                      .map((r) => r.speciality)
                      .filter(Boolean),
                  ]),
                ])}
            </>
          )}
          {office &&
            page !== "Products" &&
            field("Regional sales manager", "rsm", opts("RSM"))}
          {(office || rsm) &&
            page !== "Products" &&
            field("Territory manager", "tm", opts("TM"))}
          {(office || tm || rsm) &&
            page !== "Products" &&
            (fieldPages.includes(page)
              ? field(
                  "Recorded by",
                  "owner",
                  ["RSM", "TM", "MPO"].flatMap((role) =>
                    opts(role).map(([code, name]) => [
                      code,
                      role + " · " + name,
                    ]),
                  ),
                )
              : field("MPO", "owner", opts("MPO")))}
          {!dist &&
            ["Products", "Orders", "Overview", "DistributionReport"].includes(
              page,
            ) &&
            field("Distributor", "dist", opts("Distributor"))}
          {page === "DistributionReport" &&
            field(
              "Medicine",
              "product",
              reportProducts(list("Orders"), list("Products")),
            )}
          {["Orders", "Overview"].includes(page) && (
            <>
              {field("Status", "status", [
                "Pending",
                "Partially delivered",
                "Delivered",
                "Partially returned",
                "Fully returned",
                "Cancelled",
              ])}
              {field("Payment type", "payment", [
                "Cash",
                "Credit",
                "Consignment",
              ])}
              {!tm && !rsm && field("Medicine", "product", options(products))}
            </>
          )}
          {dist &&
            page === "Products" &&
            field("Medicine", "product", options(products))}
        </>
      );
      break;
    case "Users":
      body = (
        <>
          {field(
            "Account code",
            "code",
            null,
            "text",
            true,
            d,
            [],
            null,
            d.editing,
          )}
          {field("Full name", "name")}
          {field(
            "Role",
            "role",
            [
              "Office",
              ["RSM", "RSM · Regional sales manager"],
              "TM",
              "MPO",
              "Distributor",
            ],
            null,
            true,
            d,
            [],
            null,
            d.editing,
          )}
          {d.role === "TM" &&
            field("Regional sales manager", "rsm", opts("RSM"), null, false)}
          {d.role === "MPO" && field("Territory manager", "tm", opts("TM"))}
          <PasswordField
            label={
              d.editing
                ? "New password (optional)"
                : "Password (10+ characters)"
            }
            name="password"
            autoComplete="new-password"
            required={!d.editing}
            value={d.password || ""}
            onChange={(e) => edit({ password: e.target.value })}
          />
        </>
      );
      break;
    case "Targets":
      body = (
        <>
          {field("MPO", "owner", opts("MPO"))}
          {field("Month", "month", null, "month")}
          {field("Sales target (Ks)", "target", null, "number")}
        </>
      );
      break;
    case "Products":
      body = (
        <>
          {field("Product code", "code")}
          {field("Medicine name", "name")}
          {field("Distributor", "dist", opts("Distributor"))}
          <h2>Units & pricing</h2>
          <sub>
            Factor is the number of base units. Use 1 for the smallest unit.
          </sub>
          {d.units.map((u, i) => {
            const path = ["units", i];
            return (
              <div className="box stack" key={i}>
                <div className="line">
                  {field("Unit", "unit", null, "text", true, u, path)}
                  {field("Factor", "factor", null, "number", true, u, path)}
                  {remove(["units"], d.units, i)}
                </div>
                <div className="line">
                  {field("Price (Ks)", "price", null, "number", true, u, path)}
                  {field(
                    "Discount %",
                    "discount",
                    null,
                    "number",
                    true,
                    u,
                    path,
                  )}
                </div>
              </div>
            );
          })}
          {plus("Add unit", ["units"], d.units, { discount: 0 })}
          <h2>FOC promotion</h2>
          {field("Calculation", "method", [
            ["Highest", "Highest tier only"],
            ["Cumulative", "Cumulative tiers"],
          ])}
          {d.tiers.map((t, i) => {
            let path = ["tiers", i],
              gp = [...path, "gifts"];
            return (
              <div className="box stack" key={i}>
                <div className="line">
                  {field("Buy qty", "buy", null, "number", true, t, path)}
                  {field(
                    "Buy unit",
                    "unit",
                    d.units.map((x) => x.unit).filter(Boolean),
                    null,
                    true,
                    t,
                    path,
                  )}
                  {remove(["tiers"], d.tiers, i)}
                </div>
                {t.gifts.map((g, j) => {
                  let units = +g.product
                    ? products.find((p) => p.id == g.product)?.units
                    : d.units;
                  return (
                    <div className="stack" key={j}>
                      {field(
                        "Free medicine",
                        "product",
                        [
                          [0, "Same medicine"],
                          ...options(
                            products.filter(
                              (p) => p.id !== d.id && p.dist === d.dist,
                            ),
                          ),
                        ],
                        null,
                        true,
                        g,
                        [...gp, j],
                      )}
                      <div className="line">
                        {field("Free qty", "qty", null, "number", true, g, [
                          ...gp,
                          j,
                        ])}
                        {field(
                          "Unit",
                          "unit",
                          (units || []).map((u) => u.unit).filter(Boolean),
                          null,
                          true,
                          g,
                          [...gp, j],
                        )}
                        {remove(gp, t.gifts, j)}
                      </div>
                    </div>
                  );
                })}
                {plus("Free item", gp, t.gifts, { product: 0 })}
              </div>
            );
          })}
          {plus("Add tier", ["tiers"], d.tiers, { gifts: [{ product: 0 }] })}
        </>
      );
      break;
    case "Customers":
      body = (
        <>
          {field(
            "Customer type",
            "type",
            customerTypes,
            null,
            true,
            d,
            [],
            (type) =>
              edit({
                type,
                ...(type === "Pharmacy"
                  ? { doctorName: "", speciality: "" }
                  : { contact: "" }),
              }),
          )}
          {field(d.type + " name", "name")}
          {d.type === "Pharmacy" ? (
            note("Owner name (optional)", "contact")
          ) : (
            <>
              {note("Doctor name (optional)", "doctorName")}
              {field(
                "Speciality (optional)",
                "speciality",
                initial.speciality && !specialities.includes(initial.speciality)
                  ? [...specialities, initial.speciality]
                  : specialities,
                null,
                false,
              )}
            </>
          )}
          {note("Phone", "phone")}
          {note("Address", "address")}
          {gps(true)}
        </>
      );
      break;
    case "Doctors":
      body = (
        <>
          {field("Doctor name", "name")}
          {doctorFields()}
          {gps()}
        </>
      );
      break;
    case "Calls": {
      const doctors = profileOptions("Doctors");
      const doc = doctors.find((x) => x.id == d.doctor);
      body = (
        <>
          {field("Doctor", "doctor", options(doctors), null, true, d, [], (v) =>
            selectCallDoctor(doctors.find((x) => x.id == v)),
          )}
          {!doc && (
            <button type="button" onClick={() => startDoctor()}>
              Add doctor
            </button>
          )}
          {doc && (
            <>
              <sub>Changes apply only to this doctor call.</sub>
              {!specialities.includes(doc.speciality) && (
                <sub>
                  Previous speciality · {doc.speciality}. Choose a current
                  speciality for this call.
                </sub>
              )}
              {doctorFields()}
              <button type="button" onClick={() => selectCallDoctor(doc)}>
                Restore doctor details
              </button>
            </>
          )}
          {gps()}
          <SearchSelect
            label="Promoted medicines"
            choices={options(products)}
            value={d.promoted}
            onSelect={(promoted) => edit({ promoted })}
            multiple
            required
          />
          <h2>Promotion materials</h2>
          {checkboxes(
            "materials",
            ["Literature", "Sample", "Other"].map((v) => [v, v]),
          )}
          {d.materials?.includes("Other") && field("Other material", "note")}
          {d.materials?.includes("Sample") && items()}
        </>
      );
      break;
    }
    case "Samples":
      body = (
        <>
          {field("Received date", "date", null, "date")}
          {field("Received from", "source")}
          {items()}
          {note("Remark", "note")}
        </>
      );
      break;
    case "Orders":
    case "Visits": {
      const customers = profileOptions("Customers");
      let shop = customers.find((x) => x.id == d.customerId);
      title =
        k === "Orders"
          ? d.id
            ? "Edit order"
            : "New order"
          : "Log visit · No order";
      saveLabel = k === "Orders" ? "Submit order" : "Submit visit";
      body = (
        <>
          <sub>
            {tm || rsm
              ? me.role + " " + me.code
              : "MPO " + me.code + " · TM " + me.tm}
          </sub>
          <div className="order-parties">
            {k === "Orders" &&
              field(
                "Distributor",
                "dist",
                opts("Distributor"),
                null,
                true,
                d,
                [],
                (v) => edit({ dist: v, items: [{}] }),
                !!d.id,
              )}
            {field(
              "Customer",
              "customerId",
              options(customers),
              null,
              true,
              d,
              [],
              (v) => selectCustomer(customers.find((x) => x.id == v)),
            )}
            {!shop && (
              <button type="button" onClick={() => startCustomer()}>
                Add customer
              </button>
            )}
          </div>
          {shop && (
            <>
              <div className="box">
                <strong>{shop.type}</strong>
                {shop.type === "Pharmacy" ? (
                  shop.contact && <sub>Owner name · {shop.contact}</sub>
                ) : (
                  <>
                    {shop.doctorName && (
                      <sub>Doctor name · {shop.doctorName}</sub>
                    )}
                    {shop.speciality && (
                      <sub>Speciality · {shop.speciality}</sub>
                    )}
                  </>
                )}
              </div>
              <sub>
                {k === "Visits"
                  ? "Changes apply only to this visit."
                  : "Delivery details are shared with the distributor. Changes apply only to this order."}
              </sub>
              <div className="contact-fields">
                {note(
                  k === "Visits" ? "Visit address" : "Delivery address",
                  "address",
                )}
                {field("Phone number", "phone", null, "tel", false)}
                <button type="button" onClick={() => selectCustomer(shop)}>
                  Restore customer details
                </button>
              </div>
            </>
          )}
          {gps(k === "Orders")}
          {k === "Orders" && (
            <>
              <div className="payment-fields">
                {field(
                  "Requested delivery",
                  "delivery",
                  null,
                  "datetime-local",
                )}

                {field("Payment type", "payment", [
                  "Cash",
                  "Credit",
                  "Consignment",
                ])}
                {d.payment === "Credit" &&
                  field("Due date", "due", null, "date")}
              </div>
              {items()}
            </>
          )}
          {note("Remark", "note")}
        </>
      );
      break;
    }
    case "cancel":
      title = "Cancel order";
      body = (
        <p>
          Cancel {orderId(d)} for {d.name}? This cannot be undone.
        </p>
      );
      saveLabel = "Confirm cancellation";
      break;
    case "deliver":
    case "return": {
      let ret = k === "return";
      title = ret
        ? "Record return"
        : d.deliverAll
          ? "Delivered All"
          : "Record delivery";
      saveLabel = d.deliverAll ? "Confirm delivery" : title;
      body = (
        <>
          <h2>
            {orderId(d)} · {d.name}
          </h2>
          {d.deliverAll && (
            <p>
              Confirm that all remaining items, including any FOC items, have
              been delivered.
            </p>
          )}
          <MovementLines order={d} ret={ret} edit={edit} />
          {ret ? (
            field("Return reason", "reason")
          ) : d.deliverAll ? null : (
            <>
              <button
                type="button"
                onClick={() =>
                  edit({
                    qtys: d.lines.map(remainingDelivery),
                  })
                }
              >
                Fill remaining quantities
              </button>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!d.close}
                  onChange={(e) => edit({ close: e.target.checked })}
                />
                Cancel all undelivered quantities
              </label>
            </>
          )}
        </>
      );
      break;
    }
  }
  const drawer = k === "Filters" || k === "Notifications";
  const dialog = React.useRef(null);
  React.useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  function dismiss() {
    if (!busy) open(null);
  }
  return (
    <>
      <dialog
        ref={dialog}
        aria-labelledby={headingId}
        className={drawer ? "side-dialog" : "record-dialog"}
        onCancel={(event) => {
          event.preventDefault();
          dismiss();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) dismiss();
        }}
      >
        <form className="panel-form" data-form={k} onSubmit={submit}>
          <div className="bar">
            <h2 id={headingId}>{title}</h2>
            <button
              type="button"
              className="bare"
              aria-label="Close"
              disabled={busy}
              onClick={dismiss}
            >
              <X />
            </button>
          </div>
          <section
            className="stack"
            inert={busy && (needsPosition || k === "Orders")}
          >
            {body}
            {["Products", "Users"].includes(k) && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!d.active}
                  onChange={(e) => edit({ active: e.target.checked })}
                />
                Active
              </label>
            )}
          </section>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          {!["Detail", "Notifications"].includes(k) && (
            <footer>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (k === "Filters") {
                    filter({});
                    resetPage();
                  }
                  open(null);
                }}
              >
                {k === "Filters" ? "Reset" : "Close"}
              </button>
              <button
                className="primary"
                disabled={
                  busy ||
                  loc ||
                  (k === "Branding" &&
                    d.app === undefined &&
                    d.favicon === undefined) ||
                  (k === "Orders" && quote?.signature !== signature)
                }
              >
                {busy && needsPosition ? "Locating & submitting…" : saveLabel}
              </button>
            </footer>
          )}
        </form>
      </dialog>
      {newProfile !== null && (
        <RecordPanel
          {...props}
          kind={newProfile.kind}
          d={newProfile.fields}
          open={() => showProfile(null)}
          onProfileSaved={selectNewProfile}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
