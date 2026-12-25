// ============================================================================
// הדגמה לפני ההרשמה: מי שפתח את האפליקציה מנסה קסם אחד בעצמו, בתור הצופה.
// עומד לבד לגמרי: לא נוגע בהגדרות, לא שומר ולא שולח כלום. הקוד שמקלידים נמחק בסגירה.
// ============================================================================
(function () {
  'use strict';
  var HE = {
    introT: 'עכשיו אתה הצופה',
    introP: 'תחשוב על 4 ספרות בלב. אל תגיד אותן לאף אחד. עוד רגע תקבל טלפון נעול. נסה לפתוח אותו עם הקוד שבחרת.',
    go: 'תן לי את הטלפון', swipe: 'החלק למעלה כדי לפתוח', pin: 'הזן קוד PIN', sos: 'שיחת חירום', back: 'חזרה', del: 'מחיקה',
    revT: 'הקוד שבחרת בלב:', revP: 'הטלפון נפתח בקוד שאתה המצאת, והקוסם יודע אותו.',
    revN: 'זה קסם אחד מתוך האפליקציה. באנדרואיד היא נפתחת למסך הבית האמיתי שלך.',
    want: 'אני רוצה את זה', close: 'סגור', again: 'נסה שוב', x: 'סגירת ההדגמה', loc: 'he-IL'
  };
  var EN = {
    introT: 'You are the spectator',
    introP: 'Think of any 4 digits. Tell no one. In a moment you will get a locked phone. Try to open it with the code you chose.',
    go: 'Hand me the phone', swipe: 'Swipe up to unlock', pin: 'Enter PIN', sos: 'Emergency call', back: 'Back', del: 'Delete',
    revT: 'The code you thought of:', revP: 'The phone opened with a code you made up, and the magician knows it.',
    revN: 'This is one trick from the app. On Android it opens to your real home screen.',
    want: 'I want this', close: 'Close', again: 'Try again', x: 'Close the demo', loc: 'en-US'
  };
  var CSS = [
    '#tryDemo{position:fixed;inset:0;z-index:100500;overflow:hidden;background:#07060f;color:#fff;font-family:inherit;-webkit-user-select:none;user-select:none;touch-action:none}',
    '#tryDemo *{box-sizing:border-box}',
    '#tryDemo button{font-family:inherit;color:inherit;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}',
    '#tryDemo .td-x{position:absolute;z-index:9;top:calc(env(safe-area-inset-top,0px) + 12px);inset-inline-start:12px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.1);font-size:20px}',
    '#tryDemo:not(.s-intro):not(.s-rev) .td-x{display:none}',
    '#tryDemo .td-lay{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity .3s ease,transform .34s cubic-bezier(.2,.8,.2,1),visibility 0s .34s}',
    '#tryDemo.s-intro .td-intro,#tryDemo.s-clock .td-clock,#tryDemo.s-pin .td-pin,#tryDemo.s-home .td-home,#tryDemo.s-rev .td-home,#tryDemo.s-rev .td-rev{opacity:1;visibility:visible;transform:none;transition-delay:0s}',
    '#tryDemo .td-wall{position:absolute;inset:0;opacity:0;transition:opacity .35s;background:radial-gradient(70% 34% at 88% 22%,#d9774e 0%,transparent 100%),radial-gradient(80% 40% at 8% 46%,#1c9fbf 0%,transparent 100%),radial-gradient(70% 38% at 92% 68%,#b0438f 0%,transparent 100%),linear-gradient(170deg,#1b5fa8 0%,#3b49c4 62%,#6a35b0 100%)}',
    '#tryDemo:not(.s-intro) .td-wall{opacity:1}',
    '#tryDemo .td-mid{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px 26px}',
    '#tryDemo .td-mid h2{margin:0 0 12px;font-size:28px;font-weight:700;line-height:1.25}',
    '#tryDemo .td-mid p{margin:0 0 26px;max-width:330px;font-size:17px;line-height:1.6;color:#dbe2f0}',
    '#tryDemo .td-intro{background:radial-gradient(120% 60% at 90% 0%,rgba(139,92,246,.35) 0%,transparent 55%),radial-gradient(120% 60% at 0% 100%,rgba(6,182,212,.25) 0%,transparent 55%),#07060f}',
    '#tryDemo .td-main{width:100%;max-width:330px;min-height:54px;border-radius:16px;background:linear-gradient(135deg,#8b5cf6 0%,#6366f1 48%,#0891b2 100%);font-size:18px;font-weight:700;box-shadow:0 10px 28px rgba(99,102,241,.45)}',
    '#tryDemo .td-sec{width:100%;max-width:330px;min-height:50px;margin-top:10px;border-radius:16px;background:rgba(255,255,255,.12);font-size:16px;font-weight:700}',
    '#tryDemo .td-clock{text-align:center;transition:opacity .2s,transform .3s cubic-bezier(.2,.8,.2,1),visibility 0s .3s}',
    '#tryDemo .td-time{margin-top:13vh;font-size:min(25vw,112px);font-weight:700;line-height:1;opacity:.94}',
    '#tryDemo .td-date{margin-top:8px;font-size:18px;font-weight:600}',
    '#tryDemo .td-hint{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 40px);font-size:16px;animation:tdUp 1.9s ease-in-out infinite}',
    '@keyframes tdUp{50%{transform:translateY(-9px)}}',
    '#tryDemo .td-pin{transform:translateY(30px);display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:calc(env(safe-area-inset-top,0px) + 9vh) 0 calc(env(safe-area-inset-bottom,0px) + 26px)}',
    '#tryDemo .td-pin svg{width:26px;height:26px;fill:#fff}',
    '#tryDemo .td-head{display:flex;flex-direction:column;align-items:center;gap:3.4vh}',
    '#tryDemo .td-ttl{font-size:21px;font-weight:500}',
    '#tryDemo .td-dots{display:flex;gap:18px;direction:ltr}',
    '#tryDemo .td-dots i{width:15px;height:15px;border-radius:50%;border:1.6px solid #fff;transition:background .1s}',
    '#tryDemo .td-dots i.on{background:#fff}',
    '#tryDemo .td-keys{direction:ltr;display:grid;grid-template-columns:repeat(3,min(19vw,10.4vh,84px));gap:min(1.8vh,16px) min(7vw,30px)}',
    '#tryDemo .td-keys button{aspect-ratio:1;border-radius:50%;background:rgba(255,255,255,.17);font-size:min(8vw,4.4vh,33px);font-weight:500;line-height:1;padding:0;transition:background .25s}',
    '#tryDemo .td-keys button:active{background:rgba(255,255,255,.5);transition:none}',
    '#tryDemo .td-keys button:last-child{grid-column:2}',
    '#tryDemo .td-foot{direction:ltr;width:100%;display:flex;justify-content:space-around;font-size:16px}',
    '#tryDemo .td-foot>*{min-width:120px;min-height:44px;font-size:16px;font-weight:500;display:grid;place-items:center;text-align:center}',
    '#tryDemo.s-home .td-pin,#tryDemo.s-rev .td-pin{transform:scale(1.12)}',
    '#tryDemo .td-home{transform:scale(.94);background:linear-gradient(200deg,#26346f 0%,#7a2f86 55%,#c2613d 100%);display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:7vh;padding:0 0 calc(env(safe-area-inset-bottom,0px) + 34px)}',
    '#tryDemo .td-row{direction:ltr;display:grid;grid-template-columns:repeat(4,min(15vw,60px));gap:min(3.4vh,28px) min(6.5vw,28px)}',
    '#tryDemo .td-row span{aspect-ratio:1;border-radius:30%;display:grid;place-items:center}',
    '#tryDemo .td-row svg{width:54%;height:54%;fill:none;stroke:#fff;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
    '#tryDemo .td-rev{z-index:3;background:rgba(6,5,16,.94)}',
    '#tryDemo .td-rev h3{margin:0 0 18px;font-size:20px;font-weight:600}',
    '#tryDemo .td-code{direction:ltr;display:flex;gap:10px;margin-bottom:24px}',
    '#tryDemo .td-code b{width:min(17vw,64px);height:min(22vw,84px);border-radius:16px;display:grid;place-items:center;font-size:min(12vw,46px);font-weight:700;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2)}',
    '#tryDemo.s-rev .td-code b{animation:tdFlip .5s cubic-bezier(.2,1.3,.4,1) both}',
    '@keyframes tdFlip{from{transform:rotateX(90deg) scale(.7);opacity:0}}',
    '#tryDemo .td-rev p{margin-bottom:12px}#tryDemo .td-rev .td-note{font-size:14px;color:#aab4c8;margin-bottom:24px}',
    '@media (max-height:620px){#tryDemo .td-pin{padding-top:5vh;padding-bottom:12px}#tryDemo .td-head{gap:2.4vh}}',
    '@media (prefers-reduced-motion:reduce){#tryDemo *{animation:none!important}}'
  ].join('\n');

  // [צבע, ציור]
  var APPS = [
    ['#2f7df6', 'M4 6h16v12H4zM4 7l8 6 8-6'], ['#22a06b', 'M4 5h16v14H4zM4 10h16M9 3v4M15 3v4'], ['#e0484f', 'M4 7h11v10H4zM15 11l5-3v8l-5-3'], ['#f0a020', 'M6 4h12v16H6zM9 9h6M9 13h6'],
    ['#8b5cf6', 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-2.5-2.5M19 16a2.5 2.5 0 1 1-2.5-2.5'], ['#0e8fa8', 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M3 12h18M12 3c4 5 4 13 0 18c-4-5-4-13 0-18'], ['#33405c', 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M12 8v4l3 2'], ['#d4508f', 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4']
  ];
  var DOCK = [
    ['#1fa463', 'M6 4h4l1.5 5-2.5 1.5a11 11 0 0 0 4.5 4.5L15 12.5l5 1.5v4c0 1-1 2-2 2A14 14 0 0 1 4 6c0-1 1-2 2-2'], ['#2f7df6', 'M4 5h16v11H10l-4 4v-4H4z'], ['#eef1f7', 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7'], ['#d8433f', 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 0 0 0-6.4']
  ];

  var root = null, T = HE, code = '', timers = [], opener = null;

  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function stopTimers() { timers.forEach(clearTimeout); timers = []; }
  function $(s) { return root.querySelector(s); }
  function icons(list) {
    return list.map(function (a) {
      return '<span style="background:' + a[0] + '"><svg viewBox="0 0 24 24"' + (a[0] === '#eef1f7' ? ' style="stroke:#33405c"' : '') + '><path d="' + a[1] + '"/></svg></span>';
    }).join('');
  }

  function state(s) {
    root.className = 's-' + s;
    root.querySelectorAll('.td-lay').forEach(function (l) {
      var on = l.classList.contains('td-' + s);
      l.toggleAttribute('inert', !on);
    });
  }

  function paintDots() {
    root.querySelectorAll('.td-dots i').forEach(function (d, i) { d.classList.toggle('on', i < code.length); });
    $('.td-back').textContent = code ? T.del : T.back;
  }

  function lock() {
    stopTimers();
    code = '';
    paintDots();
    var now = new Date();
    $('.td-time').textContent = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    $('.td-date').textContent = now.toLocaleDateString(T.loc, { weekday: 'long', day: 'numeric', month: 'long' });
    state('clock');
  }

  function press(d) {
    if (code.length >= 4 || !root.classList.contains('s-pin')) return;
    code += d;
    paintDots();
    if (code.length < 4) return;
    later(function () { state('home'); }, 260);
    later(function () {
      root.querySelectorAll('.td-code b').forEach(function (b, i) {
        b.textContent = code[i];
        b.style.animationDelay = 0.25 + i * 0.22 + 's';
      });
      state('rev');
    }, 1900);
  }

  function swipe(el) {
    var y = null, id = null, t0 = 0;
    el.addEventListener('pointerdown', function (e) {
      y = e.clientY; id = e.pointerId; t0 = e.timeStamp;
      try { el.setPointerCapture(id); } catch (err) {}
    });
    el.addEventListener('pointermove', function (e) {
      if (y === null || e.pointerId !== id) return;
      var d = Math.max(0, y - e.clientY);
      el.style.transition = 'none';
      el.style.transform = 'translateY(' + -d * 0.6 + 'px)';
      el.style.opacity = String(Math.max(0, 1 - d / 260));
    });
    function end(e) {
      if (y === null || e.pointerId !== id) return;
      var d = y - e.clientY, fast = d / Math.max(1, e.timeStamp - t0) > 0.45;
      y = null;
      el.style.transition = el.style.transform = el.style.opacity = '';
      if (e.type === 'pointerup' && (d > 120 || (fast && d > 30))) state('pin');
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  function close(goForm) {
    if (!root) return;
    stopTimers();
    code = '';
    root.remove();
    root = null;
    document.removeEventListener('keydown', onKey, true);
    var name = document.getElementById('regNameInput');
    if (goForm && !document.documentElement.classList.contains('ios-android-only') && name && name.offsetParent) name.focus();
    else if (opener && opener.offsetParent) opener.focus();
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(false); return; }
    if (!root.classList.contains('s-pin') && !root.classList.contains('s-clock')) return;
    if (root.classList.contains('s-clock') && (e.key === 'ArrowUp' || e.key === 'Enter')) { e.preventDefault(); state('pin'); }
    else if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace' && code.length < 4) { code = code.slice(0, -1); paintDots(); }
  }

  function open(from) {
    if (root) return;
    opener = from || null;
    var en = !!(window.MagicI18n && window.MagicI18n.isEn);
    T = en ? EN : HE;
    if (!document.getElementById('tryDemoCss')) {
      var st = document.createElement('style');
      st.id = 'tryDemoCss';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    var form = document.getElementById('regFormSection');
    var canReg = !!(form && form.offsetParent) && !document.documentElement.classList.contains('ios-android-only');
    root = document.createElement('div');
    root.id = 'tryDemo';
    root.dir = en ? 'ltr' : 'rtl';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', T.introT);
    root.innerHTML =
      '<div class="td-wall"></div>' +
      '<div class="td-lay td-home"><div class="td-row">' + icons(APPS) + '</div><div class="td-row">' + icons(DOCK) + '</div></div>' +
      '<div class="td-lay td-pin"><div class="td-head"><svg viewBox="0 0 24 24"><path d="M6 10V8a6 6 0 0 1 12 0v2a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2m2.5 0h7V8a3.5 3.5 0 0 0-7 0z"/></svg><div class="td-ttl">' + T.pin + '</div><div class="td-dots"><i></i><i></i><i></i><i></i></div></div>' +
      '<div class="td-keys">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(function (n) { return '<button type="button" data-n="' + n + '">' + n + '</button>'; }).join('') + '</div>' +
      '<div class="td-foot"><span>' + T.sos + '</span><button type="button" class="td-back">' + T.back + '</button></div></div>' +
      '<div class="td-lay td-clock"><div class="td-time"></div><div class="td-date"></div><div class="td-hint">' + T.swipe + '</div></div>' +
      '<div class="td-lay td-mid td-intro"><h2>' + T.introT + '</h2><p>' + T.introP + '</p><button type="button" class="td-main td-go">' + T.go + '</button></div>' +
      '<div class="td-lay td-mid td-rev"><h3>' + T.revT + '</h3><div class="td-code"><b></b><b></b><b></b><b></b></div><p>' + T.revP + '</p><p class="td-note">' + T.revN + '</p><button type="button" class="td-main td-want">' + (canReg ? T.want : T.close) + '</button><button type="button" class="td-sec td-again">' + T.again + '</button></div>' +
      '<button type="button" class="td-x" aria-label="' + T.x + '">✕</button>';
    document.body.appendChild(root);
    root.querySelectorAll('.td-keys button').forEach(function (b) { b.addEventListener('click', function () { press(b.dataset.n); }); });
    $('.td-back').addEventListener('click', function () {
      if (code.length >= 4) return;
      if (code) { code = code.slice(0, -1); paintDots(); } else state('clock');
    });
    $('.td-go').addEventListener('click', lock);
    $('.td-again').addEventListener('click', lock);
    $('.td-want').addEventListener('click', function () { close(true); });
    $('.td-x').addEventListener('click', function () { close(false); });
    swipe($('.td-clock'));
    document.addEventListener('keydown', onKey, true);
    state('intro');
    $('.td-go').focus({ preventScroll: true });
  }

  // קוד כניסה: ההדגמה מגלה את הסוד, אז היא נפתחת רק למי שקיבל קוד מהקוסם.
  // בקובץ שמור רק גיבוב, כדי שהקוד לא יהיה כתוב באתר.
  var OK_KEY = 'magic_demo_ok_v1';
  var CODES = [1262641291121926, 8347930824018261];
  function digest(s) {
    var a = 0xdeadbeef, b = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) {
      a = Math.imul(a ^ s.charCodeAt(i), 2654435761);
      b = Math.imul(b ^ s.charCodeAt(i), 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return 4294967296 * (2097151 & b) + (a >>> 0);
  }
  function allowed(v) {
    return CODES.indexOf(digest('td1:' + String(v || '').toLowerCase().replace(/[^0-9a-zא-ת]/g, ''))) >= 0;
  }
  function saved() { try { return localStorage.getItem(OK_KEY) || ''; } catch (e) { return ''; } }

  window.TryDemo = { open: open, close: function () { close(false); }, isOpen: function () { return !!root; } };
  var btn = document.getElementById('tryDemoBtn');
  var box = document.getElementById('tryDemoCode');
  var inp = document.getElementById('tryDemoInput');
  var err = document.getElementById('tryDemoErr');
  if (btn && box && inp && err) {
    btn.addEventListener('click', function () {
      if (allowed(saved())) { open(btn); return; }
      box.hidden = !box.hidden;
      if (!box.hidden) inp.focus();
    });
    box.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!allowed(inp.value)) { err.hidden = false; inp.select(); return; }
      try { localStorage.setItem(OK_KEY, inp.value); } catch (e2) {}
      inp.value = '';
      box.hidden = true;
      inp.blur();
      open(btn);
    });
    inp.addEventListener('input', function () { err.hidden = true; });
  }
})();
