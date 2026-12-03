# Course Library

Простий вебзастосунок для зберігання навчальних матеріалів. Frontend: React + TypeScript + Vite + Tailwind CSS. Backend: Node.js + Express. У Docker працюють два окремі контейнери.

## Функціональність

- завантаження одного або кількох файлів (до 100 MB на файл);
- список файлів, пошук за назвою, фільтр категорії;
- сортування за датою/назвою;
- перегляд метаданих і завантаження файлу;
- видалення файлів.

## Архітектура та зберігання

```text
Браузер
   │ HTTP :8080
   ▼
┌──────────────────────────────┐
│ frontend container           │
│ Nginx + React static build   │
└──────────────┬───────────────┘
               │ /api proxy
               ▼
┌──────────────────────────────┐
│ backend container            │
│ Node.js + Express            │
└──────────┬───────────┬───────┘
           │           │
           ▼           ▼
┌────────────────┐  ┌──────────────────┐
│ uploads volume │  │ metadata volume  │
│ binary files   │  │ files.json       │
└────────────────┘  └──────────────────┘
```

- `course-library-uploads` → `/app/uploads`: оригінальний вміст завантажених файлів. Окремий volume дозволяє зберігати великі бінарні файли незалежно від контейнера.
- `course-library-metadata` → `/app/data`: `files.json` з ID, оригінальною назвою, збереженою назвою, MIME-типом, розміром, категорією та датою. Метадані відокремлені від бінарних файлів, щоб їх можна було резервувати та відновлювати разом.

Docker volumes живуть поза файловою системою контейнера. `docker compose down` видаляє контейнери, але не іменовані volumes. Не використовуйте `docker compose down -v`, якщо потрібно зберегти дані.

## Запуск
Відкрийте http://localhost:8080. Перевірка backend: `docker compose exec backend node -e "fetch('http://localhost:3000/health').then(r=>r.text()).then(console.log)"`.

## Команди для Volumes

```bash
# Створення volumes (Compose також створить їх автоматично)
docker volume create course-library-uploads
docker volume create course-library-metadata

# Перегляд
docker volume ls
docker volume inspect course-library-uploads
docker volume inspect course-library-metadata

# Підключення вручну до тимчасового контейнера
docker run --rm -it -v course-library-uploads:/data alpine:3.20 sh
```

## Дослідження життєвого циклу

1. Запустіть `docker compose up --build -d`, відкрийте UI та завантажте кілька файлів.
2. Переконайтеся, що список і файли доступні.
3. `docker compose stop` — контейнери зупинені, дані у volumes не видаляються.
4. `docker compose start` — запустіть їх знову; список має відновитися.
5. `docker compose rm -sf backend` — видаліть backend-контейнер (volumes не видаляються).
6. `docker compose up -d backend` — Compose створить новий backend-контейнер і підключить ті самі іменовані volumes.
7. Оновіть http://localhost:8080. Файли та метадані мають залишитися доступними.

Для повного видалення контейнерів без видалення даних: `docker compose down`. Для видалення і контейнерів, і volumes: `docker compose down -v` (НЕ виконуйте, якщо потрібні дані).

## Резервне копіювання та відновлення

Архів створюється на хості у `backups/`, а не всередині контейнера. Архівуються обидва volumes, щоб метадані відповідали бінарним файлам.

```bash
chmod +x scripts/backup.sh scripts/restore.sh
./scripts/backup.sh
ls -lh backups/
# Перед відновленням зупиніть застосунок, щоб не було запису під час копіювання
docker compose stop
./scripts/restore.sh backups/course-library-YYYYMMDD-HHMMSS.tar.gz
```

Для тестування відновленої копії запустіть окремий Compose-проєкт з тими самими frontend/backend образами, але з відновленими volumes:

```bash
docker compose -p course-library-restored -f docker-compose.yml -f docker-compose.restore.yml up -d --no-build
```

Override підключає restored volumes до backend і публікує frontend на порту 8081, щоб не конфліктувати з основним застосунком. Перевірте відновлену бібліотеку на http://localhost:8081. Після перевірки: `docker compose -p course-library-restored -f docker-compose.yml -f docker-compose.restore.yml down` — restored volumes залишаться.

## Додаткові експерименти

### Два backend-контейнери з одним Volume

Після зупинки основного стеку запустіть два екземпляри backend з тими самими volumes, але різними host-портами:

```bash
docker compose stop
# Зберіть образ один раз
docker compose build backend
# Два backend-процеси читають/пишуть одні й ті самі volumes
docker run -d --name course-api-a -p 3001:3000 -v course-library-uploads:/app/uploads -v course-library-metadata:/app/data course-library-backend
docker run -d --name course-api-b -p 3002:3000 -v course-library-uploads:/app/uploads -v course-library-metadata:/app/data course-library-backend
```

Перевірте `curl http://localhost:3001/api/files` та `curl http://localhost:3002/api/files`. Завантаження через API напряму потребує multipart-запиту (наприклад, `curl -F 'file=@README.md' -F 'category=Конспекти' http://localhost:3001/api/files`). Після тесту: `docker rm -f course-api-a course-api-b` і `docker compose up -d`.

Очікувана поведінка: обидва контейнери бачать однакові файли на спільному volume. Проте поточний `files.json` — просте JSON-сховище без блокувань/транзакцій. Одночасний запис може призвести до втрати оновлень або конфлікту тимчасових файлів. Для реального горизонтального масштабування потрібна БД із транзакціями (наприклад PostgreSQL/SQLite з належним режимом доступу) та узгоджена стратегія зберігання файлів. Спільний volume не робить застосунок автоматично безпечним для багатьох writer-процесів.

### Read-only volume

Зупиніть звичайний стек і підніміть backend з volumes у режимі `ro`:

```bash
docker compose stop
docker compose -f docker-compose.yml -f docker-compose.readonly.yml up -d --build
```

Перевірте GET `/api/files` — читання має працювати. Спроба завантаження/видалення через UI або API завершиться помилкою запису (HTTP 500 або помилка збереження/запису), оскільки backend не може створити чи видалити файли та змінити `files.json`. Повернення до звичайного режиму:

```bash
docker compose down
docker compose up -d
```