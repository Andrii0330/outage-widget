// Віджет графіка відключень (джерело: alerts.energy, Вінницяобленерго) — Scriptable
// Вставте скрипт у Scriptable, потім додайте віджет Scriptable на екран.

// ===== НАЛАШТУВАННЯ =====
const CONFIG = {
  // Адреса сторінки вашої черги на alerts.energy ("сьогодні" без суфікса, "завтра" з /zavtra).
  // Відкрийте сайт, дійдіть до своєї черги й скопіюйте адресу сюди.
  base: "https://alerts.energy/<область>/<район>/<громада>/<оператор>/<черга>",
  pages: ["", "/zavtra"],
  queue: "X.Y",            // номер вашої черги, наприклад "1.1"
  location: "Ваше місто"   // назва, яка показується у віджеті
};

const CACHE_FILE = "outage_cache.json";
const CACHE_TTL_MS = 15 * 60 * 1000; // не запитувати сайт частіше ніж раз на 15 хв
const STALE_MS = 60 * 60 * 1000;     // дані старші за годину вважаємо застарілими

// Кольори
const C = {
  bgBase: "#22262E",
  bgOk: "#1D3A35",     // легкий зелений відтінок фону, коли світло є
  bgBad: "#3D2328",    // легкий червоний відтінок фону, коли світла немає
  green: "#30D158",
  red: "#FF453A",
  ok: "#71E6A0",
  bad: "#FF7180",
  warn: "#F2C66D"
};

// ===== РОЗБІР СТОРІНКИ =====
// Повертає список [початокMs, кінецьMs] (абсолютний час)
function parsePage(html) {
  const start = html.indexOf("Інтервали відключень");
  let seg;
  if (start >= 0) {
    const end = html.indexOf("Планові та можливі", start);
    seg = html.slice(start, end > start ? end : start + 30000);
  } else if (html.includes("не заплановані")) {
    return [];
  } else {
    throw new Error("не знайдено блок інтервалів (змінилась верстка?)");
  }
  const re = /<time[^>]*datetime="([^"]+)"[^>]*>[^<]*<\/time>\s*<span[^>]*aria-label="до"[^>]*>[^<]*<\/span>\s*<time[^>]*datetime="([^"]+)"/g;
  const out = [];
  const seen = new Set();
  let m;
  while ((m = re.exec(seg)) !== null) {
    const s = Date.parse(m[1]);
    const e = Date.parse(m[2]);
    if (isNaN(s) || isNaN(e) || e <= s) continue;
    const key = s + "-" + e;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([s, e]);
  }
  return out;
}

// ===== ЗАВАНТАЖЕННЯ =====
// iOS дає віджету лише кілька десятків секунд, тому таймаути короткі,
// а обидві сторінки (сьогодні/завтра) вантажимо паралельно.
async function loadPage(suffix) {
  const url = CONFIG.base + suffix;
  let lastError = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const req = new Request(url);
      req.timeoutInterval = 8;
      req.headers = {
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
        "Accept": "text/html,application/xhtml+xml"
      };
      const html = await req.loadString();
      const status = req.response ? req.response.statusCode : 0;
      if (status && status !== 200) throw new Error("HTTP " + status);
      return parsePage(html);
    } catch (e) {
      lastError = e;
      console.error("Спроба " + attempt + "/2 для " + url + ": " + String(e));
      // 429 означає ліміт від сайту: повторювати одразу не потрібно.
      if (String(e).includes("HTTP 429")) break;
      if (attempt < 2) {
        await new Promise(resolve => Timer.schedule(1, false, resolve));
      }
    }
  }
  throw new Error("Не вдалося завантажити " + url + ": " + String(lastError));
}

async function load() {
  const parts = await Promise.all(CONFIG.pages.map(loadPage));
  return parts.flat();
}

