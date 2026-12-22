<?php
require_once __DIR__ . "/Model.php";
require_once __DIR__ . "/Sales.php";
function location($d, $required = true)
{
    $gps = $d["gps"] ?? "";
    if (!$gps && !$required) {
        return "";
    }
    check(
        is_string($gps) &&
            preg_match('/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/D', $gps, $m) &&
            abs($m[1]) <= 90 &&
            abs($m[2]) <= 180,
        "Capture a valid location",
    );
    return $gps;
}
function samples($rows)
{
    $list = [];
    foreach ($rows as $x) {
        $p = product($x["product"]);
        unitOf($p, $x["unit"]);
        $list[] = [
            "name" => $p["name"],
            "product" => $p["id"],
            "unit" => $x["unit"],
            "qty" => num($x["qty"]),
        ];
    }
    return $list;
}
function handle($u, $action, $d)
{
    $c = $u["code"];
    $role = $u["role"];
    $id = $d["id"] ?? null;
    if ($role === "Office") {
        if ($action === "Users") {
            $code = requiredText($d["code"]);
            check(
                preg_match('/^[a-zA-Z0-9_-]{1,32}$/D', $code) && $code !== $c,
                "Invalid account code",
            );
            $existing = query(
                "SELECT * FROM accounts WHERE code=? FOR UPDATE",
                $code,
            )->fetch();
            check(
                !$existing ||
                    (!empty($d["editing"]) &&
                        $existing["code"] === $code &&
                        $existing["role"] === $d["role"]),
                "Code already exists",
            );
            check(
                in_array(
                    $d["role"],
                    ["TM", "MPO", "Distributor", "Office"],
                    true,
                ),
            );
            $pass = $d["password"] ?? "";
            check(
                ($existing && !$pass) || strlen($pass) >= 10,
                "Password requires 10 characters",
            );
            $tm = $d["role"] === "MPO" ? account($d["tm"], "TM")["code"] : null;
            $args = [
                requiredText($d["name"]),
                $d["role"],
                $tm,
                (int) !empty($d["active"]),
                $pass
                    ? password_hash($pass, PASSWORD_DEFAULT)
                    : $existing["hash"],
                $code,
            ];
            query(
                $existing
                    ? "UPDATE accounts SET name=?,role=?,tm=?,active=?,hash=? WHERE code=?"
                    : "INSERT INTO accounts(name,role,tm,active,hash,code) VALUES(?,?,?,?,?,?)",
                ...$args,
            );
            return $code;
        }
        if ($action === "Products") {
            $old = $id ? record($id, $action) : null;
            if ($old) {
                check($old["version"] == $d["version"], "Refresh stale record");
            }
            $p = setupProduct($d, $old);
            return save($action, $c, $p, $d["dist"], $old, "sku:" . $p["code"]);
        }
        if ($action === "Targets") {
            $owner = account($d["owner"], "MPO")["code"];
            $month = validDate($d["month"], "Y-m");
            $key = "$owner:$month";
            $r = query(
                "SELECT id FROM records WHERE unique_key=? FOR UPDATE",
                $key,
            )->fetch();
            return save(
                $action,
                $owner,
                [
                    "month" => $month,
                    "target" => num($d["target"], 1, 1000000000000),
                ],
                null,
                $r,
                $key,
            );
        }
    }
    if ($role === "Distributor" && in_array($action, ["deliver", "return"])) {
        $o = record($id, "Orders");
        check(
            $o["dist"] === $c && $o["version"] == $d["version"],
            "Unavailable or changed order",
        );
        return save("Orders", $o["owner"], movement($o, $d, $action), $c, $o);
    }
    check($role === "MPO", "Access denied");
    if (in_array($action, ["Customers", "Doctors"])) {
        $p = [
            "name" => requiredText($d["name"]),
            "gps" => location($d, $action === "Doctors"),
        ];
        if ($action === "Customers") {
            $p += [
                "address" => strval($d["address"] ?? ""),
                "phone" => strval($d["phone"] ?? ""),
                "contact" => strval($d["contact"] ?? ""),
                "type" => requiredText($d["type"]),
            ];
        } else {
            $p += [
                "clinic" => requiredText($d["clinic"]),
                "speciality" => requiredText($d["speciality"]),
            ];
        }
        return save($action, $c, $p);
    }
    if ($action === "Samples") {
        $items = samples($d["items"]);
        check($items);
        return save($action, $c, [
            "items" => $items,
            "date" => validDate($d["date"]),
            "source" => requiredText($d["source"]),
            "note" => strval($d["note"] ?? ""),
            "tm" => $u["tm"],
        ]);
    }
    if ($action === "Calls") {
        $doc = record($d["doctor"], "Doctors");
        check($doc["owner"] === $c);
        $promoted = [];
        foreach ($d["promoted"] as $pid) {
            $promoted[] = product($pid)["name"];
        }
        check($promoted, "Choose promoted products");
        $m = array_values(
            array_intersect(
                ["Literature", "Sample", "Other"],
                $d["materials"] ?? [],
            ),
        );
        $items = samples($d["items"] ?? []);
        check(
            in_array("Sample", $m) === count($items) > 0,
            "Check sample quantities",
        );
        return save($action, $c, [
            "doctor" => $doc["id"],
            "name" => $doc["name"],
            "clinic" => requiredText($d["clinic"] ?? $doc["clinic"]),
            "speciality" => requiredText(
                $d["speciality"] ?? $doc["speciality"],
            ),
            "gps" => location($d),
            "promoted" => $promoted,
            "materials" => $m,
            "items" => $items,
            "note" => in_array("Other", $m) ? requiredText($d["note"]) : "",
        ]);
    }
    if (in_array($action, ["Orders", "quote", "cancel"])) {
        $o = $id ? record($id, "Orders") : null;
        if ($o) {
            check(
                $o["owner"] === $c &&
                    $o["status"] === "Pending" &&
                    $o["version"] == $d["version"],
                "Order locked or changed",
            );
        }
        if ($action === "cancel") {
            check($o);
            $o["status"] = "Cancelled";
            return save("Orders", $c, $o, $o["dist"], $o);
        }
        check(!$o || $o["dist"] === $d["dist"]);
        $quote = quoteOrder($d, $o);
        if ($action === "quote") {
            return array_diff_key($quote, ["catalog" => 1]);
        }
        check(
            ($d["confirmed"] ?? null) === $quote["total"] &&
                ($d["preview"] ?? []) == $quote["lines"],
            "Prices changed. Review the quote again.",
        );
    }
    check(in_array($action, ["Visits", "Orders"]));
    $shop = record($d["customerId"], "Customers");
    check($shop["owner"] === $c);
    $p = [
        "customerId" => $shop["id"],
        "name" => $shop["name"],
        "address" => $shop["address"],
        "phone" => $shop["phone"],
        "gps" => location($d, $action === "Visits"),
        "note" => strval($d["note"] ?? ""),
        "tm" => $u["tm"],
    ];
    // Store contact overrides on this visit or order, leaving the customer intact.
    foreach (["address", "phone"] as $field) {
        if (array_key_exists($field, $d)) {
            check(is_string($d[$field]), "Invalid contact details");
            $p[$field] = trim($d[$field]);
        }
    }
    if ($action === "Visits") {
        return save($action, $c, $p);
    }
    check(
        in_array($d["payment"], ["Cash", "Credit", "Consignment"]) &&
            in_array($d["paid"], ["Paid", "Unpaid", "Partially paid"]),
    );
    $doctor = null;
    if (isset($d["doctorId"])) {
        $doctor = record($d["doctorId"], "Doctors");
        check($doctor["owner"] === $c, "Doctor unavailable");
    }
    $p += [
        "payment" => $d["payment"],
        "paid" => $d["paid"],
        "due" => $d["payment"] === "Credit" ? validDate($d["due"]) : "",
        "doctorId" => $doctor["id"] ?? null,
        "doctorName" => $doctor["name"] ?? strval($d["doctorName"] ?? ""),
        "delivery" => validDate($d["delivery"], "Y-m-d\TH:i"),
        "rep" => $u["name"],
        "status" => "Pending",
        "events" => [],
    ];
    return save("Orders", $c, $p + $quote, $d["dist"], $o);
}
