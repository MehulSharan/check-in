/*
 * Check In — js/data/cards.js
 * ------------------------------------------------------------------
 * THE SINGLE SOURCE OF TRUTH for every card in the game.
 * Balance-tune here; the engine, UI, bots, tests and simulator all read
 * from these objects and never hard-code card behaviour.
 *
 * CARD COUNTS:
 *   10 unique shared Symptom cards  (5 are revealed to the board per round)
 *   24 unique Player Toolkit cards  (×2 copies = 48-card draw pile)
 *
 * ------------------------------------------------------------------
 * HOW SCORING WORKS (star rules — see js/engine/scoring.js)
 * ------------------------------------------------------------------
 * Toolkit cards carry suit ICONS:
 *   Self-Care     icons: 1   → one icon of its suit (e.g. 🏃)
 *   Help-Seeking  icons: 2   → two icons of its suit (e.g. 🧠🧠)
 *   WILD (🌟 professional help) → its icons count as ANY suit, split freely
 *
 * Symptom cards list what they NEED and how many STARS they are worth:
 *   needs: ['BODY', 'MIND']  cover one 🏃 and one 🧠
 *   needs: ['HELP']          any Help-Seeking card
 *   needs: ['PRO']           a WILD (professional help) card
 *
 * At the Reveal each played card is placed under ONE symptom. A symptom
 * whose needs are fully covered pays its stars. Each trade adds
 * CONFIG.TRADE_BONUS_STARS (max CONFIG.TRADE_BONUS_MAX_STACKS trades).
 * No multiplication, no card order.
 */
