import { formatQuantity } from "./distribution";
import writeExcelFile from "write-excel-file/universal";

const columns = [
  ["Medicine", 34],
  ["Product code", 18],
  ["Distributor", 28],
  ["Sale delivered", 18],
  ["Sale returned", 18],
  ["Net sale", 14],
  ["FOC delivered", 18],
  ["FOC returned", 18],
  ["Net FOC", 14],
  ["Total net qty", 15],
  ["Net sale amount (Ks)", 26],
];
function banner(value, backgroundColor, color, fontSize) {
  return [
    {
      value,
      type: String,
      columnSpan: columns.length,
      backgroundColor,
      color,
      fontSize,
      fontWeight: "bold",
      wrap: true,
    },
    ...Array(columns.length - 1).fill(null),
  ];
}

export async function exportDistribution({
  rows,
  totalAmount,
  productCodes,
  username,
  scope,
  query,
  filters,
}) {
  const amountCell = (value, backgroundColor) => ({
    value,
    type: Number,
    format: "#,##0;[Red](#,##0);0",
    fontWeight: "bold",
    backgroundColor,
    align: "right",
  });
  const data = [
    banner("Beximco Pharma  /  Distribution report", "#16468A", "#FFFFFF", 15),
    banner(
      [scope, query.trim() && "Search: " + query.trim()]
        .filter(Boolean)
        .join("  /  "),
      "#EFF5FF",
      "#223A60",
      11,
    ),
    columns.map(([value], i) => ({
      value,
      fontWeight: "bold",
      color: "#FFFFFF",
      backgroundColor:
        i >= 6 && i < 9 ? "#08765A" : i >= 3 && i < 6 ? "#165DCC" : "#334B6A",
    })),
    ...rows.map((r, index) => {
      const shade = index % 2 ? "#F4F7FC" : "#FFFFFF";
      return [
        ...[r.name, productCodes.get(r.product) ?? "", username(r.dist)].map(
          (value) => ({
            value: String(value),
            type: String,
            wrap: true,
            backgroundColor: shade,
          }),
        ),
        ...[
          r.sale.delivered,
          r.sale.returned,
          r.sale.net,
          r.foc.delivered,
          r.foc.returned,
          r.foc.net,
          r.sale.net + r.foc.net,
        ].map((value, i) => ({
          value: formatQuantity(value, r.units),
          type: String,
          wrap: true,
          align: "right",
          backgroundColor:
            i === 2
              ? "#EAF2FF"
              : i === 5
                ? "#E4F7EF"
                : i === 6
                  ? "#E7ECF5"
                  : shade,
          ...([2, 5, 6].includes(i) ? { fontWeight: "bold" } : {}),
        })),
        amountCell(r.netAmount, shade),
      ];
    }),
    [
      {
        value: "Total net sale amount (Ks)",
        columnSpan: columns.length - 1,
        backgroundColor: "#EAF2FF",
        fontWeight: "bold",
        align: "right",
      },
      ...Array(columns.length - 2).fill(null),
      amountCell(totalAmount, "#EAF2FF"),
    ],
  ];
  const blob = await writeExcelFile(data, {
    sheet: "Distribution",
    columns: columns.map(([, width], i) => ({ width: i >= 3 ? 30 : width })),
    stickyRowsCount: 3,
    showGridLines: false,
    orientation: "landscape",
  }).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    "Distribution-" +
    (filters.from || "start") +
    "-to-" +
    (filters.to || "latest") +
    ".xlsx";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
