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

const PHOTO_BLUR = 0.32; // מתחת לזה הצילום מרוח מדי כדי לסמוך על המיקומים
const photoMedian = (a) => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0);

// ---------- זיהוי: כתמים בהירים (או כהים) ביחס לסביבה הקרובה ----------
function photoBlobs(img, sign, z = PHOTO_Z, cut = 0.25) {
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
  const R = 14 * z;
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
  const T = Math.max(9, P * cut);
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

// נקודות על קו המתאר של מקש: עיגול, ריבוע מעוגל או קפסולה (a,b חצאי רוחב וגובה, ro רדיוס הפינה)
function photoOutline(a, b, ro, d) {
  const r = Math.max(0.5, ro + d);
  const x = a + d - r;
  const y = b + d - r;
  const p = [];
  for (let q = 0; q < 4; q++) {
    const sx = q === 0 || q === 3 ? 1 : -1;
    const sy = q < 2 ? 1 : -1;
    for (let i = 0; i < 5; i++) {
      const t = ((i + 0.5) / 5) * (Math.PI / 2);
      p.push([sx * (x + r * Math.cos(t)), sy * (y + r * Math.sin(t))]);
    }
  }
  for (let i = -1; i <= 1; i++) {
    if (y > 2) p.push([a + d, i * y * 0.8], [-a - d, i * y * 0.8]);
    if (x > 2) p.push([i * x * 0.8, b + d], [i * x * 0.8, -b - d]);
  }
  return p;
}

// מקשים שאינם עגולים: ממצעים את עשרת המקשים (הטפט מתבטל) ומחפשים את הצורה עם הקפיצה הכי ברורה
function photoFindShape(at, keys, g, digitH, hasLetters, circle) {
  const R = 58;
  const N = R * 2 + 1;
  const P = new Float32Array(N * N);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) P[(y + R) * N + x + R] = keys.reduce((s, k) => s + at(k[0] + x, k[1] + y), 0) / keys.length;
  const v = (x, y) => P[Math.min(N - 1, Math.max(0, Math.round(y) + R)) * N + Math.min(N - 1, Math.max(0, Math.round(x) + R))];
  const score = (a, b, ro, oy) => {
    const i = photoOutline(a, b, ro, -2);
    const o = photoOutline(a, b, ro, 2);
    let s = 0;
    let q = 0;
    for (let k = 0; k < i.length; k++) {
      const d = v(i[k][0], i[k][1] + oy) - v(o[k][0], o[k][1] + oy);
      s += d;
      q += d * d;
    }
    s /= i.length;
    return { m: s, s: Math.abs(s) - 0.5 * Math.sqrt(Math.max(0, q / i.length - s * s)) };
  };
  const aMax = Math.min(54, g.dx / 2 + 1);
  const bMax = Math.min(54, g.dy / 2 + 1);
  let best = null;
  let round = null;
  const look = (a, b, f, oy) => {
    const ro = Math.min(a, b) * f;
    const q = score(a, b, ro, oy);
    const r = { ...q, a, b, ro, f, oy };
    if (!best || q.s > best.s) best = r;
    if (a === b && f === 1 && (!round || q.s > round.s)) round = r;
  };
  const [o1, o2] = hasLetters ? [0, 14] : [-3, 5];
  // מקש שאינו עגול ממלא חלק ניכר מהתא. צורה קטנה שצמודה לספרה היא ההילה של הספרה
  const a0 = Math.max(26, Math.round(g.dx * 0.32));
  const b0 = Math.max(22, Math.round(g.dy * 0.33));
  for (let oy = o1; oy <= o2; oy += 2) for (let a = a0; a <= aMax; a += 2) for (let b = b0; b <= bMax; b += 2) if (a >= b - 2) [0.2, 0.45, 0.7, 1].forEach((f) => look(a, b, f, oy));
  if (!best) return null;
  const c = best;
  for (let oy = c.oy - 1; oy <= c.oy + 1; oy++) for (let a = c.a - 1; a <= c.a + 1; a++) for (let b = c.b - 1; b <= c.b + 1; b++) [-0.15, 0, 0.15].forEach((e) => look(a, b, Math.min(1, Math.max(0.1, c.f + e)), oy));
  if (Math.abs(best.a - best.b) <= 3 && best.f > 0.8) return null;
  if (circle && best.s < 1.2 * Math.max(round ? round.s : 0, Math.abs(circle.m) * 0.75)) return null;
  if (best.s < 4 || best.a <= a0 || best.b <= b0) return null;
  // חייב להופיע כמעט בכל מקש, אחרת זה הטפט
  const i = photoOutline(best.a, best.b, best.ro, -2);
  const o = photoOutline(best.a, best.b, best.ro, 2);
  const same = keys.filter(([x, y]) => {
    let s = 0;
    for (let k = 0; k < i.length; k++) s += at(x + i[k][0], y + i[k][1] + best.oy) - at(x + o[k][0], y + o[k][1] + best.oy);
    return Math.sign(s) === Math.sign(best.m) && Math.abs(s / i.length) > 1.5;
  }).length;
  return same >= 8 ? best : null;
}

// צבעים אמיתיים, ביחס ללבן של הספרות. גוון חלש הוא של המצלמה ולא של המסך
function photoTint(rgb, dark) {
  const hi = Math.max(...rgb);
  const lo = Math.min(...rgb);
  if (dark) return hi - lo > 45 ? rgb.map(Math.round) : null;
  if (hi <= 0 || 1 - lo / hi < 0.27) return null; // גוון חלש הוא של המצלמה או של מגן המסך
  return rgb.map((v) => Math.round((v / hi) * 255));
}

function photoInkColor(img, x0, y0, w, h, sign) {
  const z = PHOTO_Z;
  const px = [];
  for (let y = Math.max(0, Math.round(y0 * z)); y < Math.min(img.height, (y0 + h) * z); y++) {
    for (let x = Math.max(0, Math.round(x0 * z)); x < Math.min(img.width, (x0 + w) * z); x++) {
      const i = (y * img.width + x) * 4;
      px.push([sign * (img.data[i] * 0.3 + img.data[i + 1] * 0.59 + img.data[i + 2] * 0.11), img.data[i], img.data[i + 1], img.data[i + 2]]);
    }
  }
  px.sort((a, b) => b[0] - a[0]);
  const top = px.slice(0, Math.max(4, Math.round(px.length * 0.06)));
  return [1, 2, 3].map((t) => top.reduce((s, p) => s + p[t], 0) / top.length);
}

function photoColors(img, res, hits, keys) {
  const dig = hits.map(({ b }) => photoInkColor(img, b.x, b.y, b.w, b.h, res.sign));
  const raw = [0, 1, 2].map((t) => photoMedian(dig.map((d) => d[t])));
  res.color = photoTint(raw, res.sign < 0);
  res.raw = raw;
  res.items.forEach((q) => {
    const c = photoInkColor(img, q.cx - q.px - q.w / 2, q.cy - q.py - q.h / 2, q.w, q.h, res.sign);
    // לבן אמיתי = הספרות, אלא אם הן עצמן צבועות
    const rel = res.sign > 0 && !res.color ? c.map((v, t) => (v / Math.max(60, raw[t])) * 255) : c;
    const own = photoTint(rel, res.sign < 0);
    const far = own && (!res.color || own.some((v, t) => Math.abs(v - res.color[t]) > 45));
    if (far) q.color = own;
    else if (!own && res.color) q.color = res.sign > 0 ? [255, 255, 255] : [0, 0, 0];
  });
  const c = res.circle;
  if (!c) return;
  const z = PHOTO_Z;
  const mean = (x, y, d) => {
    const pts = photoOutline(c.rx, c.ry, c.ro, d).map(([a, b]) => (Math.min(img.height - 1, Math.max(0, Math.round((y + c.oy + b) * z))) * img.width + Math.min(img.width - 1, Math.max(0, Math.round((x + a) * z)))) * 4);
    return [0, 1, 2].map((t) => photoMedian(pts.map((i) => img.data[i + t])));
  };
  const inn = keys.map(([x, y]) => mean(x, y, -4));
  const out = keys.map(([x, y]) => mean(x, y, 4));
  const avg = (a, t) => a.reduce((s, v) => s + v[t], 0) / a.length;
  let cov = 0;
  let vr = 0;
  for (let t = 0; t < 3; t++) {
    const a = avg(inn, t);
    const b = avg(out, t);
    keys.forEach((k, i) => {
      cov += (inn[i][t] - a) * (out[i][t] - b);
      vr += (out[i][t] - b) ** 2;
    });
  }
  const spread = Math.sqrt(vr / keys.length / 3);
  const pass = vr ? Math.min(1, Math.max(0, cov / vr)) : 1; // כמה מהטפט עובר דרך המקש
  const white = res.sign > 0 && !res.color ? raw : [255, 255, 255].map(() => Math.max(150, ...raw));
  const step = [0, 1, 2].map((t) => (avg(inn, t) - avg(out, t)) / white[t]);
  const big = Math.max(...step.map(Math.abs));
  const tinted = big > 0.05 && (Math.max(...step) - Math.min(...step)) / big > 0.4;
  c.pass = pass;
  c.spread = spread;
  if ((spread > 8 && pass < 0.35) || (tinted && (spread < 8 || pass < 0.6))) c.solid = [0, 1, 2].map((t) => avg(inn, t));
  else if (tinted) {
    // זכוכית צבעונית: רקע חלקי בצבע שמסביר את ההפרש
    const a = Math.max(0.12, 1 - pass);
    c.glass = [0, 1, 2].map((t) => Math.round(Math.min(255, Math.max(0, ((avg(inn, t) - (1 - a) * avg(out, t)) / a / white[t]) * 255))));
    c.a = a;
  }
}

// מקשים עם צבע משלהם (מחיקה ואישור בפיקסל) וכפתור חירום שיושב בתוך "גלולה"
function photoButtons(img, res, g, mid) {
  const z = PHOTO_Z;
  const px = (x, y) => {
    const i = (Math.min(img.height - 1, Math.max(0, Math.round(y * z))) * img.width + Math.min(img.width - 1, Math.max(0, Math.round(x * z)))) * 4;
    return [img.data[i], img.data[i + 1], img.data[i + 2]];
  };
  const mean = (pts) => [0, 1, 2].map((t) => photoMedian(pts.map((p) => p[t])));
  const far = (a, b) => Math.max(...a.map((v, t) => Math.abs(v - b[t])));
  const lum = (a) => a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11;
  // ממוצע קטן מעלים את הגרעיניות של המצלמה
  const soft = (x, y) => {
    const v = [px(x, y), px(x + 0.5, y), px(x - 0.5, y), px(x, y + 0.5), px(x, y - 0.5)];
    return [0, 1, 2].map((t) => (v[0][t] * 2 + v[1][t] + v[2][t] + v[3][t] + v[4][t]) / 6);
  };
  // מה מצויר על רקע אחיד: הצבע שלו והמלבן שהוא תופס
  const drawn = (x0, y0, x1, y1, fill, inside) => {
    const all = [];
    for (let y = y0; y <= y1; y += 0.5) for (let x = x0; x <= x1; x += 0.5) if (!inside || inside(x, y)) { const c = soft(x, y); all.push({ x, y, c, d: far(c, fill) }); }
    all.sort((a, b) => b.d - a.d);
    const top = all.slice(0, Math.max(6, (all.length * 0.02) | 0));
    if (!top.length || top[top.length >> 1].d < 45) return null;
    const ink = mean(top.map((p) => p.c));
    const way = lum(ink) > lum(fill) ? 1 : -1;
    const on = all.filter((p) => p.d > top[top.length >> 1].d * 0.45 && (lum(p.c) - lum(fill)) * way > 0);
    on.splice(0, on.length, ...on.filter((p) => on.filter((o) => Math.abs(o.x - p.x) < 1.1 && Math.abs(o.y - p.y) < 1.1).length > 3));
    if (!on.length) return null;
    const xs = on.map((p) => p.x).sort((a, b) => a - b);
    const ys = on.map((p) => p.y).sort((a, b) => a - b);
    const cut = Math.floor(on.length * 0.004);
    return { ink: ink.map(Math.round), x0: xs[cut], x1: xs[xs.length - 1 - cut], y0: ys[cut], y1: ys[ys.length - 1 - cut], fill: on.length / 4, sign: lum(ink) > lum(fill) ? 1 : -1 };
  };
  const c = res.circle;
  if (c) {
    const ring = (x, y, d) => mean(photoOutline(c.rx, c.ry, c.ro, d).map(([a, b]) => px(x + a, y + b)));
    const zero = ring(g.cx + 3 * g.sx, g.y0 + 3 * g.dy + c.oy, -4);
    [-1, 1].forEach((s) => {
      const x = g.cx + s * g.dx + 3 * g.sx;
      const y = g.y0 + 3 * g.dy + s * g.sy + c.oy;
      const fill = ring(x, y, -4);
      if (far(fill, ring(x, y, 5)) < 12 || far(fill, zero) < 24) return;
      const m = Math.min(c.rx, c.ry) * 0.66;
      const q = drawn(x - m, y - m, x + m, y + m, fill, (a, b) => Math.hypot(a - x, b - y) < m);
      if (!q) return;
      const fx = mid + s * g.dx - x;
      const fy = g.y0 + 3 * g.dy + c.oy - y;
      const role = s < 0 ? 'del' : 'ok';
      res.items = res.items.filter((i) => i.role !== role && !(Math.abs(i.cx - x - fx) < c.rx && Math.abs(i.cy - y - fy) < c.ry));
      res.items.push({ kind: 'icon', role, disc: s, cx: (q.x0 + q.x1) / 2 + fx, cy: (q.y0 + q.y1) / 2 + fy, w: q.x1 - q.x0 + 1, h: q.y1 - q.y0 + 1, ink: 0.4, tone: 1, px: fx, py: fy, color: q.ink, sign: q.sign, fill: fill.map(Math.round) });
    });
  }
  // הגלולה: מהכיתוב החוצה, עד שהצבע קופץ לאותו מרחק למעלה ולמטה, ימינה ושמאלה
  const y4 = g.y0 + 3.4 * g.dy;
  const low = res.items.filter((q) => q.cy > y4 && Math.abs(q.cx - mid) < 24);
  const slab = low.find((q) => q.kind === 'icon' && q.w > 52 && q.w < 220 && q.h > 22 && q.h < 50 && q.w / q.h > 1.7);
  if (slab) {
    const x = slab.cx - slab.px;
    const y = slab.cy - slab.py;
    const fill = mean([-0.36, 0.36].flatMap((v) => [-0.2, 0, 0.2].map((u) => px(x + u * slab.w, y + v * slab.h))));
    const q = drawn(x - slab.w * 0.42, y - slab.h * 0.36, x + slab.w * 0.42, y + slab.h * 0.36, fill, (a, b) => Math.hypot(Math.max(0, Math.abs(a - x) - (slab.w - slab.h) / 2), b - y) < slab.h / 2 - 4);
    if (q) {
      const pill = { w: slab.w, h: slab.h, cx: slab.cx, cy: slab.cy, css: `rgb(${fill.map(Math.round).join(',')})` };
      Object.assign(slab, { kind: 'text', role: 'emer', pill, cx: Math.abs((q.x0 + q.x1) / 2 - x) < 4 ? slab.cx : (q.x0 + q.x1) / 2 + slab.px, cy: (q.y0 + q.y1) / 2 + slab.py, w: q.x1 - q.x0 + 1, h: q.y1 - q.y0 + 1, ink: q.fill / ((q.x1 - q.x0 + 1) * (q.y1 - q.y0 + 1)), tone: 1, color: q.ink, sign: q.sign });
    }
    return;
  }
  let word = low.find((q) => q.kind === 'text' && q.h <= 17);
  if (!word) {
    // גלולה חלשה נתפסת חלקית יחד עם הכיתוב שלה: מודדים את הכיתוב מחדש
    word = low.find((q) => q.w > 40 && q.h > 15);
    if (!word) return;
    const x = word.cx - word.px;
    const y = word.cy - word.py;
    const grid = [];
    for (let v = -0.4; v <= 0.4; v += 0.08) for (let u = -0.4; u <= 0.4; u += 0.02) grid.push(px(x + u * word.w, y + v * word.h));
    const fill = mean(grid); // רוב השטח הוא הגלולה, האותיות הן המיעוט
    const q = drawn(x - word.w * 0.42, y - word.h * 0.5, x + word.w * 0.42, y + word.h * 0.5, fill);
    if (!q || q.y1 - q.y0 > word.h * 0.85) return;
    Object.assign(word, { kind: 'text', cx: (q.x0 + q.x1) / 2 + word.px, cy: (q.y0 + q.y1) / 2 + word.py, w: q.x1 - q.x0 + 1, h: q.y1 - q.y0 + 1, ink: q.fill / ((q.x1 - q.x0 + 1) * (q.y1 - q.y0 + 1)), tone: 1 });
  }
  const x = word.cx - word.px;
  const y = word.cy - word.py;
  const jump = (at, from, to) => {
    let best = { v: 0 };
    for (let d = from; d <= to; d += 0.5) {
      const a = at(d - 1.5);
      const b = at(d + 1.5);
      const v = far(a, b);
      if (v > best.v) best = { v, d, a: at(d - 3), b: at(d + 3) };
    }
    return best;
  };
  const avg = (pts) => [0, 1, 2].map((t) => pts.reduce((s, p) => s + p[t], 0) / pts.length);
  const across = (s) => (d) => avg(Array.from({ length: 25 }, (_, i) => px(x + ((i - 12) / 12) * word.w * 0.46, y + s * d)));
  const along = (s) => (d) => avg([-3, -2, -1, 0, 1, 2, 3].map((v) => px(x + s * d, y + v)));
  const u = jump(across(-1), word.h / 2 + 4, 27);
  const d = jump(across(1), word.h / 2 + 4, 27);
  const l = jump(along(-1), word.w / 2 + 5, word.w / 2 + 44);
  const r = jump(along(1), word.w / 2 + 5, word.w / 2 + 44);
  if (Math.min(u.v, d.v, l.v, r.v) < 5 || Math.abs(u.d - d.d) > 5 || Math.abs(l.d - r.d) > 7) return;
  // הקפיצה באותו כיוון מכל הצדדים: הגלולה כולה בהירה (או כהה) מהרקע
  const way = [u, d, l, r].map((q) => Math.sign(lum(q.a) - lum(q.b)));
  if (way.some((q) => q !== way[0])) return;
  const inn = avg([u.a, d.a, l.a, r.a]);
  const out = avg([u.b, d.b, l.b, r.b]);
  const step = inn.map((v, t) => v - out[t]);
  const gray = Math.max(...step) - Math.min(...step) < Math.max(14, Math.max(...step.map(Math.abs)) * 0.55);
  const a = way[0] > 0 ? (lum(inn) - lum(out)) / Math.max(40, (res.white || 255) - lum(out)) : (lum(out) - lum(inn)) / Math.max(20, lum(out));
  word.role = 'emer';
  word.tone = 1;
  word.pill = { w: l.d + r.d, h: u.d + d.d, cx: word.cx + (r.d - l.d) / 2, cy: word.cy + (d.d - u.d) / 2, css: gray && a < 0.75 ? `rgba(${way[0] > 0 ? '255,255,255' : '0,0,0'},${a.toFixed(3)})` : `rgb(${inn.map(Math.round).join(',')})` };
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
  if (best && Math.abs(best.m) < 4) best = null;
  const shape = photoFindShape(at, keys, g, digitH, hasLetters, best);
  if (!best && !shape) return null;
  if (shape) best = { m: shape.m, oy: shape.oy, r: Math.min(shape.a, shape.b), rx: shape.a, ry: shape.b, ro: shape.ro };
  else Object.assign(best, { rx: best.r, ry: best.r, ro: best.r });
  // מכאן כל המדידות הולכות לפי קו המתאר שנמצא
  const line = (cx, cy, d) => {
    const v = photoOutline(best.rx, best.ry, best.ro, d).map(([x, y]) => at(cx + x, cy + y)).sort((p, q) => p - q);
    const m = v.slice(v.length >> 2, v.length - (v.length >> 2));
    return m.reduce((s, q) => s + q, 0) / m.length;
  };
  const inn = photoMedian(keys.map(([x, y]) => line(x, y + best.oy, -4)));
  const out = photoMedian(keys.map(([x, y]) => line(x, y + best.oy, 4)));
  const mid = photoMedian(keys.map(([x, y]) => Math.max(line(x, y + best.oy, 0), line(x, y + best.oy, -1))));
  const step = inn - out;
  // למחיקה ולאישור יש לפעמים אותו עיגול ולפעמים אין
  const sides = [-1, 1].map((c) => {
    const x = g.cx + c * g.dx + 3 * g.sx;
    const y = g.y0 + 3 * g.dy + c * g.sy + best.oy;
    return (line(x, y, -2) - line(x, y, 2)) * Math.sign(best.m) > Math.max(2, Math.abs(best.m) * 0.5);
  });
  return {
    sides,
    r: best.r, rx: best.rx, ry: best.ry, ro: best.ro,
    oy: best.oy,
    dark: step < 0,
    a: Math.min(0.9, Math.max(0, step >= 0 ? step / Math.max(40, white - out) : -step / Math.max(20, out))),
    border: Math.min(0.9, Math.max(0, (mid - Math.max(inn, out)) / 200))
  };
}

