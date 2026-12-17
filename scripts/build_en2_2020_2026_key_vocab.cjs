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

function sanitizeSense(raw) {
  let s = cleanCn(raw)
    .replace(/^【[^】]+】\s*/, '')
    .replace(/（[^）]*\.\.\.$/, '')
    .replace(/\([^)]*\.\.\.$/, '')
    .replace(/\.\.\.$/, '')
    .trim();
  const openIdx = s.lastIndexOf('（');
  if (openIdx !== -1 && s.indexOf('）', openIdx) === -1) {
    s = s.slice(0, openIdx).trim();
  }
  return s.replace(/[；;，,]+$/, '').trim();
}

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
    const m = clean.match(re);
    if (m) callback(w, m[1], m.index || 0, clean);
  }
}

for (let year = 2020; year <= 2026; year++) {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', `${year}.json`), 'utf8'));

  for (const t of (data.texts || [])) {
    const tid = t.text_id || 1;

    // Index paragraphs[].vocabulary for clean paragraph-level human annotations
    const paraWordAnnots = new Map(); // `${pid}:${w}` -> { pos, def }
    for (const p of (t.paragraphs || [])) {
      const pid = Number(p.pid) || 0;
      for (const v of (p.vocabulary || [])) {
        if (!v || !v.word || !v.definition) continue;
        const rawW = String(v.word).toLowerCase().trim();
        const defClean = sanitizeSense(v.definition);
        if (!defClean || /【|】/.test(v.definition)) continue;
        if (/(?:的复数|的过去式|的过去分词|的第三人称单数|的现在分词|层组|写有收件人)/.test(defClean)) continue;
        if (!/^[a-z-]+$/.test(rawW) || !candidateRegexes.has(rawW)) continue;

        let matchedKey = rawW;
        let posClean = cleanEn(v.pos || '');
        let defBody = defClean;
        const pm = defBody.match(/^([a-zA-Z\.\/]+)\s*(.+)$/);
        if (pm && /^(?:adj?|adv?|v|vt|vi|n|prep|conj|pron|num)\.?$/i.test(pm[1])) {
          if (!posClean) posClean = pm[1];
          defBody = pm[2].trim();
        }
        posClean = posClean
          .replace(/^a\.$/i, 'adj.')
          .replace(/^ad\.$/i, 'adv.')
          .replace(/^(vt|vi)\.$/i, 'v.');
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
          recordOcc(w, {
            year,
            tid,
            pid: lp,
            channel: 'locate_sentence',
            priority: 76,
            isQuestionOrOption: false,
            sentence: locEn,
            translation: locCn,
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
    let pos = '';
    const pm = s.match(/^(前缀|后缀|短语|词组|[a-zA-Z\.\/]+)\s+(.+)$/);
    if (pm) {
      pos = pm[1].trim().replace(/^a\.$/i, 'adj.').replace(/^ad\.$/i, 'adv.').replace(/^(vt|vi)\.$/i, 'v.');
      s = pm[2].trim();
    }
    const cleanDef = sanitizeSense(s);
    if (!cleanDef) return;
    const ex = Array.isArray(nx.examples) && nx.examples[idx] ? nx.examples[idx] : null;
    senses.push({
      pos,
      def: cleanDef,
      freq,
      nanxiaoExEn: ex ? cleanEn(ex.en) : '',
      nanxiaoExProv: ex ? String(ex.provenance || '') : ''
    });
  });
  return senses;
}

function buildCandidateSenses(word) {
  const nx = nanxiaoMap.get(word);
  const dict = dictObj[word];
  const paraAnnots = paraVocabMap.get(word) || [];
  const rawSenses = [];

  // Deduplicate by normalized POS + core meaning
  const seenKeys = new Set();
  const pushSense = (pos, def, freq = 0, meta = {}) => {
    const d = sanitizeSense(def);
    if (!d) return;
    const p = cleanEn(pos)
      .replace(/^a\.$/i, 'adj.')
      .replace(/^ad\.$/i, 'adv.')
      .replace(/^(vt|vi)\.$/i, 'v.');
    const normCore = d.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/[；;，,。、\s]+/g, '');
    if (!normCore) return;
    const dupKey = `${p}:${normCore.slice(0, 12)}`;
    if (seenKeys.has(dupKey)) return;
    for (const existing of rawSenses) {
      const exCore = existing.def.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/[；;，,。、\s]+/g, '');
      const exLead = exCore.slice(0, 2);
      const newLead = normCore.slice(0, 2);
      if (existing.pos === p && (exCore === normCore || (exCore.includes(normCore) && normCore.length >= 2) || (normCore.includes(exCore) && exCore.length >= 2) || (exLead.length === 2 && exLead === newLead))) {
        return;
      }
    }
    seenKeys.add(dupKey);
    rawSenses.push({
      pos: p,
      def: d,
      freq,
      nanxiaoExEn: meta.nanxiaoExEn || '',
      nanxiaoExProv: meta.nanxiaoExProv || ''
    });
  };

  for (const s of parseNanxiaoSenses(word, nx)) {
    pushSense(s.pos, s.def, s.freq, s);
  }

  for (const a of paraAnnots) {
    // Only add paragraph annotation as an extra sense if it differs meaningfully from existing senses
    pushSense(a.pos, a.def, 1);
  }

  if (rawSenses.length === 0 && nx && nx.meaning) {
    for (const part of cleanCn(nx.meaning).split(/[；;]/)) {
      let p = '';
      let body = sanitizeSense(part);
      const pm = body.match(/^([a-zA-Z\.\/]+)\s+(.+)$/);
      if (pm) { p = pm[1]; body = pm[2]; }
      pushSense(p, body, Number(nx.freq) || 1);
    }
  }

  if (rawSenses.length === 0 && dict && (dict.def || dict.full)) {
    const rawDict = sanitizeSense(dict.def || dict.full);
    const dPos = dict.pos ? String(dict.pos).trim() : '';
    pushSense(dPos, rawDict.replace(/^[a-zA-Z\.\/]+\s+/, ''), 1);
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

  // 4. POS compatibility
  const infPos = estimateInflectionPos(word, occ);
  score += posCompatible(sense.pos, infPos);

  return score;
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
    // Only keep unmatched occs if primary bucket has fewer than 2 sentences and word only has 1 sense bucket
    if (nonEmptyCount === 1) {
      const activeBucket = buckets.find(b => b.occs.length > 0);
      if (activeBucket.occs.length < 2) {
        activeBucket.occs.push(...unmatchedOccs.slice(0, 2 - activeBucket.occs.length).map(o => ({ ...o, fitScore: 0 })));
      }
    }
  }

  const verifiedBuckets = buckets.filter(b => b.occs.length > 0 && b.bestScore >= 10);
  const effectiveBuckets = verifiedBuckets.length > 0 ? verifiedBuckets : buckets.filter(b => b.occs.length > 0);

  const activeBuckets = effectiveBuckets
    .map(b => {
      // Pick up to 2 best distinct-year sentences for THIS sense
      const sorted = [...b.occs].sort((a, c) => {
        if ((c.fitScore || 0) !== (a.fitScore || 0) && Math.abs((c.fitScore || 0) - (a.fitScore || 0)) >= 8) {
          return (c.fitScore || 0) - (a.fitScore || 0);
        }
        if (c.priority !== a.priority) return c.priority - a.priority;
        return c.year - a.year;
      });
      const chosenSents = [];
      const seenProvs = new Set();
      const seenYears = new Set();
      for (const o of sorted) {
        if (seenProvs.has(o.provenance)) continue;
        if (chosenSents.length === 0 || !seenYears.has(o.year)) {
          chosenSents.push(o);
          seenProvs.add(o.provenance);
          seenYears.add(o.year);
          if (chosenSents.length >= 2) break;
        }
      }
      if (chosenSents.length < 2) {
        for (const o of sorted) {
          if (seenProvs.has(o.provenance)) continue;
          chosenSents.push(o);
          seenProvs.add(o.provenance);
          if (chosenSents.length >= 2) break;
        }
      }
      const topPri = Math.max(...chosenSents.map(x => x.priority));
      return {
        sense: b.sense,
        sentences: chosenSents,
        rankScore: topPri + (b.bestScore > 0 ? Math.min(25, b.bestScore) : 0) + (chosenSents.length * 4)
      };
    });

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

  const score =
    (isSeed ? 95 : 0) +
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

  const examUses = buckets.map((b, idx) => {
    const primarySent = b.sentences[0];
    return {
      itemNum: idx + 1,
      pos: b.sense.pos || '',
      posMeaning: b.sense.def,
      freq: Math.max(b.sense.freq || 0, b.sentences.length),
      sentence: primarySent.sentence,
      translation: primarySent.translation,
      provenance: primarySent.provenance,
      sentences: b.sentences.map(s => ({
        sentence: s.sentence,
        translation: s.translation,
        provenance: s.provenance
      }))
    };
  });

  const meaning = buckets
    .map(b => (b.sense.pos ? `${b.sense.pos} ${b.sense.def}` : b.sense.def))
    .join('；');

  const allChosenSents = buckets.flatMap(b => b.sentences);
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
