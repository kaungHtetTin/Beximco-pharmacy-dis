<?php
ini_set("display_errors", "0");
header("Content-Type: application/json");
header("Cache-Control: no-store");
$privateRoot = is_file(__DIR__ . "/../beximco/config.php")
    ? __DIR__ . "/../beximco"
    : dirname(__DIR__);
if (is_file($privateRoot . "/config.php")) {
    require $privateRoot . "/config.php";
}
session_start([
    "cookie_httponly" => true,
    "cookie_secure" => getenv("COOKIE_SECURE") === "1",
    "cookie_samesite" => "Strict",
    "use_strict_mode" => true,
]);
function respond($data, $status = 200)
{
    http_response_code($status);
    echo json_encode($data, JSON_THROW_ON_ERROR);
    exit();
}
try {
    require $privateRoot . "/app/Controller.php";
    check(
        $_SERVER["REQUEST_METHOD"] === "POST" &&
            ($_SERVER["HTTP_X_APP"] ?? "") === "MedRoute",
        "Invalid request",
    );
    $d = json_decode(
        file_get_contents("php://input"),
        true,
        32,
        JSON_THROW_ON_ERROR,
    );
    $a = $d["action"];
    $demo =
        getenv("DEMO") === "1" &&
        query(
            "SELECT demo FROM environment_settings WHERE id=1",
        )->fetchColumn();
    check(
        ($_SERVER["PATH_INFO"] ?? "/" . ($_GET["route"] ?? "")) === "/" . $a,
        "Invalid endpoint",
    );
    if ($a === "logout") {
        $_SESSION = [];
        session_destroy();
        respond(["demo" => $demo]);
    }
    if ($a === "login") {
        $row = query(
            "SELECT * FROM accounts WHERE code=? AND active=1",
            $d["code"],
        )->fetch();
        if (
            !$row ||
            (!(
                $demo &&
                in_array($row["code"], ["HQ", "Y-110", "Y-111", "GHI"], true) &&
                !empty($d["demo"])
            ) &&
                !password_verify($d["password"] ?? "", $row["hash"]))
        ) {
            usleep(400000);
            respond(["error" => "Invalid code or password"], 401);
        }
        session_regenerate_id(true);
        $_SESSION["user"] = $row["code"];
        $_SESSION["authHash"] = $row["hash"];
        $a = "state";
    }
    if (empty($_SESSION["user"])) {
        respond(["demo" => $demo]);
    }
    $authHash = query(
        "SELECT hash FROM accounts WHERE code=? AND active=1",
        $_SESSION["user"],
    )->fetchColumn();
    if (!$authHash || !hash_equals($authHash, $_SESSION["authHash"] ?? "")) {
        session_destroy();
        respond(["demo" => $demo]);
    }
    $db->beginTransaction();
    $u = account($_SESSION["user"]);
    if ($a === "state") {
        $data = scope($u);
        $data["me"] += profileFields($u["code"]);
        $data["demo"] = (bool) $demo;
        $db->commit();
        respond($data);
    }
    $ref = handle($u, $a, $d);
    if ($a !== "quote") {
        query(
            "INSERT INTO audit(actor,action,ref) VALUES(?,?,?)",
            $u["code"],
            $a,
            $ref,
        );
    }
    if ($a === "Profile" && ($d["newPassword"] ?? "") !== "") {
        $newHash = query(
            "SELECT hash FROM accounts WHERE code=?",
            $u["code"],
        )->fetchColumn();
    }
    $db->commit();
    if (isset($newHash)) {
        session_regenerate_id(true);
        $_SESSION["authHash"] = $newHash;
    }
    respond(["result" => $ref]);
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }
    if ($e instanceof DomainException) {
        respond(["error" => $e->getMessage()], 422);
    }
    error_log((string) $e);
    respond(
        [
            "error" =>
                "Unable to save. Check fields and duplicate codes, then retry.",
        ],
        400,
    );
}
