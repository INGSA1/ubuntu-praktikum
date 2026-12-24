<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/functions.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function json_reply(array $payload, int $code = 200): never
{
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_reply(['error' => 'Метод не поддерживается'], 405);
}

$raw = file_get_contents('php://input');
$data = json_decode($raw ?: '', true);
if (!is_array($data)) {
    json_reply(['error' => 'Некорректный JSON'], 400);
}

$action = (string)($data['action'] ?? '');
$pdo = db();
$ownerHash = session_owner_hash();
$user = current_user();

try {
    if ($action === 'mine') {
        if ($user) {
            $stmt = $pdo->prepare(
                "SELECT r.id, r.car_id, r.pickup_date, r.dropoff_date, r.total_price, r.status,
                        c.name AS car_name, l.name AS location_name
                 FROM reservations r
                 JOIN cars c ON c.id = r.car_id
                 JOIN locations l ON l.id = r.location_id
                 WHERE r.user_id = ? OR r.session_owner = ?
                 ORDER BY r.id DESC"
            );
            $stmt->execute([(int)$user['id'], $ownerHash]);
        } else {
            $stmt = $pdo->prepare(
                "SELECT r.id, r.car_id, r.pickup_date, r.dropoff_date, r.total_price, r.status,
                        c.name AS car_name, l.name AS location_name
                 FROM reservations r
                 JOIN cars c ON c.id = r.car_id
                 JOIN locations l ON l.id = r.location_id
                 WHERE r.session_owner = ?
                 ORDER BY r.id DESC"
            );
            $stmt->execute([$ownerHash]);
        }
        json_reply(['items' => $stmt->fetchAll()]);
    }

    if ($action === 'cancel') {
        $id = (int)($data['id'] ?? 0);
        if ($id <= 0) {
            json_reply(['error' => 'Неверный ID брони'], 422);
        }
        if ($user) {
            $stmt = $pdo->prepare(
                "UPDATE reservations SET status = 'cancelled'
                 WHERE id = ? AND status = 'active' AND (user_id = ? OR session_owner = ?)"
            );
            $stmt->execute([$id, (int)$user['id'], $ownerHash]);
        } else {
            $stmt = $pdo->prepare(
                "UPDATE reservations SET status = 'cancelled'
                 WHERE id = ? AND status = 'active' AND session_owner = ?"
            );
            $stmt->execute([$id, $ownerHash]);
        }
        json_reply(['ok' => true]);
    }

    $from = (string)($data['from'] ?? '');
    $to = (string)($data['to'] ?? '');
    $dateCheck = validate_booking_dates($from, $to);
    if (!$dateCheck['ok']) {
        json_reply(['error' => $dateCheck['error']], 422);
    }

    if ($action === 'search') {
        $stmt = $pdo->prepare(
            "SELECT DISTINCT car_id FROM reservations
             WHERE status = 'active' AND pickup_date < ? AND dropoff_date > ?"
        );
        $stmt->execute([$to, $from]);
        json_reply(['busy' => array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN))]);
    }

    if ($action === 'book') {
        $carId = (int)($data['car_id'] ?? 0);
        $locId = (int)($data['location_id'] ?? 0);
        $res = create_booking($pdo, $carId, $locId, $from, $to, $user ? (int)$user['id'] : null, $ownerHash);
        if (!$res['ok']) {
            json_reply(['error' => $res['error']], (int)($res['code'] ?? 409));
        }
        json_reply($res);
    }

    json_reply(['error' => 'Неизвестное действие'], 400);
} catch (Throwable $e) {
    error_log('[API] ' . $e->getMessage());
    json_reply(['error' => 'Сервис бронирования временно недоступен'], 503);
}
