// ============================================================================
// 📷 מסך נעילה מתמונה: מצלמים את מסך הקוד מטלפון אחר, מסמנים 4 פינות, והאפליקציה מודדת לבד
// את המקשים, העיגולים, הטקסטים והסמלים ובונה מהם מסך שעובד. הכול נעשה בטלפון, התמונה לא נשלחת.
// התוצאה נשמרת ב-config.look.photo (מידות בנקודות CSS על מסך של W x H).
// ============================================================================
const PHOTO_Z = 2; // פיקסלים לכל נקודה בניתוח
const PHOTO_ROLES = { title: 'כותרת', sub: 'שורה שנייה', emer: 'שיחת חירום', del: 'מחיקה', ok: 'אישור', back: 'חזרה / מחיקה', fp: 'טביעת אצבע', none: 'רק מראה' };

function photoActive() {
  return lookActive() && config.look.style === 'photo' && Boolean(config.look.photo);
}

// ---------- יישור: מ-4 פינות למלבן ----------
function photoSolve(P, W, H) {
  const Q = [[0, 0], [W, 0], [W, H], [0, H]];
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = Q[i];
    const [X, Y] = P[i];
    A.push([u, v, 1, 0, 0, 0, -u * X, -v * X], [0, 0, 0, u, v, 1, -u * Y, -v * Y]);
    b.push(X, Y);
  }
  for (let i = 0; i < 8; i++) {
    let p = i;
    for (let j = i; j < 8; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
    [A[i], A[p]] = [A[p], A[i]];
    [b[i], b[p]] = [b[p], b[i]];
    if (Math.abs(A[i][i]) < 1e-9) return null;
    for (let j = 0; j < 8; j++) {
      if (j === i) continue;
      const f = A[j][i] / A[i][i];
      for (let k = i; k < 8; k++) A[j][k] -= f * A[i][k];
      b[j] -= f * b[i];
    }
  }
  return b.map((v, i) => v / A[i][i]);
}

// דוגם אזור מהמסך המיושר (בנקודות) ברזולוציה z
function photoWarp(src, h, x0, y0, w, hh, z) {
  const cw = Math.max(1, Math.round(w * z));
  const ch = Math.max(1, Math.round(hh * z));
  const out = new ImageData(cw, ch);
  const S = src.data;
  const sw = src.width;
  const sh = src.height;
  for (let j = 0; j < ch; j++) {
    const v = y0 + (j + 0.5) / z;
    for (let i = 0; i < cw; i++) {
      const u = x0 + (i + 0.5) / z;
      const d = h[6] * u + h[7] * v + 1;
      const X = Math.min(sw - 1.001, Math.max(0, (h[0] * u + h[1] * v + h[2]) / d));
      const Y = Math.min(sh - 1.001, Math.max(0, (h[3] * u + h[4] * v + h[5]) / d));
      const a = X | 0;
      const e = Y | 0;
      const f = X - a;
      const g = Y - e;
      const k = (e * sw + a) * 4;
      const n = k + sw * 4;
      const q = (j * cw + i) * 4;
      for (let t = 0; t < 3; t++) out.data[q + t] = (S[k + t] * (1 - f) + S[k + 4 + t] * f) * (1 - g) + (S[n + t] * (1 - f) + S[n + 4 + t] * f) * g;
      out.data[q + 3] = 255;
    }
  }
  return out;
}

const photoMedian = (a) => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0);

// ---------- זיהוי: כתמים בהירים (או כהים) ביחס לסביבה הקרובה ----------
function photoBlobs(img, sign) {
  const w = img.width;
  const h = img.height;
  const L = new Float32Array(w * h);
  for (let i = 0; i < L.length; i++) L[i] = img.data[i * 4] * 0.3 + img.data[i * 4 + 1] * 0.59 + img.data[i * 4 + 2] * 0.11;
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = 0; x < w; x++) {
      s += L[y * w + x];
      I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s;
    }
  }
  const R = 14 * PHOTO_Z;
  const D = new Float32Array(w * h);
  const hist = new Uint32Array(256);
  for (let y = 0; y < h; y++) {
    const a = Math.max(0, y - R);
    const b = Math.min(h, y + R + 1);
    for (let x = 0; x < w; x++) {
      const c = Math.max(0, x - R);
      const d = Math.min(w, x + R + 1);
      const m = (I[b * (w + 1) + d] - I[a * (w + 1) + d] - I[b * (w + 1) + c] + I[a * (w + 1) + c]) / ((b - a) * (d - c));
      const v = sign * (L[y * w + x] - m);
      D[y * w + x] = v;
      hist[Math.max(0, Math.min(255, v | 0))]++;
    }
  }
  let P = 255;
  for (let n = 0; P > 0; P--) {
    n += hist[P];
    if (n > L.length * 0.005) break;
  }
  const T = Math.max(9, P * 0.25);
  const seen = new Uint8Array(w * h);
  const blobs = [];
  const st = [];
  for (let s0 = 0; s0 < D.length; s0++) {
    if (seen[s0] || D[s0] < T) continue;
    const px = [];
    st.push(s0);
    seen[s0] = 1;
    let max = 0;
    while (st.length) {
      const p = st.pop();
      px.push(p);
      if (D[p] > max) max = D[p];
      const x = p % w;
      if (x > 0 && !seen[p - 1] && D[p - 1] >= T) { seen[p - 1] = 1; st.push(p - 1); }
      if (x < w - 1 && !seen[p + 1] && D[p + 1] >= T) { seen[p + 1] = 1; st.push(p + 1); }
      if (p >= w && !seen[p - w] && D[p - w] >= T) { seen[p - w] = 1; st.push(p - w); }
      if (p + w < D.length && !seen[p + w] && D[p + w] >= T) { seen[p + w] = 1; st.push(p + w); }
    }
    if (px.length < 5) continue;
    // הקצה האמיתי של אות מטושטשת הוא במחצית העוצמה
    let x0 = 1e9;
    let y0 = 1e9;
    let x1 = -1;
    let y1 = -1;
    let ink = 0;
    for (const p of px) {
      ink += Math.min(1, Math.max(0, D[p]) / (max * 0.9));
      if (D[p] < max * 0.45) continue;
      const x = p % w;
      const y = (p / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const z = PHOTO_Z;
    blobs.push({ x: x0 / z, y: y0 / z, w: (x1 - x0 + 1) / z, h: (y1 - y0 + 1) / z, cx: (x0 + x1 + 1) / 2 / z, cy: (y0 + y1 + 1) / 2 / z, max, ink: ink / z / z });
  }
  return { blobs, L, w, h, P, sign };
}

const photoKeyPos = (n) => (n === 9 ? [1, 3] : [n % 3, Math.floor(n / 3)]); // 0..8 = 1..9 , 9 = 0

function photoDigitLike(b) {
  return b.h >= 13 && b.h <= 44 && b.w >= 4 && b.w <= 38 && b.h / b.w > 0.9 && b.h / b.w < 6;
}

// מחפש 3 עמודות ו-4 שורות (בשורה הרביעית רק ה-0) במרחקים שווים
function photoFindGrid(bl, W, H, hint) {
  const cand = bl.blobs.filter(photoDigitLike);
  let best = null;
  if (hint) best = { s: 10, g: hint };
  else {
    const map = new Float32Array(W * H);
    cand.forEach((b) => {
      for (let y = -8; y <= 8; y++) {
        for (let x = -8; x <= 8; x++) {
          const X = Math.round(b.cx) + x;
          const Y = Math.round(b.cy) + y;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const v = 1 - Math.hypot(x, y) / 9;
          if (v > map[Y * W + X]) map[Y * W + X] = v;
        }
      }
    });
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : map[Math.round(y) * W + Math.round(x)]);
    for (let dx = W * 0.17; dx <= W * 0.37; dx += 3) {
      for (let cx = W / 2 - 15; cx <= W / 2 + 15; cx += 3) {
        for (let dy = 50; dy <= H * 0.14; dy += 3) {
          for (let y0 = H * 0.25; y0 + 3 * dy < H * 0.95; y0 += 3) {
            let s = at(cx, y0 + 3 * dy) + at(cx, y0);
            if (s < 0.5) continue;
            for (let r = 0; r < 3; r++) s += at(cx - dx, y0 + r * dy) + at(cx + dx, y0 + r * dy) + (r ? at(cx, y0 + r * dy) : 0);
            if (!best || s > best.s) best = { s, g: { cx, dx, y0, dy } };
          }
        }
      }
    }
  }
  if (!best) return null;
  // התאמה עדינה + תיקון הטיה קטנה שנשארה מסימון הפינות
  let g = { ...best.g, sx: 0, sy: 0 };
  let hits = [];
  for (let it = 0; it < 3; it++) {
    hits = [];
    for (let n = 0; n < 10; n++) {
      const [c, r] = photoKeyPos(n);
      const X = g.cx + (c - 1) * g.dx + r * g.sx;
      const Y = g.y0 + r * g.dy + (c - 1) * g.sy;
      let m = null;
      cand.forEach((b) => {
        const d = Math.hypot(b.cx - X, b.cy - Y);
        if (d < (hint && !it ? 20 : 11) && (!m || d < m.d)) m = { d, b, c: c - 1, r, n };
      });
      if (m) hits.push(m);
    }
    const mh = photoMedian(hits.map((m) => m.b.h));
    hits = hits.filter((m) => Math.abs(m.b.h - mh) < mh * 0.28);
    if (hits.length < 6) break;
    const fit = (f) => photoFit3(hits.map((m) => [1, m.c, m.r]), hits.map(f));
    const fx = fit((m) => m.b.cx);
    const fy = fit((m) => m.b.cy);
    if (!fx || !fy) break;
    g = { cx: fx[0], dx: fx[1], sx: fx[2], y0: fy[0], sy: fy[1], dy: fy[2] };
  }
  return { g, hits, score: hits.length + best.s / 100 };
}

