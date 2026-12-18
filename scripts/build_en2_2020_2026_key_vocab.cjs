/**
 * Build Curated 2020-2026 Kaoyan English II Key Wordbook (350 words)
 * Strictly sourced from 2020-2026 Reading (stems, options, locate_sentences, passage sentences)
 * and Part B options, with per-sense alignment so each meaning displays its own
 * authentic 2020-2026 exam provenance sentence(s) and Chinese translation.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
global.window = {};
eval(fs.readFileSync(path.join(ROOT, 'data/vocab_nanxiao.js'), 'utf8'));
eval(fs.readFileSync(path.join(ROOT, 'data/vocab_dict.js'), 'utf8'));

const nanxiaoList = global.window.NANXIAO_SUSHUA_VOCAB || [];
const dictObj = global.window.KAOYAN_VOCAB_DICT || {};

const nanxiaoMap = new Map();
for (const item of nanxiaoList) {
  if (item && item.word) {
    nanxiaoMap.set(item.word.toLowerCase().trim(), item);
  }
}

function cleanCn(str) {
  let s = String(str || '').trim();
  if (!s || s.includes('整理中')) return '';
  for (let i = 0; i < 4; i++) {
    s = s.replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2');
  }
  return s.replace(/\s+/g, ' ').trim();
}

function cleanEn(str) {
  return String(str || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const JUNK_GLOSS_RE = /(?:下面结构|永久性军事设施|幻灯片|透明正片|船的载重量|避孕|保护费|的复数|的过去式|的过去分词|的第三人称单数|的现在分词|层组|写有收件人)/;

function normalizePos(rawPos) {
  let p = cleanEn(rawPos || '').toLowerCase().trim();
  if (!p) return '';
  p = p.replace(/\.+$/, '');
  if (p === 'a' || p === 'adj') return 'adj.';
  if (p === 'ad' || p === 'adv') return 'adv.';
  if (p === 'vt' || p === 'vi' || p === 'v') return 'v.';
  if (p === 'n') return 'n.';
  if (p === 'prep') return 'prep.';
  if (p === 'conj') return 'conj.';
  if (p === 'pron') return 'pron.';
  if (p === 'num') return 'num.';
  if (p === 'det') return 'det.';
  if (p === 'int' || p === 'interj') return 'int.';
  if (p === '短语' || p === '词组' || p === '前缀' || p === '后缀') return p;
  return cleanEn(rawPos).trim();
}

function sanitizeSense(raw) {
  let s = cleanCn(raw)
    .replace(/^【[^】]+】\s*/, '')
    .replace(/[（\(]\s*干扰选项\s*[）\)]/g, '')
    .replace(/（[^）]*\.\.\.$/, '')
    .replace(/\([^)]*\.\.\.$/, '')
    .replace(/\.\.\.$/, '')
    .trim();
  const openIdx = s.lastIndexOf('（');
  if (openIdx !== -1 && s.indexOf('）', openIdx) === -1) {
    s = s.slice(0, openIdx).trim();
  }
  // Protect English phrases inside parentheses while normalizing Chinese punctuation & spacing
  const parens = [];
  s = s.replace(/[（\(]([^（）\(\)]+)[）\)]/g, (_, inner) => {
    const cleanedInner = inner.replace(/\s+/g, ' ').trim();
    const idx = parens.length;
    parens.push(`（${cleanedInner}）`);
    return `__PAREN_${idx}__`;
  });
  s = s
    .replace(/\s*[:：;；/／、,，]\s*/g, (m) => {
      if (m.includes('、')) return '、';
      return '；';
    })
    .replace(/\s*([；、])\s*/g, '$1')
    .replace(/；{2,}/g, '；')
    .replace(/^[；;，,、：:]+|[；;，,、：:]+$/g, '')
    .trim();
  s = s.replace(/__PAREN_(\d+)__/g, (_, i) => parens[Number(i)] || '');
  s = s.replace(/（\s+/g, '（').replace(/\s+）/g, '）');
  s = s.replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2');
  s = s.replace(/([、；，：])\s+/g, '$1').replace(/\s+([、；，：])/g, '$1');
  s = s.replace(/^（([a-zA-Z\-]+)）\s*(.+)$/, '$2（$1）');
  return s.replace(/[；;，,]+$/, '').trim();
}

function extractLeadingPosAndDef(rawDef, fallbackPos = '') {
  let pos = normalizePos(fallbackPos);
  let body = cleanCn(rawDef || '');
  const m = body.match(/^(前缀|后缀|短语|词组|adj|adv|vt|vi|pron|conj|prep|num|det|a|ad|v|n)\.?(?:\/(adj|adv|vt|vi|v|n)\.?)?\s*(.+)$/i);
  if (m && (m[3] && /[\u4e00-\u9fff]/.test(m[3]))) {
    const candidatePos = m[2] ? `${m[1]}/${m[2]}` : m[1];
    // Avoid eating real words starting with 'a' or 'n' unless dot or space follows
    const hasDotOrSpace = new RegExp(`^${m[1]}(?:\\.|\\/|\\s)`, 'i').test(body);
    if (hasDotOrSpace) {
      if (!pos) pos = candidatePos.includes('/') ? candidatePos : normalizePos(candidatePos);
      body = m[3].trim();
    }
  }
  return { pos, def: sanitizeSense(body) };
}

// Split slash-POS like "v./n. 发布；签发；问题" or embedded POS like "n. 缺乏；不足；v. 缺乏"
function splitMultiPosSenses(pos, def, freq = 0, meta = {}) {
  const results = [];
  const rawDef = cleanCn(def || '');
  // Case 1: embedded second POS inside def (e.g. "n. 缺乏；不足；v. 缺乏" or "缺乏；不足；v. 缺乏")
  const embeddedParts = rawDef.split(/[；;]\s*(?=(?:adj|adv|vt|vi|pron|conj|prep|a|ad|v|n)\.\s*)/i);
  if (embeddedParts.length > 1) {
    for (let i = 0; i < embeddedParts.length; i++) {
      const part = embeddedParts[i].trim();
      const parsed = extractLeadingPosAndDef(part, i === 0 ? pos : '');
      if (parsed.def && parsed.pos && !parsed.pos.includes('/')) {
        results.push({ pos: parsed.pos, def: parsed.def, freq, ...meta });
      } else if (parsed.def) {
        results.push({ pos: normalizePos(parsed.pos || pos), def: parsed.def, freq, ...meta });
      }
    }
    return results;
  }

  // Case 2: slash POS like "v./n."
  if (pos && pos.includes('/')) {
    const parts = pos.split('/').map(p => normalizePos(p)).filter(Boolean);
    const cleanDef = sanitizeSense(rawDef);
    for (const p of parts) {
      if (cleanDef) results.push({ pos: p, def: cleanDef, freq, ...meta });
    }
    return results;
  }

  const parsed = extractLeadingPosAndDef(rawDef, pos);
  if (parsed.def) {
    results.push({ pos: parsed.pos, def: parsed.def, freq, ...meta });
  }
  return results;
}

// Curated Kaoyan-accurate senses for words whose dictionary/Nanxiao entries were noisy, bloated, or misaligned
const CURATED_SENSE_OVERRIDES = {
  dismiss: [
    { pos: 'v.', def: '不予理会；将……斥为（dismiss as）', freq: 3 },
    { pos: 'v.', def: '解雇；开除', freq: 1 }
  ],
  turn: [
    { pos: 'v.', def: '求助于；转向（turn to）', freq: 3 },
    { pos: 'v.', def: '上交；交出（turn in）', freq: 2 },
    { pos: 'v.', def: '转变；变成', freq: 1 }
  ],
  stand: [
    { pos: 'v.', def: '脱颖而出；突出（stand out）', freq: 3 },
    { pos: 'v.', def: '处于（某种状态或水平）', freq: 2 },
    { pos: 'v.', def: '作为……而存在；象征（stand as）', freq: 1 }
  ],
  switch: [
    { pos: 'v.', def: '转变；转换；切换', freq: 3 },
    { pos: 'n.', def: '转变；切换', freq: 1 }
  ],
  state: [
    { pos: 'v.', def: '陈述；表明；说明', freq: 3 },
    { pos: 'n.', def: '状态；状况；国家', freq: 1 }
  ],
  repeat: [
    { pos: 'adj.', def: '反复的；屡次的（repeated）', freq: 3 },
    { pos: 'v.', def: '重复；重说', freq: 1 }
  ],
  stick: [
    { pos: 'n.', def: '手动挡；变速杆（stick shift）', freq: 2 },
    { pos: 'v.', def: '坚持；粘贴', freq: 1 }
  ],
  status: [
    { pos: 'n.', def: '地位；身份；状况', freq: 3 }
  ],
  struggle: [
    { pos: 'v.', def: '艰难应对；苦苦挣扎', freq: 2 },
    { pos: 'n.', def: '搏斗；博弈；艰难斗争', freq: 2 }
  ],
  thinking: [
    { pos: 'n.', def: '思考；思维；思想观念', freq: 3 }
  ],
  cooperate: [
    { pos: 'v.', def: '合作；协作；配合', freq: 3 }
  ],
  limit: [
    { pos: 'n.', def: '限制；限度', freq: 3 },
    { pos: 'v.', def: '限制；限定', freq: 2, skipNxEx: true }
  ],
  issue: [
    { pos: 'n.', def: '问题；议题', freq: 3 },
    { pos: 'v.', def: '发布；签发', freq: 3 }
  ],
  lack: [
    { pos: 'v.', def: '缺乏；缺少', freq: 3 },
    { pos: 'n.', def: '缺乏；不足', freq: 3 }
  ],
  favor: [
    { pos: 'n.', def: '支持；赞成（in favor of）', freq: 2 },
    { pos: 'v.', def: '青睐；偏爱；有利于', freq: 2 }
  ],
  target: [
    { pos: 'n.', def: '目标；对象', freq: 2 },
    { pos: 'v.', def: '针对；锁定；以……为目标', freq: 2 }
  ],
  treatment: [
    { pos: 'n.', def: '治疗；医疗处理', freq: 2 },
    { pos: 'n.', def: '对待；待遇；处理', freq: 2 }
  ],
  invest: [
    { pos: 'v.', def: '投资（资金）', freq: 2 },
    { pos: 'v.', def: '投入（时间、精力、资源）', freq: 2 }
  ],
  record: [
    { pos: 'n.', def: '记录；档案', freq: 2 },
    { pos: 'n.', def: '最高纪录；创纪录水平', freq: 2 },
    { pos: 'v.', def: '记录；记载', freq: 2 }
  ],
  request: [
    { pos: 'n.', def: '请求；要求', freq: 2 },
    { pos: 'v.', def: '请求；要求', freq: 2 }
  ],
  estimate: [
    { pos: 'v.', def: '估计；估算', freq: 3 },
    { pos: 'n.', def: '估计；估算', freq: 1 }
  ],
  burden: [
    { pos: 'n.', def: '负担；重负；责任', freq: 3 }
  ],
  protection: [
    { pos: 'n.', def: '保护；防护；保护措施', freq: 3 }
  ],
  transparency: [
    { pos: 'n.', def: '透明度；公开度', freq: 3 }
  ],
  topic: [
    { pos: 'n.', def: '话题；主题', freq: 3 }
  ],
  speed: [
    { pos: 'n.', def: '速度；速率', freq: 3 }
  ],
  schedule: [
    { pos: 'n.', def: '时刻表；日程安排；进度表', freq: 3 }
  ],
  saving: [
    { pos: 'n.', def: '储蓄；积蓄（savings）', freq: 3 },
    { pos: 'n.', def: '节约；节省', freq: 1 }
  ],
  optimistic: [
    { pos: 'adj.', def: '乐观的；抱有希望的', freq: 3 }
  ],
  sufficiency: [
    { pos: 'n.', def: '自给自足（self-sufficiency）；充足', freq: 3 }
  ],
  skill: [
    { pos: 'n.', def: '技能；技巧；技艺', freq: 3 }
  ],
  task: [
    { pos: 'n.', def: '任务；工作', freq: 3 }
  ],
  standard: [
    { pos: 'n.', def: '标准；规范；水平', freq: 2 },
    { pos: 'adj.', def: '标准的；常规的', freq: 2 }
  ],
  disruption: [
    { pos: 'n.', def: '中断；扰乱；颠覆性变革', freq: 3 }
  ],
  barely: [
    { pos: 'adv.', def: '仅仅；几乎不；刚过', freq: 2 }
  ],
  immediate: [
    { pos: 'adj.', def: '迫切的；紧迫的；即刻的', freq: 3 }
  ],
  invite: [
    { pos: 'v.', def: '征求；吸引；邀请', freq: 2 }
  ],
  routine: [
    { pos: 'n.', def: '日常惯例；常规安排', freq: 2 },
    { pos: 'adv.', def: '常规地；经常地（routinely）', freq: 2 }
  ],
  claim: [
    { pos: 'v.', def: '声称；主张', freq: 2 },
    { pos: 'n.', def: '声明；宣称；主张', freq: 2 }
  ],
  advance: [
    { pos: 'n.', def: '进步；进展；发展', freq: 2 },
    { pos: 'n.', def: '提前；预先（in advance）', freq: 2 }
  ],
  infrastructure: [
    { pos: 'n.', def: '基础设施', freq: 3 }
  ],
  view: [
    { pos: 'n.', def: '看法；观点；态度', freq: 3 },
    { pos: 'n.', def: '景观；风景；视野', freq: 2 }
  ],
  respond: [
    { pos: 'v.', def: '回应；回答；作出反应', freq: 3 }
  ],
  produce: [
    { pos: 'n.', def: '农产品', freq: 2 },
    { pos: 'v.', def: '生产；制造', freq: 2 },
    { pos: 'v.', def: '产生；造成', freq: 2 },
    { pos: 'v.', def: '筹办；制作（演出、活动）', freq: 1 }
  ],
  engage: [
    { pos: 'v.', def: '与……互动（engage with）', freq: 2 },
    { pos: 'v.', def: '参与；从事（engage in）', freq: 2 }
  ],
  boost: [
    { pos: 'v.', def: '促进；提升；推动', freq: 3 }
  ],
  supply: [
    { pos: 'n.', def: '供应；供给量；储备', freq: 3 },
    { pos: 'v.', def: '供应；提供', freq: 2 }
  ]
};

