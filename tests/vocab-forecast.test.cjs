const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

function setupForecastEnv() {
  const storageMap = new Map();
  const localStorageMock = {
    getItem: k => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: k => storageMap.delete(k),
    clear: () => storageMap.clear()
  };

  const elements = new Map();
  const makeEl = (id, tag = 'div') => {
    const el = {
      id,
      tagName: tag.toUpperCase(),
      style: {},
      options: [],
      children: [],
      value: '',
      _html: '',
      textContent: '',
      attrs: {},
      classList: {
        _set: new Set(),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        contains(c) { return this._set.has(c); },
        toggle(c, f) {
          if (f === undefined) {
            if (this._set.has(c)) this._set.delete(c);
            else this._set.add(c);
          } else if (f) {
            this._set.add(c);
          } else {
            this._set.delete(c);
          }
        }
      },
      set innerHTML(val) {
        this._html = String(val);
        const idMatches = [...this._html.matchAll(/id="([^"]+)"/g)];
        for (const m of idMatches) {
          if (!elements.has(m[1])) makeEl(m[1]);
        }
        if (this.tagName === 'SELECT') {
          const matches = [...this._html.matchAll(/<option\s+value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/g)];
          this.options = matches.map(m => ({ value: m[1], textContent: m[2] }));
        }
      },
      get innerHTML() { return this._html; },
      addEventListener() {},
      removeEventListener() {},
      setAttribute(k, v) { this.attrs[k] = v; },
      getAttribute(k) { return this.attrs[k] || ''; },
      appendChild(c) { this.children.push(c); return c; },
      querySelector(sel) {
        if (sel.startsWith('#')) return elements.get(sel.slice(1)) || null;
        return null;
      },
      querySelectorAll(sel) {
        if (sel === '.vocab-fc-day-col') {
          return [...this._html.matchAll(/data-day-idx="(\d+)"/g)].map(m => {
            const btn = makeEl('', 'button');
            btn.setAttribute('data-day-idx', m[1]);
            return btn;
          });
        }
        return [];
      }
    };
    if (id) elements.set(id, el);
    return el;
  };

  makeEl('vocabSection');
  const srcSel = makeEl('vocabSourceSelect', 'select');
  srcSel.options = [{ value: 'nanxiao_sushua', textContent: '高频' }];

  global.CustomEvent = class CustomEvent { constructor(type, detail) { this.type = type; this.detail = detail; } };
  global.localStorage = localStorageMock;
  global.document = {
    hidden: false,
    body: makeEl('body'),
    getElementById: id => elements.get(id) || null,
    createElement: tag => makeEl('', tag),
    querySelectorAll: () => [],
    addEventListener: () => {}
  };
  global.window = {
    localStorage: localStorageMock,
    document: global.document,
    addEventListener: () => {},
    dispatchEvent: () => {},
    speechSynthesis: { cancel: () => {}, speak: () => {} },
    NANXIAO_SUSHUA_VOCAB: [
      { word: 'alpha', meaning: 'n. 阿尔法', freq: 10 },
      { word: 'bravo', meaning: 'n. 喝彩', freq: 9 },
      { word: 'charlie', meaning: 'n. 查理', freq: 8 },
      { word: 'delta', meaning: 'n. 三角洲', freq: 7 },
      { word: 'echo', meaning: 'n. 回声', freq: 6 },
      { word: 'foxtrot', meaning: 'n. 狐步舞', freq: 5 },
      { word: 'golf', meaning: 'n. 高尔夫', freq: 4 },
      { word: 'hotel', meaning: 'n. 旅馆', freq: 3 },
      { word: 'india', meaning: 'n. 印第安', freq: 2 }
    ],
    KAOYAN_VOCAB_DICT: {},
    KAOYAN_VOCAB_BANK: [],
    KAOYAN_VOCAB_RELATIONS: {}
  };

  eval(fs.readFileSync(path.join(__dirname, '../js/storage.js'), 'utf8'));
  eval(fs.readFileSync(path.join(__dirname, '../js/vocab.js'), 'utf8'));

  return { storageMap, elements };
}