// Повертає { list, fetchedAt }, де fetchedAt — коли дані справді були отримані з сайту.
async function getData() {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), CACHE_FILE);
  const dayKey = new Date().toDateString();
  let cached = null;

  if (fm.fileExists(path)) {
    try {
      const saved = JSON.parse(fm.readString(path));
      // Підтримуємо і кеш зі старої версії, де зберігався просто масив.
      if (Array.isArray(saved)) cached = { list: saved, savedAt: 0, fetchedAt: 0 };
      else if (saved && Array.isArray(saved.list)) cached = saved;
    } catch (e) {
      console.error("Не вдалося прочитати кеш: " + String(e));
    }
  }

  const cachedFetchedAt = cached ? (cached.fetchedAt || cached.savedAt || 0) : 0;

  // Кеш вважаємо свіжим лише в межах TTL і лише в тій самій добі:
  // після півночі «завтра» стає «сьогодні», і потрібен новий графік.
  if (cached && cached.day === dayKey && Date.now() - (cached.savedAt || 0) < CACHE_TTL_MS) {
    return { list: cached.list, fetchedAt: cachedFetchedAt };
  }

  try {
    const list = await load();
    const t = Date.now();
    fm.writeString(path, JSON.stringify({ list, savedAt: t, fetchedAt: t, day: dayKey }));
    return { list, fetchedAt: t };
  } catch (e) {
    console.error(String(e));
    if (cached) {
      // savedAt і day оновлюємо, щоб не повторювати запити (і 429) на кожному запуску,
      // а fetchedAt лишаємо старим, щоб віджет чесно показав, що дані застаріли.
      fm.writeString(path, JSON.stringify({ list: cached.list, savedAt: Date.now(), fetchedAt: cachedFetchedAt, day: dayKey }));
      return { list: cached.list, fetchedAt: cachedFetchedAt };
    }
    return null;
  }
}

// ===== ІНТЕРВАЛИ =====
// Хвилини від сьогоднішньої півночі (завтра = +1440), у часовому поясі пристрою
function buildIntervals(abs) {
  const now = new Date();
  const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const list = abs
    .map(([s, e]) => ({ st: (s - mid) / 60000, en: (e - mid) / 60000 }))
    .sort((a, b) => a.st - b.st);
  const merged = [];
  for (const i of list) {
    const last = merged[merged.length - 1];
    if (last && i.st - last.en <= 1) last.en = Math.max(last.en, i.en);
    else merged.push({ ...i });
  }
  return merged;
}

// ===== ДОПОМІЖНІ =====
function clock(min) {
  const value = ((Math.round(min) % 1440) + 1440) % 1440;
  return String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
}

function clockDate(d) {
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

// 125 -> "2 год 5 хв", 120 -> "2 год", 45 -> "45 хв"
function duration(min) {
  const total = Math.max(0, Math.round(min));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h && m) return h + " год " + m + " хв";
  if (h) return h + " год";
  return m + " хв";
}

// ===== ШКАЛА =====
// 24 сегменти, один на годину. Кожен сегмент — один суцільний контур (без накладання
// фігур, тому жодних візерунків). Минулі години приглушені, поточна яскрава,
// відключення вищі за звичайні сегменти. Підписи стоять рівно на межах годин.
function barImage(intervals, nowMin, dw, dh) {
  const k = 3; // коефіцієнт чіткості
  const W = dw * k;
  const H = dh * k;
  const dc = new DrawContext();
  dc.size = new Size(W, H);
  dc.opaque = false;
  dc.respectScreenScale = false;

  const pill = (x, y, w, h, color) => {
    if (w <= 0) return;
    const r = Math.min(h / 2, w / 2);
    const p = new Path();
    p.addRoundedRect(new Rect(x, y, w, h), r, r);
    dc.addPath(p);
    dc.setFillColor(color);
    dc.fillPath();
  };

  const count = 24;
  const cell = W / count;
  const gap = (dw > 200 ? 2.6 : 1.7) * k;
  const cy = 10 * k;
  const normalH = 9 * k;
  const outageH = 14 * k;
  const currentHour = Math.floor(nowMin / 60);

  for (let index = 0; index < count; index++) {
    const start = index * 60;
    const end = start + 60;
    const outage = intervals.some(i => i.st < end && i.en > start);
    const isPast = end <= nowMin;
    const isNow = index === currentHour;

    let color;
    if (outage) color = new Color(C.red, isPast ? 0.4 : 1);
    else color = new Color(C.green, isPast ? 0.2 : isNow ? 0.95 : 0.6);

    const h = outage ? outageH : normalH;
    pill(index * cell + gap / 2, cy - h / 2, cell - gap, h, color);
  }

  // Маркер «зараз»: тонкий білий курсор з темною обводкою
  const nowW = 2.4 * k;
  const nowX = Math.max(nowW, Math.min((nowMin / 1440) * W, W - nowW));
  const nowH = 20 * k;
  pill(nowX - nowW / 2 - 1 * k, cy - nowH / 2 - 0.5 * k, nowW + 2 * k, nowH + 1 * k, new Color(C.bgBase));
  pill(nowX - nowW / 2, cy - nowH / 2, nowW, nowH, Color.white());

  // Маленькі мітки та підписи на межах годин
  dc.setFillColor(new Color("#FFFFFF", 0.3));
  [6, 12, 18].forEach(h => dc.fillRect(new Rect(h * cell - 0.5 * k, 18.5 * k, 1 * k, 2.5 * k)));

  dc.setFont(Font.mediumSystemFont(8.5 * k));
  dc.setTextColor(new Color("#FFFFFF", 0.65));
  const bw = 30 * k;
  [0, 6, 12, 18, 24].forEach(h => {
    const label = String(h).padStart(2, "0");
    let x = h * cell - bw / 2;
    if (h === 0) {
      x = 0;
      dc.setTextAlignedLeft();
    } else if (h === 24) {
      x = W - bw;
      dc.setTextAlignedRight();
    } else {
      dc.setTextAlignedCenter();
    }
    dc.drawTextInRect(label, new Rect(x, 21.5 * k, bw, 11 * k));
  });

  return dc.getImage();
}

