'use strict';
// Data loading, fantasy scoring and every derived metric the views read.
const FF = (() => {
  const POS = ['QB', 'RB', 'WR', 'TE', 'K'];
  const FLEX = ['RB', 'WR', 'TE'];
  const base = { pyd: 0.04, ptd: 4, int: -2, ryd: 0.1, rtd: 6, rec: 0, cyd: 0.1, ctd: 6, fl: -2, tp: 2, std: 6,
    fg19: 3, fg29: 3, fg39: 3, fg49: 4, fg59: 5, fg60: 5, fgx: -1, xp: 1, xpx: -1 };
  const PRESETS = {
    half: { name: 'Half PPR', sc: { ...base, rec: 0.5 } },
    ppr: { name: 'Full PPR', sc: { ...base, rec: 1 } },
    std: { name: 'Standard', sc: { ...base } },
    six: { name: 'Half PPR, 6-pt pass TD', sc: { ...base, rec: 0.5, ptd: 6 } },
  };
  const SCORING_LABELS = { pyd: 'Passing yard', ptd: 'Passing TD', int: 'Interception', ryd: 'Rushing yard', rtd: 'Rushing TD',
    rec: 'Reception', cyd: 'Receiving yard', ctd: 'Receiving TD', fl: 'Fumble lost', tp: '2-pt conversion', std: 'Return TD',
    fg19: 'FG 0–19', fg29: 'FG 20–29', fg39: 'FG 30–39', fg49: 'FG 40–49', fg59: 'FG 50–59', fg60: 'FG 60+',
    fgx: 'FG missed', xp: 'Extra point', xpx: 'Extra point missed' };
  // which bucket each scoring key's points belong to, for the "where points come from" bar
  const SOURCE = { pyd: 'Passing', int: 'Passing', ryd: 'Rushing', rec: 'Receiving', cyd: 'Receiving', ptd: 'Touchdowns', rtd: 'Touchdowns', ctd: 'Touchdowns', std: 'Touchdowns' };
  const SOURCES = ['Passing', 'Rushing', 'Receiving', 'Touchdowns', 'Other'];

  const saved = JSON.parse(localStorage.getItem('ff-state') || '{}');
  const state = Object.assign({
    season: null, preset: 'half', custom: null, theme: null, leagueId: '', myRoster: null,
    league: { teams: 12, QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, K: 1, BN: 6 },
  }, saved);
  const save = () => localStorage.setItem('ff-state', JSON.stringify(state));

  const cache = {};
  let data = null;
  let view = null;

  const scoring = () => (state.preset === 'custom' && state.custom ? state.custom.sc : (PRESETS[state.preset] || PRESETS.half).sc);
  const points = (g, sc) => { let t = 0; for (const k in sc) if (g[k]) t += g[k] * sc[k]; return t; };
  const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
  const quantile = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const i = (s.length - 1) * q; const lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };

  async function load(season) {
    if (!cache[season]) cache[season] = await fetch(`data/season_${season}.json`).then(r => r.json());
    data = cache[season];
    state.season = season;
    save();
    compute();
  }

  // Best starting lineup from a list of players by `key`; returns the total and the chosen players.
  function lineup(list, key) {
    const L = state.league;
    const left = list.filter(p => p[key] != null).sort((a, b) => b[key] - a[key]);
    const starters = [];
    const take = (ok, n, slot) => { for (let i = 0; i < left.length && n > 0;) { if (ok(left[i])) { starters.push({ slot, p: left.splice(i, 1)[0] }); n--; } else i++; } };
    for (const pos of POS) take(p => p.pos === pos, L[pos], pos);
    take(p => FLEX.includes(p.pos), L.FLEX, 'FLEX');
    return { total: starters.reduce((s, x) => s + x.p[key], 0), starters };
  }

  function compute() {
    const sc = scoring();
    const L = state.league;
    const weeks = data.weeks;
    const last = weeks[weeks.length - 1];
    const minGames = Math.max(3, Math.ceil(weeks.length * 0.4));

    const players = data.players.map(p => {
      const games = p.g.map(g => ({ ...g, pts: points(g, sc) }));
      const pts = games.map(g => g.pts);
      const s = {};
      const src = Object.fromEntries(SOURCES.map(k => [k, 0]));
      for (const g of games) {
        for (const k in g) if (typeof g[k] === 'number' && k !== 'w' && k !== 'pts') s[k] = (s[k] || 0) + g[k];
        for (const k in sc) if (g[k]) src[SOURCE[k] || 'Other'] += g[k] * sc[k];
      }
      const recent = games.filter(g => g.w > last - 3).map(g => g.pts);
      const prior = games.filter(g => g.w <= last - 3).map(g => g.pts);
      const gp = games.length;
      const o = { id: p.id, name: p.n, pos: p.pos, team: p.team, img: p.img, sid: p.sid, games, s, src, gp,
        total: pts.reduce((a, b) => a + b, 0), ppg: mean(pts), sd: sd(pts), floor: quantile(pts, 0.25), ceil: quantile(pts, 0.75),
        best: Math.max(...pts), qualified: gp >= minGames,
        last3: recent.length >= 2 ? mean(recent) : null, priorPpg: prior.length >= 3 ? mean(prior) : null };
      o.trend = o.last3 != null && o.priorPpg != null ? o.last3 - o.priorPpg : null;
      const n = k => (s[k] || 0) / gp;
      o.opp = p.pos === 'QB' ? n('att') + n('car') : p.pos === 'RB' ? n('car') + n('tgt') : p.pos === 'K' ? n('fg19') + n('fg29') + n('fg39') + n('fg49') + n('fg59') + n('fg60') + n('fgx') : n('tgt');
      o.tds = (s.ptd || 0) + (s.rtd || 0) + (s.ctd || 0);
      return o;
    });
    const byPos = Object.fromEntries(POS.map(pos => [pos, players.filter(p => p.pos === pos)]));

    // Weekly finish at the position, and the share of weeks that were startable in this league shape.
    const thr = {};
    for (const pos of POS) {
      thr[pos] = L.teams * L[pos] + (FLEX.includes(pos) && pos !== 'TE' ? Math.round(L.teams * L.FLEX / 2) : 0);
      for (const w of weeks) {
        const wk = [];
        for (const p of byPos[pos]) { const g = p.games.find(x => x.w === w); if (g) wk.push(g); }
        wk.sort((a, b) => b.pts - a.pts).forEach((g, i) => { g.rk = i + 1; });
      }
      for (const p of byPos[pos]) p.startPct = p.games.filter(g => g.rk <= thr[pos]).length / p.gp;
    }

    // Replacement level: the best player left once every team has filled its starters (flex goes to the best remaining).
    const ranked = Object.fromEntries(POS.map(pos => [pos, byPos[pos].filter(p => p.qualified).sort((a, b) => b.ppg - a.ppg)]));
    const used = Object.fromEntries(POS.map(pos => [pos, L.teams * L[pos]]));
    for (let i = 0; i < L.teams * L.FLEX; i++) {
      let best = null;
      for (const pos of FLEX) { const c = ranked[pos][used[pos]]; if (c && (!best || c.ppg > ranked[best][used[best]].ppg)) best = pos; }
      if (best) used[best]++;
    }
    const repl = {};
    for (const pos of POS) {
      const r = ranked[pos];
      repl[pos] = r.length ? r[Math.min(used[pos], r.length - 1)].ppg : 0;
      r.forEach((p, i) => { p.posRank = i + 1; });
      for (const p of byPos[pos]) p.vorp = p.ppg - repl[pos];
    }

    // Expected touchdowns from yardage, using this season's position-wide TD-per-yard rates.
    for (const pos of POS) {
      const sum = k => byPos[pos].reduce((t, p) => t + (p.s[k] || 0), 0);
      const rate = (td, yd) => (sum(yd) > 0 ? sum(td) / sum(yd) : 0);
      const r = { p: rate('ptd', 'pyd'), r: rate('rtd', 'ryd'), c: rate('ctd', 'cyd') };
      for (const p of byPos[pos]) {
        const x = { p: (p.s.pyd || 0) * r.p, r: (p.s.ryd || 0) * r.r, c: (p.s.cyd || 0) * r.c };
        p.xtd = x.p + x.r + x.c;
        p.tdoe = p.tds - p.xtd;
        p.tdPtsOE = ((p.s.ptd || 0) - x.p) * sc.ptd + ((p.s.rtd || 0) - x.r) * sc.rtd + ((p.s.ctd || 0) - x.c) * sc.ctd;
      }
    }

    // Fantasy points each defence gives up per game, by position.
    const played = {};
    for (const g of data.games) if (g.hs != null) { played[g.home] = (played[g.home] || 0) + 1; played[g.away] = (played[g.away] || 0) + 1; }
    const def = {};
    for (const p of players) for (const g of p.games) {
      def[g.o] = def[g.o] || Object.fromEntries(POS.map(k => [k, 0]));
      def[g.o][p.pos] += g.pts;
    }
    const teams = Object.keys(def).filter(t => played[t]).sort();
    const defAvg = {}, defRank = {};
    for (const t of teams) for (const pos of POS) def[t][pos] /= played[t];
    for (const pos of POS) {
      defAvg[pos] = mean(teams.map(t => def[t][pos]));
      [...teams].sort((a, b) => def[b][pos] - def[a][pos]).forEach((t, i) => { (defRank[t] = defRank[t] || {})[pos] = i + 1; });
    }

    // Next unplayed week: opponent and Vegas implied team total.
    const upcoming = data.games.filter(g => g.hs == null);
    const nextWeek = upcoming.length ? Math.min(...upcoming.map(g => g.w)) : null;
    const sched = {};
    for (const g of upcoming.filter(x => x.w === nextWeek)) {
      const has = g.total != null && g.spread != null;
      sched[g.home] = { opp: g.away, home: true, implied: has ? g.total / 2 + g.spread / 2 : null };
      sched[g.away] = { opp: g.home, home: false, implied: has ? g.total / 2 - g.spread / 2 : null };
    }
    // Next-week estimate: half season average, half recent form, nudged by the opponent's generosity to the position.
    for (const p of players) {
      const m = sched[p.team];
      p.next = m || null;
      if (!m || !def[m.opp]) { p.proj = null; continue; }
      const form = p.last3 != null ? (p.ppg + p.last3) / 2 : p.ppg;
      p.matchup = defAvg[p.pos] ? def[m.opp][p.pos] / defAvg[p.pos] : 1;
      p.proj = form * (0.75 + 0.25 * p.matchup);
    }

    view = { players, byPos, ranked, byId: new Map(players.map(p => [p.id, p])), bySid: new Map(players.filter(p => p.sid).map(p => [p.sid, p])),
      weeks, last, thr, repl, def, defAvg, defRank, teams, nextWeek, sched, minGames };
  }

  // Sleeper league settings -> this app's scoring keys and roster shape.
  function applySleeper(league) {
    const ss = league.scoring_settings || {};
    const v = (k, d) => (ss[k] != null ? ss[k] : d);
    state.custom = { name: league.name, sc: {
      pyd: v('pass_yd', 0.04), ptd: v('pass_td', 4), int: v('pass_int', -1), ryd: v('rush_yd', 0.1), rtd: v('rush_td', 6),
      rec: v('rec', 0), cyd: v('rec_yd', 0.1), ctd: v('rec_td', 6), fl: v('fum_lost', -2), tp: v('rush_2pt', v('rec_2pt', 2)), std: v('st_td', 6),
      fg19: v('fgm_0_19', 3), fg29: v('fgm_20_29', 3), fg39: v('fgm_30_39', 3), fg49: v('fgm_40_49', 4), fg59: v('fgm_50_59', v('fgm_50p', 5)), fg60: v('fgm_60p', v('fgm_50p', 5)),
      fgx: v('fgmiss', 0), xp: v('xpm', 1), xpx: v('xpmiss', 0) } };
    state.preset = 'custom';
    const count = k => (league.roster_positions || []).filter(x => x === k).length;
    state.league = { teams: league.total_rosters, QB: count('QB'), RB: count('RB'), WR: count('WR'), TE: count('TE'),
      FLEX: count('FLEX') + count('WRRB_FLEX') + count('REC_FLEX'), K: count('K'), BN: count('BN') };
    save();
    compute();
  }

  return { POS, FLEX, PRESETS, SCORING_LABELS, SOURCES, state, save, load, compute, lineup, applySleeper, scoring, mean,
    get view() { return view; }, get data() { return data; } };
})();
