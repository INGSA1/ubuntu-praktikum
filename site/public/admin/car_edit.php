<?php
declare(strict_types=1);
require_once __DIR__ . '/../../app/auth.php';
require_role('admin');
require_once __DIR__ . '/../../app/functions.php';

$id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
if (!$id || $id <= 0) {
    http_response_code(404);
    require __DIR__ . '/../404.php';
    exit;
}

$pdo = db();
$stmt = $pdo->prepare('SELECT * FROM cars WHERE id = ? LIMIT 1');
$stmt->execute([$id]);
$car = $stmt->fetch();
if (!$car) {
    http_response_code(404);
    require __DIR__ . '/../404.php';
    exit;
}

$categories = $pdo->query('SELECT id, title FROM categories ORDER BY sort_order, id')->fetchAll();

$values = [
    'name'         => (string)$car['name'],
    'category_id'  => (string)$car['category_id'],
    'rate'         => (string)$car['rate'],
    'hp'           => (string)$car['hp'],
    'seats'        => (string)$car['seats'],
    'transmission' => (string)$car['transmission'],
    'acceleration' => (string)$car['acceleration'],
    'summary'      => (string)$car['summary'],
    'description'  => (string)$car['description'],
    'image_url'    => (string)$car['image_url'],
    'is_published' => (string)$car['is_published'],
];
$errors = [];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    foreach (array_keys($values) as $key) {
        if ($key === 'is_published') {
            $values[$key] = isset($_POST['is_published']) ? '1' : '0';
        } else {
            $values[$key] = trim((string)($_POST[$key] ?? ''));
        }
    }

    if (!csrf_verify()) {
        $errors[] = 'Неверный токен безопасности формы.';
    }
    if (mb_strlen($values['name']) < 2 || mb_strlen($values['name']) > 160) {
        $errors[] = 'Название обязательно (от 2 до 160 символов).';
    }
    $catId = (int)$values['category_id'];
    $validCats = array_map(static fn($c) => (int)$c['id'], $categories);
    if (!in_array($catId, $validCats, true)) {
        $errors[] = 'Выберите корректную категорию.';
    }
    $rate = filter_var($values['rate'], FILTER_VALIDATE_INT);
    if ($rate === false || $rate < 1000 || $rate > 1000000) {
        $errors[] = 'Тариф (цена за сутки) должен быть целым числом от 1 000 до 1 000 000 ₽.';
    }
    $hp = filter_var($values['hp'], FILTER_VALIDATE_INT);
    if ($hp === false || $hp < 50 || $hp > 2500) {
        $errors[] = 'Мощность должна быть целым числом от 50 до 2500 л. с.';
    }
    $seats = filter_var($values['seats'], FILTER_VALIDATE_INT);
    if ($seats === false || $seats < 1 || $seats > 9) {
        $errors[] = 'Количество мест — от 1 до 9.';
    }
    if (mb_strlen($values['summary']) < 5 || mb_strlen($values['summary']) > 255) {
        $errors[] = 'Краткое описание обязательно (от 5 до 255 символов).';
    }
    if (mb_strlen($values['description']) < 10) {
        $errors[] = 'Подробное описание должно быть не короче 10 символов.';
    }

    $imagePath = $values['image_url'];
    if (!empty($_FILES['image']['name'])) {
        $upload = handle_car_image_upload($_FILES['image']);
        if (!$upload['ok']) {
            $errors[] = $upload['error'];
        } elseif ($upload['path'] !== null) {
            $imagePath = $upload['path'];
        }
    } elseif ($imagePath !== '' && !preg_match('#^(https?://|/)#i', $imagePath)) {
        $errors[] = 'URL изображения должен начинаться с https://, http:// или /.';
    }
    if ($imagePath === '') {
        $imagePath = (string)$car['image_url'];
    }

    if (!$errors) {
        $upd = $pdo->prepare(
            'UPDATE cars
             SET category_id = ?, name = ?, summary = ?, description = ?, rate = ?, hp = ?, seats = ?,
                 transmission = ?, acceleration = ?, image_url = ?, is_published = ?
             WHERE id = ?'
        );
        $upd->execute([
            $catId,
            $values['name'],
            $values['summary'],
            $values['description'],
            (int)$rate,
            (int)$hp,
            (int)$seats,
            $values['transmission'] !== '' ? $values['transmission'] : 'Автомат',
            $values['acceleration'] !== '' ? $values['acceleration'] : '—',
            $imagePath,
            (int)$values['is_published'],
            (int)$car['id'],
        ]);
        set_flash('success', 'Изменения для «' . $values['name'] . '» сохранены.');
        header('Location: /admin/index.php');
        exit;
    }
}