// ===== ВІДЖЕТ =====
async function build() {
  const w = new ListWidget();
  w.setPadding(10, 14, 10, 14);
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  const small = (config.widgetFamily || "medium") === "small";

  // Підказка, якщо налаштування ще не заповнені
  if (CONFIG.base.includes("<")) {
    w.backgroundColor = new Color(C.bgBase);
    const t = w.addText("Вкажіть адресу своєї черги в CONFIG на початку скрипта");
    t.textColor = Color.white();
    t.font = Font.systemFont(13);
    return w;
  }

  const res = await getData();
  if (!res) {
    w.backgroundColor = new Color(C.bgBase);
    w.refreshAfterDate = new Date(Date.now() + 10 * 60 * 1000);
    const t = w.addText("Не вдалося отримати графік");
    t.textColor = Color.white();
    t.font = Font.systemFont(13);
    return w;
  }

  const intervals = buildIntervals(res.list);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const current = intervals.find(i => i.st <= nowMin && nowMin < i.en);
  const next = intervals.find(i => i.st > nowMin);
  const focus = current || next;
  const status = current ? "Немає світла" : "Є світло";
  const statusColor = current ? C.bad : C.ok;
  const stale = !res.fetchedAt || Date.now() - res.fetchedAt > STALE_MS;

  // Просимо iOS оновити віджет на найближчій межі (початок/кінець відключення, північ),
  // але не рідше ніж раз на 15 хв і не частіше ніж раз на 5 хв.
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const edges = intervals
    .flatMap(i => [i.st, i.en])
    .concat([1440])
    .filter(m => m > nowMin)
    .map(m => midnight + m * 60000);
  const soonest = Math.min(Date.now() + 15 * 60000, ...edges);
  w.refreshAfterDate = new Date(Math.max(soonest, Date.now() + 5 * 60000));

  // Фон з ледь помітним відтінком стану
  const grad = new LinearGradient();
  grad.colors = [new Color(current ? C.bgBad : C.bgOk), new Color(C.bgBase)];
  grad.locations = [0, 0.75];
  grad.startPoint = new Point(0, 0);
  grad.endPoint = new Point(1, 1);
  w.backgroundGradient = grad;

  const months = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  const dateLabel = now.getDate() + " " + months[now.getMonth()];

  // --- Шапка ---
  const header = w.addStack();
  header.layoutHorizontally();
  header.centerAlignContent();

  const left = header.addStack();
  left.layoutVertically();

  const cityRow = left.addStack();
  cityRow.layoutHorizontally();
  cityRow.centerAlignContent();
  const city = cityRow.addText(CONFIG.location);
  city.font = Font.semiboldSystemFont(13);
  city.textColor = Color.white();
  cityRow.addSpacer(5);
  const chip = cityRow.addStack();
  chip.backgroundColor = new Color("#FFFFFF", 0.1);
  chip.cornerRadius = 5;
  chip.setPadding(1, 4, 1, 4);
  const chipText = chip.addText(small ? CONFIG.queue : "черга " + CONFIG.queue);
  chipText.font = Font.mediumSystemFont(8.5);
  chipText.textColor = new Color("#FFFFFF", 0.75);

  left.addSpacer(1);
  const dateText = left.addText(dateLabel);
  dateText.font = Font.systemFont(9);
  dateText.textColor = new Color("#FFFFFF", 0.62);

  header.addSpacer();

  // Бейдж статусу: іконка + текст (іконка допомагає й без розрізнення кольорів)
  const badge = header.addStack();
  badge.layoutVertically();
  badge.backgroundColor = new Color(statusColor, 0.18);
  badge.cornerRadius = 10;
  badge.setPadding(4, 8, 4, 8);
  const badgeRow = badge.addStack();
  badgeRow.layoutHorizontally();
  badgeRow.centerAlignContent();
  const symbol = SFSymbol.named(current ? "bolt.slash.fill" : "bolt.fill");
  if (symbol) {
    const icon = badgeRow.addImage(symbol.image);
    icon.imageSize = new Size(10, 10);
    icon.tintColor = new Color(statusColor);
    badgeRow.addSpacer(4);
  }
  const stateText = badgeRow.addText(status);
  stateText.font = Font.semiboldSystemFont(10);
  stateText.textColor = new Color(statusColor);
  // Мітку про дані показуємо лише тоді, коли вони справді застарілі
  if (stale) {
    const metaLabel = res.fetchedAt ? "дані від " + clockDate(new Date(res.fetchedAt)) : "старі дані";
    const meta = badge.addText(metaLabel);
    meta.font = Font.systemFont(7.5);
    meta.textColor = new Color(C.warn, 0.9);
  }

  // --- Головний блок ---
  w.addSpacer(small ? 6 : 8);
  const headline = current ? "ВІДКЛЮЧЕННЯ ЗАРАЗ" : next ? "НАСТУПНЕ ВІДКЛЮЧЕННЯ" : "СЬОГОДНІ";
  const headlineRow = w.addStack();
  headlineRow.layoutHorizontally();
  headlineRow.centerAlignContent();
  const headlineText = headlineRow.addText(headline);
  headlineText.font = Font.semiboldSystemFont(9);
  headlineText.textColor = new Color("#FFFFFF", 0.72);

  // Позначка «завтра» окремою плашкою
  const isTomorrow = focus && Math.floor(focus.st / 1440) >= 1;
  if (isTomorrow) {
    headlineRow.addSpacer(6);
    const dayPill = headlineRow.addStack();
    dayPill.backgroundColor = new Color("#FFFFFF", 0.14);
    dayPill.cornerRadius = 5;
    dayPill.setPadding(1, 5, 1, 5);
    const dayText = dayPill.addText("ЗАВТРА");
    dayText.font = Font.boldSystemFont(8);
    dayText.textColor = Color.white();
  }

  w.addSpacer(1);
  const range = focus ? clock(focus.st) + " — " + clock(focus.en) : "Без відключень";
  const rangeText = w.addText(range);
  rangeText.font = Font.boldSystemFont(small ? 24 : 32);
  rangeText.textColor = Color.white();
  rangeText.minimumScaleFactor = 0.6;
  rangeText.lineLimit = 1;

  // Тривалість (зворотний відлік прибрано: віджет оновлюється неточно за часом)
  if (focus) {
    const subText = w.addText("тривалість " + duration(focus.en - focus.st));
    subText.font = Font.mediumSystemFont(10);
    subText.textColor = new Color("#FFFFFF", 0.72);
    subText.minimumScaleFactor = 0.8;
    subText.lineLimit = 1;
  }

  // --- Шкала з підписами ---
  w.addSpacer(small ? 6 : 8);
  const dw = small ? 130 : 300;
  const dh = 32;
  const img = w.addImage(barImage(intervals, nowMin, dw, dh));
  img.imageSize = new Size(dw, dh);

  return w;
}

const widget = await build();
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
