/*
 * Check In — js/engine/scoring.js
 * ------------------------------------------------------------------
 * Star scoring. Pure functions, no DOM.
 *
 *   1. Each played card is placed under ONE symptom on the board.
 *   2. A symptom whose needs are fully covered pays its stars.
 *        Self-Care card     = 1 icon of its suit
 *        Help-Seeking card  = 2 icons of its suit
 *        WILD card          = 2 icons of ANY suit (and counts as professional help)
 *        need 'HELP'        = any Help-Seeking card under it
 *        need 'PRO'         = a WILD card under it
 *   3. +TRADE_BONUS_STARS per trade, at most TRADE_BONUS_MAX_STACKS trades.
 *
 * The engine always finds the BEST placement for the cards given, so
 * players only choose WHICH 4 cards to play — card order never matters.
 *
 * Public API (CheckIn.Scoring):
 *   scoreHand({ played, board, trades })
 *     played  [{uid, def}]  cards to score (any count; a hand of 6 works too
 *                           — the live calculator uses it — but at most
 *                           PLAYED_SIZE of them are placed)
 *     board   [{uid, def}]  symptom instances on the table (0–5)
 *     trades  number        trades this player took part in this round
 *     → { score, symptomStars, tradeStars,
 *         placements: [{ sym, cards: [inst], solved, stars }]  (one per symptom)
 *         unused:     [inst]                                   (cards that helped nothing)
 *         cardScores: [{ uid, symUid, symName }]               (symUid null = unused)
 *         log:        [{ kind, label, stars }] }               (breakdown for the UI)
 *   bestPlay(hand, board, trades)
 *     → { cards: [PLAYED_SIZE instances], result: <scoreHand result> }
 *   fits(cards, needs)       whether these card defs cover these needs
 *   combinations(arr, k)     helper kept for tests / tools
 */
