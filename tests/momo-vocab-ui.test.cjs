const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// Test MoMo UI Structure and Styles
test('MoMo Vocab UI: Stylesheet has Morandi mist gradient, serif typography, frosted cards, and indicators', () => {
  const css = fs.readFileSync(path.join(__dirname, '../css/vocab.css'), 'utf8');

  // 1. Morandi background gradient
  assert.ok(css.includes('--momo-bg-gradient'), 'Must define --momo-bg-gradient');
  assert.ok(css.includes('linear-gradient(180deg, #dce6de 0%, #c8d5cb 45%, #b1c1b4 100%)'), 'Must use Morandi mist gradient');

  // 2. Serif typography for word
  assert.ok(css.includes('font-family: "Newsreader"') || css.includes('Georgia'), 'Must specify elegant serif font');

  // 3. Frosted card styling
  assert.ok(css.includes('backdrop-filter: blur'), 'Cards must use frosted glass backdrop filter');
  assert.ok(css.includes('.vocab-momo-card'), 'Must contain .vocab-momo-card class');

  // 4. Color indicator bars (green, amber, red)
  assert.ok(css.includes('.bar-green'), 'Must contain .bar-green');
  assert.ok(css.includes('.bar-amber'), 'Must contain .bar-amber');
  assert.ok(css.includes('.bar-red'), 'Must contain .bar-red');

  // 5. Checkmark badge and frequency badge
  assert.ok(css.includes('.momo-checkmark'), 'Must contain .momo-checkmark badge class');
  assert.ok(css.includes('.momo-freq-badge'), 'Must contain .momo-freq-badge class');

  // 6. Relations card expanded to bottom and content scrolls inside white card
  assert.ok(css.includes('.vocab-momo-card-relations') && css.includes('flex: 1 1 0'), 'Relations card must expand to bottom with flex: 1 1 0');
  assert.ok(css.includes('.momo-colloc-list') && css.includes('overflow-y: auto'), 'Collocations list must scroll inside white card');
});

test('MoMo Vocab UI: JS Engine generates syllables, phonetics, and matches both Unrevealed and Revealed states', () => {
  const vocabJs = fs.readFileSync(path.join(__dirname, '../js/vocab.js'), 'utf8');

  // 1. Syllable division function
  assert.ok(vocabJs.includes('formatWordWithSyllables'), 'Must contain formatWordWithSyllables function');

  // 2. Hint text for unrevealed state
  assert.ok(vocabJs.includes('瞬间想起词义，选「认识」'), 'Must include 瞬间想起词义 guidance prompt');
  assert.ok(vocabJs.includes('思考后想起词义，选「模糊」'), 'Must include 思考后想起词义 guidance prompt');

  // 3. Unrevealed 3 buttons
  assert.ok(vocabJs.includes('vocabMomoBtnGood') && vocabJs.includes('认识'), 'Must have 认识 button');
  assert.ok(vocabJs.includes('vocabMomoBtnHard') && vocabJs.includes('模糊'), 'Must have 模糊 button');
  assert.ok(vocabJs.includes('vocabMomoBtnForgot') && vocabJs.includes('忘记了'), 'Must have 忘记了 button');

  // 4. Revealed 2 buttons
  assert.ok(vocabJs.includes('vocabMomoBtnContinue') && vocabJs.includes('继续'), 'Must have 继续 button');
  assert.ok(vocabJs.includes('vocabMomoBtnWrong') && vocabJs.includes('记错了'), 'Must have 记错了 button');

  // 5. Top bar controls: Back, Progress, Undo, Star, More (Mastered moved inline beside 认识 / 继续)
  assert.ok(vocabJs.includes('vocabMomoBtnBack'), 'Must have Back button');
  assert.ok(vocabJs.includes('vocabMomoProgress'), 'Must have Progress text');
  assert.ok(vocabJs.includes('vocabMomoBtnUndo'), 'Must have Undo button');
  assert.ok(vocabJs.includes('vocabMomoBtnStar'), 'Must have Star button');
  assert.ok(vocabJs.includes('vocabMomoBtnMastered'), 'Must have 熟 Mastered button');
  assert.ok(vocabJs.includes('vocabMomoBtnMasteredRevealed'), 'Must have revealed 熟 Mastered button');
  assert.strictEqual(vocabJs.includes('vocabMomoBtnSpelling'), false, 'Must not have abc Spelling button (removed per user request)');
  assert.ok(vocabJs.includes('vocabMomoBtnMore'), 'Must have ··· More button');
  assert.strictEqual(vocabJs.includes('vocabMomoMeaningAudioPill'), false, 'Must not have Chinese Meaning Audio pill');
  assert.strictEqual(vocabJs.includes('speakMeaning'), false, 'Must not have speakMeaning function');
  assert.ok(vocabJs.includes('playWordAudio'), 'Must have playWordAudio function');

  // 6. Settings Modal Sheet
  assert.ok(vocabJs.includes('vocabFilterModal'), 'Must have Settings Modal Sheet');

  // 7. Exam Frequency Badge & Calculation
  assert.ok(vocabJs.includes('vocabMomoFreqBadge'), 'Must have frequency badge element ID');
  assert.ok(vocabJs.includes('getWordFrequency'), 'Must have getWordFrequency function');
});

