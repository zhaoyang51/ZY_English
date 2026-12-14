const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function setupQuickLookupEnv() {
  const storageMap = new Map();
  const localStorageMock = {
    getItem: k => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: k => storageMap.delete(k),
    clear: () => storageMap.clear()
  };

  const listeners = {};
  const containerListeners = {};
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
      scrollTop: 0,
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
      },
      get innerHTML() { return this._html; },
      addEventListener(type, fn) {
        if (id === 'vocabSection') {
          containerListeners[type] = containerListeners[type] || [];
          containerListeners[type].push(fn);
        }
      },
      removeEventListener() {},
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] || ''; },
      appendChild(c) { this.children.push(c); return c; },
      focus() { this._focused = true; },
      blur() { this._focused = false; },
      select() {},
      closest() { return null; },
      querySelector() { return null; },
      querySelectorAll() { return []; }
    };
    elements.set(id, el);
    return el;
  };

  makeEl('vocabSection');
  const bodyEl = makeEl('body', 'body');
  bodyEl.classList.add('mode-vocab');

  global.localStorage = localStorageMock;
  global.document = {
    body: bodyEl,
    getElementById: (id) => elements.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => makeEl(`anon_${Math.random().toString(36).slice(2)}`, tag)
  };
  global.window = {
    localStorage: localStorageMock,
    addEventListener(type, fn) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(fn);
    },
    dispatchEvent() {},
    NANXIAO_SUSHUA_VOCAB: [
      { rank: 1, word: 'study', freq: 38, category: '核心高频 (20次以上)', morphology: 'stud + y', meaning: 'v./n. 学习；研究；书房', sentence: 'They study the impact closely.', sentenceZh: '他们仔细研究其影响。', provenance: '2020 Text 1' },
      { rank: 2, word: 'sturdy', freq: 3, category: '低频速刷 (2-4次)', morphology: '', meaning: 'adj. 结实的；坚定的', sentence: '', sentenceZh: '', provenance: '' }
    ],
    KAOYAN_VOCAB_DICT: {
      study: { pos: 'v./n.', def: '学习；研究；调查', full: '学习；研究' },
      good: { pos: 'adj.', def: '好的；优秀的；善意的', full: '好的' },
      child: { pos: 'n.', def: '儿童；小孩', full: '儿童' },
      amplify: { pos: 'v.', def: '放大；增强；详述', full: '放大；增强' },
      persistence: { pos: 'n.', def: '坚持；持续；固执', full: '坚持；持续' }
    },
    KAOYAN_VOCAB_BANK: [
      [2018, 'Text 2', [['stupefy', 'v. 使惊愕；使麻木']]]
    ],
    KAOYAN_VOCAB_PHONETICS: {
      study: { uk: '/ˈstʌdi/', us: '/ˈstʌdi/' },
      good: { uk: '/ɡʊd/', us: '/ɡʊd/' }
    }
  };

  eval(fs.readFileSync(path.join(root, 'js/storage.js'), 'utf8'));
  eval(fs.readFileSync(path.join(root, 'js/vocab.js'), 'utf8'));
  global.window.VocabModule.init('vocabSection');

  return { elements, listeners, containerListeners, storageMap };
}

test('Quick Lookup: static HTML & CSS contracts exist across Home and Study views', () => {
  const vocabJs = fs.readFileSync(path.join(root, 'js/vocab.js'), 'utf8');
  const vocabCss = fs.readFileSync(path.join(root, 'css/vocab.css'), 'utf8');

  assert.ok(vocabJs.includes('id="vocabHomeLookupPill"'), 'Home view must include pull-down / click lookup pill');
  assert.ok(vocabJs.includes('id="vocabMomoBtnLookup"'), 'Study view topbar must include lookup button');
  assert.ok(vocabJs.includes('id="vocabPullLookupHint"'), 'Must include pull-down floating indicator');
  assert.ok(vocabJs.includes('id="vocabQuickLookupModal"'), 'Must include slide-down lookup modal');
  assert.ok(vocabJs.includes('id="vocabLookupInput"'), 'Must include lookup search input');
  assert.ok(vocabCss.includes('overscroll-behavior-y: contain'), 'CSS must prevent browser pull-to-refresh conflict');
  assert.ok(vocabCss.includes('.vocab-lookup-panel'), 'CSS must define .vocab-lookup-panel');
});

