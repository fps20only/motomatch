# MotoMatch

[![Проверки](https://github.com/fps20only/motomatch/actions/workflows/check.yml/badge.svg)](https://github.com/fps20only/motomatch/actions/workflows/check.yml)

Интерактивное сравнение **VOGE R800** и **CFMOTO 675NK**. Выберите один из восьми ракурсов, совместите силуэты с помощью «Шторки» или «Наложения» и сравните 32 характеристики.

Чтобы рассмотреть разные стороны мотоциклов, отключите «Синхронно». В режиме «Ч/Б» можно сравнить форму облицовки без яркой окраски и надписей. Виды спереди и сзади позволяют переключать масштаб между высотой мотоцикла и шириной шины.

## Запуск

Понадобятся Git, Node.js 26.13.1 (версия закреплена в `.nvmrc`) и npm.

```sh
git clone https://github.com/fps20only/motomatch.git
cd motomatch
npm ci
npm exec -- playwright install chromium
npm run build
```

Для Linux без системных библиотек Chromium используйте `npm exec -- playwright install --with-deps chromium`. Браузер нужен уже при сборке, чтобы сделать карточку Open Graph размером 1200 × 630.

Откройте **`outputs/MotoMatch.html`** в браузере. Внутри файла есть фотографии, шрифты, стили и скрипты. Для сравнения интернет не нужен.

Чтобы проверить серверную версию, запустите из корня проекта локальный сервер и откройте адрес из терминала. Для остановки нажмите Ctrl+C.

```sh
node --input-type=module -e "import { serve } from './tests/serve.mjs'; console.log((await serve()).url)"
```

## Проверки

```sh
npm run check
```

Эту же команду выполняет [GitHub Actions](.github/workflows/check.yml) при каждом push и pull request. Она запускает Biome, проверку типов TypeScript, сборку обеих версий и браузерные тесты. Тесты проверяют в том числе масштаб снимков, фильтры таблицы, работу без сети и доступность содержимого без JavaScript на серверной версии.

## Публикация

Загрузите **содержимое `dist/`** в корневой каталог статического сайта. Сохраните структуру `images/` и `fonts/`. В корне должны находиться `index.html`, `style.css`, `app.js`, `icon.svg`, `robots.txt` и `sitemap.xml`. Node.js на сервере не требуется.

Сборка рассчитана на `https://motomatch.chernikov.pro/`. Для другого домена измените `base` в [build.mjs](build.mjs) и `origin` в [тестах SEO](tests/seo.test.mjs), затем повторите проверки. После публикации проверьте HTTPS, перенаправление с HTTP, карту сайта и файл `/images/voge-r800-vs-cfmoto-675nk.jpg`. GitHub Actions только проверяет проект. Размещение на хостинге выполняется отдельно.

## Где вносить изменения

| Файлы | Назначение |
| --- | --- |
| [src/index.html](src/index.html), [src/style.css](src/style.css) | Шаблон, тексты, ссылки на источники, адаптивная вёрстка и фильтры окраски |
| [src/app.ts](src/app.ts) | Ракурсы, масштаб, управление сравнением и фильтры таблицы |
| [src/plates.ts](src/plates.ts) | SVG-маски надписей и деталей для режима «Ч/Б» |
| [src/table.ts](src/table.ts) | Характеристики, единицы измерения и критерии преимуществ |
| [assets/](assets/) | 16 полноразмерных фотографий и 8 миниатюр |
| [build.mjs](build.mjs) | Автономный HTML, статический сайт, шрифты, метаданные и превью |
| [tests/](tests/) | Тесты Node.js и Playwright, локальный HTTP-сервер |

Правила для агентов и список проверок при изменениях — в [AGENTS.md](AGENTS.md).

## Источники и права

Сравниваются [глобальная версия VOGE R800](https://www.vogeglobal.com/r800) и [российская версия CFMOTO 675NK](https://cfmoto-moto.ru/product/cfmoto-675nk-abs/). Снаряжённая масса 675NK взята из [руководства владельца, с. 11](https://cfmoto-moto.ru/wp-content/uploads/2025/02/cf675nk_2025_na-sajt.pdf#page=11). Перспектива каталожных фотографий различается. Для точных размеров используйте таблицу.

Фотографии принадлежат соответствующим правообладателям. Источники снимков — [VOGE](https://www.vogeglobal.com/r800) и [CFMOTO Italia](https://cfmotoitaly.it/675nk/). Перед повторным использованием проверьте условия правообладателей. Для шрифтов Inter и Barlow Semi Condensed действует SIL Open Font License. Сборка включает тексты лицензий в `dist/fonts/LICENSE.txt` и автономный HTML.
