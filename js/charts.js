'use strict';
// Small SVG/HTML chart helpers. Every mark carries a data-tip; one shared tooltip reads it.
const C = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tip = html => (html ? ` data-tip="${esc(html)}"` : '');
  const f1 = v => (v == null || isNaN(v) ? '–' : v.toFixed(1));
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  // Charts need their container width, so views emit a placeholder and the chart is drawn after insertion.
  let queue = [], seq = 0;
  function defer(fn) { const id = 'ch' + (++seq); queue.push([id, fn]); return `<div class="chart" id="${id}"></div>`; }
  function flush() { const q = queue; queue = []; for (const [id, fn] of q) { const e = document.getElementById(id); if (e) e.innerHTML = fn(Math.max(280, e.clientWidth)); } }

  // Tick values between lo and hi; with cover=true the first and last tick enclose the data (for axes that start at a tick).
  function ticks(lo, hi, n = 5, cover = false) {
    const span = hi - lo || 1;
    const raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
    const from = cover ? Math.floor(lo / step) * step : Math.ceil(lo / step) * step;
    const to = cover ? Math.ceil(hi / step) * step : hi;
    const out = [];
    for (let v = from; v <= to + step * 1e-6; v += step) out.push(+v.toFixed(6));
    return out;
  }
  const fmtTick = v => (Math.abs(v) < 1 && v !== 0 ? v.toFixed(2).replace(/0$/, '') : String(+v.toFixed(1)));

  function frame(w, h, m, x0, x1, y0, y1) {
    const sx = v => m.l + (v - x0) / (x1 - x0 || 1) * (w - m.l - m.r);
    const sy = v => h - m.b - (v - y0) / (y1 - y0 || 1) * (h - m.t - m.b);
    return { sx, sy };
  }
  const yGrid = (w, m, sy, tk, fmt = fmtTick) => tk.map(v => `<line class="gridl" x1="${m.l}" x2="${w - m.r}" y1="${sy(v)}" y2="${sy(v)}"/><text x="${m.l - 6}" y="${sy(v) + 4}" text-anchor="end">${fmt(v)}</text>`).join('');

  // Vertical bars, one per category (used for week-by-week series). Null values leave a gap.
  function vbar({ data, h = 220, ref, color = 'var(--s1)', yLabel }) {
    return defer(w => {
      const m = { l: 34, r: ref ? 58 : 8, t: 14, b: 24 };
      const vals = data.map(d => d.value || 0);
      const tk = ticks(Math.min(0, ...vals), Math.max(1, ...vals, ref ? ref.value : 0), 5, true);
      const y0 = tk[0], y1 = tk[tk.length - 1];
      const { sy } = frame(w, h, m, 0, 1, y0, y1);
      const band = (w - m.l - m.r) / data.length, bw = Math.min(30, Math.max(3, band - 2));
      let s = yGrid(w, m, sy, tk);
      data.forEach((d, i) => {
        const cx = m.l + band * (i + 0.5), x = cx - bw / 2;
        if (d.value != null) {
          const top = sy(Math.max(d.value, 0)), bot = sy(Math.min(d.value, 0)), r = Math.min(4, bw / 2, (bot - top) / 2);
          const up = d.value >= 0;
          const path = up
            ? `M${x},${bot}V${top + r}Q${x},${top} ${x + r},${top}H${x + bw - r}Q${x + bw},${top} ${x + bw},${top + r}V${bot}Z`
            : `M${x},${top}V${bot - r}Q${x},${bot} ${x + r},${bot}H${x + bw - r}Q${x + bw},${bot} ${x + bw},${bot - r}V${top}Z`;
          s += `<g><rect class="hit" x="${cx - band / 2}" y="${m.t}" width="${band}" height="${h - m.t - m.b}"${tip(d.tip)}/><path class="mark" d="${path}" fill="${color}" pointer-events="none"/></g>`;
        }
        if (data.length <= 20 || i % 2 === 0) s += `<text x="${cx}" y="${h - 7}" text-anchor="middle">${esc(d.label)}</text>`;
      });
      s += `<line class="axisl" x1="${m.l}" x2="${w - m.r}" y1="${sy(0)}" y2="${sy(0)}"/>`;
      if (ref) s += `<line x1="${m.l}" x2="${w - m.r}" y1="${sy(ref.value)}" y2="${sy(ref.value)}" stroke="var(--ink)" stroke-width="1"/><text class="lbl" x="${w - m.r + 5}" y="${sy(ref.value) + 4}">${esc(ref.label)}</text>`;
      if (yLabel) s += `<text x="${m.l}" y="9">${esc(yLabel)}</text>`;
      return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">${s}</svg>`;
    });
  }

  // Lines with direct end labels; optional single marker per series.
  function line({ series, h = 300, xLabel, yLabel, xMax }) {
    return defer(w => {
      const m = { l: 36, r: 46, t: 16, b: 34 };
      const all = series.flatMap(s => s.pts);
      const x1 = xMax || Math.max(...all.map(p => p.x)), tk = ticks(0, Math.max(...all.map(p => p.y)), 5, true);
      const { sx, sy } = frame(w, h, m, 1, x1, tk[0], tk[tk.length - 1]);
      let s = yGrid(w, m, sy, tk);
      for (const v of ticks(1, x1, 8)) if (v >= 1) s += `<text x="${sx(v)}" y="${h - 16}" text-anchor="middle">${v}</text>`;
      s += `<line class="axisl" x1="${m.l}" x2="${w - m.r}" y1="${sy(tk[0])}" y2="${sy(tk[0])}"/>`;
      // end labels, nudged apart so close finishes stay readable
      const ends = series.map(sr => { const e = sr.pts[sr.pts.length - 1]; return { name: sr.name, x: sx(e.x) + 6, y: sy(e.y) + 4 }; }).sort((p, q) => p.y - q.y);
      ends.forEach((e, i) => { if (i && e.y < ends[i - 1].y + 12) e.y = ends[i - 1].y + 12; });
      for (const e of ends) s += `<text class="lbl" x="${e.x}" y="${e.y}">${esc(e.name)}</text>`;
      for (const sr of series) {
        s += `<polyline fill="none" stroke="${sr.color}" stroke-width="2" stroke-linejoin="round" points="${sr.pts.map(p => `${sx(p.x)},${sy(p.y)}`).join(' ')}"/>`;
        if (sr.mark) s += `<circle class="ring" cx="${sx(sr.mark.x)}" cy="${sy(sr.mark.y)}" r="5" fill="${sr.color}"${tip(sr.mark.tip)}/>`;
        for (const p of sr.pts) s += `<circle class="hit" cx="${sx(p.x)}" cy="${sy(p.y)}" r="7"${tip(p.tip)}/>`;
      }
      if (xLabel) s += `<text x="${(m.l + w - m.r) / 2}" y="${h - 2}" text-anchor="middle">${esc(xLabel)}</text>`;
      if (yLabel) s += `<text x="${m.l}" y="10">${esc(yLabel)}</text>`;
      return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">${s}</svg>`;
    });
  }

  // Scatter with reference lines, optional trend line, quadrant captions and collision-free labels.
  function scatter({ pts, h = 460, xLabel, yLabel, xRef, yRef, trend, quad, yFmt = fmtTick, labelCount = 14 }) {
    return defer(w => {
      const m = { l: 44, r: 16, t: 18, b: 38 };
      const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
      const pad = (lo, hi) => { const d = (hi - lo || 1) * 0.06; return [lo - d, hi + d]; };
      const [xa, xb] = pad(Math.min(...xs), Math.max(...xs)), [ya, yb] = pad(Math.min(...ys), Math.max(...ys));
      const { sx, sy } = frame(w, h, m, xa, xb, ya, yb);
      let s = yGrid(w, m, sy, ticks(ya, yb), yFmt);
      for (const v of ticks(xa, xb, 7)) s += `<text x="${sx(v)}" y="${h - 20}" text-anchor="middle">${fmtTick(v)}</text>`;
      s += `<line class="axisl" x1="${m.l}" x2="${w - m.r}" y1="${h - m.b}" y2="${h - m.b}"/>`;
      if (xRef != null) s += `<line class="axisl" x1="${sx(xRef)}" x2="${sx(xRef)}" y1="${m.t}" y2="${h - m.b}"/>`;
      if (yRef != null) s += `<line class="axisl" x1="${m.l}" x2="${w - m.r}" y1="${sy(yRef)}" y2="${sy(yRef)}"/>`;
      if (trend) s += `<line x1="${sx(xa)}" y1="${sy(trend.a + trend.b * xa)}" x2="${sx(xb)}" y2="${sy(trend.a + trend.b * xb)}" stroke="var(--ink)" stroke-width="1"/>`;
      if (quad) {
        const q = (txt, x, y, anchor) => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-weight="600">${esc(txt)}</text>`;
        s += q(quad[0], m.l + 6, m.t + 10, 'start') + q(quad[1], w - m.r - 6, m.t + 10, 'end') + q(quad[2], m.l + 6, h - m.b - 8, 'start') + q(quad[3], w - m.r - 6, h - m.b - 8, 'end');
      }
      const boxes = [];
      const order = [...pts].sort((a, b) => (b.rank || 0) - (a.rank || 0));
      let labels = '', dots = '';
      order.forEach((p, i) => {
        const x = sx(p.x), y = sy(p.y);
        dots += `<a href="${p.href || '#'}"><circle class="ring" cx="${x}" cy="${y}" r="5" fill="${p.hl === false ? 'var(--mute)' : 'var(--s1)'}"/><circle class="hit" cx="${x}" cy="${y}" r="11"${tip(p.tip)}/></a>`;
        if (i >= labelCount && !p.force) return;
        const tw = p.name.length * 6.2, bx = x + 8 + tw > w - m.r ? x - 8 - tw : x + 8;
        const box = [bx, y - 9, bx + tw, y + 5];
        if (boxes.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return;
        boxes.push(box);
        labels += `<text class="lbl" x="${bx}" y="${y + 4}">${esc(p.name)}</text>`;
      });
      if (xLabel) s += `<text x="${(m.l + w - m.r) / 2}" y="${h - 4}" text-anchor="middle">${esc(xLabel)}</text>`;
      if (yLabel) s += `<text x="${m.l}" y="10">${esc(yLabel)}</text>`;
      return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">${s}${dots}${labels}</svg>`;
    });
  }

  // Ranked horizontal bars (plain HTML so labels stay crisp and rows can link).
  function hbar(rows, { fmt = f1, emph = false } = {}) {
    const max = Math.max(...rows.map(r => Math.abs(r.value)), 0.0001);
    return rows.map(r => `<a class="hb${emph && !r.hl ? ' dim' : ''}" href="${r.href || '#'}"${r.href ? '' : ' onclick="return false"'}${tip(r.tip)}>
      <span class="hb-l">${r.html || esc(r.label)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span>
      <span class="hb-t"><span class="hb-f" style="width:${Math.abs(r.value) / max * 100}%"></span></span>
      <span class="hb-v">${fmt(r.value)}</span></a>`).join('');
  }

  function spark(values, w = 84, h = 22) {
    const v = values.filter(x => x != null);
    if (v.length < 2) return '';
    const lo = Math.min(...v), hi = Math.max(...v), n = values.length;
    const px = i => 2 + i / (n - 1) * (w - 6), py = y => h - 3 - (y - lo) / (hi - lo || 1) * (h - 6);
    let d = '', pen = false, lastI = 0;
    values.forEach((y, i) => { if (y == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${px(i).toFixed(1)},${py(y).toFixed(1)}`; pen = true; lastI = i; });
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${d}" fill="none" stroke="var(--s1)" stroke-width="1.5"/><circle cx="${px(lastI)}" cy="${py(values[lastI])}" r="2.5" fill="var(--s1)"/></svg>`;
  }

  // Part-to-whole bar with a labelled legend (values always shown as text, never colour alone).
  function segbar(parts) {
    const pos = parts.filter(p => p.value > 0), total = pos.reduce((s, p) => s + p.value, 0) || 1;
    return `<div class="segbar">${pos.map(p => `<span style="flex:${p.value};background:${p.color}"${tip(`<b>${esc(p.name)}</b><br>${f1(p.value)} pts · ${Math.round(p.value / total * 100)}%`)}></span>`).join('')}</div>
      <div class="legend">${pos.map(p => `<span><i style="background:${p.color}"></i>${esc(p.name)} <b>${Math.round(p.value / total * 100)}%</b></span>`).join('')}</div>`;
  }

  // Diverging cell colour: t in [-1, 1], neutral grey at 0.
  function divStyle(t) {
    t = Math.max(-1, Math.min(1, t || 0));
    const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const mid = hex(css('--div-mid')), pole = hex(css(t < 0 ? '--div-lo' : '--div-hi'));
    const a = Math.abs(t), rgb = mid.map((v, i) => Math.round(v + (pole[i] - v) * a));
    const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    return `background:rgb(${rgb});color:${lum > 0.6 ? '#0b0b0b' : '#fff'}`;
  }

  // One shared tooltip for every [data-tip] element.
  function initTips() {
    const el = document.getElementById('tip');
    const move = e => { const pad = 14, r = el.getBoundingClientRect(); el.style.left = Math.min(e.clientX + pad, innerWidth - r.width - 8) + 'px'; el.style.top = (e.clientY + pad + r.height > innerHeight ? e.clientY - r.height - pad : e.clientY + pad) + 'px'; };
    document.addEventListener('mousemove', e => {
      const t = e.target.closest && e.target.closest('[data-tip]');
      if (!t) { el.hidden = true; return; }
      el.innerHTML = t.getAttribute('data-tip'); el.hidden = false; move(e);
    });
    document.addEventListener('mouseleave', () => { el.hidden = true; });
  }

  return { esc, tip, f1, defer, flush, vbar, line, scatter, hbar, spark, segbar, divStyle, initTips };
})();