function photoFit3(A, b) {
  const M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  A.forEach((r, i) => {
    for (let j = 0; j < 3; j++) {
      for (let k = 0; k < 3; k++) M[j][k] += r[j] * r[k];
      M[j][3] += r[j] * b[i];
    }
  });
  for (let i = 0; i < 3; i++) {
    if (Math.abs(M[i][i]) < 1e-9) return null;
    for (let j = 0; j < 3; j++) {
      if (j === i) continue;
      const f = M[j][i] / M[i][i];
      for (let k = i; k < 4; k++) M[j][k] -= f * M[i][k];
    }
  }
  return M.map((r, i) => r[3] / r[i]);
}

// עיגול סביב המקשים: קפיצה בבהירות באותו מרחק מכל עשרת המקשים (הטפט מתבטל בממוצע)
function photoFindCircle(bl, g, digitH, hasLetters, white) {
  const { L, w, h } = bl;
  const at = (x, y) => L[Math.min(h - 1, Math.max(0, Math.round(y * PHOTO_Z))) * w + Math.min(w - 1, Math.max(0, Math.round(x * PHOTO_Z)))];
  const cos = [];
  for (let a = 0; a < 24; a++) cos.push([Math.cos((a * Math.PI) / 12), Math.sin((a * Math.PI) / 12)]);
  const ring = (cx, cy, r) => {
    const v = cos.map(([c, s]) => at(cx + c * r, cy + s * r)).sort((p, q) => p - q);
    let s = 0;
    for (let i = 6; i < 18; i++) s += v[i];
    return s / 12;
  };
  const keys = [];
  for (let n = 0; n < 10; n++) {
    const [c, r] = photoKeyPos(n);
    keys.push([g.cx + (c - 1) * g.dx + r * g.sx, g.y0 + r * g.dy + (c - 1) * g.sy]);
  }
  let best = null;
  const rMax = Math.min(g.dx, g.dy + 6) / 2 + 1;
  for (let oy = hasLetters ? 0 : -3; oy <= (hasLetters ? 14 : 5); oy++) {
    for (let r = Math.max(22, digitH * 0.95); r <= rMax; r += 1) {
      const d = keys.map(([x, y]) => ring(x, y + oy, r - 2) - ring(x, y + oy, r + 2));
      const m = photoMedian(d);
      const same = d.filter((v) => Math.sign(v) === Math.sign(m) && Math.abs(v) > 1).length;
      if (same >= 8 && (!best || Math.abs(m) > Math.abs(best.m))) best = { m, r, oy };
    }
  }
  if (!best || Math.abs(best.m) < 4) return null;
  const inn = photoMedian(keys.map(([x, y]) => ring(x, y + best.oy, best.r - 4)));
  const out = photoMedian(keys.map(([x, y]) => ring(x, y + best.oy, best.r + 4)));
  const mid = photoMedian(keys.map(([x, y]) => Math.max(ring(x, y + best.oy, best.r), ring(x, y + best.oy, best.r - 1))));
  const step = inn - out;
  // למחיקה ולאישור יש לפעמים אותו עיגול ולפעמים אין
  const sides = [-1, 1].map((c) => {
    const x = g.cx + c * g.dx + 3 * g.sx;
    const y = g.y0 + 3 * g.dy + c * g.sy + best.oy;
    return (ring(x, y, best.r - 2) - ring(x, y, best.r + 2)) * Math.sign(best.m) > Math.max(2, Math.abs(best.m) * 0.5);
  });
  return {
    sides,
    r: best.r,
    oy: best.oy,
    dark: step < 0,
    a: Math.min(0.9, Math.max(0, step >= 0 ? step / Math.max(40, white - out) : -step / Math.max(20, out))),
    border: Math.min(0.9, Math.max(0, (mid - Math.max(inn, out)) / 200))
  };
}

// שורת העיגולים של הקוד: לפחות 4 כתמים זהים במרחקים שווים, מעל המקשים
function photoFindDots(blobs, yMax) {
  const c = blobs.filter((b) => b.cy < yMax && b.w >= 4 && b.w <= 24 && b.h >= 4 && b.h <= 24 && b.w / b.h > 0.7 && b.w / b.h < 1.4).sort((a, b) => a.cx - b.cx);
  let best = null;
  c.forEach((a, i) => {
    for (let j = i + 1; j < c.length; j++) {
      const step = c[j].cx - a.cx;
      if (step < a.w * 1.3 || step > 70 || Math.abs(c[j].cy - a.cy) > 3) continue;
      const run = [a, c[j]];
      for (;;) {
        const last = run[run.length - 1];
        const next = c.find((b) => Math.abs(b.cx - last.cx - step) < Math.max(1.8, step * 0.08) && Math.abs(b.cy - last.cy) < 3 && Math.abs(b.w - a.w) < a.w * 0.35);
        if (!next) break;
        run.push(next);
      }
      if (run.length >= 4 && (!best || run.length > best.length)) best = run;
    }
  });
  return best;
}

