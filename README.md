# CityDriveTech — учебный проект (Команда 1 · 23ИСС2)

Учебный сервис аренды премиальных автомобилей в Москве, выполненный по методическим указаниям «Собери свой сайт на чистой Ubuntu 24.04» (все 10 блоков и 20 технических требований Приложения C).

## Бронирование и вход

На главной странице можно выбрать автомобиль, проверить даты и рассчитать стоимость. В разделе «Мастерская» доступна интерактивная 3D-модель колеса.

Для создания, просмотра и отмены брони необходимо войти в аккаунт. Выбранные автомобиль, даты и пункт выдачи сохраняются в сессии на 30 минут. После входа пользователь возвращается к карточке и подтверждает заказ.

В API действие `search` открыто для гостей. Действия `book`, `mine` и `cancel` требуют входа и возвращают HTTP 401 для гостя. Для `book` и `cancel` клиент дополнительно отправляет заголовок `X-CSRF-Token`. Личный кабинет показывает записи по идентификатору пользователя. Управление всеми заявками доступно в панели администратора.

## Стек

- **ОС:** Ubuntu 24.04 LTS (стенд `lab-23iss2-t1`)
- **Веб-сервер:** nginx (`team01.local` с HTTPS и редиректом с HTTP; `http://23iss2-t1.retilabs.ru` без редиректа)
- **Backend:** PHP 8.3-FPM (через unix-сокет `/run/php/php8.3-fpm.sock`), PDO с подготовленными запросами
- **БД:** MariaDB (`team01_db`, кодировка `utf8mb4_unicode_ci`, пользователь `team01_user@localhost` с правами `SELECT, INSERT, UPDATE, DELETE`)
- **Frontend:** CSS, JavaScript, GSAP ScrollTrigger и Three.js, адаптивная вёрстка (`375px` и `1440px`)

## Референсы дизайна (`21ar/open-ui`)

- `4889383569` (Rivian by Pentagram) — тёмный обсидиановый верх, чёткая типографика, pill-элементы
- `4273533652` (Circuit) — акцентный оранжевый `#FA6729`, фокус на выборе пункта выдачи
- `1382587954` (Airbnb Tactile Tab Button) — тактильный отклик вкладок-фильтров, плавное появление карточек
- `1920758992` (Uber Search Border Highlight) — мягкая подсветка рамки строки поиска и формы дат при фокусе
- `1316930259` (Plasma) & `1918155452` (Peaks) — пружинное открытие модального окна бронирования с возвратом фокуса и поддержкой `prefers-reduced-motion`

## Структура репозитория

```text
.
├── .env.example                # Шаблон переменных окружения (без секретов)
├── .gitignore                  # Исключение .env, логов, бэкапов и uploads/
├── deploy.sh                   # Воспроизводимое развёртывание на Ubuntu 24.04
├── team-log.md                 # Журнал команды и таблица ротации ролей
├── db/
│   ├── schema.sql              # DDL: categories, locations, cars, users, reservations
│   ├── seed.sql                # 4 категории, 3 локации, 12 авто, 2 демо-пользователя (bcrypt)
│   └── init.sql                # Обёртка инициализации базы данных
├── nginx/
│   └── team01-site.conf        # Конфигурация nginx (HTTPS, HTTP, gzip, кэш, запрет PHP в uploads)
├── php/
│   └── 99-citydrive.ini        # Защищённые настройки PHP-FPM (display_errors=Off, log_errors=On)
├── ops/
│   ├── team01-backup.sh        # Дамп БД + архив сайта с ротацией 7 дней
│   ├── team01-backup.service   # Systemd unit для бэкапа
│   ├── team01-backup.timer     # Ежедневный запуск в 03:00 (Persistent=true)
│   ├── team01-health.sh        # Проверка служб, HTTP/HTTPS 200 и диска
│   └── logrotate-team01        # Ротация логов nginx
└── site/
    ├── app/
    │   ├── db.php              # Единая точка подключения PDO (чтение ../.env)
    │   ├── auth.php            # Сессии, роли user/admin, журнал auth.log
    │   ├── functions.php       # Экранирование, CSRF, GET_LOCK, загрузка изображений (MIME)
    │   └── views/
    │       ├── header.php      # Общая шапка и навигация
    │       └── footer.php      # Общий подвал и модальное окно
    ├── logs/                   # auth.log (вне веб-корня, в .gitignore)
    └── public/                 # Document root nginx
        ├── index.php           # Каталог с фильтрами, сортировкой, проверкой дат и пагинацией
        ├── car.php / item.php  # Карточка автомобиля и оформление брони
        ├── search.php          # Поиск (PDO LIKE) с защитой от SQLi
        ├── about.php           # Условия аренды и пункты выдачи
        ├── bookings.php        # Бронирования текущего аккаунта + отмена (POST + CSRF)
        ├── register.php        # Регистрация с серверной валидацией
        ├── login.php           # Вход (password_verify + session_regenerate_id)
        ├── logout.php          # Выход (POST + CSRF)
        ├── api.php             # JSON API для быстрой проверки дат и брони
        ├── 404.php             # Страница 404
        ├── 50x.html            # Автономная страница 500/502/503/504
        ├── assets/             # Стили, скрипты, шрифты, изображения и библиотеки
        ├── uploads/            # Загруженные фото (выполнение PHP запрещено)
        └── admin/              # Панель администратора (require_role('admin'))
            ├── index.php
            ├── car_create.php
            ├── car_edit.php
            ├── car_delete.php
            └── reservations.php
```

