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
function profileFields($code)
{
    $profile = query(
        "SELECT phone, photo FROM account_profiles WHERE code=?",
        $code,
    )->fetch();
    return [
        "phone" => $profile["phone"] ?? "",
        "photo" => !empty($profile["photo"])
            ? "data:image/jpeg;base64," . base64_encode($profile["photo"])
            : null,
    ];
}
function avatarBytes($data)
{
    if ($data === null) {
        return null;
    }
    $prefix = "data:image/jpeg;base64,";
    check(
        is_string($data) &&
            strlen($data) <= 350000 &&
            str_starts_with($data, $prefix),
        "Invalid profile photo",
    );
    $jpeg = base64_decode(substr($data, strlen($prefix)), true);
    $info = $jpeg ? @getimagesizefromstring($jpeg) : false;
    check(
        $info &&
            $info[2] === IMAGETYPE_JPEG &&
            $info[0] === 256 &&
            $info[1] === 256 &&
            str_ends_with($jpeg, "\xff\xd9"),
        "Invalid profile photo",
    );
    if (function_exists("imagecreatefromstring")) {
        $image = @imagecreatefromstring($jpeg);
        check($image, "Invalid profile photo");
        ob_start();
        imagejpeg($image, null, 90);
        $jpeg = ob_get_clean();
        check($jpeg, "Could not process photo");
    }
    return $jpeg;
}
function updateProfile($code, $d)
{
    $name = requiredText($d["name"] ?? "");
    check(
        preg_match('/^.{1,120}$/uD', $name),
        "Use a name of 120 characters or fewer",
    );
    $phone = $d["phone"] ?? "";
    check(
        is_string($phone) && preg_match('/^[0-9၀-၉+(). -]{0,40}$/uD', $phone),
        "Check your phone number",
    );
    $hash = query(
        "SELECT hash FROM accounts WHERE code=? AND active=1 FOR UPDATE",
        $code,
    )->fetchColumn();
    check($hash, "Account unavailable");
    $next = $d["newPassword"] ?? "";
    $current = $d["currentPassword"] ?? "";
    $confirm = $d["confirmPassword"] ?? "";
    if ($next !== "" || $current !== "" || $confirm !== "") {
        check(
            is_string($current) &&
                $current !== "" &&
                password_verify($current, $hash),
            "Current password is incorrect",
        );
        check(
            is_string($next) &&
                strlen($next) <= 72 &&
                preg_match('/^.{10,}$/uD', $next) &&
                !str_contains($next, "\0"),
            "Use at least 10 characters and at most 72 bytes",
        );
        check($next === $confirm, "New passwords do not match");
        check($next !== $current, "Choose a different password");
        $hash = password_hash($next, PASSWORD_DEFAULT);
    }
    $change = array_key_exists("photo", $d);
    $photo = $change ? avatarBytes($d["photo"]) : null;
    query(
        "UPDATE accounts SET name=?,hash=? WHERE code=?",
        $name,
        $hash,
        $code,
    );
    query(
        "INSERT INTO account_profiles(code,phone,photo) VALUES(?,?,?) ON DUPLICATE KEY UPDATE phone=?,photo=IF(?, ?,photo)",
        $code,
        trim($phone),
        $photo,
        trim($phone),
        (int) $change,
        $photo,
    );
    return $code;
}
function canUseFieldProfile($user, $profile)
{
    if ($profile["owner"] === $user["code"]) {
        return true;
    }
    $scope = staffScope($user["role"]);
    return in_array($user["role"], ["TM", "RSM"], true) && query(
        "SELECT 1 FROM accounts WHERE code=? AND ($scope)",
        $profile["owner"],
        ...staffParams($user),
    )->fetchColumn();
}

function selectedSpeciality($value, $optional = false, $previous = null)
{
    if ($optional && $value === "") {
        return "";
    }
    $name = requiredText($value);
    check(
        $name === $previous || in_array($name, specialityList(true)["names"], true),
        "Select an available speciality.",
    );
    return $name;
}

