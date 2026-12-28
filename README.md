# MotoMatch

[![Проверки](https://github.com/fps20only/motomatch/actions/workflows/check.yml/badge.svg)](https://github.com/fps20only/motomatch/actions/workflows/check.yml)

Интерактивное сравнение **VOGE R800** и **CFMOTO 675NK**. Выберите один из восьми ракурсов, совместите силуэты с помощью «Шторки» или «Наложения» и сравните 32 характеристики.

Чтобы рассмотреть разные стороны мотоциклов, отключите «Синхронно». В режиме «Ч/Б» можно сравнить форму облицовки без яркой окраски и надписей. Спереди и сзади масштаб задан по высоте мотоцикла от земли до зеркал.

В режиме «Наложение» потяните фото вправо или вверх, чтобы лучше видеть CFMOTO, влево или вниз — VOGE. При увеличении перетаскивание перемещает кадр. Прозрачность также можно менять клавишами со стрелками, выбрав область фото клавишей Tab.

Для быстрой смены мотоциклов в «Наложении» удерживайте пробел или нажмите и удерживайте фото пальцем или мышью. Пока удерживаете, виден только VOGE. Отпустите, чтобы увидеть CFMOTO с тем же увеличением. Для плавной смены снова потяните фото без увеличения.

## Статическая сборка Nuxt 4

Проект использует Nuxt 4, Vue 3 и TypeScript. Для сборки нужны Node.js 26.13.1 (версия закреплена в `.nvmrc`) и npm.

```sh
git clone https://github.com/fps20only/motomatch.git
cd motomatch
npm ci
npm run generate
```

Готовый сайт находится в **`.output/public/`**. Команда `npm run generate` запускает [nuxt generate](https://nuxt.com/docs/4.x/api/commands/generate). На хостинге достаточно раздачи статических файлов. При отключённом JavaScript видны обе фотографии в профиль, вся таблица и источники.

Для локальной проверки готового сайта выполните `npm run preview` и откройте адрес из терминала. Для разработки используйте `npm run dev`. Остановить сервер можно сочетанием Ctrl+C.

| Команда | Что делает |
| --- | --- |
| `npm run dev` | Запускает Nuxt с горячей перезагрузкой |
| `npm run generate` | Генерирует сайт, в том числе robots.txt и sitemap.xml |
| `npm run preview` | Раздаёт файлы из .output/public локально по HTTP |
| `npm run offline` | Собирает те же Vue-компоненты с фотографиями и шрифтами в один файл `outputs/MotoMatch.html` для открытия без сети |
| `npm run typecheck` | Проверяет типы и Vue-шаблоны |
| `npm run check` | Выполняет все проверки и обе сборки |

## Публикация

Загрузите **содержимое `.output/public/`** в корневой каталог сайта. Сохраните все файлы и подкаталоги, включая `_nuxt/`, `_payload.json`, `fonts/` и `images/`. В настройках статического хостинга укажите команду сборки `npm run generate` и каталог публикации `.output/public`. Проверьте HTTPS, загрузку скриптов, переключение ракурсов и HTTP 404 для неизвестного адреса.

Основной адрес — `https://motomatch.chernikov.pro/`. При смене домена обновите `base` в [shared/site.ts](shared/site.ts) и `origin` в [тестах SEO](tests/seo.test.mjs). Затем повторите проверки. В [GitHub Actions](.github/workflows/check.yml) настроена проверка push и pull request, без автоматической публикации.

## Проверки и карточка Open Graph

Для тестов и обновления превью установите Chromium. На Linux при необходимости добавьте `--with-deps` перед `chromium`.

```sh
npm exec -- playwright install chromium
npm run check
```

Biome проверяет форматирование и код, Nuxt проверяет типы, а Playwright открывает статическую и автономную версии. Тесты охватывают геометрию снимков, фильтры таблицы, клавиатуру, сенсорное управление, гидратацию и SEO.

Превью 1200 × 630 хранится в [public/images](public/images/voge-r800-vs-cfmoto-675nk.jpg), поэтому для обычной генерации браузер не нужен. Чтобы обновить карточку, выполните `npm run generate`, затем `npm run og`, проверьте изображение и повторите `npm run check`.

## Структура

У каждой модели в [shared/site.ts](shared/site.ts) есть свой цвет `accent` в формате `#RRGGBB`. Он задаёт метки в заголовке, у ракурсов и в таблице, а также цвет полосок характеристик. При добавлении другой модели укажите её собственный цвет. У логотипа и кнопок общая палитра сайта.

| Файлы | Назначение |
| --- | --- |
| [nuxt.config.ts](nuxt.config.ts), [app/app.vue](app/app.vue) | Конфигурация генерации, SEO, Open Graph и JSON-LD |
| [app/components](app/components) | Страница, галерея, SVG и таблица |
| [app/utils/useGallery.ts](app/utils/useGallery.ts) | Масштаб, геометрия, жесты и синхронизация |
| [app/utils/plates.ts](app/utils/plates.ts), [app/assets/style.css](app/assets/style.css) | Маски окраски, стили и локальные шрифты |
| [app/utils/table.ts](app/utils/table.ts) | Характеристики и критерии преимуществ |
| [shared/site.ts](shared/site.ts), [server/routes](server/routes) | Модели, цвета, адреса изображений, карта сайта и robots.txt |
| [public/images](public/images) | 16 исходных фотографий, 8 миниатюр и карточка |
| [scripts](scripts), [tests](tests) | Автономная сборка, превью и тесты |

Инструкции для агентов — в [AGENTS.md](AGENTS.md).

## Источники и права

Сравниваются [глобальная версия VOGE R800](https://www.vogeglobal.com/r800) и [российская версия CFMOTO 675NK](https://cfmoto-moto.ru/product/cfmoto-675nk-abs/). Снаряжённая масса 675NK взята из [руководства владельца, с. 11](https://cfmoto-moto.ru/wp-content/uploads/2025/02/cf675nk_2025_na-sajt.pdf#page=11). Перспектива каталожных фотографий различается. Для точных размеров используйте таблицу.

Фотографии принадлежат соответствующим правообладателям. Источники снимков — [VOGE](https://www.vogeglobal.com/r800) и [CFMOTO Italia](https://cfmotoitaly.it/675nk/). Перед повторным использованием проверьте условия правообладателей. Для шрифтов Inter и Barlow Semi Condensed действует SIL Open Font License. Сборка включает тексты лицензий в `.output/public/fonts/LICENSE.txt` и автономный HTML.