// Synonym clusters for same-POS deduplication
const SYNONYM_CLUSTERS = [
  ['促进', '提升', '提高', '推动', '增加'],
  ['替换', '取代', '接替'],
  ['确保', '担保', '保证'],
  ['意识', '认识'],
  ['突出', '凸显', '强调'],
  ['运营', '运作', '经营'],
  ['发现', '结果'],
  ['门槛', '阈值', '临界值'],
  ['声誉', '名誉', '名声', '口碑'],
  ['干预', '干涉', '介入'],
  ['每年', '一年一度', '年度'],
  ['股票', '股份'],
  ['规划', '计划', '筹划'],
  ['资金', '经费', '拨款', '专款'],
  ['察觉', '查明', '测出'],
  ['争议', '异议', '质疑'],
  ['相当', '非常', '显著'],
  ['格局', '局面', '形势'],
  ['道德', '伦理'],
  ['稳定', '稳固'],
  ['情感', '感情'],
  ['总体', '整体'],
  ['值钱', '价值高', '有价值'],
  ['保护措施', '安全工作', '安保'],
  ['供给', '供应']
];

// High-value polysemous ("熟词僻义") & core Kaoyan English II words to prioritize even if short
const POLYSEMOUS_AND_ELITE_OVERRIDE = new Set([
  'address', 'account', 'measure', 'conduct', 'critical', 'decline', 'shift', 'prompt',
  'grant', 'yield', 'compromise', 'reflect', 'retain', 'sustain', 'reserve', 'feature',
  'credit', 'burden', 'strike', 'stress', 'scale', 'press', 'pose', 'observe', 'operate',
  'appeal', 'approach', 'concern', 'consume', 'deliver', 'discipline', 'embrace', 'expose',
  'impose', 'issue', 'launch', 'maintain', 'margin', 'means', 'objective', 'pitch',
  'pledge', 'project', 'promote', 'prospect', 'register', 'render', 'resort', 'restore',
  'reverse', 'secure', 'shape', 'spark', 'sponsor', 'spur', 'stage', 'stem', 'strain',
  'subject', 'submit', 'tap', 'term', 'trace', 'track', 'transfer', 'trigger', 'undergo',
  'undermine', 'undertake', 'warrant', 'weigh', 'withdraw', 'gap', 'light', 'boost',
  'charge', 'claim', 'commit', 'engage', 'favor', 'figure', 'frame', 'fund', 'guard',
  'highlight', 'identify', 'impact', 'implement', 'involve', 'justify', 'lack', 'lean',
  'limit', 'match', 'matter', 'mind', 'neglect', 'notice', 'overlook', 'patent',
  'perceive', 'permit', 'persist', 'present', 'preserve', 'prevent', 'process', 'produce',
  'prove', 'pursue', 'rank', 'rate', 'recall', 'recognize', 'record', 'reform', 'regard',
  'regulate', 'reject', 'relate', 'release', 'relieve', 'rely', 'remark', 'remedy',
  'remove', 'replace', 'represent', 'require', 'resist', 'resolve', 'respond', 'restrict',
  'resume', 'reveal', 'review', 'reward', 'rival', 'root', 'rule', 'run', 'rush',
  'sacrifice', 'satisfy', 'seek', 'select', 'sense', 'serve', 'settle', 'share',
  'shelter', 'shrink', 'signal', 'skip', 'solid', 'solve', 'sort', 'source', 'spare',
  'split', 'spread', 'stable', 'stand', 'state', 'steady', 'stick', 'stimulate',
  'stretch', 'struggle', 'suffer', 'suggest', 'suit', 'supply', 'support', 'suppress',
  'surge', 'surpass', 'survey', 'survive', 'suspect', 'suspend', 'switch', 'tackle',
  'target', 'tend', 'test', 'threaten', 'thrive', 'tolerate', 'tough', 'transform',
  'treat', 'trend', 'trial', 'trust', 'turn', 'ultimate', 'unprecedented', 'update',
  'upgrade', 'urge', 'value', 'vary', 'venture', 'view', 'violate', 'virtue', 'vital',
  'voice', 'vulnerable', 'wage', 'warn', 'waste', 'weaken', 'welfare', 'witness', 'worth'
]);

