CREATE DATABASE IF NOT EXISTS citydrive CHARACTER SET utf8mb4;
USE citydrive;
CREATE TABLE IF NOT EXISTS reservations (
 id INT AUTO_INCREMENT PRIMARY KEY, owner CHAR(64) NOT NULL, car INT NOT NULL,
 pickup DATE NOT NULL, dropoff DATE NOT NULL, place TINYINT NOT NULL,
 total INT NOT NULL, INDEX (car,pickup,dropoff), INDEX(owner)
);
CREATE USER IF NOT EXISTS 'www-data'@'localhost' IDENTIFIED VIA unix_socket;
GRANT SELECT, INSERT, DELETE ON citydrive.reservations TO 'www-data'@'localhost';
