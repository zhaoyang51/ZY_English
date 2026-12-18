const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function setupEn2KeyEnv() {
  const storageMap = new Map();
  const localStorageMock = {
    getItem: k => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: k => storageMap.delete(k),
    clear: () => storageMap.clear()
  };

  const elements = new Map();
  const makeEl = (id, tag = 'div') => {
    const inferredTag = (id && id.endsWith('Select')) ? 'SELECT' : tag.toUpperCase();
    const el = {
      id,
      tagName: inferredTag,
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
        if (this.tagName === 'SELECT') {
          const matches = [...this._html.matchAll(/<option\s+value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/g)];
          this.options = matches.map(m => ({ value: m[1], textContent: m[2] }));
        }
      },
      get innerHTML() { return this._html; },
      addEventListener() {},
      removeEventListener() {},
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] || ''; },
      appendChild(c) { this.children.push(c); return c; },
      querySelector(sel) {
        if (sel.startsWith('#')) return elements.get(sel.slice(1)) || null;
        return null;
      },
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
    addEventListener() {},
    dispatchEvent() {},
    NANXIAO_SUSHUA_VOCAB: [],
    KAOYAN_VOCAB_RELATIONS: {}
  };

  eval(fs.readFileSync(path.join(root, 'js/storage.js'), 'utf8'));
  eval(fs.readFileSync(path.join(root, 'js/data_loader.js'), 'utf8'));
  eval(fs.readFileSync(path.join(root, 'data/vocab_en2_2020_2026_key.js'), 'utf8'));
  eval(fs.readFileSync(path.join(root, 'js/vocab.js'), 'utf8'));

  global.window.VocabModule.init('vocabSection');
  return { elements, storageMap };
}

test('2020-2026 En2 Key Dataset: exactly 350 curated words with per-sense Reading & Part B provenance', () => {
  const win = {};
  const fn = new Function('window', fs.readFileSync(path.join(root, 'data/vocab_en2_2020_2026_key.js'), 'utf8'));
  fn(win);

  const list = win.EN2_2020_2026_KEY_VOCAB;
  assert.ok(Array.isArray(list), 'Dataset must be an array');
  assert.strictEqual(list.length, 350, 'Wordbook must contain strictly 350 curated words');

  const seenWords = new Set();
  const validPosRe = /^(adj|adv|v|n|prep|conj|pron|num|det|int)\.$/;
  const junkRe = /(?:下面结构|永久性军事设施|幻灯片|透明正片|船的载重量|避孕|保护费|干扰选项)/;
  let qHitCount = 0;
  let polyCount = 0;
  for (const item of list) {
    assert.ok(item.word && typeof item.word === 'string', 'Every entry must have a word');
    const lw = item.word.toLowerCase();
    assert.strictEqual(seenWords.has(lw), false, `Duplicate word found: ${lw}`);
    seenWords.add(lw);

    assert.ok(item.meaning && item.meaning.trim().length > 0, `${item.word} missing meaning`);
    assert.ok(item.sentence && item.sentence.trim().length > 0, `${item.word} missing sentence`);
    assert.ok(item.sentenceZh && item.sentenceZh.trim().length > 0, `${item.word} missing Chinese sentence translation`);
    assert.ok(/202[0-6]/.test(item.provenance || ''), `${item.word} provenance must reference 2020-2026: ${item.provenance}`);
    assert.ok(Array.isArray(item.examUses) && item.examUses.length >= 1, `${item.word} must have examUses`);

    const seenMeaningHeaders = new Set();
    const seenNormSents = new Set();
    for (const u of item.examUses) {
      assert.ok(u.pos && validPosRe.test(u.pos), `${item.word} examUse must have clean single POS, got: ${u.pos}`);
      assert.ok(u.posMeaning && u.posMeaning.trim().length > 0, `${item.word} examUse missing posMeaning`);
      assert.strictEqual(/^[a-z]+\./i.test(u.posMeaning), false, `${item.word} posMeaning must not leak leading POS: ${u.posMeaning}`);
      assert.strictEqual(/\b(v|n|adj|adv)\.\s/.test(u.posMeaning), false, `${item.word} posMeaning must not embed POS: ${u.posMeaning}`);
      assert.strictEqual(junkRe.test(u.posMeaning), false, `${item.word} posMeaning must not contain junk gloss: ${u.posMeaning}`);
      assert.ok(u.posMeaning.length <= 28, `${item.word} posMeaning too bloated (${u.posMeaning.length}): ${u.posMeaning}`);
      const headerKey = `${u.pos || ''}::${u.posMeaning}`;
      assert.strictEqual(seenMeaningHeaders.has(headerKey), false, `${item.word} has duplicate sense header: ${headerKey}`);
      seenMeaningHeaders.add(headerKey);
      assert.ok(u.sentence && u.translation && /202[0-6]/.test(u.provenance), `${item.word} examUse must carry 2020-2026 sentence + translation`);
      assert.ok(/阅读|新题型/.test(u.provenance), `${item.word} provenance must come from Reading or Part B: ${u.provenance}`);
      assert.ok(Array.isArray(u.sentences) && u.sentences.length >= 1, `${item.word} examUse must include sentences[]`);
      for (const s of u.sentences) {
        assert.ok(s.sentence && s.translation && /202[0-6]/.test(s.provenance), `${item.word} all sub-sentences must carry 2020-2026 sentence + translation`);
        assert.strictEqual(s.sentence.includes('…'), false, `${item.word} must not be bluntly truncated with ellipsis: ${s.sentence}`);
        if (item.word !== 'capacity') {
          assert.strictEqual(s.translation.includes('……'), false, `${item.word} translation must not be bluntly truncated: ${s.translation}`);
        }
        const openParens = (s.sentence.match(/\(/g) || []).length;
        const closeParens = (s.sentence.match(/\)/g) || []).length;
        assert.strictEqual(openParens, closeParens, `${item.word} sentence has unbalanced parentheses: ${s.sentence}`);
        assert.ok(s.sentence.length <= 400, `${item.word} example sentence too long (${s.sentence.length}): ${s.sentence}`);
        const norm = s.sentence.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 60);
        assert.strictEqual(seenNormSents.has(norm), false, `${item.word} has duplicate identical sentence: ${s.provenance}`);
        seenNormSents.add(norm);
      }
    }

    assert.strictEqual(JSON.stringify(item).includes('整理中'), false, `${item.word} must not contain placeholder text`);
    if (item.examHits > 0) qHitCount++;
    if (item.examUses.length >= 2) polyCount++;
  }

  // Spot-check corrected meanings
  const byWord = new Map(list.map(x => [x.word, x]));
  assert.ok(byWord.get('dismiss').meaning.includes('不予理会'), 'dismiss must carry dismiss-as meaning');
  assert.ok(byWord.get('turn').meaning.includes('turn to'), 'turn must carry turn-to meaning');
  assert.ok(byWord.get('stand').meaning.includes('stand out'), 'stand must carry stand-out meaning');
  assert.strictEqual(byWord.get('boost').examUses.length, 1, 'boost duplicate senses must be deduplicated');
  assert.strictEqual(byWord.get('threshold').examUses.length, 1, 'threshold duplicate senses must be deduplicated');
  assert.strictEqual(byWord.get('transparency').meaning.includes('幻灯片'), false, 'transparency must not carry slide gloss');
  assert.strictEqual(byWord.get('infrastructure').meaning.includes('下面结构'), false, 'infrastructure must not carry bad gloss');

  for (const y of ['2020', '2021', '2022', '2023', '2024', '2025', '2026']) {
    assert.ok(list.some(x => JSON.stringify(x).includes(`${y} ·`)), `Dataset must include authentic ${y} exam citations`);
  }
  assert.ok(polyCount >= 60, `Expected >= 60 polysemous words with distinct per-sense citations, got ${polyCount}`);
  assert.ok(qHitCount >= 300, `Expected >= 300 words hitting Reading stems/options or Part B options, got ${qHitCount}`);
});

