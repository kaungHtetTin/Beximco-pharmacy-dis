import writeExcelFile from "write-excel-file/universal";

export function activityWorkbook({
  page,
  rows,
  filters,
  query,
  username,
  orderId,
  distance,
  role,
  products = rows,
}) {
  const customerFields = [
    ["Owner name", 26, (r) => (r.type === "Pharmacy" ? r.contact : "")],
    ["Doctor name", 26, (r) => r.doctorName],
    ["Speciality", 22, (r) => r.speciality],
  ];
  const visits = page === "Visits";
  const title = {
    Products: "Medicines",
    Orders: "Sales orders",
    Samples: "Sample receipts",
    Visits: "Visit reports",
    Calls: "Doctor calls",
    Customers: "Customers",
    Doctors: "Doctors",
  }[page];
  const dates = (filters.from || "Start") + " to " + (filters.to || "Latest");
  const scope = [
    page !== "Products" && dates,
    filters.customerType && "Type: " + filters.customerType,
    filters.speciality && "Speciality: " + filters.speciality,
    filters.rsm,
    filters.tm,
    filters.owner,
    filters.dist,
    filters.status,
    filters.payment,
    query && "Search: " + query,
    rows.length + " records",
  ]
    .filter(Boolean)
    .join("   •   ");
  if (page === "Products") return medicineWorkbook(rows, products, scope);
  const name = title + " " + dates + ".xlsx";
  if (page === "Samples") {
    if (role === "Distributor") throw new Error("Sample receipt access denied");
    const common = [
      ["Receipt ID", 16, (r) => r.id],
      ["Received date", 19, (r) => r.date],
      ["MPO code", 16, (r) => r.owner],
      ["MPO name", 26, (r) => username(r.owner)],
      ["Received from", 30, (r) => r.source],
    ];
    const receipts = [
      ...common,
      [
        "Samples received",
        48,
        (r) =>
          r.items.map((i) => i.name + " × " + i.qty + " " + i.unit).join("\n"),
      ],
      ["Remark", 38, (r) => r.note],
      ["Recorded at", 23, (r) => r.created],
    ];
    const items = [
      ...common,
      ["Medicine", 34, (r) => r.item.name],
      ["Qty", 14, (r) => r.item.qty, Number],
      ["Unit", 16, (r) => r.item.unit],
    ];
    const lines = rows.flatMap((r) => r.items.map((item) => ({ ...r, item })));
    return {
      name,
      file: writeExcelFile([
        reportSheet(title, scope, receipts, rows),
        reportSheet("Sample items", scope, items, lines),
      ]),
    };
  }
  if (page === "Customers" || page === "Doctors") {
    if (role === "Distributor") throw new Error("Directory access denied");
    const fields =
      page === "Customers"
        ? [
            ["Customer", 34, (r) => r.name],
            ["Type", 18, (r) => r.type],
            ["Phone", 20, (r) => r.phone],
            ["Address", 42, (r) => r.address],
            ...customerFields,
            ["Customer GPS", 28, (r) => r.gps],
          ]
        : [
            ["Doctor", 34, (r) => r.name],
            ["Speciality", 24, (r) => r.speciality],
            ["Clinic", 36, (r) => r.clinic],
            ["Clinic GPS", 28, (r) => r.gps],
          ];
    const columns = [
      ...fields,
      ["Recorded by", 26, (r) => username(r.owner)],
      ["Staff code", 16, (r) => r.owner],
      ["Recorded at", 23, (r) => r.created],
    ];
    return {
      name,
      file: writeExcelFile([reportSheet(title, scope, columns, rows)]),
    };
  }
  if (page === "Orders") {
    const orders = [
      ["Order ID", 16, orderId],
      ["Customer", 32, (r) => r.name],
      ["MPO", 16, (r) => r.owner],
      ["Distributor", 18, (r) => r.dist],
      ["Amount (Ks)", 18, (r) => r.total, Number],
      ["Status", 24, (r) => r.status],
      ["Order date", 23, (r) => r.created],
      ...(["Office", "RSM", "TM", "MPO"].includes(role)
        ? [["MPO distance", 18, distance]]
        : []),
      ["Representative", 25, (r) => r.rep || username(r.owner)],
      ["TM", 16, (r) => r.tm],
      ["Phone", 20, (r) => r.phone],
      ["Address", 38, (r) => r.address],
      ["Customer type", 18, (r) => r.type],
      ...customerFields,
      ["Delivery time", 23, (r) => r.delivery?.replace("T", " ")],
      ["Payment", 18, (r) => r.payment],
      ["Payment status", 19, (r) => r.paid],
      ["Due date", 16, (r) => r.due],
      ["Notes", 36, (r) => r.note],
    ];
    const items = [
      ["Order ID", 16, (r) => r.ref],
      ["Medicine", 34, (r) => r.name],
      ["Type", 13, (r) => (r.free ? "FOC" : "Sale")],
      ["Unit", 14, (r) => r.unit],
      ["Qty", 12, (r) => r.qty, Number],
      ["Price (Ks)", 18, (r) => r.price, Number],
      ["Discount (%)", 16, (r) => r.discount ?? 0, Number],
      ["Amount (Ks)", 18, (r) => r.amount, Number],
      ["Delivered qty", 17, (r) => r.delivered ?? 0, Number],
      ["Returned qty", 17, (r) => r.returned ?? 0, Number],
      ["Cancelled qty", 17, (r) => r.cancelled ?? 0, Number],
    ];
    const lines = rows.flatMap((r) =>
      r.lines.map((line) => ({ ...line, ref: orderId(r) })),
    );
    return {
      name,
      file: writeExcelFile([
        reportSheet(title, scope, orders, rows),
        reportSheet("Order items", scope, items, lines),
      ]),
    };
  }
  const columns = [
    ["Recorded at", 23, (r) => r.created],
    ["Recorded by", 24, (r) => username(r.owner)],
    ["Staff code", 16, (r) => r.owner],
    [visits ? "Customer" : "Doctor", 30, (r) => r.name],
    ...(visits
      ? [
          ["Phone", 20, (r) => r.phone],
          ["Address", 40, (r) => r.address],
          [
            "Order",
            17,
            (r) => (r.orderId ? orderId({ id: r.orderId }) : "No order"),
          ],
          ["Notes", 38, (r) => r.note],
          ["Customer type", 18, (r) => r.type],
          ...customerFields,
        ]
      : [
          ["Speciality", 20, (r) => r.speciality],
          ["Clinic", 30, (r) => r.clinic],
          ["Promoted medicines", 40, (r) => r.promoted?.join("\n")],
          ["Materials", 24, (r) => r.materials?.join(", ")],
          ["Other material", 30, (r) => r.note],
          [
            "Samples given",
            42,
            (r) =>
              r.items
                ?.map((i) => i.name + " × " + i.qty + " " + i.unit)
                .join("\n"),
          ],
        ]),
    [visits ? "Customer GPS" : "Clinic GPS", 28, (r) => r.gps],
    ["Device GPS", 28, (r) => r.saleGps],
    ["Distance", 16, distance],
  ];
  return {
    name,
    file: writeExcelFile([reportSheet(title, scope, columns, rows)]),
  };
}

