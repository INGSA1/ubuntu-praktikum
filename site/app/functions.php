<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';

function e(?string $value): string
{
    return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function money_fmt(int $amount): string
{
    return number_format($amount, 0, ',', ' ') . ' ₽';
}

function date_ru(string $iso): string
{
    $parts = explode('-', $iso);
    if (count($parts) !== 3) {
        return $iso;
    }
    return $parts[2] . '.' . $parts[1] . '.' . $parts[0];
}

function seats_label(int $seats): string
{
    if ($seats === 1) {
        return '1 место';
    }
    if ($seats >= 2 && $seats <= 4) {
        return $seats . ' места';
    }
    return $seats . ' мест';
}

function csrf_token(): string
{
    start_app_session();
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return (string)$_SESSION['csrf_token'];
}

function csrf_verify(): bool
{
    start_app_session();
    $sent = (string)($_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    $expected = (string)($_SESSION['csrf_token'] ?? '');
    return $sent !== '' && $expected !== '' && hash_equals($expected, $sent);
}

function set_flash(string $type, string $message): void
{
    start_app_session();
    $_SESSION['flash'] = ['type' => $type, 'message' => $message];
}

function pop_flash(): ?array
{
    start_app_session();
    $flash = $_SESSION['flash'] ?? null;
    unset($_SESSION['flash']);
    return is_array($flash) ? $flash : null;
}

function slugify(string $text): string
{
    $map = [
        'а'=>'a','б'=>'b','в'=>'v','г'=>'g','д'=>'d','е'=>'e','ё'=>'e','ж'=>'zh','з'=>'z','и'=>'i',
        'й'=>'y','к'=>'k','л'=>'l','м'=>'m','н'=>'n','о'=>'o','п'=>'p','р'=>'r','с'=>'s','т'=>'t',
        'у'=>'u','ф'=>'f','х'=>'kh','ц'=>'ts','ч'=>'ch','ш'=>'sh','щ'=>'shch','ы'=>'y','э'=>'e',
        'ю'=>'yu','я'=>'ya','ь'=>'','ъ'=>'',
    ];
    $lower = mb_strtolower(trim($text), 'UTF-8');
    $translit = strtr($lower, $map);
    $slug = preg_replace('/[^a-z0-9]+/', '-', $translit ?? '');
    $slug = trim((string)$slug, '-');
    return $slug !== '' ? $slug : 'car-' . bin2hex(random_bytes(3));
}

function safe_image_url(?string $url): string
{
    $u = trim((string)$url);
    if ($u === '') {
        return '/assets/hero.png';
    }
    if (str_starts_with($u, '/')) {
        return $u;
    }
    if (preg_match('#^https?://#i', $u)) {
        return $u;
    }
    return '/assets/hero.png';
}

/**
 * Проверка дат бронирования (интервал с 12:00 до 12:00 МСК, от 1 до 30 суток в течение года).
 * Возвращает ['ok' => bool, 'error' => string, 'days' => int].
 */
function validate_booking_dates(string $from, string $to): array
{
    foreach ([$from, $to] as $v) {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/D', $v)) {
            return ['ok' => false, 'error' => 'Проверьте формат дат (ГГГГ-ММ-ДД).', 'days' => 0];
        }
        $ts = strtotime($v);
        if ($ts === false || date('Y-m-d', $ts) !== $v) {
            return ['ok' => false, 'error' => 'Указана некорректная дата.', 'days' => 0];
        }
    }
    $days = (int)round((strtotime($to) - strtotime($from)) / 86400);
    $today = date('Y-m-d');
    $maxDate = date('Y-m-d', strtotime('+1 year'));
    if ($from < $today || $days < 1 || $days > 30 || $from > $maxDate) {
        return ['ok' => false, 'error' => 'Выберите срок от 1 до 30 суток в течение ближайшего года.', 'days' => 0];
    }
    return ['ok' => true, 'error' => '', 'days' => $days];
}

/**
 * Создание бронирования с сериализацией конкурирующих запросов через GET_LOCK.
 */
function create_booking(
    PDO $pdo,
    int $carId,
    int $locationId,
    string $from,
    string $to,
    int $userId,
    string $ownerHash
): array {
    $account = current_user();
    if (!$account || $userId <= 0 || $userId !== (int)$account['id']) {
        return ['ok' => false, 'code' => 401, 'error' => 'Для бронирования требуется вход.'];
    }
    $dateCheck = validate_booking_dates($from, $to);
    if (!$dateCheck['ok']) {
        return ['ok' => false, 'code' => 422, 'error' => $dateCheck['error']];
    }

    $carStmt = $pdo->prepare('SELECT id, name, rate FROM cars WHERE id = ? AND is_published = 1');
    $carStmt->execute([$carId]);
    $car = $carStmt->fetch();
    if (!$car) {
        return ['ok' => false, 'code' => 404, 'error' => 'Выбранный автомобиль не найден.'];
    }

    $locStmt = $pdo->prepare('SELECT id, name FROM locations WHERE id = ?');
    $locStmt->execute([$locationId]);
    $location = $locStmt->fetch();
    if (!$location) {
        return ['ok' => false, 'code' => 422, 'error' => 'Укажите корректный пункт выдачи.'];
    }

    $lockName = 'citydrive-car-' . $carId;
    $lockStmt = $pdo->prepare('SELECT GET_LOCK(?, 5)');
    $lockStmt->execute([$lockName]);
    if ((int)$lockStmt->fetchColumn() !== 1) {
        return ['ok' => false, 'code' => 409, 'error' => 'Система обрабатывает другой запрос. Повторите попытку.'];
    }

    try {
        $busyStmt = $pdo->prepare(
            "SELECT id FROM reservations
             WHERE car_id = ? AND status = 'active'
               AND pickup_date < ? AND dropoff_date > ?
             LIMIT 1"
        );
        $busyStmt->execute([$carId, $to, $from]);
        if ($busyStmt->fetchColumn()) {
            return ['ok' => false, 'code' => 409, 'error' => 'Автомобиль уже занят на выбранные даты.'];
        }

        $total = $dateCheck['days'] * (int)$car['rate'];
        $ins = $pdo->prepare(
            'INSERT INTO reservations (user_id, session_owner, car_id, location_id, pickup_date, dropoff_date, total_price, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $ins->execute([$userId, $ownerHash, $carId, $locationId, $from, $to, $total, 'active']);

        return [
            'ok'       => true,
            'id'       => (int)$pdo->lastInsertId(),
            'total'    => $total,
            'days'     => $dateCheck['days'],
            'car'      => $car['name'],
            'location' => $location['name'],
        ];
    } finally {
        $rel = $pdo->prepare('SELECT RELEASE_LOCK(?)');
        $rel->execute([$lockName]);
    }
}

/**
 * Безопасная загрузка изображения автомобиля (Блок 8):
 * проверка кода ошибки, размера (до 2 МБ), реального MIME-типа, расширения и случайного имени.
 */
function handle_car_image_upload(array $file): array
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        return ['ok' => true, 'path' => null, 'error' => ''];
    }
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        return ['ok' => false, 'path' => null, 'error' => 'Не удалось загрузить файл (код ошибки ' . (int)$file['error'] . ').'];
    }
    if ((int)($file['size'] ?? 0) > 2 * 1024 * 1024) {
        return ['ok' => false, 'path' => null, 'error' => 'Размер изображения не должен превышать 2 МБ.'];
    }

    $tmpPath = (string)($file['tmp_name'] ?? '');
    if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
        return ['ok' => false, 'path' => null, 'error' => 'Некорректный временный файл загрузки.'];
    }

    $allowedMime = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
    ];
    $allowedExt = ['jpg', 'jpeg', 'png', 'webp'];
    $origExt = strtolower(pathinfo((string)($file['name'] ?? ''), PATHINFO_EXTENSION));
    if (!in_array($origExt, $allowedExt, true)) {
        return ['ok' => false, 'path' => null, 'error' => 'Допустимы только расширения JPG, PNG и WEBP.'];
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string)$finfo->file($tmpPath);
    if (!isset($allowedMime[$mime])) {
        return ['ok' => false, 'path' => null, 'error' => 'Файл не является допустимым изображением (проверка MIME: ' . e($mime) . ').'];
    }

    $uploadDir = dirname(__DIR__) . '/public/uploads';
    if (!is_dir($uploadDir) && !@mkdir($uploadDir, 0755, true)) {
        return ['ok' => false, 'path' => null, 'error' => 'Каталог загрузок недоступен для записи.'];
    }

    $filename = bin2hex(random_bytes(8)) . '.' . $allowedMime[$mime];
    $dest = $uploadDir . '/' . $filename;
    if (!move_uploaded_file($tmpPath, $dest)) {
        return ['ok' => false, 'path' => null, 'error' => 'Не удалось сохранить загруженное изображение.'];
    }
    @chmod($dest, 0644);

    return ['ok' => true, 'path' => '/uploads/' . $filename, 'error' => ''];
}


function remember_booking(int $carId, array $fields): void
{
    start_app_session();
    unset($_SESSION['pending_booking']);
    $location = (int)($fields['location_id'] ?? 0);
    $from = $fields['from'] ?? null;
    $to = $fields['to'] ?? null;
    if ($carId < 1 || $location < 1 || !is_string($from) || !is_string($to)
        || !preg_match('/^\d{4}-\d{2}-\d{2}$/D', $from)
        || !preg_match('/^\d{4}-\d{2}-\d{2}$/D', $to)) {
        return;
    }
    $_SESSION['pending_booking'] = [
        'id' => $carId, 'location_id' => $location, 'from' => $from, 'to' => $to,
        'expires' => time() + 1800,
    ];
}

function pending_booking(): ?array
{
    start_app_session();
    $pending = $_SESSION['pending_booking'] ?? null;
    if (!$pending || $pending['expires'] < time()) {
        unset($_SESSION['pending_booking']);
        return null;
    }
    return $pending;
}
