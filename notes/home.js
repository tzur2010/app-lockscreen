// ============================================================================
// מסך בית מדומה: צילום מסך של הטלפון של הקוסם, שבו כל אפליקציה היא ספרה.
// ----------------------------------------------------------------------------
// נוגעים ב-Claude (9) ואז ב-WhatsApp (7) -> 97. נוגעים ב-Notes -> נפתחים הפתקים,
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
  const TAP = 0.135; // בקסם: סלחני יותר - גם נגיעה בשם שמתחת לאייקון נקלטת. תמיד זוכה האפליקציה הקרובה ביותר

  let built = false;
  let data = { on: true, pages: [] }; // pages: [{ img, light, spots: [{ x, y, v }] }]   v = '0'-'9' או 'notes'
  try { data = Object.assign(data, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch (e) {}
  function save() {
    built = false;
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
  function sysBars(home, darkIcons) {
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
  const home = el('<div id="home"><div class="hm-track"></div><div class="hm-press"></div><div class="hm-prac"><b></b><span></span></div><div class="hm-open"></div></div>');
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

  function place(dx, anim) {
    // כמו במסך בית בעברית: העמוד הבא נמצא משמאל
    track.style.transition = anim ? 'transform .28s cubic-bezier(.2,.8,.2,1)' : 'none';
    track.style.transform = `translateX(${idx * innerWidth + dx}px)`;
  }
  function openHome() {
    digits = '';
    idx = 0;
    busy = false;
    T.toList();
    if (!built) { // נבנה פעם אחת ונשאר מוכן, כדי שבחזרה מהפתקים לא יהבהב מסך שחור
      built = true;
      track.innerHTML = '';
      data.pages.forEach((p, i) => {
        const d = el('<div class="hm-page"></div>');
        d.style.cssText = `right:${i * 100}%;height:${screenH()}px;background-image:url("${p.img}")`;
        p.spots.forEach((s) => { const b = el(`<i class="hm-tag">${s.v === 'notes' ? 'Notes' : s.v}</i>`); b.style.left = s.x * 100 + '%'; b.style.top = s.y * 100 + '%'; d.appendChild(b); });
        track.appendChild(d);
      });
    }
    home.classList.toggle('practice', practice);
    prac('גע באפליקציות, ובסוף ב-Notes');
    opener.className = 'hm-open';
    place(0, false);
    home.classList.add('on');
    isOpen = true;
    sysBars(true, data.pages[0].light);
  }
  function closeHome() {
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

  let down = null;
  home.addEventListener('pointerdown', (e) => {
    if (busy) return;
    down = { x: e.clientX, y: e.clientY, id: e.pointerId, drag: false };
    try { home.setPointerCapture(e.pointerId); } catch (err) {}
  });
  home.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x;
    if (!down.drag && Math.abs(dx) > 24) down.drag = true;
    if (!down.drag) return;
    const edge = (dx > 0 && idx >= data.pages.length - 1) || (dx < 0 && idx === 0);
    place(edge ? dx * 0.18 : dx, false);
  });
  home.addEventListener('pointerup', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const d = down;
    down = null;
    const dx = e.clientX - d.x;
    if (d.drag) {
      if (dx > innerWidth * 0.18 && idx < data.pages.length - 1) idx++;
      else if (dx < -innerWidth * 0.18 && idx > 0) idx--;
      place(0, true);
      sysBars(true, data.pages[idx].light);
      return;
    }
    if (Math.abs(e.clientY - d.y) > 40) return;
    const h = screenH();
    const s = nearest(data.pages[idx], d.x / innerWidth, (d.y - innerWidth * 0.028) / h, h / innerWidth * 0.7, TAP);
    // 0.028: המרכז הוא של האייקון יחד עם השם שמתחתיו | 0.7: יותר מקום למעלה ולמטה
    if (!s) return prac('האפליקציה הזאת לא מסומנת');
    pressAt(s);
    if (s.v === 'notes') return launchNotes(s);
    digits += s.v;
    T.vibe('25');
    prac('נקלט: ' + s.v);
  });
  home.addEventListener('pointercancel', () => { down = null; place(0, true); });

  // ==========================================================================
  // הגדרה: בוחרים צילום מסך, נוגעים באפליקציה ובוחרים ספרה
  // ==========================================================================
  const edit = el(`<div id="homeEdit">
    <div class="he-bar"><button type="button" class="he-x" data-he="close">סיום</button><b>מסך הבית שלי</b><button type="button" class="he-x" data-he="toggle"></button></div>
    <div class="he-body">
      <div class="he-help" data-he-help></div>
      <div class="he-tabs" data-he-tabs></div>
      <div class="he-shot" data-he-shot></div>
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
  let page = 0, pending = null;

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
      : (ready() ? 'גע באפליקציה כדי לתת לה ספרה. נוגעים ב-9 ואז ב-7 = 97. את 100 מכניסים כ-1, 0, 0.' : '<b>גע באייקון של Notes וסמן "זאת Notes".</b> אחר כך תן ספרה לכל אפליקציה.');
    h('[data-he-shot]').innerHTML = p ? `<img src="${p.img}" alt="">` + p.spots.map((s) => `<i class="${s.v === 'notes' ? 'nt' : ''}" style="left:${s.x * 100}%;top:${s.y * 100}%">${s.v === 'notes' ? 'Notes' : s.v}</i>`).join('') : '';
  }
  function openEdit() { page = 0; msg(''); renderEdit(); edit.classList.add('on'); }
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
    im.onload = () => {
      URL.revokeObjectURL(url);
      if (im.height < im.width * 1.4) return msg('זה לא נראה כמו צילום מסך של טלפון. בחר צילום לאורך.');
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
  edit.addEventListener('click', (e) => {
    const t = e.target;
    const act = t.closest('[data-he]');
    if (act) {
      const a = act.dataset.he;
      if (a === 'close') closeEdit();
      if (a === 'add') h('[data-he-file]').click();
      if (a === 'toggle') { data.on = !data.on; save(); renderEdit(); }
      if (a === 'del' && confirm('למחוק את העמוד הזה ואת הסימונים שלו?')) { data.pages.splice(page, 1); save(); renderEdit(); }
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
    if (shot && data.pages[page]) {
      const r = shot.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const spot = nearest(data.pages[page], x, y, r.height / r.width);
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
    st('[data-st-title]').textContent = c.title;
    st('[data-st-home]').textContent = statusText();
    st('[data-st="setup"]').textContent = data.pages.length ? 'שנה' : 'הגדר';
    st('[data-st="go"]').textContent = active() ? 'עבור למסך הבית' : (data.on ? 'הגדר את מסך הבית שלי' : 'פתח את הפתקים');
    st('[data-st="practice"]').style.display = active() ? '' : 'none';
    st('[data-st="notes"]').style.display = active() || !data.on ? 'none' : '';
    renderPicks();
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
    const c = T.get();
    st('[data-st-item]').value = c.preset;
    st('[data-st-name]').value = c.title;
    st('[data-st-names]').value = c.names.join('\n');
    st('details').open = false;
    renderStart();
    start.classList.add('on');
  }
  function leaveStart() {
    if (document.activeElement) document.activeElement.blur(); // המקלדת נסגרת לפני שמסך הבית מופיע
    start.classList.remove('on');
    T.newShow();
    if (active()) openHome();
  }
  const start = el(`<div id="start"><div class="st-body">
    <h1>מה יופיע?</h1>
    <input class="inp" data-st-item maxlength="40" placeholder="כתוב, או בחר מהרשימה" autocomplete="off" aria-label="מה יופיע במספר">
    <div class="st-picks" data-st-picks></div>
    <details><summary>הרשימה: <b data-st-title></b></summary>
      <label class="lbl">שם הפתק</label><input class="inp" data-st-name maxlength="40">
      <label class="lbl">100 שורות, אחת לכל מספר</label><textarea class="inp ta" data-st-names rows="9"></textarea>
    </details>
    <div class="st-home"><span><b>מסך הבית שלי</b><small data-st-home></small></span><button type="button" class="he-x" data-st="setup"></button></div>
    </div><div class="st-foot"><button type="button" class="st-go" data-st="go"></button>
    <button type="button" class="st-skip" data-st="practice">תרגול: תראה לי מה נקלט</button>
    <button type="button" class="st-skip" data-st="notes">פתח את הפתקים בלי מסך בית</button></div></div>`);
  const st = (s) => start.querySelector(s);
  document.body.appendChild(start);
  st('[data-st-item]').addEventListener('input', (e) => { T.set('preset', e.target.value); renderPicks(); });
  st('[data-st-name]').addEventListener('input', (e) => { T.set('title', e.target.value); st('[data-st-title]').textContent = T.get().title; });
  st('[data-st-names]').addEventListener('input', (e) => { T.set('names', e.target.value); renderPicks(); });
  start.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-pick]');
    if (pick) { st('[data-st-item]').value = pick.dataset.pick; T.set('preset', pick.dataset.pick); return renderPicks(); }
    const b = e.target.closest('[data-st]');
    if (!b) return;
    if (b.dataset.st === 'setup' || (b.dataset.st === 'go' && data.on && !active())) return openEdit();
    practice = b.dataset.st === 'practice';
    leaveStart();
  });

  // לחיצה על האייקון האמיתי כשהאפליקציה כבר פתוחה ברקע -> שוב מסך הבחירה
  window.onNotesRelaunch = () => { if (!edit.classList.contains('on') && !start.classList.contains('on')) openStart(); };
  window.NotesHome = { toNumber };
  openStart();
})();
