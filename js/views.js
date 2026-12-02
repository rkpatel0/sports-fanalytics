'use strict';
(() => {
  const { esc, f1, tip } = C;
  const app = document.getElementById('app');
  const TABS = [['pulse', 'Pulse'], ['rankings', 'Rankings'], ['consistency', 'Consistency'], ['regression', 'Regression'],
    ['matchups', 'Matchups'], ['draft', 'Draft Lab'], ['league', 'My League'], ['settings', 'Settings']];
  const POSC = { QB: 'var(--s1)', RB: 'var(--s2)', WR: 'var(--s3)', TE: 'var(--s4)', K: 'var(--s5)' };
  const SRCC = { Passing: 'var(--s1)', Rushing: 'var(--s2)', Receiving: 'var(--s3)', Touchdowns: 'var(--s4)', Other: 'var(--s5)' };
  const ui = { pos: 'RB', rpos: 'ALL', bpos: 'ALL', q: '', sort: {}, draft: null, lg: null };

  const chip = pos => `<span class="chip ${pos}">${pos}</span>`;
  const plink = p => `<a href="#/player/${p.id}">${esc(p.name)}</a>`;
  const who = p => `${plink(p)} <span class="muted">${p.team}</span>`;
  const pct = v => Math.round(v * 100) + '%';
  const plus = v => (v > 0 ? '+' : '') + f1(v);
  const delta = v => (v == null ? '–' : `<span class="${v >= 0 ? 'up' : 'down'}">${v >= 0 ? '▲' : '▼'} ${f1(Math.abs(v))}</span>`);
  const seg = (key, opts) => `<span class="segc">${opts.map(o => `<button type="button" data-set="${key}:${o}" class="${ui[key] === o ? 'on' : ''}">${o}</button>`).join('')}</span>`;
  const head = (title, sub, right = '') => `<div class="head"><div><h1>${title}</h1><p class="sub" style="margin:0">${sub}</p></div><div class="filters">${right}</div></div>`;
  const card = (cls, title, sub, body) => `<section class="card ${cls}"><h2>${title}</h2><p class="sub">${sub}</p>${body}</section>`;
  const tile = (k, v, d) => `<div class="tile"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
  const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

  function table(id, cols, rows, def, opts = {}) {
    const st = ui.sort[id] || def;
    const col = cols.find(c => c.k === st.k);
    if (col && col.val) rows = [...rows].sort((a, b) => { const x = col.val(a), y = col.val(b); return ((x == null) - (y == null)) || (typeof x === 'string' ? x.localeCompare(y) : x - y) * st.dir; });
    return `<div class="${opts.tall ? '' : 'scroll'}" style="overflow-x:auto"><table><thead><tr>${cols.map(c => `<th class="${c.num ? 'num' : ''}"${c.val ? ` data-sort="${id}:${c.k}"` : ''}${tip(c.tip)}>${c.label}${st.k === c.k ? (st.dir < 0 ? ' ↓' : ' ↑') : ''}</th>`).join('')}</tr></thead>
      <tbody>${rows.slice(0, opts.limit || 200).map((r, i) => `<tr class="${opts.rowClass ? opts.rowClass(r) : ''}">${cols.map(c => `<td class="${c.num ? 'num' : ''}"${c.attr ? c.attr(r) : ''}>${c.cell(r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  function statline(g, sep = '<br>') {
    const a = [];
    if (g.att) a.push(`${g.cmp || 0}/${g.att} pass, ${g.pyd || 0} yd, ${g.ptd || 0} TD${g.int ? `, ${g.int} INT` : ''}`);
    if (g.car) a.push(`${g.car} car, ${g.ryd || 0} yd${g.rtd ? `, ${g.rtd} TD` : ''}`);
    if (g.tgt) a.push(`${g.rec || 0}/${g.tgt} rec, ${g.cyd || 0} yd${g.ctd ? `, ${g.ctd} TD` : ''}`);
    const fg = (g.fg19 || 0) + (g.fg29 || 0) + (g.fg39 || 0) + (g.fg49 || 0) + (g.fg59 || 0) + (g.fg60 || 0);
    if (fg || g.fgx || g.xp) a.push(`${fg}/${fg + (g.fgx || 0)} FG, ${g.xp || 0} XP`);
    return a.join(sep);
  }

  // ---------- Pulse ----------
  function pulse() {
    const v = FF.view;
    const q = v.players.filter(p => p.qualified && p.pos !== 'K');
    const top = [...q].sort((a, b) => b.ppg - a.ppg)[0];
    const big = v.players.flatMap(p => p.games.map(g => ({ p, g }))).sort((a, b) => b.g.pts - a.g.pts).slice(0, 10);
    const movers = q.filter(p => p.trend != null && Math.max(p.last3, p.priorPpg) >= 8);
    const risers = [...movers].sort((a, b) => b.trend - a.trend).slice(0, 8);
    const fallers = [...movers].sort((a, b) => a.trend - b.trend).slice(0, 8);
    const steady = [...q].filter(p => p.posRank <= v.thr[p.pos]).sort((a, b) => b.startPct - a.startPct || b.ppg - a.ppg)[0];
    const moveRow = p => ({ html: `${chip(p.pos)} ${esc(p.name)}`, sub: `${f1(p.priorPpg)} → ${f1(p.last3)}`, value: p.trend, href: `#/player/${p.id}` });
    return head(`${FF.data.season} season pulse`, `Through week ${v.last}. Points use the scoring selected above; a player needs ${v.minGames}+ games to be ranked.`)
      + `<div class="tiles">
        ${tile('Best per game', f1(top.ppg), `${who(top)} · ${top.pos}1`)}
        ${tile('Biggest single game', f1(big[0].g.pts), `${who(big[0].p)} · week ${big[0].g.w} vs ${big[0].g.o}`)}
        ${tile('Hottest riser, last 3 weeks', plus(risers[0].trend), `${who(risers[0])} · ${f1(risers[0].priorPpg)} → ${f1(risers[0].last3)} per game`)}
        ${tile('Most reliable starter', pct(steady.startPct), `${who(steady)} · startable weeks`)}
      </div><div class="grid">`
      + ['QB', 'RB', 'WR', 'TE'].map(pos => card('c3', `Top ${pos}s`, 'Points per game', C.hbar(v.ranked[pos].slice(0, 8).map(p => ({ label: p.name, sub: p.team, value: p.ppg, href: `#/player/${p.id}`, tip: `<b>${esc(p.name)}</b><br>${f1(p.total)} pts in ${p.gp} games` }))))).join('')
      + card('c6', 'Risers', 'Last 3 weeks vs. their average before that (points per game)', C.hbar(risers.map(moveRow), { fmt: plus }))
      + card('c6', 'Fallers', 'Last 3 weeks vs. their average before that (points per game)', C.hbar(fallers.map(moveRow), { fmt: plus }))
      + card('', 'Biggest games of the season', 'Top ten single-week scores', table('big', [
        { k: 'p', label: 'Player', cell: r => `${chip(r.p.pos)} ${who(r.p)}` },
        { k: 'w', label: 'Week', num: 1, cell: r => r.g.w }, { k: 'o', label: 'Opponent', cell: r => r.g.o },
        { k: 'pts', label: 'Points', num: 1, cell: r => f1(r.g.pts) }, { k: 'l', label: 'Stat line', cell: r => statline(r.g, ' · ') },
      ], big, { k: 'none' }))
      + '</div>';
  }

  // ---------- Rankings ----------
  function rankings() {
    const v = FF.view;
    const q = ui.q.trim().toLowerCase();
    let rows = v.players.filter(p => (ui.rpos === 'ALL' || p.pos === ui.rpos) && (q ? p.name.toLowerCase().includes(q) : p.qualified));
    const cols = [
      { k: 'i', label: '#', num: 1, cell: (r, i) => i + 1 },
      { k: 'name', label: 'Player', val: r => r.name, cell: r => `${chip(r.pos)} ${who(r)}` },
      { k: 'gp', label: 'GP', num: 1, val: r => r.gp, cell: r => r.gp },
      { k: 'ppg', label: 'Pts/G', num: 1, val: r => r.ppg, cell: r => `<b>${f1(r.ppg)}</b>` },
      { k: 'total', label: 'Total', num: 1, val: r => r.total, cell: r => f1(r.total) },
      { k: 'last3', label: 'Last 3', num: 1, val: r => r.last3, cell: r => f1(r.last3) },
      { k: 'trend', label: 'Trend', num: 1, val: r => r.trend, cell: r => delta(r.trend), tip: 'Last 3 weeks per game minus the average before that' },
      { k: 'start', label: 'Startable', num: 1, val: r => r.startPct, cell: r => pct(r.startPct), tip: 'Share of games finishing inside the starting range for this league size' },
      { k: 'floor', label: 'Floor', num: 1, val: r => r.floor, cell: r => f1(r.floor), tip: '25th percentile game' },
      { k: 'ceil', label: 'Ceiling', num: 1, val: r => r.ceil, cell: r => f1(r.ceil), tip: '75th percentile game' },
      { k: 'vorp', label: 'Value', num: 1, val: r => r.vorp, cell: r => plus(r.vorp), tip: 'Points per game above a replacement-level starter at the position' },
      { k: 'sp', label: 'Week by week', cell: r => C.spark(v.weeks.map(w => { const g = r.games.find(x => x.w === w); return g ? g.pts : null; })) },
    ];
    return head('Rankings', `Every ranked player under the selected scoring. Click a column to sort; ${v.minGames}+ games to qualify (search shows everyone).`,
      `${seg('rpos', ['ALL', ...FF.POS])}<input data-bind="q" value="${esc(ui.q)}" placeholder="Search player" size="16">`)
      + `<div class="grid"><section class="card">${table('rank', cols, rows, { k: 'ppg', dir: -1 }, { limit: 150 })}</section></div>`;
  }

  // ---------- Player ----------
  function player(id) {
    const v = FF.view, p = v.byId.get(id);
    if (!p) return `<p class="pad muted">That player has no ${FF.data.season} stats. <a href="#/rankings">Back to rankings</a></p>`;
    const byWeek = new Map(p.games.map(g => [g.w, g]));
    const weekly = k => v.weeks.map(w => { const g = byWeek.get(w); return { label: w, value: g ? (k === 'pts' ? g.pts : g[k] || 0) : null, tip: g ? `<b>Week ${w} vs ${g.o}</b><br>${k === 'pts' ? `${f1(g.pts)} pts · ${p.pos}${g.rk} that week<br>${statline(g)}` : `${g[k] || 0}`}` : '' }; });
    const usage = { QB: [['att', 'Pass attempts'], ['car', 'Carries']], RB: [['car', 'Carries'], ['tgt', 'Targets']], WR: [['tgt', 'Targets'], ['ay', 'Air yards']], TE: [['tgt', 'Targets'], ['ay', 'Air yards']], K: [] }[p.pos];
    const nx = p.next;
    return `<div class="phead"><img src="${esc(p.img || '')}" alt="" onerror="this.style.visibility='hidden'">
        <div><h1>${esc(p.name)}</h1><div class="muted">${chip(p.pos)} ${p.team}${p.posRank ? ` · ${p.pos}${p.posRank} by points per game` : ' · too few games to rank'}${nx ? ` · next: ${nx.home ? 'vs' : '@'} ${nx.opp}` : ''}</div></div></div>
      <div class="tiles six">
        ${tile('Points per game', f1(p.ppg), `${f1(p.total)} total in ${p.gp} games`)}
        ${tile('Last 3 weeks', f1(p.last3), p.trend == null ? 'not enough games' : `${delta(p.trend)} vs. before`)}
        ${tile('Startable weeks', pct(p.startPct), `top ${v.thr[p.pos]} ${p.pos} finishes`)}
        ${tile('Floor – ceiling', `${f1(p.floor)} – ${f1(p.ceil)}`, 'middle half of games')}
        ${tile('Value over replacement', plus(p.vorp), 'points per game')}
        ${p.pos === 'K' ? tile('Best game', f1(p.best), 'season high') : tile('Touchdowns', p.tds, `${f1(p.xtd)} expected from yardage`)}
      </div><div class="grid">`
      + card('c8', 'Fantasy points by week', 'Gaps are byes or missed games. The line is the season average.', C.vbar({ data: weekly('pts'), h: 260, ref: { value: p.ppg, label: `avg ${f1(p.ppg)}` } }))
      + card('c4', 'Where the points come from', 'Season total split by source', C.segbar(FF.SOURCES.map(s => ({ name: s, value: p.src[s], color: SRCC[s] })))
        + (nx && p.proj != null ? `<p class="sub" style="margin-top:16px">Next: ${nx.home ? 'vs' : '@'} <b>${nx.opp}</b>, who allow the ${ordinal(v.defRank[nx.opp][p.pos])}-most points to ${p.pos}s. Estimate <b>${f1(p.proj)}</b> pts (season and recent form, adjusted for opponent).</p>` : ''))
      + usage.map(([k, label]) => card('c6', label, 'Per week', C.vbar({ data: weekly(k), h: 170 }))).join('')
      + card('', 'Game log', 'Every game this season', table('log', [
        { k: 'w', label: 'Week', num: 1, val: g => g.w, cell: g => g.w }, { k: 'o', label: 'Opp', cell: g => g.o },
        { k: 'pts', label: 'Points', num: 1, val: g => g.pts, cell: g => `<b>${f1(g.pts)}</b>` },
        { k: 'rk', label: 'Finish', num: 1, val: g => g.rk, cell: g => `${p.pos}${g.rk}` }, { k: 'l', label: 'Stat line', cell: g => statline(g, ' · ') },
      ], p.games, { k: 'w', dir: 1 }))
      + '</div>';
  }

  // ---------- Consistency ----------
  function consistency() {
    const v = FF.view, pos = ui.pos;
    const pool = v.ranked[pos].slice(0, Math.max(24, v.thr[pos] * 2));
    const med = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
    const pts = pool.map((p, i) => ({ x: p.ppg, y: p.startPct, name: p.name, rank: pool.length - i, href: `#/player/${p.id}`,
      tip: `<b>${esc(p.name)}</b> · ${p.team}<br>${f1(p.ppg)} pts/game · startable ${pct(p.startPct)}<br>floor ${f1(p.floor)} · ceiling ${f1(p.ceil)}` }));
    return head('Consistency map', `Average output against how often a player actually finished as a startable ${pos} (top ${v.thr[pos]} that week). Lines mark the medians.`, seg('pos', FF.POS))
      + '<div class="grid">'
      + card('', `${pos}: points per game vs. startable weeks`, 'Hover a dot for detail, click to open the player', C.scatter({ pts, xLabel: 'Points per game', yLabel: 'Share of games startable', yFmt: pct,
        xRef: med(pts.map(p => p.x)), yRef: med(pts.map(p => p.y)), quad: ['Reliable depth', 'Weekly starters', 'Bench', 'Boom or bust'] }))
      + card('', 'Same players as a table', 'Volatility is the standard deviation of weekly points', table('cons', [
        { k: 'name', label: 'Player', val: r => r.name, cell: r => `${chip(r.pos)} ${who(r)}` },
        { k: 'ppg', label: 'Pts/G', num: 1, val: r => r.ppg, cell: r => f1(r.ppg) }, { k: 'start', label: 'Startable', num: 1, val: r => r.startPct, cell: r => pct(r.startPct) },
        { k: 'floor', label: 'Floor', num: 1, val: r => r.floor, cell: r => f1(r.floor) }, { k: 'ceil', label: 'Ceiling', num: 1, val: r => r.ceil, cell: r => f1(r.ceil) },
        { k: 'sd', label: 'Volatility', num: 1, val: r => r.sd, cell: r => f1(r.sd) }, { k: 'best', label: 'Best game', num: 1, val: r => r.best, cell: r => f1(r.best) },
      ], pool, { k: 'ppg', dir: -1 }))
      + '</div>';
  }

  // ---------- Regression ----------
  function regression() {
    const v = FF.view;
    const pos = ui.pos === 'K' ? 'RB' : ui.pos;
    const pool = v.ranked[pos].slice(0, Math.max(24, v.thr[pos] * 2));
    const n = pool.length, mx = FF.mean(pool.map(p => p.opp)), my = FF.mean(pool.map(p => p.ppg));
    const b = pool.reduce((s, p) => s + (p.opp - mx) * (p.ppg - my), 0) / (pool.reduce((s, p) => s + (p.opp - mx) ** 2, 0) || 1);
    const a = my - b * mx;
    for (const p of pool) p.resid = p.ppg - (a + b * p.opp);
    const oppName = { QB: 'pass attempts + carries', RB: 'carries + targets', WR: 'targets', TE: 'targets' }[pos];
    const tdRow = p => ({ html: esc(p.name), sub: `${p.tds} TD, ${f1(p.xtd)} expected`, value: p.tdPtsOE, href: `#/player/${p.id}`, tip: `<b>${esc(p.name)}</b><br>${p.tds} touchdowns vs ${f1(p.xtd)} expected from yardage<br>${plus(p.tdPtsOE)} fantasy points from TD luck` });
    const hot = [...pool].sort((x, y) => y.tdPtsOE - x.tdPtsOE).slice(0, 8), cold = [...pool].sort((x, y) => x.tdPtsOE - y.tdPtsOE).slice(0, 8);
    return head('Regression radar', 'Touchdowns swing week to week far more than yardage and volume. These views separate what a player has earned from what has bounced their way.', seg('pos', ['QB', 'RB', 'WR', 'TE']))
      + '<div class="grid">'
      + card('c6', 'Running hot: sell-high candidates', `${pos}s with the most fantasy points from touchdowns above what their yardage predicts`, C.hbar(hot.map(tdRow), { fmt: plus }))
      + card('c6', 'Running cold: buy-low candidates', `${pos}s with the most points left on the table by touchdown luck`, C.hbar(cold.map(tdRow), { fmt: plus }))
      + card('', `${pos}: opportunity vs. production`, `Each dot is a player: ${oppName} per game against points per game. The line is the position's trend; below it means the workload is not being turned into points yet.`,
        C.scatter({ pts: pool.map(p => ({ x: p.opp, y: p.ppg, name: p.name, rank: Math.abs(p.resid), href: `#/player/${p.id}`, tip: `<b>${esc(p.name)}</b> · ${p.team}<br>${f1(p.opp)} ${oppName}/game<br>${f1(p.ppg)} pts/game, ${plus(p.resid)} vs. trend` })),
          xLabel: `Opportunities per game (${oppName})`, yLabel: 'Points per game', trend: { a, b }, h: 440 }))
      + card('', 'Same players as a table', 'Sorted by how far production sits from the workload trend', table('reg', [
        { k: 'name', label: 'Player', val: r => r.name, cell: r => `${chip(r.pos)} ${who(r)}` },
        { k: 'opp', label: 'Opps/G', num: 1, val: r => r.opp, cell: r => f1(r.opp) }, { k: 'ppg', label: 'Pts/G', num: 1, val: r => r.ppg, cell: r => f1(r.ppg) },
        { k: 'resid', label: 'vs. trend', num: 1, val: r => r.resid, cell: r => plus(r.resid) },
        { k: 'tds', label: 'TD', num: 1, val: r => r.tds, cell: r => r.tds }, { k: 'xtd', label: 'Expected TD', num: 1, val: r => r.xtd, cell: r => f1(r.xtd) },
        { k: 'tdoe', label: 'TD luck (pts)', num: 1, val: r => r.tdPtsOE, cell: r => plus(r.tdPtsOE) },
      ], pool, { k: 'resid', dir: 1 }))
      + '</div>';
  }

  // ---------- Matchups ----------
  function matchups() {
    const v = FF.view;
    const spread = {};
    for (const pos of FF.POS) { const vals = v.teams.map(t => v.def[t][pos]); const m = FF.mean(vals); spread[pos] = Math.sqrt(FF.mean(vals.map(x => (x - m) ** 2))) || 1; }
    const cols = [{ k: 'team', label: 'Defence', val: t => t, cell: t => `<b>${t}</b>` },
      ...FF.POS.map(pos => ({ k: pos, label: `vs ${pos}`, num: 1, val: t => v.def[t][pos], cell: t => f1(v.def[t][pos]),
        attr: t => ` class="heat" style="${C.divStyle((v.def[t][pos] - v.defAvg[pos]) / (2 * spread[pos]))}"${tip(`<b>${t} vs ${pos}</b><br>${f1(v.def[t][pos])} pts/game allowed, ${ordinal(v.defRank[t][pos])}-most<br>league average ${f1(v.defAvg[pos])}`)}` })),
      { k: 'next', label: v.nextWeek ? `Week ${v.nextWeek}` : 'Next', cell: t => (v.sched[t] ? `${v.sched[t].home ? 'vs' : '@'} ${v.sched[t].opp}` : '<span class="muted">bye</span>') }];
    const implied = Object.entries(v.sched).filter(([, s]) => s.implied != null).sort((a, b) => b[1].implied - a[1].implied);
    const starters = v.players.filter(p => p.posRank && p.posRank <= v.thr[p.pos] * 1.5 && p.proj != null && p.pos !== 'K');
    const spot = p => ({ html: `${chip(p.pos)} ${esc(p.name)}`, sub: `${p.next.home ? 'vs' : '@'} ${p.next.opp}`, value: (p.matchup - 1) * 100, href: `#/player/${p.id}`,
      tip: `<b>${esc(p.name)}</b><br>${p.next.opp} allow ${f1(v.def[p.next.opp][p.pos])} pts/game to ${p.pos}s (avg ${f1(v.defAvg[p.pos])})<br>estimate ${f1(p.proj)} pts` });
    const pc = x => (x > 0 ? '+' : '') + Math.round(x) + '%';
    return head('Matchups', 'Fantasy points each defence gives up per game, by position. Red cells allow more than average (good for your player), blue cells allow less.')
      + '<div class="grid">'
      + card('c7', 'Points allowed by defence', 'Per game, under the selected scoring. Click a column to sort.', table('def', cols, v.teams, { k: 'RB', dir: -1 }, { limit: 40, tall: true })
        + `<div class="legend" style="margin-top:10px"><span><i style="background:var(--div-lo)"></i>allows fewer points</span><span><i style="background:var(--div-mid)"></i>league average</span><span><i style="background:var(--div-hi)"></i>allows more points</span></div>`)
      + (v.nextWeek ? card('c5', `Week ${v.nextWeek} implied team totals`, 'Points each offence is expected to score, from the betting spread and total', C.hbar(implied.map(([t, s]) => ({ label: t, sub: `${s.home ? 'vs' : '@'} ${s.opp}`, value: s.implied })))) : '')
      + (v.nextWeek ? card('c6', `Best draws, week ${v.nextWeek}`, 'Startable players whose opponent allows the most to their position, vs. league average', C.hbar([...starters].sort((a, b) => b.matchup - a.matchup).slice(0, 10).map(spot), { fmt: pc }))
        + card('c6', `Toughest draws, week ${v.nextWeek}`, 'Startable players facing the stingiest defences for their position', C.hbar([...starters].sort((a, b) => a.matchup - b.matchup).slice(0, 10).map(spot), { fmt: pc })) : '')
      + '</div>';
  }

  // ---------- Draft Lab ----------
  const teamAt = (i, T) => { const r = Math.floor(i / T), k = i % T; return r % 2 ? T - 1 - k : k; };
  function pickScore(p, roster, round, D, noise) {
    const L = FF.state.league, n = roster.filter(x => x.pos === p.pos).length;
    const cap = { QB: L.QB + 1, TE: L.TE + 1, K: L.K, RB: L.RB + L.FLEX + 3, WR: L.WR + L.FLEX + 3 }[p.pos];
    if (n >= cap) return -Infinity;
    if (p.pos === 'K') return round >= D.rounds - 2 ? 50 + p.vorp : -Infinity;
    let s = p.vorp;
    if (n < L[p.pos]) s += 1.5; else if (p.pos === 'QB' || p.pos === 'TE') s -= 3;
    return s + (noise ? Math.random() * 2.5 : 0);
  }
  const available = D => D.pool.filter(p => !D.taken.has(p.id));
  function bestPick(D, team, noise) {
    const round = Math.floor(D.picks.length / FF.state.league.teams);
    let best = null, bs = -Infinity;
    for (const p of available(D)) { const s = pickScore(p, D.rosters[team], round, D, noise); if (s > bs) { bs = s; best = p; } }
    return best || available(D)[0];
  }
  function doPick(D, p) { const team = teamAt(D.picks.length, FF.state.league.teams); D.picks.push({ p, team }); D.taken.add(p.id); D.rosters[team].push(p); }
  const draftDone = D => D.picks.length >= D.rounds * FF.state.league.teams || !available(D).length;
  function draftAdvance(D) { while (!draftDone(D) && teamAt(D.picks.length, FF.state.league.teams) !== D.slot) doPick(D, bestPick(D, teamAt(D.picks.length, FF.state.league.teams), true)); }
  function draftStart(slot) {
    const L = FF.state.league;
    const D = ui.draft = { slot: Math.min(L.teams, Math.max(1, +slot || 1)) - 1, rounds: L.QB + L.RB + L.WR + L.TE + L.FLEX + L.K + L.BN, picks: [], taken: new Set(),
      rosters: Array.from({ length: L.teams }, () => []), pool: FF.view.players.filter(p => p.qualified).sort((a, b) => b.vorp - a.vorp) };
    draftAdvance(D);
  }

  function draft() {
    const v = FF.view, L = FF.state.league, D = ui.draft;
    const curves = card('', 'Value curves: where each position falls off', `Points per game by positional rank. The dot marks replacement level in a ${L.teams}-team league; the steeper the drop before it, the more an early pick at that position is worth.`,
      C.line({ xLabel: 'Positional rank', yLabel: 'Points per game', xMax: 40, series: ['QB', 'RB', 'WR', 'TE'].map(pos => {
        const r = v.ranked[pos].slice(0, 40), ri = r.findIndex(p => p.ppg <= v.repl[pos]);
        return { name: pos, color: POSC[pos], pts: r.map((p, i) => ({ x: i + 1, y: p.ppg, tip: `<b>${pos}${i + 1} ${esc(p.name)}</b><br>${f1(p.ppg)} pts/game` })),
          mark: ri >= 0 ? { x: ri + 1, y: r[ri].ppg, tip: `<b>${pos} replacement level</b><br>${pos}${ri + 1}, ${f1(r[ri].ppg)} pts/game` } : null };
      }) }));
    const slotSel = `<label>Your draft slot <select id="slot">${Array.from({ length: L.teams }, (_, i) => `<option${D && D.slot === i ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label>
      <button type="button" class="primary" data-act="draftStart">${D ? 'Restart mock draft' : 'Start mock draft'}</button>`;
    const intro = head('Draft Lab', `Value-based rankings and a snake mock draft against ${L.teams - 1} bots, built from ${FF.data.season} per-game scoring. League shape comes from Settings.`, slotSel);
    const boardCols = draftBtn => [
      { k: 'i', label: '#', num: 1, cell: (r, i) => i + 1 }, { k: 'name', label: 'Player', cell: r => `${chip(r.pos)} ${who(r)}` },
      ...(draftBtn ? [] : [{ k: 'pr', label: 'Pos rank', cell: r => `${r.pos}${r.posRank}` }]), { k: 'ppg', label: 'Pts/G', num: 1, cell: r => f1(r.ppg) },
      { k: 'vorp', label: 'Value', num: 1, cell: r => plus(r.vorp), tip: 'Points per game above replacement level' },
      draftBtn ? { k: 'b', label: '', cell: r => `<button type="button" data-act="pick" data-arg="${r.id}">Draft</button>` } : { k: 'pace', label: '17-game pace', num: 1, cell: r => f1(r.ppg * 17) }];
    if (!D) {
      return intro + '<div class="grid">' + curves + card('', 'Big board', 'Top 75 by value over replacement', table('bb', boardCols(false), [...v.players].filter(p => p.qualified && p.pos !== 'K').sort((a, b) => b.vorp - a.vorp), { k: 'none' }, { limit: 75 })) + '</div>';
    }
    const done = draftDone(D), T = L.teams, mine = D.rosters[D.slot];
    const sug = done ? null : bestPick(D, D.slot, false);
    const avail = available(D).filter(p => ui.bpos === 'ALL' || p.pos === ui.bpos);
    const grid = Array.from({ length: D.rounds }, () => Array(T).fill(null));
    D.picks.forEach((pk, i) => { grid[Math.floor(i / T)][pk.team] = pk.p; });
    const board = `<div class="board" style="grid-template-columns:repeat(${T},minmax(0,1fr))">${Array.from({ length: T }, (_, t) => `<div class="bh">${t === D.slot ? '<b>You</b>' : 'T' + (t + 1)}</div>`).join('')}
      ${grid.map((row, r) => row.map((p, t) => (p ? `<div class="${p.pos}${t === D.slot ? ' mine' : ''}"${tip(`<b>${esc(p.name)}</b> · ${p.pos}${p.posRank}<br>Round ${r + 1} · ${f1(p.ppg)} pts/game`)}>${esc(p.name.split(' ').slice(1).join(' ') || p.name)}</div>` : '<div></div>')).join('')).join('')}</div>`;
    const status = done ? '<b>Draft complete.</b> Team strength is each roster\'s best starting lineup, in points per game.'
      : `<b>Round ${Math.floor(D.picks.length / T) + 1}, pick ${D.picks.length % T + 1}: you are on the clock.</b> Suggested: ${chip(sug.pos)} ${plink(sug)} (${plus(sug.vorp)} value) <button type="button" class="primary" data-act="pick" data-arg="${sug.id}">Draft ${esc(sug.name)}</button>`;
    const strength = D.rosters.map((r, t) => ({ label: t === D.slot ? 'You' : `Team ${t + 1}`, value: FF.lineup(r, 'ppg').total, hl: t === D.slot })).sort((a, b) => b.value - a.value);
    return intro + `<p class="note">${status}</p><div class="grid">`
      + (done ? card('', 'Team strength', 'Best starting lineup, points per game', C.hbar(strength, { emph: true })) : '')
      + (done ? '' : card('c6', 'Available', `${seg('bpos', ['ALL', ...FF.POS])}`, table('av', boardCols(true), avail, { k: 'none' }, { limit: 40 })))
      + card(done ? 'c8' : 'c6', 'Draft board', 'Snake order; your column is outlined. Colour bar and tooltip give the position.', board
        + `<div class="legend" style="margin-top:10px">${FF.POS.map(pos => `<span><i style="background:${POSC[pos]}"></i>${pos}</span>`).join('')}</div>`)
      + (done ? card('c4', 'Your roster', `${mine.length} players`, mine.map(p => `<div>${chip(p.pos)} ${who(p)} <span class="muted">${f1(p.ppg)}</span></div>`).join('')) : '')
      + curves + '</div>';
  }

  // ---------- My League (Sleeper) ----------
  async function leagueLoad(id) {
    id = String(id || '').trim();
    if (!/^\d{6,25}$/.test(id)) { ui.lg = { status: 'error', msg: 'A Sleeper league id is the long number in the league URL.' }; render(); return; }
    ui.lg = { status: 'loading' }; render();
    try {
      const base = 'https://api.sleeper.app/v1/league/' + id;
      const [league, users, rosters] = await Promise.all([base, base + '/users', base + '/rosters'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error('Sleeper returned ' + r.status); return r.json(); })));
      if (!league || !league.league_id) throw new Error('No league with that id.');
      FF.state.leagueId = id;
      FF.applySleeper(league);
      syncControls();
      ui.lg = { status: 'ok', league, users, rosters };
    } catch (e) { ui.lg = { status: 'error', msg: String(e.message || e) }; }
    render();
  }

  function league() {
    const v = FF.view, S = FF.state, lg = ui.lg;
    const form = `<input id="lgid" value="${esc(S.leagueId)}" placeholder="Sleeper league id" size="22" inputmode="numeric"><button type="button" class="primary" data-act="leagueLoad">Load league</button>`;
    const top = head('My League', 'Connect a Sleeper league to rank its teams, set your lineup and find waiver upgrades. Only public league data is read, straight from your browser.', form);
    if (!lg) { if (S.leagueId) setTimeout(() => leagueLoad(S.leagueId)); return top + '<p class="muted">Enter the long number from your Sleeper league URL (sleeper.com/leagues/<b>…</b>).</p>'; }
    if (lg.status === 'loading') return top + '<p class="muted">Loading league…</p>';
    if (lg.status === 'error') return top + `<p class="note">Could not load that league: ${esc(lg.msg)}</p>`;
    const users = new Map(lg.users.map(u => [u.user_id, u]));
    const teams = lg.rosters.map(r => {
      const u = users.get(r.owner_id) || {};
      const players = (r.players || []).map(id => v.bySid.get(id)).filter(Boolean);
      return { id: r.roster_id, name: (u.metadata && u.metadata.team_name) || u.display_name || `Team ${r.roster_id}`, owner: u.display_name || '', players,
        rec: `${r.settings.wins}-${r.settings.losses}`, power: FF.lineup(players, 'ppg').total };
    });
    const me = teams.find(t => t.id === S.myRoster) || teams[0];
    const sel = `<label>My team <select id="myteam">${teams.map(t => `<option value="${t.id}"${t === me ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>`;
    const power = [...teams].sort((a, b) => b.power - a.power).map(t => ({ label: t.name, sub: t.rec, value: t.power, hl: t === me }));
    const myRank = power.findIndex(r => r.hl) + 1;

    const heatPos = FF.POS.filter(pos => S.league[pos] > 0);
    const strength = t => Object.fromEntries(heatPos.map(pos => [pos, t.players.filter(p => p.pos === pos).sort((a, b) => b.ppg - a.ppg).slice(0, S.league[pos]).reduce((s, p) => s + p.ppg, 0)]));
    for (const t of teams) t.str = strength(t);
    const stat = Object.fromEntries(heatPos.map(pos => { const a = teams.map(t => t.str[pos]), m = FF.mean(a); return [pos, { m, sd: Math.sqrt(FF.mean(a.map(x => (x - m) ** 2))) || 1 }]; }));
    const heat = table('lgheat', [{ k: 'name', label: 'Team', val: t => t.name, cell: t => esc(t.name) },
      ...heatPos.map(pos => ({ k: pos, label: pos, num: 1, val: t => t.str[pos], cell: t => f1(t.str[pos]), attr: t => ` class="heat" style="${C.divStyle((t.str[pos] - stat[pos].m) / (2 * stat[pos].sd))}"` })),
      { k: 'power', label: 'Lineup', num: 1, val: t => t.power, cell: t => `<b>${f1(t.power)}</b>` }], teams, { k: 'power', dir: -1 }, { rowClass: t => (t === me ? 'me' : '') });

    const best = FF.lineup(me.players, 'proj');
    const slotOf = new Map(best.starters.map(s => [s.p.id, s.slot]));
    const order = ['QB', 'RB', 'WR', 'TE', 'FLEX', 'K'];
    const mine = [...me.players].sort((a, b) => (slotOf.has(b.id) - slotOf.has(a.id)) || (order.indexOf(slotOf.get(a.id)) - order.indexOf(slotOf.get(b.id))) || ((b.proj || 0) - (a.proj || 0)));
    const lineupTable = table('lgline', [
      { k: 'slot', label: 'Call', cell: p => (slotOf.has(p.id) ? `<b>Start</b> · ${slotOf.get(p.id)}` : p.proj == null ? '<span class="muted">Bye / no game</span>' : '<span class="muted">Sit</span>') },
      { k: 'name', label: 'Player', cell: p => `${chip(p.pos)} ${who(p)}` },
      { k: 'opp', label: 'Opponent', cell: p => (p.next ? `${p.next.home ? 'vs' : '@'} ${p.next.opp}` : '–') },
      { k: 'mu', label: 'Matchup', cell: p => (p.next && v.defRank[p.next.opp] ? `${ordinal(v.defRank[p.next.opp][p.pos])}-most allowed` : '–') },
      { k: 'ppg', label: 'Pts/G', num: 1, cell: p => f1(p.ppg) }, { k: 'l3', label: 'Last 3', num: 1, cell: p => f1(p.last3) },
      { k: 'proj', label: 'Estimate', num: 1, cell: p => `<b>${f1(p.proj)}</b>` }], mine, { k: 'none' });

    const owned = new Set(lg.rosters.flatMap(r => r.players || []));
    const worst = {};
    for (const s of best.starters) if (!worst[s.p.pos] || s.p.proj < worst[s.p.pos].proj) worst[s.p.pos] = s.p;
    const fa = v.players.filter(p => p.sid && !owned.has(p.sid) && p.proj != null && p.games.some(g => g.w > v.last - 2));
    const targets = heatPos.flatMap(pos => fa.filter(p => p.pos === pos).sort((a, b) => b.proj - a.proj).slice(0, 4));
    const waiver = table('lgwv', [
      { k: 'name', label: 'Free agent', cell: p => `${chip(p.pos)} ${who(p)}` }, { k: 'opp', label: 'Opponent', cell: p => `${p.next.home ? 'vs' : '@'} ${p.next.opp}` },
      { k: 'ppg', label: 'Pts/G', num: 1, cell: p => f1(p.ppg) }, { k: 'l3', label: 'Last 3', num: 1, cell: p => f1(p.last3) }, { k: 'proj', label: 'Estimate', num: 1, cell: p => `<b>${f1(p.proj)}</b>` },
      { k: 'up', label: 'Against your lineup', cell: p => { const w = worst[p.pos]; return w && p.proj > w.proj + 0.5 ? `<span class="up">▲ ${plus(p.proj - w.proj)} over ${esc(w.name)}</span>` : '<span class="muted">depth only</span>'; } }], targets, { k: 'none' });

    return top + `<p class="note"><b>${esc(lg.league.name)}</b>: scoring and roster shape from this league are now applied across the app (${S.league.teams} teams). ${sel}</p>
      <div class="tiles">
        ${tile('Your lineup strength', f1(me.power), `${ordinal(myRank)} of ${teams.length} · best lineup, pts/game`)}
        ${tile('Record', me.rec, esc(me.name))}
        ${tile(v.nextWeek ? `Week ${v.nextWeek} estimate` : 'Next week', f1(best.total), 'your best lineup by estimate')}
        ${tile('Rostered players matched', me.players.length, 'team defences are not modelled')}
      </div><div class="grid">`
      + card('c6', 'Power rankings', 'Each team\'s best starting lineup by points per game; record alongside', C.hbar(power, { emph: true }))
      + card('c6', 'Where each team is strong', 'Starters\' points per game by position. Red is above the league average, blue below.', heat)
      + card('', v.nextWeek ? `Your week ${v.nextWeek} lineup` : 'Your lineup', 'Start/sit by estimate: season and recent form, adjusted for the opponent. Injuries are not in this data, so check status before locking.', lineupTable)
      + card('', 'Waiver targets', 'Best unrostered players by next-week estimate, compared with your weakest starter at the position', waiver)
      + '</div>';
  }

  // ---------- Settings ----------
  function settings() {
    const S = FF.state, sc = FF.scoring();
    const shape = [['teams', 'Teams'], ['QB', 'QB'], ['RB', 'RB'], ['WR', 'WR'], ['TE', 'TE'], ['FLEX', 'Flex (RB/WR/TE)'], ['K', 'K'], ['BN', 'Bench']];
    return head('Settings', 'Scoring and league shape drive every number in the app. They are saved in this browser.')
      + '<div class="grid">'
      + card('c6', 'Scoring', 'Points per stat. Editing any value switches to a custom scoring set.', `<div class="form">${Object.entries(FF.SCORING_LABELS).map(([k, label]) => `<label>${label}<input type="number" step="any" data-sc="${k}" value="${+(+sc[k]).toFixed(4)}"></label>`).join('')}</div>`)
      + card('c6', 'League shape', 'Used for replacement level, startable weeks, the draft and lineups.', `<div class="form">${shape.map(([k, label]) => `<label>${label}<input type="number" min="0" max="20" step="1" data-lg="${k}" value="${S.league[k]}"></label>`).join('')}</div>`)
      + '</div>';
  }

  // ---------- Shell ----------
  const views = { pulse, rankings, player, consistency, regression, matchups, draft, league, settings };
  function render() {
    if (!FF.view) return;
    const [, route = 'pulse', arg] = location.hash.split('/');
    const name = views[route] ? route : 'pulse';
    document.getElementById('nav').innerHTML = TABS.map(([k, label]) => `<a href="#/${k}" class="${k === name || (name === 'player' && k === 'rankings') ? 'on' : ''}">${label}</a>`).join('');
    const focus = document.activeElement && document.activeElement.dataset.bind;
    app.innerHTML = views[name](arg);
    C.flush();
    if (focus) { const el = app.querySelector(`[data-bind="${focus}"]`); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
  }

  function syncControls() {
    const S = FF.state, sel = document.getElementById('preset');
    sel.innerHTML = Object.entries(FF.PRESETS).map(([k, p]) => `<option value="${k}">${p.name}</option>`).join('') + (S.custom ? `<option value="custom">${esc(S.custom.name)}</option>` : '');
    sel.value = S.preset === 'custom' && !S.custom ? 'half' : S.preset;
  }
  function applyTheme() { if (FF.state.theme) document.documentElement.dataset.theme = FF.state.theme; }

  const actions = {
    draftStart: () => { draftStart(document.getElementById('slot').value); render(); },
    pick: id => { const D = ui.draft, p = FF.view.byId.get(id); if (!D || !p || D.taken.has(id) || draftDone(D)) return; doPick(D, p); draftAdvance(D); render(); },
    leagueLoad: () => leagueLoad(document.getElementById('lgid').value),
  };
  document.addEventListener('click', e => {
    const s = e.target.closest('[data-set]');
    if (s) { const [k, val] = s.dataset.set.split(':'); ui[k] = val; render(); return; }
    const th = e.target.closest('[data-sort]');
    if (th) { const [id, k] = th.dataset.sort.split(':'); const cur = ui.sort[id]; ui.sort[id] = { k, dir: cur && cur.k === k ? -cur.dir : -1 }; render(); return; }
    const a = e.target.closest('[data-act]');
    if (a) actions[a.dataset.act](a.dataset.arg);
  });
  document.addEventListener('input', e => { const b = e.target.dataset.bind; if (b) { ui[b] = e.target.value; render(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'lgid') actions.leagueLoad(); });
  document.addEventListener('change', async e => {
    const t = e.target, S = FF.state;
    if (t.id === 'season') { ui.draft = null; await FF.load(+t.value); }
    else if (t.id === 'preset') { S.preset = t.value; ui.draft = null; FF.save(); FF.compute(); }
    else if (t.id === 'myteam') { S.myRoster = +t.value; FF.save(); }
    else if (t.dataset.sc) { S.custom = { name: 'Custom', sc: { ...FF.scoring(), [t.dataset.sc]: +t.value || 0 } }; S.preset = 'custom'; ui.draft = null; FF.save(); FF.compute(); syncControls(); }
    else if (t.dataset.lg) { S.league[t.dataset.lg] = Math.max(t.dataset.lg === 'teams' ? 2 : 0, Math.round(+t.value || 0)); ui.draft = null; FF.save(); FF.compute(); }
    else return;
    render();
  });
  document.getElementById('theme').addEventListener('click', () => {
    const dark = (FF.state.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
    FF.state.theme = dark ? 'light' : 'dark'; FF.save(); applyTheme(); render();
  });
  window.addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(render, 150); });

  (async () => {
    applyTheme();
    C.initTips();
    try {
      const seasons = await fetch('data/seasons.json').then(r => r.json());
      document.getElementById('season').innerHTML = seasons.slice().reverse().map(s => `<option>${s}</option>`).join('');
      const season = seasons.includes(FF.state.season) ? FF.state.season : seasons[seasons.length - 1];
      document.getElementById('season').value = season;
      syncControls();
      await FF.load(season);
      render();
    } catch (err) {
      app.innerHTML = `<p class="pad">Could not load data. Run <code>python3 build_data.py</code>, then serve this folder with <code>python3 -m http.server</code>.</p>`;
      console.error(err);
    }
  })();
})();
