import writeExcelFile from "write-excel-file/universal";

export function activityWorkbook({
  page,
  rows,
  filters,
  query,
  username,
  orderId,
  distance,
}) {
  const visits = page === "Visits";
  const title = visits ? "Visit reports" : "Doctor calls";
  const dates = (filters.from || "Start") + " to " + (filters.to || "Latest");
  const scope = [
    dates,
    filters.rsm,
    filters.tm,
    filters.owner,
    query && "Search: " + query,
    rows.length + " records",
  ]
    .filter(Boolean)
    .join("   •   ");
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
      columns.map(([, , get]) => ({
        value: String(get(row) ?? ""),
        type: String,
        wrap: true,
        alignVertical: "top",
        backgroundColor: i % 2 ? "#F2F7FF" : "#FFFFFF",
      })),
    ),
  ];
  return {
    name: title + " " + dates + ".xlsx",
    file: writeExcelFile(data, {
      sheet: title,
      columns: columns.map(([, width]) => ({ width })),
      stickyRowsCount: 3,
      showGridLines: false,
      orientation: "landscape",
    }),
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
