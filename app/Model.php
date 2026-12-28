<?php
date_default_timezone_set("Asia/Yangon");
$db = new PDO(getenv("DB_DSN"), getenv("DB_USER"), getenv("DB_PASS"), [
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);
function query($sql, ...$args)
{
    global $db;
    $q = $db->prepare($sql);
    $q->execute($args);
    return $q;
}
function check($ok, $msg = "Invalid entry")
{
    if (!$ok) {
        throw new DomainException($msg);
    }
}
function num($x, $min = 1, $max = 1000000)
{
    check(
        is_numeric($x) &&
            $x == $x * 1 &&
            (int) $x == $x &&
            $x >= $min &&
            $x <= $max,
        "Check quantity or amount",
    );
    return (int) $x;
}
function requiredText($x)
{
    check(
        is_string($x) && trim($x) !== "" && strlen($x) <= 500,
        "Complete all required fields",
    );
    return trim($x);
}
function validDate($x, $fmt = "Y-m-d")
{
    check(
        is_string($x) && date($fmt, strtotime($x) ?: 0) === $x,
        "Invalid date",
    );
    return $x;
}
function account($code, $role = null)
{
    $a = query(
        "SELECT code,name,role,tm,rsm,active FROM accounts WHERE code=?",
        $code,
    )->fetch();
    check(
        $a &&
            $a["active"] &&
            $a["code"] === $code &&
            (!$role || $role === $a["role"]),
        "Account unavailable",
    );
    return $a;
}
function unpackRow($r)
{
    $p = json_decode($r["payload"], true);
    unset($r["payload"], $r["unique_key"]);
    return $r + $p;
}
function record($id, $kind)
{
    $r = query(
        "SELECT * FROM records WHERE id=? AND kind=? FOR UPDATE",
        num($id, 1, 2147483647),
        $kind,
    )->fetch();
    check($r, "Record not found");
    return unpackRow($r);
}
function save(
    $kind,
    $owner,
    $p,
    $dist = null,
    $old = null,
    $key = null,
    $time = null,
) {
    unset(
        $p["id"],
        $p["kind"],
        $p["created"],
        $p["owner"],
        $p["version"],
        $p["dist"],
    );
    $json = json_encode($p, JSON_THROW_ON_ERROR);
    if ($old) {
        query(
            "UPDATE records SET payload=?,dist=?,version=version+1,unique_key=? WHERE id=?",
            $json,
            $dist,
            $key,
            $old["id"],
        );
        return $old["id"];
    }
    global $db;
    query(
        "INSERT INTO records(kind,owner,payload,dist,unique_key,created) VALUES(?,?,?,?,?,?)",
        $kind,
        $owner,
        $json,
        $dist,
        $key,
        $time ?: date("Y-m-d H:i:s"),
    );
    return (int) $db->lastInsertId();
}
// The subquery uses the current reporting lines, including for historical reports.
function staffScope($role)
{
    return match ($role) {
        "RSM" => "(role='TM' AND rsm=?) OR (role='MPO' AND tm IN
            (SELECT code FROM accounts WHERE role='TM' AND rsm=?))",
        "TM" => "role='MPO' AND tm=?",
        "MPO" => "code=?",
        default => throw new DomainException("Access denied"),
    };
}

function staffParams($user)
{
    return $user["role"] === "RSM" ? [$user["code"], $user["code"]] : [$user["code"]];
}

function specialityList($lock = false)
{
    $row = query(
        "SELECT * FROM records WHERE unique_key='specialities'" .
            ($lock ? " FOR UPDATE" : ""),
    )->fetch();
    return $row ? unpackRow($row) : [
        "version" => 0,
        "names" => [
            "Phys", "Cardio", "Nephro", "Uro", "Neuro",
            "Ortho", "Dental", "GP", "Endocrine", "Rehab",
        ],
    ];
}

function scope($u)
{
    $c = $u["code"];
    $role = $u["role"];
    $fields = "code,name,role,tm,rsm,active";
    switch ($role) {
        case "Office":
            $users = query("SELECT $fields FROM accounts");
            $rows = query("SELECT * FROM records WHERE kind <> 'SpecialityList' ORDER BY id DESC");
            break;
        case "Distributor":
            $users = query("SELECT $fields FROM accounts WHERE code=?", $c);
            $rows = query(
                "SELECT * FROM records WHERE dist=? AND kind IN ('Orders','Products') ORDER BY id DESC",
                $c,
            );
            break;
        default:
            $team = staffScope($role);
            $params = staffParams($u);
            $users = query(
                "SELECT $fields FROM accounts WHERE code=? OR role='Distributor' OR ($team)",
                $c,
                ...$params,
            );
            $rows = query(
                "SELECT * FROM records WHERE kind='Products'
                 OR (owner=? AND kind IN ('Customers','Doctors','Visits','Calls'))
                 OR owner IN (SELECT code FROM accounts WHERE $team) ORDER BY id DESC",
                $c,
                ...$params,
            );
    }
    $result = [
        "me" => $u,
        "users" => $users->fetchAll(),
        "demo" => getenv("DEMO") === "1",
        "rows" => [],
    ];
    if ($role !== "Distributor") {
        $catalog = specialityList();
        $result["specialities"] = $catalog["names"];
        $result["specialityVersion"] = $catalog["version"];
    }
    foreach ($rows as $r) {
        $x = unpackRow($r);
        if ($role === "Distributor") {
            unset(
                $x["customerId"],
                $x["catalog"],
                $x["saleGps"],
                $x["logVisit"],
            );
        } elseif ($x["kind"] === "Orders") {
            if ($role !== "MPO" || $x["status"] !== "Pending") {
                unset($x["catalog"]);
            }
            foreach ($x["events"] as $e) {
                $month = substr($e["at"], 0, 7);
                $owner = $x["owner"];
                $result["monthly"][$owner][$month] =
                    ($result["monthly"][$owner][$month] ?? 0) +
                    ($e["type"] === "return" ? -1 : 1) * $e["amount"];
            }
        }
        $result["rows"][] = $x;
    }
    return $result;
}
