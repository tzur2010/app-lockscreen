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
  function save() {
    built = false;
    stamp++;
    try { localStorage.setItem(STORE, JSON.stringify(data)); return true; } catch (e) { return false; }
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
  const home = el('<div id="home"><canvas class="hm-wall"></canvas><canvas class="hm-ind"></canvas><div class="hm-track"></div><i class="bdg"></i><div class="hm-press"></div><div class="hm-prac"><b></b><span></span></div><div class="hm-open"></div></div>');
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
  let isOpen = false, busy = false, idx = 0, digits = '';

  // ---- תנועה: העמוד הולך עם האצבע, וכשעוזבים הוא ממשיך במהירות שלה ונעצר בקפיץ רך ----
  // בעברית העמוד הבא נמצא משמאל, לכן מחליקים ימינה כדי להתקדם
  let x = 0, raf = 0;
  const indEl = home.querySelector('.hm-ind');
  let ind = null, indAt = -1; // נקודות העמודים: { y, h, x, w, shots } - נשארות במקום ורק הנקודה הפעילה מתחלפת
  function draw() {
    track.style.transform = `translate3d(${x}px,0,0)`;
    const at = Math.max(0, Math.min(data.pages.length - 1, Math.round(x / innerWidth)));
    if (ind && at !== indAt) { indAt = at; indEl.getContext('2d').drawImage(ind[at], 0, 0); }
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
  function settle(v) {
    cancelAnimationFrame(raf);
    const to = idx * innerWidth, a = x - to, w = 0.0155, b = v + w * a, t0 = performance.now();
    const step = (now) => {
      const t = Math.max(0, now - t0);
      const d = (a + b * t) * Math.exp(-w * t);
      x = to + d;
      if (Math.abs(d) < 0.3 && t > 60) { x = to; draw(); return; }
      draw();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  // ---- עיגול "הודעות שלא נקראו": לפני הקסם מספר רגיל, ואחרי כל ספרה - המספר שנקלט ----
  // data.badge = { x, y, page, n }. בשורה התחתונה הוא נראה בכל העמודים
  const homeBadge = home.querySelector('.bdg');
  const inDock = (b) => b.y > DOCK - 0.04; // העיגול יושב בפינה, קצת מעל מרכז האייקון
  function badgeHere(i) { return data.badge && !(data.wall && inDock(data.badge)) && (inDock(data.badge) || data.badge.page === i); }
  function placeBadge(b, w, h2) {
    b.style.setProperty('--w', w + 'px');
    b.style.left = data.badge.x * w + 'px';
    b.style.top = data.badge.y * h2 + 'px';
  }
  function showBadge() {
    const v = toNumber(digits) || (data.badge && data.badge.n) || '';
    home.querySelectorAll('.bdg').forEach((b) => { b.textContent = v; b.style.display = data.badge && v && (b !== homeBadge || (data.wall && inDock(data.badge))) ? '' : 'none'; });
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
  // בונים פעם אחת ומשאירים מוכן, כדי שלא יהיה הבהוב או גמגום מול הצופה
  let building = null;
  function build() {
    if (built) return Promise.resolve();
    if (!building) building = buildLayers().finally(() => { building = null; });
    return building.then(build);
  }
  async function buildLayers() {
    const mine = stamp;
    const ims = await Promise.all(data.pages.map((p) => loadImg(p.img)));
    const wallIm = data.wall ? await loadImg(data.wall) : null;
    const wallEl = home.querySelector('.hm-wall');
    const w = ims[0].width, h2 = ims[0].height, H = screenH();
    const layers = ims.map((im) => pixels(im, w, h2));
    wallEl.style.display = wallIm ? '' : 'none';
    if (!wallIm) { ind = null; indEl.style.display = 'none'; }
    if (wallIm) {
      const wall = pixels(wallIm, w, h2);
      const orig = wall.d.data.slice();
      const masks = layers.map((l) => iconMask(l.d.data, wall.d.data, w, h2).m);
      const dots = layers.length > 1 ? findDots(masks, w, h2) : null;
      ind = null;
      indAt = -1;
      indEl.style.display = dots ? '' : 'none';
      if (dots) {
        ind = layers.map((l) => {
          const c = document.createElement('canvas');
          c.width = dots.w; c.height = dots.h;
          c.getContext('2d').putImageData(l.g.getImageData(dots.x, dots.y, dots.w, dots.h), 0, 0);
          return c;
        });
        masks.forEach((m) => { for (let y = dots.y; y < dots.y + dots.h; y++) m.fill(0, y * w + dots.x, y * w + dots.x + dots.w); });
        indEl.width = dots.w; indEl.height = dots.h;
        const k = innerWidth / w;
        indEl.style.cssText = `left:${dots.x * k}px;top:${dots.y / h2 * H}px;width:${dots.w * k}px;height:${dots.h / h2 * H}px`;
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
    track.innerHTML = '';
    data.pages.forEach((p, i) => {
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
      if (badgeHere(i)) { const b = el('<i class="bdg"></i>'); placeBadge(b, innerWidth, H); d.appendChild(b); }
      track.appendChild(d);
    });
    if (data.badge) placeBadge(homeBadge, innerWidth, H);
    built = mine === stamp; // השתנה משהו באמצע -> בונים שוב
  }

  async function openHome() {
    digits = '';
    idx = 0;
    busy = false;
    isOpen = true;
    T.toList();
    await build();
    home.classList.toggle('practice', practice);
    prac('החלק מאפליקציה, ובסוף גע ב-Notes');
    opener.className = 'hm-open';
    showBadge();
    cancelAnimationFrame(raf);
    x = 0;
    draw();
    home.classList.add('on');
    sysBars(true, data.pages[0].light);
  }  function closeHome() {
    isOpen = false;
    home.classList.remove('on');
    sysBars(false, true);
  }
  // פתיחת אפליקציה: חלון לבן שגדל מתוך האייקון, ומתחתיו כבר מחכים הפתקים
  function launchNotes(spot) {
    if (busy) return;
    busy = true;
    const n = toNumber(digits);
    if (n) T.setFromHome(n);
    T.toList();
    opener.style.transformOrigin = `${spot.x * 100}% ${spot.y * 100}%`;
    opener.classList.add('grow');
    setTimeout(closeHome, 260);
  }

  // אפליקציות בשורה התחתונה נמצאות בכל העמודים, אז סימון אחד שלהן מספיק
  function spotAt(cx, cy) {
    const H = screenH(), W = innerWidth;
    const spots = data.pages[idx].spots.concat(...data.pages.map((p, i) => (i === idx ? [] : p.spots.filter((s) => s.y > DOCK))));
    // 0.028: המרכז הוא של האייקון יחד עם השם שמתחתיו | 0.7: יותר מקום למעלה ולמטה
    return nearest({ spots }, cx / W, (cy - W * 0.028) / H, H / W * 0.7, TAP);
  }

  // מה שקובע הוא איפה האצבע ירדה. לא משנה אם אחר כך החליקו או עזבו מיד
  let down = null;
  home.addEventListener('pointerdown', (e) => {
    if (busy || down) return;
    cancelAnimationFrame(raf); // תופסים את העמוד גם באמצע תנועה
    down = { x: e.clientX, y: e.clientY, id: e.pointerId, from: x, drag: false, far: 0, log: [], spot: spotAt(e.clientX, e.clientY) };
    try { home.setPointerCapture(e.pointerId); } catch (err) {}
  });
  home.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down.far = Math.max(down.far, Math.hypot(dx, dy));
    if (!down.drag && Math.abs(dx) > 4 && Math.abs(dx) > Math.abs(dy) * 0.6) { down.drag = true; down.x0 = e.clientX; }
    if (!down.drag) return;
    const now = performance.now();
    down.log.push([now, e.clientX]);
    while (down.log.length > 2 && now - down.log[0][0] > 90) down.log.shift();
    const max = (data.pages.length - 1) * innerWidth;
    let nx = down.from + e.clientX - down.x0;
    if (nx < 0) nx *= 0.25;
    if (nx > max) nx = max + (nx - max) * 0.25;
    x = nx;
    draw();
  });
  function release(e, cancelled) {
    if (!down || e.pointerId !== down.id) return;
    const d = down;
    down = null;
    let v = 0;
    if (d.drag) {
      const a = d.log[0], b = d.log[d.log.length - 1];
      if (performance.now() - b[0] < 60 && b[0] > a[0]) v = Math.max(-4, Math.min(4, (b[1] - a[1]) / (b[0] - a[0])));
      const moved = x - idx * innerWidth;
      if (!cancelled) {
        if ((v > 0.12 && moved > 0) || (moved > innerWidth * 0.2 && v > -0.12)) idx = Math.min(data.pages.length - 1, idx + 1);
        else if ((v < -0.12 && moved < 0) || (moved < -innerWidth * 0.2 && v < 0.12)) idx = Math.max(0, idx - 1);
      }
      sysBars(true, data.pages[idx].light);
    }
    settle(v);
    if (cancelled) return;
    const tap = d.far < 20, s = d.spot;
    if (!s) return prac('כאן אין אפליקציה מסומנת');
    if (tap) pressAt(s);
    if (s.v === 'notes') { if (tap) launchNotes(s); return; }
    digits += s.v;
    showBadge();
    T.vibe('10');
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
      <div class="he-wall" data-he-wall></div>
      <div class="he-row"><button type="button" class="btn" data-he="del">מחק את העמוד הזה</button></div>
      <div class="he-msg" data-he-msg></div>
    </div>
    <div class="he-sheet" data-he-sheet><div class="he-card"><b>מה האפליקציה הזאת?</b><div class="he-keys">
      ${['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) => `<button type="button" data-v="${d}">${d}</button>`).join('')}
      <button type="button" class="wide" data-v="notes">זאת Notes</button></div>
      <div class="he-row"><button type="button" class="he-x" data-v="remove">הסר סימון</button><button type="button" class="he-x" data-v="cancel">ביטול</button></div></div></div>
    <input type="file" accept="image/*" data-he-file hidden>
  </div>`);
  document.body.appendChild(edit);
  const h = (s) => edit.querySelector(s);
  let page = 0, pending = null, forWall = false, placing = false, dragged = false;

  function msg(t) { h('[data-he-msg]').textContent = t || ''; }
  function renderEdit() {
    page = Math.max(0, Math.min(page, data.pages.length - 1));
    const p = data.pages[page];
    h('[data-he="toggle"]').textContent = data.on ? 'דולק' : 'כבוי';
    h('[data-he="toggle"]').classList.toggle('off', !data.on);
    h('[data-he="toggle"]').style.visibility = data.pages.length ? '' : 'hidden';
    h('[data-he="del"]').parentNode.style.display = p ? '' : 'none';
    h('[data-he-tabs]').innerHTML = data.pages.map((x, i) => `<button type="button" class="${i === page ? 'on' : ''}" data-tab="${i}">עמוד ${i + 1}</button>`).join('')
      + (data.pages.length < MAX_PAGES ? `<button type="button" class="add" data-he="add">${data.pages.length ? '+ עוד עמוד' : 'בחר צילום מסך'}</button>` : '');
    h('[data-he-help]').innerHTML = !p
      ? 'צלם צילום מסך של מסך הבית שלך ובחר אותו כאן. התמונה נשארת רק בטלפון.<br>כדאי להוריד לפני הצילום ווידג\'טים של שעון ומזג אוויר, כי הם יישארו קפואים.'
      : (ready() ? 'גע באפליקציה כדי לתת לה ספרה. בקסם מחליקים את האצבע מהאפליקציה של 9 ואז מהאפליקציה של 7, וזה 97. כדאי שבכל עמוד יהיו כל הספרות. את 100 מכניסים כ-1, 0, 0.' : '<b>גע באייקון של Notes וסמן "זאת Notes".</b> אחר כך תן ספרה לכל אפליקציה.');
    h('[data-he-wall]').innerHTML = p ? `<b>רקע שנשאר במקום ${data.wall ? '✓' : ''}</b><span>בטלפון אמיתי רק האייקונים זזים כשמדפדפים. צלם עמוד בית ריק, בלי אף אייקון חוץ מהשורה התחתונה, ובחר אותו כאן.</span><button type="button" class="he-x" data-he="wall">${data.wall ? 'החלף צילום' : 'בחר צילום של עמוד ריק'}</button>${data.wall ? '<button type="button" class="he-x" data-he="nowall">הסר</button>' : ''}` : '';
    h('[data-he-wall]').style.display = p ? '' : 'none';
    const bg = data.badge;
    h('[data-he-badge]').style.display = p ? '' : 'none';
    h('[data-he-badge]').innerHTML = !p ? '' : `<b>הודעות שלא נקראו ${bg ? '✓' : ''}</b><span>${
      placing ? 'עכשיו גע בתמונה באייקון של WhatsApp.'
        : bg ? 'בקסם העיגול מראה את המספר שנקלט. אם הוא לא יושב בדיוק בפינה, גרור אותו בתמונה.'
          : 'עיגול עם מספר על WhatsApp. ברגע שהספרות נקלטות הוא מראה אותן, וככה אתה יודע שזה עבד.'}</span>`
      + (bg ? '<label class="he-n">כמה הודעות רואים לפני <input type="number" min="0" max="99" inputmode="numeric" data-he-n></label>' : '')
      + (placing ? '<button type="button" class="he-x" data-he="unplace">ביטול</button>' : `<button type="button" class="he-x" data-he="place">${bg ? 'העבר לאפליקציה אחרת' : 'הוסף'}</button>`)
      + (bg && !placing ? '<button type="button" class="he-x" data-he="nobadge">הסר</button>' : '');
    if (bg) h('[data-he-n]').value = bg.n;
    h('[data-he-shot]').innerHTML = p ? `<img src="${p.img}" alt="">` + p.spots.map((s) => `<i class="${s.v === 'notes' ? 'nt' : ''}" style="left:${s.x * 100}%;top:${s.y * 100}%">${s.v === 'notes' ? 'Notes' : s.v}</i>`).join('') : '';
    if (p && bg && (inDock(bg) || bg.page === page)) {
      const shot = h('[data-he-shot]'), b = el('<i class="bdg"></i>');
      b.textContent = bg.n || '0';
      shot.appendChild(b);
      placeBadge(b, shot.clientWidth, shot.clientHeight);
      if (!shot.clientHeight || !shot.querySelector('img').complete) shot.querySelector('img').onload = () => placeBadge(b, shot.clientWidth, shot.clientHeight);
    }
  }
  function openEdit(sign) { page = 0; placing = sign === true && !data.badge; msg(''); edit.classList.add('on'); renderEdit(); if (sign === true) h('[data-he-badge]').scrollIntoView({ block: 'start' }); }
  function closeEdit() { edit.classList.remove('on'); h('[data-he-sheet]').classList.remove('on'); T.homeStatus(statusText()); renderStart(); }
  function statusText() {
    if (!data.pages.length) return 'עוד לא הוגדר';
    if (!ready()) return 'חסר: לסמן איפה Notes';
    const n = new Set(data.pages.flatMap((p) => p.spots.map((s) => s.v)).filter((v) => v !== 'notes')).size;
    return `${data.on ? 'דולק' : 'כבוי'} · ${n} מתוך 10 ספרות מסומנות`;
  }

  // צילום המסך -> תמונה קטנה יותר. את שורת הסטטוס הישנה (שעה, סוללה) מוחקים, כי מעליה תופיע האמיתית
  function importShot(file) {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onerror = () => { URL.revokeObjectURL(url); msg('לא הצלחתי לפתוח את התמונה הזאת.'); };
    im.onload = async () => {
      URL.revokeObjectURL(url);
      if (im.height < im.width * 1.4) return msg('זה לא נראה כמו צילום מסך של טלפון. בחר צילום לאורך.');
      let wallOk = true;
      if (forWall) { // עמוד ריק חייב להיות עם אותו רקע כמו העמודים שכבר נבחרו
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
        if (bar > 0) g.drawImage(c, 0, bar + 2, c.width, 1, 0, 0, c.width, bar + 2);
        const px = g.getImageData(0, 0, c.width, Math.max(1, bar)).data;
        let sum = 0;
        for (let i = 0; i < px.length; i += 4) sum += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
        // light = רקע בהיר -> אייקונים כהים בשורת הסטטוס
        if (forWall) {
          if (!wallOk) return;
          const old = data.wall;
          data.wall = c.toDataURL('image/jpeg', quality);
          if (save()) { msg('מעולה, עכשיו הרקע יישאר במקום.'); renderEdit(); return; }
          if (old) data.wall = old; else delete data.wall;
          continue;
        }
        data.pages.push({ img: c.toDataURL('image/jpeg', quality), light: sum / (px.length / 4) > 140, spots: [] });
        if (save()) { page = data.pages.length - 1; msg(''); renderEdit(); return; }
        data.pages.pop();
      }
      msg('אין מספיק מקום לעוד עמוד. מחק עמוד אחר ונסה שוב.');
    };
    im.src = url;
  }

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
      if (a === 'add' || a === 'wall') { forWall = a === 'wall'; h('[data-he-file]').click(); }
      if (a === 'place' || a === 'unplace') { placing = a === 'place'; renderEdit(); if (placing) h('[data-he-shot]').scrollIntoView({ block: 'center' }); }
      if (a === 'nobadge') { delete data.badge; save(); renderEdit(); }
      if (a === 'nowall') { delete data.wall; save(); renderEdit(); }
      if (a === 'toggle') { data.on = !data.on; save(); renderEdit(); }
      if (a === 'del' && confirm('למחוק את העמוד הזה ואת הסימונים שלו?')) {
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
    if (tab) { page = Number(tab.dataset.tab); return renderEdit(); }
    const v = t.closest('[data-v]');
    if (v) {
      const p = data.pages[page];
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
    if (shot && data.pages[page]) {
      const r = shot.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const spot = nearest(data.pages[page], x, y, r.height / r.width);
      if (placing) { // הפינה השמאלית העליונה של האייקון, כמו בסמסונג בעברית
        const at = spot || { x, y };
        data.badge = { x: at.x - 0.056, y: at.y - 0.057 * r.width / r.height, page, n: data.badge ? data.badge.n : 3 };
        placing = false;
        save();
        return renderEdit();
      }
      pending = spot ? { x: spot.x, y: spot.y, spot } : { x, y };
      h('[data-v="remove"]').style.visibility = spot ? '' : 'hidden';
      h('[data-he-sheet]').classList.add('on');
    }
  });

  // ==========================================================================
  // חיבור לפתקים
  // ==========================================================================
  // "חזרה": בהגדרה -> סוגר אותה | במסך הבית -> לא קורה כלום | במסך הראשי של הפתקים -> חוזרים למסך הבית
  T.wrapBack((inner) => {
    if (edit.classList.contains('on')) {
      if (h('[data-he-sheet]').classList.contains('on')) h('[data-he-sheet]').classList.remove('on'); else closeEdit();
      return true;
    }
    if (start.classList.contains('on')) return false; // ממסך הבחירה יוצאים מהאפליקציה
    if (isOpen) return true;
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
    if (active()) openHome().then(() => start.classList.remove('on')); else start.classList.remove('on');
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
    if (b.dataset.st === 'setup' || (b.dataset.st === 'go' && data.on && !active())) return openEdit();
    practice = b.dataset.st === 'practice';
    leaveStart();
  });

  // לחיצה על האייקון האמיתי כשהאפליקציה כבר פתוחה ברקע -> שוב מסך הבחירה
  window.onNotesRelaunch = () => { fromStart = false; if (!edit.classList.contains('on') && !start.classList.contains('on')) openStart(); };
  window.NotesHome = { toNumber };
  openStart();
  if (native && native.ready) native.ready(); // הדף עלה תקין (אחרי עדכון: הגרסה החדשה נשמרת)
})();
