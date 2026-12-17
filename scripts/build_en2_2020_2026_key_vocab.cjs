/**
 * Build Curated 2020-2026 Kaoyan English II Key Wordbook (~200 words)
 * Prioritizes high-value Kaoyan syllabus words appearing in 2020-2026
 * question stems, options, cloze choices, Part B choices, and synonym pairs,
 * attaching authentic exam provenance sentences beneath every meaning.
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

// Clean PDF OCR gaps inside Chinese text (e.g. "角 度" -> "角度", "轻量 的" -> "轻量的")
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

// Words to exclude: basic A1/A2 everyday words, exam stem boilerplate, and narrow single-article concrete nouns
const EXCLUDE_WORDS = new Set([
  // Exam stem boilerplate
  'paragraph', 'paragraphs', 'author', 'authors', 'text', 'passage', 'following', 'according',
  'true', 'false', 'title', 'word', 'phrase', 'line', 'sentence', 'meaning', 'closest',
  'refer', 'refers', 'mentioned', 'mention', 'mainly', 'mostly', 'probably', 'likely',
  'best', 'most', 'least', 'example', 'examples', 'based', 'learn', 'learned', 'conclude',
  'inferred', 'infer', 'implies', 'imply', 'suggests', 'suggest', 'shows', 'show',
  'indicates', 'indicate', 'states', 'state', 'discusses', 'discuss', 'describes', 'describe',
  'explains', 'explain', 'believes', 'believe', 'argues', 'argue', 'thinks', 'think',
  'feels', 'feel', 'says', 'say', 'writes', 'write', 'tells', 'tell', 'gives', 'give',
  'makes', 'make', 'takes', 'take', 'uses', 'use', 'gets', 'get', 'goes', 'go',
  'comes', 'come', 'sees', 'see', 'knows', 'know', 'wants', 'want', 'needs', 'need',
  'finds', 'find', 'keeps', 'keep', 'seems', 'seem', 'helps', 'help', 'turns', 'turn',
  'starts', 'start', 'reads', 'read', 'holds', 'hold', 'brings', 'bring',

  // Elementary everyday vocabulary
  'people', 'person', 'man', 'men', 'woman', 'women', 'child', 'children', 'kid', 'kids',
  'teenager', 'adult', 'family', 'parent', 'mother', 'father', 'friend', 'neighbor',
  'student', 'teacher', 'professor', 'doctor', 'driver', 'visitor', 'worker', 'user',
  'public', 'social', 'national', 'local', 'modern', 'personal', 'natural', 'human',
  'good', 'bad', 'great', 'nice', 'fine', 'best', 'better', 'worst', 'worse', 'high', 'low',
  'long', 'short', 'big', 'small', 'large', 'little', 'new', 'old', 'young', 'right', 'left',
  'same', 'different', 'other', 'another', 'many', 'much', 'more', 'most', 'less', 'few',
  'several', 'certain', 'common', 'special', 'general', 'real', 'easy', 'hard', 'difficult',
  'important', 'possible', 'able', 'clear', 'sure', 'free', 'open', 'close', 'early', 'late',
  'full', 'empty', 'simple', 'strong', 'weak', 'heavy', 'light', 'dark', 'bright', 'warm',
  'cold', 'hot', 'cool', 'fresh', 'clean', 'dirty', 'safe', 'rich', 'poor', 'happy', 'sad',
  'time', 'year', 'month', 'week', 'day', 'hour', 'minute', 'morning', 'night', 'today',
  'future', 'past', 'present', 'history', 'world', 'country', 'city', 'town', 'home', 'house',
  'room', 'school', 'college', 'university', 'class', 'book', 'paper', 'letter', 'name',
  'number', 'part', 'side', 'place', 'area', 'point', 'line', 'way', 'thing', 'fact', 'case',
  'idea', 'problem', 'question', 'answer', 'reason', 'result', 'effect', 'cause', 'change',
  'plan', 'rule', 'order', 'level', 'form', 'kind', 'sort', 'type', 'group', 'team', 'party',
  'company', 'business', 'market', 'money', 'price', 'cost', 'value', 'pay', 'buy', 'sell',
  'spend', 'save', 'work', 'job', 'career', 'task', 'life', 'live', 'stay', 'move', 'play',
  'run', 'walk', 'drive', 'wait', 'stop', 'begin', 'continue', 'end', 'finish', 'become',
  'happen', 'appear', 'remain', 'allow', 'let', 'put', 'set', 'try', 'ask', 'talk', 'speak',
  'hear', 'listen', 'watch', 'look', 'expect', 'hope', 'wish', 'love', 'like', 'enjoy', 'hate',
  'prefer', 'choose', 'decide', 'agree', 'mean', 'understand', 'remember', 'forget', 'study',
  'learn', 'teach', 'report', 'news', 'story', 'program', 'system', 'service', 'product',
  'health', 'food', 'water', 'fruit', 'meat', 'egg', 'eggs', 'coffee', 'tree', 'plant',
  'animal', 'climate', 'weather', 'land', 'street', 'road', 'car', 'train', 'ship', 'plane',
  'phone', 'computer', 'video', 'music', 'art', 'game', 'sport', 'shop', 'store', 'bank',
  'office', 'center', 'library', 'festival', 'timber', 'plastic', 'farming', 'patient',
  'green', 'blue', 'red', 'white', 'black', 'brown', 'color', 'sound', 'voice', 'hand',
  'head', 'eye', 'face', 'heart', 'body', 'mind', 'sense', 'view', 'power', 'force',
  'energy', 'action', 'activity', 'event', 'chance', 'risk', 'danger', 'safety', 'peace',
  'war', 'law', 'court', 'government', 'policy', 'society', 'community', 'culture',
  'education', 'experience', 'knowledge', 'skill', 'ability', 'effort', 'attention',
  'interest', 'support', 'offer', 'provide', 'create', 'build', 'produce', 'develop',
  'grow', 'increase', 'raise', 'rise', 'fall', 'drop', 'reduce', 'improve', 'protect',
  'share', 'follow', 'lead', 'pass', 'reach', 'serve', 'avoid', 'prevent', 'include',
  'involve', 'require', 'depend', 'exist', 'focus', 'matter', 'care', 'trust', 'doubt',
  'fear', 'worry', 'smile', 'laugh', 'cry', 'sleep', 'eat', 'drink', 'wear', 'carry',
  'break', 'cut', 'pull', 'push', 'draw', 'hit', 'win', 'lose', 'fail', 'succeed', 'success',
  'senior', 'living', 'heating', 'heat', 'cool', 'staff', 'firm', 'top', 'far', 'self',
  'note', 'card', 'sign', 'list', 'test', 'check', 'cover', 'record', 'return', 'step',
  'stage', 'rate', 'scale', 'range', 'limit', 'total', 'average', 'major', 'minor',
  'main', 'basic', 'extra', 'final', 'only', 'just', 'still', 'even', 'also', 'well',
  'almost', 'nearly', 'quite', 'rather', 'very', 'really', 'simply', 'quickly', 'slowly',
  'usually', 'always', 'often', 'sometimes', 'never', 'already', 'yet', 'soon', 'later',
  'again', 'together', 'alone', 'away', 'back', 'down', 'inside', 'outside', 'above',
  'below', 'under', 'over', 'between', 'among', 'through', 'across', 'around', 'against',
  'toward', 'towards', 'during', 'before', 'after', 'since', 'while', 'because', 'although',
  'though', 'however', 'therefore', 'thus', 'besides', 'instead', 'otherwise', 'unless',
  'whether', 'until', 'enough', 'every', 'each', 'both', 'either', 'neither', 'other',
  'decade', 'century', 'generation', 'population', 'industry', 'economy', 'economic',
  'financial', 'commercial', 'corporate', 'private', 'official', 'legal', 'political',
  'historical', 'scientific', 'academic', 'medical', 'technical', 'digital', 'online',
  'global', 'foreign', 'native', 'urban', 'rural', 'domestic', 'central', 'western',
  'eastern', 'southern', 'northern', 'traditional', 'normal', 'regular', 'similar',
  'popular', 'famous', 'serious', 'active', 'positive', 'negative', 'complex', 'effective',
  'helpful', 'useful', 'successful', 'careful', 'responsible', 'necessary', 'possible',
  'likely', 'willing', 'able', 'ready', 'aware', 'proud', 'afraid', 'worried', 'tired',
  'patient', 'honest', 'polite', 'smart', 'clever', 'wise', 'brave', 'calm', 'quiet',
  'loud', 'fast', 'quick', 'slow', 'cheap', 'expensive', 'deep', 'wide', 'narrow', 'thick',
  'thin', 'soft', 'sweet', 'bitter', 'sharp', 'smooth', 'rough', 'heavy', 'empty', 'crowded',
  'ancient', 'recent', 'current', 'present', 'previous', 'former', 'latter', 'final',
  'single', 'double', 'various', 'several', 'numerous', 'entire', 'whole', 'complete',
  'exact', 'direct', 'obvious', 'secret', 'strange', 'familiar', 'unusual', 'ordinary',
  'customer', 'consumer', 'employee', 'employer', 'manager', 'leader', 'expert', 'scientist',
  'researcher', 'artist', 'author', 'editor', 'designer', 'creator', 'owner', 'buyer',
  'seller', 'partner', 'member', 'citizen', 'resident', 'graduate', 'freshman', 'teenager',
  'billion', 'million', 'thousand', 'hundred', 'dozen', 'percent', 'quarter', 'half',
  'couple', 'pair', 'double', 'triple', 'single', 'first', 'second', 'third', 'fourth',
  'memory', 'brain', 'thought', 'opinion', 'advice', 'suggestion', 'choice', 'option',
  'decision', 'solution', 'method', 'approach', 'process', 'progress', 'issue', 'topic',
  'detail', 'feature', 'factor', 'element', 'source', 'origin', 'basis', 'standard',
  'quality', 'quantity', 'amount', 'balance', 'relation', 'relationship', 'connection',
  'difference', 'similarity', 'advantage', 'disadvantage', 'benefit', 'profit', 'damage',
  'harm', 'loss', 'threat', 'challenge', 'difficulty', 'trouble', 'pressure', 'stress',
  'fear', 'anger', 'pain', 'pleasure', 'joy', 'trust', 'faith', 'respect', 'pride',
  'honor', 'freedom', 'justice', 'equality', 'truth', 'fact', 'evidence', 'proof',
  'example', 'model', 'pattern', 'style', 'habit', 'custom', 'tradition', 'culture',
  'science', 'technology', 'software', 'platform', 'network', 'channel', 'media',
  'press', 'website', 'internet', 'email', 'message', 'data', 'information', 'research',
  'survey', 'experiment', 'study', 'analysis', 'review', 'report', 'article', 'paper',
  'project', 'program', 'course', 'lesson', 'degree', 'grade', 'score', 'exam', 'test',
  'housing', 'teen', 'tipping', 'humidity', 'workplace', 'healthcare', 'extracurricular',
  'adolescence', 'neighborhood', 'manufacturer', 'maintenance', 'environmental', 'environment',
  'opportunity', 'responsibility', 'independence', 'communication', 'organization', 'competition',
  'performance', 'management', 'development', 'investment', 'production', 'consumption',
  'population', 'generation', 'innovation', 'condition', 'situation', 'position', 'location',
  'direction', 'purpose', 'target', 'goal', 'aim', 'step', 'measure', 'effort', 'attempt',
  'practice', 'training', 'exercise', 'habit', 'design', 'pattern', 'structure', 'system',
  'equipment', 'material', 'resource', 'energy', 'supply', 'demand', 'trade', 'export',
  'import', 'income', 'salary', 'wage', 'profit', 'budget', 'tax', 'debt', 'loan', 'fund',
  'funding', 'grant', 'reward', 'prize', 'award', 'gift', 'offer', 'deal', 'contract',
  'agree', 'argue', 'claim', 'prove', 'explain', 'describe', 'discuss', 'mention', 'state',
  'suggest', 'indicate', 'show', 'reveal', 'warn', 'advise', 'encourage', 'inspire',
  'support', 'help', 'assist', 'guide', 'teach', 'train', 'protect', 'save', 'keep',
  'hold', 'maintain', 'control', 'manage', 'handle', 'solve', 'deal', 'treat', 'cure',
  'heal', 'fix', 'repair', 'improve', 'increase', 'grow', 'expand', 'rise', 'raise',
  'boost', 'reduce', 'decrease', 'drop', 'fall', 'lower', 'limit', 'prevent', 'stop',
  'avoid', 'escape', 'leave', 'quit', 'cancel', 'delay', 'miss', 'fail', 'lose', 'suffer',
  'hurt', 'harm', 'damage', 'destroy', 'break', 'waste', 'spend', 'cost', 'charge',
  'pay', 'earn', 'gain', 'win', 'achieve', 'reach', 'complete', 'finish', 'succeed',
  'create', 'invent', 'discover', 'explore', 'search', 'seek', 'find', 'notice', 'observe',
  'watch', 'check', 'examine', 'test', 'measure', 'compare', 'judge', 'decide', 'choose',
  'select', 'prefer', 'accept', 'receive', 'refuse', 'reject', 'deny', 'admit', 'allow',
  'permit', 'force', 'require', 'need', 'demand', 'expect', 'hope', 'wish', 'want',
  'desire', 'enjoy', 'love', 'hate', 'fear', 'doubt', 'wonder', 'think', 'believe',
  'consider', 'regard', 'view', 'suppose', 'guess', 'imagine', 'remember', 'recall',
  'forget', 'recognize', 'realize', 'understand', 'know', 'learn', 'seem', 'appear',
  'look', 'sound', 'feel', 'taste', 'smell', 'become', 'turn', 'remain', 'stay',
  'continue', 'last', 'exist', 'live', 'die', 'born', 'happen', 'occur', 'take', 'make',
  'give', 'get', 'bring', 'send', 'deliver', 'share', 'divide', 'separate', 'connect',
  'link', 'join', 'combine', 'mix', 'add', 'include', 'contain', 'involve', 'cover',
  'fill', 'empty', 'open', 'close', 'shut', 'lock', 'start', 'begin', 'open', 'end',
  'enter', 'exit', 'arrive', 'reach', 'visit', 'travel', 'move', 'shift', 'change',
  'replace', 'exchange', 'switch', 'copy', 'repeat', 'follow', 'lead', 'influence',
  'affect', 'cause', 'produce', 'generate', 'form', 'build', 'design', 'plan', 'prepare',
  'arrange', 'organize', 'collect', 'gather', 'store', 'publish', 'print', 'write',
  'read', 'speak', 'say', 'tell', 'ask', 'answer', 'reply', 'respond', 'express',
  'communicate', 'inform', 'introduce', 'recommend', 'praise', 'thank', 'apologize',
  'excuse', 'forgive', 'blame', 'criticize', 'complain', 'warn', 'promise', 'guarantee',
  'trust', 'rely', 'depend', 'count', 'wait', 'serve', 'attend', 'participate', 'act',
  'behave', 'perform', 'work', 'operate', 'function', 'run', 'use', 'apply', 'employ',
  'hire', 'fire', 'retire', 'belong', 'own', 'possess', 'lack', 'miss', 'fit', 'match',
  'suit', 'stand', 'sit', 'lie', 'sleep', 'wake', 'wear', 'dress', 'eat', 'feed',
  'drink', 'cook', 'clean', 'wash', 'sweep', 'carry', 'lift', 'drop', 'throw', 'catch',
  'touch', 'hold', 'shake', 'knock', 'kick', 'jump', 'climb', 'swim', 'fly', 'ride',
  'drive', 'park', 'cross', 'turn', 'return', 'come', 'go', 'walk', 'step', 'rush',
  'hurry', 'slow', 'pause', 'rest', 'relax', 'laugh', 'smile', 'cry', 'shout', 'call',
  'ring', 'blow', 'burn', 'shine', 'melt', 'freeze', 'boil', 'dry', 'wet', 'paint',
  'draw', 'sing', 'dance', 'play', 'fight', 'kill', 'shoot', 'hunt', 'fish', 'plant',
  'water', 'harvest', 'dig', 'pour', 'fold', 'tie', 'stick', 'hang', 'hide', 'cover',
  'wrap', 'pack', 'open', 'unlock', 'press', 'push', 'pull', 'drag', 'roll', 'spin',
  'swing', 'bend', 'stretch', 'spread', 'tear', 'split', 'crack', 'crash', 'burn',
  'smoke', 'breathe', 'cough', 'bleed', 'hurt', 'ache', 'sweat', 'tremble',
  'state', 'concern', 'feature', 'account', 'supply', 'matter', 'sense', 'present', 'track',
  'upgrade', 'driving', 'making', 'reading', 'living', 'better', 'further', 'excessive',
  'nation', 'space', 'quest', 'employment', 'existing', 'individual', 'emotion'
]);

// Curated high-value Kaoyan English II syllabus words tested or critical in 2020-2026
// Note: a few words above in EXCLUDE_WORDS are intentionally overridden if listed in CURATED_PRIORITY below.
const CURATED_SEEDS = [
  // Attitude, tone & evaluation (critical for reading stems/options)
  'skeptical', 'optimistic', 'pessimistic', 'cautious', 'reluctant', 'hesitant',
  'tolerant', 'controversial', 'critical', 'indifferent', 'ambiguous', 'objective',
  'subjective', 'pragmatic', 'rational', 'radical', 'conventional', 'arbitrary',
  'prominent', 'prevailing', 'inevitable', 'indispensable', 'vulnerable', 'substantial',
  'sufficient', 'significant', 'fundamental', 'vital', 'crucial', 'relevant',
  'valid', 'viable', 'tangible', 'superficial', 'trivial', 'marginal',
  'redundant', 'obsolete', 'chronic', 'severe', 'rigid', 'steady',
  'widespread', 'isolated', 'deliberate', 'spontaneous', 'simultaneous', 'unprecedented',
  'sustainable', 'resilient', 'transparent', 'sophisticated', 'versatile', 'vigorous',
  'tentative', 'ultimate', 'initial', 'immediate', 'preliminary', 'underlying',
  'pervasive', 'intrinsic', 'explicit', 'implicit', 'plausible', 'compelling',
  'anonymous', 'conscious', 'curious', 'desperate', 'eligible', 'fragile',
  'hostile', 'humble', 'immune', 'incentive', 'modest', 'mutual',

  // High-frequency academic & logic verbs in stems/options/synonym_pairs/cloze
  'undermine', 'disrupt', 'dismantle', 'mitigate', 'alleviate', 'curb',
  'hinder', 'hamper', 'restrain', 'constrain', 'prohibit', 'restrict',
  'eliminate', 'eradicate', 'suspend', 'withdraw', 'compromise', 'violate',
  'contradict', 'overlook', 'neglect', 'ignore', 'dismiss', 'reject',
  'endorse', 'advocate', 'embrace', 'foster', 'cultivate', 'nurture',
  'stimulate', 'prompt', 'trigger', 'induce', 'provoke', 'accelerate',
  'enhance', 'strengthen', 'reinforce', 'preserve', 'sustain', 'retain',
  'restore', 'revive', 'reverse', 'transform', 'adapt', 'adopt',
  'modify', 'revise', 'refine', 'adjust', 'reconcile', 'compensate',
  'allocate', 'incorporate', 'integrate', 'implement', 'enforce', 'execute',
  'comply', 'conform', 'consent', 'consult', 'undertake', 'commit',
  'assess', 'evaluate', 'estimate', 'interpret', 'distinguish', 'identify',
  'demonstrate', 'illustrate', 'highlight', 'emphasize', 'verify', 'justify',
  'perceive', 'assume', 'speculate', 'anticipate', 'predict', 'acknowledge',
  'attribute', 'derive', 'dedicate', 'devote', 'contribute', 'prioritize',
  'facilitate', 'enable', 'entitle', 'oblige', 'compel', 'discourage',
  'deter', 'interfere', 'intervene', 'impose', 'manipulate', 'exploit',
  'utilize', 'consume', 'exhaust', 'deprive', 'erode', 'deteriorate',
  'shrink', 'decline', 'collapse', 'stagnate', 'fluctuate', 'thrive',
  'flourish', 'emerge', 'prevail', 'persist', 'yield', 'surpass',
  'outweigh', 'exceed', 'exclude', 'exempt', 'substitute', 'supplement',
  'remedy', 'relieve', 'tackle', 'confront', 'overcome', 'withstand',
  'tolerate', 'resent', 'envy', 'tempt', 'persuade', 'convince',
  'recruit', 'retain', 'pursue', 'seek', 'strive', 'struggle',
  'sponsor', 'subsidize', 'finance', 'invest', 'regulate', 'monitor',
  'scrutinize', 'inspect', 'diagnose', 'detect', 'uncover', 'expose',
  'reveal', 'conceal', 'obscure', 'distort', 'exaggerate', 'underestimate',
  'overestimate', 'postpone', 'terminate', 'cease', 'resume', 'retrieve',
  'transmit', 'transfer', 'distribute', 'circulate', 'assemble', 'coordinate',
  'correspond', 'resemble', 'differentiate', 'stabilize', 'minimize', 'maximize',

  // High-value nouns & connectors in 2020-2026 questions/options/cloze
  'infrastructure', 'reform', 'authority', 'regulation', 'privacy', 'capacity',
  'strategy', 'shortage', 'opposition', 'objective', 'revenue', 'recession',
  'deficit', 'subsidy', 'obstacle', 'barrier', 'dilemma', 'crisis',
  'resistance', 'alternative', 'potential', 'efficiency', 'awareness', 'trait',
  'perception', 'implication', 'insight', 'mechanism', 'prejudice', 'bias',
  'prospect', 'threshold', 'transition', 'productivity', 'priority', 'agency',
  'mandate', 'adjustment', 'guarantee', 'acquisition', 'restoration', 'extension',
  'interaction', 'sacrifice', 'impact', 'margin', 'surplus', 'scarcity',
  'burden', 'strain', 'hazard', 'paradox', 'consensus', 'diversity',
  'integrity', 'flexibility', 'reliability', 'credibility', 'accountability', 'legitimacy',
  'autonomy', 'prosperity', 'welfare', 'equity', 'virtue', 'merit',
  'flaw', 'defect', 'gap', 'shift', 'means', 'proportion',
  'criterion', 'premise', 'hypothesis', 'phenomenon', 'context', 'perspective',
  'sentiment', 'reputation', 'discipline', 'commitment', 'obligation', 'privilege',
  'despite', 'whereas', 'nonetheless', 'meanwhile', 'moreover', 'consequently',
  'primarily', 'exclusively', 'eventually', 'substantially', 'considerably', 'dramatically',
  'approximately', 'explicitly', 'ironically', 'literally', 'merely', 'barely'
];

const CURATED_SET = new Set(CURATED_SEEDS);

// Split raw paragraph text into sentences cleanly
function splitSentences(text) {
  return cleanEn(text)
    .split(/(?<=[.!?])\s+(?=[A-Z“"'(0-9_])/)
    .map(s => s.trim())
    .filter(Boolean);
}

// Match only valid grammatical inflections (prevents e.g. quest -> question, nation -> national)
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
  return new RegExp(`\\b${pattern}\\b`, 'i');
}

function getAllForms(baseWord) {
  const map = new Map();
  for (const w of CURATED_SET) {
    map.set(w, wordRegexFor(w));
  }
  // Also include nanxiao words length >= 5 that aren't excluded
  for (const item of nanxiaoList) {
    const w = (item.word || '').toLowerCase().trim();
    if (!w || !/^[a-z]{5,}$/.test(w)) continue;
    if (EXCLUDE_WORDS.has(w) && !CURATED_SET.has(w)) continue;
    if (!map.has(w)) map.set(w, wordRegexFor(w));
  }
  return map;
}

const candidateRegexes = getAllForms();

// Collect occurrences from 2020-2026
const occMap = new Map(); // word -> Array<occ>
const synHitMap = new Map(); // word -> Set<year>

function recordOcc(word, occ) {
  if (!occMap.has(word)) occMap.set(word, []);
  occMap.get(word).push(occ);
}

function scanTextForCandidates(text, callback) {
  const clean = cleanEn(text);
  if (!clean) return;
  for (const [w, re] of candidateRegexes.entries()) {
    if (re.test(clean)) callback(w);
  }
}

for (let year = 2020; year <= 2026; year++) {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', `${year}.json`), 'utf8'));

  // 1. Reading comprehension (Texts 1-4)
  for (const t of (data.texts || [])) {
    const tid = t.text_id || 1;
    for (const q of (t.questions || [])) {
      const qid = q.qid;
      const stemEn = cleanEn(q.stem);
      const stemCn = cleanCn(q.stem_cn);

      // Check synonym_pairs as bonus keyword signal
      for (const sp of (q.synonym_pairs || [])) {
        scanTextForCandidates(`${sp.source || ''} ${sp.target || ''}`, (w) => {
          if (!synHitMap.has(w)) synHitMap.set(w, new Set());
          synHitMap.get(w).add(year);
        });
      }

      // Options (highest priority: words tested right in choices)
      for (const opt of (q.options || [])) {
        const optEn = cleanEn(opt.text);
        const optCn = cleanCn(opt.text_cn);
        const isCorrect = Boolean(opt.is_correct || (q.answer && opt.key === q.answer));
        let combinedEn = '';
        if (/_{2,}/.test(stemEn)) {
          combinedEn = stemEn.replace(/_{2,}/, `[${opt.key}] ${optEn}`);
        } else {
          combinedEn = `${stemEn} → [${opt.key}] ${optEn}`;
        }
        let combinedCn = '';
        if (stemCn && optCn) {
          combinedCn = /_{2,}/.test(stemCn)
            ? stemCn.replace(/_{2,}/, `【${optCn}】`)
            : `${stemCn} → [${opt.key}] ${optCn}`;
        } else {
          combinedCn = optCn || stemCn;
        }
        const prov = `${year} · 阅读 Text ${tid} · 第${qid}题 选项[${opt.key}]${isCorrect ? ' (正解)' : ''}`;

        scanTextForCandidates(optEn, (w) => {
          recordOcc(w, {
            year,
            channel: 'reading_option',
            priority: isCorrect ? 100 : 92,
            isQuestionOrOption: true,
            sentence: combinedEn,
            translation: combinedCn,
            provenance: prov
          });
        });
      }

      // Reading question stem
      if (stemEn) {
        scanTextForCandidates(stemEn, (w) => {
          recordOcc(w, {
            year,
            channel: 'reading_stem',
            priority: stemCn ? 95 : 78,
            isQuestionOrOption: true,
            sentence: stemEn,
            translation: stemCn,
            provenance: `${year} · 阅读 Text ${tid} · 第${qid}题 题干`
          });
        });
      }

      // Locate sentence (supporting fallback + extra context)
      const locEn = cleanEn(q.locate_sentence);
      const locCn = cleanCn(q.locate_sentence_cn);
      if (locEn) {
        scanTextForCandidates(locEn, (w) => {
          recordOcc(w, {
            year,
            channel: 'locate_sentence',
            priority: locCn ? 60 : 45,
            isQuestionOrOption: false,
            sentence: locEn,
            translation: locCn,
            provenance: `${year} · 阅读 Text ${tid} · 第${qid}题 原文定位句`
          });
        });
      }
    }
  }

  // 2. Cloze (Use of English)
  const cloze = data.use_of_english;
  if (cloze && Array.isArray(cloze.questions)) {
    // Map qid -> { sentence, translation }
    const blankContext = new Map();
    for (const p of (cloze.paragraphs || [])) {
      const sents = splitSentences(p.text || '');
      const paraCn = cleanCn(p.translation || '');
      for (const s of sents) {
        const matches = s.matchAll(/__(\d+)__/g);
        for (const m of matches) {
          blankContext.set(Number(m[1]), { sentence: s, paraCn });
        }
      }
    }

    for (const cq of cloze.questions) {
      const qid = cq.qid;
      const ctx = blankContext.get(Number(qid));
      const baseSent = ctx ? ctx.sentence : cleanEn(cq.context_clue || '');
      for (const [key, optWord] of Object.entries(cq.options || {})) {
        const wClean = cleanEn(optWord);
        const isAns = key === cq.answer;
        const rawOptCn = cq.options_cn && cq.options_cn[key] ? cleanCn(cq.options_cn[key]) : '';
        const optCnClean = rawOptCn.replace(new RegExp(`\\(${wClean}\\)`, 'i'), '').trim();
        let displayEn = baseSent;
        if (displayEn && displayEn.includes(`__${qid}__`)) {
          displayEn = displayEn.replace(`__${qid}__`, `[${key}. ${wClean}]`);
        } else if (displayEn) {
          displayEn = `${displayEn} [${key}. ${wClean}]`;
        } else {
          displayEn = `[第${qid}题 ${key}] ${wClean}`;
        }
        const displayCn = [
          optCnClean ? `选项[${key}]释义：${optCnClean}` : '',
          ctx && ctx.paraCn ? `语境参考：${ctx.paraCn}` : ''
        ].filter(Boolean).join(' ｜ ');

        scanTextForCandidates(wClean, (w) => {
          recordOcc(w, {
            year,
            channel: 'cloze_option',
            priority: isAns ? 88 : 80,
            isQuestionOrOption: true,
            sentence: displayEn,
            translation: displayCn,
            provenance: `${year} · 完形填空 · 第${qid}题 选项[${key}]${isAns ? ' (正解)' : ''}`
          });
        });
      }
    }
  }

  // 3. Part B options / headings
  const pb = data.part_b;
  if (pb && pb.options) {
    for (const [key, optText] of Object.entries(pb.options)) {
      const optEn = cleanEn(optText);
      const optCn = cleanCn((pb.options_cn && pb.options_cn[key]) || '');
      if (!optEn || !optCn) continue;
      scanTextForCandidates(optEn, (w) => {
        recordOcc(w, {
          year,
          channel: 'part_b_option',
          priority: 82,
          isQuestionOrOption: true,
          sentence: `[选项 ${key}] ${optEn}`,
          translation: optCn,
          provenance: `${year} · 新题型 Part B · 选项[${key}]`
        });
      });
    }
  }
}

// Score & select best 200 words
const scoredCandidates = [];
for (const [w, occs] of occMap.entries()) {
  const validOccs = occs.filter(o => o.sentence);
  const translatedOccs = validOccs.filter(o => o.translation);
  const qOccs = validOccs.filter(o => o.isQuestionOrOption);
  if (translatedOccs.length === 0) continue;
  if (qOccs.length === 0 && (!CURATED_SET.has(w) || !(nanxiaoMap.get(w)?.freq >= 4))) continue;

  const years = new Set(validOccs.map(o => o.year));
  const synYears = synHitMap.get(w) ? synHitMap.get(w).size : 0;
  const nanxiao = nanxiaoMap.get(w);
  const nanxiaoFreq = nanxiao ? (Number(nanxiao.freq) || 0) : 0;
  const dict = dictObj[w];

  // Must have valid Chinese definition in nanxiao or dict
  if (!nanxiao && !dict) continue;

  const isSeed = CURATED_SET.has(w);
  const readingQOccs = qOccs.filter(o => o.channel === 'reading_stem' || o.channel === 'reading_option');
  const hasClozeOrPartB = qOccs.some(o => o.channel === 'cloze_option' || o.channel === 'part_b_option');
  const hasCorrectAnswer = qOccs.some(o => o.provenance.includes('(正解)'));

  const score =
    (isSeed ? 120 : 0) +
    (readingQOccs.length > 0 ? 55 : 0) +
    (hasCorrectAnswer ? 20 : 0) +
    (synYears * 18) +
    (qOccs.length * 14) +
    (years.size * 12) +
    Math.min(40, nanxiaoFreq * 1.6);

  // Pick one of 4 clear categories
  let category = '考纲高频核心词';
  if (hasClozeOrPartB && readingQOccs.length === 0) {
    category = '完形与新题型辨析词';
  } else if (synYears > 0 || (hasCorrectAnswer && readingQOccs.length > 0 && isSeed)) {
    category = '同义替换与解题词';
  } else if (readingQOccs.length >= 2 || (readingQOccs.length >= 1 && qOccs.length >= 2)) {
    category = '题干选项高频词';
  } else if (readingQOccs.length === 1) {
    category = nanxiaoFreq >= 5 ? '考纲高频核心词' : '题干选项高频词';
  }

  scoredCandidates.push({
    word: w,
    score,
    qCount: qOccs.length,
    yearCount: years.size,
    years: Array.from(years).sort((a, b) => b - a),
    nanxiaoFreq,
    isSeed,
    synYears,
    category,
    occs: validOccs
  });
}

scoredCandidates.sort((a, b) => {
  if (b.score !== a.score) return b.score - a.score;
  if (b.nanxiaoFreq !== a.nanxiaoFreq) return b.nanxiaoFreq - a.nanxiaoFreq;
  return a.word.localeCompare(b.word);
});

const TARGET_COUNT = 200;
const selected = scoredCandidates.slice(0, TARGET_COUNT);

function sanitizeSense(raw) {
  let s = cleanCn(raw)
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

function extractMeaningAndPos(word) {
  const dict = dictObj[word];
  const nx = nanxiaoMap.get(word);

  let pos = dict && dict.pos ? String(dict.pos).trim() : '';
  let meaning = '';

  if (nx && nx.meaning) {
    // Take concise top 2 senses cleanly
    const rawParts = cleanCn(nx.meaning)
      .split(/[；;]/)
      .map(s => sanitizeSense(s))
      .filter(Boolean);
    const merged = [];
    for (const part of rawParts) {
      if (merged.length >= 2) break;
      merged.push(part);
    }
    meaning = merged.join('；');
    if (!pos) {
      const m = meaning.match(/^([a-zA-Z\.\/]+)\s+/);
      if (m) pos = m[1];
    }
  }

  if (dict && (dict.def || dict.full)) {
    const dictDefClean = sanitizeSense(dict.def || dict.full);
    if (!meaning) {
      meaning = dictDefClean;
    }
  }

  return {
    pos,
    meaning: sanitizeSense(meaning)
  };
}

function pickBestOccurrences(occs) {
  // Prefer occurrences with both English sentence and Chinese translation for primary slot,
  // then maximize distinct years & channels across 2020-2026.
  const sorted = [...occs].sort((a, b) => {
    const aHasTr = a.translation ? 1 : 0;
    const bHasTr = b.translation ? 1 : 0;
    if (bHasTr !== aHasTr) return bHasTr - aHasTr;
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.year - a.year;
  });

  const chosen = [];
  const usedYears = new Set();
  const usedProvs = new Set();

  // First pass: prefer distinct years & high priority question/option hits
  for (const o of sorted) {
    if (!o.sentence) continue;
    if (chosen.length === 0 && !o.translation) continue;
    if (usedProvs.has(o.provenance)) continue;
    if (chosen.length === 0 || (!usedYears.has(o.year) && o.isQuestionOrOption)) {
      chosen.push(o);
      usedYears.add(o.year);
      usedProvs.add(o.provenance);
      if (chosen.length >= 2) break;
    }
  }

  // Second pass: top up to 2 if available from remaining distinct occurrences
  if (chosen.length < 2) {
    for (const o of sorted) {
      if (!o.sentence) continue;
      if (usedProvs.has(o.provenance)) continue;
      chosen.push(o);
      usedProvs.add(o.provenance);
      if (chosen.length >= 2) break;
    }
  }

  return chosen;
}

const dataset = selected.map((cand, index) => {
  const w = cand.word;
  const nx = nanxiaoMap.get(w);
  const { pos, meaning } = extractMeaningAndPos(w);
  const chosenOccs = pickBestOccurrences(cand.occs);
  const primaryOcc = chosenOccs[0];
  const latestYear = Math.max(...chosenOccs.map(o => o.year));

  // Strip leading POS from posMeaning to keep clean tag + meaning display
  let shortDef = meaning;
  if (pos && shortDef.startsWith(pos)) {
    shortDef = shortDef.slice(pos.length).trim();
  }
  const freqNum = Math.max(cand.nanxiaoFreq || 0, cand.qCount || 0);

  const examUses = chosenOccs.map((o, idx) => ({
    itemNum: idx + 1,
    pos,
    posMeaning: shortDef,
    freq: freqNum,
    sentence: o.sentence,
    translation: o.translation,
    provenance: o.provenance
  }));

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
    sentence: primaryOcc ? primaryOcc.sentence : '',
    sentenceZh: primaryOcc ? primaryOcc.translation : '',
    provenance: primaryOcc ? primaryOcc.provenance : '',
    examples: chosenOccs.map(o => ({
      en: o.sentence,
      zh: o.translation,
      provenance: o.provenance
    }))
  };
});

// Summary & verification
const catCounts = {};
const yearCounts = {};
for (const d of dataset) {
  catCounts[d.category] = (catCounts[d.category] || 0) + 1;
  yearCounts[d.subbook] = (yearCounts[d.subbook] || 0) + 1;
}

const outContent = `/**
 * Curated 2020-2026 Kaoyan English II Key Vocabulary (${dataset.length} words)
 * Generated from data/2020.json - data/2026.json + data/vocab_nanxiao.js + data/vocab_dict.js
 */
window.EN2_2020_2026_KEY_VOCAB = ${JSON.stringify(dataset, null, 2)};
`;

const outPath = path.join(ROOT, 'data/vocab_en2_2020_2026_key.js');
fs.writeFileSync(outPath, outContent, 'utf8');

console.log(`Generated ${dataset.length} words -> ${outPath} (${(Buffer.byteLength(outContent) / 1024).toFixed(1)} KB)`);
console.log('Category counts:', JSON.stringify(catCounts));
console.log('Latest-year subbook counts:', JSON.stringify(yearCounts));
console.log('Words in stems/options/cloze/partB:', dataset.filter(d => d.examHits > 0).length);
console.log('Sample top 15 words:', dataset.slice(0, 15).map(d => `${d.word}[${d.category}/${d.subbook}]`).join(', '));
console.log('Sample bottom 15 words:', dataset.slice(-15).map(d => `${d.word}[${d.category}/${d.subbook}]`).join(', '));