$pageTitle = 'Редактировать ' . $car['name'] . ' — Админка CityDriveTech';
$activeNav = 'admin';
require __DIR__ . '/../../app/views/header.php';
?>

<div class="container">
    <div class="form-card form-card-wide">
        <div class="admin-nav-bar" style="margin-bottom:18px;">
            <h1>Редактировать #<?= (int)$car['id'] ?></h1>
            <a href="/admin/index.php" class="btn btn-outline btn-sm">← К списку</a>
        </div>

        <?php if ($errors): ?>
            <div class="alert alert-error" role="alert">
                <?php foreach ($errors as $err): ?>
                    <div><?= e($err) ?></div>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>

        <form method="post" action="/admin/car_edit.php?id=<?= (int)$car['id'] ?>" enctype="multipart/form-data" novalidate>
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">

            <div class="field-row">
                <div class="field">
                    <label for="name">Название модели *</label>
                    <input type="text" id="name" name="name" value="<?= e($values['name']) ?>" maxlength="160" required>
                </div>
                <div class="field">
                    <label for="category_id">Категория *</label>
                    <select id="category_id" name="category_id" required>
                        <?php foreach ($categories as $cat): ?>
                            <option value="<?= (int)$cat['id'] ?>" <?= (int)$values['category_id'] === (int)$cat['id'] ? 'selected' : '' ?>><?= e($cat['title']) ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
            </div>

            <div class="field-row-3">
                <div class="field">
                    <label for="rate">Цена / сутки (₽) *</label>
                    <input type="number" id="rate" name="rate" value="<?= e($values['rate']) ?>" min="1000" max="1000000" required>
                </div>
                <div class="field">
                    <label for="hp">Мощность (л. с.) *</label>
                    <input type="number" id="hp" name="hp" value="<?= e($values['hp']) ?>" min="50" max="2500" required>
                </div>
                <div class="field">
                    <label for="seats">Мест *</label>
                    <input type="number" id="seats" name="seats" value="<?= e($values['seats']) ?>" min="1" max="9" required>
                </div>
            </div>

            <div class="field-row">
                <div class="field">
                    <label for="transmission">Коробка передач</label>
                    <input type="text" id="transmission" name="transmission" value="<?= e($values['transmission']) ?>" maxlength="64">
                </div>
                <div class="field">
                    <label for="acceleration">Разгон 0–100</label>
                    <input type="text" id="acceleration" name="acceleration" value="<?= e($values['acceleration']) ?>" maxlength="32">
                </div>
            </div>

            <div class="field">
                <label for="summary">Краткое описание *</label>
                <input type="text" id="summary" name="summary" value="<?= e($values['summary']) ?>" maxlength="255" required>
            </div>

            <div class="field">
                <label for="description">Полное описание *</label>
                <textarea id="description" name="description" required><?= e($values['description']) ?></textarea>
            </div>

            <div class="field-row">
                <div class="field">
                    <label for="image">Заменить фото (JPG, PNG, WEBP до 2 МБ)</label>
                    <input type="file" id="image" name="image" accept="image/jpeg,image/png,image/webp">
                </div>
                <div class="field">
                    <label for="image_url">Текущий URL изображения</label>
                    <input type="url" id="image_url" name="image_url" value="<?= e($values['image_url']) ?>">
                </div>
            </div>

            <div class="field">
                <label class="checkbox-label">
                    <input type="checkbox" name="is_published" value="1" <?= $values['is_published'] === '1' ? 'checked' : '' ?>>
                    <span>Опубликован в каталоге</span>
                </label>
            </div>

            <div class="admin-actions">
                <button type="submit" class="btn btn-primary">Сохранить изменения</button>
                <a href="/car.php?id=<?= (int)$car['id'] ?>" class="btn btn-outline">Посмотреть карточку</a>
            </div>
        </form>
    </div>
</div>

<?php require __DIR__ . '/../../app/views/footer.php'; ?>
