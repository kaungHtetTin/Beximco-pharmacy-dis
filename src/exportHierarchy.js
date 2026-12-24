import writeExcelFile from "write-excel-file/universal";
import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";

// write-excel-file has no outline API. Place each summary above its detail rows.
function outline(bytes, levels) {
  const files = unzipSync(bytes);
  const path = "xl/worksheets/sheet1.xml";
  const xml = strFromU8(files[path])
    .replace(
      /<worksheet\b[^>]*>/,
      '$&<sheetPr><outlinePr summaryBelow="0"/></sheetPr>',
    )
    .replace(/<row\b([^>]*?)\br="(\d+)"/g, (tag, attrs, r) =>
      levels[r - 1] ? tag + ' outlineLevel="' + levels[r - 1] + '"' : tag,
    );
  files[path] = strToU8(xml);
  return zipSync(files);
}

export async function hierarchyWorkbook({
  tree,
  period,
  filters,
  query,
  metrics,
  company,
}) {
  const title = metrics ? "Performance" : "Monthly KPI";
  const dates =
    period.month || (period.from || "Start") + " to " + (period.to || "Latest");
  const scope = [
    filters.rsm,
    filters.tm,
    filters.owner,
    query.trim() && "Search: " + query.trim(),
  ].filter(Boolean);
  const headers = [
    "Sales team",
    "Role",
    "Code",
    ...(metrics
      ? metrics.map(([, label]) => label)
      : [
          "MPOs",
          "Unset targets",
          "Target",
          "Net sales",
          "Remaining",
          "Achievement",
          "Status",
        ]),
  ];
  const banner = (text, bg, color, size) => [
    {
      value: text,
      type: String,
      columnSpan: headers.length,
      fontWeight: "bold",
      fontSize: size,
      backgroundColor: bg,
      color,
    },
    ...Array(headers.length - 1).fill(null),
  ];
  const data = [
    banner(
      "Beximco Pharma   |   " + title + "   |   " + dates + "   |   Ks",
      "#123462",
      "#FFFFFF",
      14,
    ),
    banner(
      [
        ...scope,
        metrics
          ? "Search preserves team totals. Personal activity is included in totals."
          : "Company and manager totals cover their full teams.",
      ].join("   •   "),
      "#EAF2FF",
      "#153D76",
      10,
    ),
    headers.map((value) => ({
      value,
      type: String,
      fontWeight: "bold",
      backgroundColor: "#155AD4",
      color: "#FFFFFF",
    })),
  ];
  const levels = [0, 0, 0];
  function append(n, depth, personal = false) {
    const leaf = n.role === "MPO";
    const { target, net, rate } = n;
    const values = metrics
      ? metrics.map(([key]) =>
          personal && !["visits", "calls"].includes(key) ? null : n[key],
        )
      : [
          leaf ? 1 : n.count,
          leaf ? Number(!target) : n.unset,
          target || "Unset",
          net,
          target ? Math.max(0, target - net) : null,
          rate == null ? null : rate / 100,
          !target ? "Unset" : rate >= 100 ? "Achieved" : "In progress",
        ];
    const bg = personal
      ? "#F6F8FA"
      : { Company: "#CBDFFF", RSM: "#E4EEFF", TM: "#E5F7F2" }[n.role] ||
        "#FFFFFF";
    const cells = [
      "    ".repeat(depth) + (personal ? "Personal activity" : n.name),
      n.role,
      n.code,
      ...values,
    ];
    levels.push(depth);
    data.push(
      cells.map((value, i) => {
        if (value == null) return null;
        const numeric = typeof value === "number";
        return {
          value,
          type: numeric ? Number : String,
          backgroundColor: bg,
          color: "#132E52",
          fontWeight: leaf || personal ? "normal" : "bold",
          ...(numeric
            ? { format: !metrics && i === 8 ? "0.0%" : "#,##0;[Red](#,##0);0" }
            : {}),
        };
      }),
    );
    if (metrics && !leaf && !personal && (n.own?.visits || n.own?.calls))
      append(n.own, depth + 1, true);
    if (!personal) n.children?.forEach((child) => append(child, depth + 1));
  }
  if (company)
    append(
      {
        ...company,
        name:
          metrics && (filters.owner || filters.rsm || filters.tm)
            ? "Filtered total"
            : "Company total",
        role: "Company",
        children: tree,
      },
      0,
    );
  else tree.forEach((n) => append(n, 0));
  const blob = await writeExcelFile(data, {
    sheet: title,
    columns: headers.map((_, i) => ({ width: [38, 14, 18][i] || 19 })),
    stickyRowsCount: 3,
    showGridLines: false,
    orientation: "landscape",
  }).toBlob();
  return {
    bytes: outline(new Uint8Array(await blob.arrayBuffer()), levels),
    name: title + " " + dates + ".xlsx",
  };
}

export async function exportHierarchy(options) {
  const { bytes, name } = await hierarchyWorkbook(options);
  const link = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
