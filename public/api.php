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
const REMEMBER_COOKIE = "beximco_remember";
function rememberCookie($token, $expires)
{
    setcookie(REMEMBER_COOKIE, $token, [
        "expires" => $expires,
        "path" => "/",
        "secure" => getenv("COOKIE_SECURE") === "1",
        "httponly" => true,
        "samesite" => "Strict",
    ]);
}
function forgetDevice()
{
    if (isset($_COOKIE[REMEMBER_COOKIE])) {
        query(
            "DELETE FROM remember_tokens WHERE token_hash=?",
            hash("sha256", $_COOKIE[REMEMBER_COOKIE], true),
        );
        rememberCookie("", 1);
    }
    unset($_SESSION["remember"]);
}
function rememberDevice($row)
{
    $token = bin2hex(random_bytes(32));
    $expires = time() + 30 * 86400;
    $digest = hash("sha256", $token, true);
    query("DELETE FROM remember_tokens WHERE expires_at<=?", time());
    query(
        "INSERT INTO remember_tokens(token_hash,code,password_fingerprint,expires_at) VALUES(?,?,?,?)",
        $digest,
        $row["code"],
        hash("sha256", $row["hash"], true),
        $expires,
    );
    rememberCookie($token, $expires);
    $_SESSION["remember"] = $digest;
}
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
        forgetDevice();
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
        forgetDevice();
        if (($d["remember"] ?? false) === true && !$demo) {
            rememberDevice($row);
        }
        session_regenerate_id(true);
        $_SESSION["user"] = $row["code"];
        $_SESSION["authHash"] = $row["hash"];
        $a = "state";
    } elseif (isset($_COOKIE[REMEMBER_COOKIE])) {
        $digest = hash("sha256", $_COOKIE[REMEMBER_COOKIE], true);
        $row = query(
            "SELECT a.code,a.hash,t.password_fingerprint FROM remember_tokens t
             JOIN accounts a ON a.code=t.code
             WHERE t.token_hash=? AND t.expires_at>? AND a.active=1",
            $digest,
            time(),
        )->fetch();
        if (
            !$row ||
            !hash_equals(
                $row["password_fingerprint"],
                hash("sha256", $row["hash"], true),
            )
        ) {
            forgetDevice();
            session_destroy();
            respond(["demo" => $demo]);
        }
        if (empty($_SESSION["user"])) {
            session_regenerate_id(true);
            $_SESSION["user"] = $row["code"];
            $_SESSION["authHash"] = $row["hash"];
            $_SESSION["remember"] = $digest;
        } elseif (($_SESSION["remember"] ?? null) !== $digest) {
            session_destroy();
            respond(["demo" => $demo]);
        }
    } elseif (isset($_SESSION["remember"])) {
        session_destroy();
        respond(["demo" => $demo]);
    }
    if (empty($_SESSION["user"])) {
        respond(["demo" => $demo]);
    }
    $authHash =
        $row["hash"] ??
        query(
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
        query("DELETE FROM remember_tokens WHERE code=?", $u["code"]);
        $newHash = query(
            "SELECT hash FROM accounts WHERE code=?",
            $u["code"],
        )->fetchColumn();
    }
    if ($a === "Users" && (!empty($d["password"]) || empty($d["active"]))) {
        query("DELETE FROM remember_tokens WHERE code=?", $ref);
    }
    $db->commit();
    if (isset($newHash)) {
        unset($_SESSION["remember"]);
        rememberCookie("", 1);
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