function medicineWorkbook(rows, products, scope) {
  const common = [
    ["Code", 18, (r) => r.code],
    ["Medicine", 36, (r) => r.name],
    ["Distributor", 20, (r) => r.dist],
  ];
  const summary = [
    ...common,
    [
      "Units & prices (Ks)",
      36,
      (r) =>
        r.units
          .map((u) => u.unit + " · " + Number(u.price).toLocaleString("en-US"))
          .join("\n"),
    ],
    ["FOC tiers", 14, (r) => r.tiers.length, Number],
    ["Status", 16, (r) => (r.active ? "Active" : "Inactive")],
  ];
  const prices = [
    ...common,
    ["Unit", 18, (r) => r.unit.unit],
    ["Conversion factor", 22, (r) => r.unit.factor, Number],
    ["Price (Ks)", 18, (r) => r.unit.price, Number],
    ["Discount (%)", 18, (r) => r.unit.discount ?? 0, Number],
  ];
  const rules = [
    ...common,
    ["Calculation", 20, (r) => r.method],
    ["Buy qty", 14, (r) => r.tier.buy, Number],
    ["Buy unit", 16, (r) => r.tier.unit],
    ["Gift code", 18, (r) => r.reward?.code],
    ["Gift medicine", 36, (r) => r.reward?.name ?? "Unavailable"],
    ["Gift qty", 14, (r) => r.gift.qty, Number],
    ["Gift unit", 16, (r) => r.gift.unit],
  ];
  // Resolve gift names from accessible medicines even when search hides the gift.
  const catalog = new Map(products.map((p) => [Number(p.id), p]));
  const units = rows.flatMap((r) => r.units.map((unit) => ({ ...r, unit })));
  const gifts = rows.flatMap((r) =>
    r.tiers.flatMap((tier) =>
      tier.gifts.map((gift) => {
        const product = Number(gift.product)
          ? catalog.get(Number(gift.product))
          : r;
        return {
          ...r,
          tier,
          gift,
          reward: product?.dist === r.dist ? product : null,
        };
      }),
    ),
  );
  return {
    name: "Medicines.xlsx",
    file: writeExcelFile([
      reportSheet("Medicines", scope, summary, rows),
      reportSheet("Unit prices", scope, prices, units),
      reportSheet("FOC rules", scope, rules, gifts),
    ]),
  };
}

function reportSheet(title, scope, columns, rows) {
  const banner = (value, backgroundColor, color) => [
    {
      value,
      type: String,
      columnSpan: columns.length,
      fontWeight: "bold",
      backgroundColor,
      color,
    },
    ...Array(columns.length - 1).fill(null),
  ];
  const data = [
    banner("Beximco Pharma   |   " + title, "#123462", "#FFFFFF"),
    banner(scope, "#EAF2FF", "#153D76"),
    columns.map(([value]) => ({
      type: String,
      value,
      fontWeight: "bold",
      backgroundColor: "#155AD4",
      color: "#FFFFFF",
    })),
    ...rows.map((row, i) =>
      columns.map(([, , get, type = String]) => ({
        value: type === Number ? Number(get(row) ?? 0) : String(get(row) ?? ""),
        type,
        ...(type === Number
          ? {
              format: Number.isInteger(Number(get(row))) ? "#,##0" : "#,##0.00",
            }
          : {}),
        wrap: true,
        alignVertical: "top",
        backgroundColor: i % 2 ? "#F2F7FF" : "#FFFFFF",
      })),
    ),
  ];
  return {
    data,
    sheet: title,
    columns: columns.map(([, width]) => ({ width })),
    stickyRowsCount: 3,
    showGridLines: false,
    orientation: "landscape",
  };
}

export async function exportActivity(options) {
  const { name, file } = activityWorkbook(options);
  const url = URL.createObjectURL(await file.toBlob());
  const link = document.createElement("a");
  link.download = name;
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
