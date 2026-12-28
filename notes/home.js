// ============================================================================
// מסך בית מדומה: צילום מסך של הטלפון של הקוסם, שבו כל אפליקציה היא ספרה.
// ----------------------------------------------------------------------------
// מתחילים להחליק מאפליקציה של 9 ואז מאפליקציה של 7 -> 97 (נראה כמו דפדוף רגיל, וגם נגיעה
// קצרה עובדת). נוגעים ב-Notes -> נפתחים הפתקים,
// ומה שהקוסם בחר מראש (או השם שהצופה רשם) כבר נמצא במקום 97.
// צילומי המסך נשמרים רק בטלפון (localStorage). לא מעלים אותם לשום מקום.
// ============================================================================
(function () {
  const T = window.NotesTrick;
  if (!T) return;
  const native = window.NotesNative;
  const STORE = 'magic_notes_home_v1';
  const MAX_PAGES = 4;
  const HIT = 0.095; // בהגדרה: כמה קרוב לסימון קיים נחשב "אותה אפליקציה" (ביחס לרוחב המסך)
  const DOCK = 0.82; // מכאן ולמטה: השורה הקבועה של המסך
  const TAP = 0.135; // בקסם: סלחני יותר - גם נגיעה בשם שמתחת לאייקון נקלטת. תמיד זוכה האפליקציה הקרובה ביותר

  let built = false, stamp = 0;
  let data = { on: true, pages: [] }; // pages: [{ img, light, spots: [{ x, y, v }] }]   v = '0'-'9' או 'notes'
  try { data = Object.assign(data, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch (e) {}
  function keep() { try { localStorage.setItem(STORE, JSON.stringify(data)); } catch (e) {} }
  // מסך כל האפליקציות (מחליקים למעלה). נשמר בנפרד: [{ img, spots }], מהעמוד הימני ביותר שמאלה
  const STORE2 = 'magic_notes_drawer_v1', MAX_DRAWER = 8;
  let drawer = [];
  try { drawer = JSON.parse(localStorage.getItem(STORE2) || '[]'); } catch (e) {}
  function save() {
    built = false;
    stamp++;
    try { localStorage.setItem(STORE, JSON.stringify(data)); localStorage.setItem(STORE2, JSON.stringify(drawer)); return true; } catch (e) { return false; }
  }

  const ready = () => data.pages.some((p) => p.spots.some((s) => s.v === 'notes'));
  const active = () => data.on && ready();

  // "9","7" -> 97 | "0","5" -> 5 | "1","0","0" או "0","0" -> 100. נגיעות מיותרות בהתחלה לא מפריעות
  function toNumber(digits) {
    if (!digits) return 0;
    if (digits.endsWith('100') || digits.endsWith('00')) return 100;
    return Number(digits.slice(-2));
  }

  const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
  // ---- המידות של המסך המלא (גם מתחת לשורת הסטטוס ולכפתורי הניווט) ----
  const screenH = () => (native && native.screenHeight ? native.screenHeight() : 0) || innerHeight;
  const darkBar = (i) => (data.bar ? data.bar === 'dark' : data.pages[i].light);
  let bars = '';
  function sysBars(home, darkIcons) {
    const now = home + '/' + darkIcons;
    if (now === bars) return; // קריאה מיותרת לאנדרואיד באמצע החלקה גורמת לגמגום
    bars = now;
    try { if (native && native.homeMode) native.homeMode(Boolean(home), Boolean(darkIcons)); } catch (e) {}
  }
  function nearest(page, x, y, ratio, max) {
    let best = null, bd = max || HIT;
    page.spots.forEach((s) => {
      const d = Math.hypot(s.x - x, (s.y - y) * ratio);
      if (d < bd) { bd = d; best = s; }
    });
    return best;
  }

  // ==========================================================================
  // מסך הבית עצמו
  // ==========================================================================
  const home = el('<div id="home"><canvas class="hm-wall"></canvas><canvas class="hm-ind"></canvas><div class="hm-track"></div><i class="bdg"></i><div class="dr"><canvas class="dr-bg"></canvas><div class="dr-in"><canvas class="hm-ind"></canvas><div class="hm-track"></div></div></div><div class="hm-press"></div><div class="hm-prac"><b></b><span></span></div><canvas class="hm-open"></canvas></div>');
  document.body.appendChild(home);
  const track = home.querySelector('.hm-track');
  const opener = home.querySelector('.hm-open');
  const press = home.querySelector('.hm-press');
  let practice = false;
  // האייקון מתכהה לרגע כשנוגעים בו, כמו במסך בית אמיתי
  function pressAt(s) {
    press.style.left = s.x * 100 + '%';
    press.style.top = s.y * screenH() + 'px';
    press.classList.remove('on');
    void press.offsetWidth;
    press.classList.add('on');
  }
  // מצב תרגול: רואים את הספרות על האייקונים, ולמטה מה נקלט
  function prac(text) {
    if (!practice) return;
    const n = toNumber(digits);
    home.querySelector('.hm-prac b').textContent = n || '—';
    home.querySelector('.hm-prac span').textContent = text;
  }
  let isOpen = false, busy = false, digits = '';

  // ---- תנועה: העמוד הולך עם האצבע, וכשעוזבים הוא ממשיך במהירות שלה ונעצר בקפיץ רך ----
  // בעברית העמוד הבא נמצא משמאל, לכן מחליקים ימינה כדי להתקדם
  let pageW = innerWidth;
  // הרוחב המדויק (כולל שברים). innerWidth מעוגל, ואז העמוד השני נעצר שבריר פיקסל הצידה ונראה מטושטש
  const measure = () => { pageW = home.getBoundingClientRect().width || innerWidth; };
  // שני מסכים שמדפדפים בהם: מסך הבית, ומסך כל האפליקציות
  // ind = נקודות העמודים: נשארות במקום ורק הנקודה הפעילה מתחלפת
  const drEl = home.querySelector('.dr'), drBg = home.querySelector('.dr-bg'), drIn = home.querySelector('.dr-in');
  const P = { track, indEl: home.querySelector('#home > .hm-ind'), pages: () => data.pages, x: 0, idx: 0, glide: null, ind: null, indAt: -1 };
  const D = { track: drIn.querySelector('.hm-track'), indEl: drIn.querySelector('.hm-ind'), pages: () => drawer, x: 0, idx: 0, glide: null, ind: null, indAt: -1 };
  function draw(p) {
    const r = window.devicePixelRatio || 1;
    p.track.style.transform = `translate3d(${Math.round(p.x * r) / r}px,0,0)`;
    const at = Math.max(0, Math.min(p.pages().length - 1, Math.round(p.x / pageW)));
    if (p.ind && at !== p.indAt) { p.indAt = at; p.indEl.getContext('2d').drawImage(p.ind[at], 0, 0); }
  }

  // ---- מסך כל האפליקציות: עולה עם האצבע. 0 = סגור, 1 = פתוח ----
  let up = 0, upTo = 0, lift = null, side = 1; // side = -1: סוגרים בהחלקה למעלה, והאייקונים ממשיכים לעלות
  const part = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  const looks = [ // מה קורה לכל שכבה לאורך הדרך: מסך הבית נעלם, הרקע מיטשטש, והאייקונים גדלים למקום
    [() => [track, P.indEl, homeBadge], (u) => ({ opacity: 1 - part(u, 0, 0.45) })],
    [() => [drBg], (u) => ({ opacity: part(u, 0.05, 0.6) })],
    [() => [drIn], (u) => ({ opacity: part(u, 0.35, 0.85), transform: `translate3d(0,${(1 - u) * 46 * side}px,0) scale(${0.92 + 0.08 * u})` })],
  ];
  function drawUp() {
    drEl.style.visibility = up > 0 ? 'visible' : 'hidden';
    looks.forEach(([els, f]) => els().forEach((e) => Object.assign(e.style, f(up))));
  }
  function stopLift() {
    if (!lift) return;
    up = lift.at();
    const l = lift;
    lift = null;
    drawUp();
    l.anims.forEach((a) => a.cancel());
  }
  function settleUp(to, v) { // v: כמה מהדרך בכל מילישנייה
    stopLift();
    upTo = to;
    const a = up - to, w = 0.016;
    if (Math.abs(a) < 0.002) { up = to; return drawUp(); }
    v = a > 0 ? Math.max(-w * a, Math.min(0, v)) : Math.min(-w * a, Math.max(0, v)); // לא עוברים את הסוף
    const b = v + w * a, at = (t) => to + (a + b * t) * Math.exp(-w * t), STEP = 8, list = [];
    for (let t = 0; t < 700; t += STEP) { list.push(at(t)); if (Math.abs(at(t) - to) < 0.003) break; }
    list.push(to);
    drEl.style.visibility = 'visible';
    const anims = [];
    looks.forEach(([els, f]) => {
      const frames = list.map(f);
      els().forEach((e) => { Object.assign(e.style, f(to)); anims.push(e.animate(frames, { duration: (list.length - 1) * STEP })); });
    });
    anims.forEach((an) => { an.startTime = document.timeline.currentTime; });
    const mine = { anims, at: () => Math.max(0, Math.min(1, at(Number(anims[0].currentTime) || 0))) };
    lift = mine;
    up = to;
    anims[0].onfinish = () => { if (lift === mine) { lift = null; drawUp(); } };
  }
  // הנקודות הן פס נמוך וצר באמצע, מעל השורה התחתונה, באותו גובה בכל העמודים
  function findDots(masks, w, h2) {
    const from = Math.round(h2 * 0.72), to = Math.round(h2 * 0.9), rows = [];
    for (let y = from; y < to; y++) {
      let a = w, b = -1;
      for (const m of masks) for (let i = 0; i < w; i++) if (m[y * w + i] > 100) { if (i < a) a = i; if (i > b) b = i; }
      rows.push([a, b]);
    }
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][1] < 0) continue;
      let j = i, a = w, b = -1;
      while (j < rows.length && rows[j][1] >= 0) { a = Math.min(a, rows[j][0]); b = Math.max(b, rows[j][1]); j++; }
      const inAll = masks.every((m) => { for (let y = from + i; y < from + j; y++) for (let k = a; k <= b; k++) if (m[y * w + k] > 100) return true; return false; });
      if (i > 0 && j < rows.length && j - i < h2 * 0.018 && a > w * 0.25 && b < w * 0.75 && inAll) return { y: from + i - 2, h: j - i + 4, x: a - 2, w: b - a + 5 };
      i = j;
    }
    return null;
  }
  // את ההמשך אחרי שעוזבים מחשבים מראש ומוסרים לכרטיס המסך. כך הוא נשאר חלק גם אם הדף עסוק באותו רגע
  function settle(p, v) {
    stopGlide(p);
    const to = p.idx * pageW, a = p.x - to;
    let w = 0.0135;
    if (v * a > 0 && (p.x < 0 || p.x > (p.pages().length - 1) * pageW)) v = 0; // מעבר לקצה: חוזרים, לא ממשיכים החוצה
    if (v * a < 0 && Math.abs(v) > w * Math.abs(a)) { // הנפה חזקה קרוב ליעד: נעצרים מהר יותר ולא עוברים אותו
      w = Math.min(0.03, Math.abs(v / a));
      v = Math.sign(v) * Math.min(Math.abs(v), w * Math.abs(a));
    }
    const b = v + w * a, at = (t) => to + (a + b * t) * Math.exp(-w * t);
    p.x = to;
    draw(p);
    if (Math.abs(a) < 0.5) return;
    const STEP = 8, frames = [];
    let t = 0;
    for (; t < 1200; t += STEP) {
      frames.push({ transform: `translate3d(${at(t)}px,0,0)` });
      if (Math.abs(at(t) - to) < 0.25 && t > 60) break;
    }
    frames.push({ transform: `translate3d(${to}px,0,0)` });
    const anim = p.track.animate(frames, { duration: (frames.length - 1) * STEP, easing: 'linear' });
    anim.startTime = document.timeline.currentTime; // מתחילים מיד, בלי לחכות פריים שלם שבו העמוד עומד במקום
    p.glide = { anim, at: () => at(Number(anim.currentTime) || 0) };
    anim.onfinish = () => { if (p.glide && p.glide.anim === anim) p.glide = null; };
  }
  // תופסים את העמוד באמצע תנועה: ממשיכים בדיוק מאיפה שהוא נמצא
  function stopGlide(p) {
    if (!p.glide) return;
    p.x = p.glide.at();
    const g = p.glide.anim;
    p.glide = null;
    draw(p);
    g.cancel();
  }
  const frame = () => new Promise((ok) => { const t = setTimeout(ok, 80); requestAnimationFrame(() => { clearTimeout(t); ok(); }); });
  // מציגים לרגע את כל העמודים מוקטנים, מאחורי מסך הבחירה, כדי שההחלקה הראשונה לא תחכה לטעינת התמונות
  async function warmUp() {
    up = 1;
    drawUp();
    [P, D].forEach((p) => { p.track.style.transformOrigin = '100% 0'; p.track.style.transform = `scale(${1 / Math.max(1, p.pages().length)})`; p.track.style.opacity = 1; });
    for (let i = 0; i < 3; i++) await frame();
    [P, D].forEach((p) => { p.track.style.transformOrigin = ''; });
    up = 0;
    drawUp();
  }

  // ---- עיגול "הודעות שלא נקראו": לפני הקסם מספר רגיל, ואחרי כל ספרה - המספר שנקלט ----
  // data.badge = { x, y, page, n }. בשורה התחתונה הוא נראה בכל העמודים
  const homeBadge = home.querySelector('.bdg');
  const inDock = (b) => b.y > DOCK - 0.04; // העיגול יושב בפינה, קצת מעל מרכז האייקון
  const still = () => Boolean(data.wall) || data.pages.length > 1; // הרקע והשורה התחתונה לא זזים
  function badgeHere(i) { return data.badge && !(still() && inDock(data.badge)) && (inDock(data.badge) || data.badge.page === i); }
  function placeBadge(b, w, h2) {
    b.style.setProperty('--w', w + 'px');
    b.style.left = data.badge.x * w + 'px';
    b.style.top = data.badge.y * h2 + 'px';
  }
  function showBadge() {
    const v = toNumber(digits) || (data.badge && data.badge.n) || '';
    home.querySelectorAll('.bdg').forEach((b) => { b.textContent = v; b.style.display = data.badge && v && (b !== homeBadge || (still() && inDock(data.badge))) ? '' : 'none'; });
  }

  const loadImg = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
  function pixels(im, w, h2) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h2;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0, w, h2);
    return { c, g, d: g.getImageData(0, 0, w, h2) };
  }
  // מה בעמוד הוא לא רקע: ההפרש מול צילום של עמוד ריק. חורים בתוך אייקון (צבע כמו הרקע) נסתמים
  function iconMask(pg, wall, w, h2) {
    const n = w * h2, m = new Uint8ClampedArray(n), out = new Uint8Array(n), q = new Int32Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const d = Math.max(Math.abs(pg[p] - wall[p]), Math.abs(pg[p + 1] - wall[p + 1]), Math.abs(pg[p + 2] - wall[p + 2]));
      m[i] = (d - 12) * 18;
    }
    let head = 0, tail = 0;
    const add = (i) => { if (!out[i] && m[i] < 128) { out[i] = 1; q[tail++] = i; } };
    for (let i = 0; i < w; i++) { add(i); add(n - 1 - i); }
    for (let y = 0; y < h2; y++) { add(y * w); add(y * w + w - 1); }
    while (head < tail) {
      const i = q[head++], cx = i % w;
      if (cx > 0) add(i - 1);
      if (cx < w - 1) add(i + 1);
      if (i >= w) add(i - w);
      if (i < n - w) add(i + w);
    }
    let solid = 0;
    for (let i = 0; i < n; i++) if (!out[i]) solid++;
    // חור גדול או עמוק = חלק מהאייקון, נסתם. חור קטן שקרוב לרקע = הרווח בתוך אות, נשאר שקוף
    const outer = out.slice(), far = Math.max(3, Math.round(w / 90));
    const free = (j) => j >= 0 && j < n && outer[j];
    for (let i = 0; i < n; i++) {
      if (out[i] || m[i] >= 128) continue;
      head = tail = 0;
      add(i);
      while (head < tail) { const j = q[head++], cx = j % w; if (cx > 0) add(j - 1); if (cx < w - 1) add(j + 1); if (j >= w) add(j - w); if (j < n - w) add(j + w); }
      const c = q[tail >> 1];
      const deep = !free(c - far) && !free(c + far) && !free(c - far * w) && !free(c + far * w);
      if (tail > 400 || deep) for (let k = 0; k < tail; k++) m[q[k]] = 255;
    }
    return { m, part: solid / n };
  }
  // פיקסל בקצה של אות או אייקון הוא תערובת של הצבע שלו ושל הרקע. מפרידים ביניהם,
  // אחרת חתיכה מהרקע (למשל אדום) נדבקת לשם וזזה איתו
  function cleanEdges(pg, wall, m, w, h2) {
    const edge = [];
    for (let y = 2; y < h2 - 2; y++) {
      for (let c = 2, i = y * w + 2; c < w - 2; c++, i++) {
        if (!m[i]) continue;
        if (m[i] < 128 || m[i - 1] < 128 || m[i + 1] < 128 || m[i - w] < 128 || m[i + w] < 128 || m[i - 2] < 128 || m[i + 2] < 128 || m[i - 2 * w] < 128 || m[i + 2 * w] < 128) edge.push(i);
      }
    }
    const out = new Uint8ClampedArray(edge.length * 4);
    edge.forEach((i, k) => {
      let best = i, bd = -1; // הצבע האמיתי: השכן שהכי רחוק מהרקע שמתחתיו
      for (let y = -2; y <= 2; y++) {
        for (let c = -2; c <= 2; c++) {
          const j = i + y * w + c, p = j * 4;
          const d = Math.abs(pg[p] - wall[p]) + Math.abs(pg[p + 1] - wall[p + 1]) + Math.abs(pg[p + 2] - wall[p + 2]);
          if (d > bd) { bd = d; best = j; }
        }
      }
      let num = 0, den = 0;
      for (let c = 0; c < 3; c++) {
        const f = pg[best * 4 + c], b = wall[i * 4 + c];
        num += (pg[i * 4 + c] - b) * (f - b);
        den += (f - b) * (f - b);
        out[k * 4 + c] = f;
      }
      out[k * 4 + 3] = den > 300 ? 255 * num / den : m[i];
    });
    edge.forEach((i, k) => { for (let c = 0; c < 3; c++) pg[i * 4 + c] = out[k * 4 + c]; m[i] = out[k * 4 + 3]; });
  }
  // משלימים אזור חסר מהצבעים שמסביב (mask=1: חסר)
  function fillIn(d, mask, w, h2, rounds) {
    let todo = [];
    for (let i = 0; i < w * h2; i++) if (mask[i]) todo.push(i);
    const known = mask.map((v) => (v ? 0 : 1)), near = (i) => { const c = i % w; return [c > 0 ? i - 1 : -1, c < w - 1 ? i + 1 : -1, i - w, i + w < w * h2 ? i + w : -1].filter((j) => j >= 0); };
    const all = todo;
    while (todo.length) {
      const ring = todo.filter((i) => near(i).some((j) => known[j]));
      if (!ring.length) break;
      const vals = ring.map((i) => { const n = near(i).filter((j) => known[j]); return [0, 1, 2].map((c) => n.reduce((a, j) => a + d[j * 4 + c], 0) / n.length); });
      ring.forEach((i, k) => { known[i] = 1; for (let c = 0; c < 3; c++) d[i * 4 + c] = vals[k][c]; });
      todo = todo.filter((i) => !known[i]);
    }
    // מחליקים בשברים (לא במספרים שלמים), אחרת נשארים פסים
    const f = Float32Array.from(d), by = all.map(near);
    for (let t = 0; t < rounds; t++) for (let k = 0; k < all.length; k++) { const p = all[k] * 4, b = by[k]; for (let c = 0; c < 3; c++) { let a = 0; for (let j = 0; j < b.length; j++) a += f[b[j] * 4 + c]; f[p + c] += (a / b.length - f[p + c]) * 1.7; } }
    all.forEach((i) => { for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.max(0, Math.min(255, Math.round(f[i * 4 + c]))); });
  }
  function regions(test, w, h2) { // רכיבים מחוברים -> מערך של מערכי פיקסלים
    const seen = new Uint8Array(w * h2), list = [];
    for (let s = 0; s < w * h2; s++) {
      if (seen[s] || !test(s)) continue;
      const q = [s];
      seen[s] = 1;
      for (let k = 0; k < q.length; k++) {
        const i = q[k], c = i % w;
        for (const j of [c > 0 ? i - 1 : -1, c < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h2 && !seen[j] && test(j)) { seen[j] = 1; q.push(j); }
      }
      list.push(q);
    }
    return list;
  }
  // מוצאים את הרקע לבד מתוך כמה עמודים. איפה שהעמודים זהים - זה הרקע (וגם שורת החיפוש והשורה התחתונה).
  // איפה שהם שונים, ההפרש מצייר את הצורה של כל אייקון וּוידג'ט. לכל צורה בודקים באיזה עמוד היא נמצאת,
  // ולוקחים את הרקע מהעמוד השני. מכוסה בכל העמודים -> משלימים מהצבעים שמסביב
  function autoWall(layers, w, h2) {
    const lw = 270, lh = Math.round(h2 * lw / w), n = lw * lh, N = layers.length;
    const px = layers.map((l) => pixels(l.c, lw, lh).d.data);
    const gap = (a, i, b, j) => Math.max(Math.abs(a[i * 4] - b[j * 4]), Math.abs(a[i * 4 + 1] - b[j * 4 + 1]), Math.abs(a[i * 4 + 2] - b[j * 4 + 2]));
    const spread = (m, r, v) => { let a = m; for (let t = 0; t < r; t++) { const b = a.slice(); for (let i = 0; i < n; i++) if (a[i] === v) { const c = i % lw; if (c > 0) b[i - 1] = v; if (c < lw - 1) b[i + 1] = v; if (i >= lw) b[i - lw] = v; if (i < n - lw) b[i + lw] = v; } a = b; } return a; };
    const boxOf = (q) => { let x0 = lw, y0 = lh, x1 = 0, y1 = 0; q.forEach((i) => { const c = i % lw, y = (i / lw) | 0; x0 = Math.min(x0, c); x1 = Math.max(x1, c); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); return { x0, y0, x1, y1 }; };
    const label = new Int8Array(n), objs = layers.map(() => []), body = [];
    let low = px[0].slice(), miss = new Uint8Array(n);

    // עמוד k מול מה שכבר ידוע (בהתחלה: העמוד הראשון)
    for (let k = 1; k < N; k++) {
      const A = low.slice(), B = px[k], D = new Uint8Array(n);
      for (let i = 0; i < n; i++) D[i] = gap(A, i, B, i) > 12 ? 1 : 0;
      // מורידים רעש ושמות דקים, ונשארות הצורות הגדולות
      const core = spread(spread(spread(spread(D, 1, 1), 5, 0), 4, 1), 0, 1), shapes = regions((i) => core[i], lw, lh).filter((q) => q.length > 150);
      const step = shapes.map((q) => {
        const inside = new Uint8Array(n);
        q.forEach((i) => { inside[i] = 1; });
        let a = 0, b = 0;
        q.forEach((i) => { for (const s of [1, -1, lw, -lw]) { const o = i - 4 * s, p = i + 3 * s; if (inside[i - s] || o < 0 || o >= n || p < 0 || p >= n || !inside[p]) continue; a += gap(A, p, A, o); b += gap(B, p, B, o); } });
        return { q, a, b };
      });
      const sumA = step.reduce((t, s) => t + (s.a > s.b ? s.q.length : 0), 0), sumB = step.reduce((t, s) => t + (s.b >= s.a ? s.q.length : 0), 0);
      const busyA = sumA >= sumB; // העמוד העמוס. הצורות שייכות אליו אלא אם רואים אחרת
      const inA = new Uint8Array(n), inB = new Uint8Array(n), shapeA = [], shapeB = [];
      step.forEach((s) => { const isA = busyA ? s.b < 1.5 * s.a : s.a > 1.5 * s.b, r = boxOf(s.q); (isA ? shapeA : shapeB).push(r); s.q.forEach((i) => { (isA ? inA : inB)[i] = 1; }); });
      // בעמוד הפחות עמוס יכולים להתחבא ווידג'טים בדיוק מתחת לצורות של העמוד העמוס
      const quiet = busyA ? B : A, zoneQ = spread(busyA ? inA : inB, 4, 1);
      const hid = new Uint8Array(n), rim = new Uint8Array(n), bodyA = spread(inA, 2, 1), bodyB = spread(inB, 2, 1); // body = האייקונים עצמם, בלי שמות
      const grid = gridOf(busyA ? shapeA : shapeB);
      // לאייקון בעמוד העמוס יש גם שם מתחתיו
      (busyA ? shapeA : shapeB).filter((r) => r.x1 - r.x0 < 52 && r.y1 - r.y0 < 56).forEach((r) => { for (let y = r.y1; y <= Math.min(lh - 1, r.y0 + 58); y++) for (let c = Math.max(0, r.x0 - 5); c <= Math.min(lw - 1, r.x1 + 5); c++) if (D[y * lw + c]) (busyA ? inA : inB)[y * lw + c] = 1; });
      hidden(quiet, zoneQ).filter((r) => fits(r, grid)).forEach((r) => {
        (busyA ? shapeB : shapeA).push(r);
        // בדיוק לפי הצורה, עם פינות עגולות: מה שמסביב הוא רקע אמיתי, ואסור שיזוז עם הווידג'ט
        const R = Math.min(12, (r.y1 - r.y0) / 2 + 3), x0 = r.x0 + 1, x1 = r.x1 - 1, y0 = r.y0 - 3, y1 = r.y1 + 3; // הצלעות נמדדות 2 פיקסלים מחוץ לקצה לרוחב, ו-2 בתוכו לגובה
        for (let y = Math.max(0, y0); y <= Math.min(lh - 1, y1); y++) {
          const dy = Math.max(0, y0 + R - y, y - (y1 - R)), cut = Math.round((R - Math.sqrt(Math.max(0, R * R - dy * dy))) * 0.8);
          for (let c = x0 + cut; c <= x1 - cut; c++) { hid[y * lw + c] = 1; (busyA ? bodyB : bodyA)[y * lw + c] = 1; }
        }
        if (r.tail) for (let y = Math.max(0, r.y0 - 7); y <= Math.min(lh - 1, r.y1 + 6); y++) for (let c = Math.max(0, r.x0 - 5); c <= Math.min(lw - 1, r.x1 + 5); c++) rim[y * lw + c] = 1; // קו המתאר של האייקון יוצא קצת מהצורה
        if (r.tail) for (let y = y1 + 1; y <= Math.min(lh - 1, y1 + r.tail); y++) for (let c = Math.max(0, r.x0 - 8); c <= Math.min(lw - 1, r.x1 + 8); c++) hid[y * lw + c] = 1;
      });
      const a2 = spread(inA, 3, 1), b2 = spread(inB, 3, 1);
      for (let i = 0; i < n; i++) if (hid[i] || rim[i]) (busyA ? b2 : a2)[i] = 1;
      const wide = spread(D, 2, 1), was = miss;
      // אזור שעוד לא ידוע, והעמוד הזה נראה בו כמו הווידג'ט שכיסה אותו: גם כאן זה וידג'ט ולא רקע
      const same = spread(spread(was.map((v, i) => (v && !D[i] ? 1 : 0)), 2, 0), 5, 1);
      for (let i = 0; i < n; i++) if (same[i] && was[i]) { b2[i] = 1; bodyB[i] = 1; }
      miss = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        const oa = a2[i] || was[i], ob = b2[i];
        let from = 0; // 0 = נשארים עם הקודם, 1 = העמוד החדש
        if (was[i]) { if (ob) miss[i] = 1; else from = 1; } else if (oa && ob) miss[i] = 1; else if (wide[i]) {
          if (oa) from = 1; else if (!ob) from = busyA ? 1 : 0; // שמות דקים ורעש: שייכים לעמוד העמוס
        }
        if (from) { label[i] = k; for (let c = 0; c < 3; c++) low[i * 4 + c] = B[i * 4 + c]; }
      }
      if (k === 1) { objs[0] = shapeA; body[0] = bodyA; }
      objs[k] = shapeB;
      body[k] = bodyB;
    }

    // הטורים והשורות של מסך הבית, לפי האייקונים שכבר נמצאו
    function gridOf(list) {
      const ic = list.filter((r) => r.x1 - r.x0 > 28 && r.x1 - r.x0 < 52 && r.y1 - r.y0 > 28 && r.y1 - r.y0 < 60);
      const lines = (v) => { const out = []; v.sort((a, b) => a - b).forEach((x) => { const g = out[out.length - 1]; if (g && x - g[g.length - 1] < 9) g.push(x); else out.push([x]); }); return out.map((g) => g[g.length >> 1]); };
      if (ic.length < 4) return null;
      const size = ic.map((r) => r.x1 - r.x0).sort((a, b) => a - b)[ic.length >> 1], cols = lines(ic.map((r) => (r.x0 + r.x1) / 2)), rows = lines(ic.map((r) => r.y0 + size / 2));
      const step = (v) => { const d = v.slice(1).map((x, i) => x - v[i]).sort((a, b) => a - b); return d[0] || 0; };
      return { size, cols, rows, dx: step(cols), dy: step(rows) };
    }
    // אייקון או ווידג'ט אמיתי יושב על הטורים והשורות. ציור שברקע לא
    function fits(r, g) {
      const W = r.x1 - r.x0, H = r.y1 - r.y0, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      if (!g || !g.dx || !g.dy) return W > 70 || (W > 30 && W < 44 && Math.abs(W - H) < 5);
      const on = (v, list, d, half) => list.some((x) => { const m = (v - x) / d * (half ? 2 : 1); return Math.abs(m - Math.round(m)) * d / (half ? 2 : 1) < 5; });
      const icon = Math.abs(W - g.size + 2) < 5.5 && Math.abs(W - H) < 5;
      if (icon) return on(cx, g.cols, g.dx) && on(cy, g.rows, g.dy);
      return W > g.dx * 1.4 && H > g.dy * 0.4 && on(cx, g.cols, g.dx, true) && on(cy, g.rows, g.dy, true);
    }
    // מלבן עם ארבע צלעות ישרות וצבע אחיד לאורכן = ווידג'ט או אייקון
    function hidden(d, zone) {
      const T = 11, row = new Uint16Array((lw + 1) * lh), segs = [], found = [];
      for (let y = 2; y < lh - 2; y++) for (let c = 0; c < lw; c++) row[y * (lw + 1) + c + 1] = row[y * (lw + 1) + c] + (gap(d, (y - 2) * lw + c, d, (y + 2) * lw + c) > T ? 1 : 0);
      const side = (y, a, b) => (y < 2 || y >= lh - 2 ? 0 : (row[y * (lw + 1) + b + 1] - row[y * (lw + 1) + a]) / (b - a + 1));
      for (let c = 2; c < lw - 2; c++) {
        let a = -1, last = -1;
        for (let y = 0; y <= lh; y++) {
          const i = y * lw + c, on = y < lh && zone[i] && gap(d, i - 2, d, i + 2) > T;
          if (on) { if (a < 0) a = y; last = y; } else if (a >= 0 && y - last > 2) { if (last - a >= 11) segs.push({ c, a, b: last }); a = -1; }
        }
      }
      for (const p of segs) for (const q of segs) {
        const W = q.c - p.c, a = Math.max(p.a, q.a), b = Math.min(p.b, q.b);
        if (W < 26 || b - a < 10) continue;
        const m0 = p.c + Math.round(W * 0.3), m1 = q.c - Math.round(W * 0.3), pad = 3;
        let t = -1, e = -1;
        for (let y = a + 4; y > a - 24 && t < 0; y--) if (side(y, m0, m1) > 0.8) t = y;
        for (let y = b - 4; y < b + 24 && e < 0; y++) if (side(y, m0, m1) > 0.8) e = y;
        if (t < 0 || e < 0 || e - t < 26 || b - a < 0.35 * (e - t)) continue;
        const ring = [];
        for (let c = m0; c <= m1; c += 2) ring.push((t + pad + 1) * lw + c, (e - pad - 1) * lw + c);
        for (let y = a + 2; y <= b - 2; y += 2) ring.push(y * lw + p.c + pad, y * lw + q.c - pad);
        const mean = [0, 1, 2].map((z) => ring.reduce((v, i) => v + d[i * 4 + z], 0) / ring.length);
        const same = ring.filter((i) => Math.max(...mean.map((g, z) => Math.abs(g - d[i * 4 + z]))) < 26).length / ring.length;
        if (same > 0.82) found.push({ x0: p.c, x1: q.c, y0: t, y1: e, score: same * Math.sqrt(W * (e - t)) });
      }
      const keep = [];
      found.sort((a, b) => b.score - a.score).forEach((f) => { if (!keep.some((g) => f.x0 < g.x1 && f.x1 > g.x0 && f.y0 < g.y1 && f.y1 > g.y0)) keep.push(Object.assign(f, { tail: f.x1 - f.x0 < 60 ? 15 : 0 })); });
      return keep;
    }
    const hole = miss.slice();
    // הצבעים למילוי נלקחים קצת רחוק מהקצה, שלא יזלוג לתוכם צבע של הווידג'ט
    const paint = low.slice();
    fillIn(paint, spread(miss, 4, 1), lw, lh, 120);
    for (let i = 0; i < n; i++) if (hole[i]) for (let c = 0; c < 3; c++) low[i * 4 + c] = paint[i * 4 + c];
    const res = layers[0].g.createImageData(w, h2), to = res.data, kx = lw / w, ky = lh / h2;
    for (let y = 0; y < h2; y++) {
      const fy = Math.min(lh - 1.001, Math.max(0, (y + 0.5) * ky - 0.5)), y0 = fy | 0, ty = fy - y0, row = Math.min(lh - 1, (y * ky) | 0) * lw;
      for (let c = 0; c < w; c++) {
        const p = (y * w + c) * 4, i = row + Math.min(lw - 1, (c * kx) | 0);
        if (!hole[i]) { const d = layers[label[i]].d.data; to[p] = d[p]; to[p + 1] = d[p + 1]; to[p + 2] = d[p + 2]; } else {
          const fx = Math.min(lw - 1.001, Math.max(0, (c + 0.5) * kx - 0.5)), x0 = fx | 0, tx = fx - x0, a = (y0 * lw + x0) * 4, b = a + lw * 4;
          for (let z = 0; z < 3; z++) to[p + z] = (low[a + z] * (1 - tx) + low[a + 4 + z] * tx) * (1 - ty) + (low[b + z] * (1 - tx) + low[b + 4 + z] * tx) * ty;
        }
        to[p + 3] = 255;
      }
    }
    // לניקוי: איפה בכלל יש אייקונים בכל עמוד (כולל מקום לשם שמתחת לאייקון)
    const zone = body.map((o) => {
      const z = o.slice(), out = new Uint8Array(n);
      for (let t = 0; t < 17; t++) for (let i = n - 1; i >= lw; i--) if (z[i - lw]) z[i] = 1;
      for (let i = 0; i < n; i++) if (z[i] && !o[i]) for (let c = Math.max(0, i % lw - 9); c <= Math.min(lw - 1, i % lw + 9); c++) out[i - i % lw + c] = 1;
      return out;
    });
    return { img: res, zone, body, objs, lw, lh };
  }
  // פירורים: חתיכות קטנות של רקע מחוץ לכל אייקון לא צריכות לזוז עם העמוד
  function dropCrumbs(m, zone, body, pg, wall, lw, lh, w, h2) {
    const low = new Uint8Array(lw * lh), at = (y, c) => Math.min(lh - 1, (y * lh / h2) | 0) * lw + Math.min(lw - 1, (c * lw / w) | 0);
    for (let y = 0; y < h2; y++) for (let c = 0; c < w; c++) if (m[y * w + c] > 40) low[at(y, c)] = 1;
    // מתחת לאייקון נשאר רק השם: הוא בהיר מהרקע (או כהה ממנו). כל השאר שם הוא רקע ולא זז
    let white = 0;
    const diff = (i, c) => pg[i * 4 + c] - wall[i * 4 + c];
    for (let y = 0; y < h2; y++) for (let c = 0; c < w; c++) { const i = y * w + c, j = at(y, c); if (m[i] > 128 && zone[j] && !body[j]) { const v = diff(i, 0) + diff(i, 1) + diff(i, 2); if (Math.abs(v) > 120) white += Math.sign(v); } }
    const s = white >= 0 ? 1 : -1, tiny = 16 * (w / 392) * (w / 392);
    for (let y = 0; y < h2; y++) for (let c = 0; c < w; c++) { const i = y * w + c; if (m[i] && !body[at(y, c)] && (!zone[at(y, c)] || Math.min(diff(i, 0) * s, diff(i, 1) * s, diff(i, 2) * s) < 4)) m[i] = 0; }
    regions((i) => m[i] > 20, w, h2).forEach((q) => { if (q.length < tiny / 8 || (q.length < tiny && !q.some((i) => zone[at((i / w) | 0, i % w)]))) q.forEach((i) => { m[i] = 0; }); });
    const drop = new Uint8Array(lw * lh);
    regions((i) => low[i], lw, lh).forEach((q) => { if (q.length < 3 || (q.length < 500 && !q.some((i) => zone[i] || body[i]))) q.forEach((i) => { drop[i] = 1; }); });
    for (let y = 0; y < h2; y++) for (let c = 0; c < w; c++) if (m[y * w + c] && drop[at(y, c)]) m[y * w + c] = 0;
  }
  // השמות של האפליקציות והשעה למעלה תמיד באותו צבע. לפי השמות יודעים אם השעה לבנה או שחורה
  function labelsAreWhite(l, wall, objs, lw, w, h2) {
    let sum = 0;
    const f = w / lw, lum = (d, p) => d[p] * 0.3 + d[p + 1] * 0.59 + d[p + 2] * 0.11;
    objs.filter((r) => r.x1 - r.x0 > 26 && r.x1 - r.x0 < 62 && r.y1 - r.y0 > 26 && r.y1 - r.y0 < 70).forEach((r) => {
      for (let y = Math.round((r.y0 + 41) * f); y < Math.min(h2, Math.round((r.y0 + 56) * f)); y += 2) for (let c = Math.round(r.x0 * f); c < r.x1 * f; c += 2) { const p = (y * w + c) * 4, v = lum(l.d.data, p) - lum(wall, p); if (Math.abs(v) > 30) sum += Math.sign(v); }
    });
    return Math.abs(sum) < 40 ? null : sum > 0;
  }
  // מחפשים לבד שעון ספרתי: ארבע ספרות באותו גובה, עם שתי נקודות באמצע
  function autoClock(l, w, h2) {
    const d = l.d.data, f = 2, lw = Math.floor(w / f), lh = Math.floor(h2 * 0.75 / f), L = new Float32Array(lw * lh);
    for (let y = 0; y < lh; y++) for (let c = 0; c < lw; c++) { const p = (y * f * w + c * f) * 4; L[y * lw + c] = d[p] * 0.3 + d[p + 1] * 0.59 + d[p + 2] * 0.11; }
    const near = (b, a) => Math.abs(b.y0 - a.y0) < a.h * 0.15 && Math.abs(b.y1 - a.y1) < a.h * 0.15;
    for (const dark of [true, false]) {
      const bits = regions((i) => (dark ? L[i] < 90 : L[i] > 215), lw, lh).filter((q) => q.length > 3 && q.length < lw * lw * 0.01).map((q) => { let x0 = lw, y0 = lh, x1 = 0, y1 = 0; q.forEach((i) => { const c = i % lw, y = (i / lw) | 0; x0 = Math.min(x0, c); x1 = Math.max(x1, c); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); return { x0, y0, x1, y1, h: y1 - y0 + 1, w: x1 - x0 + 1 }; });
      const nums = bits.filter((b) => b.h > lw * 0.022 && b.h < lw * 0.09 && b.w < b.h && b.w > b.h * 0.12);
      for (const a of nums) {
        const line = nums.filter((b) => near(b, a) && b.x0 >= a.x0 && b.x0 - a.x0 < a.h * 4.2).sort((p, q) => p.x0 - q.x0);
        if (line.length !== 4 || nums.some((b) => b !== a && near(b, a) && b.x1 < a.x0 && a.x0 - b.x1 < a.h * 0.6)) continue;
        const dots = bits.filter((b) => b.h < a.h * 0.35 && b.w < a.h * 0.35 && b.x0 > line[1].x1 && b.x1 < line[2].x0 && b.y0 > a.y0 - 1 && b.y1 < a.y1 + 2);
        if (dots.length === 2 && Math.abs(dots[0].x0 - dots[1].x0) < 3) { const k = findClock(l, (line[0].x0 + line[3].x1) / 2 / lw, (a.y0 + a.y1) / 2 * f / h2, w, h2); if (k) return k; }
      }
    }
    return null;
  }
  // מוחקים את השעה הישנה מהצילום; במקומה מצוירת השעה האמיתית
  function wipeClock(d, k, w, h2) {
    const x0 = Math.max(1, Math.round(k.x0 * w) - 7), x1 = Math.min(w - 2, Math.round(k.x1 * w) + 7);
    for (let y = Math.max(0, Math.round(k.y0 * h2) - 6); y <= Math.min(h2 - 1, Math.round(k.y1 * h2) + 6); y++) {
      for (let c = 0; c < 3; c++) {
        const a = d[(y * w + x0) * 4 + c], b = d[(y * w + x1) * 4 + c];
        for (let q = x0; q <= x1; q++) d[(y * w + q) * 4 + c] = a + (b - a) * (q - x0) / (x1 - x0);
      }
    }
  }
  const nowText = () => { const t = new Date(); return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'); };
  setInterval(() => { if (isOpen) home.querySelectorAll('.clk').forEach((e) => { if (e.textContent !== nowText()) e.textContent = nowText(); }); }, 1000);
  function clockEl(k, W, H) {
    const e = el('<i class="clk"></i>');
    e.textContent = nowText();
    e.style.cssText = `left:${(k.x0 + k.x1) / 2 * W}px;top:${(k.y0 + k.y1) / 2 * H}px;font-size:${(k.y1 - k.y0) * H / 0.72}px;color:${k.color}`;
    return e;
  }
  // נגעו ליד שעון בצילום: מוצאים בדיוק איפה הספרות ומה הצבע שלהן
  function findClock(l, x, y, w, h2) {
    const d = l.d.data, a = Math.max(0, Math.round(x * w - w * 0.17)), b = Math.min(w - 1, Math.round(x * w + w * 0.17)), t = Math.max(0, Math.round(y * h2 - w * 0.055)), u = Math.min(h2 - 1, Math.round(y * h2 + w * 0.055));
    const lum = (i) => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11, all = [];
    for (let q = t; q <= u; q += 3) for (let c = a; c <= b; c += 3) all.push(lum(q * w + c));
    const mid = all.sort((m, n) => m - n)[all.length >> 1], mark = new Uint8Array(w * h2);
    for (let q = t; q <= u; q++) for (let c = a; c <= b; c++) if (Math.abs(lum(q * w + c) - mid) > 80) mark[q * w + c] = 1;
    // ספרות: צורות בגובה דומה, ליד הנקודה שנגעו בה
    const box = regions((i) => mark[i], w, h2).map((g) => { let r = [w, h2, 0, 0]; g.forEach((i) => { const c = i % w, q = (i / w) | 0; r = [Math.min(r[0], c), Math.min(r[1], q), Math.max(r[2], c), Math.max(r[3], q)]; }); return { r, g }; })
      .filter((o) => { const H = o.r[3] - o.r[1], W = o.r[2] - o.r[0]; return H > w * 0.018 && H < w * 0.085 && W < H * 1.2 && o.r[0] > a && o.r[2] < b; });
    if (box.length < 3 || box.length > 5) return null;
    const r = box.reduce((m, o) => [Math.min(m[0], o.r[0]), Math.min(m[1], o.r[1]), Math.max(m[2], o.r[2]), Math.max(m[3], o.r[3])], [w, h2, 0, 0]);
    if (r[3] - r[1] > w * 0.09) return null;
    const ink = box[0].g.slice().sort((m, n) => Math.abs(lum(n) - mid) - Math.abs(lum(m) - mid))[0] * 4;
    return { x0: r[0] / w, y0: r[1] / h2, x1: r[2] / w, y1: r[3] / h2, color: `rgb(${d[ink]},${d[ink + 1]},${d[ink + 2]})` };
  }
  // ווידג'ט חצי שקוף: במקומות שהצבע שלו דומה לרקע נפערים חורים. ממלאים את כל המלבן שלו (בלי הפינות העגולות)
  function solidWidgets(m, w, h2) {
    const f = w / 270, lw = 270, lh = Math.floor(h2 / f), low = new Uint8Array(lw * lh);
    for (let y = 0; y < lh; y++) for (let c = 0; c < lw; c++) low[y * lw + c] = m[Math.floor((y + 0.5) * f) * w + Math.floor((c + 0.5) * f)] > 100 ? 1 : 0;
    regions((i) => low[i], lw, lh).forEach((q) => {
      let x0 = lw, y0 = lh, x1 = 0, y1 = 0;
      q.forEach((i) => { const c = i % lw, y = (i / lw) | 0; x0 = Math.min(x0, c); x1 = Math.max(x1, c); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      const W = x1 - x0, H = y1 - y0;
      if (W < lw * 0.25 || H < lw * 0.12 || q.length < W * H * 0.6) return;
      const a = (x0 + 1.5) * f, b = (x1 - 0.5) * f, t = (y0 + 1.5) * f, e = (y1 - 0.5) * f, r = Math.min((e - t) / 2, 20 * f);
      for (let y = Math.ceil(t); y < e; y++) {
        const dy = Math.max(0, t + r - y, y - (e - r)), cut = r - Math.sqrt(Math.max(0, r * r - dy * dy));
        for (let c = Math.ceil(a + cut); c < b - cut; c++) m[y * w + c] = 255;
      }
    });
  }
  // בונים פעם אחת ומשאירים מוכן, כדי שלא יהיה הבהוב או גמגום מול הצופה
  let building = null;
  function build() {
    if (built) return Promise.resolve();
    if (!building) building = buildLayers().finally(() => { building = null; });
    return building.then(build);
  }
  function placeDots(p, dots, layers, w, h2, H) {
    p.ind = layers.map((l) => {
      const c = document.createElement('canvas');
      c.width = dots.w; c.height = dots.h;
      c.getContext('2d').putImageData(l.g.getImageData(dots.x, dots.y, dots.w, dots.h), 0, 0);
      return c;
    });
    p.indAt = -1;
    p.indEl.width = dots.w; p.indEl.height = dots.h;
    const k = innerWidth / w;
    p.indEl.style.cssText = `left:${dots.x * k}px;top:${dots.y / h2 * H}px;width:${dots.w * k}px;height:${dots.h / h2 * H}px`;
  }
  function fillTrack(P2, layers, w, h2, H) {
    P2.track.innerHTML = '';
    P2.pages().forEach((p, i) => {
      if (!layers[i]) return;
      const d = el('<div class="hm-page"></div>');
      d.style.cssText = `right:${i * 100}%;height:${H}px`;
      // עותק רגיל: הקנבס שקראנו ממנו פיקסלים יושב בזיכרון הרגיל, ומזיזים אותו לאט יותר
      const shot = document.createElement('canvas');
      shot.width = w; shot.height = h2;
      shot.getContext('2d').drawImage(layers[i].c, 0, 0);
      layers[i].c.width = 0;
      d.appendChild(shot);
      p.spots.forEach((sp) => { const b = el(`<i class="hm-tag">${sp.v === 'notes' ? 'Notes' : sp.v}</i>`); b.style.left = sp.x * 100 + '%'; b.style.top = sp.y * 100 + '%'; d.appendChild(b); });
      if (p.clock) d.appendChild(clockEl(p.clock, innerWidth, H));
      if (P2 === P && badgeHere(i)) { const b = el('<i class="bdg"></i>'); placeBadge(b, innerWidth, H); d.appendChild(b); }
      P2.track.appendChild(d);
    });
  }

  // ---- בניית מסך כל האפליקציות מתוך הצילומים ----
  // הנקודות: השורה הנמוכה שבה העמודים נבדלים. בכל עמוד נקודה אחרת בהירה, וכך יודעים גם מה הסדר ביניהם
  function drawerDots(layers, w, h2) {
    if (layers.length < 2) return null;
    const lum = (d, i) => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11, from = Math.round(h2 * 0.68), to = Math.round(h2 * 0.95), rows = [];
    for (let y = from; y < to; y++) {
      let a = w, b = -1;
      for (let c = 0; c < w; c++) {
        let lo = 255, hi = 0;
        for (const l of layers) { const v = lum(l.d.data, y * w + c); lo = Math.min(lo, v); hi = Math.max(hi, v); }
        if (hi - lo > 26) { a = Math.min(a, c); b = Math.max(b, c); }
      }
      rows.push([a, b]);
    }
    let best = null;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][1] < 0) continue;
      let j = i, a = w, b = -1;
      while (j < rows.length && rows[j][1] >= 0) { a = Math.min(a, rows[j][0]); b = Math.max(b, rows[j][1]); j++; }
      if (i > 0 && j - i > w * 0.004 && j - i < h2 * 0.02 && a > w * 0.2 && b < w * 0.8) {
        const at = layers.map((l) => { // מרכז הנקודה הבהירה בעמוד הזה
          let s = 0, t = 0;
          for (let y = from + i; y < from + j; y++) for (let c = a; c <= b; c++) { let lo = 255; for (const q of layers) lo = Math.min(lo, lum(q.d.data, y * w + c)); const v = lum(l.d.data, y * w + c) - lo; if (v > 26) { s += v; t += v * c; } }
          return s ? t / s : -1;
        });
        if (at.every((v) => v >= 0)) best = { x: Math.max(0, a - 4), y: from + i - 3, w: b - a + 9, h: j - i + 6, at };
      }
      i = j;
    }
    return best;
  }
  // האייקונים יושבים על רקע מטושטש: כל מקום עם קו חד, וכל מה שסגור בתוכו, הוא אייקון או שם
  function sharpParts(d, lw, lh) {
    const n = lw * lh, m = new Uint8Array(n), out = new Uint8Array(n), q = [];
    const gap = (i, j) => Math.max(Math.abs(d[i * 4] - d[j * 4]), Math.abs(d[i * 4 + 1] - d[j * 4 + 1]), Math.abs(d[i * 4 + 2] - d[j * 4 + 2]));
    for (let y = 1; y < lh - 1; y++) for (let c = 1; c < lw - 1; c++) { const i = y * lw + c; if (gap(i - 1, i + 1) > 9 || gap(i - lw, i + lw) > 9) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) m[i + a * lw + b] = 1; }
    const add = (i) => { if (!m[i] && !out[i]) { out[i] = 1; q.push(i); } };
    for (let c = 0; c < lw; c++) { add(c); add(n - 1 - c); }
    for (let y = 0; y < lh; y++) { add(y * lw); add(y * lw + lw - 1); }
    while (q.length) { const i = q.pop(), c = i % lw; if (c > 0) add(i - 1); if (c < lw - 1) add(i + 1); if (i >= lw) add(i - lw); if (i < n - lw) add(i + lw); }
    for (let i = 0; i < n; i++) m[i] = out[i] ? 0 : 1;
    return m;
  }
  function grow(m, lw, lh, r) { let a = m; for (let t = 0; t < r; t++) { const b = a.slice(); for (let i = 0; i < a.length; i++) if (a[i]) { const c = i % lw; if (c > 0) b[i - 1] = 1; if (c < lw - 1) b[i + 1] = 1; if (i >= lw) b[i - lw] = 1; if (i < a.length - lw) b[i + lw] = 1; } a = b; } return a; }
  async function buildDrawer(H) {
    D.track.innerHTML = '';
    D.ind = null;
    D.indEl.style.display = 'none';
    if (!drawer.length) return;
    await frame();
    const ims = await Promise.all(drawer.map((p) => loadImg(p.img)));
    const w = ims[0].width, h2 = ims[0].height, lw = 270, lh = Math.round(h2 * lw / w), n = lw * lh, layers = ims.map((im) => pixels(im, w, h2));
    const px = ims.map((im) => pixels(im, lw, lh).d.data), parts = px.map((d) => sharpParts(d, lw, lh));
    const dots = drawerDots(layers, w, h2), kx = lw / w, ky = lh / h2;
    // מה שזהה בכל העמודים (חיפוש, שלוש הנקודות) נשאר במקום ולא זז עם האייקונים
    const still2 = new Uint8Array(n);
    regions((i) => parts[0][i], lw, lh).forEach((q) => {
      const y = q.reduce((a, i) => a + ((i / lw) | 0), 0) / q.length / lh;
      const same = px.length > 1 ? q.filter((i) => px.every((d) => Math.max(Math.abs(d[i * 4] - px[0][i * 4]), Math.abs(d[i * 4 + 1] - px[0][i * 4 + 1]), Math.abs(d[i * 4 + 2] - px[0][i * 4 + 2])) < 16)).length > q.length * 0.92 : (y > 0.86 || y < 0.1);
      if (same) q.forEach((i) => { still2[i] = 1; });
    });
    const moving = parts.map((m) => grow(m.map((v, i) => (v && !still2[i] ? 1 : 0)), lw, lh, 3)), stay = grow(still2, lw, lh, 2);
    // הרקע: מכל מקום לוקחים עמוד שאין בו שם אייקון. יש בכולם -> משלימים מסביב. הרקע מטושטש, אז לא רואים הבדל
    const low = px[0].slice(), hole = new Uint8Array(n), from = new Int8Array(n);
    for (let i = 0; i < n; i++) {
      const k = stay[i] ? 0 : moving.findIndex((m) => !m[i]);
      if (k < 0) hole[i] = 1; else { from[i] = k; for (let c = 0; c < 3; c++) low[i * 4 + c] = px[k][i * 4 + c]; }
    }
    fillIn(low, hole, lw, lh, 60);
    drBg.width = w; drBg.height = h2; drBg.style.height = H + 'px';
    const g = drBg.getContext('2d'), bg = g.createImageData(w, h2), to = bg.data;
    const cell = (y, c) => Math.min(lh - 1, (y * ky) | 0) * lw + Math.min(lw - 1, (c * kx) | 0);
    for (let y = 0; y < h2; y++) {
      const fy = Math.min(lh - 1.001, Math.max(0, (y + 0.5) * ky - 0.5)), y0 = fy | 0, ty = fy - y0;
      for (let c = 0; c < w; c++) {
        const p = (y * w + c) * 4, i = cell(y, c);
        if (!hole[i]) { const d = layers[from[i]].d.data; to[p] = d[p]; to[p + 1] = d[p + 1]; to[p + 2] = d[p + 2]; } else {
          const fx = Math.min(lw - 1.001, Math.max(0, (c + 0.5) * kx - 0.5)), x0 = fx | 0, tx = fx - x0, a = (y0 * lw + x0) * 4, b = a + lw * 4;
          for (let z = 0; z < 3; z++) to[p + z] = (low[a + z] * (1 - tx) + low[a + 4 + z] * tx) * (1 - ty) + (low[b + z] * (1 - tx) + low[b + 4 + z] * tx) * ty;
        }
        to[p + 3] = 255;
      }
    }
    if (dots) { // הנקודות מצוירות בנפרד, ומתחתיהן הרקע של העמוד הראשון
      placeDots(D, dots, layers, w, h2, H);
    }
    const inDots = (y, c) => dots && y >= dots.y && y < dots.y + dots.h && c >= dots.x && c < dots.x + dots.w;
    for (const [k, l] of layers.entries()) {
      await frame(); // נותנים למסך הבחירה לנשום בין עמוד לעמוד
      const m = iconMask(l.d.data, to, w, h2).m;
      for (let y = 0; y < h2; y++) for (let c = 0; c < w; c++) { const i = y * w + c; if (m[i]) { const j = cell(y, c); if (!moving[k][j] || stay[j] || inDots(y, c)) m[i] = 0; } }
      cleanEdges(l.d.data, to, m, w, h2);
      for (let i = 0; i < w * h2; i++) l.d.data[i * 4 + 3] = m[i];
      l.g.putImageData(l.d, 0, 0);
    }
    g.putImageData(bg, 0, 0);
    fillTrack(D, layers, w, h2, H);
  }
  // אחרי שמוסיפים צילומים: מסדרים לפי הנקודה הבהירה, ואם אותו עמוד צולם פעמיים נשאר החדש
  async function sortDrawer() {
    if (drawer.length < 2) return true;
    const ims = await Promise.all(drawer.map((p) => loadImg(p.img))), w = 540, h2 = Math.round(w * ims[0].height / ims[0].width);
    const dots = drawerDots(ims.map((im) => pixels(im, w, h2)), w, h2);
    if (!dots) return false;
    const list = drawer.map((p, i) => ({ p, at: dots.at[i] })), keepOnly = [];
    list.forEach((a) => { const old = keepOnly.find((b) => Math.abs(b.at - a.at) < w * 0.012); if (old) { old.p.img = a.p.img; old.p.seen = false; } else keepOnly.push(a); });
    drawer = keepOnly.sort((a, b) => b.at - a.at).map((a) => a.p);
    return true;
  }
  async function buildLayers() {
    const mine = stamp;
    const ims = await Promise.all(data.pages.map((p) => loadImg(p.img)));
    const wallIm = data.wall ? await loadImg(data.wall) : null;
    const wallEl = home.querySelector('.hm-wall');
    const w = ims[0].width, h2 = ims[0].height, H = screenH();
    const layers = ims.map((im) => pixels(im, w, h2));
    data.pages.forEach((p, i) => {
      if (p.clock || p.noClock || !layers[i]) return;
      p.clock = autoClock(layers[i], w, h2) || undefined;
      p.noClock = !p.clock;
      keep();
    });
    data.pages.forEach((p, i) => { if (p.clock && layers[i]) { wipeClock(layers[i].d.data, p.clock, w, h2); layers[i].g.putImageData(layers[i].d, 0, 0); } });
    const auto = !wallIm && layers.length > 1 ? autoWall(layers, w, h2) : null, hasWall = Boolean(wallIm || auto);
    wallEl.style.display = hasWall ? '' : 'none';
    if (!hasWall) { P.ind = null; P.indEl.style.display = 'none'; }
    if (hasWall) {
      const wall = wallIm ? pixels(wallIm, w, h2) : { d: auto.img };
      const orig = wall.d.data.slice();
      const masks = layers.map((l) => iconMask(l.d.data, wall.d.data, w, h2).m);
      // מתחת לשורת הסטטוס תמיד רקע: שם הצילומים שונים קצת בגלל מחיקת השעה הישנה
      const top = native && native.statusHeight ? Math.ceil(native.statusHeight() / H * h2) + 6 : 0;
      masks.forEach((m, k) => {
        if (auto) dropCrumbs(m, auto.zone[k], auto.body[k], layers[k].d.data, orig, auto.lw, auto.lh, w, h2);
        solidWidgets(m, w, h2);
        m.fill(0, 0, top * w);
      });
      if (auto && !data.pages[0].ink) { // צילום ישן, שבו כבר נמחק צבע השעה
        const white = labelsAreWhite(layers[0], orig, auto.objs[0], auto.lw, w, h2);
        if (white !== null) data.pages.forEach((p) => { p.light = !white; });
      }
      const dots = layers.length > 1 ? findDots(masks, w, h2) : null;
      P.ind = null;
      P.indAt = -1;
      P.indEl.style.display = dots ? '' : 'none';
      if (dots) {
        placeDots(P, dots, layers, w, h2, H);
        masks.forEach((m) => { for (let y = dots.y; y < dots.y + dots.h; y++) m.fill(0, y * w + dots.x, y * w + dots.x + dots.w); });
      }
      // השורה התחתונה (Dock) זהה בכל העמודים -> גם היא נשארת במקום
      if (layers.length > 1) {
        const a = layers[0].d.data;
        const same = (l, p) => Math.abs(l.d.data[p] - a[p]) < 16 && Math.abs(l.d.data[p + 1] - a[p + 1]) < 16 && Math.abs(l.d.data[p + 2] - a[p + 2]) < 16;
        for (let i = Math.round(h2 * DOCK) * w; i < w * h2; i++) {
          const p = i * 4;
          if (masks[0][i] < 8 || !layers.every((l) => same(l, p))) continue;
          for (let c = 0; c < 3; c++) wall.d.data[p + c] = a[p + c];
          masks.forEach((m) => { m[i] = 0; });
        }
      }
      layers.forEach((l, k) => cleanEdges(l.d.data, orig, masks[k], w, h2));
      layers.forEach((l, k) => { for (let i = 0; i < w * h2; i++) l.d.data[i * 4 + 3] = masks[k][i]; l.g.putImageData(l.d, 0, 0); });
      wallEl.width = w; wallEl.height = h2; wallEl.style.height = H + 'px';
      wallEl.getContext('2d').putImageData(wall.d, 0, 0);
    }
    fillTrack(P, layers, w, h2, H);
    await buildDrawer(H);
    if (data.badge) placeBadge(homeBadge, innerWidth, H);
    built = mine === stamp; // השתנה משהו באמצע -> בונים שוב
  }

  // ==========================================================================
  // נגיעה באייקון פותחת את האפליקציה האמיתית
  // page.apps = [{ x, y, p, n, hand }]: מרכז האייקון, מזהה האפליקציה, השם שלה, ואם נבחרה ביד. p ריק = לא פותחים כלום
  // ==========================================================================
  const canOpen = Boolean(native && native.loadApps && native.canLaunch);
  const opens = () => canOpen && data.open !== false;
  let phoneApps = null, askApps = null, scanning = null, scanned = () => {};
  // האפליקציות שמותקנות בטלפון, עם האייקון של כל אחת. נשאר בטלפון
  function getApps() {
    if (phoneApps) return Promise.resolve(phoneApps);
    if (!askApps) {
      askApps = new Promise((ok) => {
        const t = setTimeout(() => ok([]), 20000);
        window.onNotesApps = (list) => { clearTimeout(t); ok(list || []); };
        native.loadApps();
      }).then((list) => { if (list.length) phoneApps = list; askApps = null; return list; });
    }
    return askApps;
  }
  // סכומים מצטברים: ממוצע צבע של כל מלבן בצילום בארבע פעולות
  function sums(d, w, h2) {
    const s = [0, 1, 2].map(() => new Uint32Array((w + 1) * (h2 + 1)));
    for (let c = 0; c < 3; c++) for (let y = 0; y < h2; y++) { let row = 0; for (let i = 0; i < w; i++) { row += d[(y * w + i) * 4 + c]; s[c][(y + 1) * (w + 1) + i + 1] = s[c][y * (w + 1) + i + 1] + row; } }
    return s;
  }
  function cells(s, w, h2, x0, y0, size, k, out) { // k על k ממוצעים של ריבוע בגודל size
    for (let r = 0, o = 0; r < k; r++) {
      const ya = Math.round(y0 + r * size / k), yb = Math.max(ya + 1, Math.round(y0 + (r + 1) * size / k));
      for (let q = 0; q < k; q++) {
        const xa = Math.round(x0 + q * size / k), xb = Math.max(xa + 1, Math.round(x0 + (q + 1) * size / k)), area = (xb - xa) * (yb - ya), W1 = w + 1;
        for (let c = 0; c < 3; c++) out[o++] = (s[c][yb * W1 + xb] - s[c][ya * W1 + xb] - s[c][yb * W1 + xa] + s[c][ya * W1 + xa]) / area;
      }
    }
    return out;
  }
  async function iconShape(a) {
    if (a.big !== undefined) return a.big;
    a.big = null;
    try {
      const N = 60, d = pixels(await loadImg(a.i), N, N).d.data, s = sums(d, N, N), solid = (k) => {
        const m = new Uint8Array(k * k * 3), z = N / k;
        for (let r = 0; r < k; r++) for (let q = 0; q < k; q++) {
          let ok = 1;
          for (let y = r * z; y < (r + 1) * z && ok; y++) for (let x = q * z; x < (q + 1) * z; x++) if (d[(y * N + x) * 4 + 3] < 250) { ok = 0; break; }
          for (let c = 0; c < 3; c++) m[(r * k + q) * 3 + c] = ok;
        }
        return m;
      };
      const small = cells(s, N, N, 0, 0, N, 5, new Float32Array(75)), big = cells(s, N, N, 0, 0, N, 12, new Float32Array(432)), ms = solid(5), mb = solid(12);
      if (ms.reduce((t, v) => t + v, 0) >= 27) a.big = { small, big, ms, mb, n: ms.reduce((t, v) => t + v, 0) };
    } catch (e) {}
    return a.big;
  }
  // כמה שני אייקונים שונים. מתעלמים מהחלק הכי שונה, כי לפעמים יושב שם עיגול של הודעות
  function unlike(t, c) {
    const dif = [];
    let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0;
    for (let i = 0; i < 432; i++) if (t.mb[i]) dif.push([Math.abs(t.big[i] - c[i]), i]);
    dif.sort((p, q) => p[0] - q[0]);
    dif.length = Math.floor(dif.length * 0.85);
    let sum = 0;
    dif.forEach(([v, i]) => { sum += v; n++; a += t.big[i]; b += c[i]; aa += t.big[i] * t.big[i]; bb += c[i] * c[i]; ab += t.big[i] * c[i]; });
    const same = (ab - a * b / n) / Math.sqrt(Math.max(1, (aa - a * a / n) * (bb - b * b / n)));
    return same < 0.88 ? 99 : sum / n;
  }
  let iconSize = 0; // נמדד בעמוד הראשון, וחוסך זמן בעמודים הבאים
  // מחפשים בצילום כל אייקון של הטלפון: קודם חיפוש גס בכל המסך, ואז בדיקה עדינה של המקומות הטובים
  async function findApps(img, apps, known) {
    const im = await loadImg(img), w = 360, h2 = Math.round(w * im.height / im.width), s = sums(pixels(im, w, h2).d.data, w, h2);
    const shapes = [];
    for (const a of apps) { const t = await iconShape(a); if (t) shapes.push([a, t]); }
    const hits = [], spotC = new Float32Array(75), fine = new Float32Array(432);
    let tick = performance.now();
    const rest = async () => { if (performance.now() - tick > 12) { await new Promise((ok) => setTimeout(ok, 4)); while (isOpen) await new Promise((ok) => setTimeout(ok, 500)); tick = performance.now(); } };
    for (const size of known ? [known] : [44, 49, 54, 59]) {
      for (let y = 14; y + size < h2; y += 4) {
        await rest();
        for (let x = 2; x + size < w; x += 4) {
          cells(s, w, h2, x, y, size, 5, spotC);
          let lo = 255, hi = 0;
          for (let i = 0; i < 75; i++) { if (spotC[i] < lo) lo = spotC[i]; if (spotC[i] > hi) hi = spotC[i]; }
          if (hi - lo < 14) continue; // רקע חלק
          for (let k = 0; k < shapes.length; k++) {
            const t = shapes[k][1], max = 20 * t.n;
            let sum = 0;
            for (let i = 0; i < 75; i++) { if (t.ms[i]) { const v = t.small[i] - spotC[i]; sum += v < 0 ? -v : v; if (sum > max) break; } }
            if (sum <= max) hits.push({ k, x, y, size, v: sum / t.n });
          }
        }
      }
    }
    hits.sort((a, b) => a.v - b.v);
    const tried = new Map(), good = [];
    for (const q of hits) {
      const near = tried.get(q.k) || [];
      if (near.length >= 6 || near.filter((o) => Math.abs(o.x - q.x) < 9 && Math.abs(o.y - q.y) < 9).length >= 2) continue;
      near.push(q);
      tried.set(q.k, near);
      await rest();
      const t = shapes[q.k][1];
      let best = { v: 99 };
      const look = (x, y, z) => { if (x < 0 || y < 0 || x + z >= w || y + z >= h2) return; const v = unlike(t, cells(s, w, h2, x, y, z, 12, fine)); if (v < best.v) best = { v, x, y, size: z }; };
      for (let z = q.size - 3; z <= q.size + 3; z += 3) for (let dy = -4; dy <= 4; dy += 2) for (let dx = -4; dx <= 4; dx += 2) look(q.x + dx, q.y + dy, z);
      if (best.v > 26) continue;
      const b = Object.assign({}, best);
      for (let z = b.size - 1; z <= b.size + 1; z++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) look(b.x + dx, b.y + dy, z);
      if (best.v < 9) good.push({ k: q.k, size: best.size, v: best.v, x: best.x + best.size / 2, y: best.y + best.size / 2 });
    }
    // בכל מקום במסך נשאר רק האייקון הכי דומה
    good.sort((a, b) => a.v - b.v);
    const out = [], sure = good.slice(0, 7).map((g) => g.size).sort((a, b) => a - b), size = sure[sure.length >> 1]; // כל האייקונים במסך באותו גודל
    good.forEach((g) => { if (Math.abs(g.size - size) < 3 && !out.some((o) => Math.hypot(o.x - g.x, o.y - g.y) < 32)) out.push(g); });
    if (known && out.length < 3) return findApps(img, apps); // אולי כאן האייקונים בגודל אחר
    if (out.length > 3) iconSize = size;
    return out.map((g) => ({ x: g.x / w, y: g.y / h2, p: shapes[g.k][0].p, n: shapes[g.k][0].n }));
  }
  // עובר על עמודים שעוד לא נבדקו. רץ ברקע, ועוצר בזמן הקסם
  function scanApps() {
    if (!opens() || scanning) return scanning;
    const next = () => data.pages.concat(drawer).find((p) => !p.seen);
    if (!next()) return null;
    scanning = (async () => {
      const apps = await getApps();
      for (let p = next(); p && apps.length; p = next()) {
        const img = p.img, found = await findApps(img, apps, iconSize).catch(() => []);
        if (p.img !== img) continue; // הצילום הוחלף בינתיים
        const hand = (p.apps || []).filter((a) => a.hand);
        p.apps = hand.concat(found.filter((a) => !nearest({ spots: hand }, a.x, a.y, screenH() / innerWidth)));
        p.seen = true;
        keep();
        try { localStorage.setItem(STORE2, JSON.stringify(drawer)); } catch (e) {}
        scanned();
      }
    })().catch(() => {}).then(() => { scanning = null; scanned(); });
    return scanning;
  }
  function appAt(cx, cy) {
    if (!opens()) return null;
    const H = screenH(), W = innerWidth, list = (p) => (p && p.apps) || [];
    const spots = upTo ? list(drawer[D.idx]) : list(data.pages[P.idx]).concat(...data.pages.map((p, i) => (i === P.idx ? [] : list(p).filter((a) => a.y > DOCK))));
    return nearest({ spots }, cx / W, (cy - W * 0.028) / H, H / W * 0.7, TAP * 0.75);
  }
  // ---- פתיחת אפליקציה, נמדד פריים אחרי פריים מהטלפון האמיתי ----
  // הפתקים: הדף שלהם גדל מתוך האייקון. top/tall = המקום שלו במסך המלא
  function growCard(node, spot, top, tall) {
    const W = innerWidth, H = screenH(), s0 = W * 0.145, sx = spot.x * W, sy = spot.y * H, w = 0.021, STEP = 8, TIME = 344, list = [];
    for (let t = 0; t <= TIME; t += STEP) {
      const q = t === TIME ? 1 : 1 - (1 + w * t) * Math.exp(-w * t), k = (s0 + (W - s0) * q) / W;
      const seen = H * (W / H + (1 - W / H) * Math.min(1, q * 3.5)); // כמה מהגובה כבר רואים
      const left = (sx + (W / 2 - sx) * q) - W * k / 2, up0 = (sy + (H / 2 - sy) * q) - seen * k / 2;
      const round = (s0 * 0.36 + (W * 0.09 - s0 * 0.36) * q) / k;
      list.push({ transform: `translate(${left}px,${up0 + k * top - top}px) scale(${k})`, clipPath: `inset(${-top}px 0px ${top + tall - seen}px 0px round ${round}px)`, opacity: Math.min(1, 0.25 + t / 50) });
    }
    node.style.transformOrigin = '0 0';
    return node.animate(list, { duration: TIME, fill: 'forwards' });
  }
  let awayAt = 0, card = null;
  function cardDone() { // האפליקציה האמיתית כבר מכסה את המסך (או שלא נפתחה)
    if (!card) return;
    clearTimeout(card.t);
    card.anims.forEach((a) => a && a.cancel());
    card = null;
    busy = false;
  }
  window.onNotesHidden = cardDone;
  // האייקון נמתח וגדל, ובינתיים אנדרואיד פותח מתוכו את החלון האמיתי של האפליקציה וממשיך את אותה תנועה
  function launchReal(a) {
    if (practice) return prac('נגיעה פותחת: ' + a.n);
    if (!native.canLaunch(a.p)) return;
    busy = true;
    awayAt = Date.now();
    native.launchApp(a.p, a.x, a.y);
    const s = innerWidth * 0.145, H = screenH(), inDock = !upTo && a.y > DOCK;
    const at = upTo ? D.idx : inDock && !(data.pages[P.idx].apps || []).includes(a) ? data.pages.findIndex((p) => (p.apps || []).includes(a)) : P.idx;
    const pic = ((upTo ? D : P).track.children[at] || home).querySelector('canvas'), n = 180;
    opener.width = opener.height = n;
    opener.style.cssText = `width:${s}px;height:${s}px;left:${a.x * innerWidth - s / 2}px;top:${a.y * H - s / 2}px`;
    // האייקונים של השורה התחתונה מצוירים על הרקע ולא על העמוד, אז לוקחים את שניהם
    [upTo ? drBg : home.querySelector('.hm-wall'), pic].forEach((c) => { if (c && c.width > 400) opener.getContext('2d').drawImage(c, (a.x - 0.0725) * c.width, a.y * c.height - 0.0725 * c.width, 0.145 * c.width, 0.145 * c.width, 0, 0, n, n); });
    // לא זזים יותר מהמרכז של המסך: אותו כיוון שאליו החלון ממשיך
    const dx = (0.5 - a.x) * innerWidth * 0.065, dy = (0.5 - a.y) * H * 0.065;
    const anim = opener.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(1.4,1.85)`, opacity: 1 }], { duration: 110, easing: 'cubic-bezier(.3,0,.5,1)', fill: 'forwards' });
    card = { anims: [anim], t: setTimeout(cardDone, 2500) };
  }

  async function openHome() {
    digits = '';
    awayAt = 0;
    P.idx = 0;
    busy = false;
    isOpen = true;
    T.toList();
    await build();
    home.classList.toggle('practice', practice);
    prac('החלק מאפליקציה, ובסוף גע ב-Notes');
    cardDone();
    flatH = Math.max(flatH, innerHeight);
    showBadge();
    [P, D].forEach(stopGlide);
    stopLift();
    up = upTo = 0;
    drawUp();
    home.classList.add('on');
    measure();
    if (start.classList.contains('on')) await warmUp();
    P.x = 0;
    D.idx = Math.min(D.idx, Math.max(0, drawer.length - 1));
    D.x = D.idx * pageW;
    [P, D].forEach(draw);
    sysBars(true, darkBar(0));
  }
  let flatH = 0; // גובה הדף מחוץ למסך הבית (בלי שורת הסטטוס וכפתורי הניווט)
  function closeHome() {
    isOpen = false;
    home.classList.remove('on');
    sysBars(false, true);
  }
  // פתיחת הפתקים: רשימת הפתקים עצמה גדלה מתוך האייקון
  function launchNotes(spot) {
    if (busy) return;
    busy = true;
    const n = toNumber(digits);
    if (n) T.setFromHome(n);
    T.toList();
    const app = document.getElementById('app'), H = screenH(), inset = flatH < H - 1, top = inset && native.statusHeight ? native.statusHeight() : 0, tall = inset ? flatH : H;
    app.style.cssText = `z-index:101;top:${top}px;bottom:auto;height:${tall}px;background:#fff;box-shadow:0 0 0 200px #fff;pointer-events:none`;
    const anim = growCard(app, spot, top, tall);
    setTimeout(() => {
      anim.cancel();
      let done = false;
      // המסך של הפתקים קטן יותר (שורת הסטטוס). מחכים שאנדרואיד יסיים לשנות אותו, אחרת הכול קופץ לרגע
      const free = () => { if (done) return; done = true; removeEventListener('resize', free); app.style.cssText = ''; };
      if (inset) { addEventListener('resize', free); setTimeout(free, 400); }
      closeHome();
      if (!inset) free();
    }, 350);
  }

  // אפליקציות בשורה התחתונה נמצאות בכל העמודים, אז סימון אחד שלהן מספיק
  function spotAt(cx, cy) {
    const H = screenH(), W = innerWidth;
    if (upTo) return drawer[D.idx] ? nearest(drawer[D.idx], cx / W, (cy - W * 0.028) / H, H / W * 0.7, TAP) : null;
    const idx = P.idx, spots = data.pages[idx].spots.concat(...data.pages.map((p, i) => (i === idx ? [] : p.spots.filter((s) => s.y > DOCK))));
    // 0.028: המרכז הוא של האייקון יחד עם השם שמתחתיו | 0.7: יותר מקום למעלה ולמטה
    return nearest({ spots }, cx / W, (cy - W * 0.028) / H, H / W * 0.7, TAP);
  }

  // מה שקובע הוא איפה האצבע ירדה. לא משנה אם אחר כך החליקו או עזבו מיד
  let down = null;
  home.addEventListener('pointerdown', (e) => {
    if (busy || down) return;
    stopLift();
    const p = upTo ? D : P;
    stopGlide(p);
    down = { p, x: e.clientX, y: e.clientY, id: e.pointerId, from: p.x, up0: up, drag: false, vert: false, far: 0, log: [], spot: spotAt(e.clientX, e.clientY), app: appAt(e.clientX, e.clientY) };
    try { home.setPointerCapture(e.pointerId); } catch (err) {}
  });
  const travel = () => screenH() * 0.3; // כמה צריך להחליק למעלה עד שמסך האפליקציות פתוח לגמרי
  home.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y, p = down.p;
    down.far = Math.max(down.far, Math.hypot(dx, dy));
    if (!down.drag && !down.vert) {
      if (drawer.length && Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx) * 1.2 && (upTo || dy < 0)) { down.vert = true; side = upTo && dy < 0 ? -1 : 1; down.way = upTo && dy > 0 ? 1 : upTo ? -1 : 1; down.y0 = e.clientY; down.log = []; } else if (Math.abs(dx) > 4 && Math.abs(dx) > Math.abs(dy) * 0.6) { down.drag = true; down.x0 = e.clientX; }
    }
    if (!down.drag && !down.vert) return;
    const now = e.timeStamp;
    down.log.push([now, down.vert ? e.clientY : e.clientX]);
    while (down.log.length > 2 && now - down.log[0][0] > 90) down.log.shift();
    if (down.vert) {
      up = Math.max(0, Math.min(1, down.up0 - down.way * (e.clientY - down.y0) / travel()));
      return drawUp();
    }
    const max = (p.pages().length - 1) * pageW;
    let nx = down.from + e.clientX - down.x0;
    if (nx < 0) nx *= 0.25;
    if (nx > max) nx = max + (nx - max) * 0.25;
    p.x = nx;
    draw(p);
  });
  const after = (fn) => frame().then(frame).then(fn);
  function release(e, cancelled) {
    if (!down || e.pointerId !== down.id) return;
    const d = down;
    down = null;
    const p = d.p;
    let v = 0;
    if (d.log.length > 1) {
      const a = d.log[0], b = d.log[d.log.length - 1];
      if (e.timeStamp - b[0] < 60 && b[0] > a[0]) v = Math.max(-4, Math.min(4, (b[1] - a[1]) / (b[0] - a[0])));
    }
    if (d.vert) { // החלקה למעלה או למטה רק פותחת וסוגרת את מסך האפליקציות. היא לא נחשבת ספרה
      const u = -v * d.way / travel();
      return settleUp(cancelled ? upTo : Math.abs(v) > 0.25 ? (u > 0 ? 1 : 0) : (up > 0.5 ? 1 : 0), u);
    }
    if (up !== upTo) settleUp(upTo, 0);
    if (d.drag && !cancelled) {
      const moved = p.x - p.idx * pageW, last = p.pages().length - 1;
      if ((v > 0.12 && moved > 0) || (moved > pageW * 0.2 && v > -0.12)) p.idx = Math.min(last, p.idx + 1);
      else if ((v < -0.12 && moved < 0) || (moved < -pageW * 0.2 && v < 0.12)) p.idx = Math.max(0, p.idx - 1);
    }
    settle(p, v);
    if (d.drag && p === P) after(() => { if (isOpen) sysBars(true, darkBar(P.idx)); });
    if (cancelled) return;
    const tap = d.far < 20, s = d.spot;
    // נגיעה פותחת את האפליקציה האמיתית, והחלקה היא ספרה
    if (tap && d.app && !(s && s.v === 'notes')) {
      pressAt(d.app);
      if (d.app.p) launchReal(d.app);
      return;
    }
    if (!s) return prac('כאן אין אפליקציה מסומנת');
    if (tap) pressAt(s);
    if (s.v === 'notes') { if (tap) launchNotes(s); return; }
    digits += s.v;
    if (!practice) awayAt = Date.now(); // נקלטה ספרה: גם אם יוצאים עם כפתור הבית, האייקון פותח את הפתקים
    after(() => { showBadge(); T.vibe('10'); }); // הספרה כבר נקלטה. הסימן והרטט מחכים שהתנועה תצא לדרך
    prac('נקלט: ' + s.v);
  }
  home.addEventListener('pointerup', (e) => release(e, false));
  home.addEventListener('pointercancel', (e) => release(e, true));
  // ==========================================================================
  // הגדרה: בוחרים צילום מסך, נוגעים באפליקציה ובוחרים ספרה
  // ==========================================================================
  const edit = el(`<div id="homeEdit">
    <div class="he-bar"><button type="button" class="he-x" data-he="close">סיום</button><b>מסך הבית שלי</b><button type="button" class="he-x" data-he="toggle"></button></div>
    <div class="he-body">
      <div class="he-help" data-he-help></div>
      <div class="he-tabs" data-he-tabs></div>
      <div class="he-wall" data-he-badge></div>
      <div class="he-shot" data-he-shot></div>
      <div class="he-wall" data-he-real></div>
      <div class="he-wall" data-he-drawer></div>
      <div class="he-wall" data-he-wall></div>
      <div class="he-wall" data-he-more></div>
      <div class="he-row"><button type="button" class="btn" data-he="swap">עדכן את הצילום של העמוד</button></div>
      <div class="he-row"><button type="button" class="btn" data-he="del">מחק את העמוד הזה</button></div>
      <div class="he-msg" data-he-msg></div>
    </div>
    <div class="he-sheet" data-he-sheet><div class="he-card"><b>מה האפליקציה הזאת?</b><div class="he-opens" data-he-opens></div><div class="he-keys">
      ${['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) => `<button type="button" data-v="${d}">${d}</button>`).join('')}
      <button type="button" class="wide" data-v="notes">זאת Notes</button></div>
      <div class="he-row"><button type="button" class="he-x" data-v="remove">הסר סימון</button><button type="button" class="he-x" data-v="cancel">ביטול</button></div></div></div>
    <div class="he-sheet he-pick" data-he-pick><div class="he-card"><b>מה ייפתח בנגיעה?</b><input class="he-find" data-he-find placeholder="חיפוש" aria-label="חיפוש אפליקציה"><div class="he-list" data-he-list></div><div class="he-row"><button type="button" class="he-x" data-app="-1">לא לפתוח כלום</button><button type="button" class="he-x" data-app="x">ביטול</button></div></div></div>
    <input type="file" accept="image/*" data-he-file hidden><input type="file" accept="image/*" data-he-files multiple hidden>
  </div>`);
  document.body.appendChild(edit);
  const h = (s) => edit.querySelector(s);
  let page = 0, pending = null, forWall = false, placing = false, dragged = false, swap = false;

  function msg(t) { h('[data-he-msg]').textContent = t || ''; }
  // בהגדרה: קודם עמודי הבית, ואחריהם העמודים של כל האפליקציות
  const inDrawer = () => page >= data.pages.length && drawer.length > 0;
  const cur = () => (inDrawer() ? drawer[page - data.pages.length] : data.pages[page]);
  function renderEdit() {
    if (data.pages.length) scanApps();
    page = Math.max(0, Math.min(page, data.pages.length + drawer.length - 1));
    const p = cur(), inD = inDrawer();
    h('[data-he="toggle"]').textContent = data.on ? 'דולק' : 'כבוי';
    h('[data-he="toggle"]').classList.toggle('off', !data.on);
    h('[data-he="toggle"]').style.visibility = data.pages.length ? '' : 'hidden';
    h('[data-he="del"]').parentNode.style.display = p ? '' : 'none';
    h('[data-he="swap"]').parentNode.style.display = p && !inD ? '' : 'none';
    h('[data-he-more]').style.display = p && !inD ? '' : 'none';
    if (p && !inD) {
      h('[data-he-more]').innerHTML = `<b>שעון שמראה את השעה האמיתית ${p.clock ? '✓' : ''}</b><span>${placing === 'clock' ? 'עכשיו גע בתמונה על השעון.' : 'אם יש בעמוד ווידג"ט של שעון, האפליקציה תצייר עליו את השעה הנכונה.'}</span><button type="button" class="he-x" data-he="${placing === 'clock' ? 'unplace' : 'clock'}">${placing === 'clock' ? 'ביטול' : p.clock ? 'בחר מחדש' : 'הוסף'}</button>${p.clock && placing !== 'clock' ? '<button type="button" class="he-x" data-he="noclock">הסר</button>' : ''}`
        + `<b class="he-b2">השעה והסוללה למעלה</b><span>צריך להיות אותו צבע כמו בטלפון שלך.</span><button type="button" class="he-x" data-he="bar">${darkBar(page) ? 'שחור' : 'לבן'}</button>`;
    }
    h('[data-he-tabs]').innerHTML = data.pages.map((x, i) => `<button type="button" class="${i === page ? 'on' : ''}" data-tab="${i}">עמוד ${i + 1}</button>`).join('')
      + drawer.map((x, i) => `<button type="button" class="${data.pages.length + i === page ? 'on' : ''}" data-tab="${data.pages.length + i}">אפליקציות ${i + 1}</button>`).join('')
      + (data.pages.length < MAX_PAGES ? `<button type="button" class="add" data-he="add">${data.pages.length ? '+ עוד עמוד' : 'בחר צילום מסך'}</button>` : '');
    h('[data-he-help]').innerHTML = !p
      ? 'צלם צילום מסך של מסך הבית שלך ובחר אותו כאן. התמונה נשארת רק בטלפון.<br>כדאי להוריד לפני הצילום ווידג\'טים של שעון ומזג אוויר, כי הם יישארו קפואים.'
      : (ready() ? 'גע באפליקציה כדי לתת לה ספרה. בקסם מחליקים את האצבע מהאפליקציה של 9 ואז מהאפליקציה של 7, וזה 97. כדאי שבכל עמוד יהיו כל הספרות. את 100 מכניסים כ-1, 0, 0.' : '<b>גע באייקון של Notes וסמן "זאת Notes".</b> אחר כך תן ספרה לכל אפליקציה.');
    queueMicrotask(renderReal); // אחרי שהתמונה מצוירת
    h('[data-he-drawer]').style.display = data.pages.length ? '' : 'none';
    h('[data-he-drawer]').innerHTML = `<b>מסך כל האפליקציות ${drawer.length ? '✓' : ''}</b><span>${drawer.length ? `יש ${drawer.length} עמודים. בקסם מחליקים למעלה והוא נפתח, ועוד פעם למעלה או למטה והוא נסגר. הסדר נקבע לבד.` : 'שגם אצלך יהיה אפשר להחליק למעלה ולראות את כל האפליקציות:<br>1. במסך הבית האמיתי החלק למעלה.<br>2. צלם מסך של כל עמוד שיש שם.<br>3. בחר כאן את הצילומים. הסדר לא חשוב.'}</span>${drawer.length < MAX_DRAWER ? `<button type="button" class="he-x" data-he="drawer">${drawer.length ? '+ עוד עמוד' : 'בחר צילומים'}</button>` : ''}${drawer.length ? '<button type="button" class="he-x" data-he="nodrawer">הסר הכל</button>' : ''}`;
    h('[data-he-wall]').innerHTML = p ? `<b>רקע שנשאר במקום ${data.wall ? '✓' : ''}</b><span>בטלפון אמיתי הרקע לא זז. כדי שגם כאן זה יהיה נקי, צריך פעם אחת צילום של עמוד ריק:<br>1. לחיצה ארוכה על מקום ריק במסך הבית.<br>2. מחליקים עד העמוד עם ה-+ ולוחצים עליו.<br>3. לוחצים על כפתור הבית, עוברים לעמוד הריק ומצלמים מסך.<br>4. בוחרים את הצילום כאן. אחר כך אפשר למחוק את העמוד.</span><button type="button" class="he-x" data-he="wall">${data.wall ? 'החלף צילום' : 'בחר צילום של עמוד ריק'}</button>${data.wall ? '<button type="button" class="he-x" data-he="nowall">הסר</button>' : ''}` : '';
    h('[data-he-wall]').style.display = p && !inD ? '' : 'none';
    const bg = data.badge;
    h('[data-he-badge]').style.display = p && !inD ? '' : 'none';
    h('[data-he-badge]').innerHTML = !p ? '' : `<b>הודעות שלא נקראו ${bg ? '✓' : ''}</b><span>${
      placing === true ? 'עכשיו גע בתמונה באייקון של WhatsApp.'
        : bg ? 'בקסם העיגול מראה את המספר שנקלט. אם הוא לא יושב בדיוק בפינה, גרור אותו בתמונה.'
          : 'עיגול עם מספר על WhatsApp. ברגע שהספרות נקלטות הוא מראה אותן, וככה אתה יודע שזה עבד.'}</span>`
      + (bg ? '<label class="he-n">כמה הודעות רואים לפני <input type="number" min="0" max="99" inputmode="numeric" data-he-n></label>' : '')
      + (placing === true ? '<button type="button" class="he-x" data-he="unplace">ביטול</button>' : `<button type="button" class="he-x" data-he="place">${bg ? 'העבר לאפליקציה אחרת' : 'הוסף'}</button>`)
      + (bg && placing !== true ? '<button type="button" class="he-x" data-he="nobadge">הסר</button>' : '');
    if (bg) h('[data-he-n]').value = bg.n;
    h('[data-he-shot]').innerHTML = p ? `<img src="${p.img}" alt="">` + p.spots.map((s) => `<i class="${s.v === 'notes' ? 'nt' : ''}" style="left:${s.x * 100}%;top:${s.y * 100}%">${s.v === 'notes' ? 'Notes' : s.v}</i>`).join('') : '';
    if (p && !inD && bg && (inDock(bg) || bg.page === page)) {
      const shot = h('[data-he-shot]'), b = el('<i class="bdg"></i>');
      b.textContent = bg.n || '0';
      shot.appendChild(b);
      placeBadge(b, shot.clientWidth, shot.clientHeight);
      if (!shot.clientHeight || !shot.querySelector('img').complete) shot.querySelector('img').onload = () => placeBadge(b, shot.clientWidth, shot.clientHeight);
    }
  }
  // ---- אפליקציות אמיתיות: כמה זוהו, והחלפה ביד ----
  function renderReal() {
    const box = h('[data-he-real]'), p = cur();
    box.style.display = p && canOpen ? '' : 'none';
    if (!p || !canOpen) return;
    const n = (p.apps || []).filter((a) => a.p).length;
    box.innerHTML = `<b>נגיעה פותחת אפליקציות אמיתיות ${opens() ? '✓' : ''}</b><span>${!opens() ? 'כבוי. נגיעה באפליקציה לא תפתח אותה.' : !p.seen ? 'מזהה את האפליקציות בעמוד הזה...' : `זיהיתי ${n} בעמוד הזה, והן מסומנות בנקודה ירוקה. אם משהו חסר או לא נכון, גע בו בתמונה ובחר ידנית.`}</span><button type="button" class="he-x" data-he="opens">${opens() ? 'כבה' : 'הדלק'}</button>${opens() && p.seen ? '<button type="button" class="he-x" data-he="rescan">זהה שוב</button>' : ''}`;
    h('[data-he-shot]').querySelectorAll('.he-app').forEach((b) => b.remove());
    if (opens()) (p.apps || []).forEach((a) => { if (!a.p) return; const b = el('<i class="he-app"></i>'); b.style.left = a.x * 100 + '%'; b.style.top = a.y * 100 + '%'; h('[data-he-shot]').appendChild(b); });
  }
  scanned = () => { if (edit.classList.contains('on')) renderReal(); };
  const appHere = (p, at) => nearest({ spots: (p && p.apps) || [] }, at.x, at.y, screenH() / innerWidth);
  function renderList() {
    const q = h('[data-he-find]').value.trim().toLowerCase();
    h('[data-he-list]').innerHTML = '';
    (phoneApps || []).forEach((a, i) => {
      if (q && !a.n.toLowerCase().includes(q)) return;
      const b = el(`<button type="button" data-app="${i}"><img alt=""><span></span></button>`);
      b.firstChild.src = a.i;
      b.lastChild.textContent = a.n;
      h('[data-he-list]').appendChild(b);
    });
  }
  async function openPick() {
    h('[data-he-sheet]').classList.remove('on');
    h('[data-he-pick]').classList.add('on');
    h('[data-he-find]').value = '';
    h('[data-he-list]').textContent = 'רגע...';
    await getApps();
    renderList();
    if (!phoneApps) h('[data-he-list]').textContent = 'לא הצלחתי לקבל את רשימת האפליקציות. נסה שוב.';
  }
  h('[data-he-find]').addEventListener('input', renderList);
  h('[data-he-pick]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-app]');
    if (!b) return;
    e.stopPropagation();
    h('[data-he-pick]').classList.remove('on');
    if (b.dataset.app === 'x' || !pending) return;
    const p = cur(), old = appHere(p, pending), a = phoneApps && phoneApps[Number(b.dataset.app)];
    p.apps = (p.apps || []).filter((o) => o !== old);
    p.apps.push({ x: old ? old.x : pending.x, y: old ? old.y : pending.y, p: a ? a.p : '', n: a ? a.n : '', hand: true });
    pending = null;
    save();
    renderEdit();
  });
  function openEdit(sign, card) { page = 0; placing = sign === true && !data.badge; msg(''); edit.classList.add('on'); renderEdit(); if (sign === true) h('[data-he-badge]').scrollIntoView({ block: 'start' }); if (card === 'drawer') h('[data-he-drawer]').scrollIntoView({ block: 'center' }); }
  function closeEdit() { h('[data-he-pick]').classList.remove('on'); scanApps(); edit.classList.remove('on'); h('[data-he-sheet]').classList.remove('on'); T.homeStatus(statusText()); renderStart(); }
  function statusText() {
    if (!data.pages.length) return 'עוד לא הוגדר';
    if (!ready()) return 'חסר: לסמן איפה Notes';
    const n = new Set(data.pages.flatMap((p) => p.spots.map((s) => s.v)).filter((v) => v !== 'notes')).size;
    return `${data.on ? 'דולק' : 'כבוי'} · ${n} מתוך 10 ספרות מסומנות`;
  }

  // צילום המסך -> תמונה קטנה יותר. את שורת הסטטוס הישנה (שעה, סוללה) מוחקים, כי מעליה תופיע האמיתית
  const importShot = (file, forDrawer) => new Promise((ok) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onerror = () => { URL.revokeObjectURL(url); msg('לא הצלחתי לפתוח את התמונה הזאת.'); ok(); };
    im.onload = () => { work().catch(() => msg('משהו השתבש. נסה שוב.')).then(ok); };
    const work = async () => {
      URL.revokeObjectURL(url);
      if (im.height < im.width * 1.4) return msg('זה לא נראה כמו צילום מסך של טלפון. בחר צילום לאורך.');
      let wallOk = true;
      if (forWall && !forDrawer) { // עמוד ריק חייב להיות עם אותו רקע כמו העמודים שכבר נבחרו
        const pg = await loadImg(data.pages[0].img), w = 270, h2 = Math.round(w * pg.height / pg.width);
        wallOk = iconMask(pixels(pg, w, h2).d.data, pixels(im, w, h2).d.data, w, h2).part < 0.75;
        if (!wallOk) msg('הרקע בצילום הזה שונה מהרקע בעמודים שלך. צלם עמוד ריק באותו טלפון ועם אותו רקע.');
      }
      for (const [w, quality] of [[1080, 0.88], [1080, 0.7], [810, 0.7]]) {
        const c = document.createElement('canvas');
        c.width = Math.min(w, im.width);
        c.height = Math.round(c.width * im.height / im.width);
        const g = c.getContext('2d');
        g.drawImage(im, 0, 0, c.width, c.height);
        const bar = native && native.statusHeight ? Math.ceil(native.statusHeight() / screenH() * c.height) : 0;
        // שורת הסטטוס: מוחקים רק את האותיות והסמלים, ומשלימים את הרקע מאחוריהם. לפי הצבע שלהם יודעים אם השעה לבנה או שחורה
        let dark = true;
        if (bar > 0) {
          const im2 = g.getImageData(0, 0, c.width, bar + 6), d = im2.data, W = c.width, n2 = W * (bar + 6), L = new Float32Array(n2), mask = new Uint8Array(n2);
          for (let i = 0; i < n2; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
          let lightInk = 0, darkInk = 0;
          for (let x2 = 0; x2 < W; x2++) {
            const edge = [];
            for (let k = Math.max(0, x2 - 45); k < Math.min(W, x2 + 45); k += 5) edge.push(L[2 * W + k], L[(bar + 5) * W + k]);
            const mid = edge.sort((m, k) => m - k)[edge.length >> 1];
            for (let y2 = 0; y2 < bar; y2++) {
              const i = y2 * W + x2, sat = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) - Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
              const v = L[i] - mid;
              if (Math.abs(v) < 28 && sat < 110) continue;
              for (let q = -3; q <= 3; q++) for (let k = -3; k <= 3; k++) { const j = i + q * W + k; if (j >= 0 && j < n2 && x2 + k >= 0 && x2 + k < W) mask[j] = 1; }
              if (sat < 60) { if (v > 40) lightInk++; else if (v < -40) darkInk++; }
            }
          }
          dark = darkInk >= lightInk;
          fillIn(d, mask, W, bar + 6, 12);
          g.putImageData(im2, 0, 0);
        }
        if (forDrawer) {
          drawer.push({ img: c.toDataURL('image/jpeg', quality), spots: [] });
          if (save()) return;
          drawer.pop();
          continue;
        }
        if (forWall) {
          if (!wallOk) return;
          const old = data.wall;
          data.wall = c.toDataURL('image/jpeg', quality);
          if (save()) { msg('מעולה, עכשיו הרקע יישאר במקום.'); renderEdit(); return; }
          if (old) data.wall = old; else delete data.wall;
          continue;
        }
        const img = c.toDataURL('image/jpeg', quality);
        if (swap && data.pages[page]) { // צילום חדש לאותו עמוד: הספרות והסימונים נשארים
          const p = data.pages[page], before = Object.assign({}, p);
          Object.assign(p, { img, light: dark, ink: bar > 0, noClock: false, seen: false });
          delete data.bar;
          if (p.clock) { const k = p.clock; p.clock = findClock(pixels(c, c.width, c.height), (k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2, c.width, c.height) || undefined; }
          if (save()) { msg('הצילום התעדכן. הספרות נשארו.'); renderEdit(); return; }
          Object.assign(p, before);
          continue;
        }
        data.pages.push({ img, light: dark, ink: bar > 0, spots: [] });
        if (save()) { page = data.pages.length - 1; msg(''); renderEdit(); return; }
        data.pages.pop();
      }
      msg('אין מספיק מקום לעוד עמוד. מחק עמוד אחר ונסה שוב.');
    };
    im.src = url;
  });
  async function importDrawer(files) {
    msg('רגע, מכין...');
    const n = drawer.length;
    for (const f of files.slice(0, MAX_DRAWER)) if (drawer.length < MAX_DRAWER + 1) await importShot(f, true);
    if (drawer.length === n) return; // ההודעה כבר מוצגת
    const sorted = await sortDrawer();
    if (drawer.length > MAX_DRAWER) drawer.length = MAX_DRAWER;
    save();
    msg(sorted ? 'מעולה. במסך הבית המזויף החלק למעלה.' : 'לא מצאתי את נקודות העמודים בתחתית, אז השארתי את הסדר שבחרת.');
    renderEdit();
  }
  h('[data-he-files]').addEventListener('change', (e) => {
    const fs = [...e.target.files];
    e.target.value = '';
    if (fs.length) importDrawer(fs);
  });

  h('[data-he-file]').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (f) importShot(f);
  });
  edit.addEventListener('input', (e) => {
    if (!e.target.matches('[data-he-n]')) return;
    data.badge.n = Math.max(0, Math.min(99, Math.round(Number(e.target.value)) || 0));
    save();
    const b = h('[data-he-shot] .bdg');
    if (b) b.textContent = data.badge.n;
  });
  // גרירת העיגול למקום המדויק
  h('[data-he-shot]').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.bdg');
    if (!b) return;
    e.preventDefault();
    const r = h('[data-he-shot]').getBoundingClientRect(), g = data.badge, sx = e.clientX, sy = e.clientY, x0 = g.x, y0 = g.y;
    try { b.setPointerCapture(e.pointerId); } catch (err) {}
    const move = (ev) => {
      g.x = Math.max(0, Math.min(1, x0 + (ev.clientX - sx) / r.width));
      g.y = Math.max(0, Math.min(1, y0 + (ev.clientY - sy) / r.height));
      placeBadge(b, r.width, r.height);
    };
    const up = () => {
      ['pointermove', 'pointerup', 'pointercancel'].forEach((n) => b.removeEventListener(n, n === 'pointermove' ? move : up));
      dragged = true; // כדי שהשחרור לא ייחשב נגיעה באפליקציה
      setTimeout(() => { dragged = false; }, 80);
      save();
    };
    b.addEventListener('pointermove', move);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
  });
  edit.addEventListener('click', (e) => {
    const t = e.target;
    const act = t.closest('[data-he]');
    if (act) {
      const a = act.dataset.he;
      if (a === 'close') closeEdit();
      if (a === 'add' || a === 'wall' || a === 'swap') { forWall = a === 'wall'; swap = a === 'swap'; h('[data-he-file]').click(); }
      if (a === 'pick') openPick();
      if (a === 'opens') { data.open = !opens(); save(); renderEdit(); scanApps(); }
      if (a === 'rescan') { phoneApps = null; cur().seen = false; save(); renderReal(); scanApps(); }
      if (a === 'drawer') h('[data-he-files]').click();
      if (a === 'nodrawer' && confirm('להסיר את מסך כל האפליקציות?')) { drawer = []; save(); renderEdit(); }
      if (a === 'place' || a === 'unplace') { placing = a === 'place'; renderEdit(); if (placing) h('[data-he-shot]').scrollIntoView({ block: 'center' }); }
      if (a === 'clock') { placing = 'clock'; renderEdit(); h('[data-he-shot]').scrollIntoView({ block: 'center' }); }
      if (a === 'noclock') { delete data.pages[page].clock; data.pages[page].noClock = true; save(); renderEdit(); }
      if (a === 'bar') { data.bar = darkBar(page) ? 'light' : 'dark'; save(); renderEdit(); }
      if (a === 'nobadge') { delete data.badge; save(); renderEdit(); }
      if (a === 'nowall') { delete data.wall; save(); renderEdit(); }
      if (a === 'toggle') { data.on = !data.on; save(); renderEdit(); }
      if (a === 'del' && confirm('למחוק את העמוד הזה ואת הסימונים שלו?')) {
        if (inDrawer()) { drawer.splice(page - data.pages.length, 1); save(); return renderEdit(); }
        data.pages.splice(page, 1);
        const g = data.badge;
        if (g && (!data.pages.length || (g.page === page && !inDock(g)))) delete data.badge;
        else if (g && g.page > page) g.page--;
        save();
        renderEdit();
      }
      return;
    }
    const tab = t.closest('[data-tab]');
    if (tab) { placing = false; page = Number(tab.dataset.tab); return renderEdit(); }
    const v = t.closest('[data-v]');
    if (v) {
      const p = cur();
      h('[data-he-sheet]').classList.remove('on');
      if (v.dataset.v === 'cancel' || !pending) return;
      if (pending.spot) p.spots.splice(p.spots.indexOf(pending.spot), 1);
      if (v.dataset.v !== 'remove') {
        // כל ספרה פעם אחת בעמוד (מותר לחזור עליה בעמוד אחר - למשל אפליקציה בשורה התחתונה)
        p.spots = p.spots.filter((s) => s.v !== v.dataset.v);
        p.spots.push({ x: pending.x, y: pending.y, v: v.dataset.v });
      }
      pending = null;
      save();
      return renderEdit();
    }
    const shot = t.closest('[data-he-shot]');
    if (dragged) { dragged = false; return; }
    if (shot && cur()) {
      const r = shot.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const spot = nearest(cur(), x, y, r.height / r.width);
      if (placing === 'clock') {
        const p = data.pages[page];
        loadImg(p.img).then((im) => {
          const k = findClock(pixels(im, im.width, im.height), x, y, im.width, im.height);
          if (!k) return msg('לא מצאתי כאן שעון. גע בדיוק על הספרות של השעה.');
          p.clock = k;
          placing = false;
          save();
          msg('מצאתי את השעון. במסך הבית תופיע השעה האמיתית.');
          renderEdit();
        });
        return;
      }
      if (placing) { // הפינה השמאלית העליונה של האייקון, כמו בסמסונג בעברית
        const at = spot || { x, y };
        data.badge = { x: at.x - 0.056, y: at.y - 0.057 * r.width / r.height, page, n: data.badge ? data.badge.n : 3 };
        placing = false;
        save();
        return renderEdit();
      }
      pending = spot ? { x: spot.x, y: spot.y, spot } : { x, y };
      h('[data-v="remove"]').style.visibility = spot ? '' : 'hidden';
      const real = appHere(cur(), pending);
      h('[data-he-opens]').style.display = opens() ? '' : 'none';
      h('[data-he-opens]').innerHTML = '<span></span><button type="button" class="he-x" data-he="pick">שנה</button>';
      h('[data-he-opens] span').textContent = real && real.p ? 'בנגיעה נפתח: ' + real.n : 'בנגיעה לא נפתח כלום';
      h('[data-he-sheet]').classList.add('on');
    }
  });

  // ==========================================================================
  // חיבור לפתקים
  // ==========================================================================
  // "חזרה": בהגדרה -> סוגר אותה | במסך הבית -> לא קורה כלום | במסך הראשי של הפתקים -> חוזרים למסך הבית
  T.wrapBack((inner) => {
    if (edit.classList.contains('on')) {
      if (h('[data-he-pick]').classList.contains('on')) h('[data-he-pick]').classList.remove('on'); else if (h('[data-he-sheet]').classList.contains('on')) h('[data-he-sheet]').classList.remove('on'); else closeEdit();
      return true;
    }
    if (start.classList.contains('on')) return false; // ממסך הבחירה יוצאים מהאפליקציה
    if (isOpen) { if (upTo) { side = 1; settleUp(0, 0); } return true; } // במסך האפליקציות "חזרה" סוגרת אותו
    if (inner()) return true;
    if (!active()) return false;
    openHome();
    return true;
  });
  T.onOpenHomeSettings(openEdit);
  T.homeStatus(statusText());

  // ==========================================================================
  // מסך הבחירה: נפתח בכל כניסה לאפליקציה. בוחרים מה יופיע -> עוברים למסך הבית המזויף
  // ==========================================================================
  function renderStart() {
    const c = T.get();
    renderLists();
    st('[data-st-home]').textContent = statusText();
    st('[data-st-bg]').style.display = active() && data.pages.length > 1 && !data.wall ? '' : 'none';
    st('[data-st-dr]').style.display = active() ? '' : 'none';
    st('[data-st-drt]').textContent = drawer.length ? `${drawer.length} עמודים` : 'צריך צילום מסך של כל עמוד';
    st('[data-st="drawer"]').textContent = drawer.length ? 'שנה' : 'הוסף';
    st('[data-st-sign]').style.display = active() ? '' : 'none';
    st('[data-st-signt]').textContent = data.badge ? 'המספר יופיע בעיגול ההודעות' : 'עוד לא הוספת, אז לא תראה כלום';
    st('[data-st="sign"]').textContent = data.badge ? 'שנה' : 'הוסף';
    st('[data-st-ver]').textContent = 'גרסה ' + T.version;
    st('[data-st="setup"]').textContent = data.pages.length ? 'שנה' : 'הגדר';
    st('[data-st="go"]').textContent = active() ? 'עבור למסך הבית' : (data.on ? 'הגדר את מסך הבית שלי' : 'פתח את הפתקים');
    st('[data-st="practice"]').style.display = active() ? '' : 'none';
    st('[data-st="notes"]').style.display = active() || !data.on ? 'none' : '';
    renderPicks();
  }
  function renderLists() {
    const c = T.get(), box = st('[data-st-lists]');
    box.innerHTML = '';
    c.lists.forEach((l) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.list = l.id; b.className = l.on ? 'on' : ''; b.setAttribute('aria-pressed', l.on); b.textContent = l.title.replace(/^100 /, ''); box.appendChild(b); });
    const add = document.createElement('button'); add.type = 'button'; add.dataset.list = '+'; add.className = 'add'; add.textContent = '+ רשימה משלי'; box.appendChild(add);
    st('[data-st-count]').textContent = c.own ? `שורה לכל מספר. יש ${c.names.length}, אז הצופה בוחר בין 1 ל-${c.names.length || 100}` : '100 שורות, אחת לכל מספר';
    st('[data-st="reset"]').textContent = c.own ? 'מחק את הרשימה' : 'החזר את הרשימה המקורית';
  }
  function fillStart() {
    const c = T.get();
    st('[data-st-item]').value = c.preset;
    st('[data-st-name]').value = c.title;
    st('[data-st-names]').value = c.names.join('\n');
    renderStart();
  }
  // שמות מהרשימה שמתאימים למה שמקלידים - אפשר פשוט ללחוץ
  function renderPicks() {
    const v = st('[data-st-item]').value.trim();
    const all = T.get().names;
    const hit = v ? all.filter((n) => n.includes(v) && n !== v) : all;
    const box = st('[data-st-picks]');
    box.innerHTML = '';
    hit.slice(0, 8).forEach((n) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.pick = n; b.textContent = n; box.appendChild(b); });
  }
  function openStart() {
    isOpen = false;
    home.classList.remove('on');
    sysBars(false, true);
    T.newShow();
    T.toList();
    st('details').open = false;
    fillStart();
    start.classList.add('on');
    if (active()) build(); // מכינים מראש, כדי שהמעבר יהיה מיידי
  }
  function leaveStart() {
    if (document.activeElement) document.activeElement.blur(); // המקלדת נסגרת לפני שמסך הבית מופיע
    T.newShow();
    if (active()) { if (!built) st('[data-st="go"]').textContent = 'רגע, מכין...'; start.style.opacity = '.99'; openHome().then(() => { start.classList.remove('on'); start.style.opacity = ''; renderStart(); }); } else start.classList.remove('on');
  }
  const start = el(`<div id="start"><div class="st-body">
    <button type="button" class="st-upd" data-st="update" hidden><span><b>יש עדכון חדש</b><small data-st-upd></small></span><em>עדכן</em></button>
    <button type="button" class="st-gear" data-st="settings" aria-label="הגדרות"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg></button>
    <h1>איזו רשימה?</h1>
    <div class="st-lists" data-st-lists></div>
    <h2>מה יופיע?</h2>
    <input class="inp" data-st-item maxlength="40" placeholder="כתוב, או בחר מהרשימה" autocomplete="off" aria-label="מה יופיע במספר">
    <div class="st-picks" data-st-picks></div>
    <details><summary>שנה את הרשימה</summary>
      <label class="lbl">שם הפתק</label><input class="inp" data-st-name maxlength="40">
      <label class="lbl" data-st-count></label><textarea class="inp ta" data-st-names rows="9" aria-label="הרשימה, שורה לכל מספר"></textarea>
      <button type="button" class="pill" data-st="reset"></button>
    </details>
    <div class="st-home"><span><b>מסך הבית שלי</b><small data-st-home></small></span><button type="button" class="he-x" data-st="setup"></button></div>
    <div class="st-home" data-st-bg><span><b>הרקע עוד לא מושלם</b><small>צריך צילום אחד של עמוד בית ריק</small></span><button type="button" class="he-x" data-st="bg">תקן</button></div>
    <div class="st-home" data-st-dr><span><b>החלקה למעלה לכל האפליקציות</b><small data-st-drt></small></span><button type="button" class="he-x" data-st="drawer"></button></div>
    <div class="st-home" data-st-sign><span><b>סימן שהמספר נקלט</b><small data-st-signt></small></span><button type="button" class="he-x" data-st="sign"></button></div>
    <div class="st-ver" data-st-ver></div>
    </div><div class="st-foot"><button type="button" class="st-go" data-st="go"></button>
    <button type="button" class="st-skip" data-st="practice">תרגול: תראה לי מה נקלט</button>
    <button type="button" class="st-skip" data-st="notes">פתח את הפתקים בלי מסך בית</button></div></div>`);
  const st = (s) => start.querySelector(s);
  let fromStart = false;
  T.onSettingsClosed = () => { if (fromStart) { fromStart = false; openStart(); } };
  T.onUpdate = (update, text, updating) => {
    const b = st('[data-st="update"]');
    b.hidden = !update;
    b.disabled = updating;
    b.querySelector('em').textContent = updating ? '...' : 'עדכן';
    st('[data-st-upd]').textContent = text;
  };
  T.refreshUpdate(); // אולי הבדיקה הסתיימה עוד לפני שהמסך הזה נבנה
  document.body.appendChild(start);
  st('[data-st-item]').addEventListener('input', (e) => { T.set('preset', e.target.value); renderPicks(); });
  st('[data-st-name]').addEventListener('input', (e) => { T.set('title', e.target.value); renderLists(); });
  st('[data-st-names]').addEventListener('input', (e) => { T.set('names', e.target.value); renderLists(); renderPicks(); });
  start.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-pick]');
    if (pick) { st('[data-st-item]').value = pick.dataset.pick; T.set('preset', pick.dataset.pick); return renderPicks(); }
    const li = e.target.closest('[data-list]');
    if (li) {
      if (li.dataset.list === '+') { T.addOwn(); st('details').open = true; } else { T.setList(li.dataset.list); st('details').open = false; }
      fillStart();
      if (li.dataset.list === '+') st('[data-st-names]').focus();
      return;
    }
    const b = e.target.closest('[data-st]');
    if (!b) return;
    if (b.dataset.st === 'reset') { if (confirm(T.get().own ? 'למחוק את הרשימה הזאת?' : 'להחזיר את הרשימה המקורית? השינויים שלך ברשימה יימחקו.')) { T.resetList(); fillStart(); } return; }
    if (b.dataset.st === 'update') return T.runUpdate();
    if (b.dataset.st === 'settings') { fromStart = true; start.classList.remove('on'); return T.openSettings(); }
    if (b.dataset.st === 'sign') return openEdit(true);
    if (b.dataset.st === 'drawer') return openEdit(false, 'drawer');
    if (b.dataset.st === 'bg') { openEdit(); return h('[data-he-wall]').scrollIntoView({ block: 'center' }); }
    if (b.dataset.st === 'setup' || (b.dataset.st === 'go' && data.on && !active())) return openEdit();
    practice = b.dataset.st === 'practice';
    leaveStart();
  });

  // לחיצה על האייקון האמיתי כשהאפליקציה כבר פתוחה ברקע -> שוב מסך הבחירה
  // נקלט מספר או שיצאו לאפליקציה אמיתית, משם למסך הבית האמיתי, ונגעו באייקון של הפתקים: נפתחים הפתקים ולא מסך הבחירה
  const comeBack = () => {
    const ok = isOpen && Date.now() - awayAt < 600000;
    awayAt = 0;
    cardDone();
    if (!ok) return false;
    const n = toNumber(digits);
    if (n) T.setFromHome(n);
    T.toList();
    closeHome();
    return true;
  };
  window.onNotesRelaunch = () => { fromStart = false; if (comeBack()) return; if (!edit.classList.contains('on') && !start.classList.contains('on')) openStart(); };
  window.NotesHome = { toNumber };
  openStart();
  setTimeout(scanApps, 1500);
  if (native && native.ready) native.ready(); // הדף עלה תקין (אחרי עדכון: הגרסה החדשה נשמרת)
})();