function photoGroup(blobs) {
  const gs = blobs.map((b) => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h, max: b.max, ink: b.ink, n: 1 }));
  let again = true;
  while (again) {
    again = false;
    for (let i = 0; i < gs.length; i++) {
      for (let j = i + 1; j < gs.length; j++) {
        const a = gs[i];
        const b = gs[j];
        const ha = a.y1 - a.y0;
        const hb = b.y1 - b.y0;
        const big = Math.max(ha, hb);
        const small = Math.min(ha, hb);
        const gap = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1);
        const over = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
        const inside = gap < 0 && over > small * 0.6; // עיניים בתוך פרצוף, נקודה בתוך טבעת
        const line = big < 30 && over > small * 0.5 && gap < (big / small < 2.2 ? big * 0.75 : big * 0.4);
        const dot = big < 26 && small < big * 0.35 && gap < 0 && over > -big * 0.3; // הנקודה של i
        if (!inside && !line && !dot) continue;
        gs[i] = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), max: Math.max(a.max, b.max), ink: a.ink + b.ink, n: a.n + b.n };
        gs.splice(j, 1);
        again = true;
        j--;
      }
    }
  }
  return gs;
}

// הניתוח השלם של מסך מיושר. hint = {cx,dx,y0,dy} כשהמשתמש סימן את המקשים בעצמו
function analyzeLockPhoto(img, W, H, hint) {
  const runs = [1, -1].map((sign) => {
    const bl = photoBlobs(img, sign);
    return { bl, grid: photoFindGrid(bl, W, H, hint) };
  }).filter((r) => r.grid);
  runs.sort((a, b) => b.grid.score - a.grid.score);
  const best = runs[0];
  if (!best || best.grid.hits.length < (hint ? 0 : 8)) return null;
  const { bl, grid } = best;
  const g = grid.g;
  const digitH = photoMedian(grid.hits.map((m) => m.b.h)) || 24;
  const digitMax = photoMedian(grid.hits.map((m) => m.b.max)) || bl.P;
  // כל המדידות עוברות לאותה רשת ישרה, והעמודה האמצעית היא מרכז המסך
  const mid = Math.abs(g.cx - W / 2) < 9 ? W / 2 : g.cx;
  const fixed = bl.blobs.map((b) => {
    const r = (b.cy - g.y0) / g.dy;
    const c = (b.cx - g.cx) / g.dx;
    const dx = mid - g.cx - r * g.sx;
    const dy = -c * g.sy;
    return { ...b, x: b.x + dx, cx: b.cx + dx, y: b.y + dy, cy: b.cy + dy, ox: dx, oy: dy };
  });
  const used = new Set();
  const cell = (b) => {
    const r = Math.round((b.cy - g.y0) / g.dy);
    const c = Math.round((b.cx - mid) / g.dx);
    return { r, c, x: b.cx - mid - c * g.dx, y: b.cy - g.y0 - r * g.dy };
  };
  // אותיות מתחת לספרות
  const letters = [];
  let plus = false;
  fixed.forEach((b, i) => {
    const k = cell(b);
    if (k.r < 0 || k.r > 3 || Math.abs(k.c) > 1 || (k.r === 3 && k.c)) return;
    if (k.y > digitH * 0.5 && k.y < digitH * 0.5 + 22 && b.h <= 13 && b.max > digitMax * 0.3 && Math.abs(k.x) < 24) {
      if (k.r === 3) plus = true;
      else (letters[k.r * 3 + k.c + 1] = letters[k.r * 3 + k.c + 1] || []).push(b);
    }
  });
  const lets = letters.map((a, i) => (a ? { i, cy: photoMedian(a.map((b) => b.cy)), h: photoMedian(a.map((b) => b.h)), max: photoMedian(a.map((b) => b.max)), ink: a.reduce((s, b) => s + b.ink, 0), w: Math.max(...a.map((b) => b.x + b.w)) - Math.min(...a.map((b) => b.x)) } : null)).filter((v) => v && v.i > 0);
  const hasLetters = lets.length >= 5;
  // הלבן של הצילום (הספרות) - ביחס אליו נמדדת בהירות העיגול
  const white = bl.sign < 0 ? 255 : photoMedian(grid.hits.map(({ b }) => {
    let m = 0;
    for (let y = Math.round(b.y * PHOTO_Z); y < (b.y + b.h) * PHOTO_Z; y++) for (let x = Math.round(b.x * PHOTO_Z); x < (b.x + b.w) * PHOTO_Z; x++) m = Math.max(m, bl.L[y * bl.w + x] || 0);
    return m;
  })) || 255;
  const circle = photoFindCircle(bl, g, digitH, hasLetters, white);
  // כל מה שבתוך מקש (וגם המסגרת שלו) שייך למקש
  fixed.forEach((b, i) => {
    const k = cell(b);
    if (k.r < 0 || k.r > 3 || Math.abs(k.c) > 1) return;
    const side = k.r === 3 && k.c !== 0;
    if (!side && Math.abs(k.y) < g.dy * 0.5 && Math.abs(k.x) < g.dx * 0.48) used.add(i);
    // בתאים של המחיקה והאישור נשאר רק הסמל, בלי שברי העיגול שסביבו
    if (side && circle && Math.max(Math.abs(k.x) + b.w / 2, Math.abs(k.y - circle.oy) + b.h / 2) > circle.r * 0.8 && Math.abs(k.x) < circle.r * 1.3 && Math.abs(k.y - circle.oy) < circle.r * 1.3) used.add(i);
  });
  const dotsRun = photoFindDots(fixed, g.y0 - digitH);
  let dots = null;
  if (dotsRun) {
    const y = photoMedian(dotsRun.map((b) => b.cy));
    const size = photoMedian(dotsRun.map((b) => (b.w + b.h) / 2));
    const n = dotsRun.length;
    const cx = (dotsRun[0].cx + dotsRun[n - 1].cx) / 2;
    const step = (dotsRun[n - 1].cx - dotsRun[0].cx) / (n - 1);
    const px = (b, dx, dy) => bl.L[Math.min(bl.h - 1, Math.max(0, Math.round((b.cy - b.oy + dy) * PHOTO_Z))) * bl.w + Math.min(bl.w - 1, Math.max(0, Math.round((b.cx - b.ox + dx) * PHOTO_Z)))];
    // עיגול חלול: האמצע דומה לרקע ולא לקו
    const hollow = photoMedian(dotsRun.map((b) => {
      const q = b.w / 2;
      const edge = Math.max(px(b, q * 0.8, 0), px(b, -q * 0.8, 0), px(b, 0, q * 0.8), px(b, 0, -q * 0.8));
      return bl.sign * (edge - px(b, 0, 0)) > b.max * 0.25 ? 1 : 0;
    }));
    const fill = photoMedian(dotsRun.map((b) => b.ink / (b.w * b.h)));
    dots = { n, y, size, step, cx: Math.abs(cx - W / 2) < 7 ? W / 2 : cx, hollow: Boolean(hollow), line: hollow ? Math.max(1, Math.min(size * 0.3, (size * fill) / Math.PI)) : 0 };
    fixed.forEach((b, i) => {
      if (Math.abs(b.cy - y) < size && b.cx > dotsRun[0].cx - size && b.cx < dotsRun[n - 1].cx + size) used.add(i);
    });
  }
  const rest = fixed.filter((b, i) => !used.has(i) && b.cy > 40 && b.max > digitMax * 0.28 && b.x > 2 && b.x + b.w < W - 2 && b.y + b.h < H - 3 && b.w < W * 0.8 && b.h < 100 && !(b.w > 70 && b.h < 9));
  const items = photoGroup(rest).map((q) => {
    const w = q.x1 - q.x0;
    const h = q.y1 - q.y0;
    const text = (h < 30 && q.n >= 3 && w / h > 1.8) || (h < 26 && h >= 6 && w / h > 2.6);
    const cx = (q.x0 + q.x1) / 2;
    return { kind: text ? 'text' : 'icon', cx: Math.abs(cx - W / 2) < 5 ? W / 2 : cx, cy: (q.y0 + q.y1) / 2, w, h, ink: q.ink / (w * h), tone: q.max > digitMax * 0.76 ? 1 : (q.max / digitMax) * 0.9, max: q.max, px: -((((q.y0 + q.y1) / 2 - g.y0) / g.dy) * g.sx) + mid - g.cx, py: -((cx - mid) / g.dx) * g.sy };
  }).filter((q) => (q.kind === 'text' ? q.w > 16 && q.h >= 6 : q.w >= 9 && q.h >= 9 && q.max > digitMax * 0.45))
    .sort((a, b) => b.max * Math.sqrt(b.w * b.h) - a.max * Math.sqrt(a.w * a.h)).slice(0, 9).sort((a, b) => a.cy - b.cy);
  // ניחוש התפקיד של כל חלק. המשתמש יכול לשנות
  const y4 = g.y0 + 3 * g.dy;
  const top = items.filter((q) => q.kind === 'text' && q.cy < g.y0 - digitH);
  if (top[0]) top[0].role = 'title';
  if (top[1]) top[1].role = 'sub';
  const side = items.filter((q) => Math.abs(q.cy - y4) < g.dy * 0.4 && Math.abs(q.cx - mid) > g.dx * 0.5).sort((a, b) => a.cx - b.cx);
  side.forEach((q) => {
    const c = Math.sign(q.cx - mid);
    if (q.kind === 'icon' && circle && circle.sides[c < 0 ? 0 : 1]) q.disc = c;
  });
  if (side.length === 1) side[0].role = 'del';
  if (side.length >= 2) {
    side[0].role = 'del';
    side[side.length - 1].role = 'ok';
  }
  const low = items.filter((q) => q.cy > y4 && !q.role);
  low.filter((q) => q.kind === 'text').sort((a, b) => (Math.abs(a.cy - b.cy) < 14 ? a.cx - b.cx : a.cy - b.cy)).forEach((q, i) => { q.role = ['emer', 'back'][i] || 'none'; });
  const fp = low.find((q) => q.kind === 'icon' && Math.abs(q.cx - mid) < 20 && q.w > 24);
  if (fp) fp.role = 'fp';
  items.forEach((q) => { q.role = q.role || 'none'; });
  return {
    W, H, sign: bl.sign,
    grid: { cx: mid, dx: g.dx, y0: g.y0, dy: g.dy, found: grid.hits.length },
    digit: { h: digitH, ink: photoMedian(grid.hits.filter((m) => m.n !== 0).map((m) => m.b.ink / (m.b.w * m.b.h))), w: photoMedian(grid.hits.filter((m) => m.n !== 0).map((m) => m.b.w)) },
    letters: hasLetters ? { y: photoMedian(lets.map((v) => v.cy - g.y0 - Math.floor(v.i / 3) * g.dy)), h: photoMedian(lets.map((v) => v.h)), w: photoMedian(lets.map((v) => v.w)), tone: Math.min(1, (photoMedian(lets.map((v) => v.max)) / digitMax) * 1.15), plus } : null,
    circle, dots, items
  };
}