const CURATED_SEEDS = Array.from(new Set([
  ...POLYSEMOUS_AND_ELITE_OVERRIDE,
  // Attitude, tone & academic qualifiers
  'skeptical', 'optimistic', 'pessimistic', 'cautious', 'reluctant', 'hesitant',
  'tolerant', 'controversial', 'indifferent', 'ambiguous', 'subjective', 'pragmatic',
  'rational', 'radical', 'conventional', 'arbitrary', 'prominent', 'prevailing',
  'inevitable', 'indispensable', 'substantial', 'sufficient', 'significant', 'fundamental',
  'crucial', 'relevant', 'valid', 'viable', 'tangible', 'superficial', 'trivial',
  'marginal', 'redundant', 'obsolete', 'chronic', 'severe', 'rigid', 'widespread',
  'isolated', 'deliberate', 'spontaneous', 'simultaneous', 'sustainable', 'resilient',
  'transparent', 'sophisticated', 'versatile', 'vigorous', 'tentative', 'initial',
  'immediate', 'preliminary', 'underlying', 'pervasive', 'intrinsic', 'explicit',
  'implicit', 'plausible', 'compelling', 'anonymous', 'conscious', 'curious',
  'desperate', 'eligible', 'fragile', 'hostile', 'humble', 'immune', 'incentive',
  'modest', 'mutual', 'excessive', 'permanent', 'vulnerable', 'crucial', 'adverse',
  'consistent', 'distinct', 'diverse', 'dominant', 'dramatic', 'dynamic', 'emerging',
  'empirical', 'enthusiastic', 'essential', 'ethical', 'exclusive', 'extensive',
  'flexible', 'fragile', 'genuine', 'inherent', 'innovative', 'intact', 'intensive',
  'legitimate', 'lucrative', 'mandatory', 'notable', 'novel', 'partial', 'passive',
  'profound', 'progressive', 'prospective', 'reliable', 'remarkable', 'scarce',
  'sensitive', 'specific', 'strategic', 'strict', 'subtle', 'superior', 'temporary',
  'uncertain', 'urgent', 'valid', 'valuable', 'visible', 'widespread',

  // High-frequency reading & Part B verbs
  'mitigate', 'alleviate', 'curb', 'hinder', 'hamper', 'restrain', 'constrain',
  'prohibit', 'eliminate', 'eradicate', 'violate', 'contradict', 'dismiss',
  'endorse', 'advocate', 'foster', 'cultivate', 'nurture', 'stimulate', 'accelerate',
  'enhance', 'strengthen', 'reinforce', 'revive', 'adapt', 'adopt', 'modify',
  'revise', 'refine', 'adjust', 'reconcile', 'compensate', 'allocate', 'incorporate',
  'integrate', 'enforce', 'execute', 'comply', 'conform', 'consent', 'consult',
  'assess', 'evaluate', 'estimate', 'interpret', 'distinguish', 'demonstrate',
  'illustrate', 'verify', 'assume', 'speculate', 'anticipate', 'predict', 'acknowledge',
  'attribute', 'derive', 'dedicate', 'devote', 'contribute', 'prioritize', 'facilitate',
  'enable', 'entitle', 'oblige', 'compel', 'discourage', 'deter', 'interfere',
  'intervene', 'manipulate', 'exploit', 'utilize', 'exhaust', 'deprive', 'erode',
  'deteriorate', 'collapse', 'stagnate', 'fluctuate', 'flourish', 'emerge', 'prevail',
  'outweigh', 'exceed', 'exclude', 'exempt', 'substitute', 'supplement', 'confront',
  'overcome', 'withstand', 'resent', 'persuade', 'convince', 'recruit', 'sponsor',
  'subsidize', 'monitor', 'scrutinize', 'inspect', 'diagnose', 'detect', 'uncover',
  'conceal', 'obscure', 'distort', 'exaggerate', 'underestimate', 'overestimate',
  'postpone', 'terminate', 'cease', 'retrieve', 'transmit', 'distribute', 'circulate',
  'coordinate', 'correspond', 'resemble', 'differentiate', 'stabilize', 'minimize',
  'maximize', 'disrupt', 'dismantle', 'accommodate', 'accumulate', 'acknowledge',
  'acquire', 'advise', 'affirm', 'align', 'alter', 'analyze', 'anticipate', 'approve',
  'assert', 'assign', 'assist', 'associate', 'assure', 'attain', 'attract', 'avoid',
  'balance', 'ban', 'boost', 'challenge', 'clarify', 'cooperate', 'cope', 'correct',
  'create', 'criticize', 'damage', 'debate', 'declare', 'decrease', 'defend', 'define',
  'delay', 'demand', 'deny', 'depend', 'deserve', 'design', 'destroy', 'determine',
  'develop', 'devote', 'disagree', 'disappear', 'discover', 'display', 'dispute',
  'dominate', 'doubt', 'drag', 'earn', 'encourage', 'endure', 'ensure', 'establish',
  'evolve', 'examine', 'expand', 'expect', 'explore', 'express', 'extend', 'extract',
  'fail', 'focus', 'force', 'forecast', 'gain', 'generate', 'guarantee', 'handle',
  'harm', 'hesitate', 'ignore', 'improve', 'include', 'increase', 'indicate', 'induce',
  'influence', 'inform', 'initiate', 'insist', 'inspire', 'install', 'intend', 'interact',
  'invest', 'investigate', 'isolate', 'judge', 'launch', 'lead', 'locate', 'lose',
  'lower', 'manage', 'measure', 'mention', 'miss', 'motivate', 'navigate', 'negotiate',
  'obtain', 'occur', 'offer', 'oppose', 'organize', 'participate', 'perform', 'persuade',
  'plan', 'possess', 'practice', 'praise', 'prefer', 'prepare', 'propose', 'protect',
  'provide', 'publish', 'punish', 'question', 'raise', 'reach', 'react', 'realize',
  'receive', 'recommend', 'recover', 'reduce', 'refer', 'reflect', 'refuse', 'remain',
  'remember', 'repair', 'repeat', 'report', 'request', 'research', 'respect', 'result',
  'return', 'rise', 'save', 'search', 'separate', 'settle', 'shift', 'show', 'shrink',

  // High-value Kaoyan nouns & discourse markers
  'infrastructure', 'authority', 'regulation', 'privacy', 'capacity', 'strategy',
  'shortage', 'opposition', 'revenue', 'recession', 'deficit', 'subsidy', 'obstacle',
  'barrier', 'dilemma', 'crisis', 'resistance', 'alternative', 'potential', 'efficiency',
  'awareness', 'trait', 'perception', 'implication', 'insight', 'mechanism', 'prejudice',
  'bias', 'threshold', 'transition', 'productivity', 'priority', 'agency', 'mandate',
  'adjustment', 'acquisition', 'restoration', 'extension', 'interaction', 'surplus',
  'scarcity', 'hazard', 'paradox', 'consensus', 'diversity', 'integrity', 'flexibility',
  'reliability', 'credibility', 'accountability', 'legitimacy', 'autonomy', 'prosperity',
  'equity', 'merit', 'flaw', 'defect', 'proportion', 'criterion', 'premise', 'hypothesis',
  'phenomenon', 'context', 'perspective', 'sentiment', 'reputation', 'commitment',
  'obligation', 'privilege', 'phenomena', 'consequence', 'controversy', 'correlation',
  'criticism', 'decade', 'disruption', 'distribution', 'diversity', 'dividend', 'domain',
  'emphasis', 'employment', 'enterprise', 'enthusiasm', 'equity', 'erosion', 'estimate',
  'evaluation', 'evidence', 'evolution', 'exception', 'expansion', 'expenditure',
  'expertise', 'exposure', 'factor', 'fashion', 'flexibility', 'forecast', 'formation',
  'fraction', 'framework', 'frequency', 'friction', 'frustration', 'function',
  'generation', 'gravity', 'guidance', 'guideline', 'harmony', 'heritage', 'hierarchy',
  'horizon', 'hostility', 'identity', 'illusion', 'immigrant', 'immunity', 'incentive',
  'incidence', 'income', 'index', 'indicator', 'inequality', 'inflation', 'initiative',
  'innovation', 'inspection', 'instance', 'instinct', 'institution', 'instrument',
  'intensity', 'intent', 'intention', 'intervention', 'intuition', 'invention',
  'investment', 'judgment', 'justification', 'landscape', 'legislation', 'liability',
  'likelihood', 'limitation', 'lobby', 'logic', 'loyalty', 'luxury', 'maintenance',
  'majority', 'manipulation', 'milestone', 'minority', 'misconception', 'mobility',
  'momentum', 'monitoring', 'monopoly', 'morality', 'mortality', 'motivation', 'motive',
  'myth', 'necessity', 'negotiation', 'network', 'norm', 'notion', 'obstacle',
  'occupation', 'occurrence', 'outcome', 'outlook', 'output', 'ownership', 'pace',
  'parameter', 'participation', 'partnership', 'passion', 'pattern', 'penalty',
  'pension', 'percentage', 'performance', 'permanence', 'permission', 'persistence',
  'pessimism', 'phase', 'philosophy', 'policy', 'popularity', 'portion', 'position',
  'possibility', 'potential', 'poverty', 'precaution', 'precedent', 'precision',
  'prediction', 'preference', 'prejudice', 'presence', 'pressure', 'prevalence',
  'prevention', 'principle', 'priority', 'probability', 'procedure', 'process',
  'profession', 'profile', 'profit', 'progress', 'prohibition', 'promise', 'promotion',
  'proof', 'property', 'proposal', 'prospect', 'prosperity', 'protection', 'protest',
  'provision', 'psychology', 'publication', 'purpose', 'pursuit', 'qualification',
  'quality', 'quantity', 'quarter', 'quest', 'quota', 'ratio', 'reaction', 'reality',
  'recognition', 'recommendation', 'recovery', 'reduction', 'reference', 'reflection',
  'reform', 'region', 'regulation', 'rejection', 'relation', 'relationship', 'relevance',
  'reliance', 'relief', 'reluctance', 'remark', 'remedy', 'reminder', 'removal',
  'reputation', 'requirement', 'research', 'resemblance', 'reservation', 'residence',
  'resilience', 'resistance', 'resolution', 'resource', 'respect', 'response',
  'responsibility', 'restriction', 'retail', 'retention', 'retirement', 'return',
  'revelation', 'revenue', 'reversal', 'review', 'revision', 'revival', 'revolution',
  'reward', 'rhetoric', 'rigor', 'risk', 'rival', 'routine', 'ruin', 'rumor',
  'sacrifice', 'safety', 'salary', 'sanction', 'satisfaction', 'saving', 'scale',
  'scandal', 'scarcity', 'scenario', 'schedule', 'scheme', 'scholarship', 'scope',
  'scrutiny', 'sector', 'security', 'segment', 'selection', 'sentiment', 'sequence',
  'session', 'settlement', 'severity', 'shadow', 'share', 'shelter', 'shift', 'shock',
  'shortage', 'shortcoming', 'signal', 'significance', 'similarity', 'simplicity',
  'situation', 'skepticism', 'skill', 'slope', 'software', 'solution', 'source',
  'specialty', 'species', 'speculation', 'speed', 'sphere', 'spirit', 'sponsor',
  'stability', 'stack', 'staff', 'stage', 'stake', 'stance', 'standard', 'statement',
  'status', 'stimulus', 'stock', 'storage', 'strain', 'strategy', 'strength', 'stress',
  'stretch', 'strike', 'structure', 'struggle', 'subsidy', 'substance', 'substitute',
  'success', 'succession', 'sufficiency', 'suggestion', 'summary', 'supervision',
  'supplement', 'supply', 'support', 'supposition', 'surface', 'surge', 'surplus',
  'survey', 'survival', 'suspicion', 'sustainability', 'switch', 'symbol', 'symptom',
  'system', 'tactic', 'talent', 'target', 'tariff', 'task', 'taste', 'tax', 'technique',
  'technology', 'temperament', 'tendency', 'tension', 'term', 'territory', 'test',
  'theme', 'theory', 'therapy', 'threat', 'threshold', 'tide', 'tolerance', 'tone',
  'tool', 'topic', 'trace', 'track', 'trade', 'tradition', 'traffic', 'tragedy',
  'trait', 'transaction', 'transfer', 'transformation', 'transition', 'transmission',
  'transparency', 'transport', 'trap', 'treatment', 'trend', 'trial', 'trick',
  'trigger', 'triumph', 'trouble', 'trust', 'truth', 'tuition', 'turbulence',
  'turnout', 'turnover', 'uncertainty', 'undergraduate', 'understanding', 'undertaking',
  'unemployment', 'union', 'unity', 'universe', 'update', 'upgrade', 'urgency',
  'usage', 'utility', 'utilization', 'vacuum', 'validity', 'value', 'variable',
  'variation', 'variety', 'vehicle', 'venture', 'verdict', 'version', 'vessel',
  'veteran', 'viability', 'vice', 'victim', 'victory', 'viewpoint', 'vigor',
  'violation', 'virtue', 'vision', 'vitality', 'voice', 'volume', 'volunteer',
  'vulnerability', 'wage', 'warning', 'warrant', 'waste', 'wealth', 'wear', 'welfare',
  'whereas', 'widely', 'willingness', 'wisdom', 'withdrawal', 'witness', 'workforce',
  'worth', 'yield', 'zone', 'primarily', 'exclusively', 'eventually', 'substantially',
  'considerably', 'dramatically', 'approximately', 'explicitly', 'ironically',
  'literally', 'merely', 'barely', 'despite', 'nonetheless', 'moreover', 'consequently'
]));

