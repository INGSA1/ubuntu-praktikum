-- CityDriveTech (Команда 1 · 23ИСС2)
-- Схема базы данных team01_db (utf8mb4 / InnoDB / внешние ключи)

CREATE TABLE IF NOT EXISTS categories (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    slug VARCHAR(64) NOT NULL UNIQUE,
    title VARCHAR(120) NOT NULL UNIQUE,
    description VARCHAR(255) NOT NULL DEFAULT '',
    sort_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS locations (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    address VARCHAR(255) NOT NULL,
    hours VARCHAR(80) NOT NULL DEFAULT '09:00–22:00'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cars (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    category_id INT UNSIGNED NOT NULL,
    name VARCHAR(160) NOT NULL,
    slug VARCHAR(160) NOT NULL UNIQUE,
    summary VARCHAR(255) NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    rate INT UNSIGNED NOT NULL,
    hp SMALLINT UNSIGNED NOT NULL,
    seats TINYINT UNSIGNED NOT NULL,
    transmission VARCHAR(64) NOT NULL DEFAULT 'Автомат',
    acceleration VARCHAR(32) NOT NULL DEFAULT '—',
    image_url VARCHAR(500) NOT NULL,
    is_published TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cars_published_rate (is_published, rate),
    CONSTRAINT fk_cars_category FOREIGN KEY (category_id)
        REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(190) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reservations (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NULL,
    session_owner CHAR(64) NOT NULL,
    car_id INT UNSIGNED NOT NULL,
    location_id INT UNSIGNED NOT NULL,
    pickup_date DATE NOT NULL,
    dropoff_date DATE NOT NULL,
    total_price INT UNSIGNED NOT NULL,
    status ENUM('active', 'cancelled') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_res_car_dates (car_id, pickup_date, dropoff_date, status),
    INDEX idx_res_owner (session_owner),
    INDEX idx_res_user (user_id),
    CONSTRAINT fk_res_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_res_car FOREIGN KEY (car_id)
        REFERENCES cars(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_res_location FOREIGN KEY (location_id)
        REFERENCES locations(id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