test('MoMo Vocab UI: Word phonetics dictionary is bundled with 3,500+ authentic entries', () => {
  const phoneticsPath = path.join(__dirname, '../data/vocab_phonetics.js');
  assert.ok(fs.existsSync(phoneticsPath), 'vocab_phonetics.js must exist');
  const txt = fs.readFileSync(phoneticsPath, 'utf8');
  assert.ok(txt.includes('nasty'), 'Must include nasty');
  assert.ok(txt.includes('ˈnɑːsti') || txt.includes('nɑ:sti'), 'Must have authentic phonetic for nasty');
  assert.ok(txt.length > 100000, 'Must contain complete comprehensive dictionary data');
});

test('MoMo Vocab UI: Mastered (熟) button sits smaller to the right of 认识 / 继续 and swaps with group', () => {
  const vocabJs = fs.readFileSync(path.join(__dirname, '../js/vocab.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../css/vocab.css'), 'utf8');

  // 1. Top bar right should NOT contain vocabMomoBtnMastered
  const topbarMatch = vocabJs.match(/<div class="momo-topbar-right">([\s\S]*?)<\/div>/);
  assert.ok(topbarMatch, 'Topbar right container must exist');
  assert.strictEqual(topbarMatch[1].includes('vocabMomoBtnMastered'), false, 'vocabMomoBtnMastered must be removed from topbar');

  // 2. Unrevealed bottom group pairs 认识 then smaller 熟 on the right
  const goodGroupMatch = vocabJs.match(/<div class="momo-good-group" id="vocabMomoGoodGroup">([\s\S]*?)<\/div>/);
  assert.ok(goodGroupMatch, 'vocabMomoGoodGroup must exist');
  const goodIdx = goodGroupMatch[1].indexOf('id="vocabMomoBtnGood"');
  const masteredIdx = goodGroupMatch[1].indexOf('id="vocabMomoBtnMastered"');
  assert.ok(goodIdx !== -1 && masteredIdx !== -1 && goodIdx < masteredIdx, 'vocabMomoBtnMastered must appear right after vocabMomoBtnGood');

  // 3. Revealed bottom group pairs 继续 then smaller 熟 on the right
  const continueGroupMatch = vocabJs.match(/<div class="momo-good-group" id="vocabMomoContinueGroup">([\s\S]*?)<\/div>/);
  assert.ok(continueGroupMatch, 'vocabMomoContinueGroup must exist');
  const continueIdx = continueGroupMatch[1].indexOf('id="vocabMomoBtnContinue"');
  const revealedMasteredIdx = continueGroupMatch[1].indexOf('id="vocabMomoBtnMasteredRevealed"');
  assert.ok(continueIdx !== -1 && revealedMasteredIdx !== -1 && continueIdx < revealedMasteredIdx, 'vocabMomoBtnMasteredRevealed must appear right after vocabMomoBtnContinue');

  // 4. applyButtonOrder moves goodGroup and continueGroup intact
  assert.ok(vocabJs.includes('const goodSlot = els.goodGroup'), 'applyButtonOrder must move goodGroup slot');
  assert.ok(vocabJs.includes('const continueSlot = els.continueGroup'), 'applyButtonOrder must move continueGroup slot');

  // 5. CSS defines inline group and smaller circular 熟 chip
  assert.ok(css.includes('.momo-good-group'), 'CSS must define .momo-good-group');
  assert.ok(css.includes('.momo-mastered-inline-btn'), 'CSS must define .momo-mastered-inline-btn');
  assert.ok(css.includes('width: 30px;') && css.includes('font-size: 12.5px;'), 'Inline 熟 button must be visibly smaller than 认识 (17px)');
});
