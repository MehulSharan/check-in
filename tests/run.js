/*
 * Check In — tests/run.js
 * ------------------------------------------------------------------
 * Zero-dependency unit tests for the game engine.
 * Run:  node tests/run.js      (from the repo root)
 *
 * Every expected value below was computed BY HAND from the design spec,
 * so a failing test means the engine drifted from the agreed rules.
 */
'use strict';

/* ---- tiny test harness ------------------------------------------------ */
var passed = 0, failed = 0, failures = [];
function test(name, fn) {
  try { fn(); passed++; process.stdout.write('  ok  ' + name + '\n'); }
  catch (e) { failed++; failures.push({ name: name, err: e }); process.stdout.write('FAIL  ' + name + '  → ' + e.message + '\n'); }
}
function eq(actual, expected, msg) {
  var a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a !== b) throw new Error((msg || 'eq') + ': expected ' + b + ', got ' + a);
}
function ok(cond, msg) { if (!cond) throw new Error(msg || 'expected truthy'); }

/* ---- load the game (plain scripts attach to globalThis) --------------- */
require('../js/config.js');
require('../js/data/cards.js');
require('../js/engine/scoring.js');
require('../js/engine/deck.js');
require('../js/engine/round.js');
require('../js/ai/bots.js');

var CheckIn = globalThis.CheckIn;
var S = CheckIn.Scoring;

/* ---- helpers ----------------------------------------------------------- */
var uidCounter = {};
function inst(id) {  // unique instance of a card definition
  uidCounter[id] = (uidCounter[id] || 0) + 1;
  return { uid: id + '#' + uidCounter[id], def: CheckIn.cardById(id) };
}
function hand(ids) { return ids.map(inst); }
function boardOf(ids) { return ids.map(function (id) { return { uid: id, def: CheckIn.cardById(id) }; }); }
function score(playedIds, boardIds, trades) {
  return S.scoreHand({ played: hand(playedIds), board: boardOf(boardIds), trades: trades || 0 });
}

process.stdout.write('\n=== SCORING: star rules ===\n');

function solvedIds(r) {
  return r.placements.filter(function (p) { return p.solved; }).map(function (p) { return p.sym.def.id; });
}

test('empty hand scores 0 stars', function () {
  eq(score([], []).score, 0);
  eq(score([], ['S01', 'S02', 'S03', 'S04', 'S05']).score, 0, 'empty hand vs a full board');
});

test('card icons: self-care = 1, help-seeking = 2', function () {
  CheckIn.SELFCARE_CARDS.forEach(function (c) { eq(c.icons, 1, c.id); });
  CheckIn.HELP_CARDS.forEach(function (c) { eq(c.icons, 2, c.id); });
});

test('two matching self-care cards solve a two-icon symptom (S04 All-Nighter 🏃🏃 = 3★)', function () {
  var r = score(['T01', 'T04'], ['S04']);
  eq(r.score, 3); eq(solvedIds(r), ['S04']);
});

test('one self-care card is not enough for a two-icon symptom', function () {
  eq(score(['T01'], ['S04']).score, 0);
});

test('one help-seeking card covers two icons on its own (T17 Workout Buddy → S04)', function () {
  eq(score(['T17'], ['S04']).score, 3);
});

test('mixed needs: S01 Burnout needs 🏃🧠 (4★)', function () {
  eq(score(['T04', 'T05'], ['S01']).score, 4);
  eq(score(['T04', 'T01'], ['S01']).score, 0, 'two BODY cards do not cover MIND');
});

test('help card of one suit cannot cover a different suit (T19 🧠🧠 vs S04 🏃🏃)', function () {
  eq(score(['T19'], ['S04']).score, 0);
});

test('WILD = 2 icons of any suit, split freely (T21 alone solves S01 🏃🧠)', function () {
  eq(score(['T21'], ['S01']).score, 4);
  eq(score(['T22'], ['S03']).score, 3, 'WILD as 💬💬');
});

test('S07 Bottling needs any Help-Seeking card (2★)', function () {
  eq(score(['T18'], ['S07']).score, 2);
  eq(score(['T23'], ['S07']).score, 2, 'WILD cards are help-seeking too');
  eq(score(['T01', 'T05', 'T09', 'T12'], ['S07']).score, 0, 'self-care cannot solve it');
});

test('S09 Money Stress needs a professional-help 🌟 card (4★)', function () {
  eq(score(['T22'], ['S09']).score, 4);
  eq(score(['T19', 'T15'], ['S09']).score, 0, 'peer help is not professional help');
});

test('each card helps ONE symptom only (no double counting)', function () {
  // T15 💬💬 could solve S03 or S07, not both
  var r = score(['T15'], ['S03', 'S07']);
  eq(r.score, 3, 'takes the 3★ Homesickness over the 2★ Bottling');
  eq(solvedIds(r), ['S03']);
});