## Быстрый старт (развёртывание с нуля)

```bash
git clone /srv/git/team01.git ~/team01
cd ~/team01
bash deploy.sh
```

Скрипт `deploy.sh` автоматически генерирует случайный пароль БД в `/var/www/team01-site/.env` (права `640`, владелец `www-data:www-data`) и дублирует его в `/root/.my-team.cnf` (права `600`) для резервного копирования. В репозитории пароли отсутствуют.

## Переменные окружения (`.env`)

| Переменная | Назначение |
|---|---|
| `DB_HOST` | Хост MariaDB (`localhost`) |
| `DB_NAME` | Имя базы (`team01_db`) |
| `DB_USER` | Пользователь БД (`team01_user`) |
| `DB_PASS` | Пароль пользователя БД (только на сервере в `.env`) |
| `APP_DEBUG` | `0` на рабочем стенде, `1` только при локальной отладке |

## Демо-аккаунты приложения

- Администратор: `admin@citydrive.local`
- Пользователь: `user@citydrive.local`

В `db/seed.sql` хранятся исключительно bcrypt-хеши (`cost=12`). При необходимости зарегистрируйте нового пользователя через `/register.php` и назначьте роль в MariaDB (`UPDATE users SET role='admin' WHERE email='...';`).

## Эксплуатация

```bash
# Проверка здоровья
sudo /usr/local/bin/team01-health.sh

# Ручной запуск бэкапа и список таймеров
sudo systemctl start team01-backup.service
systemctl list-timers team01-backup.timer
sudo ls -lh /var/backups/team01/

# Тест восстановления в отдельную базу
sudo mariadb -e "CREATE DATABASE team01_restore CHARACTER SET utf8mb4;"
sudo bash -c 'zcat /var/backups/team01/db-*.sql.gz | tail -n +1 >/dev/null'
# (укажите конкретный архив)
sudo bash -c 'zcat /var/backups/team01/db-YYYY-MM-DD_HH-MM-SS.sql.gz | mariadb team01_restore'
sudo mariadb -e "SELECT COUNT(*) FROM team01_restore.cars; DROP DATABASE team01_restore;"

# Проверка логов
sudo tail -n 30 /var/log/nginx/team01-error.log
sudo tail -n 30 /var/log/php8.3-fpm.log
sudo tail -n 30 /var/www/team01-site/logs/auth.log
sudo journalctl -u mariadb -n 20 --no-pager
```

## Известные ограничения

- В учебном LXC-контейнере команда `sudo reboot` намеренно не выполняется в процессе разработки; автозапуск всех служб подтверждён через `systemctl is-enabled`.
- Сертификат `team01.local` является самоподписанным (для локального стенда в соответствии с Блоком 7).
- Публичный адрес `http://23iss2-t1.retilabs.ru` работает по HTTP без принудительного редиректа, так как проксируется платформой практикума.
