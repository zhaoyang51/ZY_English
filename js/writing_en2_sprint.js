/**
 * ZY_English Writing En2 Fast-Track Sprint Module (英二带背)
 * 按 2027 考研英语二考察概率排序的 3–4 小时大小作文速通带背工作台
 * 数据源 100% 复用 WRITING_SMALL_SYSTEM_DATA / WRITING_ONEPAGE_DATA / WRITING_SIMPLIFIED5_DATA
 */
(function(window) {
  'use strict';

  const DONE_KEY = 'ZY_EN2_SPRINT_DONE_V1';
  const HIDE_EN_KEY = 'ZY_EN2_SPRINT_HIDE_EN';
  const BIG_TPL_KEY = 'ZY_EN2_SPRINT_BIG_TPL';

  const STAGE_META = [
    { id: 's1', num: '1', shortTitle: '1. 小作文首尾', title: '第 1 步：小作文首尾段与称呼格式（速通版）', mins: 20, prio: '必背地基', prioLevel: 'p0', why: '称呼、落款、首段来意句与两句式尾段全题型通用，固定白送 3–4 分，先花 20 分钟拿下。' },
    { id: 's2', num: '2', shortTitle: '2. 四大套路', title: '第 2 步：小作文第二段四大套路（速通版 · 按27年预测顺位）', mins: 40, prio: '27核心排序', prioLevel: 'p0', why: '优先背 2025–2026 连空两年的「给建议与方案」及「策划活动」，再覆盖「介绍推荐」，最后用「情感致谢／致歉」兜底。' },
    { id: 's3', num: '3', shortTitle: '3. 精选故事线', title: '第 3 步：小作文精选英二 6 条故事线（速通 30 词块）', mins: 45, prio: '精选词块', prioLevel: 'p0', why: '直接同步小作文「精选精简模板」30 个核心语料，按 27 年命题潜力排好顺位，每条只需记熟 1–2 个动作即可组装全篇。' },
    { id: 's4', num: '4', shortTitle: '4. 大作文骨架', title: '第 4 步：大作文简化版三段骨架（只背 1 套）', mins: 30, prio: '只背一套', prioLevel: 'p0', why: '死记 1 套高性价比简化版三段框架（静态首段 + 动态首段 + 4 槽第二段 + 1 槽第三段），考场只替换主题词、行为、领域与效果。' },
    { id: 's5', num: '5', shortTitle: '5. 三大价值观', title: '第 5 步：大作文 3 大高频价值观语料（和谐 → 文明 → 敬业）', mins: 50, prio: '27重点 27 词', prioLevel: 'p1', why: '聚焦英二最核心三类价值观（8 条高通用行为 + 9 个领域 + 10 个社会效果），优先记熟「和谐」（27 回潮头号）与「文明／敬业」。' },
    { id: 's6', num: '6', shortTitle: '6. 盲默自测', title: '第 6 步：考前 20 分钟闭卷盲默与考场速查', mins: 20, prio: '临考验收', prioLevel: 'p2', why: '先开启「隐藏英文」逐条看中文顺一遍，再点「仅看未背」扫清卡壳项，确保考场 45 分钟内稳稳写完大小作文。' }
  ];

  const S2_ORDER = [
    { id: 'suggestions', badge: '27预测 P0 · 首选必背', level: 'p0', reason: '2025–2026 已连空两年未直考建议信，27 年回考「给建议／方案／调研计划」概率最高。' },
    { id: 'plan', badge: '27预测 P0 · 极高概率', level: 'p0', reason: '2026 未考活动邀请与筹备分工，27 年高频回潮；若偶遇 Notice 告示正文也直接复用本套路。' },
    { id: 'introduce', badge: '27预测 P1 · 较高概率', level: 'p1', reason: '2025 年考过短剧推荐，27 年仍常与「传统文化／展览／地点介绍」搭配出现，必须保底掌握。' },
    { id: 'emotion', badge: '27预测 P2 · 致谢/致歉兜底', level: 'p2', reason: '2026 刚考过谈感受，27 年主要防多年未考的「感谢信」与「爽约致歉改期」，重点看前段模式 A/B。' }
  ];

  const S3_ORDER = [
    { key: 'crafts', badge: '27潜力 #1 · 手作/文创/义卖', level: 'p0', reason: '20–26 英二尚未直考非遗手作／文创／义卖筹备，动作句同时覆盖「活动参与 + 筹备分工」。' },
    { key: 'sages', badge: '27潜力 #2 · 建议/汇报/评委', level: 'p0', reason: '最适配 27 头号套路「给建议与方案」，涵盖资料搜集、同伴练习、日程规划及嘉宾评委。' },
    { key: 'routine', badge: '27潜力 #3 · 体育建议/致歉', level: 'p1', reason: '一条故事线兼顾校园体育建议与多年未考的「改期致歉」，高频保命必备。' },
    { key: 'foodLetters', badge: '4. 经典常青 · 饮食/家书/待客', level: 'p1', reason: '中国饮食与节俗常年热门，兼顾迎新待客与校园看展，句型极短好背。' },
    { key: 'heritage', badge: '5. 游览调研 · 景点/古镇保护', level: 'p1', reason: '覆盖名胜古迹推荐、路线规划与历史调研，与 2020/2024 同脉相承。' },
    { key: 'classics', badge: '6. 保底速刷 · 经典名著/展演', level: 'p2', reason: '2025 年刚考过经典名著改编短剧，仅记《西游记》和读书笔记 2 个核心表达即可。' }
  ];

  const S3_COL_LABELS = {
    object: '[对象]',
    highlight: '[亮点]',
    actions: '[动作]',
    benefit: '[好处]'
  };

  const S5_VALUES = [
    {
      id: 'harmony',
      badge: '27预测 P0 · 绝对高频',
      level: 'p0',
      reason: '英二历年考频最高（14/15/18/20/21/22）。26 年刚考偏教育文明的儿童户外，27 年极可能回摆民生、健康、社区养老或绿色消费。',
      behaviors: [
        { en: 'make use of public services and facilities', scene: '民生 / 健身 / 公共设施' },
        { en: 'connect genuinely with others and nurture community bonds', scene: '人际 / 社区 / 亲子邻里' },
        { en: 'conserve resources and protect the environment', scene: '环保 / 低碳 / 绿色生活' }
      ]
    },
    {
      id: 'civilization',
      badge: '27预测 P1 · 近3年2考',
      level: 'p1',
      reason: '涵盖阅读求知、劳动实践、户外探索、素养提升与文化传承，是英二最稳的万能保底主题。',
      behaviors: [
        { en: 'pursue knowledge actively and think critically', scene: '求知 / 阅读 / 素养' },
        { en: 'learn through observation and hands-on practice', scene: '实践 / 户外 / 技能' },
        { en: 'appreciate cultural heritage and cultivate refined tastes', scene: '文化 / 传统 / 审美' }
      ]
    },
    {
      id: 'dedication',
      badge: '27预测 P1 · 轮动补位',
      level: 'p1',
      reason: '对应毕业深造、求职就业、技能提升与务实坚持，继 2019/2024 后谨防职场技能或成长规划类图表。',
      behaviors: [
        { en: 'fulfill their duties and pursue excellence', scene: '职场 / 学业 / 责任感' },
        { en: 'persist through obstacles and refine their skills consistently', scene: '坚持 / 技能提升 / 成长' }
      ]
    }
  ];

  const SLOT_ZH_MAP = {
    chartType: '图表名称',
    relation: 'changes/differences',
    theme: '主题词',
    themeCap: '主题词',
    surveyTarget: '调查对象',
    topItem: '类别一',
    topPct: '最大比例',
    item2: '类别二',
    item3: '类别三',
    item4: '类别四',
    pct2: '第二比例',
    pct3: '第三比例',
    pct4: '第四比例',
    behavior: '具体行为',
    domain: '相关领域',
    socialEffect: '社会效果'
  };

  const WritingEn2SprintModule = {
    container: null,
    activeStage: 'all',
    onlyUndone: false,
    hideEn: (function() {
      try { return window.localStorage && window.localStorage.getItem(HIDE_EN_KEY) === '1'; } catch (e) { return false; }
    })(),
    bigTplKey: (function() {
      try {
        const v = window.localStorage && window.localStorage.getItem(BIG_TPL_KEY);
        return (v === 'orig' || v === 's5_t1' || v === 's5_t2' || v === 's5_t3') ? v : 'orig';
      } catch (e) { return 'orig'; }
    })(),
    doneSet: (function() {
      try {
        const raw = window.localStorage && window.localStorage.getItem(DONE_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr : []);
      } catch (e) { return new Set(); }
    })(),
    revealedKeys: new Set(),

    getSmallData() { return window.WRITING_SMALL_SYSTEM_DATA || {}; },
    getOnePageData() { return window.WRITING_ONEPAGE_DATA || {}; },
    getSimplifiedData() { return window.WRITING_SIMPLIFIED5_DATA || {}; },

    mount(containerEl) {
      this.container = containerEl;
      if (!this.container) return;
      this.render();
    },

    saveDoneSet() {
      try {
        localStorage.setItem(DONE_KEY, JSON.stringify(Array.from(this.doneSet)));
      } catch (e) {}
    },

    escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    },

    stripMarkup(str) {
      return String(str == null ? '' : str).replace(/\{[kbr]:([^}]*)\}/g, '$1');
    },

    formatMarkup(str, clickableRed) {
      if (str == null) return '';
      const escaped = this.escapeHtml(str);
      const rendered = escaped.replace(/\{([kbr]):([^}]*)\}/g, (_, tag, content) => {
        if (tag === 'k') return `<strong class="sm-k">${content}</strong>`;
        if (tag === 'b') return `<strong class="sm-b">${content}</strong>`;
        if (tag === 'r') {
          if (clickableRed) {
            return `<strong class="sm-r sm-copy-chip" data-copy="${content}" title="点击复制">${content}</strong>`;
          }
          return `<strong class="sm-r">${content}</strong>`;
        }
        return content;
      });
      return rendered.replace(/\n/g, '<br>');
    },

    formatBigSlots(str) {
      if (!str) return '';
      const resolved = String(str).replace(/\{\{(\w+)\}\}/g, (_, k) => `【${SLOT_ZH_MAP[k] || k}】`);
      return this.escapeHtml(resolved).replace(/【([^】]+)】/g, '<span class="sp-slot">【$1】</span>');
    },

    copyText(text, btnEl) {
      const clean = this.stripMarkup(text);
      if (window.WritingModule && window.WritingModule.copyToClipboard) {
        window.WritingModule.copyToClipboard(clean, btnEl);
      }
    },

    buildSprintPlan() {
      const sm = this.getSmallData();
      const op = this.getOnePageData();
      const s3 = this.getSimplifiedData();

      // Stage 1: Small essay bookends & format (fast)
      const bk = sm.bookends || {};
      const sals = (bk.salutations || []).map((row, idx) => ({
        id: `s1_sal_${idx}`,
        title: row.target,
        enHtml: `<div class="sp-sal-pair"><div><span class="sp-mini-tag">称呼</span> ${this.formatMarkup(row.salutation)}</div><div><span class="sp-mini-tag">落款</span> ${this.formatMarkup(row.closing)}</div></div>`,
        cnText: `${row.salutationCn || ''}  /  ${(row.closingCn || '').replace(/\n/g, ' ')}`,
        note: row.notes || '',
        copyRaw: `${this.stripMarkup(row.salutation)}\n\n${this.stripMarkup(row.closing)}`
      }));

      const p1Fast = (bk.p1 && bk.p1.examples && bk.p1.examples.fast) || {};
      const rawChunks = (bk.p1 && bk.p1.purposeChunks) || [];
      const purposePriorityOrder = ['提建议', '邀请', '介绍', '推荐', '致谢', '答疑'];
      const sortedChunks = rawChunks.slice().sort((a, b) => {
        const ia = purposePriorityOrder.findIndex(k => (a.purpose || '').includes(k));
        const ib = purposePriorityOrder.findIndex(k => (b.purpose || '').includes(k));
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
      const purposeItems = sortedChunks.map((c, idx) => ({
        id: `s1_purp_${idx}`,
        title: c.purpose,
        enHtml: this.formatMarkup(c.expr, true),
        cnText: c.exprCn || '',
        note: c.notes || '',
        copyRaw: this.stripMarkup(c.expr)
      }));

      const p3Fast = (bk.p3 && bk.p3.examples && bk.p3.examples.fast) || {};

      const s1Items = [
        ...sals,
        {
          id: 's1_p1_tpl',
          title: '首段通用句式（速通版 · 固定1句）',
          badge: '必背句架',
          enHtml: this.formatMarkup(p1Fast.text || ''),
          cnText: p1Fast.cn || '',
          note: '单任务去掉括号内 (and ...)；下方 6 个目的词块按 27 年考频排序。',
          copyRaw: this.stripMarkup(p1Fast.text || '')
        },
        ...purposeItems,
        {
          id: 's1_p3_tpl',
          title: '尾段通用句式（速通版 · 固定2句）',
          badge: '全题型兜底',
          enHtml: this.formatMarkup(p3Fast.text || ''),
          cnText: p3Fast.cn || '',
          note: '直接用尾段第1类即可通杀各类日常、邀请、建议、推荐、致歉书信。',
          copyRaw: this.stripMarkup(p3Fast.text || '')
        }
      ];

      // Stage 2: Small essay body 4 routines (fast, ordered by 2027 prob)
      const en2Routines = ((sm.bodyByExam && sm.bodyByExam.en2 && sm.bodyByExam.en2.routines) || []);
      const rMap = new Map(en2Routines.map(r => [r.id, r]));
      const s2Cards = S2_ORDER.map(meta => {
        const rt = rMap.get(meta.id);
        if (!rt) return null;
        const fastEx = (rt.examples && rt.examples.fast) || {};
        const fastRows = (rt.rows || []).filter(row => row.fast);
        return {
          id: `s2_rt_${meta.id}`,
          routineId: meta.id,
          title: rt.title,
          badge: meta.badge,
          level: meta.level,
          reason: meta.reason,
          example: fastEx,
          rows: fastRows
        };
      }).filter(Boolean);

      // Stage 3: Small essay 6 storylines (from core_compact 33 picks, ordered by 2027 prob)
      const preset = (sm.corpusPresets && sm.corpusPresets[0]) || {};
      const picks = preset.picks || {};
      const storylines = sm.storylines || {};
      const phraseCn = sm.storylinePhraseCn || {};
      const s3Groups = S3_ORDER.map((meta, idx) => {
        const st = storylines[meta.key];
        if (!st) return null;
        const items = [];
        ['object', 'highlight', 'actions', 'benefit'].forEach(col => {
          const arr = picks[`${meta.key}:${col}`] || [];
          arr.forEach((en, pIdx) => {
            items.push({
              id: `s3_${meta.key}_${col}_${pIdx}`,
              col,
              colLabel: S3_COL_LABELS[col] || col,
              en,
              cn: phraseCn[en] || ''
            });
          });
        });
        return {
          key: meta.key,
          rank: idx + 1,
          topicBase: st.topicBase,
          topicSub: st.topicSub,
          badge: meta.badge,
          level: meta.level,
          reason: meta.reason,
          items
        };
      }).filter(Boolean);

      // Stage 4: Big essay simplified skeleton (orig or s5_t1..s5_t3)
      const formulas = (op.templates && op.templates.firstParagraphFormulas) || [];
      const staticFormula = formulas.find(f => f.id === 'static_chart') || {};
      const dynamicFormula = formulas.find(f => f.id === 'dynamic_chart') || {};
      const origTier = (op.templates && op.templates.tiers && op.templates.tiers[1]) || {};
      const s3Templates = s3.templates || [];
      const chosenS3 = s3Templates.find(t => t.id === this.bigTplKey);

      let p1StaticEn = staticFormula.en || '';
      let p1StaticCn = staticFormula.cn || '';
      let p1DynamicEn = dynamicFormula.en || '';
      let p1DynamicCn = dynamicFormula.cn || '';
      let p2En = (origTier.en && origTier.en.p2) || '';
      let p2Cn = (origTier.cn && origTier.cn.p2) || '';
      let p3En = (origTier.en && origTier.en.p3) || '';
      let p3Cn = (origTier.cn && origTier.cn.p3) || '';
      let bigNote = '原版 HTML《简化版》：仅填主题词、具体行为、相关领域、社会效果 4 个核心空，共约 170 词。';

      if (chosenS3) {
        p1StaticEn = chosenS3.p1_blank;
        p1StaticCn = chosenS3.p1Cn_blank;
        const dynBodyEn = p1DynamicEn.replace(/^The figures in the [^.]+\.\s*/, '');
        const dynBodyCn = p1DynamicCn.replace(/^[^。]+。/, '');
        p1DynamicEn = `${chosenS3.p1Lead} ${dynBodyEn}`.trim();
        p1DynamicCn = `${chosenS3.p1CnLead}${dynBodyCn}`.trim();
        p2En = chosenS3.p2;
        p2Cn = (chosenS3.cn && chosenS3.cn.p2) || p2Cn;
        p3En = chosenS3.p3;
        p3Cn = (chosenS3.cn && chosenS3.cn.p3) || p3Cn;
        bigNote = `${chosenS3.name}：${chosenS3.tweakNote || ''}`;
      }

      const s4Cards = [
        {
          id: 's4_p1_static',
          title: '首段 · 静态图表公式（饼图／单年柱图／表格）',
          badge: '英二最常考',
          enText: p1StaticEn,
          cnText: p1StaticCn,
          note: '按图中第一至第四项顺次填入；若类别不足 4 项则删掉多余位置。'
        },
        {
          id: 's4_p1_dynamic',
          title: '首段 · 动态图表公式（折线图／多年份柱图）',
          badge: '多年趋势必备',
          enText: p1DynamicEn,
          cnText: p1DynamicCn,
          note: '首句把 differences 换成 changes；没有稳定项就把第三句改为 also rose/fell from...to...。'
        },
        {
          id: 's4_p2',
          title: '第二段 · 万能论证骨架（只需填 4 个【】空）',
          badge: '核心提分骨架',
          enText: p2En,
          cnText: p2Cn,
          note: '【具体行为】接在 people 后用动词原形；【相关领域】用名词短语；【社会效果】接在介词后用 V-ing（注：微调3为 when they + 动词原形 / in + 领域 / through + V-ing）。'
        },
        {
          id: 's4_p3',
          title: '第三段 · 万能收尾总结（只需填 1 个【】主题词）',
          badge: '全篇首尾呼应',
          enText: p3En,
          cnText: p3Cn,
          note: '整篇第一、二、三段中的【主题词】保持同一个英文名词或动名词短语即可。'
        }
      ];

      // Stage 5: Big essay 3 high-freq values (harmony -> civilization -> dedication)
      const opCorpus = op.corpus || [];
      const corpusById = new Map(opCorpus.map(c => [c.id, c]));
      const s5Values = S5_VALUES.map(meta => {
        const valObj = corpusById.get(meta.id);
        if (!valObj) return null;
        const slots = valObj.slots || {};
        const behByEn = new Map((slots.behavior || []).map(it => [it.en, it]));
        const behaviors = meta.behaviors.map((b, idx) => {
          const found = behByEn.get(b.en) || { en: b.en, zh: '' };
          return { id: `s5_${meta.id}_behavior_${idx}`, en: found.en, zh: found.zh, scene: b.scene };
        });
        const domains = (slots.domain || []).map((it, idx) => ({
          id: `s5_${meta.id}_domain_${idx}`,
          en: it.en,
          zh: it.zh
        }));
        const effects = (slots.socialEffect || []).map((it, idx) => ({
          id: `s5_${meta.id}_socialEffect_${idx}`,
          en: it.en,
          zh: it.zh
        }));
        return {
          id: meta.id,
          name: valObj.name,
          enName: valObj.enName,
          topics: valObj.topics || '',
          exams: valObj.exams || '',
          badge: meta.badge,
          level: meta.level,
          reason: meta.reason,
          behaviors,
          domains,
          effects
        };
      }).filter(Boolean);

      // Compute all checkable item IDs per stage
      const stageIds = {
        s1: s1Items.map(i => i.id),
        s2: s2Cards.map(c => c.id),
        s3: s3Groups.flatMap(g => g.items.map(i => i.id)),
        s4: s4Cards.map(c => c.id),
        s5: s5Values.flatMap(v => [...v.behaviors, ...v.domains, ...v.effects].map(i => i.id)),
        s6: []
      };
      const allIds = [...stageIds.s1, ...stageIds.s2, ...stageIds.s3, ...stageIds.s4, ...stageIds.s5];

      return { s1Items, s2Cards, s3Groups, s4Cards, bigNote, s5Values, stageIds, allIds };
    },

    renderCheckBtn(itemId) {
      const done = this.doneSet.has(itemId);
      return `<button type="button" class="sp-check-btn ${done ? 'is-done' : ''}" data-sp-id="${this.escapeHtml(itemId)}" title="${done ? '点击取消已完成标记' : '标记为已背熟'}">${done ? '✓ 已背' : '○ 标记已背'}</button>`;
    },

    render() {
      if (!this.container) return;
      const plan = this.buildSprintPlan();
      const total = plan.allIds.length;
      const doneCount = plan.allIds.filter(id => this.doneSet.has(id)).length;
      const pct = total ? Math.round((doneCount / total) * 100) : 0;

      // Remaining estimated minutes weighted by remaining items per stage
      let remainMins = 0;
      STAGE_META.forEach(st => {
        const ids = plan.stageIds[st.id] || [];
        if (!ids.length) {
          if (doneCount < total) remainMins += st.mins;
          return;
        }
        const left = ids.filter(id => !this.doneSet.has(id)).length;
        remainMins += Math.round((left / ids.length) * st.mins);
      });

      const showStage = (sid) => this.activeStage === 'all' || this.activeStage === sid;
      const isHiddenByFilter = (itemId) => this.onlyUndone && this.doneSet.has(itemId);

      const s1Visible = plan.s1Items.filter(it => !isHiddenByFilter(it.id));
      const s2Visible = plan.s2Cards.filter(c => !isHiddenByFilter(c.id));
      const s4Visible = plan.s4Cards.filter(c => !isHiddenByFilter(c.id));

      this.container.innerHTML = `
        <div class="writing-tab-panel active sp-root ${this.hideEn ? 'sp-hide-en' : ''}" id="spMainPanel">
          <!-- Sticky Sprint Dashboard -->
          <div class="writing-inline-bar sp-dashboard">
            <div class="sp-dash-top">
              <div class="sp-dash-stats">
                <strong class="sp-dash-title">英二考前 3.5h 速通带背</strong>
                <span class="sp-dash-count">已背熟 <strong>${doneCount}</strong> / ${total} 项（${pct}%）</span>
                <span class="sp-dash-eta">${doneCount >= total ? '全部已背熟，可以上考场！' : `预计还需约 ${Math.max(5, remainMins)} 分钟`}</span>
              </div>
              <div class="sp-dash-controls">
                <label class="w-switch-label" title="隐藏英文，看中文练习默写（点击单条卡片可单独核对英文）">
                  <input type="checkbox" class="w-switch-input" id="spHideEnToggle" ${this.hideEn ? 'checked' : ''}>
                  <span class="w-switch-track"><span class="w-switch-thumb"></span></span>
                  <span>隐藏英文</span>
                </label>
                <label class="w-switch-label" title="仅显示尚未勾选已背熟的条目">
                  <input type="checkbox" class="w-switch-input" id="spOnlyUndoneToggle" ${this.onlyUndone ? 'checked' : ''}>
                  <span class="w-switch-track"><span class="w-switch-thumb"></span></span>
                  <span>仅看未背</span>
                </label>
                ${doneCount > 0 ? `<button type="button" class="paper-text-btn" id="spResetDoneBtn">重置进度</button>` : ''}
              </div>
            </div>
            <div class="sp-progress-track" aria-hidden="true">
              <div class="sp-progress-fill" style="width:${pct}%"></div>
            </div>
            <div class="sp-stage-bar">
              <button type="button" class="filter-btn sp-stage-pill ${this.activeStage === 'all' ? 'active' : ''}" data-spstage="all">全部顺排（6 步）</button>
              ${STAGE_META.map(st => {
                const ids = plan.stageIds[st.id] || [];
                const stDone = ids.filter(id => this.doneSet.has(id)).length;
                const isComplete = ids.length > 0 && stDone === ids.length;
                return `
                  <button type="button" class="filter-btn sp-stage-pill ${this.activeStage === st.id ? 'active' : ''} ${isComplete ? 'is-complete' : ''}" data-spstage="${st.id}">
                    ${st.shortTitle}${ids.length ? ` <span class="sp-pill-cnt">${stDone}/${ids.length}</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          ${showStage('s1') ? this.renderStageSection(STAGE_META[0], plan.stageIds.s1, `
            ${s1Visible.length ? `
              <div class="sp-card-grid sp-grid-2">
                ${s1Visible.map(it => `
                  <div class="sp-card ${this.doneSet.has(it.id) ? 'is-done' : ''}">
                    <div class="sp-card-head">
                      <div class="sp-card-title-wrap">
                        <strong>${this.escapeHtml(it.title)}</strong>
                        ${it.badge ? `<span class="sp-mini-badge">${this.escapeHtml(it.badge)}</span>` : ''}
                      </div>
                      <div class="sp-card-actions">
                        <button type="button" class="paper-text-btn sp-copy-btn" data-raw="${encodeURIComponent(it.copyRaw)}">复制</button>
                        ${this.renderCheckBtn(it.id)}
                      </div>
                    </div>
                    <div class="sp-item-body ${this.revealedKeys.has(it.id) ? 'is-revealed' : ''}" data-reveal-key="${this.escapeHtml(it.id)}">
                      <div class="sp-cn-block" title="${this.hideEn ? '点击中文核对／收起英文' : ''}">${this.escapeHtml(it.cnText)}</div>
                      <div class="sp-en-block sm-en-cell">${it.enHtml}</div>
                      ${this.hideEn ? '<div class="sp-peek-hint">点击中文核对英文</div>' : ''}
                    </div>
                    ${it.note ? `<div class="sp-item-note">${this.formatMarkup(it.note)}</div>` : ''}
                  </div>
                `).join('')}
              </div>
            ` : '<div class="sp-all-done-note">本步条目已全部背熟 🎉</div>'}
          `) : ''}

          ${showStage('s2') ? this.renderStageSection(STAGE_META[1], plan.stageIds.s2, `
            ${s2Visible.length ? `
              <div class="sp-stack-list">
                ${s2Visible.map((card, cIdx) => `
                  <div class="sp-card ${this.doneSet.has(card.id) ? 'is-done' : ''}">
                    <div class="sp-card-head">
                      <div class="sp-card-title-wrap">
                        <strong>${this.escapeHtml(card.title)}</strong>
                        <span class="sp-prio-badge is-${card.level}">${this.escapeHtml(card.badge)}</span>
                      </div>
                      <div class="sp-card-actions">
                        <button type="button" class="paper-text-btn sp-copy-btn" data-raw="${encodeURIComponent(this.stripMarkup(card.example.text || ''))}">复制整段示例</button>
                        ${this.renderCheckBtn(card.id)}
                      </div>
                    </div>
                    <div class="sp-why-tip">${this.escapeHtml(card.reason)}</div>
                    <div class="sp-item-body ${this.revealedKeys.has(card.id) ? 'is-revealed' : ''}" data-reveal-key="${this.escapeHtml(card.id)}">
                      ${card.example.cn ? `<div class="sp-cn-block" title="${this.hideEn ? '点击中文核对／收起英文' : ''}">${this.escapeHtml(card.example.cn)}</div>` : ''}
                      <div class="sp-en-block sm-en-cell">${this.formatMarkup(card.example.text || '')}</div>
                      ${this.hideEn ? '<div class="sp-peek-hint">点击中文核对英文</div>' : ''}
                    </div>
                    <div class="sp-subrows">
                      ${card.rows.map((r, rIdx) => {
                        const rowRevKey = `${card.id}_r${rIdx}`;
                        return `
                        <div class="sp-subrow sp-item-body ${this.revealedKeys.has(rowRevKey) ? 'is-revealed' : ''}" data-reveal-key="${this.escapeHtml(rowRevKey)}">
                          <div class="sp-subrow-label"><strong>${this.escapeHtml(r.seq)}</strong> ${r.seqSub ? `<span>${this.escapeHtml(r.seqSub)}</span>` : ''}</div>
                          ${r.fastCn ? `<div class="sp-cn-block" title="${this.hideEn ? '点击中文核对／收起英文' : ''}">${this.escapeHtml(r.fastCn)}</div>` : ''}
                          <div class="sp-en-block sm-en-cell">${this.formatMarkup(r.fast)}</div>
                          ${this.hideEn ? '<div class="sp-peek-hint">点击中文核对英文</div>' : ''}
                          ${r.notes ? `<div class="sp-item-note">${this.formatMarkup(r.notes)}</div>` : ''}
                        </div>
                      `; }).join('')}
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : '<div class="sp-all-done-note">本步四大套路已全部背熟 🎉</div>'}
          `) : ''}

          ${showStage('s3') ? this.renderStageSection(STAGE_META[2], plan.stageIds.s3, `
            <div class="sp-stack-list">
              ${plan.s3Groups.map(g => {
                const gVisible = g.items.filter(it => !isHiddenByFilter(it.id));
                const gDone = g.items.filter(it => this.doneSet.has(it.id)).length;
                if (!gVisible.length && this.onlyUndone) return '';
                return `
                  <div class="sp-card">
                    <div class="sp-card-head">
                      <div class="sp-card-title-wrap">
                        <strong>${g.rank}. ${this.escapeHtml(g.topicBase)}</strong>
                        <span class="sp-sub-muted">${this.escapeHtml(g.topicSub)}</span>
                        <span class="sp-prio-badge is-${g.level}">${this.escapeHtml(g.badge)}</span>
                      </div>
                      <span class="sp-mini-cnt">${gDone} / ${g.items.length}</span>
                    </div>
                    <div class="sp-why-tip">${this.escapeHtml(g.reason)}</div>
                    <div class="sp-card-grid sp-grid-3">
                      ${gVisible.map(it => `
                        <div class="sp-phrase-card ${this.doneSet.has(it.id) ? 'is-done' : ''}">
                          <div class="sp-phrase-head">
                            <span class="sp-col-tag">${this.escapeHtml(it.colLabel)}</span>
                            <div class="sp-card-actions">
                              <button type="button" class="clean-link-btn sp-copy-btn" data-raw="${encodeURIComponent(it.en)}">复制</button>
                              ${this.renderCheckBtn(it.id)}
                            </div>
                          </div>
                          <div class="sp-item-body ${this.revealedKeys.has(it.id) ? 'is-revealed' : ''}" data-reveal-key="${this.escapeHtml(it.id)}">
                            <div class="sp-cn-block" title="${this.hideEn ? '点击中文核对／收起英文' : ''}">${this.escapeHtml(it.cn || it.en)}</div>
                            <div class="sp-en-block sm-en-cell"><strong class="sm-r">${this.escapeHtml(it.en)}</strong></div>
                            ${this.hideEn ? '<div class="sp-peek-hint">点击中文核对英文</div>' : ''}
                          </div>
                        </div>
                      `).join('')}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `) : ''}

          ${showStage('s4') ? this.renderStageSection(STAGE_META[3], plan.stageIds.s4, `
            <div class="sp-tpl-switcher">
              <span class="sp-tpl-label">选择你的 1 套大作文骨架：</span>
              <div class="filter-group">
                <button type="button" class="filter-btn sp-bigtpl-btn ${this.bigTplKey === 'orig' ? 'active' : ''}" data-bigtpl="orig">原版简化版（默认）</button>
                <button type="button" class="filter-btn sp-bigtpl-btn ${this.bigTplKey === 's5_t1' ? 'active' : ''}" data-bigtpl="s5_t1">微调 1 · 温和换词版</button>
                <button type="button" class="filter-btn sp-bigtpl-btn ${this.bigTplKey === 's5_t2' ? 'active' : ''}" data-bigtpl="s5_t2">微调 2 · 大观同义版</button>
                <button type="button" class="filter-btn sp-bigtpl-btn ${this.bigTplKey === 's5_t3' ? 'active' : ''}" data-bigtpl="s5_t3">微调 3 · 语序换装版</button>
              </div>
            </div>
            <div class="sp-why-tip" style="margin-bottom:12px">${this.escapeHtml(plan.bigNote)}</div>
            ${s4Visible.length ? `
              <div class="sp-stack-list">
                ${s4Visible.map(c => `
                  <div class="sp-card ${this.doneSet.has(c.id) ? 'is-done' : ''}">
                    <div class="sp-card-head">
                      <div class="sp-card-title-wrap">
                        <strong>${this.escapeHtml(c.title)}</strong>
                        <span class="sp-mini-badge">${this.escapeHtml(c.badge)}</span>
                      </div>
                      <div class="sp-card-actions">
                        <button type="button" class="paper-text-btn sp-copy-btn" data-raw="${encodeURIComponent(c.enText)}">复制</button>
                        ${this.renderCheckBtn(c.id)}
                      </div>
                    </div>
                    <div class="sp-item-body ${this.revealedKeys.has(c.id) ? 'is-revealed' : ''}" data-reveal-key="${this.escapeHtml(c.id)}">
                      <div class="sp-cn-block" title="${this.hideEn ? '点击中文核对／收起英文' : ''}">${this.formatBigSlots(c.cnText)}</div>
                      <div class="sp-en-block sp-big-en">${this.formatBigSlots(c.enText)}</div>
                      ${this.hideEn ? '<div class="sp-peek-hint">点击中文核对英文</div>' : ''}
                    </div>
                    ${c.note ? `<div class="sp-item-note">${this.escapeHtml(c.note)}</div>` : ''}
                  </div>
                `).join('')}
              </div>
            ` : '<div class="sp-all-done-note">大作文简化版三段骨架已全部背熟 🎉</div>'}
          `) : ''}

          ${showStage('s5') ? this.renderStageSection(STAGE_META[4], plan.stageIds.s5, `
            <div class="sp-stack-list">
              ${plan.s5Values.map((val, vIdx) => {
                const allValIds = [...val.behaviors, ...val.domains, ...val.effects].map(x => x.id);
                const valDone = allValIds.filter(id => this.doneSet.has(id)).length;
                const bVis = val.behaviors.filter(x => !isHiddenByFilter(x.id));
                const dVis = val.domains.filter(x => !isHiddenByFilter(x.id));
                const eVis = val.effects.filter(x => !isHiddenByFilter(x.id));
                if (!bVis.length && !dVis.length && !eVis.length && this.onlyUndone) return '';
                return `
                  <div class="sp-card">
                    <div class="sp-card-head">
                      <div class="sp-card-title-wrap">
                        <strong>顺位 ${vIdx + 1} · ${this.escapeHtml(val.name)}（${this.escapeHtml(val.enName)}）</strong>
                        <span class="sp-prio-badge is-${val.level}">${this.escapeHtml(val.badge)}</span>
                        <span class="sp-sub-muted">${this.escapeHtml(val.topics)}</span>
                      </div>
                      <span class="sp-mini-cnt">${valDone} / ${allValIds.length}</span>
                    </div>
                    <div class="sp-why-tip">${this.escapeHtml(val.reason)}</div>

                    ${this.renderS5SubGroup('具体行为（接 people 后填动词原形 · 精选高通用）', bVis)}
                    ${this.renderS5SubGroup('相关领域（接 National policies on 后填名词短语）', dVis)}
                    ${this.renderS5SubGroup('社会效果（接 by / through 后填 V-ing 短语）', eVis)}
                  </div>
                `;
              }).join('')}
            </div>
          `) : ''}

          ${showStage('s6') ? this.renderStageSection(STAGE_META[5], [], `
            <div class="sp-card">
              <div class="sp-card-head">
                <strong>考前 20 分钟闭卷盲默 & 考场分配指南</strong>
                <div class="sp-card-actions">
                  <button type="button" class="paper-text-btn" id="spStartBlindTestBtn">✨ 开启全页隐藏英文盲默</button>
                  <button type="button" class="paper-text-btn" id="spFilterRemainingBtn">只看未背熟条目</button>
                </div>
              </div>
              <div class="sp-checklist-grid">
                <div class="sp-check-tip">
                  <strong>1. 盲默检验法（20 分钟）</strong>
                  <p>点击右上角「开启全页隐藏英文盲默」，只看中文提示在草稿纸默写：第 1 步首尾段 → 第 2 步「建议＋活动」两套 → 第 4 步大作文 4 空骨架 → 第 5 步「和谐＋文明」行为。卡壳的词条先取消 ✓ 再点「只看未背熟条目」二次巩固。</p>
                </div>
                <div class="sp-check-tip">
                  <strong>2. 考场时间与审题防坑（45 分钟）</strong>
                  <p><strong>小作文（15 分钟 · ~100 词）：</strong>先看收信人决定称呼，再看题干选第 2 步 4 大套路之一，挑第 3 步最贴近的 1–2 个动作，注意 <code>to / could / should</code> 后填动词原形。<br><strong>大作文（30 分钟 · ~170 词）：</strong>先定首段静态（<code>differences</code>）还是动态（<code>changes</code>），三段统一使用同一个【主题词】；【具体行为】接 <code>people</code> 后用原形，【社会效果】接 <code>by</code> 后用 <code>V-ing</code>。</p>
                </div>
              </div>
            </div>
          `) : ''}
        </div>
      `;

      this.bindEvents();
    },

    renderStageSection(meta, ids, innerHtml) {
      const done = ids.filter(id => this.doneSet.has(id)).length;
      return `
        <section class="paper-sheet sp-stage-sheet" id="spStage_${meta.id}">
          <div class="paper-toolbar sp-stage-head">
            <div class="paper-toolbar-left">
              <strong style="font-size:1.05em">${this.escapeHtml(meta.title)}</strong>
              <span class="sp-prio-badge is-${meta.prioLevel}">${this.escapeHtml(meta.prio)}</span>
              <span class="sp-time-badge">约 ${meta.mins} min</span>
            </div>
            <div class="paper-toolbar-right">
              ${ids.length ? `<span class="sp-stage-prog">${done} / ${ids.length} 已背</span>` : ''}
            </div>
          </div>
          <div class="paper-section" style="border-bottom:none">
            <div class="sp-stage-why">${this.escapeHtml(meta.why)}</div>
            ${innerHtml}
          </div>
        </section>
      `;
    },

    renderS5SubGroup(heading, items) {
      if (!items.length) return '';
      return `
        <div class="sp-s5-sub">
          <div class="sp-s5-sub-title">${this.escapeHtml(heading)}</div>
          <div class="sp-card-grid sp-grid-3">
            ${items.map(it => `
              <div class="sp-phrase-card ${this.doneSet.has(it.id) ? 'is-done' : ''}">
                <div class="sp-phrase-head">
                  ${it.scene ? `<span class="op-quick-scene" style="margin-top:0">${this.escapeHtml(it.scene)}</span>` : '<span class="sp-col-tag">语料</span>'}
                  <div class="sp-card-actions">
                    <button type="button" class="clean-link-btn sp-copy-btn" data-raw="${encodeURIComponent(it.en)}">复制</button>
                    ${this.renderCheckBtn(it.id)}
                  </div>
                </div>
                <div class="sp-item-body ${this.revealedKeys.has(it.id) ? 'is-revealed' : ''}" data-reveal-key="${this.escapeHtml(it.id)}">
                  <div class="sp-cn-block" title="${this.hideEn ? '点击中文核对／收起英文' : ''}">${this.escapeHtml(it.zh)}</div>
                  <div class="sp-en-block">${this.escapeHtml(it.en)}</div>
                  ${this.hideEn ? '<div class="sp-peek-hint">点击中文核对英文</div>' : ''}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    },

    bindEvents() {
      const panel = this.container && this.container.querySelector('#spMainPanel');
      if (!panel) return;

      const preserveRender = (resetScroll) => {
        const prev = resetScroll ? 0 : panel.scrollTop;
        this.render();
        const nextPanel = this.container && this.container.querySelector('#spMainPanel');
        if (nextPanel) nextPanel.scrollTop = prev;
      };

      const hideEl = panel.querySelector('#spHideEnToggle');
      if (hideEl) {
        hideEl.addEventListener('change', (e) => {
          this.hideEn = !!e.target.checked;
          if (!this.hideEn) this.revealedKeys.clear();
          try { localStorage.setItem(HIDE_EN_KEY, this.hideEn ? '1' : '0'); } catch (_) {}
          preserveRender(false);
        });
      }

      const undoneEl = panel.querySelector('#spOnlyUndoneToggle');
      if (undoneEl) {
        undoneEl.addEventListener('change', (e) => {
          this.onlyUndone = !!e.target.checked;
          preserveRender(false);
        });
      }

      const resetBtn = panel.querySelector('#spResetDoneBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          this.doneSet.clear();
          this.onlyUndone = false;
          this.saveDoneSet();
          preserveRender(false);
          if (typeof window.showToast === 'function') window.showToast('已重置带背进度');
        });
      }

      panel.querySelectorAll('.sp-stage-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          this.activeStage = btn.dataset.spstage || 'all';
          preserveRender(true);
        });
      });

      panel.querySelectorAll('.sp-bigtpl-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this.bigTplKey = btn.dataset.bigtpl || 'orig';
          try { localStorage.setItem(BIG_TPL_KEY, this.bigTplKey); } catch (_) {}
          preserveRender(false);
        });
      });

      panel.querySelectorAll('.sp-check-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = btn.dataset.spId;
          if (!id) return;
          if (this.doneSet.has(id)) this.doneSet.delete(id);
          else this.doneSet.add(id);
          this.saveDoneSet();
          preserveRender(false);
        });
      });

      panel.querySelectorAll('.sp-copy-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.copyText(decodeURIComponent(btn.dataset.raw || ''), btn);
        });
      });

      panel.querySelectorAll('.sp-item-body').forEach(body => {
        body.addEventListener('click', (e) => {
          if (!this.hideEn) return;
          if (e.target && e.target.closest && e.target.closest('button, a, .sp-en-block')) return;
          if (!e.target || !e.target.closest || !e.target.closest('.sp-cn-block')) return;
          const key = body.dataset.revealKey;
          if (key) {
            if (this.revealedKeys.has(key)) this.revealedKeys.delete(key);
            else this.revealedKeys.add(key);
            body.classList.toggle('is-revealed', this.revealedKeys.has(key));
          } else {
            body.classList.toggle('is-revealed');
          }
        });
      });

      panel.querySelectorAll('.sm-copy-chip').forEach(chip => {
        chip.addEventListener('click', (e) => {
          if (this.hideEn && chip.closest('.sp-item-body') && !chip.closest('.sp-item-body').classList.contains('is-revealed')) {
            return;
          }
          e.stopPropagation();
          this.copyText(chip.dataset.copy || chip.textContent || '', null);
        });
      });

      const blindBtn = panel.querySelector('#spStartBlindTestBtn');
      if (blindBtn) {
        blindBtn.addEventListener('click', () => {
          this.hideEn = true;
          this.revealedKeys.clear();
          this.activeStage = 'all';
          try { localStorage.setItem(HIDE_EN_KEY, '1'); } catch (_) {}
          preserveRender(true);
        });
      }

      const remBtn = panel.querySelector('#spFilterRemainingBtn');
      if (remBtn) {
        remBtn.addEventListener('click', () => {
          this.onlyUndone = true;
          this.activeStage = 'all';
          preserveRender(true);
        });
      }
    }
  };

  window.WritingEn2SprintModule = WritingEn2SprintModule;
})(window);