function manageSpecialities($owner, $action, $d)
{
    $catalog = specialityList(true);
    check(
        ($d["version"] ?? null) === $catalog["version"],
        "Specialities changed. Refresh and try again.",
    );
    $names = $catalog["names"];
    $previous = $d["previous"] ?? null;
    $index = array_search($previous, $names, true);
    if ($action === "DeleteSpeciality") {
        check($index !== false, "Speciality unavailable");
        array_splice($names, $index, 1);
    } else {
        $name = requiredText($d["name"] ?? null);
        foreach ($names as $i => $existing) {
            check(
                $i === $index || strcasecmp($existing, $name) !== 0,
                "Speciality already exists.",
            );
        }
        if ($previous === null) {
            $names[] = $name;
        } else {
            check($index !== false, "Speciality unavailable");
            $names[$index] = $name;
            // Rename current profiles only. Reports keep their original values.
            query(
                "UPDATE records SET payload=JSON_SET(payload, '$.speciality', ?),
                    version=version+1
                 WHERE kind IN ('Customers','Doctors')
                 AND BINARY JSON_UNQUOTE(JSON_EXTRACT(payload, '$.speciality')) = ?",
                $name,
                $previous,
            );
        }
    }
    return save(
        "SpecialityList", $owner, ["names" => $names], null,
        isset($catalog["id"]) ? $catalog : null, "specialities",
    );
}