// שורת העיגולים של הקוד: לפחות 4 כתמים זהים במרחקים שווים, מעל המקשים
function photoFindDots(blobs, yMax, mid) {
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
      if (run.length < 4) continue;
      // בשורת טקסט יש עוד הרבה אותיות בין לבין. ליד עיגולי הקוד אין כלום
      const end = run[run.length - 1];
      const crowd = blobs.filter((b) => !run.includes(b) && Math.abs(b.cy - a.cy) < 9 && b.h > 3 && b.max > a.max * 0.4 && b.cx > a.cx - step * 2.2 && b.cx < end.cx + step * 2.2).length;
      if (crowd >= run.length * 0.5) continue;
      // עיגולי הקוד יושבים במרכז וזהים זה לזה. ארבע אותיות במרחק דומה לא
      const wide = (k) => Math.max(...run.map((b) => b[k])) - Math.min(...run.map((b) => b[k]));
      const s = run.length + (Math.abs((run[0].cx + run[run.length - 1].cx) / 2 - mid) < 8 ? 4 : 0) - wide('w') - wide('h');
      if (!best || s > best.s) best = { s, run };
    }
  });
  return best && best.run;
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
  const scan = (cut) => [1, -1].map((sign) => {
    const bl = photoBlobs(img, sign, PHOTO_Z, cut);
    return { bl, grid: photoFindGrid(bl, W, H, hint) };
  }).filter((r) => r.grid);
  let runs = scan();
  if (!runs.some((r) => r.grid.hits.length >= 10)) runs = runs.concat(scan(0.45));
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
    if (side && circle && Math.max((Math.abs(k.x) + b.w / 2) / circle.rx, (Math.abs(k.y - circle.oy) + b.h / 2) / circle.ry) > 0.8 && Math.abs(k.x) < circle.rx * 1.3 && Math.abs(k.y - circle.oy) < circle.ry * 1.3) used.add(i);
  });
  const dotsRun = photoFindDots(fixed, g.y0 - digitH, mid);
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
    return { kind: text ? 'text' : 'icon', cx: Math.abs(cx - W / 2) < 5 ? W / 2 : cx, cy: (q.y0 + q.y1) / 2, w, h, ink: q.ink / (w * h), tone: q.max > digitMax * (w < 60 && h < 15 ? 0.55 : 0.76) ? 1 : (q.max / digitMax) * 0.9, max: q.max, px: -((((q.y0 + q.y1) / 2 - g.y0) / g.dy) * g.sx) + mid - g.cx, py: -((cx - mid) / g.dx) * g.sy };
  }).filter((q) => (q.kind === 'text' ? q.w > 16 && q.h >= 6 : q.w >= 9 && q.h >= 9 && q.max > digitMax * 0.45))
    .sort((a, b) => b.max * Math.sqrt(b.w * b.h) - a.max * Math.sqrt(a.w * a.h)).slice(0, 9).sort((a, b) => a.cy - b.cy);
  // מנעול קטן למעלה: הידית שלו דקה ונופלת בסינון, ולכן מרחיבים את המסגרת כלפי מעלה
  items.filter((q) => q.kind === 'icon' && Math.abs(q.cx - W / 2) < 8 && q.cy < g.y0 - g.dy && q.w > 10 && q.w < 24 && q.h < q.w * 1.05).forEach((q) => {
    const up = Math.min(9, q.w * 0.5);
    q.cy -= up / 2;
    q.h += up;
  });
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
  // חץ קטן בפינה למטה: חזרה למסך השעון
  const arrow = low.find((q) => q.kind === 'icon' && !q.role && Math.abs(q.cx - mid) > g.dx * 0.6 && q.h > 9 && q.h < 26 && q.h / q.w > 1.2 && q.h / q.w < 2.8);
  if (arrow && !low.some((q) => q.role === 'back')) arrow.role = 'back';
  items.forEach((q) => { q.role = q.role || 'none'; });
  // השורה העליונה: גובה, גודל ומרחק מהצדדים
  const tiny = bl.blobs.filter((b) => b.cy > 8 && b.cy < 44 && b.h >= 5 && b.h <= 17 && b.w <= 30 && b.x > 7 && b.x + b.w < W - 7);
  let bar = null;
  tiny.forEach((b) => {
    const row = tiny.filter((q) => Math.abs(q.cy - b.cy) < 5);
    if (row.length >= 5 && (!bar || row.length > bar.length) && row.some((q) => q.cx < W * 0.3) && row.some((q) => q.cx > W * 0.7)) bar = row;
  });
  const status = bar && { y: photoMedian(bar.map((b) => b.cy)), l: Math.min(...bar.map((b) => b.x)), r: W - Math.max(...bar.map((b) => b.x + b.w)), h: bar.map((b) => b.h).filter((v) => v > 6).sort((a, b) => a - b)[Math.floor(bar.filter((b) => b.h > 6).length * 0.35)] || 9.5 };
  // כמה התמונה חדה: כמה מהר עוברים מהרקע ללבן של הספרה (בנקודה אחת)
  const focus = photoMedian(grid.hits.map(({ b }) => {
    let lo = 1e9;
    let hi = -1e9;
    let step = 0;
    for (let y = Math.max(0, Math.round((b.y - 3) * PHOTO_Z)); y < Math.min(bl.h, (b.y + b.h + 3) * PHOTO_Z); y++) {
      for (let x = Math.max(0, Math.round((b.x - 3) * PHOTO_Z)); x < Math.min(bl.w - 2, (b.x + b.w + 3) * PHOTO_Z); x++) {
        const v = bl.L[y * bl.w + x];
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
        step = Math.max(step, Math.abs(bl.L[y * bl.w + x + 2] - v));
      }
    }
    return step / Math.max(1, hi - lo);
  }));
  const res = {
    W, H, sign: bl.sign, white, status, focus,
    noBar: !bar && focus > 0.38, // בתמונה חדה בלי שורת מצב: גם אצלנו היא לא מוצגת
    grid: { cx: mid, dx: g.dx, y0: g.y0, dy: g.dy, found: grid.hits.length },
    digit: { h: digitH, ink: photoMedian(grid.hits.filter((m) => m.n !== 0).map((m) => m.b.ink / (m.b.w * m.b.h))), w: photoMedian(grid.hits.filter((m) => m.n !== 0).map((m) => m.b.w)) },
    letters: hasLetters ? { y: photoMedian(lets.map((v) => v.cy - g.y0 - Math.floor(v.i / 3) * g.dy)), h: photoMedian(lets.map((v) => v.h)), w: photoMedian(lets.map((v) => v.w)), tone: Math.min(1, (photoMedian(lets.map((v) => v.max)) / digitMax) * 1.15), plus } : null,
    circle, dots, items
  };
  const keys = [];
  for (let i = 0; i < 10; i++) {
    const [c, r] = photoKeyPos(i);
    keys.push([g.cx + (c - 1) * g.dx + r * g.sx, g.y0 + r * g.dy + (c - 1) * g.sy]);
  }
  photoColors(img, res, grid.hits, keys);
  photoButtons(img, res, g, mid);
  return res;
}

// סמל שיש לו טבעת עגולה מסביב: מודדים אותה ומציירים עיגול מושלם במקום הקו המרוח שבצילום
function photoRing(L, w, h, bg, peak) {
  if (Math.abs(w / h - 1) > 0.12) return null;
  const x = w / 2;
  const y = h / 2;
  const R = Math.min(w, h) / 2;
  const at = (a, r) => (L[Math.min(h - 1, Math.max(0, Math.floor(y + Math.sin(a) * r))) * w + Math.min(w - 1, Math.max(0, Math.floor(x + Math.cos(a) * r)))] - bg) / (peak - bg);
  const rs = [];
  const lines = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    let top = 0;
    let where = 0;
    for (let r = R * 0.72; r < R; r += 0.5) if (at(a, r) > top) { top = at(a, r); where = r; }
    if (top < 0.45) continue;
    let ink = 0;
    for (let r = Math.max(1, where - R * 0.24); r < Math.min(R, where + R * 0.24); r += 0.5) ink += Math.max(0, at(a, r)) * 0.5;
    rs.push(where);
    lines.push(ink / Math.max(0.6, Math.min(1, top)));
  }
  if (rs.length < 44) return null;
  const r = photoMedian(rs);
  if (rs.filter((q) => Math.abs(q - r) < R * 0.09).length < 41) return null;
  return { x, y, r, line: Math.max(3, Math.min(r * 0.3, photoMedian(lines) * 0.85)) };
}

// סמל המחיקה מוכר: מציירים אותו חד באותו גודל, במקום הצורה המרוחה מהצילום
function photoDelIcon(L, w, h, bg, peak, pad, color) {
  const rel = (x, y) => (L[Math.min(h - 1, Math.max(0, Math.round(y))) * w + Math.min(w - 1, Math.max(0, Math.round(x)))] - bg) / (peak - bg);
  const W = w - pad * 2;
  const H = h - pad * 2;
  const col = (t) => {
    let n = 0;
    for (let i = 0; i <= 20; i++) if (rel(pad + W * t, pad + (H * i) / 20) > 0.45) n++;
    return n;
  };
  // בצד אחד חוד ובצד השני קיר גבוה
  const l = col(0.06);
  const r = col(0.94);
  if (Math.abs(l - r) < 6 || Math.max(l, r) < 11) return null;
  const flip = l > r;
  // האם הצורה מלאה: הרצועה שבין האיקס לקיר
  const body = photoMedian([0.3, 0.5, 0.7].map((t) => rel(pad + W * (flip ? 0.16 : 0.84), pad + H * t)));
  const full = body > 0.55;
  const c = document.createElement('canvas');
  c.width = w * 2;
  c.height = h * 2;
  const g = c.getContext('2d');
  g.scale(2, 2);
  if (flip) { g.translate(w, 0); g.scale(-1, 1); }
  const line = Math.max(3, H * 0.12);
  const o = pad + (full ? 0 : line / 2);
  const x2 = w - o;
  const y2 = h - o;
  const neck = o + W * 0.3;
  const R = H * 0.16;
  g.fillStyle = g.strokeStyle = color;
  g.lineWidth = line;
  g.lineJoin = g.lineCap = 'round';
  g.beginPath();
  g.moveTo(neck, o);
  g.arcTo(x2, o, x2, y2, R);
  g.arcTo(x2, y2, neck, y2, R);
  g.lineTo(neck, y2);
  g.lineTo(o, h / 2);
  g.closePath();
  if (full) {
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.strokeStyle = '#000';
  } else g.stroke();
  const cx = pad + W * 0.61;
  const k = H * 0.17;
  g.beginPath();
  g.moveTo(cx - k, h / 2 - k);
  g.lineTo(cx + k, h / 2 + k);
  g.moveTo(cx + k, h / 2 - k);
  g.lineTo(cx - k, h / 2 + k);
  g.stroke();
  return c.toDataURL('image/png');
}

// סמל שאין לו גופן: צורה נקייה בצבע אחד שנגזרת מהתמונה (לא חתיכה מהתמונה עצמה)
function photoIconMask(src, hm, q, sign, color) {
  const rgb = q.color || color || (sign > 0 ? [255, 255, 255] : [0, 0, 0]);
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
  const key = q.kind === 'icon' && q.role === 'del' && q.w / q.h > 1.2 && q.w / q.h < 2.2 && photoDelIcon(L, im.width, im.height, bg, peak, pad * z, `rgba(${rgb.join(',')},${Math.min(1, q.tone + 0.05)})`);
  if (key) return { src: key, w: q.w + pad * 2, h: q.h + pad * 2 };
  const ring = q.kind === 'icon' ? photoRing(L, im.width, im.height, bg, peak) : null;
  for (let i = 0; i < n; i++) {
    // אותיות נשארות רכות יותר, אחרת הן נמרחות זו לזו
    const rel = (L[i] - bg) / (peak - bg);
    const t = Math.min(1, Math.max(0, q.kind === 'text' ? (rel - 0.25) / 0.75 : (rel - 0.36) / 0.3));
    if (ring && Math.hypot((i % im.width) + 0.5 - ring.x, Math.floor(i / im.width) + 0.5 - ring.y) > ring.r - ring.line * 1.1) {
      im.data[i * 4 + 3] = 0;
      continue;
    }
    for (let k = 0; k < 3; k++) im.data[i * 4 + k] = rgb[k];
    im.data[i * 4 + 3] = Math.round(255 * t * t * (3 - 2 * t) * Math.min(1, q.tone + 0.05));
  }
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  c.getContext('2d').putImageData(im, 0, 0);
  if (ring) {
    const g = c.getContext('2d');
    g.strokeStyle = `rgba(${rgb.join(',')},${Math.min(1, q.tone + 0.05)})`;
    g.lineWidth = ring.line;
    g.beginPath();
    g.arc(ring.x, ring.y, ring.r, 0, 7);
    g.stroke();
  }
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
  const main = p.color || (p.sign > 0 ? [255, 255, 255] : [0, 0, 0]);
  const ink = (a, q) => `rgba(${((q && q.color) || main).join(',')},${a})`;
  const flash = p.sign > 0 ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.14)';
  const fam = photoFamily(p);
  const out = [];
  const put = (sel, css, scope = pin) => out.push(`${scope} ${sel}{${css}}`);
  const text = (q, extra) => {
    // שורה שנייה ומספרים אף פעם לא מודגשים בטלפון. הם רק נראים עבים בצילום מטושטש
    const f = photoFont(q.text || 'Abc', q, fam, q.role === 'sub' ? [300, 400, 500] : [300, 400, 500, 700]);
    // הטקסט כולו נראה בתמונה, ולכן הרוחב שנמדד הוא הקובע ושום מילה לא נחתכת
    const wide = q.text && q.w && !photoCut(q, f, fam) ? (photoFontInfo(q.text, fam, f.weight).w * f.size) / q.w : 1;
    if (wide > 1.06) {
      f.size /= wide;
      f.up /= wide;
    }
    return { f, css: `font-size:${n(f.size * k)}!important;font-weight:${f.weight};letter-spacing:0;white-space:nowrap;text-align:center;line-height:${n(f.size * 1.4 * fx)};direction:${/[א-ת]/.test(q.text || '') ? 'rtl' : 'ltr'};${extra || ''}` };
  };
  put('*', `font-family:${fam}!important`);
  put('.lock-icon', 'opacity:0!important');
  // על טפט בהיר גם השורה העליונה כהה
  // שקופה ולא מוסתרת: השעון ממשיך להגיב ללחיצה, ושעון ההצצה עדיין מופיע כשהוא פועל
  if (p.noBar) ['.status-left > *:not(.peek-active)', '.status-right'].forEach((s) => put(s, 'opacity:0!important', pin + ':not(.clock-mode-active)'));
  if (p.sign < 0) ['.status-left', '.status-right'].forEach((s) => put(s, 'filter:invert(1)', pin + ':not(.clock-mode-active)'));
  put('#viewPin', 'position:absolute!important;inset:0;display:block;pointer-events:none');
  put('#numericKeypad', 'position:absolute;display:block;inset:0;max-width:none;margin:0');
  // מקשים
  const G = p.grid;
  const c = p.circle;
  const S = c ? (c.ry || c.r) * 2 : Math.min(G.dx, G.dy) - 4;
  const Sx = c ? (c.rx || c.r) * 2 : S;
  const round = c && c.ro ? n(c.ro * fx) : '50%';
  const fill = !c ? 'transparent' : c.solid ? `rgb(${c.solid.join(',')})` : c.glass ? `rgba(${c.glass.join(',')},${c.a.toFixed(3)})` : c.a > 0.01 ? (c.dark ? `rgba(0,0,0,${c.a.toFixed(3)})` : `rgba(255,255,255,${c.a.toFixed(3)})`) : 'transparent';
  const oy = c ? c.oy : p.letters ? p.letters.y / 2 : 0;
  put('.key-btn', `position:absolute;pointer-events:auto;display:block;box-shadow:inset 0 0 0 99px transparent;transition:box-shadow .38s ease-out,border-radius .2s;transform:none;border-radius:${round};background:${fill};border:${c && c.border > 0.04 ? `1px solid ${ink(c.border.toFixed(2))}` : 'none'}`);
  // לחיצה: נדלק מיד ונמוג לאט, כמו בטלפון. בפיקסל המקש גם מתרבע
  put('.key-btn.is-pressed', `background:${fill}!important;box-shadow:inset 0 0 0 99px ${flash}!important;transition:none`);
  if (c && !(c.ro < c.r * 0.9)) out.push(`${pin}.theme-pixel .key-btn.is-pressed{border-radius:${n(c.r * 0.55 * fx)}!important}`);
  put('.photo-item.live', 'box-shadow:inset 0 0 0 99px transparent;transition:box-shadow .38s ease-out;border-radius:' + (c ? round : '50%'));
  put('.photo-item.live:active', `opacity:1;transition:none;${c ? `box-shadow:inset 0 0 0 99px ${flash}` : 'opacity:.6'}`);
  for (let i = 0; i < 10; i++) {
    const [col, r] = photoKeyPos(i);
    put(`.key-btn[data-digit="${(i + 1) % 10}"]`, at(G.cx + (col - 1) * G.dx, G.y0 + r * G.dy + oy, Sx, S));
  }
  put('#keypadBackspaceBtn', 'display:none');
  // בלי כפתור אישור בתמונה, קוד בכל אורך עדיין צריך אחד
  put('#keypadOkBtn', `visibility:hidden;color:${ink(1)};${at(G.cx + G.dx, G.y0 + 3 * G.dy + oy, Sx, S)}`);
  if (!photoRole('ok')) out.push(`${pin}.pin-free #keypadOkBtn{visibility:visible}`);
  const inkOf = (wt) => photoMedian('123456789'.split('').map((t) => photoFontInfo(t, fam, wt).ink));
  const d = photoFont('8', { h: p.digit.h, ink: p.digit.ink, inkOf }, fam, [300, 400, 500]);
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
  // אין מקום פנוי בין הכותרת למקשים: העיגולים באים במקום הכותרת, כמו בטלפון, ולא מעליה
  const head = p.items.filter((q) => q.role === 'title' || q.role === 'sub');
  const freeY = G.y0 - G.dy * 0.95;
  const swap = p.dots ? null : head.find((q) => Math.abs(q.cy - freeY) < q.h / 2 + 14) && (head.find((q) => q.role === 'title') || head[0]);
  const dots = p.dots || { y: swap ? swap.cy : freeY, size: 12, step: 28, cx: p.W / 2, hollow: false, line: 0 };
  put('#pinDots', `position:absolute!important;margin:0;min-height:0;gap:${n((dots.step - dots.size) * fx)};${at(dots.cx, dots.y, p.W, dots.size)}`);
  put('.pin-dynamic-dot', `width:${n(dots.size * fx)};height:${n(dots.size * fx)};box-sizing:border-box;box-shadow:none;border:${dots.hollow ? `${n(dots.line * fx)} solid ${ink(0.95)}` : 'none'};background:${dots.hollow ? 'transparent' : ink(0.32)}`);
  put('.pin-dynamic-dot.filled', `background:${ink(1)}`);
  // בתמונה אין עיגולים ריקים: כל עיגול מופיע רק כשמקלידים
  if (!p.dots) put('.pin-dynamic-dot:not(.filled)', 'display:none');
  if (swap) {
    const typed = pin + '.pin-typed';
    put('.photo-item[data-role="' + swap.role + '"]', 'visibility:hidden!important', typed);
    put(swap.role === 'title' ? '#mainTitle' : '#subTitle', 'visibility:hidden!important', typed);
    // הודעת השגיאה יושבת באותו מקום
    out.push(`${pin}:has(#errorMsg.show) #pinDots{visibility:hidden}`);
  }
  // כותרות
  put('#lockHeaderArea', 'position:absolute!important;inset:0;margin:0;display:block;pointer-events:none');
  put('#titleGroup', 'position:absolute;inset:0');
  const line = (sel, q, extra) => {
    const t = text(q, extra);
    const h = t.f.size * 1.4;
    const cut = photoCut(q, t.f, fam);
    const w = cut ? q.w + 6 : p.W;
    put(sel, `display:block!important;position:absolute;margin:0;max-width:none;overflow:hidden;color:${ink(Math.min(1, q.tone).toFixed(2), q)};${at(cut ? q.cx : cut === false && Math.abs(q.cx - p.W / 2) > 8 ? q.cx : p.W / 2, q.cy + t.f.up, w, h)}${t.css}`);
    return { t, h };
  };
  const words = (role) => p.items.find((q) => q.role === role && q.kind === 'text');
  const title = words('title');
  const sub = words('sub');
  const seen = photoRole('title');
  const ghost = title || { text: 'Wrong PIN', cx: p.W / 2, cy: seen ? seen.cy : dots.y - 46, w: 0, h: 13, ink: 0.35, tone: 1 };
  if (title) line('#mainTitle', title);
  else put('#mainTitle', 'display:none!important');
  if (sub) line('#subTitle', sub);
  else put('#subTitle', 'display:none!important');
  const e = text(ghost, `color:${ink(1)};`);
  put('#errorMsg', `position:absolute;left:0;right:0;margin:0;top:${n((ghost.cy + e.f.up) * fy - e.f.size * 0.7 * fx)};${e.css}`);
  // למטה
  const em = words('emer');
  if (em) {
    const t = text({ ...em, text: em.text || ' ' });
    put('#samsungEmergencyBtn', `position:absolute!important;margin:0;padding:0;background:${em.pill ? em.pill.css : 'transparent'};border:none;box-shadow:none;color:${ink(em.tone.toFixed(2), em)};${t.css};${em.pill ? `${at(em.pill.cx, em.pill.cy, em.pill.w, em.pill.h)};border-radius:99px;line-height:${n((em.pill.h + (em.cy + t.f.up - em.pill.cy) * 2) * fx)}` : `${at(em.cx, em.cy + t.f.up, em.w + 24, 44)};line-height:${n(44 * fx)}`}`);
  } else put('#samsungEmergencyBtn', 'display:none!important');
  put('#samsungFooter', 'position:absolute!important;inset:0;margin:0;pointer-events:none');
  put('#samsungBackBtn', 'visibility:hidden');
  const fp = photoRole('fp');
  const lit = pin + ':not(.clock-mode-active)';
  put('#fingerprintContainer', fp ? `display:block!important;position:absolute;margin:0;pointer-events:auto;${at(fp.cx, fp.cy, Math.max(48, fp.w), Math.max(48, fp.h))}` : 'display:none!important', lit);
  put('#fingerprintContainer > *', 'display:none!important', lit);
  put('#photoLayer', 'display:block', lit);
  // כותרת בצורה שצולמה נעלמת בזמן הודעת השגיאה
  out.push(`${pin}:has(#errorMsg.show) .photo-item[data-role="title"]{visibility:hidden}`);
  if (p.bg) {
    // במסך השעון נשאר הטפט החד, אם הקוסם כבר בחר אחד
    const own = localStorage.getItem('magic_selected_wallpaper_id_v1') === 'custom' && localStorage.getItem('magic_custom_wallpaper');
    out.push(`.phone-container.look-photo${own ? ':not(.clock-mode-active)' : ''}{background-image:url(${p.bg})!important;background-size:100% 100%!important}`);
    if (!Object.keys(lookAdj('bg')).length) out.push('.phone-container.look-on.look-photo:not(.clock-mode-active) .lockscreen-dim-backdrop{background:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}');
  }
  p.items.forEach((q, i) => {
    if (q.kind === 'text' && ['title', 'sub', 'emer'].includes(q.role)) return;
    const sel = `.photo-item[data-i="${i}"]`;
    const live = ['del', 'ok', 'back'].includes(q.role);
    if (q.kind === 'icon' && q.disc && c) {
      const x = G.cx + q.disc * G.dx;
      const y = G.y0 + 3 * G.dy + oy;
      put(sel, `${at(x, y, Sx, S)}border-radius:${round};background-color:${q.fill ? `rgb(${q.fill.join(',')})` : fill};background-size:${n(q.img.w * fx)} ${n(q.img.h * fx)};background-position:${n((Sx / 2 + q.cx - x - q.img.w / 2) * fx)} ${n((S / 2 + q.cy - y - q.img.h / 2) * fx)}`);
    } else if (q.kind === 'icon') {
      const w = live ? Math.max(56, q.img.w) : q.img.w;
      const h = live ? Math.max(56, q.img.h) : q.img.h;
      put(sel, `${at(q.cx, q.cy, w, h)}background-size:${n(q.img.w * fx)} ${n(q.img.h * fx)};`);
    } else {
      const t = text({ ...q, text: q.text || ' ' });
      if (q.disc && c) {
        // הטקסט יושב בתוך מקש אמיתי
        const y = G.y0 + 3 * G.dy + oy;
        put(sel, `color:${ink(q.tone.toFixed(2), q)};${t.css};${at(G.cx + q.disc * G.dx, y, Sx, S)}border-radius:${round};background:${fill};line-height:${n((S + (q.cy + t.f.up - y) * 2) * fx)}`);
      } else put(sel, `color:${ink(q.tone.toFixed(2), q)};${t.css};${at(q.cx, q.cy + t.f.up, q.w + 24, 44)};line-height:${n(44 * fx)}`);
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
  if (!q.text || q.role !== 'title') return false;
  const w = photoFontInfo(q.text, fam, f.weight).w * f.size;
  // רק כותרת שבאמת לא נכנסת במסך נגללת. כותרת קצרה פשוט נמדדה צר
  return w > q.w * 1.18 && w > config.look.photo.W * 0.66;
}

function syncPhotoLayer() {
  requestAnimationFrame(photoSyncStatus);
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
    if (q.kind === 'text' && (!q.text || ['title', 'sub', 'emer'].includes(q.role))) return;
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
        else if (q.role === 'del' || (q.kind === 'text' && passwordInput && passwordInput.value)) keypadBackspaceBtn.click();
        else if (samsungBackBtn) samsungBackBtn.click();
      });
    }
    layer.appendChild(el);
  });
}

