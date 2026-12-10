# Віджет графіка відключень світла для iPhone

[English version below](#power-outage-schedule-widget-for-iphone-english)

Віджет для [Scriptable](https://scriptable.app), який показує найближче (або поточне) відключення електроенергії для вашої черги та 24-годинну шкалу, де кожна поділка дорівнює одній годині.

Дані беруться з [alerts.energy](https://alerts.energy). Перед використанням потрібно один раз вказати адресу сторінки вашої черги, див. розділ «Налаштування».

<!-- Додайте сюди скріншот: ![Скріншот віджета](screenshot.png) -->

## Можливості

- Час найближчого відключення та його тривалість. Якщо відключення вже триває, показується поточне.
- 24 сегменти, по одному на годину: зелені (світло є), червоні та вищі (світла немає). Минулі години приглушені, поточна яскравіша.
- Маркер «зараз» і підписи 00 / 06 / 12 / 18 / 24, які точно стоять на межах годин.
- Позначка «ЗАВТРА», якщо наступне відключення вже завтра.
- Фон ледь змінює відтінок: зеленуватий, коли світло є, і червонуватий, коли його немає.
- Кеш: віджет працює й тоді, коли сайт тимчасово недоступний. Якщо дані старші за годину, віджет чесно показує «дані від HH:MM».
- Підтримує розміри Small і Medium.

## Встановлення

1. Встановіть застосунок **Scriptable** з App Store.
2. Відкрийте Scriptable, натисніть **+** і вставте вміст файлу `outage_widget.js`. Назвіть скрипт, наприклад, «Відключення».
3. На головному екрані затисніть порожнє місце, натисніть **+** і додайте віджет **Scriptable** (розмір Small або Medium).
4. Затисніть доданий віджет, оберіть **Змінити віджет** і в полі **Script** вкажіть ваш скрипт.

Щоб одразу перевірити, як він виглядає, запустіть скрипт у самому Scriptable: він покаже попередній перегляд Medium-віджета.

## Налаштування

На початку файлу є блок `CONFIG`:

```js
const CONFIG = {
  base: "https://alerts.energy/<область>/<район>/<громада>/<оператор>/<черга>",
  pages: ["", "/zavtra"],
  queue: "X.Y",
  location: "Ваше місто"
};
```

1. Відкрийте [alerts.energy](https://alerts.energy) і дійдіть до сторінки вашої черги (область → район → громада → оператор → черга).
2. Скопіюйте адресу цієї сторінки у `base`. Вона має закінчуватися номером черги.
3. Впишіть номер черги в `queue` (наприклад, `1.1`), а назву міста, яка відображається у віджеті, в `location`. Поки в `base` лишаються кутові дужки `<...>`, віджет нагадуватиме, що налаштування не заповнені.
4. `pages` змінювати не потрібно: порожній рядок означає «сьогодні», `/zavtra` означає «завтра».

Інші параметри (кольори `C`, інтервал кешу `CACHE_TTL_MS`, поріг застарілих даних `STALE_MS`) теж зібрані на початку файлу.

## Як це працює

- Скрипт завантажує дві сторінки (сьогодні та завтра) і витягує з HTML інтервали відключень.
- Сусідні інтервали об'єднуються. Наприклад, відключення, що триває через північ, показується як одне.
- Результат кешується у файл у Scriptable. До сайту скрипт звертається не частіше ніж раз на 15 хвилин, а після півночі одразу завантажує свіжий графік.
- Віджет просить iOS оновити його кожні 15 хвилин або на найближчій межі відключення, якщо вона настає раніше (але не частіше ніж раз на 5 хвилин).

## Обмеження

- **iOS сама вирішує, коли оновлювати віджети.** `refreshAfterDate` лише просить про оновлення, а не гарантує його. Тому маркер «зараз» може відставати. Щоб оновити примусово, відкрийте скрипт у Scriptable або затисніть віджет і виберіть «Змінити віджет».
- **Парсинг залежить від верстки alerts.energy.** Якщо сайт змінить розмітку, віджет покаже помилку або старий кеш. У такому разі треба оновити функцію `parsePage`.
- **Година вважається відключеною, якщо відключення зачіпає її хоча б частково.** Наприклад, відключення 08:30–10:00 зафарбує повністю 08:00–09:00 і 09:00–10:00.
- **Розмір шкали розрахований на стандартні iPhone** (ширина 300 pt для Medium і 130 pt для Small). На дуже малих екранах шкала може не вміститися.
- Графіки на сайті можуть змінюватися. Це інформаційний віджет, а не офіційне джерело. Для надійності слідкуйте за повідомленнями вашого обленерго.

## Застереження

Проєкт не пов'язаний з alerts.energy чи будь-яким обленерго. Скрипт звертається до сайту так само, як це робить браузер, і навмисно обмежує частоту запитів. Будь ласка, не зменшуйте `CACHE_TTL_MS` без потреби, щоб не створювати зайве навантаження на сайт.

## Ліцензія

Оберіть ліцензію для репозиторію (наприклад, MIT) і додайте файл `LICENSE`.


---

# Power Outage Schedule Widget for iPhone (English)

[Українська версія вище](#віджет-графіка-відключень-світла-для-iphone)

A [Scriptable](https://scriptable.app) widget that shows the next (or current) power outage for your queue, along with a 24-hour bar where each segment equals one hour.

Data comes from [alerts.energy](https://alerts.energy). Before using it, you need to set the address of your queue's page once, see the "Configuration" section.

<!-- Add a screenshot here: ![Widget screenshot](screenshot.png) -->

## Features

- Time and duration of the next outage. If an outage is already in progress, the current one is shown.
- 24 segments, one per hour: green (power on) and red, taller segments (power off). Past hours are dimmed and the current hour is brighter.
- A "now" marker and labels 00 / 06 / 12 / 18 / 24 placed exactly on hour boundaries.
- A "TOMORROW" tag when the next outage is on the following day.
- The background shifts its tint slightly: greenish when power is on, reddish when it is off.
- Caching: the widget keeps working when the website is temporarily unavailable. If the data is older than an hour, the widget honestly shows "data from HH:MM".
- Supports Small and Medium sizes.

> Note: the widget text is in Ukrainian. To use another language, edit the strings in the script.

## Installation

1. Install **Scriptable** from the App Store.
2. Open Scriptable, tap **+**, and paste the contents of `outage_widget.js`. Name the script, for example "Outages".
3. On your Home Screen, long-press an empty area, tap **+**, and add a **Scriptable** widget (Small or Medium).
4. Long-press the widget, choose **Edit Widget**, and select your script in the **Script** field.

To preview it right away, run the script inside Scriptable: it shows a preview of the Medium widget.

## Configuration

At the top of the file there is a `CONFIG` block:

```js
const CONFIG = {
  base: "https://alerts.energy/<region>/<district>/<community>/<operator>/<queue>",
  pages: ["", "/zavtra"],
  queue: "X.Y",
  location: "Your city"
};
```

1. Open [alerts.energy](https://alerts.energy) and navigate to your queue's page (region → district → community → operator → queue).
2. Copy that page's address into `base`. It should end with the queue number.
3. Put your queue number in `queue` (for example, `1.1`) and the city name shown in the widget in `location`. While `base` still contains angle brackets `<...>`, the widget will remind you that the configuration has not been filled in.
4. You do not need to change `pages`: an empty string means "today" and `/zavtra` means "tomorrow".

Other settings (colors in `C`, cache interval `CACHE_TTL_MS`, stale-data threshold `STALE_MS`) are also at the top of the file.

## How it works

- The script loads two pages (today and tomorrow) and extracts outage intervals from the HTML.
- Adjacent intervals are merged. For example, an outage that spans midnight is shown as one.
- The result is cached in a file inside Scriptable. The script contacts the website at most once every 15 minutes, and right after midnight it immediately fetches a fresh schedule.
- The widget asks iOS to refresh it every 15 minutes, or at the nearest outage boundary if that comes sooner (but no more often than every 5 minutes).

## Limitations

- **iOS decides when widgets actually refresh.** `refreshAfterDate` is only a request, not a guarantee, so the "now" marker may lag behind. To force a refresh, open the script in Scriptable or long-press the widget and choose "Edit Widget".
- **Parsing depends on the alerts.energy page layout.** If the site changes its markup, the widget will show an error or stale cached data. In that case the `parsePage` function needs to be updated.
- **An hour counts as an outage if the outage touches it even partially.** For example, an outage from 08:30 to 10:00 fully colors both 08:00–09:00 and 09:00–10:00.
- **The bar size is tuned for standard iPhones** (300 pt wide for Medium and 130 pt for Small). On very small screens the bar may not fit.
- Schedules on the website can change. This is an informational widget, not an official source. For reliability, follow announcements from your electricity provider.

## Disclaimer

This project is not affiliated with alerts.energy or any electricity provider. The script requests the site the same way a browser does and deliberately limits the request rate. Please do not reduce `CACHE_TTL_MS` without a good reason, to avoid putting unnecessary load on the site.

## License

Choose a license for your repository (for example, MIT) and add a `LICENSE` file.
