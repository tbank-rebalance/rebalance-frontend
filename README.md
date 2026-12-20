# rebalance-frontend

Веб-клиент «Ребаланса»: Next.js App Router, TypeScript, Tailwind CSS и shadcn/ui.

## Локальный запуск

Нужен Node.js 24 (`nvm use`, если используете nvm).

```sh
npm ci
npm run dev
```

Приложение доступно на <http://localhost:3000>.

## Backend API

Браузер обращается к Next.js по относительному адресу `/api/backend/...`. Next.js убирает префикс и пересылает запрос в Spring Boot: например, `/api/backend/users/me` → `/users/me`.

Скопируйте шаблон в `.env.local` и при необходимости измените `BACKEND_ORIGIN`:

```sh
cp -n .env.example .env.local
```

Без переменной используется локальный адрес из `next.config.ts`.

Это origin backend без пути, доступный с сервера Next.js. Не добавляйте к переменной `NEXT_PUBLIC_`. После изменения перезапустите `npm run dev`; для production задайте адрес при `npm run build` и пересоберите приложение, если адрес изменился.

## Проверки

| Команда             | Назначение                                                            |
| ------------------- | --------------------------------------------------------------------- |
| `npm run format`    | Форматирование Prettier                                               |
| `npm run lint`      | Проверка ESLint                                                       |
| `npm run typecheck` | Генерация типов маршрутов и проверка TypeScript                       |
| `npm run build`     | Production-сборка                                                     |
| `npm run ci`        | Проверка форматирования, ESLint, типов и сборки, как в GitHub Actions |

После `npm ci` Husky устанавливает pre-commit hook. Он запускает Prettier только для файлов, добавленных в индекс Git. CI запускается для pull request и пушей в `main`.