// השורה העליונה של האפליקציה יושבת בדיוק היכן שהיא בתמונה (הזזה בלבד, חור המצלמה לא זז)
function photoSyncStatus() {
  const L = document.querySelector('#statusBar .status-left');
  const R = document.querySelector('#statusBar .status-right');
  if (!L || !R) return;
  [L, R].forEach((el) => { el.style.translate = ''; });
  const time = document.getElementById('statusTime');
  time.style.fontSize = '';
  if (!photoActive()) return;
  const p = config.look.photo;
  if (p.rtl !== undefined) phoneContainer.classList.toggle('rtl-status', p.rtl);
  const s = p.status;
  if (!s || s.l > 70 || s.r > 70) return;
  const box = phoneContainer.getBoundingClientRect();
  const k = box.width / p.W;
  time.style.fontSize = Math.min(15, Math.max(12, s.h / 0.72)) * (phoneContainer.clientWidth / p.W) + 'px';
  [L, R].forEach((el) => {
    // רק מה שבאמת רואים, בלי הריווח
    const seen = Array.from(el.querySelectorAll('*')).filter((x) => !x.childElementCount || x.tagName === 'svg').map((x) => {
      if (x.childNodes.length && x.firstChild.nodeType === 3) {
        const g = document.createRange();
        g.selectNodeContents(x);
        return g.getBoundingClientRect();
      }
      return x.getBoundingClientRect();
    }).filter((b) => b.width > 1 && b.height > 1);
    if (!seen.length) return;
    const l = Math.min(...seen.map((b) => b.left));
    const r = Math.max(...seen.map((b) => b.right));
    const y = photoMedian(seen.map((b) => (b.top + b.bottom) / 2));
    const left = (l + r) / 2 < box.left + box.width / 2;
    const dx = left ? box.left + s.l * k - l : box.right - s.r * k - r;
    const dy = box.top + s.y * (box.height / p.H) - y;
    if (Math.abs(dx) < 60 && Math.abs(dy) < 30) el.style.translate = `${(dx * phoneContainer.clientWidth) / box.width}px ${(dy * phoneContainer.clientWidth) / box.width}px`;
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
// 🪄 הכול לבד: מוצאים את עשר הספרות בצילום עצמו, מהן את הזווית, ומשם את קצות המסך
// ============================================================================

// התאמת מישור (homography) לזוגות נקודות, בריבועים פחותים. מחזיר 8 מקדמים כמו photoSolve
function photoFitH(from, to) {
  const norm = (p) => {
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length;
    const cy = p.reduce((s, q) => s + q[1], 0) / p.length;
    const d = p.reduce((s, q) => s + Math.hypot(q[0] - cx, q[1] - cy), 0) / p.length || 1;
    return { cx, cy, d };
  };
  const a = norm(from);
  const b = norm(to);
  const M = Array.from({ length: 8 }, () => new Float64Array(9));
  from.forEach((p, i) => {
    const u = (p[0] - a.cx) / a.d;
    const v = (p[1] - a.cy) / a.d;
    const X = (to[i][0] - b.cx) / b.d;
    const Y = (to[i][1] - b.cy) / b.d;
    [[u, v, 1, 0, 0, 0, -u * X, -v * X, X], [0, 0, 0, u, v, 1, -u * Y, -v * Y, Y]].forEach((r) => {
      for (let j = 0; j < 8; j++) for (let k = 0; k < 9; k++) M[j][k] += r[j] * r[k];
    });
  });
  // רסן קטן: עם עשר נקודות קרובות אסור לפרספקטיבה להשתולל
  M[6][6] += 0.02;
  M[7][7] += 0.02;
  for (let i = 0; i < 8; i++) {
    let p = i;
    for (let j = i; j < 8; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
    [M[i], M[p]] = [M[p], M[i]];
    if (Math.abs(M[i][i]) < 1e-12) return null;
    for (let j = 0; j < 8; j++) {
      if (j === i) continue;
      const f = M[j][i] / M[i][i];
      for (let k = i; k < 9; k++) M[j][k] -= f * M[i][k];
    }
  }
  const h = M.map((r, i) => r[8] / r[i]).concat(1);
  const N = [1 / a.d, 0, -a.cx / a.d, 0, 1 / a.d, -a.cy / a.d, 0, 0, 1];
  const D = [b.d, 0, b.cx, 0, b.d, b.cy, 0, 0, 1];
  const r = photoMul(D, photoMul(h, N));
  return r.map((v) => v / r[8]).slice(0, 8);
}

function photoMul(A, B) {
  const o = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]);
  return o;
}

function photoMap(h, x, y) {
  const d = h[6] * x + h[7] * y + 1;
  return [(h[0] * x + h[1] * y + h[2]) / d, (h[3] * x + h[4] * y + h[5]) / d];
}

// עשר הספרות בצילום הגולמי, בכל גודל ובהטיה של עד 35 מעלות
function photoRawGrid(src, cut, min = 9) {
  let best = null;
  const done = [];
  for (const frac of min < 9 ? [0.45, 0.75, 0.28] : [0.45, 0.75, 0.28, 1, 0.18]) {
    // מביאים את המסך המשוער ל-2 פיקסלים לנקודה. טלפון קטן בתמונה מוגדל, אחרת הספרות קטנות מדי לזיהוי
    const f = Math.min(3.2, Math.sqrt(5.5e6 / src.width / src.height), (390 * PHOTO_Z) / (src.width * frac));
    if (done.some((v) => Math.abs(v / f - 1) < 0.04)) continue;
    done.push(f);
    const w = Math.round(src.width * f);
    const h = Math.round(src.height * f);
    const im = f === 1 ? src : photoWarp(src, [1 / f, 0, 0, 0, 1 / f, 0, 0, 0], 0, 0, w, h, 1);
    for (const sign of [1, -1]) {
      const all = photoBlobs(im, sign, PHOTO_Z, cut).blobs.filter((b) => b.h >= 9 && b.h <= 60 && b.w >= 3 && b.w <= 50 && b.h / b.w > 0.75 && b.h / b.w < 7);
      const c = all.sort((p, q) => q.max - p.max).slice(0, 320);
      const top = c.length ? c[Math.min(4, c.length - 1)].max : 1;
      const near = (x, y, tol, hh) => {
        let m = null;
        for (const b of c) {
          const d = Math.hypot(b.cx - x, b.cy - y);
          if (d < tol && Math.abs(b.h - hh) < hh * 0.35 && (!m || d < m.d)) m = { d, b };
        }
        return m;
      };
      for (const p of c) {
        const nb = c.filter((q) => q !== p && Math.abs(q.h - p.h) < p.h * 0.3 && Math.hypot(q.cx - p.cx, q.cy - p.cy) < p.h * 7);
        for (const q of nb) {
          const ax = q.cx - p.cx;
          const ay = q.cy - p.cy;
          const A = Math.hypot(ax, ay);
          if (ax < 0 || Math.abs(ay) > ax * 0.7 || A < p.h * 2) continue;
          for (const r of nb) {
            const bx = r.cx - p.cx;
            const by = r.cy - p.cy;
            const B = Math.hypot(bx, by);
            if (by < 0 || Math.abs(bx) > by * 0.7 || B < p.h * 1.4 || B > A * 1.15 || B < A * 0.45) continue;
            const cs = Math.abs(ax * bx + ay * by) / A / B;
            if (cs > 0.35) continue;
            const hits = [];
            let err = 0;
            for (let n = 0; n < 10 && n - hits.length < 11 - min; n++) {
              const [col, row] = photoKeyPos(n);
              const m = near(p.cx + (col - 1) * ax + (row - 1) * bx, p.cy + (col - 1) * ay + (row - 1) * by, B * 0.2, p.h);
              if (!m) continue;
              hits.push({ n, b: m.b });
              err += m.d / B;
            }
            if (hits.length < min) continue;
            // הספרות הן הדבר החזק ביותר במקש. הילה שלידן יוצרת אותה רשת, אבל חלשה
            const s = hits.length - err / 10 + (1.5 * photoMedian(hits.map((m) => m.b.max))) / top;
            // טלפון הפוך: ה-0 נמצא מעל השורה הראשונה במקום מתחת לאחרונה
            if (hits.length === 9 && !hits.some((m) => m.n === 9) && near(p.cx - bx, p.cy - by, B * 0.2, p.h)) continue;
            if (!best || s > best.s) best = { s, hits, f, sign, h: p.h };
          }
        }
      }
      if (best && best.hits.length === 10) return photoRefineRaw(best, c);
    }
  }
  return best ? photoRefineRaw(best) : null;
}

function photoRefineRaw(g) {
  const from = g.hits.map((m) => photoKeyPos(m.n)).map(([c, r]) => [c - 1, r]);
  const h = photoFitH(from, g.hits.map((m) => [m.b.cx * PHOTO_Z / g.f, m.b.cy * PHOTO_Z / g.f]));
  return h ? { h, sign: g.sign, hits: g.hits.length, got: g.hits.map((m) => m.n), sure: g.s - g.hits.length, digit: (g.h * PHOTO_Z) / g.f } : null;
}

// ממקום המקשים לארבע פינות המסך. W,H = גודל המסך של הטלפון הזה, cutY = גובה מרכז חור המצלמה אם ידוע
function photoHalf(a) {
  const w = a.width >> 1;
  const h = a.height >> 1;
  const o = new ImageData(w, h);
  const s = a.width * 4;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * 2 * s + x * 8;
      const j = (y * w + x) * 4;
      for (let t = 0; t < 3; t++) o.data[j + t] = (a.data[i + t] + a.data[i + 4 + t] + a.data[i + s + t] + a.data[i + s + 4 + t]) / 4;
      o.data[j + 3] = 255;
    }
  }
  return o;
}