function handle($u, $action, $d)
{
    $c = $u["code"];
    $role = $u["role"];
    $id = $d["id"] ?? null;
    if ($action === "Profile") {
        return updateProfile($c, $d);
    }
    if ($role === "Office") {
        if (in_array($action, ["Specialities", "DeleteSpeciality"], true)) {
            return manageSpecialities($c, $action, $d);
        }
        if ($action === "Users") {
            $code = requiredText($d["code"]);
            check(
                preg_match('/^[a-zA-Z0-9_-]{1,32}$/D', $code),
                "Invalid account code",
            );
            check(
                $code !== $c,
                "To edit your own account, open My profile. To change your password, choose Change password there. Refresh the app if needed.",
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
                    ["RSM", "TM", "MPO", "Distributor", "Office"],
                    true,
                ),
            );
            $pass = $d["password"] ?? "";
            check(
                ($existing && !$pass) || strlen($pass) >= 10,
                "Password requires 10 characters",
            );
            $tm = $d["role"] === "MPO" ? account($d["tm"], "TM")["code"] : null;
            $rsm = null;
            if ($d["role"] === "TM") {
                $parent = $d["rsm"] ?? ($existing["rsm"] ?? "");
                if ($parent !== "") {
                    $rsm = $parent === ($existing["rsm"] ?? null)
                        ? $parent
                        : account($parent, "RSM")["code"];
                }
            }
            $args = [
                requiredText($d["name"]),
                $d["role"],
                $tm,
                $rsm,
                (int) !empty($d["active"]),
                $pass
                    ? password_hash($pass, PASSWORD_DEFAULT)
                    : $existing["hash"],
                $code,
            ];
            query(
                $existing
                    ? "UPDATE accounts SET name=?,role=?,tm=?,rsm=?,active=?,hash=? WHERE code=?"
                    : "INSERT INTO accounts(name,role,tm,rsm,active,hash,code) VALUES(?,?,?,?,?,?,?)",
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
    check(
        $role === "MPO" ||
            (in_array($role, ["TM", "RSM"], true) && in_array($action, ["Customers", "Doctors", "Visits", "Calls"], true)),
        "Access denied",
    );
    if (in_array($action, ["Customers", "Doctors"])) {
        $p = [
            "name" => requiredText($d["name"]),
            "gps" => location($d, $action === "Doctors"),
        ];
        if ($action === "Customers") {
            $old = $id ? record($id, "Customers") : null;
            if ($old) {
                check(
                    $old["owner"] === $c &&
                        $old["version"] == ($d["version"] ?? null),
                    "Customer unavailable or changed",
                );
            }
            $type = $d["type"] ?? "";
            check(
                in_array($type, ["Pharmacy", "Clinic", "Hospital"], true),
                "Invalid customer type",
            );
            $pharmacy = $type === "Pharmacy";
            foreach (["contact", "doctorName", "speciality"] as $key) {
                check(is_string($d[$key] ?? ""), "Invalid customer details");
            }
            $p += [
                "address" => strval($d["address"] ?? ""),
                "phone" => strval($d["phone"] ?? ""),
                "type" => $type,
                "contact" => $pharmacy ? trim($d["contact"] ?? "") : "",
                "doctorName" => $pharmacy ? "" : trim($d["doctorName"] ?? ""),
                "speciality" => $pharmacy ? "" : selectedSpeciality(
                    trim($d["speciality"] ?? ""), true, $old["speciality"] ?? null,
                ),
            ];
            // Older clinics and hospitals could have a general contact.
            if (!$pharmacy && ($old["type"] ?? null) === $type) {
                $p["contact"] = $old["contact"] ?? "";
            }
            return save("Customers", $c, $p, null, $old);
        } else {
            $p += [
                "clinic" => requiredText($d["clinic"]),
                "speciality" => selectedSpeciality($d["speciality"] ?? null),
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
        check(canUseFieldProfile($u, $doc), "Doctor unavailable");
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
            "speciality" => selectedSpeciality(
                $d["speciality"] ?? $doc["speciality"],
            ),
            "gps" => location($d),
            "saleGps" => location(["gps" => $d["saleGps"] ?? ""]),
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
    check(canUseFieldProfile($u, $shop), "Customer unavailable");
    $p = [
        "customerId" => $shop["id"],
        "name" => $shop["name"],
        "address" => $shop["address"],
        "phone" => $shop["phone"],
        "gps" => location($d, $action === "Visits"),
        "note" => strval($d["note"] ?? ""),
        "tm" => $u["tm"],
    ];
    // Snapshot the customer independently of Doctor Call profiles.
    $details = [
        "type" => $shop["type"],
        "contact" => $shop["type"] === "Pharmacy" ? ($shop["contact"] ?? "") : "",
        "doctorName" => $shop["doctorName"] ?? "",
        "speciality" => $shop["speciality"] ?? "",
    ];
    $p += $details;
    // Store contact overrides on this visit or order, leaving the customer intact.
    foreach (["address", "phone"] as $field) {
        if (array_key_exists($field, $d)) {
            check(is_string($d[$field]), "Invalid contact details");
            $p[$field] = trim($d[$field]);
        }
    }
    if ($action === "Visits") {
        $p["saleGps"] = location(["gps" => $d["saleGps"] ?? ""]);
        return save($action, $c, $p);
    }
    check(in_array($d["payment"], ["Cash", "Credit", "Consignment"], true));
    $p += [
        "payment" => $d["payment"],
        "paid" => $o["paid"] ?? "Unpaid",
        "due" => $d["payment"] === "Credit" ? validDate($d["due"]) : "",
        "delivery" => validDate($d["delivery"], "Y-m-d\TH:i"),
        "rep" => $u["name"],
        "status" => "Pending",
        "events" => [],
    ];
    // Keep the original observation even if delivery details change later.
    if ($o) {
        $p += array_intersect_key($o, ["saleGps" => true, "logVisit" => true]);
    } else {
        $p["saleGps"] = location(["gps" => $d["saleGps"] ?? ""]);
        $p["logVisit"] = ($d["logVisit"] ?? false) === true;
    }
    $orderId = save("Orders", $c, $p + $quote, $d["dist"], $o);
    if (!$o && $p["logVisit"]) {
        save("Visits", $c, $details + [
            "orderId" => $orderId,
            "customerId" => $p["customerId"],
            "name" => $p["name"],
            "address" => $p["address"],
            "phone" => $p["phone"],
            "gps" => $p["gps"],
            "saleGps" => $p["saleGps"],
            "tm" => $p["tm"],
            "note" => "Order visit",
        ]);
    }
    return $orderId;
}
