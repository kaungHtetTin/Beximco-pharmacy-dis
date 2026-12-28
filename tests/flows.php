<?php
require __DIR__ . "/../app/Controller.php";
check(getenv("DEMO") === "1", "Use an isolated demo database");
function denied($fn)
{
    try {
        $fn();
    } catch (DomainException) {
        return;
    }
    throw new Exception("Expected rejection");
}
$db->beginTransaction();
try {
    $rep = account("Y-111");
    $hq = account("HQ");
    $dis = account("GHI");
    $tm = account("Y-110");
    $code = bin2hex(random_bytes(3));
    foreach ([$hq, $rep, $dis, $tm] as $actor) {
        $profile = [
            "name" => "Test " . $actor["role"],
            "phone" => "09123456",
            "code" => "OTHER",
            "role" => "Office",
            "tm" => "OTHER",
            "active" => false,
        ];
        check(handle($actor, "Profile", $profile) === $actor["code"]);
        $updated = account($actor["code"]);
        check(
            $updated["name"] === $profile["name"] &&
                $updated["role"] === $actor["role"] &&
                $updated["tm"] === $actor["tm"],
        );
        check(profileFields($actor["code"])["phone"] === "09123456");
        denied(
            fn() => handle(
                $actor,
                "Profile",
                $profile + ["photo" => "data:image/jpeg;base64,YWJj"],
            ),
        );
        denied(
            fn() => handle(
                $actor,
                "Profile",
                $profile + [
                    "currentPassword" => "wrong",
                    "newPassword" => "test password",
                    "confirmPassword" => "test password",
                ],
            ),
        );
    }
    $old = bin2hex(random_bytes(16));
    $new = bin2hex(random_bytes(16));
    query(
        "UPDATE accounts SET hash=? WHERE code='HQ'",
        password_hash($old, PASSWORD_DEFAULT),
    );
    denied(
        fn() => handle($hq, "Users", [
            "code" => "HQ",
            "editing" => true,
            "role" => "Office",
            "password" => $new,
            "active" => true,
            "name" => "Office",
        ]),
    );
    handle($hq, "Profile", [
        "name" => $hq["name"],
        "currentPassword" => $old,
        "newPassword" => $new,
        "confirmPassword" => $new,
    ]);
    $hash = query("SELECT hash FROM accounts WHERE code='HQ'")->fetchColumn();
    check(password_verify($new, $hash) && !password_verify($old, $hash));
    function make($code, $dist)
    {
        global $hq;
        return handle($hq, "Products", [
            "active" => true,
            "code" => $code,
            "name" => $code,
            "dist" => $dist,
            "units" => [
                [
                    "unit" => "Strip",
                    "factor" => 1,
                    "price" => 1800,
                    "discount" => 0,
                ],
                [
                    "unit" => "Box",
                    "factor" => 10,
                    "price" => 16000,
                    "discount" => 5,
                ],
            ],
        ]);
    }
    $gift = make("G$code", "GHI");
    $wrong = make("W$code", "JDS");
    $id = make("A$code", "GHI");
    $p = record($id, "Products");
    $p["tiers"] = [
        [
            "buy" => 10,
            "unit" => "Box",
            "gifts" => [["product" => $wrong, "unit" => "Strip", "qty" => 1]],
        ],
        [
            "buy" => 20,
            "unit" => "Box",
            "gifts" => [
                ["product" => 0, "unit" => "Box", "qty" => 3],
                ["product" => $gift, "unit" => "Strip", "qty" => 2],
            ],
        ],
    ];
    denied(fn() => handle($hq, "Products", $p));
    $p["tiers"][0]["gifts"][0]["product"] = $gift;
    handle($hq, "Products", $p);
    $gps = "16.8,96.2";
    $shop = handle($rep, "Customers", [
        "name" => "ဆေးဆိုင်",
        "type" => "Pharmacy",
        "address" => "Original street",
        "phone" => "0912345",
        "gps" => $gps,
    ]);
    $d = [
        "dist" => "GHI",
        "items" => [
            ["product" => $id, "unit" => "Box", "qty" => 34],
            ["product" => $id, "unit" => "Strip", "qty" => 10],
        ],
        "payment" => "Credit",
        "due" => "2027-02-19",
        "customerId" => $shop,
        "delivery" => "2027-01-15T12:30",
    ];
    $q = handle($rep, "quote", $d);
    check(count($q["lines"]) === 4 && $q["total"] === 534800);
    $p = record($id, "Products");
    $p["method"] = "Cumulative";
    handle($hq, "Products", $p);
    $q = handle($rep, "quote", $d);
    check(count($q["lines"]) === 5);
    $d += ["confirmed" => $q["total"], "preview" => $q["lines"]];
    denied(fn() => handle($rep, "Orders", array_replace($d, ["due" => ""])));
    denied(
        fn() => handle($rep, "Orders", array_replace($d, ["dist" => "JDS"])),
    );
    denied(fn() => handle($tm, "Orders", $d));
    $doc = handle($rep, "Doctors", [
        "name" => "Test",
        "clinic" => "Clinic",
        "speciality" => "GP",
        "gps" => $gps,
    ]);
    $counts = fn() => query("SELECT COUNT(*) FROM records WHERE kind IN ('Doctors','Calls')")->fetchColumn();
    $beforeDoctors = $counts();
    $pharmacy = handle($rep, "Customers", [
        "type" => "Pharmacy", "name" => "Green", "contact" => "Min",
        "doctorName" => "Ignore", "speciality" => "GP",
    ]);
    $store = record($pharmacy, "Customers");
    check($store["contact"] === "Min" && $store["doctorName"] === "" && $store["speciality"] === "");
    $clinic = handle($rep, "Customers", ["name"=>"River Clinic", "type"=>"Clinic"]);
    $blank = record($clinic, "Customers");
    check($blank["doctorName"] === "" && $blank["speciality"] === "");
    denied(fn()=>handle($tm,"Customers",$blank));
    $updated = ["doctorName"=>"Dr. River", "speciality"=>"GP", "contact"=>"ignored"] + $blank;
    check(handle($rep,"Customers",$updated) === $clinic);
    denied(fn()=>handle($rep,"Customers",$updated));
    $clinicRow=record($clinic,"Customers");
    check($clinicRow["contact"] === "" && $clinicRow["doctorName"] === "Dr. River");
    $clinical = ["customerId"=>$clinic, "saleGps"=>$gps, "logVisit"=>true, "doctorId"=>$doc,"doctorName"=>"Incorrect"] + $d;
    $clinicOrder=record(handle($rep,"Orders",$clinical),"Orders");
    $clinicVisit=record(query("SELECT MAX(id) FROM records WHERE kind='Visits'")->fetchColumn(),"Visits");
    $hospital=handle($rep,"Customers",["type"=>"Hospital","name"=>"City Hospital","speciality"=>"GP","doctorName"=>"Dr. River"]);
    $hospitalVisit=record(handle($rep,"Visits",["customerId"=>$hospital,"gps"=>$gps,"saleGps"=>$gps]),"Visits");
    foreach([$clinicOrder,$clinicVisit,$hospitalVisit] as $row) {
        check($row["doctorName"] === "Dr. River" && $row["speciality"] === "GP" && !isset($row["doctorId"]));
    }
    check($counts() === $beforeDoctors);
    $d += ["doctorId" => $doc, "doctorName" => "Incorrect"];
    $d += [
        "address" => "Delivery street",
        "phone" => "0987654",
        "gps" => "16.91,96.22",
    ];
    denied(fn() => handle($rep, "Orders", $d));
    denied(fn() => handle($rep, "Orders", $d + ["saleGps" => "91,96"]));
    $d["saleGps"] = "16.81,96.19";
    $countVisits = fn() => (int) query(
        "SELECT COUNT(*) FROM records WHERE kind='Visits'",
    )->fetchColumn();
    $before = $countVisits();
    $first = handle($rep, "Orders", $d);
    check(record($first, "Orders")["paid"] === "Unpaid");
    $d["paid"] = "Paid";
    check($countVisits() === $before);
    $d["logVisit"] = true;
    $order = handle($rep, "Orders", $d);
    check($countVisits() === $before + 1);
    $linked = record(
        query("SELECT MAX(id) FROM records WHERE kind='Visits'")->fetchColumn(),
        "Visits",
    );
    check(
        $linked["orderId"] === $order &&
            $linked["saleGps"] === $d["saleGps"] &&
            $linked["gps"] === $d["gps"],
    );
    $saved = record($order, "Orders");
    check(
        $saved["paid"] === "Unpaid" &&
        $saved["doctorName"] === "" &&
            !isset($saved["doctorId"]) &&
            $saved["gps"] === "16.91,96.22" &&
            $saved["address"] === "Delivery street" &&
            $saved["phone"] === "0987654",
    );
    $p = record($id, "Products");
    $p["units"][0]["price"] = 5000;
    handle($hq, "Products", $p);
    $d += ["id" => $order, "version" => 1];
    check(handle($rep, "quote", $d)["total"] === 534800);
    $d["saleGps"] = "0,0";
    $d["gps"] = "";
    $d["address"] = "New delivery street";
    $d["phone"] = "";
    handle($rep, "Orders", $d);
    check(
        record($order, "Orders")["paid"] === "Unpaid" &&
        record($order, "Orders")["saleGps"] === "16.81,96.19" &&
            $countVisits() === $before + 1,
    );
    $original = record($shop, "Customers");
    check(
        $original["gps"] === $gps &&
            $original["address"] === "Original street" &&
            $original["phone"] === "0912345",
    );
    denied(
        fn() => handle(account("Y-112"), "cancel", [
            "id" => $order,
            "version" => 2,
        ]),
    );
    $a = ["id" => $order, "version" => 2, "qtys" => [10, 0, 2]];
    denied(fn() => handle(account("JDS"), "deliver", $a));
    handle($dis, "deliver", $a);
    denied(fn() => handle($dis, "deliver", $a));
    $a["version"]++;
    denied(fn() => handle($rep, "cancel", $a));
    $a["qtys"] = [11];
    $a["reason"] = "damaged";
    denied(fn() => handle($dis, "return", $a));
    $a["qtys"] = [1, 0, 1];
    handle($dis, "return", $a);
    $a["version"]++;
    $a["qtys"] = [5];
    $a["close"] = true;
    handle($dis, "deliver", $a);
    $o = record($order, "Orders");
    check(
        $o["lines"][0]["cancelled"] === 19 &&
            $o["lines"][2]["returned"] === 1 &&
            $o["status"] === "Partially returned",
    );
    check(array_column($o["events"], "amount") === [152000, 15200, 76000]);
    $site = ["customerId" => $shop, "gps" => $gps];
    denied(fn() => handle($rep, "Visits", $site));
    denied(fn() => handle($rep, "Visits", $site + ["saleGps" => "0,181"]));
    $position = "16.799,96.155";
    $visit = handle($rep, "Visits", $site + ["saleGps" => $position]);
    check(record($visit, "Visits")["address"] === $original["address"]);
    $changes = [
        "saleGps" => $position,
        "customerId" => $shop,
        "address" => "မြန်မာလမ်း",
        "phone" => "0900012",
        "gps" => "16.83,96.15",
    ];
    $visit = handle($rep, "Visits", $changes);
    $snapshot = record($visit, "Visits");
    foreach ($changes as $key => $expected) {
        check($snapshot[$key] === $expected);
    }
    check(record($shop, "Customers") === $original);
    denied(
        fn() => handle($rep, "Visits", array_replace($changes, ["gps" => ""])),
    );
    denied(fn() => handle(account("Y-112"), "Visits", $changes));
    $call = [
        "doctor" => $doc,
        "gps" => $gps,
        "materials" => ["Sample"],
        "items" => $d["items"],
        "promoted" => [$id],
    ];
    denied(fn() => handle($rep, "Calls", $call));
    denied(fn() => handle($rep, "Calls", $call + ["saleGps" => "-91,0"]));
    $call["saleGps"] = $position;
    $profile = record($doc, "Doctors");
    $baseline = record(handle($rep, "Calls", $call), "Calls");
    check(
        $baseline["clinic"] === $profile["clinic"] &&
            $baseline["speciality"] === $profile["speciality"],
    );
    $overrides = [
        "clinic" => "မြို့မဆေးခန်း",
        "speciality" => "Neuro",
        "gps" => "16.73,96.12",
    ];
    $savedCall = record(handle($rep, "Calls", $overrides + $call), "Calls");
    check($savedCall["saleGps"] === $position);
    foreach ([$rep, $tm, $hq] as $viewer) {
        $visible = array_column(scope($viewer)["rows"], null, "id");
        foreach ([$visit, $savedCall["id"]] as $reportId) {
            check($visible[$reportId]["saleGps"] === $position);
        }
    }
    foreach ($overrides as $key => $value) {
        check($savedCall[$key] === $value);
    }
    check(record($doc, "Doctors") === $profile);
    check(record($baseline["id"], "Calls") === $baseline);
    foreach (["clinic", "speciality", "gps"] as $key) {
        denied(fn() => handle($rep, "Calls", [$key => ""] + $call));
    }
    denied(fn() => handle(account("Y-112"), "Calls", $overrides + $call));
    handle($rep, "Samples", [
        "date" => date("Y-m-d"),
        "source" => "HQ",
        "items" => $d["items"],
    ]);
    foreach (scope($dis)["rows"] as $r) {
        check(
            in_array($r["kind"], ["Orders", "Products"]) &&
                $r["dist"] === "GHI" &&
                !isset($r["catalog"]) &&
                !isset($r["saleGps"]) &&
                !isset($r["logVisit"]),
        );
        if ($r["id"] === $order) {
            check(
                $r["gps"] === "" &&
                    $r["address"] === "New delivery street" &&
                    $r["phone"] === "",
            );
        }
    }
    foreach (scope(account("Y-112"))["rows"] as $r) {
        check($r["owner"] !== "Y-111");
    }
    $copy = array_diff_key($original, ["id"=>1,"version"=>1]);
    $ownShop = handle($tm, "Customers", $copy);
    $ownDoctor = handle($tm, "Doctors", $profile);
    $tmReports = [
        handle($tm, "Visits", $changes),
        handle($tm, "Calls", $call),
        handle($tm, "Visits", ["customerId" => $ownShop] + $changes),
        handle($tm, "Calls", ["doctor" => $ownDoctor] + $call),
    ];
    foreach ([$tm, $hq, $dis, $rep] as $viewer) {
        $visible = array_column(scope($viewer)["rows"], null, "id");
        foreach ($tmReports as $rid) {
            if (in_array($viewer["role"], ["Office", "TM"])) {
                check($visible[$rid]["owner"] === $tm["code"]);
                check($visible[$rid]["saleGps"] === $position);
            } else {
                check(!isset($visible[$rid]));
            }
        }
    }
    denied(fn() => handle($tm, "Visits", $site));
    denied(fn() => handle($tm, "Calls", ["saleGps" => ""] + $call));
    denied(fn() => handle($tm, "quote", $d));
    denied(fn() => handle($tm, "cancel", ["id" => $order]));
    denied(fn() => handle($rep, "Visits", ["customerId" => $ownShop] + $changes));
    $team = scope($tm);
    check(in_array($order, array_column($team["rows"], "id")));
    $catalog = array_column($team["rows"], null, "id");
    check($catalog[$id]["units"] === record($id, "Products")["units"]);
    check($catalog[$wrong]["kind"] === "Products");
    denied(fn() => handle($tm, "Products", $catalog[$id]));
    $newAccount = fn($role, $prefix, $parent = []) => handle($hq, "Users", $parent + [
        "role" => $role, "code" => $prefix . $code, "name" => $prefix,
        "password" => bin2hex(random_bytes(12)), "active" => true,
    ]);
    $region = account($newAccount("RSM", "region"));
    $outside = account($newAccount("RSM", "outside"));
    $setParent = fn($parent) => handle($hq, "Users", ["editing"=>true, "rsm"=>$parent] + $tm);
    denied(fn() => $setParent($rep["code"]));
    $setParent($region["code"]);
    $tm2 = $newAccount("TM", "second", ["rsm"=>$region["code"]]);
    $rep2 = account($newAccount("MPO", "other", ["tm"=>$tm2]));
    $shop2 = handle($rep2, "Customers", $copy);
    $regionVisit = handle($region, "Visits", ["customerId"=>$shop2] + $changes);
    $regionCall = handle($region, "Calls", ["doctor"=>$ownDoctor] + $call);
    $view = scope($region);
    $ids = array_column($view["rows"], "id");
    foreach ([$order, $regionVisit, $regionCall, $shop2, $visit, ...$tmReports] as $rid) {
        check(in_array($rid, $ids));
    }
    check(isset($view["monthly"][$rep["code"]]));
    foreach ([$outside, $tm, $rep, $dis] as $other) {
        $otherIds = array_column(scope($other)["rows"], "id");
        check(!in_array($regionVisit, $otherIds) && !in_array($regionCall, $otherIds));
    }
    denied(fn() => handle($outside, "Calls", $call));
    denied(fn() => handle($outside, "Visits", $changes));
    foreach (["Orders","quote","deliver","return","cancel","Samples","Users","Targets","Products"] as $action) {
        denied(fn() => handle($region, $action, $d));
    }
    $setParent($outside["code"]);
    check(!in_array($order, array_column(scope($region)["rows"], "id")));
    check(in_array($order, array_column(scope($outside)["rows"], "id")));
    check(!isset(scope($region)["monthly"][$rep["code"]]));
    denied(fn() => handle($region, "Visits", $changes));
    $version = scope($hq)["specialityVersion"];
    $new = ["version" => $version, "name" => "Skin $code"];
    foreach ([$rep, $tm, $region, $dis] as $actor) {
        denied(fn() => handle($actor, "Specialities", $new));
        denied(fn() => handle($actor, "DeleteSpeciality", $new));
    }
    handle($hq, "Specialities", $new);
    denied(fn() => handle($hq, "Specialities", $new));
    $version++;
    denied(fn() => handle($hq, "Specialities", [
        "version" => $version, "name" => " skin $code ",
    ]));
    foreach ([$rep, $tm, $region, $hq] as $actor) {
        check(in_array($new["name"], scope($actor)["specialities"], true));
    }
    check(!isset(scope($dis)["specialities"]));
    $fields = ["name" => "River", "speciality" => $new["name"], "gps" => $gps];
    $customer = handle($rep, "Customers", ["type" => "Clinic"] + $fields);
    $doctor = handle($rep, "Doctors", ["clinic" => "Hill"] + $fields);
    $history = handle($rep, "Visits", ["customerId" => $customer] + $changes);
    $renamed = "Skin care $code";
    handle($hq, "Specialities", [
        "previous" => $new["name"], "name" => $renamed, "version" => $version++,
    ]);
    check(record($customer, "Customers")["speciality"] === $renamed);
    check(record($doctor, "Doctors")["speciality"] === $renamed);
    check(record($history, "Visits")["speciality"] === $new["name"]);
    handle($hq, "DeleteSpeciality", [
        "previous" => $renamed, "version" => $version,
    ]);
    check(!in_array($renamed, scope($rep)["specialities"], true));
    check(record($doctor, "Doctors")["speciality"] === $renamed);
    denied(fn() => handle($rep, "Doctors", [
        "clinic" => "New", "speciality" => $renamed,
    ] + $fields));
    echo "Speciality permissions, selectors, rename and deletion passed.\n";
    echo "RSM access and reassignment passed.\n";
    echo "Pricing, FOC, permissions, credit, snapshots, delivery, returns, visits, samples passed.\n";
} finally {
    $db->rollBack();
}
