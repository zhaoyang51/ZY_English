const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function createRushEnv(opts = {}) {
  const storageMap = new Map();
  const elements = new Map();
  const fastTimers = Boolean(opts.fastTimers);
  const timerFn = fastTimers
    ? (fn, ms, ...args) => setTimeout(fn, Math.min(Number(ms) || 0, 2), ...args)
    : setTimeout;

  const createEl = (id, tag = 'div') => {
    const el = {
      id,
      tagName: tag.toUpperCase(),
      style: {},
      options: [],
      children: [],
      _html: '',
      textContent: '',
      value: '',
      disabled: false,
      classList: {
        _s: new Set(),
        add(c) { this._s.add(c); },
        remove(c) { this._s.delete(c); },
        contains(c) { return this._s.has(c); },
        toggle(c, f) { if (f === undefined) { if (this._s.has(c)) this._s.delete(c); else this._s.add(c); } else if (f) this._s.add(c); else this._s.delete(c); }
      },
      set innerHTML(val) {
        this._html = String(val);
        this.textContent = this._html.replace(/<[^>]*>/g, '');
        if (this.tagName === 'SELECT') {
          const matches = [...this._html.matchAll(/<option\s+value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/g)];
          this.options = matches.map(m => ({ value: m[1], textContent: m[2] }));
        }
      },
      get innerHTML() { return this._html; },
      setAttribute(k, v) { this[k] = v; },
      getAttribute(k) { return this[k] || ''; },
      querySelector(sel) {
        if (sel === 'option[value="bookmarked"]') return this.options.find(o => o.value === 'bookmarked') || null;
        return null;
      },
      querySelectorAll() { return []; },
      appendChild(c) { this.children.push(c); if (c.tagName === 'OPTION') this.options.push(c); return c; },
      focus() {}
    };
    if (id) elements.set(id, el);
    return el;
  };

  const doc = {
    body: createEl('body'),
    head: { appendChild: () => {} },
    getElementById: id => elements.get(id) || createEl(id),
    createElement: tag => createEl('', tag),
    addEventListener: () => {},
    querySelectorAll: () => []
  };

  const context = vm.createContext({
    window: null,
    document: doc,
    URL,
    localStorage: {
      getItem: k => storageMap.get(k) || null,
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: k => storageMap.delete(k)
    },
    setTimeout: timerFn,
    clearTimeout,
    console,
    CustomEvent: class CustomEvent { constructor(type, detail) { this.type = type; this.detail = detail; } }
  });
  context.window = context;
  context.window.document = doc;
  context.window.localStorage = context.localStorage;
  context.window.addEventListener = () => {};
  context.window.dispatchEvent = () => {};
  context.window.KAOYAN_VOCAB_RELATIONS = {};

  const sampleWords = Array.from({ length: 15 }, (_, i) => ({
    rank: i + 1,
    word: i === 0 ? 'federal' : (i === 1 ? 'analyze / analyse' : `word${i + 1}`),
    freq: 45 - i,
    category: '核心高频 (20次以上)',
    subbook: `考频 ${45 - i} 次`,
    morphology: i === 0 ? '构词：feder（条约）＋-al\n推导：联合起来的' : '',
    meaning: i === 0 ? 'adj. 联邦的；联邦政府的' : `n. 测试词义${i + 1}；补充义${i + 1}`,
    examUses: i === 0 ? [{
      itemNum: 1,
      posMeaning: 'adj. 联邦的；联邦政府的（9+32=41）',
      freq: 41,
      sentence: 'Fewer federal funds are going there.',
      translation: '更少的联邦资金流向那里。',
      provenance: '2017年 · 英语二'
    }] : [],
    sentence: i === 0 ? 'Fewer federal funds are going there.' : ''
  }));

  context.window.NANXIAO_SUSHUA_VOCAB = sampleWords;
  context.window.StorageModule = {
    _book: [],
    getVocabBook() { return this._book; },
    isBookmarked(w) { return this._book.some(b => b.word === w); },
    toggleBookmark(w, def) {
      const idx = this._book.findIndex(b => b.word === w);
      if (idx >= 0) { this._book.splice(idx, 1); return { added: false }; }
      this._book.push({ word: w, def });
      return { added: true };
    }
  };

  vm.runInContext(read('data/vocab_phonetics.js'), context);
  vm.runInContext(read('js/vocab.js'), context);

  const container = doc.getElementById('vocabSection');
  const origSetHtml = Object.getOwnPropertyDescriptor(container, 'innerHTML').set;
  Object.defineProperty(container, 'innerHTML', {
    set(val) {
      origSetHtml.call(this, val);
      const selectMatches = [...String(val).matchAll(/<select[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)];
      for (const sm of selectMatches) {
        const sel = doc.getElementById(sm[1]);
        sel.tagName = 'SELECT';
        sel.innerHTML = sm[2];
      }
      const ids = [...String(val).matchAll(/id="([^"]+)"/g)].map(m => m[1]);
      for (const id of ids) doc.getElementById(id);
    },
    get() { return this._html; }
  });

  // Wire dynamic innerHTML bindings for dictation card
  const dictCard = doc.getElementById('vocabRushDictationCard');
  const origDictSet = Object.getOwnPropertyDescriptor(dictCard, 'innerHTML').set;
  Object.defineProperty(dictCard, 'innerHTML', {
    set(val) {
      origDictSet.call(this, val);
      const ids = [...String(val).matchAll(/id="([^"]+)"/g)].map(m => m[1]);
      for (const id of ids) doc.getElementById(id);
    },
    get() { return this._html; }
  });

  context.window.VocabModule.init('vocabSection');
  return { context, elements, storageMap, doc };
}

test('Rush Mode: renders 12-word page, pagination, masking, detail drawer, and red-flag filtering', () => {
  const { context, elements, storageMap } = createRushEnv();
  const vmMod = context.window.VocabModule;

  // Enter Rush View from Home Bar
  elements.get('vocabHomeRushBar').onclick();
  assert.equal(elements.get('vocabRushFrame').style.display, 'flex');
  assert.equal(elements.get('vocabHomeFrame').style.display, 'none');

  // 15 words -> page 1 has 12, page 2 has 3
  assert.match(elements.get('vocabRushSubtitle').textContent, /第 1\/2 组 · 本页 12 词 \/ 共 15 词/);
  const listHtml1 = elements.get('vocabRushList').innerHTML;
  assert.match(listHtml1, /federal/);
  assert.match(listHtml1, /点击揭晓词义/);
  assert.ok(!listHtml1.includes('rush-speak-btn'), 'Should not render standalone speak button in rush word column');
  assert.match(listHtml1, /data-rush-action="speak" data-word="federal"/);

  // Next page
  elements.get('vocabRushNextPage').onclick();
  assert.match(elements.get('vocabRushSubtitle').textContent, /第 2\/2 组 · 本页 3 词 \/ 共 15 词/);
  elements.get('vocabRushPrevPage').onclick();

  // Cycle mask mode: hide_zh -> hide_en -> show_all
  elements.get('vocabRushMaskToggle').onclick();
  assert.equal(elements.get('vocabRushMaskToggle').textContent, '🔤 遮英文');
  assert.match(elements.get('vocabRushList').innerHTML, /点击看拼写/);
  elements.get('vocabRushMaskToggle').onclick();
  assert.equal(elements.get('vocabRushMaskToggle').textContent, '👁️ 全显示');

  // Expand detail drawer for federal
  vmMod.toggleRushRowExpand('federal');
  const expandedHtml = elements.get('vocabRushList').innerHTML;
  assert.match(expandedHtml, /构词拆解/);
  assert.match(expandedHtml, /9\+32=41/);
  assert.match(expandedHtml, /Fewer <strong>federal<\/strong> funds/);

  // Flag federal red & verify persistence + marked-only filter
  vmMod.toggleRushMark('federal');
  assert.equal(elements.get('vocabRushMarkedCount').textContent, '1');
  assert.ok(JSON.parse(storageMap.get('KAOYAN_VOCAB_RUSH_MARKED_V1')).includes('federal'));

  elements.get('vocabRushBtnFilterMarked').onclick();
  assert.match(elements.get('vocabRushSubtitle').textContent, /第 1\/1 组 · 本页 1 词 \/ 共 1 词/);
  assert.match(elements.get('vocabRushList').innerHTML, /federal/);

  // Scope select, Sort select, and PageSize select must persist chosen value across stopRushPlayback
  elements.get('vocabRushScopeSelect').value = 'due';
  elements.get('vocabRushScopeSelect').onchange();
  assert.equal(elements.get('vocabRushScopeSelect').value, 'due');
  assert.match(elements.get('vocabRushSubtitle').textContent, /共 0 词/);

  elements.get('vocabRushScopeSelect').value = 'all';
  elements.get('vocabRushScopeSelect').onchange();
  assert.equal(elements.get('vocabRushScopeSelect').value, 'all');

  elements.get('vocabRushPageSizeSelect').value = '10';
  elements.get('vocabRushPageSizeSelect').onchange();
  assert.equal(elements.get('vocabRushPageSizeSelect').value, '10');
  assert.match(elements.get('vocabRushSubtitle').textContent, /本页 10 词 \/ 共 15 词/);

  elements.get('vocabRushSortSelect').value = 'frequency';
  elements.get('vocabRushSortSelect').onchange();
  assert.equal(elements.get('vocabRushSortSelect').value, 'frequency');

  // formatZhForSpeech strips POS & (9+32=41)
  assert.equal(vmMod.formatZhForSpeech('adj. 联邦的；联邦政府的（9+32=41）；n. 联合'), '联邦的，联邦政府的');
});

test('Rush Mode: sequential playback advances, reveals, and stops cleanly on exit', async () => {
  const { context, elements } = createRushEnv();
  const vmMod = context.window.VocabModule;

  // Stub audio & TTS to fire callbacks rapidly
  const played = [];
  const spoken = [];
  vmMod.playWordAudio = (w, cb) => { played.push(w); if (cb) setTimeout(cb, 5); };
  vmMod.speakText = (t, lang, cb) => { spoken.push(t); if (cb) setTimeout(cb, 5); };

  // Set fast timing (15ms think via direct call or tiny page)
  elements.get('vocabHomeRushBar').onclick();
  elements.get('vocabRushThinkSelect').value = '1500';
  elements.get('vocabRushThinkSelect').onchange();

  // Start playback and verify immediate active state
  vmMod.startRushPlayback(0);
  assert.equal(elements.get('vocabRushBtnPlay').textContent, '⏸ 暂停带背');
  assert.equal(elements.get('vocabRushStatusBar').style.display, 'flex');
  await new Promise(r => setTimeout(r, 30));
  assert.ok(played.includes('federal'));

  // Scroll position is preserved on same-page row toggle and reset on page change
  elements.get('vocabRushList').scrollTop = 240;
  vmMod.toggleRushRowExpand('federal');
  assert.equal(elements.get('vocabRushList').scrollTop, 240);
  vmMod.changeRushPage(1);
  assert.equal(elements.get('vocabRushList').scrollTop, 0);
  vmMod.changeRushPage(0);

  // Clicking a word manually during sequential playback stops sequential playback cleanly
  vmMod.startRushPlayback(0);
  assert.equal(elements.get('vocabRushStatusBar').style.display, 'flex');
  elements.get('vocabRushList').onclick({
    target: {
      closest: () => ({
        getAttribute: k => (k === 'data-rush-action' ? 'speak' : (k === 'data-word' ? 'federal' : ''))
      })
    }
  });
  assert.equal(elements.get('vocabRushStatusBar').style.display, 'none');

  // Leaving to Home cancels playback cleanly
  elements.get('vocabRushBtnBack').onclick();
  assert.equal(elements.get('vocabRushStatusBar').style.display, 'none');
  assert.equal(elements.get('vocabHomeFrame').style.display, 'flex');
});

test('Rush Mode: shuffled page dictation validates slash-variants and auto-flags mistakes', () => {
  const { context, elements } = createRushEnv();
  const vmMod = context.window.VocabModule;
  vmMod.playWordAudio = () => {};

  // Filter to 2 words on page: jump to page 2 (3 words: word13, word14, word15) or test dictation directly
  elements.get('vocabHomeRushBar').onclick();
  elements.get('vocabRushNextPage').onclick(); // 3 words on page 2
  elements.get('vocabRushBtnDictation').onclick();

  assert.equal(elements.get('vocabRushDictationCard').style.display, 'block');
  assert.match(elements.get('vocabRushDictationCard').innerHTML, /第 1 \/ 3 词/);

  // Verify slash-variant helper
  assert.equal(vmMod.isRushSpellCorrect('analyse', 'analyze / analyse'), true);
  assert.equal(vmMod.isRushSpellCorrect('analyze', 'analyze / analyse'), true);
  assert.equal(vmMod.isRushSpellCorrect('wrongword', 'analyze / analyse'), false);

  // Skip word 1 as wrong -> should auto-flag it red
  elements.get('vocabRushDictSkipBtn').onclick();
  assert.match(elements.get('vocabRushDictationCard').innerHTML, /正确拼写/);
  assert.equal(elements.get('vocabRushMarkedCount').textContent, '1');

  // Advance through remaining 2 words with empty input
  elements.get('vocabRushDictNextBtn').onclick();
  elements.get('vocabRushDictSkipBtn').onclick();
  elements.get('vocabRushDictNextBtn').onclick();
  elements.get('vocabRushDictSkipBtn').onclick();
  elements.get('vocabRushDictNextBtn').onclick();

  assert.match(elements.get('vocabRushDictationCard').innerHTML, /本页乱序听写完成：<strong>0 \/ 3<\/strong> 正确/);
});

test('Audio Guard: interrupting Audio.play never triggers stale TTS fallback or double voice, and autoAudio only runs in study view', async () => {
  const { context, elements, storageMap } = createRushEnv();
  storageMap.set('KAOYAN_VOCAB_USER_SETTINGS_V1', JSON.stringify({ autoAudio: true }));

  const spokenTTS = [];
  const audioInstances = [];
  context.window.speechSynthesis = {
    paused: false,
    cancel() {},
    resume() {},
    speak(u) { spokenTTS.push(u.text); }
  };
  context.window.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  context.window.Audio = class MockAudio {
    constructor(src) {
      this.src = src;
      this.paused = false;
      this._rejectPlay = null;
      audioInstances.push(this);
    }
    pause() {
      this.paused = true;
      if (this._rejectPlay) {
        const rej = this._rejectPlay;
        this._rejectPlay = null;
        rej(new Error('AbortError: interrupted by pause'));
      }
    }
    play() {
      return new Promise((resolve, reject) => {
        this._rejectPlay = reject;
      });
    }
  };

  const vmMod = context.window.VocabModule;
  // 1. Entering home view with autoAudio=true must NOT play audio in background
  vmMod.loadSettings();
  vmMod.showHomeView();
  await new Promise(r => setTimeout(r, 150));
  assert.equal(audioInstances.length, 0, 'autoAudio must not fire on Home view');

  // 2. Rapidly switching playWordAudio('alpha') -> playWordAudio('beta') must NOT fall back to TTS for 'alpha'
  vmMod.playWordAudio('alpha');
  vmMod.playWordAudio('beta');
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(spokenTTS, [], 'Interrupted Audio.play must not speak stale word via TTS');

  // 3. Single failed Audio firing both onerror and play().catch only triggers TTS once
  const failing = audioInstances[1];
  failing.onerror();
  if (failing._rejectPlay) failing._rejectPlay(new Error('NetworkError'));
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(spokenTTS, ['beta']);
});

test('Rush Mode: autoNextPage toggle persists and automatically advances across pages until last page', async () => {
  const { context, elements, storageMap } = createRushEnv({ fastTimers: true });
  const vmMod = context.window.VocabModule;

  const played = [];
  vmMod.playWordAudio = (w, cb) => { played.push(w); if (cb) setTimeout(cb, 1); };
  vmMod.speakText = (t, lang, cb) => { if (cb) setTimeout(cb, 1); };

  elements.get('vocabHomeRushBar').onclick();

  // Default: autoNextPage is ON
  assert.equal(elements.get('vocabRushBtnAutoNext').textContent, '🔁 自动下组: 开');
  assert.equal(elements.get('vocabRushBtnPlay').textContent, '▶ 连续带背');

  // Start playback on page 1 (12 words); should advance automatically to page 2 (3 words: word13..word15) and finish
  elements.get('vocabRushList').scrollTop = 180;
  vmMod.startRushPlayback(10); // start near end of page 1 (idx 10, 11 -> auto next -> idx 0, 1, 2 on page 2)
  const waitUntilDone = async (timeoutMs = 2000) => {
    const start = Date.now();
    while (elements.get('vocabRushStatusBar').style.display !== 'none' && Date.now() - start < timeoutMs) {
      await new Promise(r => setTimeout(r, 15));
    }
  };
  await waitUntilDone();

  assert.match(elements.get('vocabRushSubtitle').textContent, /第 2\/2 组 · 本页 3 词 \/ 共 15 词/);
  assert.ok(played.includes('word13'), 'Should automatically play words on page 2');
  assert.ok(played.includes('word15'), 'Should finish through last word on page 2');
  assert.equal(elements.get('vocabRushList').scrollTop, 0, 'Auto advancing to next page resets list scrollTop');
  assert.equal(elements.get('vocabRushStatusBar').style.display, 'none', 'Playback stops cleanly after last page');
  assert.match(elements.get('vocabRushCompleteBar').innerHTML, /已到最后一组，全部词组带背完成/);

  // Toggle autoNextPage OFF -> persists to localStorage and stops at page 1 end without entering page 2
  elements.get('vocabRushBtnAutoNext').onclick();
  assert.equal(elements.get('vocabRushBtnAutoNext').textContent, '⏹️ 自动下组: 关');
  assert.equal(elements.get('vocabRushBtnPlay').textContent, '▶ 顺序带背本页');
  assert.equal(JSON.parse(storageMap.get('KAOYAN_VOCAB_RUSH_PREFS_V1')).autoNextPage, false);

  played.length = 0;
  vmMod.changeRushPage(0);
  vmMod.startRushPlayback(11); // last word on page 1
  await waitUntilDone();

  assert.match(elements.get('vocabRushSubtitle').textContent, /第 1\/2 组/);
  assert.equal(elements.get('vocabRushStatusBar').style.display, 'none', 'Stops cleanly at end of page 1 when autoNextPage is OFF');
  assert.ok(!played.includes('word13'), 'Should not advance to page 2 when autoNextPage is OFF');
  assert.match(elements.get('vocabRushCompleteBar').innerHTML, /本页 12 词带背完成/);
});