function photoFindScreen(src, W, H, cutY, turned) {
  // בתמונה מטושטשת ההילה של הספרות נדבקת, וסף גבוה יותר מפריד אותן
  const g = photoRawGrid(src) || (turned ? null : photoRawGrid(src, 0.45));
  if (!g) return null;
  // צילום מסך (גם מטלפון בצורה אחרת): אין מסגרת לחפש, התמונה היא המסך עצמו
  const [ax, ay] = photoMap(g.h, -1, 0);
  const [bx, by] = photoMap(g.h, 1, 0);
  const shape = src.height / src.width;
  if ((Math.abs(shape / (H / W) - 1) < 0.03 || (shape > 1.9 && shape < 2.45)) && Math.abs((ax + bx) / 2 / src.width - 0.5) < 0.015 && Math.abs(ay - by) < src.width * 0.006 && (bx - ax) / src.width > 0.42) {
    return { corners: [[0, 0], [src.width, 0], [src.width, src.height], [0, src.height]], asp: shape, info: { shot: true } };
  }
  // היחס האמיתי בין גובה לרוחב של הרשת, לפי עדשה רגילה של טלפון
  const f = 0.75 * Math.max(src.width, src.height);
  const cx = src.width / 2;
  const cy = src.height / 2;
  const v1 = [(g.h[0] - cx * g.h[6]) / f, (g.h[3] - cy * g.h[6]) / f, g.h[6]];
  const v2 = [(g.h[1] - cx * g.h[7]) / f, (g.h[4] - cy * g.h[7]) / f, g.h[7]];
  const k = Math.min(1.1, Math.max(0.45, Math.hypot(...v2) / Math.hypot(...v1)));
  // מסך מיושר זמני: 100 יחידות בין עמודות, (0,0) = הספרה 2
  const F = [g.h[0] / 100, g.h[1] / 100 / k, g.h[2], g.h[3] / 100, g.h[4] / 100 / k, g.h[5], g.h[6] / 100, g.h[7] / 100 / k];
  const X0 = -280;
  const Y0 = -680;
  // דוגמים כפול וממצעים: מנקה את הגרגירים של תמונה חשוכה
  const im = photoHalf(photoWarp(src, F, X0, Y0, 560, 1400, 2));
  const w = im.width;
  const hh = im.height;
  const L = new Float32Array(w * hh);
  for (let i = 0; i < L.length; i++) L[i] = im.data[i * 4] * 0.3 + im.data[i * 4 + 1] * 0.59 + im.data[i * 4 + 2] * 0.11;
  // תמונה חשוכה או בהירה מדי: מביאים את עוצמת הספרות לרמה קבועה, כדי שכל המדידות יהיו באותו קנה מידה
  const pad = [];
  for (let y = Math.max(0, -20 - Y0); y < Math.min(hh, 320 * k - Y0); y += 1) for (let x = 155; x < 405; x += 1) pad.push(L[y * w + x]);
  pad.sort((a, b) => a - b);
  const loud = g.sign > 0 ? pad[(pad.length * 0.995) | 0] : pad[(pad.length * 0.5) | 0];
  const gain = Math.min(2.6, Math.max(0.75, 215 / Math.max(1, loud)));
  for (let i = 0; i < L.length; i++) L[i] = Math.min(255, L[i] * gain);
  const at = (x, y) => L[Math.min(hh - 1, Math.max(0, Math.round(y - Y0))) * w + Math.min(w - 1, Math.max(0, Math.round(x - X0)))];
  // מעבר לאורך קו: dir מצביע פנימה למסך. חיובי = בפנים בהיר יותר (מסך מול מסגרת שחורה)
  const edge = (vert, pos, a, b, dir, lean = 0) => {
    let inn = 0;
    let out = 0;
    let n = 0;
    let ci = 0; // בכמה מהאורך רואים את המעבר: קצה אמיתי חוצה הכול, כיתוב תופס רק חלק
    let co = 0;
    let lv = 0; // כמה כהה מיד מחוץ לקצה: מסגרת של מסך היא שחורה
    for (let t = a; t <= b; t += 3) {
      let d = 0;
      for (let q = 1; q <= 4; q++) d += vert ? at(pos + dir * q, t) - at(pos - dir * q, t) : at(t, pos + lean * t + dir * q) - at(t, pos + lean * t - dir * q);
      d /= 4;
      if (d > 0) inn += Math.min(40, d);
      else out += Math.min(40, -d);
      lv += vert ? at(pos - dir * 3, t) : at(t, pos + lean * t - dir * 3);
      if (d > 1.5) ci++;
      if (d < -3) co++;
      n++;
    }
    return { inn: inn / n, out: out / n, ci: ci / n, co: co / n, lv: lv / n };
  };
  const y1 = Math.max(-330, -3.3 * 100 * k);
  const y2 = 100 * k * 3.4;
  const eL = {};
  const eR = {};
  for (let d = 140; d <= 250; d++) {
    eL[d] = edge(true, -d, y1, y2, 1);
    eR[d] = edge(true, d, y1, y2, -1);
  }
  const top = (e, d, key) => Math.max(...[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((q) => (e[d + q] ? e[d + q][key] - Math.abs(q) * 0.05 : 0)));
  let maxOut = 0;
  for (let d = 163; d <= 245; d++) maxOut = Math.max(maxOut, top(eL, d, 'out') + top(eR, d, 'out'));
  let dOut = 245;
  // מקשים רחבים מגיעים עד 150, ולכן קצה המסך מתחיל רק אחריהם
  for (let d = 163; d <= 245; d++) {
    if (maxOut > 12 && top(eL, d, 'out') + top(eR, d, 'out') > maxOut * 0.5) {
      dOut = d;
      break;
    }
  }
  let side = null;
  for (let d = 163; d <= Math.min(240, dOut + 6); d++) {
    const s = (top(eL, d, 'inn') + top(eR, d, 'inn')) * Math.exp(-(((d - 187) / 40) ** 2) / 2);
    if (!side || s > side.s) side = { d, s };
  }
  if (side.s < 2.2) side = { d: dOut < 245 ? Math.max(155, dOut * 0.955) : 186, s: 0 };
  const peak = (e, d) => {
    let m = d;
    for (let q = -5; q <= 5; q++) if (e[d + q] && e[d + q].inn > e[m].inn) m = d + q;
    return m;
  };
  // הקצה האמיתי הוא הקו החזק הפנימי ביותר. קווים חזקים אחריו הם גוף הטלפון, כיסוי שקוף או הצל שלו
  const inner = (e) => {
    let most = 0;
    for (let d = 160; d <= 235; d++) most = Math.max(most, e[d].inn);
    for (let d = 160; d <= 235; d++) {
      const q = e[d];
      if (q.inn < Math.max(4.5, most * 0.22) || q.ci < 0.7) continue;
      let m = d;
      for (let n = d; n <= d + 7; n++) if (e[n] && e[n].inn > e[m].inn) m = n;
      return m;
    }
    return 0;
  };
  let nl = inner(eL);
  let nr = inner(eR);
  if (nl && nr && Math.abs(nl - nr) > 14) {
    // צד אחד נתפס רחוק מדי: הולכים לפי מי שקרוב יותר
    if (nl > nr) nl = 0;
    else nr = 0;
  }
  if (nl && !nr) nr = peak(eR, nl);
  if (nr && !nl) nl = peak(eL, nr);
  if (nl && nr) side = { d: (nl + nr) / 2, s: side.s || 3 };
  let xl = nl && nr ? -nl : side.s ? -peak(eL, side.d) : -side.d;
  let xr = nl && nr ? nr : side.s ? peak(eR, side.d) : side.d;
  const width = xr - xl;
  const u = width / W; // יחידות לנקודה
  const tall = H * u;
  const xa = xl + width * 0.1;
  const xb = xr - width * 0.1;
  // שורת המצב: הכתמים הקטנים הכי גבוהים בתוך המסך
  let status = null;
  let tilt = 0;
  const seen = photoBlobs(im, g.sign, 1).blobs.map((b) => ({ x: b.cx + X0, y: b.cy + Y0, h: b.h, w: b.w, max: b.max }));
  // עוצמת הספרות: רעש של השולחן מסביב חלש ממנה בהרבה
  const strong = photoMedian(seen.filter((b) => Math.abs(b.x) < 125 && b.y > -20 && b.y < 320 * k && b.h > 12).map((b) => b.max)) || 40;
  const small = seen
    .filter((b) => b.h > 4 * u && b.h < 20 * u && b.x > xl + 8 && b.x < xr - 8 && b.y < -tall * 0.28 && b.y > -tall * 0.62).sort((a, b) => a.y - b.y);
  for (const b of small) {
    const row = small.filter((q) => Math.abs(q.y - b.y) < 7 * u);
    if (row.length >= 4 && row.length <= 16 && row.some((q) => q.x < xl + width * 0.24) && row.some((q) => q.x > xr - width * 0.24)) {
      const y = photoMedian(row.map((q) => q.y));
      const power = photoMedian(row.map((q) => q.max)) / strong;
      const t = (y - (cutY || 21) * u) / tall;
      // הראשונה מלמעלה שחזקה מספיק (רעש מגיע לחצי מעוצמת הספרות) ונמצאת במקום הגיוני: מעליה יש רק רעש, ומתחתיה כותרת ועיגולים
      if (power < 0.6 || t < -0.6 || t > -0.36) continue;
      status = y;
      // כמה השורה נטויה: חציון השיפועים בין צד שמאל לצד ימין
      const sl = [];
      row.filter((q) => q.x < xl + width * 0.4).forEach((q) => row.filter((r) => r.x > xr - width * 0.4).forEach((r) => sl.push((r.y - q.y) / (r.x - q.x))));
      tilt = sl.length > 3 ? photoMedian(sl) : 0;
      if (Math.abs(tilt) > 0.03) tilt = 0;
      break;
    }
  }
  const rimMax = Math.round(width * 0.13);
  // קו עליון ברור: הפנימי ביותר מעל המקשים שחוצה כמעט את כל הרוחב, ומיד מעליו שחור
  const clear = (from, to, dir) => {
    let best = null;
    for (const lean of [0, -0.012, 0.012, -0.024, 0.024, -0.036, 0.036]) {
      const e = {};
      const a = Math.min(from, to) - 9 - rimMax;
      const b = Math.max(from, to) + 9 + rimMax;
      for (let y = a; y <= b; y++) e[y] = edge(false, y, xa, xb, dir, lean);
      let most = 0;
      for (let y = Math.min(from, to); y <= Math.max(from, to); y++) if (e[y].ci > 0.7) most = Math.max(most, e[y].inn);
      for (let y = from; dir > 0 ? y >= to : y <= to; y -= dir) {
        const q = e[y];
        if (q.inn < Math.max(7, most * 0.3) || q.ci < 0.74 || q.lv > 62) continue;
        let m = y;
        for (let n = 0; n <= 7; n++) if (e[y - dir * n].inn > e[m].inn) m = y - dir * n;
        // ואחרי השחור חייב לבוא משהו בהיר: שולחן, מסגרת או כיסוי. אחרת זה קו שבתוך הטפט
        let after = 0;
        for (let n = 2; n <= rimMax; n++) if (e[m - dir * n] && e[m - dir * n].co > 0.6) after = Math.max(after, e[m - dir * n].out);
        if (after < 5) continue;
        const s = e[m].inn * e[m].ci * Math.exp(-((lean / 0.014) ** 2));
        if (!best || s > best.s) best = { y: m, s, lean, after, v: e[m].inn, ci: e[m].ci };
        break;
      }
    }
    return best;
  };
  const topLine = clear(Math.round(-width * 0.72), Math.round(Math.max(Y0 + 12, -width * 1.6)), 1);
  // שורה שנמצאת עמוק בתוך המסך היא כותרת ולא שורת מצב
  if (topLine && status !== null && (status - topLine.y > 52 * u || status < topLine.y)) {
    status = null;
    tilt = 0;
  }
  const want = status === null ? -tall * 0.46 : status - (cutY || 21) * u;
  const spread = status === null ? tall * 0.05 : (cutY ? 5 : 8) * u;
  // הטלפון שבתמונה יכול להיות קצר או ארוך מהטלפון הזה, ולכן כל קצה נמצא בנפרד:
  // מבפנים המסך, אחריו פס שחור דק, ואחריו השולחן (או מסגרת בהירה)
  const rimSide = side.s && dOut < 245 ? Math.max(4, dOut - side.d) : width * 0.03;
  // בצילום קצת עקום הקצוות נטויים, ולכן בודקים כמה שיפועים
  const rows = (lean, from, to, dir) => {
    const e = {};
    for (let y = from; y <= to; y++) e[y] = edge(false, y, xa, xb, dir, lean);
    return e;
  };
  // המעבר מהמסגרת השחורה לשולחן: אמור להיות במרחק דומה למה שנמדד בצדדים
  const rim = (e, y, dir, loose = 4) => {
    let v = 0;
    for (let d = 2; d <= rimMax; d++) {
      const q = e[y - dir * d];
      if (q && q.co > 0.6) v = Math.max(v, Math.min(14, q.out) * Math.exp(-((Math.max(0, Math.abs(d - rimSide) - loose) / (rimSide * 0.8 + 5)) ** 2)));
    }
    return v;
  };
  const real = (q) => (q.ci > 0.6 ? 1 : q.ci > 0.4 ? 0.5 : 0.1);
  const black = (q) => 7 * Math.exp(-Math.max(0, q.lv - 8) / 14);
  const leans = [0, -0.012, 0.012, -0.024, 0.024, -0.038, 0.038];
  let vert = null;
  let farT = null;
  // בלי שורת מצב לא יודעים איפה המקשים יושבים במסך, ולכן מחפשים בטווח רחב וסומכים על מה שרואים
  const free = status === null;
  const t1 = Math.round(free ? Math.max(Y0 + rimMax + 6, -width * 1.45) : want - spread * 2.2);
  const t2 = Math.round(free ? -width * 0.72 : want + spread * 2.2);
  for (const lean of leans) {
    const e = rows(lean, t1 - rimMax, t2, 1);
    for (let t = t1; t <= t2; t++) {
      // שורת המצב עצמה נראית כמו קצה: הקצה חייב להיות מעליה
      if (status !== null && t > status - 13 * u) continue;
      const a = e[t].inn * real(e[t]);
      const s = Math.min(18, a) + rim(e, t, 1) * 0.6 + (a > 2 ? black(e[t]) : 0) + (free ? 2.5 * Math.exp(-(((t - want) / (tall * 0.09)) ** 2) / 2) : 6 * Math.exp(-(((t - want) / spread) ** 2) / 2)) - Math.abs(lean) * 70;
      if (!vert || s > vert.s) vert = { s, t, a, lean };
      const o = e[t].out - Math.abs(lean) * 20;
      if (free && e[t].co > 0.7 && (!farT || o > farT.v + 0.4)) farT = { v: o, t, lean };
    }
  }
  // הקצה שנמצא רחוק מגבול הטלפון עצמו: זה קו שבתוך המסך
  if (vert.a < 4 || (free && farT && farT.v > 8 && vert.t - farT.t > rimMax)) {
    if (farT && farT.v > 8) Object.assign(vert, { t: farT.t + rimSide, lean: farT.lean });
    else Object.assign(vert, { t: want, lean: tilt });
  }
  // אם נתפס הקצה החיצוני של הפס השחור, הקצה של המסך עצמו נמצא מעט פנימה ממנו
  const inward = (at, lean, dir) => {
    const from = Math.min(at + dir * 3, at + dir * Math.round(width * 0.07));
    const to = Math.max(at + dir * 3, at + dir * Math.round(width * 0.07));
    const e = rows(lean, from, to, dir);
    let m = null;
    // כיסוי שקוף או מסגרת בהירה: פנימה מהם מתחיל הגוף השחור של הטלפון, ורק אחריו המסך
    for (let y = from; y <= to; y++) if (e[y].co > 0.65 && e[y].out > 9 && (!m || e[y].out > m.v)) m = { y: y + dir * Math.round(rimSide * 1.5), v: e[y].out };
    if (m) return m.y;
    for (let y = from; y <= to; y++) if (e[y].ci > 0.55 && e[y].inn > 5 && e[y].lv < 60 && (!m || e[y].inn > m.v)) m = { y, v: e[y].inn };
    return m ? m.y : at;

  };
  // גבול הטלפון ברור ורחוק מהקו שנמצא: הקו הוא חלק מהטפט
  const fake = topLine && farT && farT.v > 14 && topLine.after < farT.v * 0.5 && topLine.y - farT.t > rimMax;
  if (topLine && !fake) Object.assign(vert, { t: topLine.y, lean: topLine.lean, a: topLine.v });
  else if (free) vert.t = inward(vert.t, vert.lean, 1);
  let low = null;
  let far = null;
  const b1 = Math.round(Math.max(vert.t + width * 1.62, 100 * k * 3 + 45));
  const b2 = Math.round(Math.min(Y0 + hh - 8, vert.t + width * 2.45));
  for (const lean of leans) {
    const e = rows(lean, b1, b2 + rimMax, -1);
    for (let b = b1; b <= b2; b++) {
      const v = e[b].inn * real(e[b]);
      const r = rim(e, b, -1, width * 0.1); // הסנטר של הטלפון עבה מהצדדים
      const near = Math.exp(-((((b - vert.t) / tall - 1) / 0.12) ** 2) / 2);
      const s = Math.min(18, v) + (v > 2 ? r + black(e[b]) : 0) + 2 * near - Math.abs(lean) * 70;
      // מחוץ לקצה של המסך תמיד שחור. קו שאחריו בהיר הוא הקצה של הכיסוי
      if (e[b].lv < 75 && (!low || s > low.s)) low = { s, b, bb: v, r, lean };
      const o = e[b].out - Math.abs(lean) * 20;
      if (e[b].co > 0.7 && (!far || o > far.v + 0.4)) far = { v: o, b, lean };
    }
  }
  vert.b = vert.t + tall;
  if (low && low.bb >= 4.5 && (low.r > 4 || !far || far.v < 8)) Object.assign(vert, { b: low.b, leanB: low.lean });
  // מסך שחור מול מסגרת שחורה: אין קצה פנימי, אז הולכים מקצה הטלפון פנימה
  else if (far && far.v > 8) Object.assign(vert, { b: far.b - rimSide * 1.3, leanB: far.lean });
  const lowLine = clear(b1, b2, -1);
  if (lowLine) Object.assign(vert, { b: lowLine.y, leanB: lowLine.lean });
  // אין שום דבר בהיר מתחת: תחתית הטלפון נחתכה מהתמונה. לוקחים עד סוף התמונה, ולא עד הקו של כפתור החירום
  if (!lowLine && !far && (!low || low.r < 1)) {
    for (let y = b1; y <= b2; y++) {
      if (photoMap(F, 0, y)[1] < src.height - 2) continue;
      Object.assign(vert, { b: Math.max(y, vert.t + tall), leanB: 0 });
      break;
    }
  }
  vert.bb = low ? low.bb : 0;
  // כל קצה יכול להיות מעט נטוי: מודדים אותו בשני חצאים
  const line = (isV, pos, a, b, dir, slope) => {
    const mid = (a + b) / 2;
    const half = (p, q) => {
      let m = null;
      for (let o = -9; o <= 9; o++) {
        const v = edge(isV, pos + o, p, q, dir).inn - Math.abs(o) * 0.12;
        if (!m || v > m.v) m = { v, o };
      }
      return m;
    };
    const p = half(a, mid);
    const q = half(mid, b);
    if (p.v < (isV ? 5 : 10) || q.v < (isV ? 5 : 10) || (!isV && Math.abs(p.o - q.o) > 2)) return [[a, pos + (slope || 0) * (a - mid)], [b, pos + (slope || 0) * (b - mid)]];
    return [[(a + mid) / 2, pos + p.o], [(mid + b) / 2, pos + q.o]];
  };
  const lv = [line(true, xl, vert.t + tall * 0.1, vert.b - tall * 0.1, 1), line(true, xr, vert.t + tall * 0.1, vert.b - tall * 0.1, -1)];
  const lh = [line(false, vert.t, xa, xb, 1, vert.lean), line(false, vert.b, xa, xb, -1, vert.leanB)];
  const cross = (v, o) => {
    // v: x = f(y) , o: y = f(x)
    const mv = (v[1][1] - v[0][1]) / (v[1][0] - v[0][0]);
    const mo = (o[1][1] - o[0][1]) / (o[1][0] - o[0][0]);
    let x = v[0][1];
    let y = o[0][1];
    for (let i = 0; i < 6; i++) {
      x = v[0][1] + mv * (y - v[0][0]);
      y = o[0][1] + mo * (x - o[0][0]);
    }
    return photoMap(F, x, y);
  };
  return { corners: [cross(lv[0], lh[0]), cross(lv[1], lh[0]), cross(lv[1], lh[1]), cross(lv[0], lh[1])], asp: Math.min(2.45, Math.max(1.6, (vert.b - vert.t) / width)), info: { rimSide, low, far, k, width, tilt: tilt * 100, side: side.s, dOut, status, want, top: vert.t, a: vert.a, bb: vert.bb } };
}

// ---------- מה כתוב: משווים את הטקסט שבתמונה לניסוחים המוכרים ולכיתובים של הטלפון עצמו ----------
const PHOTO_PHRASES = {
  title: ['הזן PIN', 'Wrong PIN', 'PIN שגוי', 'קוד PIN שגוי', 'PIN required after device restarts', 'הזן/י קוד', 'הזן/י קוד גישה', 'הזן/י את קוד הגישה', 'הזן/י סיסמה', 'הזן קוד גישה', 'הזן קוד אימות', 'Touch ID or Enter Passcode', 'Swipe up for Face ID or Enter Passcode', 'Please enter your PIN', 'Please Enter Your PIN', 'הזן קוד PIN', 'הזן את קוד ה-PIN', 'הזן את קוד הגישה', 'הזן סיסמה', 'הזן את הסיסמה', 'יש להזין קוד אימות', 'יש להזין את קוד האימות', 'יש להזין קוד גישה', 'יש להזין PIN', 'יש להזין קוד', 'הזן את קוד מסך הנעילה', 'הזנת קוד גישה', 'הזנת PIN', 'הקש PIN', 'הזן קוד', 'הזן קוד PIN או השתמש בטביעת אצבע', 'הזן PIN או השתמש בטביעת אצבע', 'השתמש בטביעת אצבע או הזן PIN', 'יש להשתמש בטביעת אצבע או להזין קוד אימות', 'Enter PIN', 'Enter your PIN', 'Enter PIN or use fingerprint', 'Enter PIN or use fingerprint to unlock', 'Enter PIN or use Face unlock', 'Use fingerprint or enter PIN', 'Use fingerprint or PIN', 'Unlock with PIN or fingerprint', 'Unlock with PIN', 'Enter password', 'Enter passcode', 'Enter Passcode', 'Enter PIN code', 'Enter screen lock password', 'Enter lock screen password', 'PIN'],
  sub: ['קוד ה-PIN שלך מכיל לפחות 4 ספרות.', 'קוד ה-PIN שלך מכיל לפחות 4 ספרות', 'ה-PIN שלך מכיל לפחות 4 ספרות.', 'קוד ה-PIN שלך מכיל 4 ספרות לפחות.', 'קוד ה-PIN שלך מכיל לפחות 6 ספרות.', 'iPhone requires your passcode after restarting', 'Your PIN contains at least 4 digits.', 'Your PIN contains at least 4 digits', 'ה-PIN מכיל לפחות 4 ספרות.', 'קוד ה-PIN מכיל לפחות 4 ספרות.', 'PIN contains at least 4 digits', 'Your passcode is required to enable Face ID', 'Your passcode is required when iPhone restarts', 'כדי לאבטח את המידע', 'קוד ה-PIN נדרש לאחר הפעלה מחדש', 'יש להזין קוד אימות אחרי הפעלה מחדש', 'השתמש בזיהוי פנים או הזן PIN', 'נעול', 'המכשיר נעול', 'הקש למעלה כדי להשתמש בזיהוי פנים', 'פתיחה באמצעות טביעת אצבע', 'או השתמש בטביעת אצבע', 'או פתח באמצעות טביעת אצבע', 'Tap above to use Face unlock', 'Unlock with PIN or fingerprint', 'Or unlock with fingerprint', 'or use fingerprint', 'PIN required after restart', 'PIN required after device restarts', 'PIN is required after device restarts', 'Device locked', 'For added security, enter PIN', 'Use Face unlock or enter PIN'],
  emer: ['שיחת חירום', 'חירום', 'מקרה חירום', 'שיחות חירום', 'Emergency call', 'EMERGENCY CALL', 'Emergency Call', 'Emergency', 'EMERGENCY', 'SOS'],
  back: ['חזרה', 'חזור', 'הקודם', 'ביטול', 'BACK', 'Back', 'CANCEL', 'Cancel'],
  del: ['מחק', 'מחיקה', 'DELETE', 'Delete'],
  ok: ['אישור', 'OK', 'Enter', 'Done', 'סיום']
};

function photoTextShape(text, cut, font) {
  // תמונת עזר של הטקסט: 24 שורות, רוחב לפי האותיות
  const c = document.createElement('canvas');
  const g = c.getContext('2d', { willReadFrequently: true });
  // בטלפון בעברית שורה מעורבת מוצגת מימין לשמאל: PIN יושב בצד שמאל
  const dir = /[א-ת]/.test(text) ? 'rtl' : 'ltr';
  g.textAlign = 'left';
  g.direction = dir;
  const px = 40;
  g.font = `500 ${px}px ${font}, sans-serif`;
  const m = g.measureText(text);
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const vis = cut ? Math.min(w, cut * h) : w;
  c.width = Math.max(4, Math.ceil(vis));
  c.height = Math.max(4, Math.ceil(h));
  g.direction = dir;
  g.textAlign = 'left';
  g.font = `500 ${px}px ${font}, sans-serif`;
  g.fillStyle = '#fff';
  g.fillText(text, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
  const d = g.getImageData(0, 0, c.width, c.height);
  return { w: vis, h, full: w, data: d };
}

function photoGridOf(get, w, h, cols, rows) {
  const o = new Float32Array(cols * rows);
  let s = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let v = 0;
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) v += get(Math.min(w - 1, ((c + (b + 0.5) / 3) / cols) * w) | 0, Math.min(h - 1, ((r + (a + 0.5) / 3) / rows) * h) | 0);
      o[r * cols + c] = v;
      s += v;
    }
  }
  const mean = s / o.length;
  let q = 0;
  for (let i = 0; i < o.length; i++) {
    o[i] -= mean;
    q += o[i] * o[i];
  }
  q = Math.sqrt(q) || 1;
  for (let i = 0; i < o.length; i++) o[i] /= q;
  return o;
}

