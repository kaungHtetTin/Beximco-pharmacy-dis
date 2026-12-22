<?php
function product($id, $dist = null)
{
    $p = record($id, "Products");
    check(
        $p["active"] && (!$dist || $p["dist"] === $dist),
        "Product unavailable for this distributor",
    );
    return $p;
}
function unitOf($p, $name)
{
    foreach ($p["units"] as $u) {
        if ($u["unit"] === $name) {
            return $u;
        }
    }
    check(false, "Unknown unit");
}
function setupProduct($d, $old)
{
    $dist = account($d["dist"], "Distributor")["code"];
    $units = [];
    $seen = [];
    foreach ($d["units"] as $u) {
        $unit = requiredText($u["unit"]);
        check(!isset($seen[$unit]), "Duplicate unit");
        $seen[$unit] = true;
        $units[] = [
            "unit" => $unit,
            "factor" => num($u["factor"]),
            "price" => num($u["price"], 1, 100000000),
            "discount" => num($u["discount"], 0, 100),
        ];
    }
    check(
        $units && min(array_column($units, "factor")) === 1,
        "Base unit factor must be 1",
    );
    $tiers = [];
    $taken = [];
    foreach ($d["tiers"] ?? [] as $t) {
        $buy = num($t["buy"]);
        check(!isset($taken[$buy]), "Duplicate threshold");
        $taken[$buy] = 1;
        $factor = unitOf(["units" => $units], $t["unit"])["factor"];
        $gifts = [];
        foreach ($t["gifts"] as $g) {
            $id =
                empty($g["product"]) || $g["product"] == ($old["id"] ?? 0)
                    ? 0
                    : num($g["product"]);
            unitOf($id ? product($id, $dist) : ["units" => $units], $g["unit"]);
            $gifts[] = [
                "product" => $id,
                "unit" => $g["unit"],
                "qty" => num($g["qty"]),
            ];
        }
        check($gifts, "Choose free items");
        $tiers[] = [
            "buy" => $buy,
            "unit" => $t["unit"],
            "threshold" => $factor * $buy,
            "gifts" => $gifts,
        ];
    }
    usort($tiers, fn($a, $b) => $b["threshold"] <=> $a["threshold"]);
    check(
        count(array_unique(array_column($tiers, "threshold"))) ===
            count($tiers),
        "Duplicate equivalent tiers",
    );
    if ($old) {
        foreach (
            query(
                "SELECT * FROM records WHERE kind='Products' AND id<>? FOR UPDATE",
                $old["id"],
            )
            as $row
        ) {
            $other = unpackRow($row);
            foreach ($other["tiers"] as $tier) {
                foreach ($tier["gifts"] as $gift) {
                    if ($gift["product"] == $old["id"]) {
                        check(
                            $other["dist"] === $dist &&
                                !empty($d["active"]) &&
                                isset($seen[$gift["unit"]]),
                            "Update linked FOC rules first",
                        );
                    }
                };
            }
        };
    }
    return [
        "code" => requiredText($d["code"]),
        "name" => requiredText($d["name"]),
        "active" => !empty($d["active"]),
        "method" =>
            ($d["method"] ?? "") === "Cumulative" ? "Cumulative" : "Highest",
        "units" => $units,
        "tiers" => $tiers,
    ];
}
function quoteOrder($d, $old = null)
{
    $dist = account($d["dist"], "Distributor")["code"];
    $catalog = $old["catalog"] ?? [];
    $lines = [];
    $counts = [];
    $total = 0;
    $get = function ($id) use (&$catalog, $dist) {
        return $catalog[$id] ??= product($id, $dist);
    };
    foreach ($d["items"] as $item) {
        $id = num($item["product"]);
        $p = $get($id);
        $unit = unitOf($p, $item["unit"]);
        $qty = num($item["qty"]);
        $amount = (int) round(
            ($qty * $unit["price"] * (100 - $unit["discount"])) / 100,
        );
        $total += $amount;
        $counts[$id] = ($counts[$id] ?? 0) + $unit["factor"] * $qty;
        $lines[] =
            [
                "product" => $id,
                "name" => $p["name"],
                "qty" => $qty,
                "amount" => $amount,
                "free" => false,
            ] + $unit;
    }
    check($lines && $total < 1e14, "Add items or reduce total");
    foreach ($counts as $id => $count) {
        $p = $get($id);
        foreach ($p["tiers"] as $tier) {
            $n = intdiv($count, $tier["threshold"]);
            if ($p["method"] === "Highest") {
                $n = min(1, $n);
            }
            foreach ($tier["gifts"] as $g) {
                $gid = $g["product"] ?: $id;
                $gift = $get($gid);
                if (!$n) {
                    continue;
                }
                $lines[] = [
                    "product" => $gid,
                    "name" => $gift["name"],
                    "unit" => $g["unit"],
                    "factor" => unitOf($gift, $g["unit"])["factor"],
                    "qty" => num($g["qty"] * $n),
                    "price" => 0,
                    "discount" => 0,
                    "amount" => 0,
                    "free" => true,
                ];
            }
            $count -= $tier["threshold"] * $n;
            if ($n && $p["method"] === "Highest") {
                break;
            }
        }
    }
    foreach ($lines as &$l) {
        $l += ["delivered" => 0, "returned" => 0, "cancelled" => 0];
    }
    return compact("lines", "total", "catalog");
}
function movement($o, $d, $action, $time = null)
{
    check($o["status"] !== "Cancelled", "Order cancelled");
    $changed = false;
    $amount = 0;
    $qtys = [];
    $pending = $sent = $back = 0;
    $reason = $action === "return" ? requiredText($d["reason"]) : "";
    foreach ($o["lines"] as $i => &$l) {
        $q = num($d["qtys"][$i] ?? 0, 0);
        $qtys[] = $q;
        $open = $l["qty"] - $l["delivered"] - $l["cancelled"];
        $return = $action === "return";
        check(
            $q <= ($return ? $l["delivered"] - $l["returned"] : $open),
            "Quantity exceeds available balance",
        );
        $field = $return ? "returned" : "delivered";
        $prior = $l[$field];
        $l[$field] += $q;
        $amount +=
            round(($l["amount"] * $l[$field]) / $l["qty"]) -
            round(($l["amount"] * $prior) / $l["qty"]);
        if (!$return && !empty($d["close"])) {
            $l["cancelled"] += $open - $q;
            $changed = $changed || $open > 0;
        }
        $changed = $changed || $q > 0;
        $pending += $l["qty"] - $l["delivered"] - $l["cancelled"];
        $sent += $l["delivered"];
        $back += $l["returned"];
    }
    check($changed && $sent, "Enter a quantity");
    $o["status"] = $pending
        ? "Partially delivered"
        : ($back
            ? ($back === $sent
                ? "Fully returned"
                : "Partially returned")
            : "Delivered");
    $o["events"][] = [
        "at" => $time ?: date("Y-m-d H:i:s"),
        "type" => $action,
        "amount" => (int) $amount,
        "qtys" => $qtys,
        "reason" => $reason,
        "closed" => !$return && !empty($d["close"]),
    ];
    return $o;
}