// סמל שאין לו גופן: צורה נקייה בצבע אחד שנגזרת מהתמונה (לא חתיכה מהתמונה עצמה)
function photoIconMask(src, hm, q, sign) {
  const pad = 2;
  const z = 4;
  const im = photoWarp(src, hm, q.cx - q.px - q.w / 2 - pad, q.cy - q.py - q.h / 2 - pad, q.w + pad * 2, q.h + pad * 2, z);
  const n = im.width * im.height;
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = sign * (im.data[i * 4] * 0.3 + im.data[i * 4 + 1] * 0.59 + im.data[i * 4 + 2] * 0.11);
  const edge = [];
  for (let x = 0; x < im.width; x += 2) edge.push(L[x], L[n - 1 - x]);
  for (let y = 0; y < im.height; y += 2) edge.push(L[y * im.width], L[(y + 1) * im.width - 1]);
  const bg = photoMedian(edge);
  const sorted = Array.from(L).sort((a, b) => a - b);
  const peak = Math.max(bg + 12, sorted[Math.floor(n * 0.97)]);
  for (let i = 0; i < n; i++) {
    const t = Math.min(1, Math.max(0, ((L[i] - bg) / (peak - bg) - 0.3) / 0.38));
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = sign > 0 ? 255 : 0;
    im.data[i * 4 + 3] = Math.round(255 * t * t * (3 - 2 * t) * Math.min(1, q.tone + 0.05));
  }
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  c.getContext('2d').putImageData(im, 0, 0);
  return { src: c.toDataURL('image/png'), w: q.w + pad * 2, h: q.h + pad * 2 };
}

// ---------- גופן: איזה גודל ועובי נותנים בדיוק את מה שנמדד ----------
const photoFontCache = {};
const photoFontG = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

function photoFontInfo(text, family, weight) {
  const key = [text, family, weight].join('|');
  if (photoFontCache[key]) return photoFontCache[key];
  const g = photoFontG;
  const font = `${weight} 100px ${family}`;
  g.font = font;
  const m = g.measureText(text);
  const w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  g.canvas.width = Math.min(2400, Math.ceil(w) + 4);
  g.canvas.height = Math.ceil(h) + 4;
  g.font = font;
  g.fillStyle = '#fff';
  g.fillText(text, m.actualBoundingBoxLeft + 2, m.actualBoundingBoxAscent + 2);
  const d = g.getImageData(0, 0, g.canvas.width, g.canvas.height).data;
  let ink = 0;
  for (let i = 3; i < d.length; i += 4) ink += d[i];
  return (photoFontCache[key] = {
    w: w / 100, h: h / 100, ink: ink / 255 / (w * h || 1),
    // כמה מרכז האותיות גבוה ממרכז שורת הטקסט
    up: ((m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) - (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent)) / 200
  });
}