test('the engine finds the best placement across symptoms', function () {
  // Gym 🏃 + Box Breathing 🧠 + Vent 💬💬 + Peer Support 🧠🧠
  var r = score(['T04', 'T05', 'T15', 'T19'], ['S01', 'S03', 'S02', 'S07']);
  eq(r.score, 4 + 3 + 3, 'Burnout + Homesickness + Panic');
  eq(r.unused.length, 0);
});

test('card order never matters', function () {
  var a = score(['T04', 'T05', 'T15', 'T19'], ['S01', 'S03', 'S02']).score;
  var b = score(['T19', 'T15', 'T05', 'T04'], ['S01', 'S03', 'S02']).score;
  eq(a, b);
});

test('cards that help nothing are reported as unused', function () {
  var r = score(['T04', 'T01', 'T12'], ['S04']);
  eq(r.score, 3); eq(r.unused.length, 1); eq(r.unused[0].def.id, 'T12');
});

test('trade bonus: +2 stars per trade, capped at 2 trades (+4)', function () {
  eq(score([], [], 0).score, 0);
  eq(score([], [], 1).score, 2);
  eq(score([], [], 2).score, 4);
  eq(score([], [], 5).score, 4, 'trades beyond 2 give no extra bonus');
  eq(score(['T01', 'T04'], ['S04'], 1).tradeStars, 2);
});

test('at most 4 cards are placed even when more are scored (live calculator)', function () {
  // 6 cards could cover S04 (2) + S03 (2) + S02 (2) — only 4 may be used
  var r = score(['T01', 'T04', 'T09', 'T10', 'T05', 'T06'], ['S04', 'S03', 'S02']);
  eq(r.score, 6);
});

test('example round from the design chat: 8 / 12 / 6', function () {
  var board = ['S03', 'S02', 'S10', 'S04', 'S09'];
  eq(S.bestPlay(hand(['T04', 'T05', 'T10', 'T12', 'T09', 'T19']), boardOf(board), 1).result.score, 8);
  eq(S.bestPlay(hand(['T01', 'T14', 'T08', 'T13', 'T15', 'T22']), boardOf(board), 1).result.score, 12);
  eq(S.bestPlay(hand(['T02', 'T07', 'T24', 'T03', 'T17', 'T16']), boardOf(board), 0).result.score, 6);
});

/* ---------------------------------------------------------------------- */
process.stdout.write('\n=== SCORING: bestPlay (bot reveal logic) ===\n');

test('bestPlay always returns exactly 4 cards from the hand', function () {
  var h = hand(['T01', 'T04', 'T08', 'T06', 'T19', 'T12']);
  var best = S.bestPlay(h, boardOf(['S04']), 0);
  eq(best.cards.length, 4);
  best.cards.forEach(function (c) { ok(h.indexOf(c) !== -1, 'card from hand'); });
  eq(best.result.score, 3);
});

test('bestPlay picks the professional-help card for Money Stress', function () {
  var best = S.bestPlay(hand(['T01', 'T04', 'T05', 'T06', 'T22', 'T12']), boardOf(['S09', 'S04']), 0);
  eq(best.result.score, 4 + 3);
  ok(best.cards.some(function (c) { return c.def.id === 'T22'; }), 'must include T22');
});

test('bestPlay respects trade bonus in evaluation', function () {
  var h = hand(['T01', 'T04', 'T08', 'T06', 'T19', 'T12']);
  var b0 = S.bestPlay(h, boardOf(['S04']), 0);
  var b2 = S.bestPlay(h, boardOf(['S04']), 2);
  eq(b2.result.score - b0.result.score, 4);
});

/* ---------------------------------------------------------------------- */
process.stdout.write('\n=== DECK & ROUND STATE MACHINE ===\n');