function photoSame(a, b, cols, rows) {
  // הזזה קטנה לצדדים מפצה על גופן מעט שונה
  let best = 0;
  for (let dx = -3; dx <= 3; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      let s = 0;
      for (let r = Math.max(0, dy); r < Math.min(rows, rows + dy); r++) for (let c = Math.max(0, dx); c < Math.min(cols, cols + dx); c++) s += a[r * cols + c] * b[(r - dy) * cols + c - dx];
      if (s > best) best = s;
    }
  }
  return best;
}

// ערוץ אחד: מינימום או מקסימום בחלון ריבועי (לניקוי מה שדק מהרקע ולהפך)
function photoMorph(a, w, h, r, max) {
  const run = (src, n, m, sn, sm) => {
    const o = new Float32Array(src.length);
    const q = new Int32Array(n);
    for (let j = 0; j < m; j++) {
      let head = 0;
      let tail = 0;
      const at = (i) => (max ? src[j * sm + i * sn] : -src[j * sm + i * sn]);
      for (let i = 0; i < n + r; i++) {
        if (i < n) {
          const v = at(i);
          while (tail > head && at(q[tail - 1]) <= v) tail--;
          q[tail++] = i;
        }
        const c = i - r;
        if (c < 0) continue;
        while (q[head] < c - r) head++;
        o[j * sm + c * sn] = src[j * sm + q[head] * sn];
      }
    }
    return o;
  };
  return run(run(a, w, h, 1, w), h, w, w, 1);
}

// האותיות בלבד: בלי הטפט שמתחתן ובלי הכפילות החלשה שהזכוכית מוסיפה
function photoCleanText(src, h, q, sign) {
  const z = 3;
  const pad = 2;
  const im = photoWarp(src, h, q.cx - q.px - q.w / 2 - pad, q.cy - q.py - q.h / 2 - pad, q.w + pad * 2, q.h + pad * 2, z);
  const w = im.width;
  const hh = im.height;
  const L = new Float32Array(w * hh);
  for (let i = 0; i < L.length; i++) L[i] = sign * (im.data[i * 4] * 0.3 + im.data[i * 4 + 1] * 0.59 + im.data[i * 4 + 2] * 0.11);
  const r = Math.max(4, Math.round(q.h * 0.28));
  const base = photoMorph(photoMorph(L, w, hh, r, false), w, hh, r, true);
  const v = L.map((p, i) => p - base[i]);
  const s = Array.from(v).sort((a, b) => a - b);
  const hi = Math.max(10, s[(s.length * 0.97) | 0]);
  let on = 0;
  for (let i = 0; i < v.length; i++) {
    v[i] = Math.min(1, Math.max(0, (v[i] / hi - 0.42) / 0.33));
    on += v[i];
  }
  const cols = Array.from({ length: w }, (_, x) => { let t = 0; for (let y = 0; y < hh; y++) t += v[y * w + x]; return t; });
  const rows = Array.from({ length: hh }, (_, y) => { let t = 0; for (let x = 0; x < w; x++) t += v[y * w + x]; return t; });
  const span = (a, min) => [a.findIndex((t) => t > min), a.length - 1 - a.slice().reverse().findIndex((t) => t > min)];
  const [x0, x1] = span(cols, 1.2);
  const [y0, y1] = span(rows, Math.max(1.5, (on / hh) * 0.22));
  if (x0 < 0 || y0 < 0 || x1 - x0 < 8 || y1 - y0 < 8) return { v, w, x0: 0, x1: w - 1, y0: 0, y1: hh - 1 };
  return { v, w, x0, x1, y0, y1 };
}

// הכיתוב כמו שהוא בתמונה, בלי ניקוי: טוב יותר לשורות ארוכות וקטנות
function photoPlainText(src, h, q, sign) {
  const im = photoWarp(src, h, q.cx - q.px - q.w / 2, q.cy - q.py - q.h / 2, q.w, q.h, 3);
  const L = new Float32Array(im.width * im.height);
  for (let i = 0; i < L.length; i++) L[i] = sign * (im.data[i * 4] * 0.3 + im.data[i * 4 + 1] * 0.59 + im.data[i * 4 + 2] * 0.11);
  const s = Array.from(L).sort((a, b) => a - b);
  const lo = s[(s.length * 0.3) | 0];
  const hi = Math.max(lo + 10, s[(s.length * 0.97) | 0]);
  return { v: L.map((p) => Math.min(1, Math.max(0, (p - lo) / (hi - lo)))), w: im.width, x0: 0, x1: im.width - 1, y0: 0, y1: im.height - 1 };
}

// קוראים בשתי הדרכים ולוקחים את הקריאה הבטוחה יותר
function photoReadText(src, h, q, sign, words) {
  const a = photoReadShape(photoPlainText(src, h, q, sign), q, words);
  const b = photoReadShape(photoCleanText(src, h, q, sign), q, words);
  return !a || (b && b.v > a.v) ? b : a;
}

function photoReadShape(T, q, words) {
  const get = (x, y) => T.v[(y + T.y0) * T.w + x + T.x0];
  const im = { width: T.x1 - T.x0 + 1, height: T.y1 - T.y0 + 1 };
  const ratio = im.width / im.height;
  const rows = 12;
  const cols = Math.min(170, Math.max(16, Math.round(ratio * rows * 0.9)));
  const me = photoGridOf(get, im.width, im.height, cols, rows);
  let best = null;
  const all = [];
  const fonts = ['system-ui', 'Roboto'];
  words.forEach(({ text, role }) => fonts.forEach((font) => {
    const t = photoTextShape(text, 0, font);
    const r = t.w / t.h;
    // ארוך בהרבה ממה שנראה: כותרת שנגללת, משווים רק את ההתחלה
    const long = r > ratio * 1.12 && q.w > 170;
    if (!long && Math.abs(r / ratio - 1) > 0.2) return;
    // הסוף הדהוי של כותרת נגללת: לא יודעים בדיוק איפה היא נחתכה
    const shapes = long ? [0.88, 0.94, 1, 1.06, 1.12].map((k) => photoTextShape(text, ratio * k, font).data) : [t.data];
    const v = Math.max(...shapes.map((d) => photoSame(me, photoGridOf((x, y) => d.data[(y * d.width + x) * 4 + 3] / 255, d.width, d.height, cols, rows), cols, rows))) - (long ? 0.04 : Math.abs(r / ratio - 1) * 0.5) + (role === q.role ? 0.05 : 0);
    all.push({ v, text, role });
    if (!best || v > best.v) best = { v, text, role };
  }));
  if (!best) return null;
  // כמה הוא עדיף על הניסוח השונה הבא (לא על אותה התחלה)
  const key = best.text.slice(0, 12).toLowerCase();
  best.gap = best.v - Math.max(0, ...all.filter((a) => a.text.slice(0, 12).toLowerCase() !== key).map((a) => a.v));
  return best;
}

// ---------- הרקע: מוחקים את המקשים והכיתובים ומשלימים מהסביבה ----------
// מה לא שייך לטפט ליד הקצוות: פס מסגרת שנכנס פנימה, ואי שחור (אייפון) או מגרעת סביב המצלמה
function photoEdgeMask(flat, res) {
  const z = PHOTO_Z;
  const W = res.W;
  const H = res.H;
  const lum = (x, y) => {
    const i = (Math.min(flat.height - 1, Math.max(0, Math.round(y * z))) * flat.width + Math.min(flat.width - 1, Math.max(0, Math.round(x * z)))) * 4;
    return flat.data[i] * 0.3 + flat.data[i + 1] * 0.59 + flat.data[i + 2] * 0.11;
  };
  const line = (f) => photoMedian(Array.from({ length: 41 }, (_, i) => f(0.2 + (i / 40) * 0.6)));
  const out = [];
  // קצה: כמה נקודות פנימה השורה עדיין כהה בהרבה ממה שאחריה
  const deep = (f) => {
    const base = line((t) => f(t, 30));
    if (base < 24) return 0;
    let d = 0;
    for (let i = 0; i <= 22; i++) if (line((t) => f(t, i)) < base * 0.8) d = i + 1;
    return d && d < 22 ? d + 4 : 0;
  };
  const b = deep((t, d) => lum(W * t, H - 1 - d));
  const l = deep((t, d) => lum(d, H * t));
  const r = deep((t, d) => lum(W - 1 - d, H * t));
  if (b) out.push([W / 2, H, W, b]);
  if (l) out.push([0, H / 2, l, H]);
  if (r) out.push([W, H / 2, r, H]);
  // האי: כתם שחור רחב באמצע למעלה, כשמסביבו בהיר יותר
  const around = photoMedian([-0.36, -0.32, 0.32, 0.36].flatMap((t) => [16, 24, 32, 50].map((y) => lum(W / 2 + W * t, y))));
  if (around > 30) {
    for (let y = 60; y >= 14; y -= 2) {
      const dark = [-0.1, -0.06, 0.06, 0.1].filter((t) => lum(W / 2 + W * t, y) < around * 0.45).length;
      if (dark >= 3) {
        out.push([W / 2, 0, W * 0.2, y + 9]);
        break;
      }
    }
  }
  return out;
}

// עיגול שחור קטן בחלק העליון שמסביבו בהיר יותר מכל הכיוונים
function photoHole(flat, res) {
  const z = PHOTO_Z;
  const lum = (x, y) => {
    const i = (Math.min(flat.height - 1, Math.max(0, Math.round(y * z))) * flat.width + Math.min(flat.width - 1, Math.max(0, Math.round(x * z)))) * 4;
    return flat.data[i] * 0.3 + flat.data[i + 1] * 0.59 + flat.data[i + 2] * 0.11;
  };
  const ring = (x, y, r) => Array.from({ length: 12 }, (_, i) => lum(x + Math.cos((i / 6) * Math.PI) * r, y + Math.sin((i / 6) * Math.PI) * r));
  let best = null;
  for (const cx of [res.W / 2, 26, 34, res.W - 34, res.W - 26]) {
    for (let y = 12; y <= 60; y += 2) {
      for (let x = cx - 6; x <= cx + 6; x += 2) {
        // חציון, כי בעדשה יש לפעמים נקודת בוהק
        const core = photoMedian([lum(x, y), ...ring(x, y, 2.5), ...ring(x, y, 4.5)]);
        for (const r of [10, 13, 16, 19, 22, 25]) {
          if (y - r < 0) continue;
          const out = ring(x, y, r).sort((a, b) => a - b)[2];
          const v = out - core;
          if (v > 14 && core < out * 0.72 && (!best || v > best.v * 1.12)) best = { v, x, y, r };
        }
      }
    }
  }
  return best ? [[best.x, best.y, best.r + 6]] : [];
}

// נשארה מסגרת שחורה בתוך המסך (למשל צילום שנחתך צמוד לטלפון): מוצאים את הקצה האמיתי של כל צד.
// מאמינים רק לקצה עם פינות מעוגלות, כי פס כהה עם פינות כאלה הוא תמיד גוף הטלפון ולא חלק מהטפט
function photoTrim(flat, W, H, cropped) {
  const z = PHOTO_Z;
  const lum = (x, y) => {
    const i = (Math.min(flat.height - 1, Math.max(0, Math.round(y * z))) * flat.width + Math.min(flat.width - 1, Math.max(0, Math.round(x * z)))) * 4;
    return flat.data[i] * 0.3 + flat.data[i + 1] * 0.59 + flat.data[i + 2] * 0.11;
  };
  const sides = {
    t: { len: W, max: H * 0.16, f: (t, d) => lum(t, d) },
    b: { len: W, max: H * 0.16, f: (t, d) => lum(t, H - d) },
    l: { len: H, max: W * 0.12, f: (t, d) => lum(d, t) },
    r: { len: H, max: W * 0.12, f: (t, d) => lum(W - d, t) }
  };
  // קצה בחלק אחד של הצד: מבחוץ שחור, מבפנים בהיר יותר, לכל האורך
  const half = (s, a, b) => {
    const ts = Array.from({ length: 25 }, (_, i) => s.len * (a + ((b - a) * i) / 24));
    const all = [];
    for (let d = 3; d <= s.max; d += 0.5) {
      const out = ts.map((t) => s.f(t, d - 2.5));
      const step = ts.map((t, i) => s.f(t, d + 2.5) - out[i]);
      if (photoMedian(out) > 42 || step.filter((v) => v > 6).length < 18) continue;
      const v = photoMedian(step);
      if (v > 11) all.push({ v, d, out: photoMedian(out) });
    }
    // כל קפיצה פעם אחת, באמצע שלה
    return all.filter((a) => !all.some((b) => Math.abs(a.d - b.d) < 5 && (b.v > a.v || (b.v === a.v && b.d < a.d))))
      .map((a) => ({ ...a, d: photoMedian(all.filter((q) => Math.abs(q.d - a.d) < 5 && q.v > a.v * 0.9).map((q) => q.d)) }));
  };
  const line = {};
  Object.keys(sides).forEach((k) => {
    const second = half(sides[k], 0.54, 0.84);
    // אותו קו בשני החצאים. קו שיש רק בחצי אחד הוא חלק מהטפט
    half(sides[k], 0.16, 0.46).forEach((p) => second.forEach((q) => {
      const v = Math.min(p.v, q.v) - Math.abs(p.d - q.d);
      if (Math.abs(p.d - q.d) < 9 && (!line[k] || v > line[k].s)) line[k] = { s: v, p: p.d, q: q.d, v: Math.min(p.v, q.v), out: Math.max(p.out, q.out) };
    }));
  });
  if (!Object.keys(line).length) return null;
  const at = (k, t) => (line[k] ? line[k].p + ((t - 0.31) / 0.38) * (line[k].q - line[k].p) : 0);
  // פינה: נקודת החיתוך של שני הצדדים, ומה שממש בתוכה עדיין שחור
  const corner = (v, h) => {
    let x = at(v, h === 't' ? 0 : 1);
    let y = at(h, v === 'l' ? 0 : 1);
    x = v === 'l' ? x : W - x;
    y = h === 't' ? y : H - y;
    const sx = v === 'l' ? 1 : -1;
    const sy = h === 't' ? 1 : -1;
    const e = line[h] || line[v];
    // לאורך שני הצדדים, מעט אחרי העיגול, כבר חייבים לראות מסך. רק הפינה עצמה חסרה
    const beside = [lum(x + sx * W * 0.25, y + sy * 5), lum(x + sx * 6, y + sy * W * 0.25)];
    const cut = e && e.out + Math.min(e.v, Math.min(...beside) - e.out) * 0.5;
    const dark = e && Math.min(...beside) > e.out + 9 && [[3, 3], [4, 6], [6, 4], [2, 5], [5, 2], [5, 5]].filter(([a, b]) => {
      const q = lum(x + sx * a, y + sy * b);
      return q < cut || beside.some((v) => Math.abs(v - q) > 25);
    }).length > 3;
    return { x, y, round: Boolean(dark) };
  };
  const c = { tl: corner('l', 't'), tr: corner('r', 't'), br: corner('r', 'b'), bl: corner('l', 'b') };
  // בתמונה חתוכה קו חזק וישר מספיק שפינה אחת תהיה ברורה: בשנייה יש לפעמים בוהק או כיסוי שקוף
  const fits = (k, a, b) => (a.round && b.round) || (cropped && (a.round || b.round) && line[k] && line[k].v > 22 && Math.abs(line[k].p - line[k].q) < 4);
  const ok = { t: fits('t', c.tl, c.tr), b: fits('b', c.bl, c.br), l: fits('l', c.tl, c.bl), r: fits('r', c.tr, c.br) };
  const bad = Object.keys(line).filter((k) => !ok[k]);
  if (bad.length) {
    bad.forEach((k) => delete line[k]);
    if (!Object.keys(line).length) return null;
  }
  // פחות מנקודה וחצי זה לא מסגרת
  if (Object.values(line).every((q) => Math.max(q.p, q.q) < 3.6)) return null;
  return [['l', 't'], ['r', 't'], ['r', 'b'], ['l', 'b']].map(([v, h]) => {
    const q = corner(v, h);
    return [q.x, q.y];
  });
}

