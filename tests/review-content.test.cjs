const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const map = new Map();
const container = { innerHTML: '' };
const context = vm.createContext({ window: {}, console,
  localStorage: { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) },
  document: { getElementById: () => container }
});
for (const file of ['data/all_data.js', 'js/storage.js', 'js/review_content.js', 'js/exporter.js', 'js/quiz.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
const { KAOYAN_PURE_DATA: db, QuizModule: quiz, ReviewContent: C, ExporterModule: exporter, StorageModule: storage } = context.window;

test('all 68 reviews remain directly readable, with no form fields or answer-gating', () => {
  let count = 0;
  for (const [year, data] of Object.entries(db)) {
    assert.equal(JSON.stringify(data), JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, 'data', `${year}.json`), 'utf8'))));
    for (const t of data.texts) {
      count++;
      const start = Number(t.q_range.split('-')[0]);
      assert.equal(t.questions.length, 5);
      t.questions.forEach((q, i) => {
        assert.equal(q.qid, start + i);
        assert.equal(q.options.length, 4);
        assert.equal(q.options.filter(o => o.is_correct).length, 1);
      });
      const steps = quiz.buildReviewSteps(t);
      assert.equal(new Set(steps.map(s => s.section)).size, 6);
      const html = steps.map(s => s.html).join('\n');
      assert.doesNotMatch(html, /\bundefined\b|\bNaN\b|data-sid="null"/, `${year} T${t.text_id}`);
      const readingStepsHtml = steps.filter(s => s.section !== 4).map(s => s.html).join('\n');
      assert.doesNotMatch(readingStepsHtml, /<(?:textarea|input|select|details)\b/i, 'Reading sections must not introduce tasks or conceal explanations');
      const overview = steps.filter(s => s.meta?.form === 'overview');
      assert.equal(overview.length, 5);
      overview.forEach((s, i) => assert.ok(s.html.includes(`答案：${t.questions[i].options.find(o => o.is_correct).key}`)));
      const section4 = steps.find(s => s.section === 4).html;
      assert.ok(section4.includes('段落小标题对应与解析'));
      assert.ok(section4.includes('checkPartB'), 'Section 4 must provide checkPartB for user practice');
      assert.ok(section4.includes('part-b-select'), 'Section 4 must provide interactive selection controls');
      const md = exporter.buildMarkdownNotes(t);
      assert.doesNotMatch(md, /\bundefined\b|\bNaN\b/);
      assert.equal((md.match(/^## [一二三四五]、/gm) || []).length, 5);
      assert.doesNotMatch(quiz.buildPracticeSteps(t).map(s => s.html).join('\n'), /\bundefined\b|\bNaN\b/);
      storage.saveMockAnswers(t.year, t.text_id, {}, true);
      quiz.renderMockExam(t, 'workspaceContent');
      assert.doesNotMatch(container.innerHTML, /\bundefined\b|\bNaN\b/);
    }
  }
  assert.equal(count, 68);
});

test('recent 12 passages have 73 literal paragraph evidence anchors and 36 sourced writing examples', () => {
  let paragraphs = 0, writing = 0;
  for (const year of [2024, 2025, 2026]) for (const t of db[year].texts) {
    for (const f of t.macro_logic.paragraph_functions) {
      assert.ok(t.paragraphs.find(p => p.pid === f.pid)?.text.includes(f.evidence));
      paragraphs++;
    }
    for (const w of t.writing_corpus) {
      assert.ok(C.writingSource(t, w));
      assert.ok(w.usage_note && w.application_sentence && w.sentence_cn);
      writing++;
    }
    const pb = t.macro_logic.part_b_training;
    for (const p of pb.target_paragraphs) {
      assert.ok(t.paragraphs.some(x => x.pid === p.pid));
      assert.ok(pb.options.some(o => o.key === p.correct_key && !o.is_distractor));
    }
  }
  assert.equal(paragraphs, 73);
  assert.equal(writing, 36);
  assert.match(db[2024].texts[0].macro_logic.main_theme, /数字经济/);
  assert.doesNotMatch(db[2024].texts[0].macro_logic.main_theme, /龋齿|骨骼/);
  assert.match(db[2024].texts[2].macro_logic.main_theme, /老年|医生/);
  assert.match(db[2024].texts[3].macro_logic.main_theme, /健康应用/);
  assert.match(db[2026].texts[3].macro_logic.paragraph_functions[3].core_point, /商业赞助/);

  // Verify authentic 2024, 2025 & 2026 English II reading passages and official answers
  const expectedAuthentic = {
    2024: [
      { prefix: 'In her new book Cogs and Monsters: What Economics Is, and What It Should Be, Diane Coyle', ans: 'CCDAD' },
      { prefix: 'The UK is facing a future construction crisis because of a failure to plant trees to produce wood', ans: 'AABDC' },
      { prefix: 'One of the biggest challenges in keeping unsafe aging drivers off the road', ans: 'CDBBB' },
      { prefix: 'If you look at the apps on your phone, chances are you have at least one related to your health', ans: 'AADBD' },
    ],
    2025: [
      { prefix: 'U.S. customers historically tipped people', ans: 'BCADA' },
      { prefix: 'When it was established, the National Health Service (NHS) was visionary', ans: 'BCCBC' },
      { prefix: 'Heat action plans, or HAPs', ans: 'ABABD' },
      { prefix: 'Navigating beyond the organised pavements', ans: 'CDADD' },
    ],
    2026: [
      { prefix: 'Ask people about public libraries', ans: 'DCAAC' },
      { prefix: 'According to our research, around one in five workers', ans: 'BACDA' },
      { prefix: 'Since the 2008 launch of the high-speed rail network', ans: 'BACDB' },
      { prefix: 'In 2023, Chicago lost one of its most beloved street festivals', ans: 'DCCBB' },
    ],
  };
  for (const [yr, specs] of Object.entries(expectedAuthentic)) {
    specs.forEach((sp, idx) => {
      const t = db[yr].texts[idx];
      assert.ok(t.paragraphs[0].text.startsWith(sp.prefix), `${yr} T${idx + 1} should open with authentic text`);
      const gotAns = t.questions.map(q => q.options.find(o => o.is_correct).key).join('');
      assert.equal(gotAns, sp.ans, `${yr} T${idx + 1} official answer key mismatch`);
    });
  }

  // Spot checks on repaired 2020-2023 official passages
  assert.ok(db[2020].texts[2].paragraphs[0].text.includes('public health beacon'));
  assert.ok(db[2022].texts[1].paragraphs[2].text.includes('About 72% of'));
  assert.ok(db[2023].texts[1].paragraphs[0].text.includes("federal government’s") || db[2023].texts[1].paragraphs[0].text.includes("federal government's"));
});

test('vocabulary context does not guess using a phrase first word', () => {
  const t = { sentences: [{ sid: 0, pid: 0, text: 'The artist visited the library.' }], questions: [{ qid: 21, options: [{ key: 'B', text: 'the public library' }] }] };
  assert.equal(C.context(t, 'the private library', 0), null);
  assert.equal(C.context(t, 'the public library', 0).label, '第 21 题 · 选项 B');
  assert.equal(C.contains('artist', 'art'), false);
  assert.equal(C.contains('Hirst’s sale', "Hirst's sale"), true);
  const p = { pid: 0, vocabulary: [{ word: 'artist' }, { word: 'Artist' }] };
  assert.equal(C.vocabulary(t, p).length, 1);
});

test('new analysis schema is read faithfully without inventing missing arguments', () => {
  const q = db[2026].texts[0].questions[0], o = q.options[0];
  assert.equal(C.analysis(q, o).locator_comparison, o.analysis.logic_check);
  assert.equal(C.analysis(q, o).writing_perspective, '');
  assert.equal(C.pairs(q)[0].text_term, q.synonym_pairs[0].source);
});

test('eight repaired abbreviation splits retain complete sentences inside their original paragraphs', () => {
  for (const [year, id, sid] of [[2010,1,8], [2010,3,2], [2010,3,5], [2010,3,16], [2011,1,2], [2011,1,4], [2011,1,20], [2021,3,7]]) {
    const t = db[year].texts.find(t => t.text_id === id);
    const s = t.sentences.find(s => s.sid === sid);
    assert.ok(t.paragraphs.find(p => p.pid === s.pid).text.includes(s.text));
    assert.doesNotMatch(s.text, /\b(?:Dr|Mr|Ms)\.$/);
    assert.ok(s.syntax.breakdown.length >= 2);
    assert.ok(!t.sentences.some(s => s.sid === sid + 1));
  }
});

test('all 340 questions across 68 passages support word tokenization and complete bilingual translation', () => {
  let qCount = 0;
  let optCount = 0;
  for (const [year, data] of Object.entries(db)) {
    for (const t of data.texts) {
      const allVocab = t.paragraphs ? t.paragraphs.flatMap(p => p.vocabulary || []) : [];
      for (const q of t.questions) {
        qCount++;
        assert.ok(q.stem && q.stem_cn, `${year} T${t.text_id} Q${q.qid} missing stem or stem_cn`);
        const tokenizedStem = C.formatQuestionText(q.stem, allVocab);
        assert.match(tokenizedStem, /class="(?:exam-word-token|exam-vocab|exam-connector)"/, `${year} T${t.text_id} Q${q.qid} stem not tokenized`);

        for (const opt of q.options) {
          optCount++;
          assert.ok(opt.text && opt.text_cn, `${year} T${t.text_id} Q${q.qid} opt ${opt.key} missing text or text_cn`);
          const tokenizedOpt = C.formatQuestionText(opt.text, allVocab);
          assert.match(tokenizedOpt, /class="(?:exam-word-token|exam-vocab|exam-connector)"/, `${year} T${t.text_id} Q${q.qid} opt ${opt.key} not tokenized`);
        }
      }
    }
  }
  assert.equal(qCount, 340);
  assert.equal(optCount, 1360);

  // Test word tokenization with contractions and connectors
  const sample = C.formatQuestionText("In the first paragraph, Damien Hirst’s sale was referred to because .");
  assert.match(sample, /data-word="Hirst’s"/);
  assert.match(sample, /class="exam-connector(?:\s+[^"]*)?" data-connector="because"/);
});