// Elementary words & exam stem boilerplate to strictly skip (unless overridden by POLYSEMOUS_AND_ELITE_OVERRIDE)
const EXCLUDE_WORDS = new Set([
  // Exam boilerplate
  'paragraph', 'paragraphs', 'author', 'authors', 'text', 'passage', 'following', 'according',
  'true', 'false', 'title', 'word', 'phrase', 'line', 'sentence', 'meaning', 'closest',
  'refer', 'refers', 'mentioned', 'mention', 'mainly', 'mostly', 'probably', 'likely',
  'best', 'most', 'least', 'example', 'examples', 'based', 'learn', 'learned', 'conclude',
  'inferred', 'infer', 'implies', 'imply', 'suggests', 'suggest', 'shows', 'show',
  'indicates', 'indicate', 'discusses', 'discuss', 'describes', 'describe', 'explains', 'explain',
  'believes', 'believe', 'argues', 'argue', 'thinks', 'think', 'feels', 'feel', 'says', 'say',
  'writes', 'write', 'tells', 'tell', 'gives', 'give', 'makes', 'make', 'takes', 'take',
  'gets', 'get', 'goes', 'go', 'comes', 'come', 'sees', 'see', 'knows', 'know',
  'wants', 'want', 'needs', 'need', 'finds', 'find', 'keeps', 'keep', 'seems', 'seem',
  'helps', 'help', 'starts', 'start', 'reads', 'read', 'holds', 'hold', 'brings', 'bring',

  // Elementary everyday nouns/verbs/adjectives
  'people', 'person', 'man', 'men', 'woman', 'women', 'child', 'children', 'kid', 'kids',
  'teenager', 'adult', 'family', 'parent', 'mother', 'father', 'friend', 'neighbor',
  'student', 'teacher', 'professor', 'doctor', 'driver', 'visitor', 'worker', 'user',
  'public', 'social', 'national', 'local', 'modern', 'personal', 'natural', 'human',
  'good', 'bad', 'great', 'nice', 'fine', 'worst', 'worse', 'high', 'low', 'long', 'short',
  'big', 'small', 'large', 'little', 'new', 'old', 'young', 'right', 'left', 'same',
  'different', 'other', 'another', 'many', 'much', 'more', 'less', 'few', 'several',
  'certain', 'common', 'special', 'general', 'real', 'easy', 'hard', 'difficult',
  'important', 'possible', 'able', 'clear', 'sure', 'free', 'open', 'close', 'early',
  'late', 'full', 'empty', 'simple', 'strong', 'weak', 'heavy', 'dark', 'bright', 'warm',
  'cold', 'hot', 'cool', 'fresh', 'clean', 'dirty', 'safe', 'rich', 'poor', 'happy', 'sad',
  'time', 'year', 'month', 'week', 'day', 'hour', 'minute', 'morning', 'night', 'today',
  'future', 'past', 'history', 'world', 'country', 'city', 'town', 'home', 'house', 'room',
  'school', 'college', 'university', 'class', 'book', 'paper', 'letter', 'name', 'number',
  'part', 'side', 'place', 'area', 'point', 'way', 'thing', 'fact', 'case', 'idea',
  'problem', 'question', 'answer', 'reason', 'result', 'effect', 'cause', 'change', 'plan',
  'order', 'form', 'kind', 'group', 'team', 'party', 'company', 'business', 'market',
  'money', 'price', 'cost', 'pay', 'buy', 'sell', 'spend', 'life', 'live', 'stay', 'move',
  'play', 'walk', 'wait', 'stop', 'begin', 'continue', 'end', 'finish', 'become', 'happen',
  'remain', 'allow', 'let', 'put', 'set', 'try', 'ask', 'talk', 'speak', 'hear', 'listen',
  'watch', 'look', 'expect', 'hope', 'wish', 'love', 'like', 'enjoy', 'hate', 'prefer',
  'choose', 'decide', 'agree', 'mean', 'understand', 'remember', 'forget', 'study', 'teach',
  'report', 'news', 'story', 'program', 'system', 'service', 'product', 'health', 'food',
  'water', 'fruit', 'meat', 'egg', 'eggs', 'coffee', 'tree', 'plant', 'animal', 'climate',
  'weather', 'land', 'street', 'road', 'car', 'train', 'ship', 'plane', 'phone', 'computer',
  'video', 'music', 'art', 'game', 'sport', 'shop', 'store', 'bank', 'office', 'center',
  'library', 'festival', 'timber', 'plastic', 'farming', 'patient', 'green', 'blue', 'red',
  'white', 'black', 'brown', 'color', 'sound', 'voice', 'hand', 'head', 'eye', 'face',
  'heart', 'body', 'power', 'action', 'activity', 'event', 'chance', 'risk', 'danger',
  'peace', 'war', 'law', 'court', 'society', 'community', 'culture', 'education',
  'experience', 'memory', 'brain', 'thought', 'opinion', 'advice', 'suggestion', 'choice',
  'option', 'decision', 'solution', 'method', 'progress', 'detail', 'factor', 'element',
  'quality', 'quantity', 'amount', 'balance', 'relation', 'relationship', 'connection',
  'difference', 'similarity', 'advantage', 'disadvantage', 'benefit', 'profit', 'damage',
  'harm', 'loss', 'threat', 'challenge', 'difficulty', 'trouble', 'pressure', 'fear',
  'anger', 'pain', 'pleasure', 'joy', 'faith', 'respect', 'pride', 'honor', 'freedom',
  'justice', 'equality', 'truth', 'evidence', 'proof', 'model', 'pattern', 'style',
  'habit', 'custom', 'tradition', 'science', 'technology', 'software', 'platform',
  'network', 'channel', 'media', 'website', 'internet', 'email', 'message', 'data',
  'information', 'research', 'survey', 'experiment', 'analysis', 'article', 'project',
  'course', 'lesson', 'degree', 'grade', 'score', 'exam', 'housing', 'teen', 'tipping',
  'humidity', 'workplace', 'healthcare', 'extracurricular', 'adolescence', 'neighborhood',
  'manufacturer', 'environmental', 'environment', 'opportunity', 'responsibility',
  'independence', 'communication', 'organization', 'competition', 'performance', 'management',
  'development', 'investment', 'production', 'consumption', 'population', 'generation',
  'innovation', 'condition', 'situation', 'position', 'location', 'direction', 'purpose',
  'goal', 'aim', 'effort', 'attempt', 'practice', 'training', 'exercise', 'design',
  'structure', 'equipment', 'material', 'resource', 'energy', 'trade', 'export', 'import',
  'income', 'salary', 'tax', 'debt', 'loan', 'reward', 'prize', 'award', 'gift', 'offer',
  'deal', 'contract', 'claim', 'prove', 'warn', 'advise', 'encourage', 'inspire', 'assist',
  'guide', 'protect', 'control', 'handle', 'solve', 'improve', 'increase', 'grow', 'expand',
  'rise', 'reduce', 'decrease', 'drop', 'fall', 'lower', 'avoid', 'escape', 'leave',
  'quit', 'cancel', 'delay', 'miss', 'suffer', 'hurt', 'destroy', 'break', 'waste',
  'earn', 'gain', 'win', 'achieve', 'reach', 'complete', 'succeed', 'success', 'create',
  'invent', 'discover', 'explore', 'search', 'notice', 'check', 'examine', 'compare',
  'judge', 'accept', 'receive', 'refuse', 'deny', 'admit', 'force', 'require', 'need',
  'demand', 'desire', 'wonder', 'consider', 'suppose', 'guess', 'imagine', 'realize',
  'appear', 'look', 'last', 'exist', 'die', 'born', 'occur', 'deliver', 'divide',
  'separate', 'connect', 'link', 'join', 'combine', 'mix', 'add', 'include', 'contain',
  'fill', 'shut', 'lock', 'enter', 'exit', 'arrive', 'visit', 'travel', 'exchange',
  'follow', 'influence', 'affect', 'cause', 'generate', 'build', 'prepare', 'arrange',
  'collect', 'gather', 'publish', 'print', 'inform', 'introduce', 'recommend', 'praise',
  'thank', 'apologize', 'excuse', 'forgive', 'blame', 'complain', 'promise', 'rely',
  'depend', 'count', 'attend', 'participate', 'act', 'behave', 'apply', 'employ',
  'hire', 'fire', 'retire', 'belong', 'own', 'possess', 'fit', 'sit', 'lie', 'sleep',
  'wake', 'wear', 'dress', 'eat', 'feed', 'drink', 'cook', 'sweep', 'lift', 'throw',
  'catch', 'touch', 'shake', 'knock', 'kick', 'jump', 'climb', 'swim', 'fly', 'ride',
  'park', 'cross', 'rush', 'hurry', 'slow', 'pause', 'rest', 'relax', 'laugh', 'smile',
  'cry', 'shout', 'call', 'ring', 'blow', 'burn', 'shine', 'melt', 'freeze', 'boil',
  'dry', 'wet', 'paint', 'sing', 'dance', 'fight', 'kill', 'shoot', 'hunt', 'fish',
  'harvest', 'dig', 'pour', 'fold', 'tie', 'hang', 'hide', 'wrap', 'pack', 'unlock',
  'bend', 'roll', 'spin', 'swing', 'tear', 'crack', 'crash', 'smoke', 'breathe',
  'cough', 'bleed', 'ache', 'sweat', 'tremble', 'nation', 'space', 'quest', 'existing',
  'individual', 'emotion', 'given', 'understanding', 'making', 'driving', 'living',
  'reading', 'better', 'further', 'senior', 'heat', 'staff', 'firm', 'top', 'self',
  'rule', 'sign', 'test', 'list', 'card', 'note', 'check', 'return', 'step', 'rate',
  'average', 'major', 'minor', 'main', 'basic', 'extra', 'final', 'only', 'just',
  'still', 'even', 'also', 'almost', 'nearly', 'quite', 'rather', 'very', 'really',
  'simply', 'quickly', 'slowly', 'usually', 'always', 'often', 'sometimes', 'never',
  'already', 'yet', 'soon', 'later', 'again', 'together', 'alone', 'away', 'down',
  'inside', 'outside', 'above', 'below', 'under', 'over', 'between', 'among',
  'through', 'across', 'around', 'against', 'toward', 'towards', 'during', 'before',
  'after', 'since', 'while', 'because', 'although', 'though', 'however', 'therefore',
  'thus', 'besides', 'instead', 'otherwise', 'unless', 'whether', 'until', 'enough',
  'every', 'each', 'both', 'either', 'neither', 'century', 'industry', 'economy',
  'economic', 'financial', 'commercial', 'corporate', 'private', 'official', 'legal',
  'political', 'historical', 'scientific', 'academic', 'medical', 'technical', 'digital',
  'online', 'global', 'foreign', 'native', 'urban', 'rural', 'domestic', 'central',
  'western', 'eastern', 'southern', 'northern', 'normal', 'regular', 'similar',
  'popular', 'famous', 'serious', 'active', 'positive', 'negative', 'complex',
  'effective', 'helpful', 'useful', 'successful', 'careful', 'responsible', 'necessary',
  'willing', 'ready', 'aware', 'proud', 'afraid', 'worried', 'tired', 'honest',
  'polite', 'smart', 'clever', 'wise', 'brave', 'calm', 'quiet', 'loud', 'fast',
  'quick', 'cheap', 'expensive', 'deep', 'wide', 'narrow', 'thick', 'thin', 'soft',
  'sweet', 'bitter', 'sharp', 'smooth', 'rough', 'crowded', 'ancient', 'recent',
  'current', 'previous', 'former', 'latter', 'single', 'double', 'various',
  'numerous', 'entire', 'whole', 'complete', 'exact', 'direct', 'obvious', 'secret',
  'strange', 'familiar', 'unusual', 'ordinary', 'customer', 'consumer', 'employee',
  'employer', 'manager', 'leader', 'expert', 'scientist', 'researcher', 'artist',
  'editor', 'designer', 'creator', 'owner', 'buyer', 'seller', 'partner', 'member',
  'citizen', 'resident', 'graduate', 'freshman', 'billion', 'million', 'thousand',
  'hundred', 'dozen', 'percent', 'quarter', 'half', 'couple', 'pair', 'triple',
  'first', 'second', 'third', 'fourth', 'ability', 'attention', 'interest', 'nature',
  'safety', 'health', 'decade', 'growth', 'feature', 'record', 'report', 'study',
  'research', 'system', 'result', 'public', 'support', 'offer', 'provide', 'share',
  'follow', 'lead', 'pass', 'serve', 'avoid', 'prevent', 'include', 'involve',
  'require', 'depend', 'exist', 'focus', 'matter', 'care', 'trust', 'doubt',
  'worry', 'smile', 'laugh', 'wait', 'watch', 'listen', 'work', 'turn', 'move',
  'open', 'close', 'show', 'tell', 'ask', 'feel', 'seem', 'keep', 'hold', 'bring',
  'give', 'make', 'take', 'find', 'use', 'know', 'think', 'need', 'want', 'mean'
]);

const EFFECTIVE_CURATED = new Set([...CURATED_SEEDS].filter(w => !EXCLUDE_WORDS.has(w) || POLYSEMOUS_AND_ELITE_OVERRIDE.has(w)));

// Build exact inflection regex for both matching and clean highlighting
function wordRegexFor(w) {
  if (w === 'limit') {
    // Keep `limited` separate since it is its own curated word in the bank
    return new RegExp('\\b(limit(?:s|ing)?)\\b', 'i');
  }
  const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let pattern = `${esc}(?:s|es|ed|d|ing|er|est|ly)?`;
  if (w.endsWith('y') && w.length > 3 && !/[aeiou]y$/i.test(w)) {
    const base = w.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    pattern = `(?:${esc}(?:s|ing)?|${base}i(?:es|ed|ly|er|est))`;
  } else if (w.endsWith('e') && w.length > 3) {
    const base = w.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    pattern = `(?:${esc}(?:s|d|ly)?|${base}(?:ing|ed|es|er|est))`;
  }
  return new RegExp(`\\b(${pattern})\\b`, 'i');
}

const candidateRegexes = new Map();
for (const w of EFFECTIVE_CURATED) {
  candidateRegexes.set(w, wordRegexFor(w));
}
for (const item of nanxiaoList) {
  const w = (item.word || '').toLowerCase().trim();
  if (!w || !/^[a-z]{5,}$/.test(w)) continue;
  if (EXCLUDE_WORDS.has(w) && !POLYSEMOUS_AND_ELITE_OVERRIDE.has(w)) continue;
  if (!candidateRegexes.has(w)) candidateRegexes.set(w, wordRegexFor(w));
}

const occMap = new Map(); // word -> Array<occ>
const synHitMap = new Map(); // word -> Set<year>
const paraVocabMap = new Map(); // word -> Array<{ year, tid, pid, pos, def }>