test('Plan B Level 0 rules: forgot/wrong at Level 0 schedule 5 minutes and stay in Learn (新学中)', () => {
  const { storageMap, elements } = setupForecastEnv();
  window.VocabModule.init('vocabSection');
  window.VocabModule.showStudyView('new');

  // 1) alpha at Level 0 + 'forgot' -> 5 minutes later, remains status: 'new' (新学中)
  const before = Date.now();
  window.VocabModule.gradeWord('forgot');
  const progAfterForgot = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  const deltaForgot = progAfterForgot.alpha.nextReviewTime - before;
  assert.strictEqual(progAfterForgot.alpha.level, 0);
  assert.strictEqual(progAfterForgot.alpha.status, 'new');
  assert.ok(deltaForgot >= 4.9 * 60 * 1000 && deltaForgot <= 5.1 * 60 * 1000, `Level 0 forgot interval must be ~5min, got ${deltaForgot}`);

  // 2) handleMarkWrong on alpha after flipping must also schedule ~5min and stay status: 'new'
  window.VocabModule.handleMarkWrong();
  const progAfterWrong = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  const deltaWrong = progAfterWrong.alpha.nextReviewTime - before;
  assert.strictEqual(progAfterWrong.alpha.level, 0);
  assert.strictEqual(progAfterWrong.alpha.status, 'new');
  assert.ok(deltaWrong >= 4.9 * 60 * 1000 && deltaWrong <= 5.1 * 60 * 1000, `Level 0 wrong interval must be ~5min, got ${deltaWrong}`);

  // 3) alpha is still counted in Learn (all 9 words in Learn, 0 in Review & Forecast)
  window.VocabModule.showHomeView();
  assert.strictEqual(elements.get('vocabHomeCountLearn').textContent, '9');
  assert.strictEqual(elements.get('vocabHomeCountReview').textContent, '0');
  const fc = window.VocabModule.getReviewForecast(8, 'current');
  assert.strictEqual(fc.totalLearning, 0, 'Level 0 words must NOT appear in Review Forecast');

  // Re-entering Learn puts cooldown alpha after untouched words, so bravo is first
  window.VocabModule.showStudyView('new');
  assert.strictEqual(elements.get('vocabMomoWord').textContent, 'bravo', 'Cooldown alpha should move after untouched bravo');

  // Once 5 minutes elapse (nextReviewTime <= now), re-entering Learn puts alpha first
  const stored = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  stored.alpha.nextReviewTime = Date.now() - 1000;
  storageMap.set('KAOYAN_VOCAB_PROGRESS_V2', JSON.stringify(stored));
  window.VocabModule.init('vocabSection');
  const env2 = setupForecastEnv();
  env2.storageMap.set('KAOYAN_VOCAB_PROGRESS_V2', JSON.stringify(stored));
  window.VocabModule.init('vocabSection');
  window.VocabModule.showStudyView('new');
  assert.strictEqual(env2.elements.get('vocabMomoWord').textContent, 'alpha', 'Due Level 0 word must appear first after 5min cooldown');

  // 4) Grading 'good' on Level 0 advances to Level 1 (1 day) & status 'learning' (graduates out of Learn)
  const beforeGood = Date.now();
  window.VocabModule.gradeWord('good');
  const progAfterGood = JSON.parse(env2.storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  assert.strictEqual(progAfterGood.alpha.level, 1);
  assert.strictEqual(progAfterGood.alpha.status, 'learning');
  const deltaGood = progAfterGood.alpha.nextReviewTime - beforeGood;
  assert.ok(deltaGood >= 23.9 * 3600 * 1000 && deltaGood <= 24.1 * 3600 * 1000, `Level 1 interval must be ~24h (1 day), got ${deltaGood}`);
});

test('8-Day Review Forecast: Computes exact daily buckets for next 8 days (excluding Level 0 new) and renders modal', () => {
  const { storageMap, elements } = setupForecastEnv();
  // Anchor "now" at local 10:00 AM so today +1h is still same day
  const d = new Date(2026, 10, 23, 10, 0, 0); // 2026-11-23 10:00:00
  const now = d.getTime();
  const DAY = 24 * 60 * 60 * 1000;
  const midnight = new Date(2026, 10, 23, 0, 0, 0).getTime();

  storageMap.set('KAOYAN_VOCAB_PROGRESS_V2', JSON.stringify({
    alpha: { status: 'learning', level: 1, nextReviewTime: now - 3600000 },       // Day 0 overdue (Lv.1)
    bravo: { status: 'learning', level: 1, nextReviewTime: now + 3 * 3600000 },   // Day 0 later today (13:00, Lv.1)
    charlie: { status: 'learning', level: 1, nextReviewTime: midnight + 1 * DAY + 9 * 3600000 }, // Day 1 (tomorrow)
    delta: { status: 'learning', level: 2, nextReviewTime: midnight + 2 * DAY + 9 * 3600000 },   // Day 2
    echo: { status: 'learning', level: 5, nextReviewTime: midnight + 5 * DAY + 9 * 3600000 },    // Day 5
    foxtrot: { status: 'learning', level: 7, nextReviewTime: midnight + 7 * DAY + 9 * 3600000 }, // Day 7
    golf: { status: 'learning', level: 9, nextReviewTime: midnight + 9 * DAY + 9 * 3600000 },    // Beyond 8 days
    hotel: { status: 'mastered', level: 10, nextReviewTime: now - 1000 },         // Mastered -> excluded
    india: { status: 'new', level: 0, nextReviewTime: now + 5 * 60 * 1000 }       // Level 0 新学中 -> excluded from Review
  }));

  window.VocabModule.init('vocabSection');

  const forecast = window.VocabModule.getReviewForecast(8, 'current', now);
  assert.strictEqual(forecast.days.length, 8);
  assert.strictEqual(forecast.overdueNow, 1, 'Only alpha is already overdue at 10:00 AM');
  assert.strictEqual(forecast.beyondWindowCount, 1, 'golf is beyond 8-day window');

  assert.strictEqual(forecast.days[0].shortLabel, '今天');
  assert.strictEqual(forecast.days[0].count, 2);
  assert.strictEqual(forecast.days[0].overdueCount, 1);
  assert.deepStrictEqual(forecast.days[0].words.map(w => w.word), ['alpha', 'bravo']);

  assert.strictEqual(forecast.days[1].shortLabel, '明天');
  assert.strictEqual(forecast.days[1].count, 1);
  assert.strictEqual(forecast.days[1].words[0].word, 'charlie');

  assert.strictEqual(forecast.days[2].shortLabel, '后天');
  assert.strictEqual(forecast.days[2].count, 1);
  assert.strictEqual(forecast.days[2].words[0].word, 'delta');

  assert.strictEqual(forecast.days[3].count, 0);
  assert.strictEqual(forecast.days[4].count, 0);
  assert.strictEqual(forecast.days[5].count, 1);
  assert.strictEqual(forecast.days[6].count, 0);
  assert.strictEqual(forecast.days[7].count, 1);
  assert.strictEqual(forecast.days[7].words[0].word, 'foxtrot');

  // Verify Forecast Modal renders cleanly
  window.VocabModule.openForecastModal(0, 'current');
  assert.strictEqual(elements.get('vocabForecastBody').innerHTML.includes('vocab-fc-day-col'), true);
  assert.strictEqual(elements.get('vocabForecastModal').style.display, 'flex');
});

test('Review downgrade rules: forgot/wrong drop 1 level (using pre-flip base on markWrong) and hard keeps current level', () => {
  const { storageMap } = setupForecastEnv();
  const pastDue = Date.now() - 60000;
  storageMap.set('KAOYAN_VOCAB_PROGRESS_V2', JSON.stringify({
    alpha: { status: 'learning', level: 6, firstStudied: pastDue - 10000, lastReviewed: pastDue - 5000, nextReviewTime: pastDue, reviewCount: 5 },
    bravo: { status: 'learning', level: 6, firstStudied: pastDue - 10000, lastReviewed: pastDue - 5000, nextReviewTime: pastDue, reviewCount: 5 },
    charlie: { status: 'learning', level: 1, firstStudied: pastDue - 10000, lastReviewed: pastDue - 5000, nextReviewTime: pastDue, reviewCount: 2 },
    delta: { status: 'learning', level: 6, firstStudied: pastDue - 10000, lastReviewed: pastDue - 5000, nextReviewTime: pastDue, reviewCount: 5 }
  }));

  window.VocabModule.init('vocabSection');
  window.VocabModule.showStudyView('review');

  const DAY = 24 * 60 * 60 * 1000;

  // 1) alpha at level 6 -> 'forgot' drops 1 level to level 5 (5 days)
  const t1 = Date.now();
  window.VocabModule.gradeWord('forgot'); // flips card
  let prog = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  assert.strictEqual(prog.alpha.level, 5, 'forgot from level 6 should drop 1 level to 5');
  assert.strictEqual(prog.alpha.status, 'learning');
  assert.ok(prog.alpha.nextReviewTime - t1 >= 4.99 * DAY && prog.alpha.nextReviewTime - t1 <= 5.01 * DAY);
  window.VocabModule.goToNextCard(); // advance to bravo

  // 2) bravo at level 6 -> 'hard' stays at level 6 (6 days)
  const t2 = Date.now();
  window.VocabModule.gradeWord('hard');
  prog = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  assert.strictEqual(prog.bravo.level, 6, 'hard from level 6 should keep level 6');
  assert.strictEqual(prog.bravo.status, 'learning');
  assert.ok(prog.bravo.nextReviewTime - t2 >= 5.99 * DAY && prog.bravo.nextReviewTime - t2 <= 6.01 * DAY);
  window.VocabModule.goToNextCard(); // advance to charlie

  // 3) charlie at level 1 -> 'forgot' drops to level 0 (12h) and becomes status 'new' (新学中)
  const t3 = Date.now();
  window.VocabModule.gradeWord('forgot');
  prog = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  assert.strictEqual(prog.charlie.level, 0, 'forgot from level 1 should drop to 0');
  assert.strictEqual(prog.charlie.status, 'new', 'Level 0 word under Plan B must have status new');
  assert.ok(prog.charlie.nextReviewTime - t3 >= 11.9 * 3600 * 1000 && prog.charlie.nextReviewTime - t3 <= 12.1 * 3600 * 1000);
  window.VocabModule.goToNextCard(); // advance to delta

  // 4) delta at level 6 -> user clicks 'good' (flips card, temporarily bumps to 7) then clicks '记错了' (handleMarkWrong)
  // Must drop 1 level from pre-flip level 6 -> level 5 (5 days), NOT 7 - 1 = 6 and NOT reset to 0
  const t4 = Date.now();
  window.VocabModule.gradeWord('good');
  prog = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  assert.strictEqual(prog.delta.level, 7, 'pre-check: good temporarily bumps level 6 to 7 on flip');
  window.VocabModule.handleMarkWrong();
  prog = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  assert.strictEqual(prog.delta.level, 5, 'handleMarkWrong after flip must drop 1 level from pre-flip level 6 -> 5');
  assert.ok(prog.delta.nextReviewTime - t4 >= 4.99 * DAY && prog.delta.nextReviewTime - t4 <= 5.01 * DAY);
});

test('Vocab Audit Fixes: Home vs Drawer stats consistency, Home reset scope, undo across modes & markMastered undo', () => {
  const { storageMap, elements } = setupForecastEnv();
  const pastDue = Date.now() - 60000;
  storageMap.set('KAOYAN_VOCAB_PROGRESS_V2', JSON.stringify({
    alpha: { status: 'learning', level: 2, firstStudied: pastDue - 10000, lastReviewed: pastDue - 5000, nextReviewTime: pastDue, reviewCount: 2 },
    bravo: { status: 'new', level: 0, firstStudied: pastDue - 10000, lastReviewed: pastDue - 5000, nextReviewTime: pastDue + 600000, reviewCount: 1 },
    charlie: { status: 'mastered', level: 10, firstStudied: pastDue - 10000, lastReviewed: pastDue - 5000, nextReviewTime: pastDue + 99999999, reviewCount: 5 }
  }));

  window.VocabModule.init('vocabSection');

  // 1) Home view counts and Settings Drawer stats must match strictly (7 new incl. Lv.0 bravo, 1 learning/due alpha, 1 mastered charlie)
  assert.strictEqual(elements.get('vocabHomeCountLearn').textContent, '7');
  assert.strictEqual(elements.get('vocabStatNew').textContent, '7');
  assert.strictEqual(elements.get('vocabHomeCountReview').textContent, '1');
  assert.strictEqual(elements.get('vocabStatDue').textContent, '1');
  assert.strictEqual(elements.get('vocabStatLearning').textContent, '1');
  assert.strictEqual(elements.get('vocabStatMastered').textContent, '1');

  // 2) Returning Home from Review must restore full dictionary scope & clear cross-session historyStack
  window.VocabModule.showStudyView('review');
  assert.strictEqual(elements.get('vocabCurrentListCount').textContent, '1');
  window.VocabModule.gradeWord('good'); // alpha moves to level 3, flips card
  window.VocabModule.showHomeView();
  assert.strictEqual(elements.get('vocabCurrentListCount').textContent, '9', 'Returning home must restore full list count');

  // Switching to Learn and pressing undo must NOT undo alpha from the previous Review session
  window.VocabModule.showStudyView('new');
  window.VocabModule.undoLastGrade();
  let prog = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  assert.strictEqual(prog.alpha.level, 3, 'Cross-session undo must be blocked after switching study modes');

  // 3) markMastered() must support undoLastGrade(), and manual flip + handleMarkWrong() must also support undoLastGrade()
  const currentWord = elements.get('vocabMomoWord').textContent;
  window.VocabModule.markMastered();
  prog = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  assert.strictEqual(prog[currentWord].status, 'mastered');
  window.VocabModule.undoLastGrade();
  prog = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  assert.notStrictEqual(prog[currentWord]?.status, 'mastered', 'markMastered must be undoable');
  assert.strictEqual(elements.get('vocabMomoWord').textContent, currentWord);

  window.VocabModule.flipCard(true);
  window.VocabModule.handleMarkWrong();
  prog = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  assert.strictEqual(prog[currentWord].level, 0);
  window.VocabModule.undoLastGrade();
  assert.strictEqual(elements.get('vocabMomoWord').textContent, currentWord, 'Manual flip + handleMarkWrong must be undoable');
});

test('Vocab Audit 2 Fixes: Star icon reflects StorageModule.isBookmarked, bookmarked def/textId map cleanly, and stats deduplicate words', () => {
  const { elements } = setupForecastEnv();
  window.KAOYAN_VOCAB_BANK = [
    [2018, 'Text 1', [['alpha', 'n. 阿尔法'], ['bravo', 'n. 布拉沃']]],
    [2020, 'Text 2', [['alpha', 'n. 阿尔法（复现）']]]
  ];

  // Add alpha to vocab book BEFORE initializing vocab module
  window.StorageModule.addWordToBook('alpha', 'n. 专属生词本释义', 'Alpha example sentence.', '2020', 'Text 2');
  window.VocabModule.init('vocabSection');
  elements.get('vocabSourceSelect').options = [
    { value: 'nanxiao_sushua', textContent: '高频' },
    { value: 'all', textContent: '全真题' },
    { value: 'bookmarked', textContent: '生词本' }
  ];
  window.VocabModule.showStudyView('new');

  // 1) Topbar star icon must show ★ because alpha is already bookmarked
  assert.strictEqual(elements.get('vocabMomoWord').textContent, 'alpha');
  assert.strictEqual(elements.get('vocabMomoBtnStar').textContent, '★', 'Already-bookmarked word must render ★ on card load');

  // 2) Switch to bookmarked source -> must read b.def as meaning & b.textId as text (not undefined)
  elements.get('vocabSourceSelect').value = 'bookmarked';
  elements.get('vocabSourceSelect').onchange();
  window.VocabModule.flipCard(true);
  assert.ok(elements.get('vocabMomoDefinitions').innerHTML.includes('专属生词本释义'), 'Bookmarked word must display its saved def');
  assert.strictEqual(elements.get('vocabProvenanceFront').textContent, '2020 · Text 2', 'Bookmarked word must display saved textId');
  assert.ok(elements.get('vocabTextSelect').innerHTML.includes('全部收藏篇章'), 'textSelect must reset options when switching to bookmarked');

  // 3) Switch to 'all' (rawVocabData with duplicate alpha across years) -> computeScopeStats deduplicates alpha
  elements.get('vocabSourceSelect').value = 'all';
  elements.get('vocabSourceSelect').onchange();
  assert.strictEqual(elements.get('vocabHomeCountLearn').textContent, '2', 'Duplicate words across years must be deduplicated in stats');

  // 4) Completion screen must hide previous word's phonetic pill, freq badge & checkmark
  const env3 = setupForecastEnv();
  env3.storageMap.set('KAOYAN_VOCAB_PROGRESS_V2', JSON.stringify({
    alpha: { status: 'learning', level: 2, nextReviewTime: Date.now() - 1000, reviewCount: 1 }
  }));
  window.VocabModule.init('vocabSection');
  window.VocabModule.showStudyView('review');
  window.VocabModule.gradeWord('good');
  window.VocabModule.goToNextCard(); // completes the 1-word review queue
  assert.strictEqual(env3.elements.get('vocabMomoPhoneticPill').style.display, 'none', 'Completion screen must hide phonetic pill');
  assert.strictEqual(env3.elements.get('vocabMomoFreqBadge').style.display, 'none', 'Completion screen must hide freq badge');
  assert.strictEqual(env3.elements.get('vocabMomoCheckmark').style.display, 'none', 'Completion screen must hide checkmark');

  // 5) Dark mode CSS must use body.theme-dark (zero body.dark-mode) & toast z-index > forecast modal (260)
  const vocabCss = fs.readFileSync(path.join(__dirname, '../css/vocab.css'), 'utf8');
  assert.strictEqual(vocabCss.includes('body.dark-mode'), false, 'vocab.css must use body.theme-dark instead of body.dark-mode');
  assert.ok(vocabCss.includes('z-index: 320'), 'vocab toast z-index must exceed forecast modal z-index');

  // 6) Home random word without phonetic must NOT show Pastoral phonetic
  const env4 = setupForecastEnv();
  window.VocabModule.init('vocabSection');
  const homeWord = env4.elements.get('vocabHomeWord').textContent;
  const homePhon = env4.elements.get('vocabHomePhoneticText').textContent;
  if (homeWord.toLowerCase() !== 'pastoral') {
    assert.notStrictEqual(homePhon, '/ˈpɑːstərəl/', 'Non-Pastoral words without phonetics must not display Pastoral IPA');
  }

  // 7) app.js must allow entering vocab mode from writing mode
  const appJs = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
  assert.ok(!appJs.includes("if (AppState.mode === 'vocab' || AppState.mode === 'writing') return;\r\n        if (AppState.mode !== 'vocab')"), 'vocabBtn must allow switching from writing mode');
});

test('Frequency Sort: Strictly orders Learn (even with overdue Level 0 words) and Review by descending frequency and persists across sync', () => {
  const { storageMap, elements } = setupForecastEnv();
  const past = Date.now() - 600000;
  // Seed low-freq overdue Level 0 word 'india' (freq=2) and mid-freq 'echo' (freq=6),
  // plus high-freq untouched 'alpha' (freq=10), 'bravo' (freq=9), and due Review words at different freqs
  storageMap.set('KAOYAN_VOCAB_PROGRESS_V2', JSON.stringify({
    india: { status: 'new', level: 0, nextReviewTime: past, reviewCount: 1 },
    echo: { status: 'new', level: 0, nextReviewTime: past - 5000, reviewCount: 1 },
    golf: { status: 'learning', level: 2, nextReviewTime: past, reviewCount: 2 },   // freq 4
    charlie: { status: 'learning', level: 2, nextReviewTime: past, reviewCount: 2 } // freq 8
  }));

  window.VocabModule.init('vocabSection');
  elements.get('vocabSortSelect').value = 'frequency';
  elements.get('vocabSortSelect').onchange();

  // Verify persisted in SETTINGS_KEY
  const savedSettings = JSON.parse(storageMap.get('KAOYAN_VOCAB_USER_SETTINGS_V1'));
  assert.strictEqual(savedSettings.sort, 'frequency', 'sort preference must be saved in SETTINGS_KEY');

  // 1) In Learn: alpha (freq 10) must come BEFORE overdue low-freq india (freq 2) and echo (freq 6)
  window.VocabModule.showStudyView('new');
  assert.strictEqual(elements.get('vocabMomoWord').textContent, 'alpha', 'Highest-freq untouched alpha(10) must come first under frequency sort');
  window.VocabModule.goToNextCard();
  assert.strictEqual(elements.get('vocabMomoWord').textContent, 'bravo', 'Second word must be bravo(9)');

  // 2) In Review: charlie (freq 8) must come BEFORE golf (freq 4)
  window.VocabModule.showStudyView('review');
  assert.strictEqual(elements.get('vocabMomoWord').textContent, 'charlie', 'Higher-freq review word charlie(8) must come before golf(4)');
  window.VocabModule.goToNextCard();
  assert.strictEqual(elements.get('vocabMomoWord').textContent, 'golf');

  // 3) Background cloud sync merge with stale lastPosition.sort='default' must NOT overwrite active frequency sort
  window.VocabModule.importStudyProgress({
    type: 'kaoyan_vocab_progress',
    progress: {},
    lastPosition: { source: 'nanxiao_sushua', sort: 'default' }
  }, { mode: 'merge' });
  assert.strictEqual(elements.get('vocabSortSelect').value, 'frequency', 'Cloud sync merge must not clobber active frequency sort');
});

test('Daily Stats Accuracy: New words (including 5m retry and yesterday Lv.0) NEVER increment Today Reviewed; auto-heals overlap & syncs stateSelect studyMode', () => {
  const { storageMap, elements } = setupForecastEnv();
  const yesterday = Date.now() - 36 * 3600 * 1000;
  const pastDue = Date.now() - 60000;
  const todayKey = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  // Seed:
  // - bravo: yesterday's Lv.0 word (firstStudied yesterday, still in Learn)
  // - charlie: yesterday's Lv.2 due word (in Review)
  // - alpha: brand new word (untouched)
  // - polluted daily log where 'delta' is erroneously in both newLearned & reviewed
  storageMap.set('KAOYAN_VOCAB_PROGRESS_V2', JSON.stringify({
    bravo: { status: 'new', level: 0, firstStudied: yesterday, lastReviewed: yesterday, nextReviewTime: pastDue, reviewCount: 1 },
    charlie: { status: 'learning', level: 2, firstStudied: yesterday, lastReviewed: yesterday, nextReviewTime: pastDue, reviewCount: 2 }
  }));
  storageMap.set('KAOYAN_VOCAB_DAILY_LOG_V1', JSON.stringify({
    date: todayKey,
    newLearned: ['delta'],
    reviewed: ['delta'],
    history: {}
  }));

  window.VocabModule.init('vocabSection');

  // 1) Auto-heal polluted overlap immediately on load
  let log = window.VocabModule.getDailyLog();
  assert.deepStrictEqual(log.newLearned, ['delta']);
  assert.deepStrictEqual(log.reviewed, [], 'Overlap word delta must be healed out of reviewed');

  // 2) Learn yesterday's Lv.0 word 'bravo' -> ONLY increments newLearned, NOT reviewed
  window.VocabModule.showStudyView('new');
  assert.strictEqual(elements.get('vocabMomoWord').textContent, 'bravo');
  window.VocabModule.gradeWord('good');
  log = window.VocabModule.getDailyLog();
  assert.ok(log.newLearned.includes('bravo'));
  assert.strictEqual(log.reviewed.length, 0, 'Studying yesterday Lv.0 word in Learn must NOT increment Today Reviewed');

  // 3) Learn brand-new 'alpha': forgot once (reviewCount=1), then pass again (reviewCount=2) -> STILL only newLearned, NOT reviewed
  window.VocabModule.goToNextCard();
  assert.strictEqual(elements.get('vocabMomoWord').textContent, 'alpha');
  window.VocabModule.gradeWord('forgot'); // flips card, reviewCount=1
  // Simulate 5-min retry passing in Learn
  const prog = JSON.parse(storageMap.get('KAOYAN_VOCAB_PROGRESS_V2'));
  prog.alpha.nextReviewTime = Date.now() - 1000;
  storageMap.set('KAOYAN_VOCAB_PROGRESS_V2', JSON.stringify(prog));
  window.VocabModule.loadProgress();
  window.VocabModule.showStudyView('new');
  assert.strictEqual(elements.get('vocabMomoWord').textContent, 'alpha');
  window.VocabModule.gradeWord('good'); // reviewCount=2
  log = window.VocabModule.getDailyLog();
  assert.ok(log.newLearned.includes('alpha'));
  assert.strictEqual(log.reviewed.includes('alpha'), false, '5-min retry pass in Learn (reviewCount=2) must NOT increment Today Reviewed');

  // 4) Switching from Learn to 'due' via stateSelect dropdown must sync studyMode to 'review'
  elements.get('vocabStateSelect').value = 'due';
  elements.get('vocabStateSelect').onchange();
  assert.strictEqual(elements.get('vocabMomoWord').textContent, 'charlie');
  window.VocabModule.gradeWord('good');
  log = window.VocabModule.getDailyLog();
  assert.strictEqual(log.newLearned.includes('charlie'), false, 'Review word graded after switching stateSelect to due must NOT enter newLearned');
  assert.ok(log.reviewed.includes('charlie'), 'Review word graded after switching stateSelect to due must enter reviewed');

  // 5) Cloud sync merge with polluted cloud dailyLog must keep newLearned and reviewed disjoint
  window.VocabModule.importStudyProgress({
    type: 'kaoyan_vocab_progress',
    progress: {},
    dailyLog: { date: todayKey, newLearned: ['alpha'], reviewed: ['alpha', 'charlie'], history: {} }
  }, { mode: 'merge' });
  log = window.VocabModule.getDailyLog();
  assert.strictEqual(log.reviewed.includes('alpha'), false, 'Cloud merge must not re-pollute reviewed with today newLearned words');
  assert.ok(log.reviewed.includes('charlie'));
});

test('Settings Sheet UI Layout: Grouped sections, 5-column KPI grid, full-width source select, and preserved IDs', () => {
  const vocabJs = fs.readFileSync(path.join(__dirname, '../js/vocab.js'), 'utf8');
  const vocabCss = fs.readFileSync(path.join(__dirname, '../css/vocab.css'), 'utf8');

  assert.ok(vocabJs.includes('class="vocab-settings-section"'), 'Must group settings into clean visual section cards');
  assert.ok(vocabJs.includes('vocab-filter-item-full'), 'Wordbook source select must span full width so label is not truncated');
  assert.ok(vocabJs.includes('vocab-sheet-count-pill'), 'Header must display matched count pill');
  assert.ok(vocabCss.includes('grid-template-columns: repeat(5, minmax(0, 1fr))'), 'Stats ribbon must use 5-column KPI grid');
  assert.ok(vocabCss.includes('grid-template-columns: repeat(4, minmax(0, 1fr))'), 'Sync export/import buttons must align into 4 columns on desktop');
});

test('Multi-select Frequency Tiers & Separate Learn/Review Strategies: exclude 1-time tier, preserve filter across Learn/Review, and sort Learn by frequency while shuffling Review randomly', () => {
  const { storageMap, elements } = setupForecastEnv();
  const pastDue = Date.now() - 60000;
  // Seed NANXIAO_SUSHUA_VOCAB with categories matching real data
  window.NANXIAO_SUSHUA_VOCAB = [
    { word: 'w20', meaning: '高频20', freq: 25, category: '核心高频 (20次以上)', subbook: '20+' },
    { word: 'w10', meaning: '高频10', freq: 15, category: '高频考词 (10-19次)', subbook: '10-19' },
    { word: 'w5', meaning: '中频5', freq: 7, category: '中频考词 (5-9次)', subbook: '5-9' },
    { word: 'w2', meaning: '低频2', freq: 3, category: '低频速刷 (2-4次)', subbook: '2-4' },
    { word: 'w1', meaning: '偶考1', freq: 1, category: '偶考词汇 (1次)', subbook: '1' },
    { word: 'r20', meaning: '复习20', freq: 22, category: '核心高频 (20次以上)', subbook: '20+' },
    { word: 'r10', meaning: '复习10', freq: 12, category: '高频考词 (10-19次)', subbook: '10-19' },
    { word: 'r1', meaning: '复习1', freq: 1, category: '偶考词汇 (1次)', subbook: '1' }
  ];
  storageMap.set('KAOYAN_VOCAB_PROGRESS_V2', JSON.stringify({
    r20: { status: 'learning', level: 2, firstStudied: pastDue - 10000, lastReviewed: pastDue - 5000, nextReviewTime: pastDue, reviewCount: 2 },
    r10: { status: 'learning', level: 2, firstStudied: pastDue - 10000, lastReviewed: pastDue - 5000, nextReviewTime: pastDue, reviewCount: 2 },
    r1: { status: 'learning', level: 2, firstStudied: pastDue - 10000, lastReviewed: pastDue - 5000, nextReviewTime: pastDue, reviewCount: 2 }
  }));

  window.VocabModule.init('vocabSection');

  // 1) Toggle off 1-time tier ('偶考词汇 (1次)') by clicking its pill directly
  const pillBtn = { getAttribute: (k) => (k === 'data-tier-val' ? '偶考词汇 (1次)' : '') };
  elements.get('vocabYearMultiPills').onclick({ target: { closest: () => pillBtn } });

  // Home counts must drop w1 & r1: Learn = 4 (w20,w10,w5,w2), Review = 2 (r20,r10)
  assert.strictEqual(elements.get('vocabHomeCountLearn').textContent, '4', 'Excluding 1-time tier must leave 4 Learn words');
  assert.strictEqual(elements.get('vocabHomeCountReview').textContent, '2', 'Excluding 1-time tier must leave 2 Review words');

  // 2) Configure independent strategies: Learn = frequency, Review = random
  elements.get('vocabLearnSortSelect').value = 'frequency';
  elements.get('vocabLearnSortSelect').onchange();
  elements.get('vocabReviewSortSelect').value = 'random';
  elements.get('vocabReviewSortSelect').onchange();

  const savedCfg = JSON.parse(storageMap.get('KAOYAN_VOCAB_USER_SETTINGS_V1'));
  assert.strictEqual(savedCfg.learnSort, 'frequency');
  assert.strictEqual(savedCfg.reviewSort, 'random');
  assert.ok(Array.isArray(savedCfg.yearFilterBySource.nanxiao_sushua));
  assert.strictEqual(savedCfg.yearFilterBySource.nanxiao_sushua.includes('偶考词汇 (1次)'), false);

  // 3) Enter Learn -> must keep multi-freq filter (4 words, no w1) and sort descending by freq (w20 first)
  window.VocabModule.showStudyView('new');
  assert.strictEqual(elements.get('vocabMomoWord').textContent, 'w20');
  const learnSeen = ['w20'];
  for (let i = 0; i < 3; i++) {
    window.VocabModule.goToNextCard();
    learnSeen.push(elements.get('vocabMomoWord').textContent);
  }
  assert.deepStrictEqual(learnSeen, ['w20', 'w10', 'w5', 'w2'], 'Learn queue must exclude w1 and stay strictly frequency-descending');

  // 4) Enter Review -> must keep multi-freq filter (2 words, no r1) and preserve reviewSort = random (learnSort remains frequency)
  window.VocabModule.showStudyView('review');
  const revFirst = elements.get('vocabMomoWord').textContent;
  window.VocabModule.goToNextCard();
  const revSecond = elements.get('vocabMomoWord').textContent;
  assert.deepStrictEqual([revFirst, revSecond].sort(), ['r10', 'r20'], 'Review queue must respect multi-freq filter and exclude r1');
  assert.strictEqual(elements.get('vocabLearnSortSelect').value, 'frequency', 'Learn sort must stay frequency');
  assert.strictEqual(elements.get('vocabReviewSortSelect').value, 'random', 'Review sort must stay random');
});

test('Top Word Mastery Bar: displays Lv.0-Lv.10 familiarity tier live and hides on completion', () => {
  const { elements, storageMap } = setupForecastEnv();
  const now = Date.now();

  global.window.NANXIAO_SUSHUA_VOCAB = [
    { rank: 1, word: 'novel', freq: 10, category: '高频考词 (10-19次)', meaning: 'adj. 新颖的', sentence: '', sentenceZh: '', provenance: '' },
    { rank: 2, word: 'steady', freq: 8, category: '中频考词 (5-9次)', meaning: 'adj. 稳定的', sentence: '', sentenceZh: '', provenance: '' },
    { rank: 3, word: 'fluent', freq: 6, category: '中频考词 (5-9次)', meaning: 'adj. 流利的', sentence: '', sentenceZh: '', provenance: '' },
    { rank: 4, word: 'done', freq: 5, category: '中频考词 (5-9次)', meaning: 'adj. 完成的', sentence: '', sentenceZh: '', provenance: '' }
  ];

  storageMap.set('KAOYAN_VOCAB_PROGRESS_V2', JSON.stringify({
    steady: { status: 'learning', level: 4, firstStudied: now - 50000, lastReviewed: now - 40000, nextReviewTime: now - 1000, reviewCount: 3 },
    fluent: { status: 'learning', level: 7, firstStudied: now - 60000, lastReviewed: now - 40000, nextReviewTime: now - 1000, reviewCount: 6 },
    done: { status: 'mastered', level: 10, firstStudied: now - 70000, lastReviewed: now - 30000, nextReviewTime: now + 9999999, reviewCount: 8 }
  }));

  global.window.VocabModule.init('vocabSection');

  // 1) Unstudied word in Learn -> 新词 · Lv.0 (0%)
  global.window.VocabModule.showStudyView('new');
  assert.strictEqual(elements.get('vocabMomoMasteryBar').style.display, 'flex');
  assert.strictEqual(elements.get('vocabMomoMasteryBadge').textContent, '新词 · Lv.0');
  assert.strictEqual(elements.get('vocabMomoMasteryFill').style.width, '0%');
  assert.strictEqual(elements.get('vocabMomoMasteryMeta').textContent, '0/10');

  // 2) Grade 'good' updates live to 初记 · Lv.1 (10%, 已复习1次)
  global.window.VocabModule.gradeWord('good');
  assert.strictEqual(elements.get('vocabMomoMasteryBadge').textContent, '初记 · Lv.1');
  assert.strictEqual(elements.get('vocabMomoMasteryFill').style.width, '10%');
  assert.strictEqual(elements.get('vocabMomoMasteryMeta').textContent, '1/10 · 已复习1次');

  // 3) Advance to completion hides mastery bar
  global.window.VocabModule.goToNextCard();
  assert.strictEqual(elements.get('vocabMomoMasteryBar').style.display, 'none');

  // 4) Due review words reflect 熟悉 · Lv.4 and 掌握 · Lv.7, and getWordMasteryInfo handles mastered
  global.window.VocabModule.showStudyView('review');
  const firstWord = elements.get('vocabMomoWord').textContent;
  if (firstWord === 'steady') {
    assert.strictEqual(elements.get('vocabMomoMasteryBadge').textContent, '熟悉 · Lv.4');
    assert.strictEqual(elements.get('vocabMomoMasteryFill').style.width, '40%');
    assert.strictEqual(elements.get('vocabMomoMasteryMeta').textContent, '4/10 · 已复习3次');
  } else {
    assert.strictEqual(elements.get('vocabMomoMasteryBadge').textContent, '掌握 · Lv.7');
    assert.strictEqual(elements.get('vocabMomoMasteryFill').style.width, '70%');
  }
  const doneInfo = global.window.VocabModule.getWordMasteryInfo('done');
  assert.strictEqual(doneInfo.badgeText, '熟词 · Lv.10');
  assert.strictEqual(doneInfo.percent, 100);
});