function photoBackground(flat, res) {
  const s = 2 * PHOTO_Z;
  const w = Math.round(flat.width / s);
  const h = Math.round(flat.height / s);
  const k = s / PHOTO_Z; // נקודות לתא
  const mask = new Uint8Array(w * h);
  const hide = (cx, cy, rx, ry) => {
    for (let y = Math.max(0, Math.floor((cy - ry) / k)); y < Math.min(h, (cy + ry) / k); y++) for (let x = Math.max(0, Math.floor((cx - rx) / k)); x < Math.min(w, (cx + rx) / k); x++) mask[y * w + x] = 1;
  };
  const G = res.grid;
  const c = res.circle;
  for (let i = 0; i < 12; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = G.cx + (col - 1) * G.dx;
    const y = G.y0 + row * G.dy;
    if (c) hide(x, y + c.oy, c.rx + 4, c.ry + 4);
    else if (row < 3 || col === 1) hide(x, y + (res.letters ? 7 : 0), 17, res.letters ? 25 : 18);
  }
  if (res.dots) hide(res.dots.cx, res.dots.y, ((res.dots.n - 1) * res.dots.step) / 2 + res.dots.size, res.dots.size);
  res.items.forEach((q) => hide(q.cx, q.cy, q.w / 2 + 6, q.h / 2 + 5));
  res.items.forEach((q) => q.pill && hide(q.pill.cx, q.pill.cy, q.pill.w / 2 + 5, q.pill.h / 2 + 5));
  hide(res.W / 2, 0, res.W, 38);
  // חור המצלמה של הטלפון שצולם: לטלפון של הקוסם כבר יש חור משלו
  photoHole(flat, res).forEach(([x, y, r]) => hide(x, y, r, r));
  // השוליים והפינות המעוגלות: שם נכנסת המסגרת של הטלפון שצולם. משלימים אותם מתוך המסך
  hide(res.W / 2, res.H, res.W, 16);
  hide(0, res.H / 2, 9, res.H);
  hide(res.W, res.H / 2, 9, res.H);
  const R = res.W * 0.17;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = Math.min(x * k, res.W - x * k);
      const py = Math.min(y * k, res.H - y * k);
      if (px < R && py < R && Math.hypot(R - px, R - py) > R - 9) mask[y * w + x] = 1;
    }
  }
  photoEdgeMask(flat, res).forEach(([x, y, rx, ry]) => hide(x, y, rx, ry));
  let lev = [];
  const small = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = [0, 0, 0];
      let n = 0;
      for (let b = 0; b < s; b++) {
        for (let a = 0; a < s; a++) {
          const i = (Math.min(flat.height - 1, y * s + b) * flat.width + Math.min(flat.width - 1, x * s + a)) * 4;
          for (let t = 0; t < 3; t++) v[t] += flat.data[i + t];
          n++;
        }
      }
      for (let t = 0; t < 3; t++) small[(y * w + x) * 3 + t] = v[t] / n;
      // שולי המסך עלולים לכלול מעט מהמסגרת
      if (x < 2 || x > w - 3 || y > h - 3) mask[y * w + x] = 1;
      if (!mask[y * w + x]) lev.push((v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11) / n);
    }
  }
  if (lev.length < w * h * 0.12) {
    if (c && c.solid) c.solid = c.solid.map(Math.round);
    return '';
  }
  lev = lev.sort((a, b) => a - b);
  // כמה פרטים יש ברקע: טפט מטושטש מוחלק, טפט חד נשאר חד
  const fine = [];
  for (let y = 4; y < h - 4; y += 2) {
    for (let x = 4; x < w - 4; x += 2) {
      const i = y * w + x;
      if (mask[i] || mask[i - 4] || mask[i + 4] || mask[i - 4 * w] || mask[i + 4 * w]) continue;
      const q = (j) => small[j * 3] * 0.3 + small[j * 3 + 1] * 0.59 + small[j * 3 + 2] * 0.11;
      fine.push(Math.abs(q(i) - (q(i - 4) + q(i + 4) + q(i - 4 * w) + q(i + 4 * w)) / 4));
    }
  }
  fine.sort((a, b) => a - b);
  const sharp = fine.length ? fine[(fine.length * 0.9) | 0] : 0;
  const soft = sharp < 2.5 ? 6 : sharp < 6 ? 3 : 1;
  res.sharp = sharp;
  // השלמה: פירמידה של ממוצעים, מהגס לעדין
  const levels = [{ w, h, v: small, m: Float32Array.from(mask, (q) => (q ? 0 : 1)) }];
  while (levels[levels.length - 1].w > 2 && levels[levels.length - 1].h > 2) {
    const p = levels[levels.length - 1];
    const W2 = Math.ceil(p.w / 2);
    const H2 = Math.ceil(p.h / 2);
    const v = new Float32Array(W2 * H2 * 3);
    const m = new Float32Array(W2 * H2);
    for (let y = 0; y < p.h; y++) {
      for (let x = 0; x < p.w; x++) {
        const i = y * p.w + x;
        const j = (y >> 1) * W2 + (x >> 1);
        m[j] += p.m[i];
        for (let t = 0; t < 3; t++) v[j * 3 + t] += p.v[i * 3 + t] * p.m[i];
      }
    }
    for (let j = 0; j < m.length; j++) {
      if (m[j] > 0) for (let t = 0; t < 3; t++) v[j * 3 + t] /= m[j];
      m[j] = Math.min(1, m[j]);
    }
    levels.push({ w: W2, h: H2, v, m });
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const p = levels[l];
    const q = levels[l + 1];
    for (let y = 0; y < p.h; y++) {
      for (let x = 0; x < p.w; x++) {
        const i = y * p.w + x;
        if (p.m[i] >= 1) continue;
        const X = Math.min(q.w - 1, Math.max(0, (x - 0.5) / 2));
        const Y = Math.min(q.h - 1, Math.max(0, (y - 0.5) / 2));
        const a = X | 0;
        const b = Y | 0;
        const a2 = Math.min(q.w - 1, a + 1);
        const b2 = Math.min(q.h - 1, b + 1);
        for (let t = 0; t < 3; t++) {
          const up = (q.v[(b * q.w + a) * 3 + t] * (1 - X + a) + q.v[(b * q.w + a2) * 3 + t] * (X - a)) * (1 - Y + b) + (q.v[(b2 * q.w + a) * 3 + t] * (1 - X + a) + q.v[(b2 * q.w + a2) * 3 + t] * (X - a)) * (Y - b);
          p.v[i * 3 + t] = p.v[i * 3 + t] * p.m[i] + up * (1 - p.m[i]);
        }
      }
    }
  }
  // צילום מרים את השחור ומעמעם את הלבן: מחזירים לטווח של המסך
  const black = lev[(lev.length * 0.02) | 0];
  const lift = black < 60 ? black * 0.85 : 0;
  // ספרות צבועות כהות מלבן, ולכן גם הן לא 255
  const ref = res.color && res.sign > 0 ? res.color[0] * 0.3 + res.color[1] * 0.59 + res.color[2] * 0.11 : 255;
  const gain = ref / Math.max(120, (res.white || 255) - lift);
  if (c && c.solid) c.solid = c.solid.map((v) => Math.round(Math.min(255, Math.max(0, (v - lift) * gain))));
  if (soft === 1) return photoRepaintSharp(flat, res, lift, gain);
  return photoRepaint(small, w, h, lift, gain, soft, res);
}

// טפט עם צורות חדות: מציירים אותו מחדש בנקודה לנקודה. מוחקים רק את הקווים של הספרות עצמן (ולא מלבן שלם),
// מחליקים את השטחים ושומרים על הקצוות. כך יוצא ציור נקי בלי גרגירים ובלי מריחה
function photoRepaintSharp(flat, res, lift, gain) {
  const Z = PHOTO_Z;
  const w = Math.round(flat.width / Z);
  const h = Math.round(flat.height / Z);
  const n = w * h;
  const v = [0, 1, 2].map(() => new Float32Array(n));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let t = 0; t < 3; t++) {
        let s = 0;
        for (let b = 0; b < Z; b++) for (let a = 0; a < Z; a++) s += flat.data[(Math.min(flat.height - 1, y * Z + b) * flat.width + Math.min(flat.width - 1, x * Z + a)) * 4 + t];
        v[t][y * w + x] = s / Z / Z;
      }
    }
  }
  const mask = new Uint8Array(n);
  const box = (cx, cy, rx, ry, f) => {
    for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(h, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(w, cx + rx); x++) f(y * w + x);
  };
  // כתב: מה שבולט מעל הרקע הקרוב ודק
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = res.sign * (v[0][i] * 0.3 + v[1][i] * 0.59 + v[2][i] * 0.11);
  const base = photoMorph(photoMorph(L, w, h, 5, false), w, h, 5, true);
  const ink = new Float32Array(n);
  const mark = (i) => { if (L[i] - base[i] > 9) ink[i] = 1; };
  const G = res.grid;
  const c = res.circle;
  for (let i = 0; i < 12; i++) {
    const x = G.cx + ((i % 3) - 1) * G.dx;
    const y = G.y0 + Math.floor(i / 3) * G.dy;
    if (c) box(x, y + c.oy, c.rx + 4, c.ry + 4, (j) => { mask[j] = 1; });
    else box(x, y + (res.letters ? 7 : 0), 24, res.letters ? 30 : 22, mark);
  }
  if (res.dots) box(res.dots.cx, res.dots.y, ((res.dots.n - 1) * res.dots.step) / 2 + res.dots.size * 1.4, res.dots.size * 1.3, mark);
  res.items.forEach((q) => box(q.cx, q.cy, q.w / 2 + 9, q.h / 2 + 8, mark));
  res.items.forEach((q) => q.pill && box(q.pill.cx, q.pill.cy, q.pill.w / 2 + 4, q.pill.h / 2 + 4, (j) => { mask[j] = 1; }));
  box(res.W / 2, 0, res.W, 38, mark);
  // גרגירי אבק ונצנוצים קטנים בכל המסך
  for (let i = 0; i < n; i++) if (L[i] - base[i] > 26) ink[i] = 1;
  const fat = photoMorph(ink, w, h, 2, true);
  for (let i = 0; i < n; i++) if (fat[i]) mask[i] = 1;
  // חור המצלמה, השוליים והפינות המעוגלות
  box(res.W / 2, 24, 22, 26, (j) => { mask[j] = 1; });
  const R = res.W * 0.17;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = Math.min(x, w - 1 - x);
      const py = Math.min(y, h - 1 - y);
      if (px < 4 || y < 26 || py < 6 || (px < R && py < R && Math.hypot(R - px, R - py) > R - 7)) mask[y * w + x] = 1;
    }
  }
  photoHole(flat, res).forEach(([x, y, r]) => box(x, y, r, r, (j) => { mask[j] = 1; }));
  photoEdgeMask(flat, res).forEach(([x, y, rx, ry]) => box(x, y, rx, ry, (j) => { mask[j] = 1; }));
  photoFillHoles(v, mask, w, h);
  if (photoDehaze(v, w, h)) {
    lift = 0;
    gain = 1;
  }
  let o = v.map((a) => a.map((q) => Math.min(255, Math.max(0, (q - lift * 0.4) * gain))));
  for (let pass = 0; pass < 3; pass++) o = photoFlatten(o, w, h, pass ? 3 : 2, pass ? 15 : 24);
  const img = new ImageData(w, h);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const y = o[0][i] * 0.3 + o[1][i] * 0.59 + o[2][i] * 0.11;
    for (let t = 0; t < 3; t++) img.data[i * 4 + t] = y + (o[t][i] - y);
    img.data[i * 4 + 3] = 255;
    sum += y;
  }
  res.level = sum / n;
  const a = document.createElement('canvas');
  a.width = w;
  a.height = h;
  a.getContext('2d').putImageData(img, 0, 0);
  const big = document.createElement('canvas');
  big.width = w * 2.5;
  big.height = h * 2.5;
  const g = big.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(a, 0, 0, big.width, big.height);
  return big.toDataURL('image/jpeg', 0.9);
}

// משלים חורים: כל נקודה חסרה נצבעת מהנקודות הידועות שמסביבה, מהשוליים פנימה,
// ומעדיפה את הכיוון שבו הצבע רציף, כדי שקו בטפט ימשיך ישר דרך הספרה
function photoFillHoles(v, mask, w, h) {
  const rays = Array.from({ length: 16 }, (_, k) => [Math.cos((k * Math.PI) / 16), Math.sin((k * Math.PI) / 16)]);
  const todo = [];
  for (let i = 0; i < mask.length; i++) if (mask[i]) todo.push(i);
  const fill = [0, 1, 2].map(() => new Float32Array(todo.length));
  todo.forEach((i, at) => {
    const x = i % w;
    const y = (i / w) | 0;
    let ws = 0;
    const s = [0, 0, 0];
    const hit = (dx, dy) => {
      for (let r = 1; r < 90; r++) {
        const X = Math.round(x + dx * r);
        const Y = Math.round(y + dy * r);
        if (X < 0 || Y < 0 || X >= w || Y >= h) return null;
        const j = Y * w + X;
        if (!mask[j]) return { j, r };
      }
      return null;
    };
    rays.forEach(([dx, dy]) => {
      const a = hit(dx, dy);
      const b = hit(-dx, -dy);
      if (a && b) {
        // שני הצדדים דומים = כנראה אותה צורה ממשיכה דרך החור
        const diff = Math.abs(v[0][a.j] - v[0][b.j]) + Math.abs(v[1][a.j] - v[1][b.j]) + Math.abs(v[2][a.j] - v[2][b.j]);
        const k = 1 / (a.r + b.r) ** 2 / (1 + (diff / 14) ** 2);
        const f = a.r / (a.r + b.r);
        for (let t = 0; t < 3; t++) s[t] += k * (v[t][a.j] * (1 - f) + v[t][b.j] * f);
        ws += k;
      } else if (a || b) {
        const q = a || b;
        const k = 0.02 / (q.r * q.r);
        for (let t = 0; t < 3; t++) s[t] += k * v[t][q.j];
        ws += k;
      }
    });
    for (let t = 0; t < 3; t++) fill[t][at] = ws ? s[t] / ws : 0;
  });
  todo.forEach((i, at) => { for (let t = 0; t < 3; t++) v[t][i] = fill[t][at]; });
}

// ממוצע בחלון ריבועי
function photoBox(a, w, h, r) {
  const t = new Float32Array(a.length);
  const o = new Float32Array(a.length);
  const run = (src, dst, n, m, sn, sm) => {
    for (let j = 0; j < m; j++) {
      let s = 0;
      let c = 0;
      for (let i = 0; i < Math.min(n, r); i++) { s += src[j * sm + i * sn]; c++; }
      for (let i = 0; i < n; i++) {
        if (i + r < n) { s += src[j * sm + (i + r) * sn]; c++; }
        if (i - r - 1 >= 0) { s -= src[j * sm + (i - r - 1) * sn]; c--; }
        dst[j * sm + i * sn] = s / c;
      }
    }
  };
  run(a, t, w, h, 1, w);
  run(t, o, h, w, w, 1);
  return o;
}

// השתקפות: האור שבחדר מוסיף "ערפל" אפור על הזכוכית, חוץ מהמקום שבו הטלפון המצלם הסתיר אותו.
// בצבע רווי הערוץ החלש אמור להיות כמעט אפס, ולכן מה שנמדד בו הוא הערפל. מורידים אותו.
function photoDehaze(v, w, h) {
  const n = w * h;
  const low = new Float32Array(n);
  for (let i = 0; i < n; i++) low[i] = Math.min(v[0][i], v[1][i], v[2][i]);
  const sorted = (a) => Float32Array.from(a).sort();
  const s = sorted(photoMorph(photoMorph(photoBox(low, w, h, 1), w, h, 13, false), w, h, 12, true));
  // טפט בהיר באמת, או תאורה אחידה: אין מה לתקן
  if (s[(n * 0.75) | 0] > 85 || s[(n * 0.55) | 0] - s[(n * 0.04) | 0] < 14) return false;
  // השתקפות היא אור שנוסף לאור, ולכן מחסרים אותה בעוצמת אור ולא בערכי הצבע: כך צבע בהיר כמעט לא משתנה
  const lin = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) lin[i] = 255 * (i / 1023) ** 2.2;
  for (let t = 0; t < 3; t++) for (let i = 0; i < n; i++) v[t][i] = lin[Math.min(1023, Math.max(0, Math.round((v[t][i] / 255) * 1023)))];
  for (let i = 0; i < n; i++) low[i] = Math.min(v[0][i], v[1][i], v[2][i]);
  const calm = photoBox(low, w, h, 1);
  const D = photoMorph(photoMorph(calm, w, h, 13, false), w, h, 12, true);
  const cap = Math.min(40, sorted(D)[(n * 0.62) | 0] * 1.7);
  for (let i = 0; i < n; i++) D[i] = Math.min(D[i], cap);
  // מצמידים את גבולות הערפל לקצוות האמיתיים שבתמונה
  const G = calm.map((q) => Math.min(q, cap * 1.6));
  const r = 8;
  const mg = photoBox(G, w, h, r);
  const md = photoBox(D, w, h, r);
  const gg = photoBox(G.map((q) => q * q), w, h, r);
  const gd = photoBox(G.map((q, i) => q * D[i]), w, h, r);
  const a = new Float32Array(n);
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    a[i] = (gd[i] - mg[i] * md[i]) / (gg[i] - mg[i] * mg[i] + 1.5);
    b[i] = md[i] - a[i] * mg[i];
  }
  const ma = photoBox(a, w, h, r);
  const mb = photoBox(b, w, h, r);
  // הגוון של ההשתקפות עצמה, לפי המקומות הכהים שמכוסים בה
  const tint = [0, 0, 0];
  let c = 0;
  for (let i = 0; i < n; i++) if (D[i] > cap * 0.8 && Math.max(v[0][i], v[1][i], v[2][i]) < cap * 2.2) { for (let t = 0; t < 3; t++) tint[t] += v[t][i]; c++; }
  const least = Math.min(...tint);
  const k = c > n * 0.01 ? tint.map((q) => Math.min(1.5, q / least)) : [1, 1, 1];
  for (let i = 0; i < n; i++) {
    const q = Math.min(cap, low[i], Math.max(0, ma[i] * G[i] + mb[i])) * 0.95;
    for (let t = 0; t < 3; t++) v[t][i] = 255 * (Math.max(0, v[t][i] - q * k[t]) / 255) ** (1 / 2.2);
    // כמעט שחור: בלי כתמי צבע שנשארו מההשתקפות
    const m = Math.max(v[0][i], v[1][i], v[2][i]);
    if (m < 60) {
      const y = (v[0][i] + v[1][i] + v[2][i]) / 3;
      const f = Math.max(0, (m - 25) / 35);
      for (let t = 0; t < 3; t++) v[t][i] = y + (v[t][i] - y) * f;
    }
  }
  return true;
}

// החלקה ששומרת קצוות: כל נקודה היא ממוצע של שכנות בצבע דומה לשלה
function photoFlatten(v, w, h, r, tol) {
  const o = v.map((a) => new Float32Array(a.length));
  const lut = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) lut[i] = Math.exp(-((i / 2 / tol) ** 2) / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p0 = v[0][i];
      const p1 = v[1][i];
      const p2 = v[2][i];
      let s0 = 0;
      let s1 = 0;
      let s2 = 0;
      let ws = 0;
      for (let b = -r; b <= r; b++) {
        const Y = y + b;
        if (Y < 0 || Y >= h) continue;
        for (let a = -r; a <= r; a++) {
          const X = x + a;
          if (X < 0 || X >= w) continue;
          const j = Y * w + X;
          const d = (Math.abs(v[0][j] - p0) + Math.abs(v[1][j] - p1) + Math.abs(v[2][j] - p2)) * 1.4;
          const k = d < 1023 ? lut[d | 0] : 0;
          s0 += v[0][j] * k;
          s1 += v[1][j] * k;
          s2 += v[2][j] * k;
          ws += k;
        }
      }
      o[0][i] = s0 / ws;
      o[1][i] = s1 / ws;
      o[2][i] = s2 / ws;
    }
  }
  return o;
}

// מטשטש תמונת מספרים (3 ערוצים) בשלושה מעברי ממוצע, שהם כמעט טשטוש גאוס
function photoSmooth(v, w, h, r) {
  let a = v;
  for (let pass = 0; pass < 3; pass++) {
    for (const [n, m, sn, sm] of [[w, h, 3, w * 3], [h, w, w * 3, 3]]) {
      const o = new Float32Array(a.length);
      for (let j = 0; j < m; j++) {
        for (let t = 0; t < 3; t++) {
          const at = (i) => a[j * sm + Math.min(n - 1, Math.max(0, i)) * sn + t];
          let s = 0;
          for (let i = -r; i <= r; i++) s += at(i);
          for (let i = 0; i < n; i++) {
            o[j * sm + i * sn + t] = s / (2 * r + 1);
            s += at(i + r + 1) - at(i - r);
          }
        }
      }
      a = o;
    }
  }
  return a;
}

