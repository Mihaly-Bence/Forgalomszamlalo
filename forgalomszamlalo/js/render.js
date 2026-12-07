/* Forgalomszámláló – 2D felülnézeti rajzolás (Canvas)
 * Statikus háttér pályánként gyorsítótárazva, a szereplők előre rajzolt sprite-okkal.
 */
(function (FS) {
  'use strict';
  const G = FS.Geo;

  const C = {
    grass: '#a9cf8c', grass2: '#9bc67d', park: '#b7d99b',
    walk: '#e3e6e7', walkLine: '#d0d5d8', curb: '#bcc3c7',
    road: '#50575e', roadEdge: '#464c52', mark: '#f3f5f6',
    car: '#e3342b', carDark: '#a3211b', carRoof: '#c42a22',
    bike: '#1d6be0', bikeDark: '#0e3f8f',
    ped: '#1fa155', pedDark: '#0f6b35',
    roofs: [['#d8644f', '#b9503e'], ['#e7a73d', '#c98a24'], ['#5d86b6', '#476d99'], ['#e17c3e', '#c0632a'], ['#c9564b', '#a8443a'], ['#f0c752', '#d4a936']],
    tree: '#4f9b45', treeHi: '#6dba56', shadow: 'rgba(25,40,30,.20)'
  };

  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function rr(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  // ---------- épületek, fák ----------
  function tree(ctx, x, y, r) {
    ctx.fillStyle = C.shadow; ctx.beginPath(); ctx.arc(x + r * 0.25, y + r * 0.3, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.tree; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.treeHi; ctx.beginPath(); ctx.arc(x - r * 0.28, y - r * 0.3, r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
  function house(ctx, x, y, w, h, col, vertical) {
    ctx.fillStyle = C.shadow; rr(ctx, x + 7, y + 9, w, h, 4); ctx.fill();
    ctx.fillStyle = col[0]; rr(ctx, x, y, w, h, 4); ctx.fill();
    ctx.fillStyle = col[1];
    if (vertical) { ctx.fillRect(x + w / 2, y + 2, w / 2 - 2, h - 4); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + w / 2 - 1.5, y + 3, 3, h - 6); }
    else { ctx.fillRect(x + 2, y + h / 2, w - 4, h / 2 - 2); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 3, y + h / 2 - 1.5, w - 6, 3); }
    ctx.fillStyle = 'rgba(60,60,60,.45)'; ctx.fillRect(x + w * 0.68, y + h * 0.18, Math.max(8, w * 0.1), Math.max(8, h * 0.12));
  }
  // Egy telektömb kitöltése házakkal és fákkal (determinisztikus elrendezés)
  function fillBlock(ctx, x0, y0, x1, y1, seed, opt = {}) {
    const R = rng(seed);
    const w = x1 - x0, h = y1 - y0; if (w < 60 || h < 60) return;
    if (!opt.noFill) { ctx.fillStyle = opt.park ? C.park : C.grass; ctx.fillRect(x0, y0, w, h); }
    if (opt.park) {
      for (let i = 0; i < Math.floor(w * h / 9000); i++) tree(ctx, x0 + 20 + R() * (w - 40), y0 + 20 + R() * (h - 40), 14 + R() * 10);
      return;
    }
    // házak rácsban, előkerttel
    const pad = 22; const cols = Math.max(1, Math.round((w - pad) / 170)), rows = Math.max(1, Math.round((h - pad) / 150));
    const cw = (w - pad) / cols, chh = (h - pad) / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const cx = x0 + pad / 2 + i * cw, cy = y0 + pad / 2 + j * chh;
      if (R() < 0.18) { tree(ctx, cx + cw / 2, cy + chh / 2, 22 + R() * 10); continue; }
      const hw = cw * (0.5 + R() * 0.25), hh = chh * (0.48 + R() * 0.25);
      const hx = cx + (cw - hw) * (0.3 + R() * 0.4), hy = cy + (chh - hh) * (0.3 + R() * 0.4);
      house(ctx, hx, hy, hw, hh, C.roofs[Math.floor(R() * C.roofs.length)], hw < hh);
      if (R() < 0.8) tree(ctx, Math.min(x1 - 16, hx + hw + 14), Math.min(y1 - 16, hy + hh + 6), 12 + R() * 6);
    }
  }

  // ---------- útburkolati jelek ----------
  function zebra(ctx, L, arm) {
    const z = L.zebras[arm], o = G.OUT[arm], p = [-o[1], o[0]];
    ctx.fillStyle = C.mark;
    const half = L.RH - 4, sw = 12, gap = 11;
    for (let l = -half; l + sw <= half + 1; l += sw + gap) {
      const a = l + 2, b = l + sw;
      // csík: oldalirányban [a,b], hosszanti irányban [d0+4, d1-4]
      const pts = [[z.d0 + 5, a], [z.d1 - 5, a], [z.d1 - 5, b], [z.d0 + 5, b]].map(([d, ll]) => [L.cx + o[0] * d + p[0] * ll, L.cy + o[1] * d + p[1] * ll]);
      ctx.beginPath(); ctx.moveTo(...pts[0]); pts.slice(1).forEach(q => ctx.lineTo(...q)); ctx.closePath(); ctx.fill();
    }
  }
  // vonal a kar mentén (d0→d1) adott oldalirányú helyzetben
  function armLine(ctx, L, arm, d0, d1, l, dash, width = 4) {
    const o = G.OUT[arm], p = [-o[1], o[0]];
    ctx.strokeStyle = C.mark; ctx.lineWidth = width; ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(L.cx + o[0] * d0 + p[0] * l, L.cy + o[1] * d0 + p[1] * l); ctx.lineTo(L.cx + o[0] * d1 + p[0] * l, L.cy + o[1] * d1 + p[1] * l); ctx.stroke(); ctx.setLineDash([]);
  }
  // keresztirányú vonal (megállás helye / elsőbbségadás) a beérkező sávban
  function stopLine(ctx, L, arm, d, dashed) {
    const o = G.OUT[arm], p = [-o[1], o[0]];
    // a beérkező sáv a kar felől nézve: DIR[arm].f = -o, jobb oldal = right(f)
    const f = [-o[0], -o[1]], r = [-f[1], f[0]];
    const a = [L.cx + o[0] * d + r[0] * 2, L.cy + o[1] * d + r[1] * 2], b = [L.cx + o[0] * d + r[0] * (L.RH - 3), L.cy + o[1] * d + r[1] * (L.RH - 3)];
    ctx.strokeStyle = C.mark; ctx.lineWidth = dashed ? 6 : 7; ctx.setLineDash(dashed ? [12, 9] : []);
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.setLineDash([]);
  }
  function signAt(L, arm, d, side) {
    const o = G.OUT[arm]; const f = [-o[0], -o[1]], r = [-f[1], f[0]];
    return [L.cx + o[0] * d + r[0] * side, L.cy + o[1] * d + r[1] * side];
  }
  function signPole(ctx, x, y) { ctx.fillStyle = 'rgba(40,40,40,.35)'; ctx.beginPath(); ctx.arc(x + 3, y + 4, 9, 0, Math.PI * 2); ctx.fill(); }
  function yieldSign(ctx, x, y, s = 1) {
    signPole(ctx, x, y);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(-17, -13); ctx.lineTo(17, -13); ctx.lineTo(0, 17); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#d32a25'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
  function mainRoadSign(ctx, x, y) {
    signPole(ctx, x, y);
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#fff'; ctx.fillRect(-14, -14, 28, 28); ctx.fillStyle = '#f2c01e'; ctx.fillRect(-9, -9, 18, 18);
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5; ctx.strokeRect(-14, -14, 28, 28); ctx.restore();
  }
  function roundSign(ctx, x, y) {
    signPole(ctx, x, y);
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#1f5fbf'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = i * 2 * Math.PI / 3;
      ctx.beginPath(); ctx.arc(0, 0, 9, a + 0.25, a + 1.75); ctx.stroke();
      const e = a + 0.25, ex = Math.cos(e) * 9, ey = Math.sin(e) * 9;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(e + 1.1) * 4.5, ey + Math.sin(e + 1.1) * 4.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(e + 2.6) * 4.5, ey + Math.sin(e + 2.6) * 4.5); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- környezet: nagyobb épületek, park, tó, játszótér ----------
  // D: a pálya mozgó díszletelemeinek listája (tó, szökőkút, körhinta, lombkoronák)
  function newDecor() { return { ponds: [], fountains: [], spinners: [], canopies: [] }; }

  function slab(ctx, x, y, w, h, green) {
    ctx.fillStyle = 'rgba(25,40,30,.26)'; rr(ctx, x + 12, y + 16, w, h, 6); ctx.fill();
    ctx.fillStyle = '#d5d8db'; rr(ctx, x, y, w, h, 6); ctx.fill();
    ctx.strokeStyle = '#aab2b8'; ctx.lineWidth = 5; rr(ctx, x + 3, y + 3, w - 6, h - 6, 4); ctx.stroke();
    if (green) {           // zöldtető ültetőládákkal
      ctx.fillStyle = '#9fc97f'; rr(ctx, x + 12, y + 12, w - 24, h - 24, 4); ctx.fill();
      ctx.fillStyle = '#86b866';
      for (let i = x + 26; i < x + w - 30; i += 34) for (let j = y + 24; j < y + h - 24; j += 30) { ctx.beginPath(); ctx.arc(i, j, 7, 0, 7); ctx.fill(); }
      return;
    }
    // lépcsőházak, gépészet, napelemek
    const vert = h > w, n = Math.max(2, Math.floor((vert ? h : w) / 110));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const bx = vert ? x + w / 2 - 15 : x + w * t - 15, by = vert ? y + h * t - 13 : y + h / 2 - 13;
      ctx.fillStyle = 'rgba(0,0,0,.18)'; rr(ctx, bx + 4, by + 5, 30, 26, 3); ctx.fill();
      ctx.fillStyle = '#c0c6cb'; rr(ctx, bx, by, 30, 26, 3); ctx.fill();
      ctx.fillStyle = '#e7a73d'; ctx.fillRect(bx + 4, by + 4, 22, 5);
    }
    ctx.fillStyle = '#3f5568';
    const px = vert ? x + 14 : x + 16, py = vert ? y + 16 : y + 12;
    for (let k = 0; k < 4; k++) {
      if (vert) ctx.fillRect(px, py + k * 18, 16, 13); else ctx.fillRect(px + k * 22, py, 18, 12);
    }
  }
  function office(ctx, x, y, w, h) {
    // L alakú irodaház üvegtetővel és tetőkerttel
    const a = [x, y, w, h * 0.42], b = [x, y, w * 0.45, h];
    ctx.fillStyle = 'rgba(25,40,30,.26)'; for (const r of [a, b]) { rr(ctx, r[0] + 14, r[1] + 18, r[2], r[3], 8); ctx.fill(); }
    ctx.fillStyle = '#b8c5cf'; for (const r of [a, b]) { rr(ctx, r[0], r[1], r[2], r[3], 8); ctx.fill(); }
    ctx.strokeStyle = '#93a3af'; ctx.lineWidth = 4; for (const r of [a, b]) { rr(ctx, r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6, 6); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
    for (let i = x + 70; i < x + w - 20; i += 26) { ctx.beginPath(); ctx.moveTo(i, y + 14); ctx.lineTo(i, y + h * 0.42 - 14); ctx.stroke(); }
    ctx.fillStyle = '#9fc97f'; rr(ctx, x + 16, y + h * 0.55, w * 0.45 - 32, h * 0.38, 6); ctx.fill();
    ctx.fillStyle = '#d7c7a6'; ctx.fillRect(x + w * 0.45 / 2 - 4, y + h * 0.55, 8, h * 0.38);
    tree(ctx, x + 40, y + h * 0.65, 13); tree(ctx, x + w * 0.45 - 40, y + h * 0.82, 13);
  }
  function bench(ctx, x, y, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-11, -2, 24, 9); ctx.fillStyle = '#9a6b3f'; ctx.fillRect(-13, -5, 26, 9);
    ctx.fillStyle = '#7d5532'; ctx.fillRect(-13, -5, 26, 2.5); ctx.restore();
  }
  function lamp(ctx, x, y) {
    ctx.fillStyle = 'rgba(255,236,170,.35)'; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#3d4449'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
  }
  function flowers(ctx, x, y, w, h, seed) {
    const R = rng(seed); ctx.fillStyle = '#8fbf6e'; rr(ctx, x, y, w, h, 10); ctx.fill();
    const cols = ['#f6d24a', '#ffffff', '#f49ac1', '#f7b04a'];
    for (let i = 0; i < w * h / 70; i++) { ctx.fillStyle = cols[Math.floor(R() * 4)]; ctx.beginPath(); ctx.arc(x + 5 + R() * (w - 10), y + 5 + R() * (h - 10), 2.6, 0, 7); ctx.fill(); }
  }
  function pond(ctx, D, cx, cy, rx, ry, seed, withFountain) {
    const R = rng(seed);
    // sétány a tó körül
    ctx.strokeStyle = '#e6d9b8'; ctx.lineWidth = 16; ctx.beginPath(); ctx.ellipse(cx, cy, rx + 30, ry + 26, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#d8c99b'; ctx.beginPath(); ctx.ellipse(cx, cy, rx + 7, ry + 7, 0, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, '#3f8fbf'); g.addColorStop(1, '#69b4d8');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fill();
    // nád és tavirózsa
    ctx.strokeStyle = '#5c8d3f'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 26; i++) {
      const a = R() * Math.PI * 2, rr2 = 0.92 + R() * 0.08, px = cx + Math.cos(a) * rx * rr2, py = cy + Math.sin(a) * ry * rr2;
      if (Math.sin(a) < -0.2 && R() < 0.6) continue;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + (R() - 0.5) * 6, py - 10 - R() * 6); ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = R() * Math.PI * 2, r = 0.55 + R() * 0.3, px = cx + Math.cos(a) * rx * r, py = cy + Math.sin(a) * ry * r;
      ctx.fillStyle = '#5e9f4a'; ctx.beginPath(); ctx.arc(px, py, 6 + R() * 3, 0.4, Math.PI * 2); ctx.lineTo(px, py); ctx.fill();
      if (R() < 0.5) { ctx.fillStyle = '#f6c3d8'; ctx.beginPath(); ctx.arc(px + 2, py - 1, 2.4, 0, 7); ctx.fill(); }
    }
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4; bench(ctx, cx + Math.cos(a) * (rx + 46), cy + Math.sin(a) * (ry + 42), a + Math.PI / 2); }
    D.ponds.push({ cx, cy, rx, ry, ducks: [{ ph: R() * 6, sp: 0.09 }, { ph: R() * 6 + 0.25, sp: 0.09 }, { ph: R() * 6, sp: -0.06 }] });
    if (withFountain) D.fountains.push({ x: cx, y: cy, r: Math.min(rx, ry) * 0.42, inWater: true });
  }
  function fountainBasin(ctx, D, x, y, r) {
    ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.arc(x + 4, y + 5, r + 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#d6d0c4'; ctx.beginPath(); ctx.arc(x, y, r + 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#6ab4da'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    D.fountains.push({ x, y, r });
  }
  function playground(ctx, D, x, y, w, h) {
    ctx.fillStyle = '#e0936a'; rr(ctx, x, y, w, h, 18); ctx.fill();
    ctx.fillStyle = '#ead9a7'; rr(ctx, x + 14, y + 14, w * 0.38, h * 0.4, 10); ctx.fill();
    ctx.strokeStyle = '#b88a5a'; ctx.lineWidth = 4; rr(ctx, x + 14, y + 14, w * 0.38, h * 0.4, 10); ctx.stroke();
    // csúszda
    const sx = x + w * 0.62, sy = y + 18;
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(sx + 4, sy + 6, 22, 60);
    ctx.fillStyle = '#7d8a94'; ctx.fillRect(sx - 4, sy - 2, 38, 22);
    ctx.fillStyle = '#f3c63e'; rr(ctx, sx + 4, sy + 16, 20, 54, 8); ctx.fill();
    // hinta
    ctx.strokeStyle = '#4b555c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 20, y + h - 26); ctx.lineTo(x + w * 0.45, y + h - 26); ctx.stroke();
    ctx.fillStyle = '#2f3a42'; ctx.fillRect(x + 34, y + h - 22, 14, 6); ctx.fillRect(x + w * 0.3, y + h - 22, 14, 6);
    D.spinners.push({ x: x + w * 0.74, y: y + h * 0.7, r: Math.min(w, h) * 0.17 });
    bench(ctx, x + w - 26, y + h * 0.42, Math.PI / 2);
  }
  // fasor a járda mentén: a lombkorona enyhén a járda fölé lóg (mozgó rétegben rajzolva)
  function treeRow(ctx, D, pts, seed) {
    const R = rng(seed);
    for (const [x, y] of pts) {
      const r = 25 + R() * 8;
      ctx.fillStyle = C.shadow; ctx.beginPath(); ctx.arc(x + 9, y + 11, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#6b5440'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
      D.canopies.push({ x, y, r, ph: R() * 6.28, tone: R() < 0.5 ? 0 : 1 });
    }
  }
  function along(a, b, step, fixed, vertical) { const out = []; for (let v = a; v <= b; v += step) out.push(vertical ? [fixed, v] : [v, fixed]); return out; }

  // ---------- statikus háttér ----------
  // Telkek egy kereszteződésnél: [x0,y0,x1,y1, út felőli oldalak]
  function crossBlocks(L) {
    const e = L.RH + L.SW, { cx, cy, W, H } = L;
    return {
      NW: { r: [0, 0, cx - e, cy - e], sides: { r: 1, b: 1 } },
      NE: { r: [cx + e, 0, W, cy - e], sides: { l: 1, b: 1 } },
      SW: { r: [0, cy + e, cx - e, H], sides: { r: 1, t: 1 } },
      SE: { r: [cx + e, cy + e, W, H], sides: { l: 1, t: 1 } }
    };
  }
  function inner(b, roadPad = 52, pad = 16) {
    const [x0, y0, x1, y1] = b.r, s = b.sides;
    return [x0 + (s.l ? roadPad : pad), y0 + (s.t ? roadPad : pad), x1 - (s.r ? roadPad : pad), y1 - (s.b ? roadPad : pad)];
  }
  function drawKind(ctx, D, kind, b, seed) {
    const [x0, y0, x1, y1] = b.r; const [ix0, iy0, ix1, iy1] = inner(b); const iw = ix1 - ix0, ih = iy1 - iy0;
    ctx.fillStyle = (kind === 'pond' || kind === 'pondFountain') ? C.park : C.grass; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (kind === 'houses') fillBlock(ctx, ix0, iy0, ix1, iy1, seed, { noFill: true });
    else if (kind === 'apartments') {
      slab(ctx, ix0 + 6, iy0 + 6, iw - 12, 118, false);
      slab(ctx, ix0 + 6, iy0 + 160, 116, ih - 166, true);
      flowers(ctx, ix0 + 150, iy0 + 175, iw - 170, 70, seed);
      tree(ctx, ix0 + 170, iy0 + 300, 20); tree(ctx, ix1 - 40, iy0 + 290, 24); tree(ctx, ix0 + 230, iy1 - 60, 22);
      bench(ctx, ix0 + 260, iy0 + 268); lamp(ctx, ix0 + 140, iy0 + 270);
      if (ih > 420) tree(ctx, ix1 - 60, iy1 - 50, 26);
    } else if (kind === 'office') {
      office(ctx, ix0 + 4, iy0 + 4, iw - 8, ih * 0.62);
      fountainBasin(ctx, D, ix0 + iw * 0.72, iy0 + ih * 0.82, 30);
      flowers(ctx, ix0 + 20, iy0 + ih * 0.72, iw * 0.34, 50, seed);
      bench(ctx, ix0 + iw * 0.72 - 56, iy0 + ih * 0.82, Math.PI / 2); bench(ctx, ix0 + iw * 0.72 + 56, iy0 + ih * 0.82, Math.PI / 2);
    } else if (kind === 'pond' || kind === 'pondFountain') {
      const cx = (ix0 + ix1) / 2, cy = (iy0 + iy1) / 2;
      pond(ctx, D, cx, cy, iw * 0.33, ih * 0.22, seed, kind === 'pondFountain');
      tree(ctx, ix0 + 26, iy0 + 30, 24); tree(ctx, ix1 - 30, iy0 + 40, 28); tree(ctx, ix0 + 40, iy1 - 34, 26); tree(ctx, ix1 - 34, iy1 - 30, 22);
      lamp(ctx, cx, iy0 + 22); lamp(ctx, cx, iy1 - 18);
    } else if (kind === 'playground') {
      fillBlock(ctx, ix0, iy0, ix1, iy0 + ih * 0.48, seed, { noFill: true });
      playground(ctx, D, ix0 + 10, iy0 + ih * 0.55, iw - 20, ih * 0.42);
    } else if (kind === 'park') {
      fillBlock(ctx, x0, y0, x1, y1, seed, { park: true });
    }
  }
  // Fasorok a karok mentén, a csomóponttól távol (ott nem takarnak semmit, amit számolni kell)
  function crossTreeRows(ctx, D, L, minD) {
    const e = L.RH + L.SW, { cx, cy, W, H } = L, k = 9;
    let sd = 500;
    for (const side of [-1, 1]) {
      treeRow(ctx, D, along(40, cy - minD, 100, cx + side * (e + k), true), sd++);        // É kar
      treeRow(ctx, D, along(cy + minD, H - 30, 100, cx + side * (e + k), true), sd++);    // D kar
      treeRow(ctx, D, along(40, cx - minD, 100, cy + side * (e + k), false), sd++);       // Ny kar
      treeRow(ctx, D, along(cx + minD, W - 30, 100, cy + side * (e + k), false), sd++);   // K kar
    }
  }

  function drawCrossStatic(ctx, L, D) {
    const { cx, cy, RH, SW, W, H } = L;
    ctx.fillStyle = C.grass; ctx.fillRect(0, 0, W, H);
    const e = RH + SW;
    const plan = L.mode === 'priority'
      ? { NW: 'apartments', NE: 'houses', SW: 'pond', SE: 'playground' }
      : { NW: 'houses', NE: 'office', SW: 'apartments', SE: 'pondFountain' };
    const B = crossBlocks(L); let sd = 11;
    for (const k of Object.keys(B)) drawKind(ctx, D, plan[k], B[k], sd += 13);
    crossTreeRows(ctx, D, L, 250);
    // járdák
    ctx.fillStyle = C.walk;
    ctx.fillRect(0, cy - e, W, 2 * e); ctx.fillRect(cx - e, 0, 2 * e, H);
    ctx.strokeStyle = C.walkLine; ctx.lineWidth = 1.5;
    for (let x = 0; x < W; x += 28) { ctx.beginPath(); ctx.moveTo(x, cy - e); ctx.lineTo(x, cy - RH); ctx.moveTo(x, cy + RH); ctx.lineTo(x, cy + e); ctx.stroke(); }
    for (let y = 0; y < H; y += 28) { ctx.beginPath(); ctx.moveTo(cx - e, y); ctx.lineTo(cx - RH, y); ctx.moveTo(cx + RH, y); ctx.lineTo(cx + e, y); ctx.stroke(); }
    // utcai lámpák a járda külső szélén, távol a csomóponttól
    for (const s of [-1, 1]) for (const d of [330, 520]) {
      lamp(ctx, cx + s * (e - 6), cy - d - 50); lamp(ctx, cx + s * (e - 6), cy + d + 50);
      if (d < 500) { lamp(ctx, cx - d, cy + s * (e - 6)); lamp(ctx, cx + d, cy + s * (e - 6)); }
    }
    // szegély
    ctx.fillStyle = C.curb; ctx.fillRect(0, cy - RH - 4, W, 2 * RH + 8); ctx.fillRect(cx - RH - 4, 0, 2 * RH + 8, H);
    // úttest
    ctx.fillStyle = C.road; ctx.fillRect(0, cy - RH, W, 2 * RH); ctx.fillRect(cx - RH, 0, 2 * RH, H);
    for (const a of G.ARMS) zebra(ctx, L, a);
    for (const a of G.ARMS) {
      const far = G.OUT[a][0] !== 0 ? cx : cy;
      const z1 = L.ZD + L.ZW / 2 + 4;
      armLine(ctx, L, a, z1 + 110, far + 10, 0, [26, 20], 4);
      armLine(ctx, L, a, z1 + 4, z1 + 110, 0, null, 4);
      const minor = L.mode === 'priority' && (a === 'N' || a === 'S');
      if (L.mode === 'signal') stopLine(ctx, L, a, L.STOP + 2, false);
      if (minor) stopLine(ctx, L, a, L.STOP + 2, true);
    }
    if (L.mode === 'priority') {
      for (const a of G.ARMS) {
        const [x, y] = signAt(L, a, L.STOP + 30, RH + 26);
        if (a === 'N' || a === 'S') yieldSign(ctx, x, y); else mainRoadSign(ctx, x, y);
      }
    }
  }

  function drawRoundStatic(ctx, L, D) {
    const { cx, cy, RH, SW, W, H, RO, RIN, RI, ZD } = L;
    ctx.fillStyle = C.grass; ctx.fillRect(0, 0, W, H);
    const e = RH + SW, fp = SW / 2;
    const xs = [0, cx - ZD - fp, cx - ZD + fp, cx - e], xs2 = [cx + e, cx + ZD - fp, cx + ZD + fp, W];
    const ys = [0, cy - ZD - fp, cy - ZD + fp, cy - e], ys2 = [cy + e, cy + ZD - fp, cy + ZD + fp, H];
    // külső saroktelkek: nagyobb létesítmények; belsők: park, házak
    const outer = { NW: 'apartments', NE: 'pond', SW: 'houses', SE: 'playground' };
    const quads = { NW: [xs, ys, { r: 0, b: 0 }], NE: [xs2, ys, {}], SW: [xs, ys2, {}], SE: [xs2, ys2, {}] };
    let sd = 100;
    for (const q of Object.keys(quads)) {
      const [X, Y] = quads[q];
      const left = q[1] === 'W';
      const top = q[0] === 'N';
      for (let i = 0; i < 3; i += 2) for (let j = 0; j < 3; j += 2) {
        const r = [X[i], Y[j], X[i + 1], Y[j + 1]];
        const isOuter = (left ? i === 0 : i === 2) && (top ? j === 0 : j === 2);
        const isInner = (left ? i === 2 : i === 0) && (top ? j === 2 : j === 0);
        const sides = { l: !left || i === 2 ? 1 : 0, r: left || i === 0 ? 1 : 0, t: !top || j === 2 ? 1 : 0, b: top || j === 0 ? 1 : 0 };
        if (isOuter) drawKind(ctx, D, outer[q], { r, sides }, sd++);
        else if (isInner) { ctx.fillStyle = C.park; ctx.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); }
        else {           // keskeny sávok: fás park, virágágyással
          fillBlock(ctx, r[0], r[1], r[2], r[3], sd++, { park: true });
          const w = r[2] - r[0], h = r[3] - r[1];
          if (w > 70 && h > 70) flowers(ctx, r[0] + w / 2 - Math.min(60, w / 3), r[1] + h / 2 - 18, Math.min(120, w * 2 / 3), 36, sd);
        }
      }
    }
    // fasorok a karok mentén, a sétányokon kívül
    let s2 = 700;
    for (const side of [-1, 1]) {
      treeRow(ctx, D, along(40, cy - ZD - 70, 100, cx + side * (e + 9), true), s2++);
      treeRow(ctx, D, along(cy + ZD + 70, H - 30, 100, cx + side * (e + 9), true), s2++);
    }
    // sétányok (a gyalogosok útja)
    ctx.fillStyle = C.walk;
    ctx.fillRect(0, cy - ZD - fp, W, SW); ctx.fillRect(0, cy + ZD - fp, W, SW);
    ctx.fillRect(cx - ZD - fp, 0, SW, H); ctx.fillRect(cx + ZD - fp, 0, SW, H);
    ctx.fillRect(0, cy - e, W, 2 * e); ctx.fillRect(cx - e, 0, 2 * e, H);
    ctx.beginPath(); ctx.arc(cx, cy, RO + 40, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.curb; ctx.fillRect(0, cy - RH - 4, W, 2 * RH + 8); ctx.fillRect(cx - RH - 4, 0, 2 * RH + 8, H);
    ctx.beginPath(); ctx.arc(cx, cy, RO + 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.road; ctx.fillRect(0, cy - RH, W, 2 * RH); ctx.fillRect(cx - RH, 0, 2 * RH, H);
    ctx.beginPath(); ctx.arc(cx, cy, RO, 0, Math.PI * 2); ctx.fill();
    // középsziget: átjárható szegély, virágágyás, szökőkút
    ctx.fillStyle = '#cfc8bb'; ctx.beginPath(); ctx.arc(cx, cy, RIN, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 1;
    for (let a = 0; a < Math.PI * 2; a += 0.16) { ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * RI, cy + Math.sin(a) * RI); ctx.lineTo(cx + Math.cos(a) * RIN, cy + Math.sin(a) * RIN); ctx.stroke(); }
    ctx.fillStyle = C.curb; ctx.beginPath(); ctx.arc(cx, cy, RI + 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8fbf6e'; ctx.beginPath(); ctx.arc(cx, cy, RI - 2, 0, Math.PI * 2); ctx.fill();
    const R = rng(77), fc = ['#f6d24a', '#ffffff', '#f49ac1', '#f7b04a'];
    for (let i = 0; i < 110; i++) { const a = R() * 6.28, r = 42 + R() * (RI - 48); ctx.fillStyle = fc[i % 4]; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.6, 0, 7); ctx.fill(); }
    fountainBasin(ctx, D, cx, cy, 30);
    for (const a of G.ARMS) {
      const o = G.OUT[a], p = [-o[1], o[0]];
      const P = (d, l) => [cx + o[0] * d + p[0] * l, cy + o[1] * d + p[1] * l];
      ctx.beginPath(); const q = [P(RO + 4, 0), P(RO + 26, -11), P(ZD - L.ZW / 2 - 4, -6), P(ZD - L.ZW / 2 - 4, 6), P(RO + 26, 11)];
      ctx.moveTo(...q[0]); q.slice(1).forEach(v => ctx.lineTo(...v)); ctx.closePath();
      ctx.fillStyle = C.curb; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = C.curb; ctx.stroke();
      armLine(ctx, L, a, ZD + L.ZW / 2 + 6, (o[0] ? cx : cy) + 10, 0, [26, 20], 4);
      zebra(ctx, L, a);
      const f = [-o[0], -o[1]], r = [-f[1], f[0]];
      ctx.strokeStyle = C.mark; ctx.lineWidth = 6; ctx.setLineDash([12, 9]);
      const y0 = L.YIELD + 2;
      ctx.beginPath(); ctx.moveTo(cx + o[0] * y0 + r[0] * 14, cy + o[1] * y0 + r[1] * 14); ctx.lineTo(cx + o[0] * y0 + r[0] * (RH - 3), cy + o[1] * y0 + r[1] * (RH - 3)); ctx.stroke(); ctx.setLineDash([]);
      const [sx, sy] = signAt(L, a, L.STOP + 26, RH + 26);
      yieldSign(ctx, sx, sy);
      const [rx, ry] = signAt(L, a, L.STOP + 64, RH + 26);
      roundSign(ctx, rx, ry);
    }
  }

  // ---------- mozgó díszletek ----------
  function drawAnimated(ctx, D, t) {
    for (const p of D.ponds) {
      // vízfodor
      ctx.save(); ctx.beginPath(); ctx.ellipse(p.cx, p.cy, p.rx, p.ry, 0, 0, 7); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + t * 0.05 * (i % 2 ? 1 : -1), r = 0.25 + (i % 3) * 0.22;
        const x = p.cx + Math.cos(a) * p.rx * r, y = p.cy + Math.sin(a * 1.3) * p.ry * r * 0.9;
        const w = 9 + 4 * Math.sin(t * 0.8 + i);
        ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y - 3, x + w, y); ctx.stroke();
      }
      ctx.restore();
      // kacsák
      for (const d of p.ducks) {
        const a = d.ph + t * d.sp, x = p.cx + Math.cos(a) * p.rx * 0.6, y = p.cy + Math.sin(a) * p.ry * 0.55;
        const h = Math.atan2(Math.cos(a) * p.ry * 0.55, -Math.sin(a) * p.rx * 0.6) + (d.sp < 0 ? Math.PI : 0);
        ctx.save(); ctx.translate(x, y); ctx.rotate(h);
        ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(-20, -8); ctx.moveTo(-8, 3); ctx.lineTo(-20, 8); ctx.stroke();
        ctx.fillStyle = '#fbfbf6'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 5.5, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(6, 0, 3.6, 0, 7); ctx.fill();
        ctx.fillStyle = '#f2a33a'; ctx.beginPath(); ctx.moveTo(9, -1.4); ctx.lineTo(13, 0); ctx.lineTo(9, 1.4); ctx.fill();
        ctx.restore();
      }
    }
    for (const f of D.fountains) {
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        const q = (t * 0.45 + k / 3) % 1;
        ctx.globalAlpha = (1 - q) * 0.8; ctx.beginPath(); ctx.arc(f.x, f.y, 5 + q * (f.r - 6), 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,255,.85)';
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785 + t * 0.6, r = f.r * 0.36 + Math.sin(t * 3 + i) * 2.5;
        ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 1.8, 0, 7); ctx.fill();
      }
      ctx.beginPath(); ctx.arc(f.x, f.y, 4.5 + Math.sin(t * 5) * 0.8, 0, 7); ctx.fill();
    }
    for (const sp of D.spinners) {
      ctx.fillStyle = '#c9c2b8'; ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(sp.x, sp.y); ctx.rotate(t * 0.5);
      const cols = ['#f3c63e', '#5d86b6', '#f3c63e', '#7cc566'];
      for (let i = 0; i < 4; i++) { ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, sp.r - 3, i * 1.5708, i * 1.5708 + 1.3); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#4b555c'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill(); ctx.restore();
    }
  }
  // lombkoronák: a szereplők fölött, lassan ringatózva
  function drawCanopies(ctx, D, t) {
    for (const c of D.canopies) {
      const sx = Math.sin(t * 0.7 + c.ph) * 1.8, sy = Math.cos(t * 0.55 + c.ph) * 1.1;
      const x = c.x + sx, y = c.y + sy, r = c.r;
      ctx.fillStyle = c.tone ? '#4a9440' : '#55a046';
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.fillStyle = c.tone ? '#5aa84c' : '#63b052';
      ctx.beginPath(); ctx.arc(x - r * 0.3 + sx * 0.6, y - r * 0.25, r * 0.62, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x + r * 0.35, y + r * 0.2, r * 0.48, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.arc(x - r * 0.38 + sx, y - r * 0.38, r * 0.3, 0, 7); ctx.fill();
    }
  }
  // lassan átúszó felhőárnyék
  function drawClouds(ctx, t, W, H) {
    ctx.fillStyle = 'rgba(30,50,70,.07)';
    for (let i = 0; i < 2; i++) {
      const span = W + 700, x = ((t * 9 + i * 640) % span) - 350, y = 260 + i * 560;
      ctx.beginPath(); ctx.ellipse(x, y, 190, 90, 0.2, 0, 7); ctx.ellipse(x + 120, y + 40, 140, 70, 0, 0, 7); ctx.ellipse(x - 110, y + 30, 120, 60, 0, 0, 7); ctx.fill();
    }
  }

  // ---------- sprite-ok ----------
  // Olvashatóság: minden szereplő vékony világos "matrica" kontúrt kap (a sötét aszfalton, a zöld füvön és a
  // piros háztetők mellett is kiválik), alatta erősebb árnyékot. A logikai méretek (ütközés, számlálás) nem változnak.
  const OUTLINE = 'rgba(255,255,255,.94)';
  function makeSprite(w, h, scale, shadow, body, ring) {
    const W = Math.ceil(w * scale), H = Math.ceil(h * scale);
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.scale(scale, scale); x.translate(w / 2, h / 2); return [c, x]; };
    const [bc, bx] = mk(); body(bx);
    // kontúr: a test sziluettje fehérre színezve, körben eltolva
    const [sc, sx] = mk(); sx.setTransform(1, 0, 0, 1, 0, 0); sx.drawImage(bc, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = OUTLINE; sx.fillRect(0, 0, W, H);
    const [c, x] = mk(); shadow(x);
    x.setTransform(1, 0, 0, 1, 0, 0);
    const r = ring * scale;
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; x.drawImage(sc, Math.cos(a) * r, Math.sin(a) * r); }
    x.drawImage(bc, 0, 0);
    return { c, w, h };
  }
  function carShadow(x) { x.fillStyle = 'rgba(0,0,0,.30)'; rr(x, -27, -12, 63, 32, 10); x.fill(); }
  function drawCar(x) {
    x.fillStyle = C.carDark; rr(x, -31, -16, 62, 32, 9); x.fill();
    x.fillStyle = C.car; rr(x, -29.5, -14.5, 59, 29, 8); x.fill();
    // szélvédő, tető, hátsó ablak
    x.fillStyle = '#bfe4f6'; rr(x, 6, -11.5, 10, 23, 3); x.fill();
    x.fillStyle = C.carRoof; rr(x, -12, -11, 18, 22, 4); x.fill();
    x.fillStyle = 'rgba(255,255,255,.28)'; rr(x, -10, -9, 14, 5, 2.5); x.fill();
    x.fillStyle = '#9fcbe2'; rr(x, -19, -10, 6, 20, 2); x.fill();
    // lámpák
    x.fillStyle = '#fff6c4'; x.fillRect(27, -12, 3, 6); x.fillRect(27, 6, 3, 6);
    x.fillStyle = '#7d1712'; x.fillRect(-31, -12, 3, 6); x.fillRect(-31, 6, 3, 6);
    // tükrök
    x.fillStyle = C.carDark; x.fillRect(5, -18, 5, 3); x.fillRect(5, 15, 5, 3);
  }
  function bikeShadow(x) { x.fillStyle = 'rgba(0,0,0,.30)'; rr(x, -21, -9, 48, 22, 10); x.fill(); }
  function drawBike(x) {
    // kerekek: sötét gumi világos felnicsíkkal, hogy az aszfalton is látsszon
    for (const cx of [-17, 17]) {
      x.fillStyle = '#1c2126'; rr(x, cx - 7.5, -3.5, 15, 7, 3.5); x.fill();
      x.fillStyle = '#c9d3da'; rr(x, cx - 5, -1, 10, 2, 1); x.fill();
    }
    x.strokeStyle = C.bikeDark; x.lineWidth = 4; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-17, 0); x.lineTo(17, 0); x.stroke();
    x.beginPath(); x.moveTo(14, -11); x.lineTo(14, 11); x.stroke();            // kormány
    // kerékpáros: élénkkék mez sötét szegéllyel, karok, fehér sisak kék csíkkal
    x.fillStyle = C.bikeDark; x.beginPath(); x.ellipse(-2, 0, 11.5, 14.5, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = C.bike; x.beginPath(); x.ellipse(-2, 0, 10, 13, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = C.bike; x.lineWidth = 5; x.beginPath(); x.moveTo(2, -9); x.lineTo(13, -10); x.moveTo(2, 9); x.lineTo(13, 10); x.stroke();
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(3, 0, 7.5, 0, Math.PI * 2); x.fill();
    x.strokeStyle = C.bikeDark; x.lineWidth = 1.5; x.stroke();
    x.fillStyle = C.bikeDark; x.fillRect(-3.5, -1.6, 13, 3.2);
  }

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.ctx = canvas.getContext('2d'); this.k = 1; this.cache = {}; this.decor = {}; this.sprites = null; this.debug = false;
    }
    resize(k) {
      const W = G.W, H = G.H; const kk = Math.max(0.5, Math.min(2, k));
      if (kk === this.k && this.cv.width === Math.round(W * kk)) return;
      this.k = kk; this.cv.width = Math.round(W * kk); this.cv.height = Math.round(H * kk); this.cache = {}; this.decor = {}; this.sprites = null;
    }
    staticFor(L) {
      const key = L.mode;
      if (!this.cache[key]) {
        const c = document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height;
        const x = c.getContext('2d'); x.scale(this.k, this.k);
        const D = newDecor();
        if (L.kind === 'round') drawRoundStatic(x, L, D); else drawCrossStatic(x, L, D);
        this.cache[key] = c; this.decor[key] = D;
      }
      return this.cache[key];
    }
    // kicsinyített előnézet (csomópontválasztó kártyákhoz)
    static thumbnail(L, size) {
      const c = document.createElement('canvas'); const s = size / G.W;
      c.width = size; c.height = Math.round(G.H * s);
      const x = c.getContext('2d'); x.scale(s, s);
      const D = newDecor();
      if (L.kind === 'round') drawRoundStatic(x, L, D); else drawCrossStatic(x, L, D);
      drawAnimated(x, D, 0); drawCanopies(x, D, 0);
      return c;
    }
    ensureSprites() {
      if (this.sprites) return;
      const s = this.k * 1.5;
      this.sprites = { car: makeSprite(74, 44, s, carShadow, drawCar, 2.2), bike: makeSprite(62, 38, s, bikeShadow, drawBike, 2.2) };
    }
    drawSignals(ctx, sim) {
      const L = sim.L; if (L.mode !== 'signal') return;
      const st = sim.sig;
      // járműlámpák: álló doboz, fentről lefelé piros – sárga – zöld (ahogy a gyerekek ismerik)
      for (const h of L.signalHeads) {
        const green = st.stage === 'GREEN' && st.axis === h.axis, yellow = st.stage === 'YELLOW' && st.axis === h.axis;
        const red = !green && !yellow;
        ctx.save(); ctx.translate(h.x, h.y);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; rr(ctx, -10, -26, 26, 62, 8); ctx.fill();
        ctx.fillStyle = '#1f2429'; rr(ctx, -13, -31, 26, 62, 8); ctx.fill();
        const lamp = (ly, on, col, off) => {
          ctx.fillStyle = on ? col : off; ctx.beginPath(); ctx.arc(0, ly, 7.5, 0, Math.PI * 2); ctx.fill();
          if (on) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(-2, ly - 2, 2.4, 0, 7); ctx.fill(); }
        };
        lamp(-18, red, '#ff3b30', '#4a2422'); lamp(0, yellow, '#ffc21a', '#4a4222'); lamp(18, green, '#2fe06b', '#1f3e29');
        ctx.restore();
      }
      // gyalogos jelzők a zebrák két végén, a járdán
      for (const a of G.ARMS) {
        const z = L.zebras[a], o = G.OUT[a], p = [-o[1], o[0]];
        const walk = sim.pedPermitted(a);
        for (const side of [-1, 1]) {
          const l = side * (L.RH + L.SW + 12), d = z.d1 - 6;   // a járda külső szélén túl
          const x = L.cx + o[0] * d + p[0] * l, y = L.cy + o[1] * d + p[1] * l;
          ctx.fillStyle = '#1f2429'; rr(ctx, x - 9, y - 15, 18, 30, 5); ctx.fill();
          ctx.fillStyle = walk ? '#2a3a2e' : '#ff3b30'; ctx.beginPath(); ctx.arc(x, y - 6.5, 5, 0, 7); ctx.fill();
          ctx.fillStyle = walk ? '#2fe06b' : '#2a3a2e'; ctx.beginPath(); ctx.arc(x, y + 6.5, 5, 0, 7); ctx.fill();
        }
      }
    }
    // Gyalogos: kicsit nagyobb, erősebb sziluett (fehér külső + sötét belső kontúr), élénkzöld póló.
    // A vállszélesség a párban haladók oldaltávolságán (24 px) belül marad, így a párok külön is számolhatók.
    drawPed(ctx, a, t) {
      const ph = (a.s / 26 + (a.phase || 0)) * Math.PI * 2;
      const sw = a.v > 4 ? Math.sin(ph) * 6 : 0;
      ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.h); ctx.scale(1.08, 1.08);
      ctx.fillStyle = 'rgba(0,0,0,.30)'; ctx.beginPath(); ctx.ellipse(3.5, 4.5, 12, 15, 0, 0, Math.PI * 2); ctx.fill();
      const body = a.id % 2 ? '#22b45f' : '#13a04c';
      const parts = [   // [x, y, rx, ry, szín]
        [sw, -5.5, 6, 4, '#2b3238'], [-sw, 5.5, 6, 4, '#2b3238'],                      // lábak (léptetés)
        [-sw * 0.7, -11, 4.2, 3.2, body], [sw * 0.7, 11, 4.2, 3.2, body],             // karok
        [-0.5, 0, 9.5, 11, body],                                                           // test
        [2, 0, 6, 6, ['#3b2a20', '#6b4a2b', '#1e1a17', '#a8743f'][a.id % 4]]     // fej
      ];
      const pass = (grow, col) => { ctx.fillStyle = col; for (const [x, y, rx, ry, c] of parts) { ctx.beginPath(); ctx.ellipse(x, y, rx + grow, ry + grow, 0, 0, Math.PI * 2); ctx.fill(); } };
      pass(3.2, OUTLINE); pass(1.5, '#0c3d22');
      for (const [x, y, rx, ry, c] of parts) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-4, -5, 3, 4.5, 0, 0, Math.PI * 2); ctx.fill();   // vállfény
      ctx.restore();
    }
    frame(sim, opt = {}) {
      const ctx = this.ctx, L = sim.L;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.staticFor(L), 0, 0);
      ctx.setTransform(this.k, 0, 0, this.k, 0, 0);
      // opt.frozen: a díszletek mozgása is megáll (választó képernyők háttere)
      if (!opt.frozen || this._frozenT === undefined) this._frozenT = performance.now() / 1000;
      const D = this.decor[L.mode], tt = this._frozenT;
      if (D) drawAnimated(ctx, D, tt);
      this.ensureSprites();
      // a fák lombja és a felhők árnyéka a szereplők alá kerül, hogy senkit ne takarjanak el
      if (D) drawCanopies(ctx, D, tt);
      drawClouds(ctx, tt, G.W, G.H);
      this.drawSignals(ctx, sim);
      if (opt.gate) this.drawGate(ctx, opt.gate);
      const ag = sim.agents;
      for (const a of ag) if (a.type === 'ped') this.drawPed(ctx, a, sim.t);
      for (const t of ['bike', 'car']) {
        const sp = this.sprites[t];
        for (const a of ag) if (a.type === t) {
          ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.h);
          ctx.drawImage(sp.c, -sp.w / 2, -sp.h / 2, sp.w, sp.h); ctx.restore();
        }
      }
      if (opt.spot && opt.spot.amt > 0.002) this.drawSpot(ctx, opt.spot);
      if (opt.plus) this.drawPlus(ctx, opt.plus);
      if (opt.ask) this.drawAsk(ctx, opt.ask);
      if (this.debug) this.drawDebug(ctx, sim);
    }
    // Gyakorlás: kis jelzés az átért szereplő fölött, hogy most kell nyomni: színes buborék egy dómgomb
    // ikonnal és lefelé mutató nyíllal, finoman lüktet (a szürkítés fölé rajzolva)
    drawAsk(ctx, p) {
      const pop = Math.min(1, p.t / 0.2), puls = 1 + 0.07 * Math.sin(p.t * Math.PI * 2 * 1.2);
      ctx.save(); ctx.translate(p.x, p.y - 70); ctx.scale(1.15 * pop * puls, 1.15 * pop * puls);
      ctx.fillStyle = 'rgba(0,0,0,.28)'; rr(ctx, -62, -26, 128, 56, 28); ctx.fill();
      ctx.fillStyle = '#fff'; rr(ctx, -66, -32, 132, 58, 29); ctx.fill();
      ctx.fillStyle = p.col; rr(ctx, -61, -27, 122, 48, 24); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-11, 24); ctx.lineTo(11, 24); ctx.lineTo(0, 38); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-7, 20); ctx.lineTo(7, 20); ctx.lineTo(0, 30); ctx.closePath(); ctx.fillStyle = p.col; ctx.fill();
      // mini dómgomb: sötét foglalat, fehér kupola
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(-35, 6, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-35, 3, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-50, 3); ctx.bezierCurveTo(-50, -18, -20, -18, -20, 3); ctx.closePath(); ctx.fill();
      ctx.font = '900 26px "FS Fira", "Fira Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText('Most!', 20, -2);
      ctx.restore();
    }
    // Bemutató: "+1" az átért szereplő fölött, felfelé úszva halványul (a szürkítés fölé rajzolva)
    drawPlus(ctx, p) {
      const t = p.t; if (t > 1.3) return;
      const a = t < 0.12 ? t / 0.12 : t > 0.9 ? Math.max(0, 1 - (t - 0.9) / 0.4) : 1;
      const sc = t < 0.18 ? 0.6 + 0.6 * (t / 0.18) : 1.2 - 0.2 * Math.min(1, (t - 0.18) / 0.2);
      ctx.save(); ctx.translate(p.x, p.y - 46 - 26 * Math.min(1, t / 0.9)); ctx.scale(sc, sc); ctx.globalAlpha = a;
      ctx.font = '900 44px "FS Fira", "Fira Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = '#fff'; ctx.strokeText('+1', 0, 0);
      ctx.fillStyle = p.col; ctx.fillText('+1', 0, 0);
      ctx.restore();
    }
    // Bemutató fókusz: a jelenet szürkévé és sötétebbé válik, csak egy kör (a bemutatott autó körül) és egy kisebb
    // kör a célvonalnál marad színes. amt: 0..1 erősség, r: a fókuszkör sugara (logikai képpont).
    drawSpot(ctx, sp) {
      const W = this.cv.width, H = this.cv.height, k = this.k;
      if (!this._spot || this._spot.width !== W || this._spot.height !== H) { this._spot = document.createElement('canvas'); this._spot.width = W; this._spot.height = H; }
      const o = this._spot, ox = o.getContext('2d');
      ox.setTransform(1, 0, 0, 1, 0, 0); ox.globalCompositeOperation = 'copy';
      ox.filter = 'grayscale(1) brightness(.58)'; ox.drawImage(this.cv, 0, 0); ox.filter = 'none';
      ox.globalCompositeOperation = 'destination-out'; ox.setTransform(k, 0, 0, k, 0, 0);
      const hole = (x, y, r) => {
        const g = ox.createRadialGradient(x, y, r * 0.86, x, y, r);
        g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ox.fillStyle = g; ox.beginPath(); ox.arc(x, y, r, 0, Math.PI * 2); ox.fill();
      };
      hole(sp.x, sp.y, sp.r);
      if (sp.gr) hole(sp.gx, sp.gy, sp.gr);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = sp.amt; ctx.drawImage(o, 0, 0); ctx.restore();
      // a fókuszkör vékony fehér pereme
      ctx.save(); ctx.globalAlpha = sp.amt * sp.ring; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r * 0.93, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    // Bemutató: célvonal pontosan a számlálókapunál (ahol az autó közepe átlépve "átért"), kockás mintával,
    // ahogy az időjelző célzászlója. Csak a kör előtti bemutatóban látszik, játék közben soha.
    drawGate(ctx, g) {
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.h);
      const len = 72, th = 22, n = 8, sq = len / n;      // vastagabb, jól látható célvonal
      ctx.globalAlpha = g.alpha == null ? 1 : g.alpha;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-th / 2 + 2, -len / 2 + 3, th, len);
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#1d2327' : '#f3f5f6';
        ctx.fillRect(-th / 2 + j * th / 2, -len / 2 + i * sq, th / 2, sq);
      }
      if (g.hit) { ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * g.hit) + ')'; ctx.lineWidth = 4; ctx.strokeRect(-th / 2 - 4, -len / 2 - 4, th + 8, len + 8); }
      ctx.restore();
    }
    drawDebug(ctx, sim) {
      const L = sim.L;
      ctx.lineWidth = 2;
      for (const m of Object.values(L.movements)) {
        if (m.type !== 'car') continue;
        const q = G.at(m.path, m.gateS); ctx.fillStyle = '#ff00aa'; ctx.fillRect(q.x - 3, q.y - 3, 6, 6);
      }
      ctx.font = '600 12px "FS Fira", "Fira Sans", sans-serif'; ctx.fillStyle = '#000';
      for (const a of sim.agents) {
        ctx.fillStyle = a.counted ? '#0a0' : (a.wait ? '#c00' : '#000');
        ctx.fillText(a.id + (a.wait ? ' ' + a.wait : ''), a.x + 10, a.y - 10);
      }
      ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(8, 8, 330, 64); ctx.fillStyle = '#fff'; ctx.font = '600 16px "FS Fira", "Fira Sans", sans-serif';
      ctx.fillText(`t=${sim.t.toFixed(1)}  seed=${sim.plan.seed}  ${sim.plan.mode}/${sim.plan.density}`, 16, 30);
      ctx.fillText(`valós: autó ${sim.actual.car}  bicikli ${sim.actual.bike}  gyalogos ${sim.actual.ped}`, 16, 54);
    }
  }

  FS.Render = { Renderer, COLORS: C };
})(window.FS = window.FS || {});