(function (root) {
  'use strict';
  const CheckIn = root.CheckIn = root.CheckIn || {};

  /* ------------------------------------------------------------------ */
  /* SUITS                                                               */
  /* ------------------------------------------------------------------ */
  CheckIn.SUITS = {
    MIND:     { key: 'MIND',     name: 'Mind',     emoji: '🧠', color: '#3E7CB1', blurb: 'Emotional & cognitive care' },
    BODY:     { key: 'BODY',     name: 'Body',     emoji: '🏃', color: '#3F9D6B', blurb: 'Physical self-care' },
    SOCIAL:   { key: 'SOCIAL',   name: 'Social',   emoji: '💬', color: '#D99E17', blurb: 'Connection & community' },
    ACADEMIC: { key: 'ACADEMIC', name: 'Academic', emoji: '📚', color: '#8256AD', blurb: 'Study & routine' },
    WILD:     { key: 'WILD',     name: 'Wild',     emoji: '🌟', color: '#C97D0C', blurb: 'Professional help — counts as any suit' },
  };
  CheckIn.REAL_SUITS = ['MIND', 'BODY', 'SOCIAL', 'ACADEMIC'];

  CheckIn.TYPE = { SYMPTOM: 'symptom', SELFCARE: 'selfcare', HELP: 'helpseeking' };
  CheckIn.NEED_ANY_HELP = 'HELP';   // symptom need: any Help-Seeking card
  CheckIn.NEED_PRO_HELP = 'PRO';    // symptom need: a WILD professional-help card

  /* ------------------------------------------------------------------ */
  /* A. SHARED SYMPTOM DECK (10 unique)                                  */
  /* ------------------------------------------------------------------ */
  CheckIn.SYMPTOM_CARDS = [

    { id: 'S01', name: 'Academic Burnout', suit: 'ACADEMIC', icon: '🔥',
      needs: ['BODY', 'MIND'], stars: 4,
      tip: 'Rest your body and calm your mind. More studying will not fix burnout.',
      lesson: 'When burnt out, forcing more study fails; rest is required.' },

    { id: 'S02', name: 'Pre-Exam Panic', suit: 'MIND', icon: '😰',
      needs: ['MIND', 'MIND'], stars: 3,
      tip: 'Ground yourself: slow, steady calm for an anxious mind.',
      lesson: 'Grounding and mindfulness counter acute anxiety.' },

    { id: 'S03', name: 'Homesickness & Isolation', suit: 'SOCIAL', icon: '🏠',
      needs: ['SOCIAL', 'SOCIAL'], stars: 3,
      tip: 'Isolation breaks through real connection.',
      lesson: 'Isolation requires social connection to break.' },

    { id: 'S04', name: 'All-Nighter Exhaustion', suit: 'BODY', icon: '🌙',
      needs: ['BODY', 'BODY'], stars: 3,
      tip: 'Sleep, food and movement come first.',
      lesson: 'You cannot think or study when sleep-deprived.' },

    { id: 'S05', name: 'Imposter Syndrome', suit: 'ACADEMIC', icon: '🎭',
      needs: ['SOCIAL', 'ACADEMIC'], stars: 4,
      tip: 'Talk it through and look at the progress you have actually made.',
      lesson: 'Internal self-doubt needs external validation and perspective.' },

    { id: 'S06', name: 'Group Project Conflict', suit: 'SOCIAL', icon: '⚔️',
      needs: ['SOCIAL', 'MIND'], stars: 3,
      tip: 'Talk honestly and set calm boundaries.',
      lesson: 'Communication and peer collaboration resolve conflict.' },

    { id: 'S07', name: 'Emotional Bottling', suit: 'MIND', icon: '🤐',
      needs: ['HELP'], stars: 2,
      tip: 'Saying it out loud is the first step.',
      lesson: 'Bottling things up stalls your recovery; reaching out gets it moving.' },

    { id: 'S08', name: 'Doomscrolling Fatigue', suit: 'BODY', icon: '📱',
      needs: ['BODY', 'SOCIAL'], stars: 3,
      tip: 'Put the phone down, get moving and see people.',
      lesson: 'Breaking screen addiction requires a balanced routine.' },

    { id: 'S09', name: 'Financial / Life Stress', suit: 'WILD', icon: '💸',
      needs: ['PRO'], stars: 4,
      tip: 'Some problems need people trained to help.',
      lesson: 'Severe external stressors benefit from campus support services.' },

    { id: 'S10', name: 'Mid-Semester Slump', suit: 'MIND', icon: '🐌',
      needs: ['ACADEMIC', 'BODY'], stars: 3,
      tip: 'Small study steps plus energy to keep going.',
      lesson: 'Consistency in habits builds resilience.' },
  ];

  /* ------------------------------------------------------------------ */
  /* B. TOOLKIT DECK — SELF-CARE CARDS (1 icon), 14 unique               */
  /* ------------------------------------------------------------------ */
  CheckIn.SELFCARE_CARDS = [
    { id: 'T01', name: '8 Hours of Sleep', suit: 'BODY', icon: '🛏️', type: 'selfcare', icons: 1 },
    { id: 'T02', name: 'Morning Walk Around Lake', suit: 'BODY', icon: '🚶', type: 'selfcare', icons: 1 },
    { id: 'T03', name: 'Cook a Proper Meal', suit: 'BODY', icon: '🍳', type: 'selfcare', icons: 1 },
    { id: 'T04', name: 'Gym / Sports Session', suit: 'BODY', icon: '🏋️', type: 'selfcare', icons: 1 },
    { id: 'T05', name: '5-Minute Box Breathing', suit: 'MIND', icon: '🧘', type: 'selfcare', icons: 1 },
    { id: 'T06', name: 'Gratitude Journaling', suit: 'MIND', icon: '📓', type: 'selfcare', icons: 1 },
    { id: 'T07', name: 'Digital Detox (Phone Off)', suit: 'MIND', icon: '📵', type: 'selfcare', icons: 1 },
    { id: 'T08', name: 'Setting Healthy Boundaries', suit: 'MIND', icon: '🚧', type: 'selfcare', icons: 1 },
    { id: 'T09', name: 'Mamak Session with Friends', suit: 'SOCIAL', icon: '🍛', type: 'selfcare', icons: 1 },
    { id: 'T10', name: 'Call Family Back Home', suit: 'SOCIAL', icon: '📞', type: 'selfcare', icons: 1 },
    { id: 'T11', name: 'Join a Student Club Event', suit: 'SOCIAL', icon: '🎉', type: 'selfcare', icons: 1 },
    { id: 'T12', name: 'Pomodoro Study Technique', suit: 'ACADEMIC', icon: '⏲️', type: 'selfcare', icons: 1 },
    { id: 'T13', name: 'Break Tasks into Small Steps', suit: 'ACADEMIC', icon: '🪜', type: 'selfcare', icons: 1 },
    { id: 'T14', name: 'Clean Desk & Organize Notes', suit: 'ACADEMIC', icon: '🧹', type: 'selfcare', icons: 1 },
  ];

  /* ------------------------------------------------------------------ */
  /* C. TOOLKIT DECK — HELP-SEEKING CARDS (2 icons), 10 unique           */
  /* ------------------------------------------------------------------ */
  CheckIn.HELP_CARDS = [
    { id: 'T15', name: 'Vent to a Roommate', suit: 'SOCIAL', icon: '🗣️', type: 'helpseeking', icons: 2 },
    { id: 'T16', name: 'Form a Study Group', suit: 'ACADEMIC', icon: '👥', type: 'helpseeking', icons: 2 },
    { id: 'T17', name: 'Workout Buddy', suit: 'BODY', icon: '🤝', type: 'helpseeking', icons: 2 },
    { id: 'T18', name: 'Check In on a Friend', suit: 'SOCIAL', icon: '💛', type: 'helpseeking', icons: 2 },
    { id: 'T19', name: 'Peer Support Group', suit: 'MIND', icon: '🤗', type: 'helpseeking', icons: 2 },
    { id: 'T20', name: 'Consult Academic Personal Tutor', suit: 'ACADEMIC', icon: '🎓', type: 'helpseeking', icons: 2 },
    { id: 'T21', name: 'UNM Wellbeing Office Drop-In', suit: 'WILD', icon: '🤲', type: 'helpseeking', icons: 2 },
    { id: 'T22', name: 'Campus Counselling Service', suit: 'WILD', icon: '🛋️', type: 'helpseeking', icons: 2 },
    { id: 'T23', name: 'Student Association Welfare Helpline', suit: 'WILD', icon: '☎️', type: 'helpseeking', icons: 2 },
    { id: 'T24', name: 'Medical / Health Centre Visit', suit: 'BODY', icon: '🩺', type: 'helpseeking', icons: 2 },
  ];

  /* ------------------------------------------------------------------ */
  /* D. Convenience accessors (used by engine, UI, bots, tests)          */
  /* ------------------------------------------------------------------ */
  CheckIn.TOOLKIT_CARDS = CheckIn.SELFCARE_CARDS.concat(CheckIn.HELP_CARDS);

  CheckIn.cardById = function (id) {
    return CheckIn.SYMPTOM_CARDS.concat(CheckIn.TOOLKIT_CARDS).filter(function (c) { return c.id === id; })[0] || null;
  };

  /* '🏃🧠', 'any 🤝 Help-Seeking card', 'a 🌟 professional help card' */
  CheckIn.needText = function (sym, short) {   // short: for card faces
    var n = sym.needs;
    if (n[0] === CheckIn.NEED_ANY_HELP) return short ? '🤝 any Help card' : 'any 🤝 Help-Seeking card';
    if (n[0] === CheckIn.NEED_PRO_HELP) return short ? '🌟 Pro help' : 'a 🌟 professional help card';
    return n.map(function (s) { return CheckIn.SUITS[s].emoji; }).join('');
  };

  /* '🏃', '🧠🧠', or '🌟🌟' for WILD */
  CheckIn.iconText = function (card) {
    var e = CheckIn.SUITS[card.suit].emoji, out = '';
    for (var i = 0; i < card.icons; i++) out += e;
    return out;
  };

  /* Sanity assertions — fail loudly at load time if the database is edited
   * inconsistently (e.g. a suit typo after tuning). */
  (function validate() {
    var suitSet = Object.keys(CheckIn.SUITS);
    var all = CheckIn.SYMPTOM_CARDS.concat(CheckIn.TOOLKIT_CARDS);
    var ids = {};
    all.forEach(function (c) {
      if (ids[c.id]) throw new Error('cards.js: duplicate id ' + c.id);
      ids[c.id] = true;
      if (suitSet.indexOf(c.suit) === -1) throw new Error('cards.js: bad suit on ' + c.id);
    });
    if (CheckIn.SYMPTOM_CARDS.length !== 10) throw new Error('cards.js: expected 10 symptom cards');
    if (CheckIn.SELFCARE_CARDS.length !== 14) throw new Error('cards.js: expected 14 self-care cards');
    if (CheckIn.HELP_CARDS.length !== 10) throw new Error('cards.js: expected 10 help-seeking cards');
    CheckIn.SYMPTOM_CARDS.forEach(function (c) {
      if (!c.needs || !c.needs.length || typeof c.stars !== 'number') throw new Error('cards.js: ' + c.id + ' needs needs + stars');
      c.needs.forEach(function (n) {
        if (n !== CheckIn.NEED_ANY_HELP && n !== CheckIn.NEED_PRO_HELP && CheckIn.REAL_SUITS.indexOf(n) === -1)
          throw new Error('cards.js: bad need ' + n + ' on ' + c.id);
      });
    });
    CheckIn.TOOLKIT_CARDS.forEach(function (c) {
      if (c.icons !== 1 && c.icons !== 2) throw new Error('cards.js: ' + c.id + ' icons must be 1 or 2');
    });
  })();
})(typeof self !== 'undefined' ? self : globalThis);
