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

test('Click-to-reveal Chinese translations cover all bookends, body routines, and storylines without button clutter', () => {
  const { context, makeEl } = setupEnv();
  const d = context.window.WRITING_SMALL_SYSTEM_DATA;
  const mod = context.window.WritingSmallSystemModule;
  const host = makeEl('smPanelHost');
  const container = makeEl('smallSystemContainer');

  // Every bookend item must have Chinese translation
  d.bookends.salutations.forEach((s, i) => {
    assert.ok(s.salutationCn, `salutation[${i}] must have salutationCn`);
    assert.ok(s.closingCn, `salutation[${i}] must have closingCn`);
  });
  assert.ok(d.bookends.p1.examples.fast.cn && d.bookends.p1.examples.advanced.cn);
  d.bookends.p1.patterns.forEach((p, i) => {
    assert.ok(p.fastCn && p.advancedCn, `p1.patterns[${i}] must have fastCn & advancedCn`);
  });
  d.bookends.p1.purposeChunks.forEach((c, i) => {
    assert.ok(c.exprCn, `p1.purposeChunks[${i}] must have exprCn`);
  });
  assert.ok(d.bookends.p3.examples.fast.cn && d.bookends.p3.examples.advanced.cn);
  d.bookends.p3.rows.forEach((r, i) => {
    assert.ok(r.fastCn && r.advancedCn, `p3.rows[${i}] must have fastCn & advancedCn`);
  });

  // Every body routine item in en1 & en2 must have Chinese translation
  for (const examKey of ['en1', 'en2']) {
    for (const routine of d.bodyByExam[examKey].routines) {
      assert.ok(routine.examples.fast.cn && routine.examples.advanced.cn, `${examKey} ${routine.id} examples must have cn`);
      routine.rows.forEach((row, i) => {
        if (row.fast) assert.ok(row.fastCn, `${examKey} ${routine.id} row[${i}] must have fastCn`);
        if (row.advanced) assert.ok(row.advancedCn, `${examKey} ${routine.id} row[${i}] must have advancedCn`);
      });
    }
  }

  // Every storyline cell (except highlight === '无') must have Chinese translation
  for (const [k, s] of Object.entries(d.storylines)) {
    assert.ok(s.objectCn && s.actionsCn && s.benefitCn, `storyline ${k} must have objectCn/actionsCn/benefitCn`);
    if (s.highlight !== '无') {
      assert.ok(s.highlightCn, `storyline ${k} must have highlightCn`);
    }
  }

  // Verify default hidden state, no '译' button clutter, and toggleCnKey / showAllCn behavior
  mod.mount(container);
  mod.showAllCn = false;
  mod.toggledCnKeys.clear();
  mod.activeTab = 'sm_bookends';
  mod.renderActiveTab();
  assert.ok(host.innerHTML.includes('id="smAllCnToggle"'), 'Must render 全部译文 switch');
  assert.ok(host.innerHTML.includes('class="sm-inline-cn" hidden'), 'Inline Chinese must default to hidden');
  assert.ok(!host.innerHTML.includes('>译<'), 'Must NOT render standalone 译 icon button');

  assert.strictEqual(mod.isCnOpen('bk_p1_f_0'), false);
  const fakeCnBox = { hidden: true };
  const fakeCell = {
    attributes: {},
    setAttribute(k, v) { this.attributes[k] = v; },
    classList: { _s: new Set(), toggle(c, v) { if (v) this._s.add(c); else this._s.delete(c); } },
    querySelector(sel) { return sel === '.sm-inline-cn' ? fakeCnBox : null; }
  };
  mod.toggleCnKey('bk_p1_f_0', fakeCell);
  assert.strictEqual(mod.isCnOpen('bk_p1_f_0'), true);
  assert.strictEqual(fakeCnBox.hidden, false);
  assert.strictEqual(fakeCell.attributes['aria-expanded'], 'true');

  mod.toggleCnKey('bk_p1_f_0', fakeCell);
  assert.strictEqual(mod.isCnOpen('bk_p1_f_0'), false);
  assert.strictEqual(fakeCnBox.hidden, true);
  assert.strictEqual(fakeCell.attributes['aria-expanded'], 'false');

  // Verify showAllCn = true expands all inline Chinese
  mod.showAllCn = true;
  mod.toggledCnKeys.clear();
  mod.renderActiveTab();
  assert.ok(!host.innerHTML.includes('class="sm-inline-cn" hidden'), 'When showAllCn=true, inline Chinese blocks must be visible');

  // Verify corpus tab preserves 挑选 button alongside inline Chinese
  mod.activeTab = 'sm_corpus';
  mod.renderActiveTab();
  assert.ok(host.innerHTML.includes('sm-pick-btn'), 'Corpus tab must preserve 挑选 button');
  assert.ok(host.innerHTML.includes('sm-inline-cn'), 'Corpus tab must render inline Chinese block');

  // Verify every parsed corpus option has a storylinePhraseCn mapping
  for (const [sk, s] of Object.entries(d.storylines)) {
    for (const col of ['object', 'highlight', 'actions', 'benefit']) {
      const opts = mod.parseCorpusCellOptions(s[col]);
      for (const o of opts) {
        assert.ok(d.storylinePhraseCn && d.storylinePhraseCn[o.en], `Missing storylinePhraseCn for ${sk}.${col}: ${o.en}`);
      }
    }
  }

  // Verify picking 1 phrase in a corpus cell filters .sm-inline-cn to ONLY the picked phrase's Chinese
  const sageOpts = mod.parseCorpusCellOptions(d.storylines.sages.object);
  mod.toggleCorpusPick('sages', 'object', 'ancient scientist Zhang Heng', sageOpts);
  const pickedHtml = mod.renderCorpusCellHtml('sages', 'object', d.storylines.sages.object, d.storylines.sages.objectCn);
  assert.ok(pickedHtml.includes('古代科学家张衡'), 'Picked cell Chinese must contain 张衡');
  assert.ok(!pickedHtml.includes('祖冲之'), 'Picked cell Chinese must NOT contain unpicked 祖冲之');
  assert.ok(!pickedHtml.includes('蔡伦'), 'Picked cell Chinese must NOT contain unpicked 蔡伦');

  // Verify corpusPreviewAll restores full Chinese temporarily
  mod.corpusPreviewAll = true;
  const previewHtml = mod.renderCorpusCellHtml('sages', 'object', d.storylines.sages.object, d.storylines.sages.objectCn);
  assert.ok(previewHtml.includes('古代科学家张衡') && previewHtml.includes('祖冲之'), 'Preview all must show full Chinese');

  // Verify corpusPresets ('core_compact' / 精选精简模板)
  assert.ok(Array.isArray(d.corpusPresets) && d.corpusPresets.length >= 1, 'corpusPresets must exist');
  const preset = d.corpusPresets.find(p => p.id === 'core_compact');
  assert.ok(preset, 'core_compact preset must exist');
  for (const [cellKey, pickedList] of Object.entries(preset.picks)) {
    const [sk, ck] = cellKey.split(':');
    const allOpts = mod.parseCorpusCellOptions(d.storylines[sk][ck]);
    const validSet = new Set(allOpts.map(o => o.en));
    assert.ok(pickedList.length > 0 && pickedList.length < allOpts.length, `Preset ${cellKey} must pick a strict subset`);
    for (const phrase of pickedList) {
      assert.ok(validSet.has(phrase), `Preset phrase missing from ${cellKey}: ${phrase}`);
    }
  }

  mod.corpusPicks = {};
  mod.applyCorpusPreset('core_compact');
  assert.strictEqual(mod.isCorpusPresetActive('core_compact'), true);
  assert.ok(host.innerHTML.includes('已精简 22 格'), 'Applying core_compact must customize 22 cells');
  assert.ok(host.innerHTML.includes('✓ 精选精简模板'), 'Active preset button must display checkmark');
  assert.ok(host.innerHTML.includes('Chinese food traditions'));
  assert.ok(host.innerHTML.includes('ancient scientist Zhang Heng'));
  assert.ok(!host.innerHTML.includes('ancient mathematician Zu Chongzhi'), 'Unpicked phrases must be hidden in preset compact view');
  assert.ok(host.innerHTML.includes('Journey to the West'));
  assert.ok(!host.innerHTML.includes('Romance of the Three Kingdoms'));
  assert.ok(host.innerHTML.includes('the Great Wall and the Forbidden City'));
  assert.ok(!host.innerHTML.includes('Dujiangyan'));
});