function photoFont(text, m, family, weights) {
  let best = null;
  weights.forEach((wt) => {
    const f = photoFontInfo(text, family, wt);
    if (!(f.h > 0) || !(f.w > 0)) return;
    const byH = m.h / f.h;
    const byW = m.w ? m.w / f.w : byH;
    // כותרת חתוכה (נגללת) צרה מהטקסט המלא, ואז רק הגובה קובע
    const size = Math.abs(byW / byH - 1) < 0.18 ? byW * 0.65 + byH * 0.35 : byH;
    const err = Math.abs((m.inkOf ? m.inkOf(wt) : f.ink) - m.ink + (m.h < 16 ? 0.02 : 0.01)) + Math.abs(byW / byH - 1) * 0.1;
    if (!best || err < best.err) best = { err, size, weight: wt, up: f.up * size };
  });
  return best || { size: m.h * 1.35, weight: 400, up: 0 };
}

function photoFamily(p) {
  if (p.family) return p.family;
  let best = null;
  ['system-ui', 'Roboto, sans-serif'].forEach((f) => {
    const d = ['2', '3', '5', '6', '8', '9'].map((t) => photoFontInfo(t, f, 400));
    const e = Math.abs(photoMedian(d.map((v) => v.w / v.h)) - p.digit.w / p.digit.h);
    if (!best || e < best.e - 0.01) best = { e, f };
  });
  p.family = best.f;
  return best.f;
}

function photoRole(role) {
  return photoActive() ? config.look.photo.items.find((q) => q.role === role) : null;
}

// ---------- המסך עצמו ----------
function buildPhotoCss() {
  const p = config.look.photo;
  const pin = '.phone-container.look-photo.mode-pin-active';
  const fx = (phoneContainer.clientWidth || window.innerWidth) / p.W;
  const fy = (phoneContainer.clientHeight || window.innerHeight) / p.H;
  const k = fx / (config.look.fontScale || 1);
  const n = (v) => Math.round(v * 100) / 100 + 'px';
  const at = (cx, cy, w, h) => `left:${n((cx - w / 2) * fx)};top:${n(cy * fy - (h * fx) / 2)};width:${n(w * fx)};height:${n(h * fx)};`;
  const ink = (a) => (p.sign > 0 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`);
  const fam = photoFamily(p);
  const out = [];
  const put = (sel, css, scope = pin) => out.push(`${scope} ${sel}{${css}}`);
  const text = (q, extra) => {
    const f = photoFont(q.text || 'Abc', q, fam, [300, 400, 500, 700]);
    return { f, css: `font-size:${n(f.size * k)}!important;font-weight:${f.weight};letter-spacing:0;white-space:nowrap;text-align:center;line-height:${n(f.size * 1.4 * fx)};${extra || ''}` };
  };
  put('*', `font-family:${fam}!important`);
  put('.lock-icon', 'opacity:0!important');
  put('#viewPin', 'position:absolute!important;inset:0;display:block;pointer-events:none');
  put('#numericKeypad', 'position:absolute;display:block;inset:0;max-width:none;margin:0');
  // מקשים
  const G = p.grid;
  const c = p.circle;
  const S = c ? c.r * 2 : Math.min(G.dx, G.dy) - 4;
  const oy = c ? c.oy : p.letters ? p.letters.y / 2 : 0;
  put('.key-btn', `position:absolute;pointer-events:auto;display:block;box-shadow:none;border-radius:50%;background:${c && c.a > 0.01 ? (c.dark ? `rgba(0,0,0,${c.a.toFixed(3)})` : `rgba(255,255,255,${c.a.toFixed(3)})`) : 'transparent'};border:${c && c.border > 0.04 ? `1px solid ${ink(c.border.toFixed(2))}` : 'none'}`);
  put('.key-btn.is-pressed', `background:${ink(0.3)}`);
  for (let i = 0; i < 10; i++) {
    const [col, r] = photoKeyPos(i);
    put(`.key-btn[data-digit="${(i + 1) % 10}"]`, at(G.cx + (col - 1) * G.dx, G.y0 + r * G.dy + oy, S, S));
  }
  put('#keypadBackspaceBtn', 'display:none');
  // בלי כפתור אישור בתמונה, קוד בכל אורך עדיין צריך אחד
  put('#keypadOkBtn', `visibility:hidden;color:${ink(1)};${at(G.cx + G.dx, G.y0 + 3 * G.dy + oy, S, S)}`);
  if (!photoRole('ok')) out.push(`${pin}.pin-free #keypadOkBtn{visibility:visible}`);
  const inkOf = (wt) => photoMedian('123456789'.split('').map((t) => photoFontInfo(t, fam, wt).ink));
  const d = photoFont('8', { h: p.digit.h, ink: p.digit.ink, inkOf }, fam, [300, 400, 500, 700]);
  const lh = d.size * 1.2;
  put('.key-number', `position:absolute;left:0;right:0;text-align:center;color:${ink(1)};font-size:${n(d.size * k)};font-weight:${d.weight};line-height:${n(lh * fx)};top:${n((S / 2 - oy - lh / 2 + d.up) * fx)}`);
  if (p.letters) {
    const l = photoFont('ABC', { h: p.letters.h, ink: 0.42 }, fam, [400]);
    const f = photoFontInfo('GHI', fam, 400);
    const space = Math.max(0, Math.min(3, (p.letters.w - f.w * l.size) / 2));
    const h = l.size * 1.3;
    const css = `font-size:${n(l.size * k)};font-weight:400;letter-spacing:${n(space * fx)};text-indent:${n(space * fx)}`;
    put('.key-letters', `position:absolute;left:0;right:0;text-align:center;opacity:1;color:${ink(p.letters.tone.toFixed(2))};line-height:${n(h * fx)};top:${n((S / 2 - oy + p.letters.y - h / 2 + l.up) * fx)};${css}`);
    put('.key-btn[data-digit="0"] .key-letters', 'font-size:0');
    if (p.letters.plus) put('.key-btn[data-digit="0"] .key-letters::after', `content:"+";${css}`);
  } else put('.key-letters', 'display:none');
  // עיגולי הקוד
  const dots = p.dots || { y: G.y0 - G.dy * 0.95, size: 12, step: 28, cx: p.W / 2, hollow: false, line: 0 };
  put('#pinDots', `position:absolute!important;margin:0;min-height:0;gap:${n((dots.step - dots.size) * fx)};${at(dots.cx, dots.y, p.W, dots.size)}`);
  put('.pin-dynamic-dot', `width:${n(dots.size * fx)};height:${n(dots.size * fx)};box-sizing:border-box;box-shadow:none;border:${dots.hollow ? `${n(dots.line * fx)} solid ${ink(0.95)}` : 'none'};background:${dots.hollow ? 'transparent' : ink(0.32)}`);
  put('.pin-dynamic-dot.filled', `background:${ink(1)}`);
  // כותרות
  put('#lockHeaderArea', 'position:absolute!important;inset:0;margin:0;display:block;pointer-events:none');
  put('#titleGroup', 'position:absolute;inset:0');
  const line = (sel, q, extra) => {
    const t = text(q, extra);
    const h = t.f.size * 1.4;
    const cut = photoCut(q, t.f, fam);
    const w = cut ? q.w + 6 : p.W;
    put(sel, `display:block!important;position:absolute;margin:0;max-width:none;overflow:hidden;color:${ink(Math.min(1, q.tone).toFixed(2))};${at(cut ? q.cx : cut === false && Math.abs(q.cx - p.W / 2) > 8 ? q.cx : p.W / 2, q.cy + t.f.up, w, h)}${t.css}`);
    return { t, h };
  };
  const title = photoRole('title');
  const sub = photoRole('sub');
  const ghost = title || { text: 'Wrong PIN', cx: p.W / 2, cy: dots.y - 46, w: 0, h: 13, ink: 0.35, tone: 1 };
  if (title) line('#mainTitle', title);
  else put('#mainTitle', 'display:none!important');
  if (sub) line('#subTitle', sub);
  else put('#subTitle', 'display:none!important');
  const e = text(ghost, `color:${ink(1)};`);
  put('#errorMsg', `position:absolute;left:0;right:0;margin:0;top:${n((ghost.cy + e.f.up) * fy - e.f.size * 0.7 * fx)};${e.css}`);
  // למטה
  const em = photoRole('emer');
  if (em) {
    const t = text({ ...em, text: em.text || ' ' });
    put('#samsungEmergencyBtn', `position:absolute!important;margin:0;padding:0;background:transparent;border:none;box-shadow:none;color:${ink(em.tone.toFixed(2))};${t.css};${at(em.cx, em.cy + t.f.up, em.w + 24, 44)};line-height:${n(44 * fx)}`);
  } else put('#samsungEmergencyBtn', 'display:none!important');
  put('#samsungFooter', 'position:absolute!important;inset:0;margin:0;pointer-events:none');
  put('#samsungBackBtn', 'visibility:hidden');
  const fp = photoRole('fp');
  const lit = pin + ':not(.clock-mode-active)';
  put('#fingerprintContainer', fp ? `display:block!important;position:absolute;margin:0;pointer-events:auto;${at(fp.cx, fp.cy, Math.max(48, fp.w), Math.max(48, fp.h))}` : 'display:none!important', lit);
  put('#fingerprintContainer > *', 'display:none!important', lit);
  put('#photoLayer', 'display:block', lit);
  p.items.forEach((q, i) => {
    if (['title', 'sub', 'emer'].includes(q.role)) return;
    const sel = `.photo-item[data-i="${i}"]`;
    const live = ['del', 'ok', 'back'].includes(q.role);
    if (q.kind === 'icon' && q.disc && c) {
      const x = G.cx + q.disc * G.dx;
      const y = G.y0 + 3 * G.dy + oy;
      put(sel, `${at(x, y, S, S)}border-radius:50%;background-color:${c.dark ? `rgba(0,0,0,${c.a})` : `rgba(255,255,255,${c.a})`};background-size:${n(q.img.w * fx)} ${n(q.img.h * fx)};background-position:${n((S / 2 + q.cx - x - q.img.w / 2) * fx)} ${n((S / 2 + q.cy - y - q.img.h / 2) * fx)}`);
    } else if (q.kind === 'icon') {
      const w = live ? Math.max(56, q.img.w) : q.img.w;
      const h = live ? Math.max(56, q.img.h) : q.img.h;
      put(sel, `${at(q.cx, q.cy, w, h)}background-size:${n(q.img.w * fx)} ${n(q.img.h * fx)};`);
    } else {
      const t = text({ ...q, text: q.text || ' ' });
      put(sel, `color:${ink(q.tone.toFixed(2))};${t.css};${at(q.cx, q.cy + t.f.up, q.w + 24, 44)};line-height:${n(44 * fx)}`);
    }
    if (q.role === 'fp') {
      const a = lookAdj('fp');
      if (a.hide) put(sel, 'visibility:hidden');
      put(sel, `translate:0 ${Number(a.y) || 0}px;scale:${(Number(a.s) || 100) / 100}`);
    }
  });
  return out.join('\n');
}

// האם הטקסט המלא ארוך ממה שנראה בתמונה (כותרת שנגללת הצידה)
function photoCut(q, f, fam) {
  if (!q.text) return false;
  return photoFontInfo(q.text, fam, f.weight).w * f.size > q.w * 1.18;
}

function syncPhotoLayer() {
  let layer = document.getElementById('photoLayer');
  if (!photoActive()) {
    if (layer) layer.remove();
    return;
  }
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'photoLayer';
    phoneContainer.appendChild(layer);
  }
  const p = config.look.photo;
  if (layer.photoFor === p && layer.childElementCount) return;
  layer.photoFor = p;
  layer.innerHTML = '';
  p.items.forEach((q, i) => {
    if (['title', 'sub', 'emer'].includes(q.role) || (q.kind === 'text' && !q.text)) return;
    const live = ['del', 'ok', 'back'].includes(q.role);
    const el = document.createElement(live ? 'button' : 'div');
    if (live) el.type = 'button';
    el.className = 'photo-item' + (live ? ' live' : '');
    el.dataset.i = i;
    el.dataset.role = q.role;
    if (q.kind === 'icon') el.style.backgroundImage = `url(${q.img.src})`;
    else el.textContent = q.text;
    if (live) {
      el.addEventListener('click', () => {
        if (q.role === 'ok') keypadOkBtn.click();
        else if (q.role === 'del' || (passwordInput && passwordInput.value)) keypadBackspaceBtn.click();
        else if (samsungBackBtn) samsungBackBtn.click();
      });
    }
    layer.appendChild(el);
  });
}