// מציירים את הרקע מחדש: רק הצורות והצבעים, בלי הרעש, ההשתקפויות והגוון של המצלמה.
// אף פיקסל של הצילום לא מוצג.
function photoRepaint(small, w, h, lift, gain, soft, res) {
  const lum = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
  // האם הרקע באמת שחור (ואז הברק שעליו הוא מהצילום), או טפט צבעוני שצריך לשמור על הצבעים שלו
  const raw = Array.from({ length: w * h }, (q, i) => i).sort((a, b) => lum(small[a * 3], small[a * 3 + 1], small[a * 3 + 2]) - lum(small[b * 3], small[b * 3 + 1], small[b * 3 + 2])).slice(0, (w * h * 0.5) | 0);
  const low = [0, 1, 2].map((t) => raw.reduce((s, i) => s + small[i * 3 + t], 0) / raw.length);
  const dark = lum(...low) < 46 && Math.max(...low) - Math.min(...low) < 22;
  res.veil = low.map(Math.round);
  if (!dark) lift *= 0.4;
  let v = small.map((q) => Math.max(0, (q - lift) * gain));
  v = photoSmooth(v, w, h, soft > 1 ? 3 : 2);
  const Y = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) Y[i] = lum(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]);
  const sorted = Array.from(Y).sort((a, b) => a - b);
  // רקע כהה: כל מה שחלש וחסר צבע הוא חושך, השתקפות או אבק, ולא חלק מהטפט
  if (dark) {
    const veil = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < w * h; i++) {
      if (Y[i] > sorted[(sorted.length * 0.55) | 0]) continue;
      for (let t = 0; t < 3; t++) veil[t] += v[i * 3 + t];
      n++;
    }
    for (let t = 0; t < 3; t++) veil[t] /= n || 1;
    const vy = lum(...veil);
    const base = [12, 12, 14];
    for (let i = 0; i < w * h; i++) {
      const p = [0, 1, 2].map((t) => v[i * 3 + t] - veil[t]);
      const sat = Math.max(...p) - Math.min(...p);
      const e = Math.max((sat - 11) / 34, (Y[i] - vy - 26) / 50);
      const k = Math.min(1, Math.max(0, e));
      const a = k * k * (3 - 2 * k);
      for (let t = 0; t < 3; t++) v[i * 3 + t] = base[t] + Math.max(0, p[t] + vy * 0.5) * 1.18 * a;
    }
    v = photoSmooth(v, w, h, 2);
  } else {
    // רקע בהיר: צבע מעט רווי יותר, כי צילום של מסך מדהה אותו
    for (let i = 0; i < w * h; i++) for (let t = 0; t < 3; t++) v[i * 3 + t] = Y[i] + (v[i * 3 + t] - Y[i]) * 1.12;
  }
  let sum = 0;
  const out = new ImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    for (let t = 0; t < 3; t++) out.data[i * 4 + t] = v[i * 3 + t];
    out.data[i * 4 + 3] = 255;
    sum += lum(out.data[i * 4], out.data[i * 4 + 1], out.data[i * 4 + 2]);
  }
  res.level = sum / (w * h);
  const a = document.createElement('canvas');
  a.width = w;
  a.height = h;
  a.getContext('2d').putImageData(out, 0, 0);
  const o = document.createElement('canvas');
  o.width = w * 3;
  o.height = h * 3;
  const g = o.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(a, 0, 0, o.width, o.height);
  return o.toDataURL('image/jpeg', 0.95);
}

function photoNative(full) {
  try {
    return hasNativeLook() ? JSON.parse(window.AndroidNative.readDeviceLook(full)) : {};
  } catch (e) {
    return {};
  }
}

function photoWords(d) {
  const out = [];
  Object.keys(PHOTO_PHRASES).forEach((role) => PHOTO_PHRASES[role].forEach((text) => out.push({ text, role })));
  const s = d.strings || {};
  if (s.pin) out.push({ text: s.pin, role: 'title' });
  if (s.emergency) out.push({ text: s.emergency, role: 'emer' });
  Object.keys(d.dump || {}).forEach((k) => {
    const text = String(d.dump[k]).trim();
    if (k.startsWith('s:') && text.length > 1 && !text.includes('%')) out.push({ text, role: /emergency/.test(k) ? 'emer' : 'title' });
  });
  return out;
}

// קורא את כל הטקסטים. מה שלא זוהה בביטחון יוצג בצורה שצולמה, ולא ינוחש
function photoReadAll(J) {
  const need = J.res.items.filter((q) => q.kind === 'text');
  let d = photoNative(false);
  const read = (list, words) => list.forEach((q) => {
    const r = photoReadText(J.src, J.h, q, q.sign || J.res.sign, words);
    q.score = r ? r.v : 0;
    q.guess = r ? `${r.text} +${r.gap.toFixed(2)}` : '';
    // לכפתור החירום יש מעט ניסוחים, והמקום שלו ידוע
    const sure = r && (r.v >= 0.62 || (r.v > 0.42 && r.gap > 0.12) || (r.v > 0.38 && r.role === 'emer' && q.role === 'emer'));
    if (!sure) return;
    q.text = r.text;
    // המילה עצמה יודעת מה התפקיד של הכפתור
    if (['emer', 'back', 'del', 'ok'].includes(r.role) && !['title', 'sub'].includes(q.role)) q.role = r.role;
  });
  read(need, photoWords(d));
  if (need.some((q) => !q.text) && hasNativeLook()) {
    d = photoNative(true);
    read(need.filter((q) => !q.text), photoWords(d));
  }
  // שני כיתובים למטה: אחד חירום ואחד חזרה. בודקים איזה שיבוץ מתאים יותר לשניהם יחד
  const last = J.res.items.filter((q) => (q.kind === 'text' || (!['fp', 'ok'].includes(q.role) && q.w / q.h > 1.6 && q.h < 26)) && q.cy > J.res.grid.y0 + J.res.grid.dy * 3.35);
  if (last.length === 2 && Math.abs(last[0].cy - last[1].cy) < 16) {
    const all = photoWords(d);
    const of = (q, role) => photoReadText(J.src, J.h, q, q.sign || J.res.sign, all.filter((x) => x.role === role)) || { v: 0 };
    const A = [of(last[0], 'emer'), of(last[1], 'back')];
    const B = [of(last[0], 'back'), of(last[1], 'emer')];
    const pick = A[0].v + A[1].v >= B[0].v + B[1].v ? [A, 'emer', 'back'] : [B, 'back', 'emer'];
    // כפתור אחד ברור מאוד מספיק כדי לדעת מה השני, גם אם חצי ממנו נבלע בטפט
    const e = pick[1] === 'emer' ? 0 : 1;
    const other = pick[0][1 - e];
    const known = pick[0][e].v > 0.6 && pick[0][e].v - (e ? A[1].v : B[0].v) > 0.15;
    if (known && other.v < 0.4) {
      const heb = /[א-ת]/.test(pick[0][e].text);
      const word = heb ? (Math.abs(last[1 - e].w / last[e].w - 0.76) < 0.2 ? 'חזור' : '') : '';
      if (word || other.text) Object.assign(other, { text: other.v > 0.3 || !word ? other.text : word, v: Math.max(other.v, 0.31) });
    }
    if (pick[0].every((r) => r.v > 0.3) && pick[0][0].v + pick[0][1].v > 0.85) {
      last.forEach((q, i) => {
        q.kind = 'text';
        q.text = pick[0][i].text;
        q.role = pick[i + 1];
        q.score = pick[0][i].v;
      });
      // שני הכפתורים באותו לבן; אחד נראה חלש רק כשהטפט שמתחתיו בהיר
      if (known) last[1 - e].ink = last[e].ink; // אותו עובי אותיות
      last[0].tone = last[1].tone = Math.max(last[0].tone, last[1].tone);
    }
  }
  // "OK" על מקש הוא מילה ולא ציור
  const okWords = PHOTO_PHRASES.ok.concat(['ENTER', 'DONE', 'Next']).map((text) => ({ text, role: 'ok' }));
  J.res.items.filter((q) => q.kind === 'icon' && q.role === 'ok' && q.w / q.h > 1.15 && q.h < 24).forEach((q) => {
    const r = photoReadText(J.src, J.h, q, q.sign || J.res.sign, okWords);
    if (!r || r.v < 0.72) return;
    q.kind = 'text';
    q.text = r.text;
    q.score = r.v;
  });
  const lang = need.map((q) => q.text || '').join('');
  const own = (d.strings || {}).wrongPin;
  J.wrong = own || (/[א-ת]/.test(lang) || !/[a-z]/i.test(lang) ? 'קוד PIN שגוי' : 'Wrong PIN');
}

function photoBusy(on) {
  const box = document.getElementById('photoWizard');
  if (!on || !box) return;
  box.innerHTML = '';
  const m = photoEl('div', 'pw-busy');
  m.append(photoEl('div', 'pw-spin'), photoEl('b', '', 'מחפש את המסך בתמונה...'));
  box.appendChild(m);
}

function photoTurn(src, deg) {
  const c = document.createElement('canvas');
  const side = deg % 180 !== 0;
  c.width = side ? src.height : src.width;
  c.height = side ? src.width : src.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.translate(c.width / 2, c.height / 2);
  g.rotate((deg * Math.PI) / 180);
  g.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

// מעדכן מה קורה עכשיו ונותן למסך להתרענן
function photoSay(text) {
  const b = document.querySelector('.pw-busy b');
  if (b) b.textContent = text;
  return new Promise((r) => setTimeout(r, 30));
}

// התמונה נבחרה: מכאן הכול קורה לבד
async function photoAuto() {
  const J = photoJob;
  J.src = J.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, J.canvas.width, J.canvas.height);
  const d = photoNative(false);
  let cutY = 0;
  const hole = d.cutout && d.cutout[0] && String(d.cutout[0]).split(' ').map(Number);
  if (hole && hole.length === 4 && d.density) cutY = (hole[1] + hole[3]) / 2 / d.density;
  // בחלק מהטלפונים המלבן מתחיל מקצה המסך, ואז המרכז שלו לא אומר איפה השורה
  if (hole && hole[1] === 0) cutY = 0;
  let found = photoFindScreen(J.src, J.W, J.H, cutY);
  // תמונה ששמורה על הצד או הפוכה
  const first = J.canvas;
  for (const deg of [90, 270, 180]) {
    if (found) break;
    await photoSay('מסובב את התמונה...');
    const c = photoTurn(first, deg);
    const src = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
    found = photoFindScreen(src, J.W, J.H, cutY, true);
    if (found) Object.assign(J, { canvas: c, src });
  }
  await photoSay('מודד את המקשים...');
  J.found = found;
  if (found) {
    // מנתחים בצורה של הטלפון שבתמונה. בציור הכול נמתח לגודל המלא של הטלפון הזה
    if (found.asp) J.H = Math.round(J.W * found.asp);
    J.corners = found.corners;
    J.h = photoSolve(J.corners, J.W, J.H);
    if (J.h) {
      J.flat = photoWarp(J.src, J.h, 0, 0, J.W, J.H, PHOTO_Z);
      for (let i = 0; i < 2; i++) {
        const cut = photoTrim(J.flat, J.W, J.H, found.info.shot);
        if (!cut) break;
        const [tl, tr, br, bl] = cut;
        const asp = (bl[1] + br[1] - tl[1] - tr[1]) / (tr[0] + br[0] - tl[0] - bl[0]);
        if (!(asp > 1.6 && asp < 2.45)) break;
        const corners = cut.map(([x, y]) => photoMap(J.h, x, y));
        const tall = Math.round(J.W * asp);
        const h = photoSolve(corners, J.W, tall);
        if (!h) break;
        Object.assign(J, { corners, h, H: tall, trim: (J.trim || 0) + 1, flat: photoWarp(J.src, h, 0, 0, J.W, tall, PHOTO_Z) });
      }
      J.res = analyzeLockPhoto(J.flat, J.W, J.H);
    }
  }
  if (!J.res || J.res.grid.found < 9) {
    await photoSay('בודק מה לא הסתדר...');
    let why = 'none';
    try {
      why = photoDiagnose(J.src);
    } catch (e) {
      console.warn('look-photo', e);
    }
    // בזמן הבדיקה אפשר היה לסגור או לבחור תמונה אחרת
    if (photoJob === J && document.getElementById('photoWizard')) photoFailed(why);
    return false;
  }
  await photoSay('קורא את הכיתובים...');
  photoReadAll(J);
  await photoSay('צובע את הרקע...');
  const n = J.res.dots ? J.res.dots.n : 0;
  photoFinish(J.wrong, n >= 4 && n <= 12 ? n : J.res.items.some((q) => q.role === 'ok') ? 0 : 4);
  return true;
}

function photoFailed(why) {
  const box = document.getElementById('photoWizard');
  box.innerHTML = '';
  const m = photoEl('div', 'pw-busy');
  const [say, fix] = PHOTO_WHY[why] || PHOTO_WHY.unclear;
  m.dataset.why = why || '';
  m.append(photoEl('b', '', say), photoEl('span', '', fix));
  const again = photoEl('button', 'pw-main', 'בחר תמונה אחרת');
  again.addEventListener('click', () => {
    closePhotoWizard();
    document.getElementById('lookPhotoInput').click();
  });
  const hand = photoEl('button', 'pw-side', 'אסמן לבד');
  hand.addEventListener('click', photoStepCorners);
  const close = photoEl('button', 'pw-side', 'ביטול');
  close.addEventListener('click', closePhotoWizard);
  m.append(again, hand, close);
  box.appendChild(m);
}

// ============================================================================
// האשף (רק כשמשהו לא יצא מדויק): תמונה -> פינות -> בדיקת המקשים -> מה כתוב -> תוצאה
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
    closePhotoWizard();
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
  photoBusy(true);
  // שמסך ההמתנה יספיק להופיע לפני החישוב
  setTimeout(() => {
    if (!document.getElementById('photoWizard')) return;
    const mine = photoJob;
    photoAuto().catch((e) => {
      console.warn('look-photo', e);
      if (photoJob === mine && document.getElementById('photoWizard')) photoFailed();
    });
  }, 60);
}

// הקוסם בחר טפט משלו: הוא מחליף את הרקע שנלקח מהצילום
function photoOwnWallpaper() {
  if (!photoActive()) return;
  const p = config.look.photo;
  if (p.bg) {
    p.bg = '';
    saveConfig();
    applyLook();
  }
  if (p.level) setTimeout(photoMatchWallpaper, 0);
}

// הטפט המקורי נכנס חד ונקי, עם אותה כהות ואותו טשטוש שנמדדו בצילום
function photoMatchWallpaper() {
  const url = (/url\("?(.*?)"?\)$/.exec(getComputedStyle(phoneContainer).backgroundImage) || [])[1];
  if (!url || !photoActive()) return;
  const img = new Image();
  img.onload = () => {
    if (!photoActive()) return;
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 48;
    const g = c.getContext('2d', { willReadFrequently: true });
    const f = Math.max(24 / img.width, 48 / img.height);
    g.drawImage(img, 12 - (img.width * f) / 2, 24 - (img.height * f) / 2, img.width * f, img.height * f);
    const d = g.getImageData(0, 0, 24, 48).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    const p = config.look.photo;
    const dark = Math.round(100 * (1 - p.level / Math.max(1, s / (24 * 48))));
    config.look.adj.bg = { dark: dark < 12 ? 0 : Math.min(85, dark), blur: p.sharp < 2.5 ? 20 : p.sharp < 6 ? 6 : 0 };
    saveConfig();
    applyLook();
  };
  img.src = url;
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
  if (!J.res.items.some((q) => q.score !== undefined)) photoReadAll(J);
  const ui = photoFrame('3. מה כתוב במסך?', 'תקן מה שלא נכון. שדה ריק יוצג בדיוק כמו בתמונה. ✕ מוחק משהו שלא שייך למסך.');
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
      t.addEventListener('input', () => { q.text = t.value; });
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
  // בתוך גלולה יושב תמיד כפתור החירום
  items.filter((q) => q.pill && !(q.text || '').trim()).forEach((q) => { q.text = items.some((i) => /[א-ת]/.test(i.text || '')) ? 'שיחת חירום' : 'Emergency call'; });
  const photo = JSON.parse(JSON.stringify({ ...res, items: [] }, (k, v) => (typeof v === 'number' ? r2(v) : v)));
  photo.items = items.map((q) => {
    const o = { kind: q.kind, role: q.role, cx: r2(q.cx), cy: r2(q.cy), w: r2(q.w), h: r2(q.h), ink: r2(q.ink), tone: r2(q.tone) };
    if (q.disc) o.disc = q.disc;
    if (q.color) o.color = q.color;
    if (q.fill) o.fill = q.fill;
    if (q.pill) o.pill = q.pill;
    // טקסט שלא זוהה מוצג בצורה שצולמה, כמו סמל
    if (q.kind === 'icon' || !(q.text || '').trim()) {
      o.kind = 'icon';
      o.img = photoIconMask(J.src, J.h, q, q.sign || res.sign, res.color);
    } else o.text = q.text.trim();
    return o;
  });
  // צולם רגע אחרי קוד שגוי: הכותרת הקבועה היא הרגילה
  photo.items.forEach((q) => { if (q.role === 'title' && /^(Wrong PIN|PIN שגוי|קוד PIN שגוי)$/.test(q.text || '')) q.text = /[א-ת]/.test(q.text) ? 'הזן PIN' : 'Enter PIN'; });
  photo.wrong = wrong;
  photo.bg = photoBackground(J.flat, res);
  photo.level = Math.round(res.level || 0);
  photo.sharp = r2(res.sharp || 0);
  if (res.circle && res.circle.solid) photo.circle.solid = res.circle.solid;
  const said = photo.items.map((q) => q.text || '').join('');
  if (/[א-תa-z]/i.test(said)) photo.rtl = /[א-ת]/.test(said);
  const by = (role) => (photo.items.find((q) => q.role === role && q.kind === 'text') || {}).text || '';
  trackEvent('look_photo');
  config.osTheme = 'samsung'; // = משפחת האנדרואיד
  config.look = { on: true, style: 'photo', adj: {}, wrong: {}, photo, texts: { pin: { title: by('title'), sub: by('sub') }, emer: by('emer') } };
  config.unlockMode = 'pin';
  config.pinLength = len;
  const shot = photoFlatCanvas();
  closePhotoWizard();
  openLookMatcher(true);
  document.getElementById('lookMatcher').classList.add('simple');
  const px = Math.hypot(J.corners[1][0] - J.corners[0][0], J.corners[1][1] - J.corners[0][1]);
  document.getElementById('lookTitle').textContent = px < 400 ? 'צילום מרחוק. עדיף לצלם מקרוב יותר' : res.focus < PHOTO_BLUR ? 'התמונה מטושטשת. עדיף לצלם שוב' : 'המסך שלך מוכן';
  document.getElementById('lookPanel').classList.remove('at-top');
  renderIosPinDots('');
  photoCompare(shot);
  photoEditStart();
}

// לחיצה ארוכה על הכפתור מראה את התמונה האמיתית מעל המסך, לבדיקת ההבדל
function photoCompare(shot) {
  ['photoPeek', 'photoFix', 'photoWall'].forEach((id) => {
    const old = document.getElementById(id);
    if (old) old.remove();
  });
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
  const fix = photoEl('button', 'look-reset', 'סימון ידני');
  fix.id = 'photoFix';
  fix.addEventListener('click', () => {
    document.getElementById('lookMatcher').style.display = 'none';
    const box = photoEl('div', 'photo-wizard');
    box.id = 'photoWizard';
    document.body.appendChild(box);
    photoStepCorners();
  });
  b.before(fix);
  const wall = photoEl('button', 'photo-wall', 'יש לך את תמונת הטפט המקורית? בחר אותה וזה ייראה בול');
  wall.id = 'photoWall';
  wall.addEventListener('click', () => wallpaperFileInput.click());
  document.querySelector('#lookPanel .look-foot').before(wall);
}

