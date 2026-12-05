const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function createMockEnv() {
  const storageMap = new Map();
  const elements = new Map();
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
      appendChild(c) { this.children.push(c); if (c.tagName === 'OPTION') this.options.push(c); return c; }
    };
    if (id) elements.set(id, el);
    return el;
  };

  const scripts = [];
  const doc = {
    body: createEl('body'),
    head: { appendChild: s => scripts.push(s) },
    currentScript: { src: 'https://example.test/ZY_English/js/data_loader.js?v=1' },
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
    setTimeout,
    clearTimeout,
    console,
    CustomEvent: class CustomEvent { constructor(type, detail) { this.type = type; this.detail = detail; } }
  });
  context.window = context;
  context.window.document = doc;
  context.window.localStorage = context.localStorage;
  context.window.addEventListener = () => {};
  context.window.dispatchEvent = () => {};
  context.window.StorageModule = {
    getVocabBook: () => [],
    isBookmarked: () => false,
    isWordBookmarked: () => false
  };

  vm.runInContext(read('data/manifest.js'), context);
  vm.runInContext(read('js/data_loader.js'), context);
  vm.runInContext(read('data/vocab_phonetics.js'), context);
  vm.runInContext(read('js/vocab.js'), context);

  return { context, elements, scripts, doc };
}

test('DataLoader.loadVocabEn2Cet6 loads on demand and deduplicates concurrent calls', async () => {
  const { context, scripts } = createMockEnv();
  const p1 = context.window.DataLoader.loadVocabEn2Cet6();
  const p2 = context.window.DataLoader.loadVocabEn2Cet6();
  assert.equal(p1, p2);
  assert.equal(scripts.length, 1);
  assert.match(scripts[0].src, /data\/vocab_en2_cet6\.js\?v=20261205_v1/);

  vm.runInContext(read('data/vocab_en2_cet6.js'), context);
  scripts[0].onload();
  assert.equal(await p1, true);
  assert.equal(context.window.EN2_CET6_VOCAB.length, 4848);
});

test('VocabModule integrates 英二+六级 deck with tier filtering, card rendering, and variant highlighting', async () => {
  const { context, elements, scripts } = createMockEnv();
  const container = elements.get('vocabSection') || (() => {
    const el = context.document.getElementById('vocabSection');
    return el;
  })();

  // Parse rendered HTML controls cleanly so getElementById finds sourceSelect, etc.
  const origSetHtml = Object.getOwnPropertyDescriptor(container, 'innerHTML').set;
  Object.defineProperty(container, 'innerHTML', {
    set(val) {
      origSetHtml.call(this, val);
      const selectMatches = [...String(val).matchAll(/<select[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)];
      for (const sm of selectMatches) {
        const sel = context.document.getElementById(sm[1]);
        sel.tagName = 'SELECT';
        sel.innerHTML = sm[2];
      }
      const ids = [...String(val).matchAll(/id="([^"]+)"/g)].map(m => m[1]);
      for (const id of ids) {
        context.document.getElementById(id);
      }
    },
    get() { return this._html; }
  });

  context.window.KAOYAN_VOCAB_RELATIONS = {};
  context.window.NANXIAO_SUSHUA_VOCAB = [{ word: 'will', freq: 209, category: '核心高频 (20次以上)', subbook: '考频 209 次', meaning: 'modal. 将' }];
  context.window.VocabModule.init('vocabSection');

  const sourceSelect = elements.get('vocabSourceSelect');
  const en2Cet6Opt = sourceSelect.options.find(o => o.value === 'en2_cet6');
  assert.ok(en2Cet6Opt, 'vocabSourceSelect must include en2_cet6 option');
  assert.match(en2Cet6Opt.textContent, /英二\+六级（六级考频\+英二考频/);

  // Switch source to en2_cet6 -> triggers DataLoader.loadVocabEn2Cet6
  sourceSelect.value = 'en2_cet6';
  sourceSelect.onchange();
  const en2Script = scripts.find(s => s.src && s.src.includes('vocab_en2_cet6.js'));
  assert.ok(en2Script, 'Switching to en2_cet6 must request vocab_en2_cet6.js');
  vm.runInContext(read('data/vocab_en2_cet6.js'), context);
  en2Script.onload();
  await new Promise(r => setTimeout(r, 20));

  assert.match(elements.get('vocabHomeDictName').textContent, /英二\+六级（六级考频\+英二考频）/);
  assert.equal(elements.get('vocabCurrentListCount').textContent, '4848');

  const tiers = context.window.VocabModule.getPrimaryTierOptions('en2_cet6');
  assert.equal(tiers.reduce((s, t) => s + t.count, 0), 4848);

  // Study federal (rank 1, freq 41, with morphology + 推导 + examUses)
  context.window.VocabModule.showStudyView('new');
  context.window.VocabModule.flipCard(true);
  assert.equal(elements.get('vocabMomoWord').textContent, 'federal');
  assert.equal(elements.get('vocabMomoFreqBadge').textContent, '考频 41次');
  const defsHtml = elements.get('vocabMomoDefinitions').innerHTML;
  assert.match(defsHtml, /构词拆解/);
  assert.match(defsHtml, /构词：feder/);
  assert.match(defsHtml, /推导：feder/);
  assert.match(defsHtml, /9\+32=41/);

  // Check slash-variant word: analyze / analyse
  const all = context.window.EN2_CET6_VOCAB;
  const analyzeEntry = all.find(x => x.word === 'analyze / analyse');
  assert.ok(analyzeEntry);
  const norm = context.window.VocabModule.getNormalizedExamUses(analyzeEntry);
  assert.match(norm[0].highlightedEn, /<strong>analyze<\/strong>/i);
  const ph = context.window.VocabModule.getWordPhonetic('analyze / analyse');
  assert.ok(ph.us || ph.uk, 'Should resolve phonetic for slash-separated spelling variant');

  // Check freq 0 entry (zoology) shows 考频 0次 rather than falling back to 1
  const zoo = all.find(x => x.word === 'zoology');
  assert.equal(context.window.VocabModule.getWordFrequency(zoo.word, zoo).text, '考频 0次');

  // Check empty-sense entry (absurdly) displays graceful fallback
  const absIdx = all.findIndex(x => x.word === 'absurdly');
  assert.ok(absIdx >= 0);
  elements.get('vocabSearchInput').value = 'absurdly';
  elements.get('vocabSearchInput').oninput();
  await new Promise(r => setTimeout(r, 250));
  context.window.VocabModule.flipCard(true);
  assert.equal(elements.get('vocabMomoWord').textContent, 'absurdly');
  assert.match(elements.get('vocabMomoDefinitions').innerHTML, /原词表暂无释义与例句记录/);
});