// "חזרה" הופך ל"מחיקה" אחרי הספרה הראשונה, כמו בטלפון
function syncPhotoBack(typed) {
  const el = document.querySelector('.photo-item[data-role="back"]');
  if (!el || !photoActive()) return;
  const q = config.look.photo.items[el.dataset.i];
  if (q.kind !== 'text') return;
  const low = q.text.trim().toLowerCase();
  const del = { back: q.text === q.text.toUpperCase() ? 'DELETE' : 'Delete', cancel: 'Delete', 'חזרה': 'מחיקה', 'חזור': 'מחיקה', 'הקודם': 'מחיקה', 'ביטול': 'מחיקה' }[low];
  el.textContent = typed && del ? del : q.text;
}

// ============================================================================
// האשף: תמונה -> פינות -> בדיקת המקשים -> מה כתוב -> תוצאה
// ============================================================================
let photoJob = null;

function photoEl(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  if (tag === 'button') el.type = 'button';
  return el;
}

function openPhotoWizard(file) {
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    URL.revokeObjectURL(url);
    const f = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * f);
    c.height = Math.round(img.naturalHeight * f);
    c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height);
    startPhotoJob(c);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    document.getElementById('lookStatus').textContent = 'התמונה לא נפתחה. נסה תמונה אחרת.';
  };
  img.src = url;
}

function startPhotoJob(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  photoJob = {
    canvas,
    W: phoneContainer.clientWidth || window.innerWidth,
    H: phoneContainer.clientHeight || window.innerHeight,
    corners: [[w * 0.2, h * 0.12], [w * 0.8, h * 0.12], [w * 0.8, h * 0.88], [w * 0.2, h * 0.88]]
  };
  let box = document.getElementById('photoWizard');
  if (box) box.remove();
  box = photoEl('div', 'photo-wizard');
  box.id = 'photoWizard';
  document.body.appendChild(box);
  photoStepCorners();
}