test('Section 3 question overview cards contain specific option analysis and no generic boilerplate', () => {
  for (const [year, data] of Object.entries(db)) {
    for (const t of data.texts) {
      const steps = quiz.buildReviewSteps(t);
      const overviews = steps.filter(s => s.meta?.form === 'overview');
      assert.equal(overviews.length, 5);

      overviews.forEach((step, idx) => {
        const q = t.questions[idx];

        // 1. Must NOT contain repetitive generic boilerplate
        assert.doesNotMatch(step.html, /这是一道<strong>.*?<\/strong>，考查考生对第/, `${year} T${t.text_id} Q${q.qid} contains boilerplate`);
        assert.doesNotMatch(step.html, /推断必须由文中事实支持/, `${year} T${t.text_id} Q${q.qid} contains boilerplate`);
        assert.doesNotMatch(step.html, /细节题以原文对应信息为依据/, `${year} T${t.text_id} Q${q.qid} contains boilerplate`);
        assert.doesNotMatch(step.html, /主旨题概括全文反复讨论/, `${year} T${t.text_id} Q${q.qid} contains boilerplate`);
        assert.doesNotMatch(step.html, /态度题区分作者与引述者/, `${year} T${t.text_id} Q${q.qid} contains boilerplate`);
        assert.doesNotMatch(step.html, /例证题的答案指向例子服务/, `${year} T${t.text_id} Q${q.qid} contains boilerplate`);
        assert.doesNotMatch(step.html, /语境义由当前搭配与上下文/, `${year} T${t.text_id} Q${q.qid} contains boilerplate`);

        // 2. Must contain specific proposition analysis (q.summary)
        assert.ok(step.html.includes('命题深层逻辑与设题剖析'), `${year} T${t.text_id} Q${q.qid} missing summary title`);
        assert.ok(step.html.includes(q.summary.slice(0, 20)), `${year} T${t.text_id} Q${q.qid} missing q.summary content`);

        // 3. Must contain concrete option-by-option analysis cards
        assert.ok(step.html.includes('四大选项具体对比与避坑剖析'), `${year} T${t.text_id} Q${q.qid} missing options analysis header`);
        for (const opt of q.options) {
          assert.ok(step.html.includes(`[${opt.key}]`), `${year} T${t.text_id} Q${q.qid} missing option key ${opt.key}`);
        }
      });
    }
  }
});