function recordOcc(word, occ) {
  if (!occMap.has(word)) occMap.set(word, []);
  occMap.get(word).push(occ);
}

function scanTextForCandidates(text, callback) {
  const clean = cleanEn(text);
  if (!clean) return;
  for (const [w, re] of candidateRegexes.entries()) {
    const gRe = new RegExp(re.source, 'gi');
    let m;
    while ((m = gRe.exec(clean)) !== null) {
      const idx = m.index || 0;
      const matched = m[1];
      // Guard against known proper-noun false hits
      if (w === 'switch' && /^switch\s+ventures\b/i.test(clean.slice(idx))) continue;
      if (w === 'state' && /\bunited\s+states\b/i.test(clean.slice(Math.max(0, idx - 8), idx + matched.length + 2))) continue;
      if (w === 'respond' && /^response/i.test(matched)) continue;
      callback(w, matched, idx, clean);
      break;
    }
  }
}

function normSnippetKey(str) {
  return String(str || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function splitEnSentences(text) {
  const clean = cleanEn(text);
  if (!clean) return [];
  return clean
    .split(/(?<=[.!?]["”’']?)\s+(?=[A-Z"“‘'\[])/)
    .map(s => s.trim())
    .filter(Boolean);
}

function splitCnSentences(text) {
  const clean = cleanCn(text);
  if (!clean) return [];
  return clean
    .replace(/([。！？][”’"]?)(?=[\u4e00-\u9fff“"‘'A-Za-z])/g, '$1\n')
    .split('\n')
    .map(s => s.trim())
    .filter(s => s && !/^[”’"]$/.test(s));
}

function balanceOuterQuotes(s, isCn = false) {
  let out = String(s || '').trim();
  const count = (str, ch) => (str.split(ch).length - 1);
  // Curly double quotes
  const openC = count(out, '“');
  const closeC = count(out, '”');
  if (openC === closeC + 1) {
    const lastOpen = out.lastIndexOf('“');
    if (lastOpen !== -1 && openC === 1) {
      out = out.slice(0, lastOpen) + out.slice(lastOpen + 1);
    } else if (lastOpen !== -1) {
      out = out.replace(/([.!?。！？]?)$/, '”$1');
      out = out.replace(/([.!?。！？])”$/, '$1”');
    }
  } else if (closeC === openC + 1) {
    const firstClose = out.indexOf('”');
    if (firstClose !== -1 && closeC === 1) {
      out = out.slice(0, firstClose) + out.slice(firstClose + 1);
    } else if (firstClose !== -1) {
      out = `“${out}`;
    }
  }
  // Straight double quotes
  const straight = count(out, '"');
  if (straight % 2 === 1) {
    if (out.startsWith('"')) out = out.slice(1).trim();
    else if (out.endsWith('"')) out = out.slice(0, -1).trim();
  }
  if (!isCn) {
    out = out.replace(/:\s+$/, '.').trim();
  } else {
    out = out.replace(/：\s*$/, '。').trim();
  }
  return out;
}

// Stage 1: Pick the single English sentence containing the word and its aligned Chinese translation
function extractSingleSentenceForWord(enText, cnText, wordRegex, passageSentences = []) {
  const enClean = cleanEn(enText);
  const cnClean = cleanCn(cnText);
  if (!enClean) return { en: '', cn: '' };

  const enParts = splitEnSentences(enClean);
  if (enParts.length <= 1) return { en: enClean, cn: cnClean };

  let matchIdx = enParts.findIndex(p => wordRegex.test(p));
  if (matchIdx === -1) matchIdx = 0;
  const chosenEn = enParts[matchIdx];
  const chosenKey = normSnippetKey(chosenEn);
  const probe = chosenKey.slice(0, 32);

  // Prefer exact 1-to-1 passage sentence translation when available
  if (probe.length >= 16 && Array.isArray(passageSentences)) {
    for (const ps of passageSentences) {
      const pk = normSnippetKey(ps.text);
      if (pk && (pk.includes(probe) || (chosenKey.length >= 20 && probe.length >= 16 && chosenKey.includes(pk.slice(0, 32))))) {
        if (ps.translation) return { en: chosenEn, cn: ps.translation };
      }
    }
  }

  // Fallback: split Chinese by sentence terminators and pick proportional index
  const cnParts = splitCnSentences(cnClean);
  if (cnParts.length === enParts.length && cnParts[matchIdx]) {
    return { en: chosenEn, cn: cnParts[matchIdx] };
  }
  if (cnParts.length > 1) {
    const enMidRatio = enClean.indexOf(chosenEn) / Math.max(1, enClean.length);
    let offset = 0;
    let bestCn = cnParts[0];
    let bestDist = 999;
    for (const cp of cnParts) {
      const cpRatio = offset / Math.max(1, cnClean.length);
      const dist = Math.abs(cpRatio - enMidRatio);
      if (dist < bestDist) {
        bestDist = dist;
        bestCn = cp;
      }
      offset += cp.length;
    }
    return { en: chosenEn, cn: bestCn };
  }
  return { en: chosenEn, cn: cnClean };
}

function trimEdgePunctEn(s) {
  return String(s || '')
    .replace(/^[\s,;:—–\-]+/, '')
    .replace(/[\s,;—–\-]+$/, '')
    .trim();
}

function trimEdgePunctCn(s) {
  return String(s || '')
    .replace(/^[\s，；：。、—–\-……]+/, '')
    .replace(/[\s，；：、—–\-……]+$/, '')
    .trim();
}

function hasBalancedDelims(s) {
  let p1 = 0, p2 = 0, qCurly = 0, qStraight = 0;
  for (const ch of String(s || '')) {
    if (ch === '(') p1++;
    else if (ch === ')') p1--;
    else if (ch === '（') p2++;
    else if (ch === '）') p2--;
    else if (ch === '“') qCurly++;
    else if (ch === '”') qCurly--;
    else if (ch === '"') qStraight++;
    if (p1 < 0 || p2 < 0 || qCurly < 0) return false;
  }
  return p1 === 0 && p2 === 0 && qCurly === 0 && (qStraight % 2 === 0);
}

// Find top-level match ranges outside parentheses and double quotes
function findTopLevelSplits(str, re) {
  const s = String(str || '');
  const flags = re.flags.includes('g') ? re.flags : re.flags + 'g';
  const gRe = new RegExp(re.source, flags);
  const splits = [];
  let m;
  while ((m = gRe.exec(s)) !== null) {
    const pos = m.index;
    let p1 = 0, p2 = 0, qCurly = 0, qStraight = 0;
    for (let i = 0; i < pos; i++) {
      const ch = s[i];
      if (ch === '(') p1++;
      else if (ch === ')') p1 = Math.max(0, p1 - 1);
      else if (ch === '（') p2++;
      else if (ch === '）') p2 = Math.max(0, p2 - 1);
      else if (ch === '“') qCurly++;
      else if (ch === '”') qCurly = Math.max(0, qCurly - 1);
      else if (ch === '"') qStraight ^= 1;
    }
    if (p1 === 0 && p2 === 0 && qCurly === 0 && qStraight === 0) {
      splits.push({ start: pos, end: pos + m[0].length, match: m[0] });
    }
  }
  return splits;
}

function stripLeadingConnectorEn(s) {
  return String(s || '')
    .replace(/^(?:but|and|yet|so|while|whereas|although|though|because)\s+/i, '')
    .trim();
}

function isCompleteEnClause(raw, wordRegex, isAndRightSide = false) {
  const c = stripLeadingConnectorEn(trimEdgePunctEn(raw));
  if (!c || !wordRegex.test(c)) return false;
  const words = c.split(/\s+/).filter(Boolean);
  if (words.length < (isAndRightSide ? 6 : 5)) return false;
  if (!hasBalancedDelims(c)) return false;
  // Reject dangling endings
  if (/\b(?:a|an|the|to|of|in|on|at|for|with|from|by|as|or|and|but|that|which|who|whose|is|are|was|were|be|been|has|have|had|than|into|about|over|under|between|through)$/i.test(c.replace(/[.!?]+$/, ''))) {
    return false;
  }
  // Reject relative/list fragments
  if (/^(?:which|who|whom|whose|that|including|such as|especially|particularly|notably|for example|for instance)\b/i.test(c)) {
    return false;
  }
  // For ", and " right-hand clauses, avoid bare infinitives/gerunds/participles that lack a subject
  if (isAndRightSide && /^[a-z]+ing\b/i.test(c)) return false;
  return true;
}

function cleanEnClause(raw) {
  let c = stripLeadingConnectorEn(trimEdgePunctEn(raw));
  // Strip single unmatched outer quote
  if (/^[“"]/.test(c) && !/[”"]/.test(c.slice(1))) c = c.slice(1).trim();
  if (/[”"]$/.test(c) && !/^[“"]/.test(c.slice(0, -1))) c = c.slice(0, -1).trim();
  c = trimEdgePunctEn(c);
  if (!c) return '';
  if (/^[a-z]/.test(c)) c = c[0].toUpperCase() + c.slice(1);
  if (!/[.!?]["”’']?$/.test(c)) c += '.';
  return c;
}

function cleanCnClause(raw) {
  let c = trimEdgePunctCn(raw)
    .replace(/^(?:但是|但|并且|而且|然而|不过|因此|所以|因为|由于|虽然|尽管|而|并)[，,]?\s*/, '')
    .trim();
  if (/^[“"]/.test(c) && !/[”"]/.test(c.slice(1))) c = c.slice(1).trim();
  if (/[”"]$/.test(c) && !/^[“"]/.test(c.slice(0, -1))) c = c.slice(0, -1).trim();
  c = trimEdgePunctCn(c);
  if (!c) return '';
  if (!/[。！？]["”’']?$/.test(c)) c += '。';
  return c;
}

function splitAtIndices(str, splits) {
  const parts = [];
  let prev = 0;
  for (const sp of splits) {
    parts.push(str.slice(prev, sp.start).trim());
    prev = sp.end;
  }
  parts.push(str.slice(prev).trim());
  return parts;
}

const CLAUSE_SPLIT_RULES = [
  { name: 'semicolon', enRe: /;\s+/g, cnRe: /；/g, isAnd: false },
  { name: 'emdash', enRe: /\s*—\s*/g, cnRe: /——/g, isAnd: false },
  { name: 'but', enRe: /,\s+(?=(?:but|yet)\s+)/gi, cnRe: /，(?=但(?:是)?|然而|不过|却)/g, isAnd: false },
  { name: 'while', enRe: /,\s+(?=(?:while|whereas)\s+)/gi, cnRe: /，(?=而|尽管|然而)/g, isAnd: false },
  { name: 'although', enRe: /,\s+(?=(?:although|though)\s+)/gi, cnRe: /，(?=虽然|尽管|不过)/g, isAnd: false },
  { name: 'so', enRe: /,\s+(?=so\s+)/gi, cnRe: /，(?=因此|所以)/g, isAnd: false },
  { name: 'because', enRe: /,\s+(?=because\s+)/gi, cnRe: /，(?=因为|由于)/g, isAnd: false },
  { name: 'and', enRe: /,\s+(?=and\s+)/gi, cnRe: /，(?=并且|而且|并|而)/g, isAnd: true }
];

// Stage 2: Extract a grammatically complete sentence or independent clause — NEVER bluntly truncate!
function shortenSentencePair(enText, cnText, word, senseDef, channel) {
  const re = wordRegexFor(word);
  let en = cleanEn(enText);
  let cn = cleanCn(cnText);

  if (channel === 'reading_option') {
    if (en.length <= 150) return { sentence: en, translation: cn };
    // Try keeping only the complete option clause after "→ [X] " if it contains the word
    const arrowIdx = en.indexOf('→ [');
    if (arrowIdx !== -1) {
      const optPart = en.slice(arrowIdx + 2).trim();
      if (re.test(optPart)) {
        const cnArrow = cn.indexOf('→ [');
        const cnOpt = cnArrow !== -1 ? cn.slice(cnArrow + 2).trim() : cn;
        return { sentence: optPart, translation: cnOpt };
      }
    }
    // Strip leading boilerplate only when both EN and CN match cleanly
    const stemBoilerEn = /^(?:According to [^,]+,\s*|It can be (?:learned|inferred|concluded) from [^ ]+ [^ ]+ that\s*)/i;
    const stemBoilerCn = /^(?:根据[^，]+，|从[^，]+可以(?:得知|推断|看出)，?)/;
    if (stemBoilerEn.test(en) && stemBoilerCn.test(cn)) {
      const tEn = en.replace(stemBoilerEn, '').trim();
      const tCn = cn.replace(stemBoilerCn, '').trim();
      if (tEn && tCn && re.test(tEn) && hasBalancedDelims(tEn)) {
        en = /^[a-z]/.test(tEn) ? tEn[0].toUpperCase() + tEn.slice(1) : tEn;
        cn = tCn;
      }
    }
    return { sentence: en, translation: cn };
  }

  // Always isolate a single complete sentence first
  const single = extractSingleSentenceForWord(en, cn, re, []);
  en = balanceOuterQuotes(single.en, false);
  cn = balanceOuterQuotes(single.cn, true);

  // Already concise enough as a complete sentence
  if (en.length <= 130) {
    return { sentence: en, translation: cn };
  }

  // Try grammatically complete independent-clause extraction aligned with the same Chinese connector
  for (const rule of CLAUSE_SPLIT_RULES) {
    const enSplits = findTopLevelSplits(en, rule.enRe);
    if (enSplits.length === 0) continue;

    const enParts = splitAtIndices(en, enSplits);
    const targetIdx = enParts.findIndex(p => re.test(p));
    if (targetIdx === -1) continue;

    const rawEnClause = enParts[targetIdx];
    // For "and", require subject-verb length on whichever side we pick (strictest on right side)
    if (!isCompleteEnClause(rawEnClause, re, rule.isAnd && targetIdx > 0)) continue;
    const cleanedEn = balanceOuterQuotes(cleanEnClause(rawEnClause), false);
    if (!cleanedEn || cleanedEn.length >= en.length - 12 || cleanedEn.length > 195) continue;

    const cnSplits = findTopLevelSplits(cn, rule.cnRe);
    let cleanedCn = '';
    if (cnSplits.length === enSplits.length) {
      const cnParts = splitAtIndices(cn, cnSplits);
      const rawCnClause = cnParts[targetIdx];
      if (rawCnClause && hasBalancedDelims(rawCnClause)) {
        cleanedCn = balanceOuterQuotes(cleanCnClause(rawCnClause), true);
      }
    } else if (cnSplits.length === 1 && enSplits.length === 1) {
      const cnParts = splitAtIndices(cn, cnSplits);
      const rawCnClause = cnParts[targetIdx];
      if (rawCnClause && hasBalancedDelims(rawCnClause)) {
        cleanedCn = balanceOuterQuotes(cleanCnClause(rawCnClause), true);
      }
    }

    // Only accept the clause split if Chinese was also cleanly matched at the same structural boundary
    if (cleanedCn && cleanedCn.length >= 6 && hasBalancedDelims(cleanedCn) && hasBalancedDelims(cleanedEn)) {
      return { sentence: cleanedEn, translation: cleanedCn };
    }
  }

  // Fallback: keep the FULL single sentence & its FULL Chinese translation intact (no blunt slicing!)
  return { sentence: en, translation: cn };
}

for (let year = 2020; year <= 2026; year++) {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', `${year}.json`), 'utf8'));

  for (const t of (data.texts || [])) {
    const tid = t.text_id || 1;
    const passageSentences = (t.sentences || []).map(s => ({
      text: cleanEn(s.text),
      translation: cleanCn(s.translation)
    })).filter(s => s.text && s.translation);

    // Index paragraphs[].vocabulary for clean paragraph-level human annotations
    const paraWordAnnots = new Map(); // `${pid}:${w}` -> { pos, def }
    for (const p of (t.paragraphs || [])) {
      const pid = Number(p.pid) || 0;
      for (const v of (p.vocabulary || [])) {
        if (!v || !v.word || !v.definition) continue;
        const rawW = String(v.word).toLowerCase().trim();
        const defClean = sanitizeSense(v.definition);
        if (!defClean || /【|】/.test(v.definition)) continue;
        if (JUNK_GLOSS_RE.test(defClean)) continue;
        if (!/^[a-z-]+$/.test(rawW) || !candidateRegexes.has(rawW)) continue;

        let matchedKey = rawW;
        const parsed = extractLeadingPosAndDef(defClean, v.pos || '');
        const posClean = parsed.pos;
        const defBody = parsed.def;
        if (!defBody || /[\u4e00-\u9fff]/.test(defBody) === false) continue;

        paraWordAnnots.set(`${pid}:${matchedKey}`, { pos: posClean, def: defBody });
        if (!paraVocabMap.has(matchedKey)) paraVocabMap.set(matchedKey, []);
        paraVocabMap.get(matchedKey).push({ year, tid, pid, pos: posClean, def: defBody });
      }
    }

    // 1 & 2 & 4: Questions (Options, Stems, Synonym Pairs, Locate Sentences)
    for (const q of (t.questions || [])) {
      const qid = q.qid;
      const stemEn = cleanEn(q.stem);
      const stemCn = cleanCn(q.stem_cn);

      for (const sp of (q.synonym_pairs || [])) {
        scanTextForCandidates(`${sp.source || ''} ${sp.target || ''}`, (w) => {
          if (!synHitMap.has(w)) synHitMap.set(w, new Set());
          synHitMap.get(w).add(year);
        });
      }

      for (const opt of (q.options || [])) {
        const optEn = cleanEn(opt.text);
        const optCn = cleanCn(opt.text_cn);
        const isCorrect = Boolean(opt.is_correct || (q.answer && opt.key === q.answer));
        const combinedEn = /_{2,}/.test(stemEn)
          ? stemEn.replace(/_{2,}/, `[${opt.key}] ${optEn}`)
          : `${stemEn} → [${opt.key}] ${optEn}`;
        const combinedCn = (stemCn && optCn)
          ? (/_{2,}/.test(stemCn) ? stemCn.replace(/_{2,}/, `【${optCn}】`) : `${stemCn} → [${opt.key}] ${optCn}`)
          : (optCn || stemCn);
        if (!combinedEn || !combinedCn) continue;
        const prov = `${year} · 阅读 Text ${tid} · 第${qid}题 选项[${opt.key}]${isCorrect ? ' (正解)' : ''}`;

        scanTextForCandidates(optEn, (w, matchedForm, idx, textFull) => {
          recordOcc(w, {
            year,
            tid,
            pid: Number(q.locate_pid) || 0,
            channel: 'reading_option',
            priority: isCorrect ? 100 : 92,
            isQuestionOrOption: true,
            sentence: combinedEn,
            translation: combinedCn,
            provenance: prov,
            matchedForm,
            localCtx: textFull.slice(Math.max(0, idx - 24), idx + matchedForm.length + 24),
            exactParaSense: null
          });
        });
      }

      if (stemEn && stemCn) {
        scanTextForCandidates(stemEn, (w, matchedForm, idx, textFull) => {
          recordOcc(w, {
            year,
            tid,
            pid: Number(q.locate_pid) || 0,
            channel: 'reading_stem',
            priority: 95,
            isQuestionOrOption: true,
            sentence: stemEn,
            translation: stemCn,
            provenance: `${year} · 阅读 Text ${tid} · 第${qid}题 题干`,
            matchedForm,
            localCtx: textFull.slice(Math.max(0, idx - 24), idx + matchedForm.length + 24),
            exactParaSense: null
          });
        });
      }

      const locEn = cleanEn(q.locate_sentence);
      const locCn = cleanCn(q.locate_sentence_cn);
      if (locEn && locCn) {
        scanTextForCandidates(locEn, (w, matchedForm, idx, textFull) => {
          const lp = Number(q.locate_pid) || 0;
          const single = extractSingleSentenceForWord(locEn, locCn, wordRegexFor(w), passageSentences);
          recordOcc(w, {
            year,
            tid,
            pid: lp,
            channel: 'locate_sentence',
            priority: 76,
            isQuestionOrOption: false,
            sentence: single.en || locEn,
            translation: single.cn || locCn,
            provenance: `${year} · 阅读 Text ${tid} · 第${qid}题 原文定位句`,
            matchedForm,
            localCtx: textFull.slice(Math.max(0, idx - 24), idx + matchedForm.length + 24),
            exactParaSense: paraWordAnnots.get(`${lp}:${w}`) || null
          });
        });
      }
    }

    // 5: Reading passage sentences (carries exact sentence-level Chinese translations + para vocab tags)
    for (const s of (t.sentences || [])) {
      const sEn = cleanEn(s.text);
      const sCn = cleanCn(s.translation);
      if (!sEn || !sCn) continue;
      const pid = Number(s.pid) || 0;
      scanTextForCandidates(sEn, (w, matchedForm, idx, textFull) => {
        const annot = paraWordAnnots.get(`${pid}:${w}`) || null;
        recordOcc(w, {
          year,
          tid,
          pid,
          channel: 'passage_sentence',
          priority: annot ? 70 : 56,
          isQuestionOrOption: false,
          sentence: sEn,
          translation: sCn,
          provenance: `${year} · 阅读 Text ${tid} · 第${pid + 1}段原文`,
          matchedForm,
          localCtx: textFull.slice(Math.max(0, idx - 24), idx + matchedForm.length + 24),
          exactParaSense: annot
        });
      });
    }
  }

  // 3: Part B options / headings
  const pb = data.part_b;
  if (pb && pb.options) {
    for (const [key, optText] of Object.entries(pb.options)) {
      const optEn = cleanEn(optText);
      const optCn = cleanCn((pb.options_cn && pb.options_cn[key]) || '');
      if (!optEn || !optCn) continue;
      scanTextForCandidates(optEn, (w, matchedForm, idx, textFull) => {
        recordOcc(w, {
          year,
          tid: 0,
          pid: 0,
          channel: 'part_b_option',
          priority: 90,
          isQuestionOrOption: true,
          sentence: `[选项 ${key}] ${optEn}`,
          translation: optCn,
          provenance: `${year} · 新题型 Part B · 选项[${key}]`,
          matchedForm,
          localCtx: textFull.slice(Math.max(0, idx - 24), idx + matchedForm.length + 24),
          exactParaSense: null
        });
      });
    }
  }
}

// Parse all candidate senses for a word
function parseNanxiaoSenses(word, nx) {
  const senses = [];
  if (!nx || !Array.isArray(nx.examUses)) return senses;
  nx.examUses.forEach((rawUse, idx) => {
    if (typeof rawUse !== 'string') return;
    let s = rawUse.trim().replace(/^\d+\.\s*/, '');
    let freq = 0;
    const fm = s.match(/[（\(]\s*(\d+)\s*[）\)]/);
    if (fm) {
      freq = parseInt(fm[1], 10) || 0;
      s = s.substring(0, fm.index).trim();
    }
    const ex = Array.isArray(nx.examples) && nx.examples[idx] ? nx.examples[idx] : null;
    const splitItems = splitMultiPosSenses('', s, freq, {
      nanxiaoExEn: ex ? cleanEn(ex.en) : '',
      nanxiaoExProv: ex ? String(ex.provenance || '') : ''
    });
    for (const it of splitItems) {
      if (it.def && !JUNK_GLOSS_RE.test(it.def)) senses.push(it);
    }
  });
  return senses;
}

function areSamePosSensesDuplicate(defA, defB) {
  const strip = (s) => String(s || '')
    .replace(/（[^）]*）|\([^)]*\)/g, '')
    .replace(/[a-zA-Z\.\-\/\d]+/g, '');
  const aCore = strip(defA).replace(/[；;，,。、：\s]+/g, '');
  const bCore = strip(defB).replace(/[；;，,。、：\s]+/g, '');
  if (!aCore || !bCore) return false;
  if (aCore === bCore) return true;
  if (aCore.includes(bCore) && bCore.length >= 2) return true;
  if (bCore.includes(aCore) && aCore.length >= 2) return true;
  if (aCore.slice(0, 2).length === 2 && aCore.slice(0, 2) === bCore.slice(0, 2)) return true;

  const chunksOf = (s) => strip(s)
    .split(/[；;，,、。：\s]+/)
    .map(c => c.trim())
    .filter(c => /[\u4e00-\u9fff]{2,}/.test(c));
  const aChunks = chunksOf(defA);
  const bChunks = chunksOf(defB);
  for (const ac of aChunks) {
    for (const bc of bChunks) {
      if (ac === bc || (ac.length >= 2 && bc.includes(ac)) || (bc.length >= 2 && ac.includes(bc))) return true;
    }
  }

  for (const cluster of SYNONYM_CLUSTERS) {
    const aHits = cluster.some(t => aCore.includes(t));
    const bHits = cluster.some(t => bCore.includes(t));
    if (aHits && bHits) return true;
  }
  return false;
}

function buildCandidateSenses(word) {
  const nx = nanxiaoMap.get(word);
  const dict = dictObj[word];
  const paraAnnots = paraVocabMap.get(word) || [];

  // Use curated overrides directly when available for guaranteed precision
  if (CURATED_SENSE_OVERRIDES[word]) {
    const parsedNx = parseNanxiaoSenses(word, nx);
    return CURATED_SENSE_OVERRIDES[word].map(cs => {
      const matchedNx = cs.skipNxEx ? null : parsedNx.find(p => normalizePos(p.pos) === normalizePos(cs.pos) && areSamePosSensesDuplicate(p.def, cs.def));
      return {
        pos: normalizePos(cs.pos),
        def: sanitizeSense(cs.def),
        freq: cs.freq || (matchedNx ? matchedNx.freq : 1),
        nanxiaoExEn: matchedNx ? matchedNx.nanxiaoExEn : '',
        nanxiaoExProv: matchedNx ? matchedNx.nanxiaoExProv : ''
      };
    });
  }

  const rawSenses = [];
  const seenKeys = new Set();
  const pushSense = (pos, def, freq = 0, meta = {}) => {
    const splitItems = splitMultiPosSenses(pos, def, freq, meta);
    for (const item of splitItems) {
      const d = sanitizeSense(item.def);
      if (!d || JUNK_GLOSS_RE.test(d)) continue;
      const p = normalizePos(item.pos || (dict && dict.pos) || '');
      const normCore = d.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/[；;，,。、\s]+/g, '');
      if (!normCore) continue;
      const dupKey = `${p}:${normCore.slice(0, 12)}`;
      if (seenKeys.has(dupKey)) continue;
      let dup = false;
      for (const existing of rawSenses) {
        if (existing.pos === p && areSamePosSensesDuplicate(existing.def, d)) {
          dup = true;
          break;
        }
      }
      if (dup) continue;
      seenKeys.add(dupKey);
      rawSenses.push({
        pos: p,
        def: d,
        freq: item.freq || freq,
        nanxiaoExEn: item.nanxiaoExEn || '',
        nanxiaoExProv: item.nanxiaoExProv || ''
      });
    }
  };

  for (const s of parseNanxiaoSenses(word, nx)) {
    pushSense(s.pos, s.def, s.freq, s);
  }

  for (const a of paraAnnots) {
    pushSense(a.pos, a.def, 1);
  }

  if (rawSenses.length === 0 && nx && nx.meaning) {
    for (const part of cleanCn(nx.meaning).split(/[；;]/)) {
      pushSense('', part, Number(nx.freq) || 1);
    }
  }

  if (rawSenses.length === 0 && dict && (dict.def || dict.full)) {
    const rawDict = sanitizeSense(dict.def || dict.full);
    const dPos = dict.pos ? normalizePos(String(dict.pos)) : '';
    pushSense(dPos, rawDict, 1);
  }

  return rawSenses;
}

// Extract Chinese semantic tokens (2-char bigrams + segmented chunks) for matching a sense to a sentence translation
function extractCnMatchTokens(defText) {
  const cleaned = String(defText || '')
    .replace(/（[^）]*）|\([^)]*\)/g, ' ')
    .replace(/[a-zA-Z\.\-\/\d]+/g, ' ');
  const chunks = cleaned
    .split(/[；;，,、。：:！？\s……]+/)
    .map(c => c.replace(/^(的|地|得|了|着|过|与|和|或|被|把|将|向|对|给|在|为|由|所|使|让|之)/, '').replace(/(的|地|得|了|着|过|者|性)$/, '').trim())
    .filter(c => /[\u4e00-\u9fff]{2,}/.test(c));

  const bigrams = new Set();
  for (const c of chunks) {
    const chars = c.match(/[\u4e00-\u9fff]/g) || [];
    for (let i = 0; i < chars.length - 1; i++) {
      bigrams.add(chars[i] + chars[i + 1]);
    }
  }
  return { chunks: Array.from(new Set(chunks)), bigrams: Array.from(bigrams) };
}

function estimateInflectionPos(word, occ) {
  const form = (occ.matchedForm || '').toLowerCase();
  const ctx = (occ.localCtx || '').toLowerCase();
  const wEsc = form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  if (form.endsWith('ly') && !word.endsWith('ly')) return 'adv';
  if ((form.endsWith('ed') || form.endsWith('ing')) && !word.endsWith('ed') && !word.endsWith('ing')) {
    if (new RegExp(`\\b(the|a|an)\\s+${wEsc}\\b`).test(ctx) && form.endsWith('ing')) return 'n';
    return 'v';
  }
  if (new RegExp(`\\b(to|will|would|can|could|should|must|may|might|not)\\s+${wEsc}\\b`).test(ctx)) return 'v';
  if (new RegExp(`\\b(the|a|an|this|that|these|those|his|her|their|its|our|my|any|some|no)\\s+${wEsc}\\b`).test(ctx)) return 'n';
  return '';
}

function posCompatible(sensePos, infPos) {
  if (!sensePos || !infPos) return 0;
  const sp = sensePos.toLowerCase();
  if (infPos === 'v') {
    if (/\b(v|vt|vi)\b/.test(sp)) return 6;
    if (/\b(n|adj|adv)\b/.test(sp)) return -4;
  }
  if (infPos === 'n') {
    if (/\b(n)\b/.test(sp)) return 5;
    if (/\b(v|vt|vi)\b/.test(sp) && !/\bn\b/.test(sp)) return -3;
  }
  if (infPos === 'adv' && /adv/.test(sp)) return 6;
  return 0;
}

function scoreSenseFit(word, sense, occ) {
  let score = 0;

  // 1. Direct Nanxiao 2020-2026 example sentence match
  if (sense.nanxiaoExEn) {
    const head = sense.nanxiaoExEn.slice(0, 48).toLowerCase();
    if (head && occ.sentence.toLowerCase().includes(head)) {
      score += 48;
    }
  }

  // 2. Chinese semantic overlap against sentence translation (ground truth)
  const tr = occ.translation || '';
  const { chunks, bigrams } = extractCnMatchTokens(sense.def);
  let cnOverlap = 0;
  for (const ch of chunks) {
    if (tr.includes(ch)) {
      cnOverlap += 14 + Math.min(8, ch.length * 2);
    }
  }
  if (cnOverlap === 0) {
    let bgHits = 0;
    for (const bg of bigrams) {
      if (tr.includes(bg)) bgHits++;
    }
    cnOverlap += Math.min(18, bgHits * 6);
  }
  score += cnOverlap;

  // 3. Paragraph annotation bonus (only when POS isn't conflicted and Chinese context doesn't contradict)
  if (occ.exactParaSense) {
    const epNorm = occ.exactParaSense.def.replace(/[；;，,\s]+/g, '');
    const sNorm = sense.def.replace(/[；;，,\s]+/g, '');
    if (epNorm && (sNorm.includes(epNorm.slice(0, 3)) || epNorm.includes(sNorm.slice(0, 3)))) {
      score += cnOverlap > 0 ? 24 : 8;
    }
  }

  // 4. Parenthetical English collocation / exact inflection matching
  const parenTags = [...String(sense.def || '').matchAll(/[（\(]([a-zA-Z][a-zA-Z\s\-\/]+)[）\)]/g)];
  const sentLower = (occ.sentence || '').toLowerCase();
  const formLower = (occ.matchedForm || '').toLowerCase();
  for (const pm of parenTags) {
    const rawTag = pm[1].trim().toLowerCase();
    // Handle alternation like "with/in regard to"
    if (rawTag.includes('/')) {
      const altMatch = rawTag.match(/^([a-z]+)\/([a-z]+)\s+(.+)$/);
      if (altMatch) {
        const p1 = `${altMatch[1]} ${altMatch[3]}`;
        const p2 = `${altMatch[2]} ${altMatch[3]}`;
        if (sentLower.includes(p1) || sentLower.includes(p2)) score += 35;
        else score -= 14;
      }
      continue;
    }
    if (rawTag.includes(' ')) {
      // Multi-word collocation: allow verb/noun inflection on the first word (e.g. turn/turns/turned to, engage/engaging with)
      const words = rawTag.split(/\s+/);
      const firstStem = words[0].replace(/(?:e|ing|ed|s)$/, '');
      const firstPat = words[0].length >= 4
        ? `${firstStem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]{0,3}`
        : words[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const restPat = words.slice(1).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
      const infRe = new RegExp(`\\b${firstPat}\\s+${restPat}\\b`, 'i');
      if (infRe.test(sentLower)) {
        score += 35;
      } else {
        score -= 14;
      }
    } else if (/^[a-z\-]+$/.test(rawTag)) {
      // Single-word inflection/compound tag (e.g. repeated, routinely, concerned, disputed, free-range, well-being, self-sufficiency, savings)
      if (formLower === rawTag || sentLower.includes(rawTag)) {
        score += 30;
      } else {
        score -= 12;
      }
    }
  }

  // 5. POS compatibility
  const infPos = estimateInflectionPos(word, occ);
  score += posCompatible(sense.pos, infPos);

  return score;
}

function normSentKey(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 60);
}

function alignOccurrencesToSenses(word, occs) {
  const senses = buildCandidateSenses(word);
  if (senses.length === 0) return [];

  const buckets = senses.map(s => ({ sense: s, occs: [], bestScore: -999 }));
  const unmatchedOccs = [];

  for (const occ of occs) {
    let bestIdx = 0;
    let bestFit = -999;
    let secondFit = -999;

    for (let i = 0; i < senses.length; i++) {
      const fit = scoreSenseFit(word, senses[i], occ);
      if (fit > bestFit) {
        secondFit = bestFit;
        bestFit = fit;
        bestIdx = i;
      } else if (fit > secondFit) {
        secondFit = fit;
      }
    }

    if (senses.length === 1 || bestFit >= 10 || (bestFit > secondFit && bestFit >= 4)) {
      buckets[bestIdx].occs.push({ ...occ, fitScore: bestFit });
      if (bestFit > buckets[bestIdx].bestScore) buckets[bestIdx].bestScore = bestFit;
    } else {
      unmatchedOccs.push(occ);
    }
  }

  // If no bucket got a strong match, attach unmatched occs to primary sense (0) cleanly
  const nonEmptyCount = buckets.filter(b => b.occs.length > 0).length;
  if (nonEmptyCount === 0 && unmatchedOccs.length > 0) {
    buckets[0].occs = unmatchedOccs.map(o => ({ ...o, fitScore: 0 }));
  } else if (nonEmptyCount > 0 && unmatchedOccs.length > 0) {
    if (nonEmptyCount === 1) {
      const activeBucket = buckets.find(b => b.occs.length > 0);
      if (activeBucket.occs.length < 2) {
        activeBucket.occs.push(...unmatchedOccs.slice(0, 2 - activeBucket.occs.length).map(o => ({ ...o, fitScore: 0 })));
      }
    }
  }

  const verifiedBuckets = buckets.filter(b => b.occs.length > 0 && b.bestScore >= 10);
  const effectiveBuckets = verifiedBuckets.length > 0 ? verifiedBuckets : buckets.filter(b => b.occs.length > 0);

  // Sort buckets by strongest score first so higher-quality buckets get first pick of unique sentences
  const preSorted = effectiveBuckets
    .map(b => {
      const sorted = [...b.occs].sort((a, c) => {
        if ((c.fitScore || 0) !== (a.fitScore || 0) && Math.abs((c.fitScore || 0) - (a.fitScore || 0)) >= 8) {
          return (c.fitScore || 0) - (a.fitScore || 0);
        }
        if (c.priority !== a.priority) return c.priority - a.priority;
        // Mild conciseness tie-breaker: prefer complete sentences <= 145 chars over 220+ chars
        const lenTier = (o) => (o.sentence.length <= 145 ? 0 : (o.sentence.length <= 210 ? 1 : 2));
        if (lenTier(a) !== lenTier(c)) return lenTier(a) - lenTier(c);
        return c.year - a.year;
      });
      return { sense: b.sense, sorted, bestScore: b.bestScore, topPri: sorted[0] ? sorted[0].priority : 0 };
    })
    .sort((a, b) => (b.topPri + Math.min(25, Math.max(0, b.bestScore))) - (a.topPri + Math.min(25, Math.max(0, a.bestScore))));

  // Deduplicate identical normalized sentences BOTH within each bucket AND across buckets of the same word
  const globalSeenProvs = new Set();
  const globalSeenNormSents = new Set();
  const activeBuckets = [];

  for (const b of preSorted) {
    const chosenSents = [];
    const seenYears = new Set();
    for (const o of b.sorted) {
      const sk = normSentKey(o.sentence);
      if (globalSeenProvs.has(o.provenance) || globalSeenNormSents.has(sk)) continue;
      if (chosenSents.length === 0 || !seenYears.has(o.year)) {
        chosenSents.push(o);
        globalSeenProvs.add(o.provenance);
        globalSeenNormSents.add(sk);
        seenYears.add(o.year);
        if (chosenSents.length >= 2) break;
      }
    }
    if (chosenSents.length < 2) {
      for (const o of b.sorted) {
        const sk = normSentKey(o.sentence);
        if (globalSeenProvs.has(o.provenance) || globalSeenNormSents.has(sk)) continue;
        chosenSents.push(o);
        globalSeenProvs.add(o.provenance);
        globalSeenNormSents.add(sk);
        if (chosenSents.length >= 2) break;
      }
    }
    if (chosenSents.length === 0) continue;
    const topPri = Math.max(...chosenSents.map(x => x.priority));
    activeBuckets.push({
      sense: b.sense,
      sentences: chosenSents,
      rankScore: topPri + (b.bestScore > 0 ? Math.min(25, b.bestScore) : 0) + (chosenSents.length * 4)
    });
  }

  activeBuckets.sort((a, b) => b.rankScore - a.rankScore);
  return activeBuckets.slice(0, 4);
}

// Score all candidates and select top 350
const scoredCandidates = [];
for (const [w, occs] of occMap.entries()) {
  const validOccs = occs.filter(o => o.sentence && o.translation);
  if (validOccs.length === 0) continue;
  const nanxiao = nanxiaoMap.get(w);
  const dict = dictObj[w];
  if (!nanxiao && !dict) continue;

  const qOccs = validOccs.filter(o => o.isQuestionOrOption);
  const readingQOccs = qOccs.filter(o => o.channel === 'reading_stem' || o.channel === 'reading_option');
  const partBOccs = qOccs.filter(o => o.channel === 'part_b_option');
  const paraAnnotCount = (paraVocabMap.get(w) || []).length;

  // Must appear in a question/option/Part B OR be a multi-year/annotated core word
  if (qOccs.length === 0 && paraAnnotCount === 0 && !POLYSEMOUS_AND_ELITE_OVERRIDE.has(w)) continue;

  const senseBuckets = alignOccurrencesToSenses(w, validOccs);
  if (senseBuckets.length === 0) continue;

  const years = new Set(validOccs.map(o => o.year));
  const synYears = synHitMap.get(w) ? synHitMap.get(w).size : 0;
  const nanxiaoFreq = nanxiao ? (Number(nanxiao.freq) || 0) : 0;
  const isSeed = EFFECTIVE_CURATED.has(w);
  const isPolysemous = senseBuckets.length >= 2;
  const hasCorrectAnswer = qOccs.some(o => o.provenance.includes('(正解)'));

  // For curated override words, boost priority slightly only if they were previously excluded by dedup
  const KEEP_KEY_WORDS = new Set(['threshold', 'claim', 'thinking']);
  const score =
    (isSeed ? 95 : 0) +
    (KEEP_KEY_WORDS.has(w) ? 45 : 0) +
    (POLYSEMOUS_AND_ELITE_OVERRIDE.has(w) ? 25 : 0) +
    (isPolysemous ? 32 : 0) +
    (readingQOccs.length > 0 ? 55 : 0) +
    (partBOccs.length > 0 ? 36 : 0) +
    (hasCorrectAnswer ? 22 : 0) +
    (synYears * 18) +
    (qOccs.length * 14) +
    (paraAnnotCount * 10) +
    (years.size * 12) +
    Math.min(42, nanxiaoFreq * 1.6);

  let category = '阅读文章核心考纲词';
  if (partBOccs.length > 0 || (isPolysemous && readingQOccs.length <= 1 && synYears === 0)) {
    category = '新题型与多义考点词';
  } else if (readingQOccs.length === 0) {
    category = '阅读文章核心考纲词';
  } else if (synYears > 0 || (hasCorrectAnswer && readingQOccs.length >= 2)) {
    category = '同义替换与解题词';
  } else if (readingQOccs.length >= 2) {
    category = '阅读题干选项高频词';
  } else {
    category = isPolysemous ? '新题型与多义考点词' : '阅读题干选项高频词';
  }

  scoredCandidates.push({
    word: w,
    score,
    qCount: qOccs.length,
    examHits: validOccs.length,
    years: Array.from(years).sort((a, b) => b - a),
    nanxiaoFreq,
    category,
    senseBuckets
  });
}

scoredCandidates.sort((a, b) => {
  if (b.score !== a.score) return b.score - a.score;
  if (b.nanxiaoFreq !== a.nanxiaoFreq) return b.nanxiaoFreq - a.nanxiaoFreq;
  return a.word.localeCompare(b.word);
});

const TARGET_COUNT = 350;
const selected = scoredCandidates.slice(0, TARGET_COUNT);

const dataset = selected.map((cand, index) => {
  const w = cand.word;
  const nx = nanxiaoMap.get(w);
  const buckets = cand.senseBuckets;

  const seenFinalNorms = new Set();
  const examUses = buckets.map((b, idx) => {
    const trimmedSents = [];
    for (const s of b.sentences) {
      const pair = shortenSentencePair(s.sentence, s.translation, w, b.sense.def, s.channel);
      const fk = normSentKey(pair.sentence);
      if (seenFinalNorms.has(fk)) continue;
      seenFinalNorms.add(fk);
      trimmedSents.push({
        sentence: pair.sentence,
        translation: pair.translation,
        provenance: s.provenance,
        year: s.year
      });
    }
    if (trimmedSents.length === 0) return null;
    const primarySent = trimmedSents[0];
    return {
      itemNum: idx + 1,
      pos: b.sense.pos || '',
      posMeaning: b.sense.def,
      freq: Math.max(b.sense.freq || 0, trimmedSents.length),
      sentence: primarySent.sentence,
      translation: primarySent.translation,
      provenance: primarySent.provenance,
      sentences: trimmedSents.map(s => ({
        sentence: s.sentence,
        translation: s.translation,
        provenance: s.provenance
      }))
    };
  }).filter(Boolean).map((u, idx) => ({ ...u, itemNum: idx + 1 }));

  const meaning = examUses
    .map(u => (u.pos ? `${u.pos} ${u.posMeaning}` : u.posMeaning))
    .join('；');

  const allChosenSents = examUses.flatMap((u, i) => u.sentences.map(s => ({
    ...s,
    year: (buckets[i] && buckets[i].sentences[0] ? buckets[i].sentences[0].year : 2020)
  })));
  const primary = allChosenSents[0];
  const latestYear = Math.max(...allChosenSents.map(s => s.year));
  const freqNum = Math.max(cand.nanxiaoFreq || 0, cand.qCount || 0, allChosenSents.length);

  return {
    rank: index + 1,
    word: w,
    freq: freqNum,
    examHits: cand.qCount,
    category: cand.category,
    subbook: `${latestYear}真题`,
    morphology: nx && nx.morphology ? cleanCn(nx.morphology) : '',
    meaning,
    examUses,
    sentence: primary.sentence,
    sentenceZh: primary.translation,
    provenance: primary.provenance,
    examples: allChosenSents.map(s => ({
      en: s.sentence,
      zh: s.translation,
      provenance: s.provenance
    }))
  };
});

const catCounts = {};
const yearCounts = {};
let polyCount = 0;
let qHitWords = 0;
for (const d of dataset) {
  catCounts[d.category] = (catCounts[d.category] || 0) + 1;
  yearCounts[d.subbook] = (yearCounts[d.subbook] || 0) + 1;
  if (d.examUses.length >= 2) polyCount++;
  if (d.examHits > 0) qHitWords++;
}

const outContent = `/**
 * Curated 2020-2026 Kaoyan English II Key Vocabulary (${dataset.length} words)
 * Generated from authentic 2020.json - 2026.json Reading & Part B + vocab_nanxiao.js + vocab_dict.js
 */
window.EN2_2020_2026_KEY_VOCAB = ${JSON.stringify(dataset, null, 2)};
`;

const outPath = path.join(ROOT, 'data/vocab_en2_2020_2026_key.js');
fs.writeFileSync(outPath, outContent, 'utf8');

console.log(`Generated ${dataset.length} words -> ${outPath} (${(Buffer.byteLength(outContent) / 1024).toFixed(1)} KB)`);
console.log('Category counts:', JSON.stringify(catCounts));
console.log('Latest-year subbook counts:', JSON.stringify(yearCounts));
console.log('Polysemous (>=2 senses with distinct provenance sentences):', polyCount);
console.log('Direct Reading stem/option or Part B option hits:', qHitWords);
for (const probe of ['address', 'decline', 'measure', 'critical', 'conduct', 'shift', 'credit', 'grant', 'appeal']) {
  const hit = dataset.find(d => d.word === probe);
  if (hit) {
    console.log(`\n[SAMPLE ${hit.word}] senses=${hit.examUses.length}, cat=${hit.category}`);
    hit.examUses.forEach(u => console.log(`  ${u.itemNum}. ${u.pos} ${u.posMeaning} -> [${u.provenance}] ${u.sentence.slice(0, 85)}`));
  }
}
