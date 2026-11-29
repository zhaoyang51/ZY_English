const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

function setupEnv() {
  const elements = new Map();
  function makeEl(id) {
    const el = {
      id,
      innerHTML: '',
      textContent: '',
      value: '',
      style: {},
      dataset: {},
      attributes: {},
      classList: {
        _classes: new Set(),
        add(c) { this._classes.add(c); },
        remove(c) { this._classes.delete(c); },
        toggle(c, v) { if (v !== undefined) { if (v) this._classes.add(c); else this._classes.delete(c); } else { if (this._classes.has(c)) this._classes.delete(c); else this._classes.add(c); } },
        contains(c) { return this._classes.has(c); }
      },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k]; },
      addEventListener() {},
      querySelectorAll() { return []; },
      querySelector(sel) {
        if (sel.startsWith('#')) {
          const key = sel.slice(1);
          if (!elements.has(key)) makeEl(key);
          return elements.get(key);
        }
        return null;
      },
      scrollTop: 0
    };
    elements.set(id, el);
    return el;
  }

  const document = {
    getElementById(id) {
      if (!elements.has(id)) makeEl(id);
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    documentElement: { style: { setProperty() {} } },
    body: {
      style: { setProperty() {} },
      classList: { _classes: new Set(), add() {}, remove() {}, toggle() {}, contains() { return false; } }
    },
    createElement() { return makeEl('created_' + Math.random()); }
  };

  const context = vm.createContext({
    window: {},
    document,
    localStorage: {
      _data: {},
      getItem(k) { return Object.prototype.hasOwnProperty.call(this._data, k) ? this._data[k] : null; },
      setItem(k, v) { this._data[k] = String(v); },
      removeItem(k) { delete this._data[k]; }
    },
    console: { log() {}, warn() {}, error() {} },
    setTimeout: (fn) => setTimeout(fn, 0),
    clearTimeout: () => {},
    navigator: { clipboard: { writeText: () => Promise.resolve() } }
  });
  context.window.window = context.window;
  context.window.document = document;
  context.window.localStorage = context.localStorage;
  context.window.AppState = { examType: 'en2', year: 2025 };

  vm.runInContext(read('data/writing_prompts.js'), context);
  vm.runInContext(read('data/writing_small_system_data.js'), context);
  vm.runInContext(read('js/writing_small_system.js'), context);
  vm.runInContext(read('js/writing.js'), context);

  return { context, document, makeEl };
}

test('WRITING_SMALL_SYSTEM_DATA contains complete bookends, en1/en2 body routines, 6 storylines, and formal genres', () => {
  const { context } = setupEnv();
  const d = context.window.WRITING_SMALL_SYSTEM_DATA;
  assert.ok(d, 'WRITING_SMALL_SYSTEM_DATA must be defined');
  assert.ok(d.attribution.includes('Camellia') && d.attribution.includes('南萧极简考研团队'));

  assert.strictEqual(d.bookends.salutations.length, 4);
  assert.strictEqual(d.bookends.p1.patterns.length, 4);
  assert.strictEqual(d.bookends.p1.purposeChunks.length, 6);
  assert.strictEqual(d.bookends.p3.rows.length, 4);

  // Verify English 1 vs English 2 rank ordering
  assert.strictEqual(d.bodyByExam.en1.routines.length, 4);
  assert.strictEqual(d.bodyByExam.en2.routines.length, 4);
  assert.strictEqual(d.bodyByExam.en1.ranks[0].routine, '套路一：策划活动');
  assert.strictEqual(d.bodyByExam.en2.ranks[0].routine, '套路一：表心意与谈近况等情感类');

  // Verify 6 storylines per exam
  assert.strictEqual(d.corpusByExam.en1.order.length, 6);
  assert.strictEqual(d.corpusByExam.en2.order.length, 6);
  assert.strictEqual(d.corpusByExam.en1.order[0], 'sages');
  assert.strictEqual(d.corpusByExam.en2.order[0], 'foodLetters');

  // Verify formal genres
  assert.ok(d.formalGenres.notice.en.length >= 6);
  assert.strictEqual(d.formalGenres.officialLetters.length, 3);
  assert.ok(d.formalGenres.minutes.en.some(line => line.includes('Minutes of the Meeting on')));
});

test('WritingSmallSystemModule renders all 4 tabs cleanly, strips color markup, and mounts via WritingModule', () => {
  const { context, makeEl } = setupEnv();
  const mod = context.window.WritingSmallSystemModule;
  const host = makeEl('smPanelHost');
  const container = makeEl('smallSystemContainer');

  mod.mount(container);
  assert.ok(container.innerHTML.includes('2.1 首尾段与格式'));
  assert.ok(container.innerHTML.includes('2.2 第二段四大套路'));
  assert.ok(container.innerHTML.includes('6条故事线万能语料'));
  assert.ok(container.innerHTML.includes('告示·公文·纪要（选背）'));

  // Test markup rendering & stripping
  assert.strictEqual(mod.stripMarkup('{k:Dear }{r:Jack}{k:,}'), 'Dear Jack,');
  const formatted = mod.formatMarkup('{k:Dear }{b:Professor }{r:Smith}{k:,}');
  assert.ok(formatted.includes('<strong class="sm-k">Dear </strong>'));
  assert.ok(formatted.includes('<strong class="sm-b">Professor </strong>'));
  assert.ok(formatted.includes('<strong class="sm-r">Smith</strong>'));

  // Render each tab and verify content
  mod.activeTab = 'sm_bookends';
  mod.renderActiveTab();
  assert.ok(host.innerHTML.includes('一、称呼与落款格式'));
  assert.ok(host.innerHTML.includes('二、第一段（首段）模板与常用目的词块'));
  assert.ok(host.innerHTML.includes('三、第三段（尾段）模板'));

  mod.activeTab = 'sm_body';
  mod.examType = 'en2';
  mod.renderActiveTab();
  assert.ok(host.innerHTML.includes('2.2.2 考研英语（二）给朋友写信 · 第二段'));
  mod.examType = 'en1';
  mod.renderActiveTab();
  assert.ok(host.innerHTML.includes('2.2.1 考研英语（一）给朋友写信 · 第二段'));

  mod.activeTab = 'sm_corpus';
  mod.renderActiveTab();
  assert.ok(host.innerHTML.includes('先贤汇报与日常备战'));
  assert.ok(host.innerHTML.includes('sm-copy-chip'));

  mod.activeTab = 'sm_formal';
  mod.renderActiveTab();
  assert.ok(host.innerHTML.includes('Notice'));
  assert.ok(host.innerHTML.includes('1. 投诉信'));
  assert.ok(host.innerHTML.includes('2. 申请信'));
  assert.ok(host.innerHTML.includes('3. 辞职信'));
  assert.ok(host.innerHTML.includes('Minutes of the Meeting on'));

  // Verify WritingModule exposes small_system system switch
  const wm = context.window.WritingModule;
  const writingSection = makeEl('writingSection');
  wm.init('writingSection', 2025);
  assert.ok(writingSection.innerHTML.includes('data-system="small_system"'));
  assert.ok(writingSection.innerHTML.includes('小作文套路与语料'));
  wm.switchSystem('small_system');
  assert.strictEqual(wm.activeSystem, 'small_system');
});
