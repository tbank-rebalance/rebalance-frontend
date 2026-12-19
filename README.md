# rebalance-frontend

Веб-клиент «Ребаланса»: Next.js App Router, TypeScript, Tailwind CSS и shadcn/ui.

## Локальный запуск

Нужен Node.js 24 (`nvm use`, если используете nvm).

```sh
npm ci
npm run dev
```

Приложение доступно на <http://localhost:3000>.

## Проверки

| Команда             | Назначение                                                            |
| ------------------- | --------------------------------------------------------------------- |
| `npm run format`    | Форматирование Prettier                                               |
| `npm run lint`      | Проверка ESLint                                                       |
| `npm run typecheck` | Генерация типов маршрутов и проверка TypeScript                       |
| `npm run build`     | Production-сборка                                                     |
| `npm run ci`        | Проверка форматирования, ESLint, типов и сборки, как в GitHub Actions |

После `npm ci` Husky устанавливает pre-commit hook. Он запускает Prettier только для файлов, добавленных в индекс Git. CI запускается для pull request и пушей в `main`.