// ============================================================================
// למה התמונה לא הצליחה: במקום הודעה כללית אומרים בדיוק מה לתקן בצילום
// ============================================================================
function photoDiagnose(src) {
  const f = Math.min(1, 700 / Math.max(src.width, src.height));
  const im = f === 1 ? src : photoWarp(src, [1 / f, 0, 0, 0, 1 / f, 0, 0, 0], 0, 0, Math.round(src.width * f), Math.round(src.height * f), 1);
  const w = im.width;
  const h = im.height;
  const L = new Float32Array(w * h);
  let hot = 0;
  for (let i = 0; i < L.length; i++) {
    const [r, g, b] = [im.data[i * 4], im.data[i * 4 + 1], im.data[i * 4 + 2]];
    L[i] = r * 0.3 + g * 0.59 + b * 0.11;
    if (Math.min(r, g, b) > 232) hot++;
  }
  const s = Array.from(L).sort((a, b) => a - b);
  if (s[(s.length * 0.98) | 0] < 60) return 'dark';
  // רשת חלקית: רואים כמה ספרות, ולכן יודעים איפה השאר היו אמורות להיות
  // רשת של ספרות אמיתיות חדה ומדויקת. מתחת לזה זה סתם דברים ברקע
  const g = [0.25, 0.45].map((cut) => photoRawGrid(src, cut, 6)).find((v) => v && v.sure > 1.3);
  if (g) {
    const [px, py] = photoMap(g.h, 1, 0);
    const [qx, qy] = photoMap(g.h, 0, 0);
    const m = Math.hypot(px - qx, py - qy) * 0.3;
    const out = {};
    // שורה (או עמודה) ראשונה ריקה באמצע התמונה: הרשת נתפסה מקש אחד מוקדם מדי, והמקשים החסרים הם בצד השני
    const miss = (keys, axis) => {
      if (keys.some((n) => g.got.includes(n))) return 0;
      const [x, y] = photoMap(g.h, axis ? 0 : -1, axis ? 0 : 1);
      return (axis ? y : x) > m ? 1 : 0;
    };
    const down = miss([0, 1, 2], 1);
    const over = miss([0, 3, 6], 0);
    for (let n = 0; n < 10; n++) {
      if (!down && !over && g.got.includes(n)) continue;
      const [c, r] = photoKeyPos(n);
      const [x, y] = photoMap(g.h, c - 1 + over, r + down);
      if (y > src.height - m) out.bottom = true;
      else if (y < m) out.top = true;
      else if (x < m || x > src.width - m) out.side = true;
    }
    const cut = Object.keys(out)[0];
    if (cut) return cut;
  }
  if (hot > L.length * 0.025) return 'bright';
  // חדות: כמה חזק השינוי בין פיקסלים שכנים במקומות החדים ביותר
  const e = [];
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) e.push(Math.abs(L[y * w + x] * 4 - L[y * w + x - 1] - L[y * w + x + 1] - L[(y - 1) * w + x] - L[(y + 1) * w + x]));
  e.sort((a, b) => a - b);
  if (e[(e.length * 0.995) | 0] < 26) return 'blur';
  if (g) return g.got.length < 9 ? 'hidden' : 'unclear';
  if (Math.max(src.width, src.height) < 480) return 'small';
  return 'none';
}

const PHOTO_WHY = {
  bottom: ['התחתית של הטלפון נחתכה', 'התרחק קצת וצלם שוב, שכל הטלפון ייכנס לתמונה.'],
  top: ['החלק העליון של הטלפון נחתך', 'התרחק קצת וצלם שוב, שכל הטלפון ייכנס לתמונה.'],
  side: ['הצד של הטלפון נחתך', 'התרחק קצת וצלם שוב, שכל הטלפון ייכנס לתמונה.'],
  bright: ['יש יותר מדי אור בתמונה', 'הנמך את הבהירות בטלפון שמצלמים, וצלם בלי מנורה שמשתקפת על המסך.'],
  dark: ['התמונה חשוכה מדי', 'הגבר את הבהירות בטלפון שמצלמים וצלם שוב.'],
  blur: ['התמונה מטושטשת', 'החזק יציב, לחץ על המסך במצלמה כדי למקד, וצלם שוב.'],
  hidden: ['לא רואים את כל הספרות', 'משהו מסתיר חלק מהמקשים: יד, השתקפות או אור. צלם שוב כשרואים את כולן.'],
  unclear: ['המסך לא יצא ברור', 'צלם שוב ישר מלפנים, כל הטלפון בתמונה, בלי אור על המסך.'],
  small: ['התמונה קטנה מדי', 'כנראה היא כווצה בדרך. בווצאפ שולחים אותה כמסמך, או מצלמים שוב מקרוב יותר.'],
  none: ['לא מצאתי כאן מסך קוד', 'צלם את המסך שבו מקלידים קוד, ישר מלפנים, כשכל הטלפון בתמונה ורואים את כל הספרות.']
};

// ============================================================================
// לפני הצילום: ככה כן, ככה לא
// ============================================================================
function photoGuidePic(kind) {
  const keys = (x, y, s, o = 1) => {
    let r = '';
    for (let n = 0; n < 10; n++) {
      const [c, l] = photoKeyPos(n);
      r += `<circle cx="${x + (c - 1) * 15 * s}" cy="${y + l * 14 * s}" r="${5 * s}" fill="#fff" opacity="${0.75 * o}"/>`;
    }
    return r;
  };
  const phone = `<rect x="26" y="8" width="58" height="114" rx="10" fill="#05070c" stroke="#64748b" stroke-width="2"/><rect x="30" y="12" width="50" height="106" rx="7" fill="url(#pgSky)"/><rect x="42" y="30" width="26" height="4" rx="2" fill="#fff" opacity=".9"/>${keys(55, 52, 1)}<rect x="44" y="107" width="22" height="4" rx="2" fill="#fff" opacity=".6"/>`;
  const art = {
    good: phone,
    cut: `<g transform="translate(-16 34) scale(1.3)">${phone}</g>`,
    glare: `${phone}<ellipse cx="60" cy="72" rx="24" ry="30" fill="url(#pgGlow)"/>`,
    side: `<g transform="translate(24 28) skewY(-18) scale(.62 .84)">${phone}</g>`
  }[kind];
  const ok = kind === 'good';
  return `<svg viewBox="0 0 110 130" aria-hidden="true"><defs><linearGradient id="pgSky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4338ca"/><stop offset="1" stop-color="#0e7490"/></linearGradient><radialGradient id="pgGlow"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="110" height="130" rx="12" fill="#273248"/>${art}<rect x="1" y="1" width="108" height="128" rx="11" fill="none" stroke="${ok ? '#22c55e' : '#f87171'}" stroke-width="2"/></svg>`;
}

function photoGuide() {
  let box = document.getElementById('photoWizard');
  if (box) box.remove();
  box = photoEl('div', 'photo-wizard');
  box.id = 'photoWizard';
  const m = photoEl('div', 'pw-guide');
  const card = (kind, text) => {
    const c = photoEl('div', 'pg-card ' + (kind === 'good' ? 'good' : 'bad'));
    c.innerHTML = photoGuidePic(kind);
    c.append(photoEl('b', '', text));
    return c;
  };
  const no = photoEl('div', 'pg-row');
  no.append(card('cut', 'חתוך'), card('glare', 'אור על המסך'), card('side', 'מהצד'));
  m.append(
    photoEl('h2', '', 'איך מצלמים'),
    photoEl('p', '', 'נעל את הטלפון, פתח את המסך של הקוד בלי להקליד כלום, וצלם אותו מטלפון אחר.'),
    card('good', 'ככה כן: ישר, וכל הטלפון בתמונה'),
    photoEl('p', 'pg-no', 'ככה לא:'),
    no
  );
  const foot = photoEl('div', 'pw-foot');
  const close = photoEl('button', 'pw-side', 'ביטול');
  close.addEventListener('click', closePhotoWizard);
  const pick = photoEl('button', 'pw-main', 'בחר תמונה');
  pick.addEventListener('click', () => document.getElementById('lookPhotoInput').click());
  foot.append(close, pick);
  box.append(m, foot);
  document.body.appendChild(box);
}

// ============================================================================
// תיקון בנגיעה: נוגעים במה שלא נראה טוב, ואז מוחקים, כותבים מחדש או מנקים כתם
// ============================================================================
let photoEditUndo = [];
let photoEditSel = null;

function photoEditScale() {
  const p = config.look.photo;
  const r = phoneContainer.getBoundingClientRect();
  return { p, r, fx: r.width / p.W, fy: r.height / p.H };
}

function photoEditStart() {
  photoEditStop();
  photoEditUndo = [];
  const layer = photoEl('div', '');
  layer.id = 'photoEdit';
  const frame = photoEl('div', '');
  frame.id = 'photoEditFrame';
  layer.appendChild(frame);
  layer.addEventListener('click', (e) => photoEditTap(e.clientX, e.clientY));
  document.getElementById('lookMatcher').prepend(layer);
  const tools = photoEl('div', '');
  tools.id = 'photoTools';
  document.querySelector('#lookPanel .look-head').after(tools);
  photoEditShow(null);
}

function photoEditStop() {
  ['photoEdit', 'photoTools'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.remove();
  });
  photoEditSel = null;
}

function photoEditTap(X, Y) {
  if (!photoActive()) return;
  const { p, r, fx, fy } = photoEditScale();
  let best = null;
  p.items.forEach((q, i) => {
    const b = q.pill || q;
    const dx = Math.max(0, Math.abs(X - r.left - b.cx * fx) - (b.w / 2) * fx);
    const dy = Math.max(0, Math.abs(Y - r.top - b.cy * fy) - (b.h / 2) * fx);
    const d = Math.hypot(dx, dy);
    if (d < 13 && (!best || d < best.d)) best = { d, sel: { type: 'item', i } };
  });
  const d = p.dots;
  if (!best && d && Math.abs(Y - r.top - d.y * fy) < 20 && Math.abs(X - r.left - d.cx * fx) < (((d.n - 1) * d.step) / 2 + 20) * fx) best = { sel: { type: 'dots' } };
  photoEditShow(best ? best.sel : { type: 'bg', x: (X - r.left) / fx, y: (Y - r.top) / fy, r: 26 });
}

function photoEditFrame() {
  const f = document.getElementById('photoEditFrame');
  const s = photoEditSel;
  f.style.display = s ? 'block' : 'none';
  if (!s) return 0;
  const { p, r, fx, fy } = photoEditScale();
  const b = s.type === 'item' ? p.items[s.i].pill || p.items[s.i] : s.type === 'dots' ? { cx: p.dots.cx, cy: p.dots.y, w: (p.dots.n - 1) * p.dots.step + p.dots.size, h: p.dots.size } : { cx: s.x, cy: s.y, w: s.r * 2, h: s.r * 2 };
  const pad = s.type === 'bg' ? 0 : 7;
  const w = b.w * fx + pad * 2;
  const h = b.h * fx + pad * 2;
  const x = r.left + b.cx * fx - w / 2;
  const y = r.top + b.cy * fy - h / 2;
  f.style.cssText = `display:block;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${s.type === 'bg' ? '50%' : '12px'}`;
  return y + h / 2;
}

// שומר מצב לביטול ומחיל שינוי. המקור לא משתנה, תמיד עותק חדש
function photoEditDo(change, keep) {
  const look = config.look;
  if (!keep) {
    photoEditUndo.push({ photo: look.photo, texts: look.texts });
    if (photoEditUndo.length > 25) photoEditUndo.shift();
  }
  const p = { ...look.photo, items: look.photo.items.map((q) => ({ ...q })) };
  change(p);
  const undo = document.getElementById('photoUndo');
  if (undo) undo.hidden = false;
  look.photo = p;
  photoEditSync();
}

function photoEditSync() {
  const look = config.look;
  const by = (role) => (look.photo.items.find((q) => q.role === role && q.kind === 'text') || {}).text || '';
  look.texts = { pin: { title: by('title'), sub: by('sub') }, emer: by('emer') };
  refreshLook();
  renderIosPinDots('');
}

// כיתוב חדש באותו גודל אותיות כמו הקודם
function photoEditText(q, text) {
  const fam = photoFamily(config.look.photo);
  const a = q.kind === 'text' && q.text ? photoFontInfo(q.text, fam, 400) : null;
  const b = photoFontInfo(text, fam, 400);
  if (b.h > 0) {
    const size = a && a.h > 0 ? q.h / a.h : Math.min(22, Math.max(11, q.h * 1.1));
    q.ink = a && a.ink > 0 ? Math.min(0.9, (q.ink * b.ink) / a.ink) : b.ink;
    q.h = b.h * size;
    q.w = b.w * size;
  }
  q.kind = 'text';
  q.text = text;
  delete q.img;
}

function photoEditShow(sel) {
  const box = document.getElementById('photoTools');
  if (!box) return;
  photoEditSel = sel;
  box.innerHTML = '';
  const mid = photoEditFrame();
  if (sel) document.getElementById('lookPanel').classList.toggle('at-top', mid > window.innerHeight * 0.5);
  const row = photoEl('div', 'pt-row');
  const btn = (text, fn, cls) => {
    const b = photoEl('button', 'pt-btn' + (cls ? ' ' + cls : ''), text);
    b.addEventListener('click', fn);
    row.appendChild(b);
    return b;
  };
  const step = (label, say, fn) => btn(label, fn, 'sq').setAttribute('aria-label', say);
  const back = () => {
    const u = btn('בטל שינוי', () => {
      const last = photoEditUndo.pop();
      config.look.photo = last.photo;
      photoEditSync();
      photoEditShow(null);
    });
    u.id = 'photoUndo';
    u.hidden = !photoEditUndo.length;
  };
  if (!sel) {
    row.append(photoEl('div', 'pt-hint grow', 'משהו לא נראה טוב? גע בו ותקן.'));
    box.append(row);
    btn('⇅', () => document.getElementById('lookPanel').classList.toggle('at-top'), 'sq').setAttribute('aria-label', 'הזז את החלון');
    back();
    return;
  }
  const move = (fn) => {
    photoEditDo(fn);
    photoEditFrame();
  };
  if (sel.type === 'item') {
    const it = (p) => p.items[sel.i];
    const q = it(config.look.photo);
    const input = photoEl('input', 'look-text');
    input.type = 'text';
    input.maxLength = 90;
    input.value = q.kind === 'text' ? q.text : '';
    input.placeholder = 'כתוב כאן כדי להחליף את הסמל בכיתוב';
    let typed = false;
    input.addEventListener('focus', () => document.getElementById('lookPanel').classList.add('at-top'));
    // המקלדת נסגרה: החלון זז מהכיתוב. באיחור, כדי שלחיצה על כפתור לא תפספס
    input.addEventListener('blur', () => setTimeout(() => {
      if (input.isConnected && document.activeElement !== input) document.getElementById('lookPanel').classList.toggle('at-top', photoEditFrame() > window.innerHeight * 0.5);
    }, 350));
    input.addEventListener('input', () => {
      const t = input.value.trim();
      if (!t) return;
      photoEditDo((p) => photoEditText(it(p), t), typed);
      typed = true;
      photoEditFrame();
    });
    box.append(input, row);
    const dy = (v) => () => move((p) => {
      it(p).cy += v;
      if (it(p).pill) it(p).pill = { ...it(p).pill, cy: it(p).pill.cy + v };
    });
    const size = (v) => () => move((p) => {
      const o = it(p);
      o.w *= v;
      o.h *= v;
      if (o.img) o.img = { ...o.img, w: o.img.w * v, h: o.img.h * v };
      if (o.pill) o.pill = { ...o.pill, w: o.pill.w * v, h: o.pill.h * v };
    });
    step('▲', 'למעלה', dy(-2));
    step('▼', 'למטה', dy(2));
    step('−', 'הקטן', size(1 / 1.06));
    step('+', 'הגדל', size(1.06));
    btn('מחק', () => {
      photoEditDo((p) => p.items.splice(sel.i, 1));
      photoEditShow(null);
    }, 'del');
  } else if (sel.type === 'dots') {
    box.append(photoEl('div', 'pt-hint', 'עיגולי הקוד'), row);
    step('▲', 'למעלה', () => move((p) => (p.dots = { ...p.dots, y: p.dots.y - 2 })));
    step('▼', 'למטה', () => move((p) => (p.dots = { ...p.dots, y: p.dots.y + 2 })));
    btn('אין אצלי עיגולים', () => {
      photoEditDo((p) => (p.dots = null));
      photoEditShow(null);
    }, 'del');
  } else {
    box.append(photoEl('div', 'pt-hint', 'יש כאן כתם? כוון את העיגול עליו ונקה.'), row);
    if (config.look.photo.bg) {
      const grow = (v) => () => {
        sel.r = Math.min(90, Math.max(10, sel.r * v));
        photoEditFrame();
      };
      step('−', 'הקטן', grow(1 / 1.25));
      step('+', 'הגדל', grow(1.25));
      btn('נקה כתם', async () => {
        const at = config.look.photo;
        const bg = await photoEditClean(at, sel);
        if (config.look.photo !== at) return;
        photoEditDo((p) => (p.bg = bg));
        photoEditShow(null);
      }, 'go');
    }
    btn('הוסף כיתוב', () => {
      photoEditDo((p) => {
        const q = { kind: 'icon', role: 'none', cx: Math.abs(sel.x - p.W / 2) < 30 ? p.W / 2 : sel.x, cy: sel.y, w: 40, h: 13, ink: 0.4, tone: 1 };
        photoEditText(q, 'כיתוב');
        p.items.push(q);
      });
      photoEditShow({ type: 'item', i: config.look.photo.items.length - 1 });
      const i = document.querySelector('#photoTools input');
      i.focus();
      i.select();
    });
  }
  back();
}

// ממלא את העיגול ממה שמסביבו, ככה שהכתם נעלם והרקע ממשיך חלק
async function photoEditClean(p, sel) {
  const img = new Image();
  img.src = p.bg;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const kx = c.width / p.W;
  const ky = c.height / p.H;
  const { fx, fy } = photoEditScale();
  const Rx = sel.r * kx;
  const Ry = ((sel.r * fx) / fy) * ky; // עיגול על המסך, גם כשהתמונה נמתחת
  const X = sel.x * kx;
  const Y = sel.y * ky;
  const im = g.getImageData(0, 0, c.width, c.height);
  const ring = [];
  for (let a = 0; a < 56; a++) {
    const [ux, uy] = [Math.cos((a * Math.PI) / 28), Math.sin((a * Math.PI) / 28)];
    const v = [0, 0, 0];
    let n = 0;
    for (const m of [1.04, 1.1, 1.16]) {
      const x = Math.round(X + ux * Rx * m);
      const y = Math.round(Y + uy * Ry * m);
      if (x < 1 || y < 1 || x > c.width - 2 || y > c.height - 2) continue;
      for (let t = 0; t < 3; t++) v[t] += im.data[(y * c.width + x) * 4 + t];
      n++;
    }
    if (n) ring.push({ ux, uy, v: v.map((q) => q / n) });
  }
  if (!ring.length) return p.bg;
  const out = new ImageData(new Uint8ClampedArray(im.data), c.width, c.height);
  for (let y = Math.max(0, Math.floor(Y - Ry)); y < Math.min(c.height, Y + Ry); y++) {
    for (let x = Math.max(0, Math.floor(X - Rx)); x < Math.min(c.width, X + Rx); x++) {
      const dx = (x - X) / Rx;
      const dy = (y - Y) / Ry;
      const d = Math.hypot(dx, dy);
      if (d >= 1) continue;
      const s = [0, 0, 0];
      let ws = 0;
      for (const q of ring) {
        const w = 1 / ((q.ux * 1.1 - dx) ** 2 + (q.uy * 1.1 - dy) ** 2);
        ws += w;
        for (let t = 0; t < 3; t++) s[t] += q.v[t] * w;
      }
      const a = Math.min(1, (1 - d) / 0.16);
      const i = (y * c.width + x) * 4;
      for (let t = 0; t < 3; t++) out.data[i + t] = im.data[i + t] * (1 - a) + (s[t] / ws) * a + (Math.random() - 0.5);
    }
  }
  g.putImageData(out, 0, 0);
  return c.toDataURL('image/jpeg', 0.95);
}

// חזרה לתיקון בנגיעה מההגדרות, גם אחרי שהמסך כבר נשמר
function photoEditReopen() {
  if (!photoActive()) return;
  openLookMatcher(true);
  document.getElementById('lookMatcher').classList.add('simple');
  document.getElementById('lookTitle').textContent = 'תיקון המסך שלך';
  renderIosPinDots('');
  photoEditStart();
}

(function initPhotoLook() {
  const btn = document.getElementById('lookPhotoBtn');
  const input = document.getElementById('lookPhotoInput');
  if (!btn || !input) return;
  btn.addEventListener('click', photoGuide);
  const edit = document.getElementById('lookEditBtn');
  if (edit) edit.addEventListener('click', photoEditReopen);
  input.addEventListener('change', () => {
    if (input.files && input.files[0]) openPhotoWizard(input.files[0]);
    input.value = '';
  });
})();
