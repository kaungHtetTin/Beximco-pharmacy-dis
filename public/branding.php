<?php
ini_set("display_errors", "0");
header("Cache-Control: no-store");
header("X-Content-Type-Options: nosniff");
header("Content-Type: application/json");

function iconUrls()
{
    $urls = [];
    try {
        foreach (query("SELECT size_px, revision FROM app_icons") as $row) {
            $size = (int) $row["size_px"];
            $urls[$size] = "/branding.php?icon=$size&v=" . $row["revision"];
        }
    } catch (PDOException $e) {
        // Existing installations create this table on first save.
        if ($e->getCode() !== "42S02") {
            throw $e;
        }
    }
    return $urls;
}

function saveIcons()
{
    global $db;
    check(($_SERVER["HTTP_X_APP"] ?? "") === "MedRoute", "Invalid request");
    session_start(["read_and_close" => true, "use_strict_mode" => true]);
    $actor = $_SESSION["user"] ?? "";
    $hash = query(
        "SELECT hash FROM accounts WHERE code=? AND active=1 AND role='Office'",
        $actor
    )->fetchColumn();
    check($hash && hash_equals($hash, $_SESSION["authHash"] ?? ""), "Office sign-in required");
    $data = json_decode(file_get_contents("php://input"), true, 8, JSON_THROW_ON_ERROR);
    $changes = [];
    foreach (["app" => [192, 512], "favicon" => [64]] as $key => $sizes) {
        if (!array_key_exists($key, $data)) {
            continue;
        }
        foreach ($sizes as $size) {
            if ($data[$key] === null) {
                $changes[$size] = null;
                continue;
            }
            $png = $data[$key][$size] ?? "";
            $prefix = "data:image/png;base64,";
            check(is_string($png) && strlen($png) < 1800000 && str_starts_with($png, $prefix), "Invalid PNG");
            $bytes = base64_decode(substr($png, strlen($prefix)), true);
            $info = $bytes ? @getimagesizefromstring($bytes) : false;
            check($info && $info[2] === IMAGETYPE_PNG && $info[0] === $size &&
                $info[1] === $size && str_ends_with($bytes, "IEND\xae\x42\x60\x82"), "Invalid icon image");
            $changes[$size] = $bytes;
        }
    }
    check($changes, "Choose an icon first.");
    query("CREATE TABLE IF NOT EXISTS app_icons (
        size_px SMALLINT PRIMARY KEY, revision CHAR(24) NOT NULL, image MEDIUMBLOB NOT NULL
    ) ENGINE=InnoDB");
    $db->beginTransaction();
    $revision = bin2hex(random_bytes(12));
    foreach ($changes as $size => $image) {
        if ($image === null) {
            query("DELETE FROM app_icons WHERE size_px=?", $size);
        } else {
            query("INSERT INTO app_icons(size_px,revision,image) VALUES(?,?,?)
                ON DUPLICATE KEY UPDATE revision=VALUES(revision),image=VALUES(image)",
                $size, $revision, $image);
        }
    }
    query("INSERT INTO audit(actor,action,ref) VALUES(?, 'Branding', ?)", $actor, $revision);
    $urls = iconUrls();
    $db->commit();
    return ["result" => true, "icons" => (object) $urls];
}

try {
    $root = is_file(__DIR__ . "/../beximco/config.php") ? __DIR__ . "/../beximco" : dirname(__DIR__);
    if (is_file($root . "/config.php")) {
        require $root . "/config.php";
    }
    require_once $root . "/app/Model.php";
    if ($_SERVER["REQUEST_METHOD"] === "POST") {
        echo json_encode(saveIcons());
    } elseif (isset($_GET["icon"])) {
        $size = (int) $_GET["icon"];
        check(in_array($size, [64, 192, 512], true), "Unknown size");
        $image = query("SELECT image FROM app_icons WHERE size_px=?", $size)->fetchColumn();
        if (!$image) {
            header("Location: /icon" . ($size === 512 ? 512 : 192) . ".png");
            exit;
        }
        header("Content-Type: image/png");
        echo $image;
    } elseif (isset($_GET["manifest"])) {
        $manifest = json_decode(file_get_contents(__DIR__ . "/manifest.webmanifest"), true);
        $urls = iconUrls();
        foreach ($manifest["icons"] as &$icon) {
            $icon["src"] = $urls[(int) $icon["sizes"]] ?? $icon["src"];
        }
        header("Content-Type: application/manifest+json");
        echo json_encode($manifest, JSON_UNESCAPED_SLASHES);
    } else {
        echo json_encode((object) iconUrls());
    }
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }
    http_response_code($e instanceof DomainException ? 422 : 500);
    echo json_encode(["error" => $e instanceof DomainException ? $e->getMessage() : "Unable to load or save icons."]);
}