test('2020-2026 En2 Key Wordbook: integrates into VocabModule, auto-expands per-sense provenance sentences, and supports filters & lookup', () => {
  const { elements } = setupEn2KeyEnv();
  const vm = global.window.VocabModule;

  // 1. Source dropdown & DataLoader expose new wordbook
  const srcSelect = elements.get('vocabSourceSelect');
  assert.ok(elements.get('vocabSection').innerHTML.includes('value="en2_2020_2026_key"'), 'Source dropdown HTML must include en2_2020_2026_key');
  assert.strictEqual(typeof global.window.DataLoader.loadVocabEn2Key2020_2026, 'function', 'DataLoader must expose loadVocabEn2Key2020_2026');

  // 2. Category tier counts match dataset strictly
  const tierOpts = vm.getPrimaryTierOptions('en2_2020_2026_key');
  assert.ok(Array.isArray(tierOpts) && tierOpts.length === 4, 'Should expose 4 curated tier categories');
  const sumTierCounts = tierOpts.reduce((s, o) => s + o.count, 0);
  assert.strictEqual(sumTierCounts, 350, 'Category tier counts must sum to 350');

  const actualCatCounts = new Map();
  for (const item of global.window.EN2_2020_2026_KEY_VOCAB) {
    actualCatCounts.set(item.category, (actualCatCounts.get(item.category) || 0) + 1);
  }
  for (const opt of tierOpts) {
    assert.strictEqual(actualCatCounts.get(opt.value), opt.count, `Mismatch for tier ${opt.value}`);
  }

  // 3. Switch to en2_2020_2026_key -> Home Learn = 350
  srcSelect.value = 'en2_2020_2026_key';
  srcSelect.onchange();
  assert.strictEqual(elements.get('vocabHomeCountLearn').textContent, '350');
  assert.ok(elements.get('vocabHomeDictName').textContent.includes('2020-2026英二真题关键词'));

  // 4. Enter Study on a polysemous word (e.g. decline / measure) -> provenance sentences default collapsed, ready to expand
  vm.showStudyView('new');
  const measureItem = global.window.EN2_2020_2026_KEY_VOCAB.find(x => x.word === 'measure');
  assert.ok(measureItem && measureItem.examUses.length >= 2, 'measure must appear with 2+ distinct senses');
  vm.flipCard(true);
  const defHtml = elements.get('vocabMomoDefinitions').innerHTML;
  assert.strictEqual(defHtml.includes('momo-acc-item is-expanded'), false, 'Provenance sentence drawer must default to collapsed');
  assert.ok(defHtml.includes('<div class="momo-acc-body" style="display:none">'), 'Accordion body must default to hidden');
  assert.ok(defHtml.includes('momo-acc-prov') && /202[0-6]/.test(defHtml), 'Revealed meaning card must carry 2020-2026 provenance');
  assert.ok(defHtml.includes('全部展开'), 'Toggle button should offer expand-all by default');

  // 5. Quick Lookup also indexes the 350-word dataset
  const sampleWord = global.window.EN2_2020_2026_KEY_VOCAB[0].word;
  const lookup = vm.searchLookupEntries(sampleWord, 5);
  assert.ok(lookup.exactEntry && /202[0-6]/.test(lookup.exactEntry.provenance), 'Quick Lookup must index 2020-2026 provenance');
});