function closePhotoWizard() {
  const box = document.getElementById('photoWizard');
  if (box) box.remove();
}

function photoFrame(title, sub) {
  const box = document.getElementById('photoWizard');
  box.innerHTML = '';
  const head = photoEl('div', 'pw-head');
  head.append(photoEl('b', '', title), photoEl('span', '', sub));
  const stage = photoEl('div', 'pw-stage');
  const foot = photoEl('div', 'pw-foot');
  box.append(head, stage, foot);
  const btn = (label, cls, fn) => {
    const b = photoEl('button', cls, label);
    b.addEventListener('click', fn);
    foot.appendChild(b);
    return b;
  };
  return { box, head, stage, foot, btn };
}

function photoStepCorners() {
  const J = photoJob;
  const ui = photoFrame('1. סמן את פינות המסך', 'גרור כל עיגול לפינה של המסך עצמו, לא של הכיסוי. אם הפינה עגולה, שים אותו איפה ששני הקצוות היו נפגשים.');
  ui.btn('ביטול', 'pw-side', closePhotoWizard);
  ui.btn('המשך', 'pw-main', () => {
    const h = photoSolve(J.corners, J.W, J.H);
    if (!h) return;
    J.h = h;
    J.src = J.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, J.canvas.width, J.canvas.height);
    J.flat = photoWarp(J.src, h, 0, 0, J.W, J.H, PHOTO_Z);
    J.res = analyzeLockPhoto(J.flat, J.W, J.H);
    if (J.res) photoStepCheck();
    else photoStepTaps();
  });
  const st = ui.stage;
  const r = st.getBoundingClientRect();
  const s = Math.min((r.width - 24) / J.canvas.width, (r.height - 24) / J.canvas.height);
  const ox = (r.width - J.canvas.width * s) / 2;
  const oy = (r.height - J.canvas.height * s) / 2;
  const view = J.canvas;
  view.className = 'pw-photo';
  view.style.cssText = `left:${ox}px;top:${oy}px;width:${J.canvas.width * s}px;height:${J.canvas.height * s}px`;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'pw-lines');
  const poly = document.createElementNS(NS, 'polygon');
  svg.appendChild(poly);
  const loupe = photoEl('canvas', 'pw-loupe');
  loupe.width = loupe.height = 260;
  st.append(view, svg, loupe);
  const draw = () => poly.setAttribute('points', J.corners.map(([x, y]) => `${ox + x * s},${oy + y * s}`).join(' '));
  const zoom = (i) => {
    const [x, y] = J.corners[i];
    const g = loupe.getContext('2d');
    const half = 26 / s;
    g.fillStyle = '#000';
    g.fillRect(0, 0, 260, 260);
    g.drawImage(view, x - half, y - half, half * 2, half * 2, 0, 0, 260, 260);
    g.strokeStyle = '#22d3ee';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(130, 0);
    g.lineTo(130, 260);
    g.moveTo(0, 130);
    g.lineTo(260, 130);
    g.stroke();
    loupe.style.display = 'block';
    loupe.classList.toggle('right', ox + x * s < r.width / 2);
  };
  J.corners.forEach((c, i) => {
    const dot = photoEl('div', 'pw-corner');
    dot.dataset.c = i;
    const place = () => {
      dot.style.left = ox + J.corners[i][0] * s + 'px';
      dot.style.top = oy + J.corners[i][1] * s + 'px';
      draw();
    };
    let from = null;
    dot.addEventListener('pointerdown', (e) => {
      from = [e.clientX, e.clientY, ...J.corners[i]];
      try {
        dot.setPointerCapture(e.pointerId);
      } catch (err) {}
      zoom(i);
    });
    dot.addEventListener('pointermove', (e) => {
      if (!from) return;
      J.corners[i] = [Math.min(view.width, Math.max(0, from[2] + (e.clientX - from[0]) / s)), Math.min(view.height, Math.max(0, from[3] + (e.clientY - from[1]) / s))];
      place();
      zoom(i);
    });
    ['pointerup', 'pointercancel'].forEach((n) => dot.addEventListener(n, () => {
      from = null;
      loupe.style.display = 'none';
    }));
    st.appendChild(dot);
    place();
  });
}

function photoFlatCanvas() {
  const c = document.createElement('canvas');
  c.width = photoJob.flat.width;
  c.height = photoJob.flat.height;
  c.getContext('2d').putImageData(photoJob.flat, 0, 0);
  return c;
}

function photoFlatView(stage) {
  const J = photoJob;
  const r = stage.getBoundingClientRect();
  const s = Math.min((r.width - 16) / J.W, (r.height - 16) / J.H);
  const wrap = photoEl('div', 'pw-flat');
  wrap.style.width = J.W * s + 'px';
  wrap.style.height = J.H * s + 'px';
  wrap.appendChild(photoFlatCanvas());
  stage.appendChild(wrap);
  return { wrap, s };
}

function photoStepCheck() {
  const J = photoJob;
  const ui = photoFrame('2. זה נכון?', 'כל עיגול ירוק צריך לשבת על המקש שלו.');
  const { wrap, s } = photoFlatView(ui.stage);
  const G = J.res.grid;
  for (let i = 0; i < 10; i++) {
    const [c, r] = photoKeyPos(i);
    const m = photoEl('div', 'pw-key');
    const R = J.res.circle ? J.res.circle.r : 24;
    m.style.cssText = `left:${(G.cx + (c - 1) * G.dx) * s}px;top:${(G.y0 + r * G.dy + (J.res.circle ? J.res.circle.oy : 5)) * s}px;width:${R * 2 * s}px;height:${R * 2 * s}px`;
    wrap.appendChild(m);
  }
  ui.btn('חזרה', 'pw-side', photoStepCorners);
  ui.btn('לא, אסמן לבד', 'pw-side', photoStepTaps);
  ui.btn('כן, המשך', 'pw-main', photoStepItems);
}