(function (root) {
  'use strict';
  var CheckIn = root.CheckIn = root.CheckIn || {};
  var CONFIG = CheckIn.CONFIG;

  /* Do these card definitions, all placed under one symptom, cover its needs? */
  function fits(defs, needs) {
    if (!defs.length) return false;
    if (needs[0] === CheckIn.NEED_ANY_HELP) return defs.some(function (d) { return d.type === 'helpseeking'; });
    if (needs[0] === CheckIn.NEED_PRO_HELP) return defs.some(function (d) { return d.suit === 'WILD'; });
    var have = {}, wild = 0;
    defs.forEach(function (d) {
      if (d.suit === 'WILD') wild += d.icons;
      else have[d.suit] = (have[d.suit] || 0) + d.icons;
    });
    var want = {};
    needs.forEach(function (s) { want[s] = (want[s] || 0) + 1; });
    var missing = 0;
    Object.keys(want).forEach(function (s) { missing += Math.max(0, want[s] - (have[s] || 0)); });
    return missing <= wild;
  }

  function popcount(m) { var n = 0; while (m) { n += m & 1; m >>= 1; } return n; }

  /* Best placement of up to `limit` of `cards` under `board`.
   * Bitmask DP: masks[i] = card subsets that solve symptom i; pick disjoint
   * subsets to maximise stars. Ties prefer fewer cards and earlier symptoms. */
  function solve(cards, board, limit) {
    var n = cards.length, full = (1 << n) - 1;
    var masks = [];
    for (var m = 1; m <= full; m++) if (popcount(m) <= limit) masks.push(m);
    masks.sort(function (a, b) { return popcount(a) - popcount(b); });
    var ok = board.map(function (sym) {
      return masks.filter(function (mask) {
        var defs = cards.filter(function (_, i) { return mask >> i & 1; }).map(function (c) { return c.def; });
        return fits(defs, sym.def.needs);
      });
    });
    var memo = {};
    function go(i, used) {
      if (i === board.length) return { v: 0, a: [] };
      var key = i + ':' + used;
      if (memo[key]) return memo[key];
      var best = null;
      ok[i].forEach(function (mask) {
        if (mask & used || popcount(mask | used) > limit) return;
        var r = go(i + 1, used | mask), v = r.v + board[i].def.stars;
        if (!best || v > best.v) best = { v: v, a: [mask].concat(r.a) };
      });
      var skip = go(i + 1, used);
      if (!best || skip.v > best.v) best = { v: skip.v, a: [0].concat(skip.a) };
      memo[key] = best;
      return best;
    }
    var r = go(0, 0);
    return r.a.map(function (mask) { return cards.filter(function (_, i) { return mask >> i & 1; }); });
  }

  function names(cards) { return cards.map(function (c) { return c.def.icon + ' ' + c.def.name; }).join(' + '); }

  function scoreHand(opts) {
    var played = opts.played || [], board = opts.board || [];
    var trades = opts.trades || 0;
    var groups = solve(played, board, CONFIG.PLAYED_SIZE);
    var log = [], placements = [], cardScores = [], placed = {};
    var symptomStars = 0;

    board.forEach(function (sym, i) {
      var cs = groups[i] || [];
      var solved = cs.length > 0;
      var stars = solved ? sym.def.stars : 0;
      symptomStars += stars;
      placements.push({ sym: sym, cards: cs, solved: solved, stars: stars });
      cs.forEach(function (c) {
        placed[c.uid] = true;
        cardScores.push({ uid: c.uid, symUid: sym.uid, symName: sym.def.name });
      });
      log.push(solved
        ? { kind: 'solved', label: sym.def.icon + ' ' + sym.def.name + ' ← ' + names(cs), stars: stars }
        : { kind: 'missed', label: sym.def.icon + ' ' + sym.def.name + ' — needs ' + CheckIn.needText(sym.def), stars: 0 });
    });

    var unused = played.filter(function (c) { return !placed[c.uid]; });
    unused.forEach(function (c) { cardScores.push({ uid: c.uid, symUid: null, symName: null }); });

    var stacks = Math.min(trades, CONFIG.TRADE_BONUS_MAX_STACKS);
    var tradeStars = CONFIG.TRADE_BONUS_STARS * stacks;
    if (stacks > 0) log.push({ kind: 'trade', label: '🤝 Trade bonus × ' + stacks, stars: tradeStars });

    var score = symptomStars + tradeStars;
    log.push({ kind: 'result', label: 'Total', stars: score });

    return { score: score, symptomStars: symptomStars, tradeStars: tradeStars,
      placements: placements, unused: unused, cardScores: cardScores, log: log };
  }

  /* Best PLAYED_SIZE cards from a hand: the solver picks the helpful cards,
   * then the hand is topped up with leftovers (you must play exactly 4). */
  function bestPlay(hand, board, trades) {
    var k = Math.min(CONFIG.PLAYED_SIZE, hand.length);
    var groups = solve(hand, board, k);
    var chosen = [], seen = {};
    groups.forEach(function (g) { g.forEach(function (c) { chosen.push(c); seen[c.uid] = true; }); });
    hand.forEach(function (c) { if (chosen.length < k && !seen[c.uid]) { chosen.push(c); seen[c.uid] = true; } });
    return { cards: chosen, result: scoreHand({ played: chosen, board: board, trades: trades }) };
  }

  function combinations(arr, k) {
    var out = [], n = arr.length;
    (function rec(start, cur) {
      if (cur.length === k) { out.push(cur.slice()); return; }
      for (var i = start; i <= n - (k - cur.length); i++) {
        cur.push(arr[i]); rec(i + 1, cur); cur.pop();
      }
    })(0, []);
    return out;
  }

  CheckIn.Scoring = {
    scoreHand: scoreHand,
    bestPlay: bestPlay,
    fits: fits,
    combinations: combinations,
  };
})(typeof self !== 'undefined' ? self : globalThis);
