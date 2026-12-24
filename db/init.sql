-- Инициализация базы данных team01_db (без паролей в репозитории)
-- Учётную запись team01_user с паролем из .env создаёт скрипт deploy.sh.

CREATE DATABASE IF NOT EXISTS team01_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE team01_db;

SOURCE db/schema.sql;
SOURCE db/seed.sql;