test('Quick Lookup: searches exact words, lemmatized inflections, frequency-ranked prefixes, and Chinese meanings', () => {
  setupQuickLookupEnv();
  const vm = global.window.VocabModule;

  // 1. Exact match merges Kaoyan wordbook metadata + offline dict
  const exactRes = vm.searchLookupEntries('study', 20);
  assert.ok(exactRes.exactEntry, 'Exact match for study should exist');
  assert.strictEqual(exactRes.exactEntry.freq, 38);
  assert.ok(exactRes.exactEntry.meaning.includes('学习'));
  assert.ok(exactRes.exactEntry.morphology.includes('stud + y'));

  // 2. Morphological lemmatization resolves inflections
  const studied = vm.searchLookupEntries('studied', 10);
  assert.strictEqual(studied.exactEntry?.word, 'study');
  assert.strictEqual(studied.matchedFrom, 'studied');

  const better = vm.searchLookupEntries('better', 10);
  assert.strictEqual(better.exactEntry?.word, 'good');

  const children = vm.searchLookupEntries('children', 10);
  assert.strictEqual(children.exactEntry?.word, 'child');

  const amplifying = vm.searchLookupEntries('amplifying', 10);
  assert.strictEqual(amplifying.exactEntry?.word, 'amplify');

  // 3. Prefix search ranks higher-frequency Kaoyan word above lower-frequency ones
  const prefixRes = vm.searchLookupEntries('stu', 10);
  assert.strictEqual(prefixRes.items[0].entry.word, 'study');
  assert.ok(prefixRes.items.some(x => x.entry.word === 'sturdy'));
  assert.ok(prefixRes.items.some(x => x.entry.word === 'stupefy'));

  // 4. Chinese meaning search finds matching English entry
  const zhRes = vm.searchLookupEntries('坚持', 10);
  assert.ok(zhRes.items.some(x => x.entry.word === 'persistence'));
});

test('Quick Lookup: open/close, pull-down gesture, recent history persistence & Escape handling', () => {
  const { elements, listeners, containerListeners } = setupQuickLookupEnv();
  const vm = global.window.VocabModule;
  const modal = elements.get('vocabQuickLookupModal');
  const input = elements.get('vocabLookupInput');
  const body = elements.get('vocabLookupBody');

  // 1. Open and close modal
  vm.openQuickLookup('study');
  assert.strictEqual(modal.classList.contains('is-open'), true, 'Lookup modal must open');
  assert.strictEqual(input.value, 'study', 'openQuickLookup(initialQuery) should populate input');
  assert.ok(body.innerHTML.includes('vocab-lookup-detail-card'), 'Opening with exact word renders detail card');
  assert.ok(body.innerHTML.includes('2020 Text 1'), 'Detail card includes provenance');

  // 2. Escape closes lookup modal first
  let escPrevented = false;
  for (const fn of (listeners.keydown || [])) {
    fn({ key: 'Escape', target: { tagName: 'DIV' }, preventDefault: () => { escPrevented = true; } });
  }
  assert.strictEqual(escPrevented, true);
  assert.strictEqual(modal.classList.contains('is-open'), false, 'Escape must close lookup modal');

  // 3. Pull-down touch gesture > 64px opens lookup modal
  const startFn = (containerListeners.touchstart || [])[0];
  const moveFn = (containerListeners.touchmove || [])[0];
  const endFn = (containerListeners.touchend || [])[0];
  assert.ok(startFn && moveFn && endFn, 'Touch handlers must be attached to #vocabSection');

  startFn({ touches: [{ clientX: 120, clientY: 80 }], target: elements.get('vocabSection') });
  moveFn({ touches: [{ clientX: 122, clientY: 165 }], cancelable: true, preventDefault: () => {}, target: elements.get('vocabSection') });
  assert.ok(elements.get('vocabPullLookupHint').classList.contains('is-ready'), 'Hint becomes ready beyond threshold');
  endFn();
  assert.strictEqual(modal.classList.contains('is-open'), true, 'Releasing pull-down beyond threshold opens lookup');

  // 4. Recent history save & clear
  vm.addLookupHistory('study');
  vm.addLookupHistory('amplify');
  assert.deepStrictEqual(vm.getLookupHistory(), ['amplify', 'study']);
  vm.renderLookupResults('');
  assert.ok(body.innerHTML.includes('最近查词'), 'Empty query renders recent lookup chips');
  vm.clearLookupHistory();
  assert.deepStrictEqual(vm.getLookupHistory(), []);
});