// כשהזיהוי האוטומטי נכשל: שלוש נגיעות (1, 3, 0) מספיקות לכל המקשים
function photoStepTaps() {
  const J = photoJob;
  const names = ['1', '3', '0'];
  const taps = [];
  const ui = photoFrame('2. סמן את המקשים', '');
  const say = () => {
    ui.head.lastChild.textContent = `לחץ בתמונה בדיוק על הספרה ${names[taps.length]}`;
  };
  say();
  ui.btn('חזרה', 'pw-side', photoStepCorners);
  const { wrap, s } = photoFlatView(ui.stage);
  wrap.addEventListener('click', (e) => {
    if (taps.length > 2) return;
    const r = wrap.getBoundingClientRect();
    taps.push([(e.clientX - r.left) / s, (e.clientY - r.top) / s]);
    const m = photoEl('div', 'pw-key');
    m.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;width:26px;height:26px`;
    wrap.appendChild(m);
    if (taps.length < 3) return say();
    const y0 = (taps[0][1] + taps[1][1]) / 2;
    const hint = { cx: (taps[0][0] + taps[1][0]) / 2, dx: Math.abs(taps[1][0] - taps[0][0]) / 2, y0, dy: (taps[2][1] - y0) / 3 };
    J.res = hint.dx > 40 && hint.dy > 35 ? analyzeLockPhoto(J.flat, J.W, J.H, hint) : null;
    if (J.res) photoStepCheck();
    else {
      photoStepTaps();
      document.querySelector('#photoWizard .pw-head span').textContent = 'הסימון לא הסתדר. לחץ שוב בדיוק על הספרה 1';
    }
  });
}

function photoStepItems() {
  const J = photoJob;
  const ui = photoFrame('3. מה כתוב במסך?', 'כתוב בדיוק מה שרואים בכל תמונה קטנה. ✕ מוחק משהו שלא שייך למסך.');
  const list = photoEl('div', 'pw-list');
  ui.stage.classList.add('scroll');
  ui.stage.appendChild(list);
  let d = null;
  try {
    d = hasNativeLook() ? JSON.parse(window.AndroidNative.readDeviceLook(false)) : null;
  } catch (e) {}
  const s = (d && d.strings) || {};
  const guess = { title: s.pin || '', emer: s.emergency || '' };
  J.res.items.forEach((q) => {
    const row = photoEl('div', 'pw-item');
    const pad = 5;
    const crop = photoWarp(J.src, J.h, q.cx - q.px - q.w / 2 - pad, q.cy - q.py - q.h / 2 - pad, q.w + pad * 2, q.h + pad * 2, 2.5);
    const c = photoEl('canvas');
    c.width = crop.width;
    c.height = crop.height;
    c.getContext('2d').putImageData(crop, 0, 0);
    const side = photoEl('div', 'pw-crop');
    side.appendChild(c);
    const x = photoEl('button', 'pw-x', '✕');
    x.setAttribute('aria-label', 'מחק');
    x.addEventListener('click', () => {
      q.gone = true;
      row.remove();
    });
    const form = photoEl('div', 'pw-form');
    if (q.kind === 'text') {
      const t = photoEl('input', 'look-text');
      t.type = 'text';
      t.maxLength = 90;
      t.dir = 'auto';
      t.placeholder = 'מה כתוב כאן?';
      t.value = q.text !== undefined ? q.text : guess[q.role] || '';
      q.text = t.value;
      t.addEventListener('input', () => {
        q.text = t.value;
        t.classList.remove('miss');
      });
      form.appendChild(t);
    }
    const sel = photoEl('select', 'pw-role');
    Object.keys(PHOTO_ROLES).filter((k) => q.kind === 'text' || !['title', 'sub', 'emer'].includes(k)).forEach((k) => {
      const o = photoEl('option', '', PHOTO_ROLES[k]);
      o.value = k;
      o.selected = q.role === k;
      sel.appendChild(o);
    });
    sel.addEventListener('change', () => { q.role = sel.value; });
    form.appendChild(sel);
    row.append(side, form, x);
    list.appendChild(row);
  });
  const add = (label, el) => {
    const row = photoEl('label', 'pw-field', label);
    row.appendChild(el);
    list.appendChild(row);
  };
  const wrong = photoEl('input', 'look-text');
  wrong.type = 'text';
  wrong.maxLength = 60;
  wrong.dir = 'auto';
  wrong.id = 'pwWrong';
  wrong.value = J.wrong !== undefined ? J.wrong : s.wrongPin || 'קוד PIN שגוי';
  add('מה כתוב כשטועים בקוד?', wrong);
  const len = photoEl('select', 'pw-role');
  len.id = 'pwLen';
  const n = J.res.dots ? J.res.dots.n : 0;
  Array.from(new Set([4, 6, 8, n].filter((v) => v >= 4 && v <= 12))).sort((a, b) => a - b).concat(0).forEach((v) => {
    const o = photoEl('option', '', v ? `${v} ספרות` : 'כל אורך, עם אישור');
    o.value = v;
    o.selected = v === (n || (J.res.items.some((q) => q.role === 'ok') ? 0 : 4));
    len.appendChild(o);
  });
  add('כמה ספרות בקוד?', len);
  ui.btn('חזרה', 'pw-side', () => {
    J.wrong = wrong.value;
    photoStepCheck();
  });
  ui.btn('בנה את המסך', 'pw-main', () => {
    const empty = Array.from(list.querySelectorAll('.pw-item .look-text')).filter((t) => !t.value.trim());
    if (empty.length) {
      empty.forEach((t) => t.classList.add('miss'));
      empty[0].scrollIntoView({ block: 'center' });
      ui.head.lastChild.textContent = 'חסר טקסט. כתוב מה רואים בתמונה הקטנה, או לחץ ✕ אם זה לא שייך.';
      return;
    }
    photoFinish(wrong.value.trim(), Number(len.value));
  });
}

function photoFinish(wrong, len) {
  const J = photoJob;
  const res = J.res;
  const items = res.items.filter((q) => !q.gone);
  // לכל תפקיד יש רק חלק אחד
  const taken = {};
  items.forEach((q) => {
    if (q.role !== 'none' && taken[q.role]) q.role = 'none';
    taken[q.role] = true;
  });
  const r2 = (v) => Math.round(v * 100) / 100;
  const photo = JSON.parse(JSON.stringify({ ...res, items: [] }, (k, v) => (typeof v === 'number' ? r2(v) : v)));
  photo.items = items.map((q) => {
    const o = { kind: q.kind, role: q.role, cx: r2(q.cx), cy: r2(q.cy), w: r2(q.w), h: r2(q.h), ink: r2(q.ink), tone: r2(q.tone) };
    if (q.disc) o.disc = q.disc;
    if (q.kind === 'icon') o.img = photoIconMask(J.src, J.h, q, res.sign);
    else o.text = q.text.trim();
    return o;
  });
  photo.wrong = wrong;
  const by = (role) => (photo.items.find((q) => q.role === role) || {}).text || '';
  trackEvent('look_photo');
  config.osTheme = 'samsung'; // = משפחת האנדרואיד
  config.look = { on: true, style: 'photo', adj: {}, wrong: {}, photo, texts: { pin: { title: by('title'), sub: by('sub') }, emer: by('emer') } };
  config.unlockMode = 'pin';
  config.pinLength = len;
  const shot = photoFlatCanvas();
  closePhotoWizard();
  photoJob = null;
  openLookMatcher(true);
  photoCompare(shot);
}

// לחיצה ארוכה על הכפתור מראה את התמונה האמיתית מעל המסך, לבדיקת ההבדל
function photoCompare(shot) {
  const old = document.getElementById('photoPeek');
  if (old) old.remove();
  const b = photoEl('button', 'look-reset', '👁 החזק: התמונה');
  b.id = 'photoPeek';
  shot.className = 'photo-shot';
  const show = (on) => {
    if (on) document.getElementById('lookMatcher').prepend(shot);
    else shot.remove();
  };
  b.addEventListener('pointerdown', () => show(true));
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => b.addEventListener(n, () => show(false)));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  document.getElementById('lookDoneBtn').before(b);
}

(function initPhotoLook() {
  const btn = document.getElementById('lookPhotoBtn');
  const input = document.getElementById('lookPhotoInput');
  if (!btn || !input) return;
  btn.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    if (input.files && input.files[0]) openPhotoWizard(input.files[0]);
    input.value = '';
  });
})();