(function () {
  var Deck = CheckIn.Deck;

  function newGame() {
    return new CheckIn.Game({ players: [
      { name: 'You', isBot: true }, { name: 'Aiman', isBot: true }, { name: 'Balqis', isBot: true },
    ] });
  }

  test('toolkit deck: 48 cards, 24 uniques × 2 copies', function () {
    var d = new Deck.ToolkitDeck();
    eq(d.remaining(), 24 * 2);
    var seen = {};
    d.peekAll().forEach(function (c) { seen[c.def.id] = (seen[c.def.id] || 0) + 1; });
    var ids = Object.keys(seen);
    eq(ids.length, 24);
    ids.forEach(function (id) { eq(seen[id], 2, id + ' appears twice'); });
  });

  test('shared symptom deck: 10 symptoms, no duplicates within a round draw', function () {
    var d = new Deck.SymptomDeck();
    eq(d.pile.length, 10);
    var drawn = [];
    for (var i = 0; i < 5; i++) drawn.push(d.draw().def.id);
    eq(new Set(drawn).size, 5, 'all five symptom cards unique');
  });

  test('toolkit deck reshuffles discards when exhausted', function () {
    var d = new Deck.ToolkitDeck();
    var discards = [];
    while (d.remaining() > 0) discards.push(d.draw());
    eq(d.remaining(), 0);
    d.discard(discards.slice(0, 10));
    ok(d.draw() !== null, 'draws again after reshuffle');
  });

  test('game setup: 3 players, banks at 0, round 0', function () {
    var g = newGame();
    eq(g.players.length, 3);
    eq(g.round, 0);
    g.players.forEach(function (p) { eq(p.bank, 0); });
  });

  test('startRound: 6-card hands, 3 opening symptoms, fresh trade credit', function () {
    var g = newGame();
    g.startRound();
    eq(g.state, 'ACTION_1');
    g.players.forEach(function (p) { eq(p.hand.length, 6); });
    eq(g.shared.length, 3);
    g.players.forEach(function (p) { eq(p.tradesThisRound, 0); });
    var ids = g.shared.map(function (c) { return c.def.id; });
    eq(new Set(ids).size, 3, 'opening symptoms have no duplicates');
  });

  test('state machine: action phases reveal the 4th and 5th symptoms', function () {
    var g = newGame();
    g.startRound();
    eq(g.state, 'ACTION_1');
    g.doReroll(0, [g.players[0].hand[0].uid]);
    eq(g.state, 'ACTION_1', 'phase waits for every player to act');
    g.botAct(1); g.botAct(2);
    eq(g.state, 'ACTION_2', '4th symptom revealed after all players act');
    eq(g.shared.length, 4);
    g.doReroll(0, []); g.botAct(1); g.botAct(2);
    eq(g.state, 'REVEAL', '5th symptom revealed automatically');
    eq(g.shared.length, 5);
    g.botPlayHand(0); g.botPlayHand(1); g.botPlayHand(2);
    eq(g.state, 'SCORING', 'all hands played');
    g.finishRound();
    eq(g.round, 1);
    ok(g.players.some(function (p) { return p.bank > 0; }), 'someone banked stars');
  });

  test('reroll: discards selected cards and draws the same count', function () {
    var g = newGame();
    g.startRound();
    var p = g.players[0];
    var goneUids = p.hand.slice(0, 2).map(function (c) { return c.uid; });
    g.doReroll(0, goneUids);
    eq(p.hand.length, 6);
    goneUids.forEach(function (uid) {
      ok(!p.hand.some(function (c) { return c.uid === uid; }), uid + ' discarded');
    });
  });

  test('reroll is once per action phase (second attempt rejected)', function () {
    var g = newGame();
    g.startRound();
    g.doReroll(0, [g.players[0].hand[0].uid]);
    var threw = false;
    try { g.doReroll(0, [g.players[0].hand[0].uid]); } catch (e) { threw = true; }
    ok(threw, 'engine refuses a second action in the same phase');
  });

  test('trade: swaps cards and gives BOTH players trade credit', function () {
    var g = newGame();
    g.startRound();
    var a = g.players[0], b = g.players[1];
    var give = a.hand[0], take = b.hand[0];
    g.doTrade(0, 1, give.uid, take.uid);
    ok(a.hand.some(function (c) { return c.uid === take.uid; }), 'receiver got the card');
    ok(b.hand.some(function (c) { return c.uid === give.uid; }), 'initiator passed the card on');
    eq(a.tradesThisRound, 1); eq(b.tradesThisRound, 1);
    var r = S.scoreHand({ played: [], board: [], trades: a.tradesThisRound });
    eq(r.tradeStars, 2, '+2 stars for one trade');
  });

  test('trade credit stacks to a maximum of 2 per round (initiate + receive)', function () {
    var g = newGame();
    g.startRound();
    g.doTrade(0, 1, g.players[0].hand[0].uid, g.players[1].hand[0].uid);   // 0 initiates
    g.doTrade(2, 0, g.players[2].hand[0].uid, g.players[0].hand[0].uid);   // 0 receives (free)
    eq(g.players[0].tradesThisRound, 2);
    var r = S.scoreHand({ played: [], board: [], trades: g.players[0].tradesThisRound });
    eq(r.tradeStars, 4, '2 trades × 2 stars');
  });

  test('full 3-round game completes and produces a sorted ranking', function () {
    var g = newGame();
    g.playFullGameBotVsBot();
    eq(g.isOver, true);
    eq(g.state, 'GAME_OVER');
    var total = g.players.reduce(function (s, p) { return s + p.bank; }, 0);
    ok(total > 0, 'stars were banked');
    var ranking = g.ranking();
    eq(ranking.length, 3);
    ok(ranking[0].bank >= ranking[1].bank && ranking[1].bank >= ranking[2].bank, 'sorted');
  });

  test('per-game stats track trades and help-seeking plays', function () {
    var g = newGame();
    g.playFullGameBotVsBot();
    ok(g.stats.trades > 0, 'trades counted');
    ok(g.stats.helpCardsPlayed > 0, 'help-seeking plays counted');
  });
})();

/* ---- summary ----------------------------------------------------------- */
process.stdout.write('\n=======================================\n');
process.stdout.write(passed + ' passed, ' + failed + ' failed\n');
if (failed > 0) {
  failures.forEach(function (f) { process.stdout.write('  ✗ ' + f.name + ': ' + f.err.message + '\n'); });
  process.exit(1);
}
process.stdout.write('ALL TESTS PASS ✔\n\n');
