<?php
require __DIR__ . "/app/Controller.php";
$db->exec(file_get_contents(__DIR__ . "/schema.sql"));
if (query("SELECT count(*) FROM accounts")->fetchColumn()) {
    exit("Already initialized\n");
}
$demo = getenv("DEMO") === "1";
$pw = getenv("ADMIN_PASSWORD");
check($demo || strlen($pw) >= 12, "Set ADMIN_PASSWORD");
$db->beginTransaction();
query("INSERT INTO environment_settings(id,demo) VALUES(1,?)", (int) $demo);
function user($code, $name, $role, $tm = null)
{
    global $demo, $pw;
    query(
        "INSERT INTO accounts(code,name,role,tm,hash) VALUES(?,?,?,?,?)",
        $code,
        $name,
        $role,
        $tm,
        password_hash(
            $demo ? bin2hex(random_bytes(24)) : $pw,
            PASSWORD_DEFAULT,
        ),
    );
}
user("HQ", $demo ? "May Thiri" : "Company Office", "Office");
if (!$demo) {
    $db->commit();
    exit();
}
user("Y-110", "Kyaw Min", "TM");
user("GHI", "GHI Distribution", "Distributor");
user("JDS", "JDS Medical", "Distributor");
$reps = [
    "Y-111" => "Thiri Aung",
    "Y-112" => "Min Khant",
    "Y-113" => "Hnin Wai",
    "Y-114" => "Zaw Lin",
    "Y-115" => "Su Mon",
];
foreach ($reps as $code => $name) {
    user($code, $name, "MPO", "Y-110");
    save(
        "Targets",
        $code,
        ["month" => date("Y-m"), "target" => 12000000],
        null,
        null,
        $code . ":" . date("Y-m"),
    );
}
foreach (
    [
        "Vitamin C 500 mg",
        "Paracetamol 500 mg",
        "Omeprazole 20 mg",
        "Cetirizine 10 mg",
        "Metformin 500 mg",
        "Amlodipine 5 mg",
    ]
    as $i => $name
) {
    $dist = $i < 4 ? "GHI" : "JDS";
    $ids[] = handle(account("HQ"), "Products", [
        "code" => "MED-10" . $i,
        "name" => $name,
        "dist" => $dist,
        "active" => 1,
        "units" => [
            [
                "unit" => "Strip",
                "factor" => 1,
                "price" => 1800 + 200 * $i,
                "discount" => 0,
            ],
            [
                "unit" => "Box",
                "factor" => 10,
                "price" => 16000 + 2000 * $i,
                "discount" => $i === 2 ? 5 : 0,
            ],
        ],
        "method" => "Cumulative",
        "tiers" =>
            $i === 1
                ? [
                    [
                        "buy" => 10,
                        "unit" => "Box",
                        "gifts" => [
                            [
                                "unit" => "Strip",
                                "product" => $ids[0],
                                "qty" => 2,
                            ],
                        ],
                    ],
                    [
                        "buy" => 20,
                        "unit" => "Box",
                        "gifts" => [
                            ["unit" => "Box", "product" => 0, "qty" => 3],
                        ],
                    ],
                ]
                : [],
    ]);
}
$shops = [
    "Shwe Pyi Pharmacy",
    "Mya Thida Clinic",
    "Royal Care Pharmacy",
    "Aung Yadanar Hospital",
    "Cherry Pharmacy",
    "Thukha Clinic",
    "Mingalar Pharmacy",
    "City Care Pharmacy",
];
for ($day = 13; $day >= 0; $day--) {
    for (
        $j = 0;
        $j < [8, 10, 7, 9, 11, 8, 6, 9, 12, 8, 10, 7, 11, 9][$day];
        $j++
    ) {
        $c = array_keys($reps)[$j % 5];
        $idx = $j % 8;
        $name = $shops[$idx];
        $t = date(
            "Y-m-d H:i:s",
            time() - 86400 * $day - ($j < 12 ? 12 - $j : 0) * 120,
        );
        $shop = $book[$c][$idx] ??= save(
            "Customers",
            $c,
            [
                "name" => $name,
                "type" => str_contains($name, "Clinic") ? "Clinic" : "Pharmacy",
                "phone" => "",
                "address" => "Yangon",
                "gps" => "16.82,96.15",
            ],
            null,
            null,
            null,
            $t,
        );
        $p = [
            "name" => $name,
            "customerId" => $shop,
            "tm" => "Y-110",
            "gps" => "16.82,96.15",
            "rep" => $reps[$c],
            "note" => "",
            "phone" => "",
            "address" => "Yangon",
        ];
        if ($j === 2 || $j === 5) {
            save("Visits", $c, $p, null, null, null, $t);
            continue;
        }
        $i = ($j + $day) % 6;
        $dist = $i < 4 ? "GHI" : "JDS";
        $o = $p +
            quoteOrder([
                "dist" => $dist,
                "items" => [
                    [
                        "product" => $ids[$i],
                        "unit" => "Box",
                        "qty" => 5 + (($j * 7 + $day * 5) % 19),
                    ],
                ],
            ]) + [
                "delivery" => str_replace(" ", "T", substr($t, 0, 16)),
                "status" => "Pending",
                "events" => [],
                "payment" => "Cash",
                "paid" => "Unpaid",
                "due" => "",
                "doctorName" => "",
            ];
        if (($j + $day) % 4 !== 0) {
            $o = movement(
                $o,
                ["qtys" => array_column($o["lines"], "qty")],
                "deliver",
                $t,
            );
            if (($j + $day) % 7 === 0) {
                $o = movement(
                    $o,
                    ["qtys" => [2], "reason" => "Damaged"],
                    "return",
                    $t,
                );
            }
        }
        save("Orders", $c, $o, $dist, null, null, $t);
    }
}
$db->commit();
