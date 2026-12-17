/**
 * Vocab Module: MoMo-Style Aesthetic Ebbinghaus Vocabulary Flashcards Engine
 * Implements the design matching user reference screenshots:
 * - Unrevealed State: Serif word, UK/US phonetic pill, covered frosted placeholder bars,
 *   guidance prompt, and 3 rating buttons: [认识 (green)], [模糊 (amber)], [忘记了 (red)]
 * - Revealed State: Syllabified word (nas·ty) + green check badge, phonetic pill,
 *   dotted-underlined Chinese definitions, Example Sentence Card, Collocations & Relations Card,
 *   and 2 action buttons: [继续 (green)], [记错了 (red)]
 * - Top Bar: Back (<), Progress count (9/10), Undo (↩), Star (☆), Settings (···)
 * - Frosted Settings Sheet: Dictionary Switcher, Year/Text Filter, Review Status, Sort Strategy, Search & Stats
 */
(function() {
  const STORAGE_KEY = 'KAOYAN_VOCAB_PROGRESS_V2';
  const SETTINGS_KEY = 'KAOYAN_VOCAB_USER_SETTINGS_V1';
  const LAST_POSITION_KEY = 'KAOYAN_VOCAB_LAST_POSITION_V2';
  const DAILY_LOG_KEY = 'KAOYAN_VOCAB_DAILY_LOG_V1';
  const RUSH_MARKED_KEY = 'KAOYAN_VOCAB_RUSH_MARKED_V1';
  const RUSH_PREFS_KEY = 'KAOYAN_VOCAB_RUSH_PREFS_V1';
  const LOOKUP_HISTORY_KEY = 'KAOYAN_VOCAB_LOOKUP_HISTORY_V1';

  // 艾宾浩斯 11 级复习周期 (Level 0 ~ Level 10, 毫秒)
  // [12小时, 1天, 2天, 3天, 4天, 5天, 6天, 7天, 8天, 9天, 10天]
  // 说明：Level 0 归为「新学中」(status='new')；在 0 档点「忘记了/记错了」则 5 分钟后复习
  const LEARNING_NEW_RETRY_MS = 5 * 60 * 1000;
  const EBB_INTERVALS = [
    12 * 60 * 60 * 1000,
    1 * 24 * 60 * 60 * 1000,
    2 * 24 * 60 * 60 * 1000,
    3 * 24 * 60 * 60 * 1000,
    4 * 24 * 60 * 60 * 1000,
    5 * 24 * 60 * 60 * 1000,
    6 * 24 * 60 * 60 * 1000,
    7 * 24 * 60 * 60 * 1000,
    8 * 24 * 60 * 60 * 1000,
    9 * 24 * 60 * 60 * 1000,
    10 * 24 * 60 * 60 * 1000
  ];

  // Plan B 统一口径：未学或处于 0 档（且未标熟）均归为「新学中」
  function isWordNewState(rec) {
    if (!rec) return true;
    if (rec.status === 'mastered') return false;
    if (rec.status === 'new') return true;
    return (Number(rec.level) || 0) === 0;
  }

  function matchesPrimaryFilter(itemVal, filterVal) {
    if (!filterVal || filterVal === 'all') return true;
    if (Array.isArray(filterVal)) {
      return filterVal.length === 0 || filterVal.includes(itemVal);
    }
    return itemVal === filterVal;
  }

  function normalizePrimaryFilter(filterVal, validOptions) {
    const opts = Array.isArray(validOptions) ? validOptions : [];
    if (!filterVal || filterVal === 'all') return 'all';
    if (Array.isArray(filterVal)) {
      const cleaned = Array.from(new Set(filterVal.filter(v => opts.includes(v))));
      if (cleaned.length === 0 || (opts.length > 0 && cleaned.length === opts.length)) {
        return 'all';
      }
      return cleaned;
    }
    return opts.includes(filterVal) ? filterVal : 'all';
  }

  const POS_MAP = {
    'n.': 'n.',
    'v.': 'v.',
    'vt.': 'vt.',
    'vi.': 'vi.',
    'adj.': 'adj.',
    'adv.': 'adv.',
    'prep.': 'prep.',
    'conj.': 'conj.',
    'pron.': 'pron.',
    'abbr.': 'abbr.',
    'n./v.': 'n./v.'
  };

  /**
   * English Syllable Division Helper (e.g. nasty -> nas·ty, market -> mar·ket)
   */
  function formatWordWithSyllables(word) {
    if (!word || word.length <= 3) return word;
    if (word.includes(' ') || word.includes('-') || word.includes('·')) return word;

    // 1. Common prefixes
    let prefix = '';
    let rest = word;
    const prefixes = ['inter', 'trans', 'super', 'anti', 'over', 'under', 'auto', 'semi', 'non', 'pre', 'dis', 'mis', 'sub', 'con', 'com', 'pro', 'per', 're', 'de', 'un', 'in', 'ex'];
    for (const p of prefixes) {
      if (rest.toLowerCase().startsWith(p) && rest.length > p.length + 2) {
        prefix = p + '·';
        rest = rest.slice(p.length);
        break;
      }
    }

    // 2. Common suffixes
    let suffix = '';
    const suffixes = ['tion', 'sion', 'ment', 'ness', 'able', 'ible', 'ful', 'less', 'ity', 'ive', 'ous', 'ing', 'ist', 'ism', 'ize', 'ise', 'ly'];
    for (const s of suffixes) {
      if (rest.toLowerCase().endsWith(s) && rest.length > s.length + 2) {
        suffix = '·' + s;
        rest = rest.slice(0, rest.length - s.length);
        break;
      }
    }

    // 3. Divide between double consonants or clusters
    let middle = rest.replace(/([aeiouy]+)([^aeiouy]{2,})([aeiouy]+)/gi, (m, v, c, v2) => {
      const splitIndex = Math.floor(c.length / 2);
      return v + c.slice(0, splitIndex) + '·' + c.slice(splitIndex) + v2;
    });

    // 4. Single consonant between vowels
    middle = middle.replace(/([aeiouy]+)([^aeiouy·])([aeiouy]+)/gi, '$1·$2$3');

    return (prefix + middle + suffix).replace(/·+/g, '·').replace(/^·|·$/g, '');
  }

  let appState = {
    rawVocabData: [],
    progress: {},
    currentList: [],
    currentIndex: 0,
    isFlipped: false,
    lastGrade: null, // 'good' | 'hard' | 'forgot' | null
    studyMode: 'en-zh',
    autoAudio: false,
    audioAccent: 'us', // 'us' (美音, 默认) | 'uk' (英音)
    unrevealedButtonOrder: 'good_hard_forgot', // 'good_hard_forgot' | 'forgot_hard_good'
    revealedButtonOrder: 'wrong_continue',     // 'wrong_continue' | 'continue_wrong'
    filterDrawerOpen: false,
    activeRelationTab: 'phrases', // 'phrases' | 'synonyms' | 'mindchain' | 'lookalikes'
    historyStack: [],
    sessionRetryMap: new Map(),
    learnSort: 'default',  // 'default' | 'frequency' | 'random'
    reviewSort: 'urgency', // 'urgency' | 'frequency' | 'random' | 'default'
    yearFilterBySource: {},
    filters: {
      source: 'nanxiao_sushua',
      year: 'all', // 'all' | string | string[]
      text: 'all',
      state: 'all',
      sort: 'default',
      search: ''
    },
    isInitialized: false
  };

  const rushState = {
    scope: 'all',        // 'all' | 'new' | 'due' | 'marked'
    sort: 'default',     // 'default' | 'frequency' | 'random'
    pageSize: 12,
    page: 0,
    maskMode: 'hide_zh', // 'hide_zh' | 'hide_en' | 'show_all'
    enRepeats: 1,
    thinkMs: 2000,
    speakZh: true,
    autoNextPage: true,
    isPlaying: false,
    activeRowIdx: -1,
    revealedRows: new Set(),
    expandedRows: new Set(),
    markedWords: new Set(),
    playRunId: 0,
    playTimer: null,
    randomKeys: [],
    dictation: {
      active: false,
      queue: [],
      index: 0,
      results: [],
      checked: false,
      lastCorrect: false,
      lastInput: ''
    }
  };

  let els = {};
  let toastTimer = null;

  window.VocabModule = {
    lastPosition: null,
    targetResumeWord: undefined,

    init(containerId) {
      const container = document.getElementById(containerId || 'vocabSection');
      if (!container) return;

      if (!appState.isInitialized) {
        this.loadSettings();
        this.loadRushState();
        this.renderHtmlStructure(container);
        this.cacheDomElements();
        this.loadRawData();
        this.loadProgress();
        this.populateDropdowns();
        this.bindEvents();
        this.applyButtonOrder();
        appState.isInitialized = true;
      }

      this.syncWithAppState();
      this.applyFiltersAndRender();
      if (!appState.currentView || appState.currentView === 'home') {
        this.showHomeView();
      }
      if (typeof window !== 'undefined' && window.CloudSyncModule && typeof window.CloudSyncModule.refreshUI === 'function') {
        window.CloudSyncModule.refreshUI();
      }

      if (typeof window !== 'undefined' && window.DataLoader && window.DataLoader.loadVocabRelations && !window.KAOYAN_VOCAB_RELATIONS) {
        window.DataLoader.loadVocabRelations().then(() => {
          if (appState.currentView === 'study' && appState.currentList && appState.currentList[appState.currentIndex]) {
            this.renderMomoCard(appState.currentList[appState.currentIndex]);
          }
        }).catch(() => {});
      }
    },

    loadSettings() {
      let hasSavedSort = false;
      let hasSavedLearnSort = false;
      let hasSavedReviewSort = false;
      try {
        const saved = localStorage.getItem(SETTINGS_KEY);
        if (saved) {
          const cfg = JSON.parse(saved);
          if (typeof cfg.autoAudio === 'boolean') appState.autoAudio = cfg.autoAudio;
          if (cfg.audioAccent === 'us' || cfg.audioAccent === 'uk') {
            appState.audioAccent = cfg.audioAccent;
          }
          if (cfg.unrevealedButtonOrder === 'good_hard_forgot' || cfg.unrevealedButtonOrder === 'forgot_hard_good') {
            appState.unrevealedButtonOrder = cfg.unrevealedButtonOrder;
          }
          if (cfg.revealedButtonOrder === 'wrong_continue' || cfg.revealedButtonOrder === 'continue_wrong') {
            appState.revealedButtonOrder = cfg.revealedButtonOrder;
          }
          if (cfg.sort === 'default' || cfg.sort === 'frequency' || cfg.sort === 'urgency' || cfg.sort === 'random') {
            appState.filters.sort = cfg.sort;
            hasSavedSort = true;
          }
          if (cfg.learnSort === 'default' || cfg.learnSort === 'frequency' || cfg.learnSort === 'random') {
            appState.learnSort = cfg.learnSort;
            hasSavedLearnSort = true;
          }
          if (cfg.reviewSort === 'urgency' || cfg.reviewSort === 'frequency' || cfg.reviewSort === 'random' || cfg.reviewSort === 'default') {
            appState.reviewSort = cfg.reviewSort;
            hasSavedReviewSort = true;
          }
          if (cfg.yearFilterBySource && typeof cfg.yearFilterBySource === 'object') {
            appState.yearFilterBySource = Object.assign({}, cfg.yearFilterBySource);
          }
        }
      } catch (e) {}

      try {
        const posSaved = localStorage.getItem(LAST_POSITION_KEY);
        if (posSaved) {
          this.lastPosition = JSON.parse(posSaved);
          if (this.lastPosition) {
            if (this.lastPosition.source) appState.filters.source = this.lastPosition.source;
            if (this.lastPosition.year) appState.filters.year = this.lastPosition.year;
            if (this.lastPosition.text) appState.filters.text = this.lastPosition.text;
            if (this.lastPosition.state) appState.filters.state = this.lastPosition.state;
            if (!hasSavedSort && this.lastPosition.sort) appState.filters.sort = this.lastPosition.sort;
          }
        }
      } catch (e) {}

      const src = appState.filters.source || 'nanxiao_sushua';
      if (appState.yearFilterBySource && appState.yearFilterBySource[src] !== undefined) {
        appState.filters.year = appState.yearFilterBySource[src];
      }
      if (!hasSavedLearnSort && (appState.filters.sort === 'frequency' || appState.filters.sort === 'random' || appState.filters.sort === 'default')) {
        appState.learnSort = appState.filters.sort;
      }
      if (!hasSavedReviewSort && (appState.filters.sort === 'frequency' || appState.filters.sort === 'random' || appState.filters.sort === 'urgency' || appState.filters.sort === 'default')) {
        appState.reviewSort = appState.filters.sort;
      }
    },

    emitDataChanged(kind) {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('kaoyanVocabDataChanged', { detail: { kind } }));
      }
    },

    saveSettings() {
      try {
        const src = appState.filters.source || 'nanxiao_sushua';
        appState.yearFilterBySource = appState.yearFilterBySource || {};
        appState.yearFilterBySource[src] = appState.filters.year || 'all';
        const cfg = {
          autoAudio: appState.autoAudio,
          audioAccent: appState.audioAccent || 'us',
          unrevealedButtonOrder: appState.unrevealedButtonOrder,
          revealedButtonOrder: appState.revealedButtonOrder,
          sort: appState.filters.sort || 'default',
          learnSort: appState.learnSort || 'default',
          reviewSort: appState.reviewSort || 'urgency',
          yearFilterBySource: appState.yearFilterBySource
        };
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(cfg));
        this.emitDataChanged('settings');
      } catch (e) {}
    },

    saveLastPosition() {
      if (!appState.currentList || appState.currentList.length === 0) return;
      const idx = appState.currentIndex;
      const cur = appState.currentList[idx];
      if (!cur) return;
      const word = String(cur.word || cur.root || '').trim();
      const src = appState.filters.source || 'all';

      const persistentState = (appState.studyMode === 'new' || appState.studyMode === 'review')
        ? 'all'
        : appState.filters.state;

      if (!this.lastPosition) {
        this.lastPosition = {
          source: src,
          year: appState.filters.year,
          text: appState.filters.text,
          state: persistentState,
          sort: appState.filters.sort,
          lastWord: word,
          lastIndex: idx,
          sourcePositions: {}
        };
      }

      this.lastPosition.source = src;
      this.lastPosition.year = appState.filters.year;
      this.lastPosition.text = appState.filters.text;
      this.lastPosition.state = persistentState;
      this.lastPosition.sort = appState.filters.sort;
      this.lastPosition.lastWord = word;
      this.lastPosition.lastIndex = idx;

      if (!this.lastPosition.sourcePositions) {
        this.lastPosition.sourcePositions = {};
      }
      this.lastPosition.sourcePositions[src] = {
        word: word,
        index: idx,
        year: appState.filters.year,
        text: appState.filters.text
      };

      try {
        localStorage.setItem(LAST_POSITION_KEY, JSON.stringify(this.lastPosition));
        this.emitDataChanged('lastPosition');
      } catch (e) {}
    },

    syncWithAppState() {
      if (this.lastPosition && this.lastPosition.source) return;
      if (appState.filters.source !== 'all') return;
      if (window.AppState) {
        const y = String(window.AppState.year);
        const t = `Text ${window.AppState.textId}`;
        if (els.yearSelect && Array.from(els.yearSelect.options).some(o => o.value === y)) {
          els.yearSelect.value = y;
          appState.filters.year = y;
          this.updateTextDropdown();
          if (els.textSelect && Array.from(els.textSelect.options).some(o => o.value === t)) {
            els.textSelect.value = t;
            appState.filters.text = t;
          }
        }
      }
    },

    loadRawData() {
      const bank = window.KAOYAN_VOCAB_BANK || [];
      appState.rawVocabData = [];
      this.freqMap = {};
      bank.forEach(([year, text, words]) => {
        words.forEach(([word, meaning]) => {
          appState.rawVocabData.push({
            year: String(year),
            text: String(text),
            word: String(word),
            meaning: String(meaning)
          });
          const low = String(word || '').toLowerCase().trim();
          this.freqMap[low] = (this.freqMap[low] || 0) + 1;
        });
      });
    },

    getWordFrequency(word, cur) {
      if (cur) {
        if (cur.freq !== undefined && cur.freq !== null && cur.freq !== '') return { text: `考频 ${cur.freq}次`, num: Number(cur.freq) };
        if (cur.freqTier) return { text: cur.freqTier, num: parseInt(String(cur.freqTier).replace(/\D/g, '')) || 1 };
      }
      const wLow = String(word || '').toLowerCase().trim();
      if (window.NANXIAO_SUSHUA_VOCAB) {
        if (!this._nanxiaoFreqMap || this._nanxiaoFreqLen !== window.NANXIAO_SUSHUA_VOCAB.length) {
          const m = new Map();
          window.NANXIAO_SUSHUA_VOCAB.forEach(x => {
            if (x && x.word && x.freq !== undefined) m.set(String(x.word).toLowerCase().trim(), Number(x.freq));
          });
          this._nanxiaoFreqMap = m;
          this._nanxiaoFreqLen = window.NANXIAO_SUSHUA_VOCAB.length;
        }
        const nf = this._nanxiaoFreqMap.get(wLow);
        if (nf !== undefined) return { text: `考频 ${nf}次`, num: nf };
      }
      if (window.EN2_2020_2026_KEY_VOCAB) {
        if (!this._en2Key2020_2026FreqMap || this._en2Key2020_2026FreqLen !== window.EN2_2020_2026_KEY_VOCAB.length) {
          const m = new Map();
          window.EN2_2020_2026_KEY_VOCAB.forEach(x => {
            if (x && x.word && x.freq !== undefined) m.set(String(x.word).toLowerCase().trim(), Number(x.freq));
          });
          this._en2Key2020_2026FreqMap = m;
          this._en2Key2020_2026FreqLen = window.EN2_2020_2026_KEY_VOCAB.length;
        }
        const kf = this._en2Key2020_2026FreqMap.get(wLow);
        if (kf !== undefined) return { text: `考频 ${kf}次`, num: kf };
      }
      if (window.EN2_CET6_VOCAB) {
        if (!this._en2Cet6FreqMap || this._en2Cet6FreqLen !== window.EN2_CET6_VOCAB.length) {
          const m = new Map();
          window.EN2_CET6_VOCAB.forEach(x => {
            if (x && x.word && x.freq !== undefined) m.set(String(x.word).toLowerCase().trim(), Number(x.freq));
          });
          this._en2Cet6FreqMap = m;
          this._en2Cet6FreqLen = window.EN2_CET6_VOCAB.length;
        }
        const ef = this._en2Cet6FreqMap.get(wLow);
        if (ef !== undefined) return { text: `考频 ${ef}次`, num: ef };
      }
      if (window.YUQUE_SUCHENG_VOCAB) {
        if (!this._suchengFreqMap || this._suchengFreqLen !== window.YUQUE_SUCHENG_VOCAB.length) {
          const m = new Map();
          window.YUQUE_SUCHENG_VOCAB.forEach(x => {
            if (x && x.word && x.freq) m.set(String(x.word).toLowerCase().trim(), Number(x.freq));
          });
          this._suchengFreqMap = m;
          this._suchengFreqLen = window.YUQUE_SUCHENG_VOCAB.length;
        }
        const sf = this._suchengFreqMap.get(wLow);
        if (sf) return { text: `考频 ${sf}次`, num: sf };
      }
      if (window.KAOYAN_VOCAB_RELATIONS && window.KAOYAN_VOCAB_RELATIONS[wLow]) {
        const rel = window.KAOYAN_VOCAB_RELATIONS[wLow];
        if (rel.sentences && rel.sentences.length > 0) {
          const sentCount = rel.sentences.length;
          const bankCount = (this.freqMap && this.freqMap[wLow]) || 1;
          const maxCount = Math.max(sentCount, bankCount);
          return { text: `考频 ${maxCount}次`, num: maxCount };
        }
      }
      const count = (this.freqMap && this.freqMap[wLow]) || 1;
      return { text: `考频 ${count}次`, num: count };
    },

    loadProgress() {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try { appState.progress = JSON.parse(saved); } catch (e) { appState.progress = {}; }
      } else {
        appState.progress = {};
      }
    },

    saveProgress() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appState.progress));
      } catch (e) {}
      this.updateStats();
      this.emitDataChanged('progress');
    },

    getTodayKey() {
      const d = new Date();
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    },

    getDailyLog() {
      const today = this.getTodayKey();
      let log = { date: today, newLearned: [], reviewed: [], history: {} };
      let hasStoredTodayLog = false;
      try {
        const raw = localStorage.getItem(DAILY_LOG_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            const hist = parsed.history && typeof parsed.history === 'object' ? parsed.history : {};
            if (parsed.date === today) {
              hasStoredTodayLog = true;
              log = {
                date: today,
                newLearned: Array.isArray(parsed.newLearned) ? parsed.newLearned : [],
                reviewed: Array.isArray(parsed.reviewed) ? parsed.reviewed : [],
                history: hist
              };
            } else if (parsed.date) {
              // Archive previous day's summary
              hist[parsed.date] = {
                newCount: Array.isArray(parsed.newLearned) ? parsed.newLearned.length : 0,
                reviewCount: Array.isArray(parsed.reviewed) ? parsed.reviewed.length : 0
              };
              log = {
                date: today,
                newLearned: [],
                reviewed: [],
                history: hist
              };
            }
          }
        }
      } catch (e) {}

      // Cross-check with appState.progress so activities today are never missed even on fresh tabs
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayStartTs = todayStart.getTime();

      const newSet = new Set(log.newLearned);
      const reviewSet = new Set(log.reviewed);

      // Heal legacy overlap: words newly learned today must not also be counted as reviewed today
      let cleanedOverlap = false;
      newSet.forEach(w => {
        if (reviewSet.has(w)) {
          reviewSet.delete(w);
          cleanedOverlap = true;
        }
      });

      if (appState && appState.progress) {
        Object.keys(appState.progress).forEach(w => {
          const rec = appState.progress[w];
          if (!rec) return;
          if (newSet.has(w) || reviewSet.has(w)) return;
          if (rec.firstStudied && rec.firstStudied >= todayStartTs) {
            newSet.add(w);
          } else if (rec.lastReviewed && rec.lastReviewed >= todayStartTs && !isWordNewState(rec)) {
            reviewSet.add(w);
          }
        });
      }

      log.newLearned = Array.from(newSet);
      log.reviewed = Array.from(reviewSet);

      if (cleanedOverlap && hasStoredTodayLog) {
        try {
          localStorage.setItem(DAILY_LOG_KEY, JSON.stringify(log));
        } catch (e) {}
      }
      return log;
    },

    saveDailyLog(log) {
      try {
        localStorage.setItem(DAILY_LOG_KEY, JSON.stringify(log));
        this.emitDataChanged('dailyLog');
      } catch (e) {}
    },

    recordDailyActivity(word, type) {
      if (!word) return false;
      const log = this.getDailyLog();
      let changed = false;
      if (type === 'new') {
        if (!log.newLearned.includes(word)) {
          log.newLearned.push(word);
          changed = true;
        }
        if (log.reviewed.includes(word)) {
          log.reviewed = log.reviewed.filter(w => w !== word);
          changed = true;
        }
      } else if (type === 'review') {
        if (!log.newLearned.includes(word) && !log.reviewed.includes(word)) {
          log.reviewed.push(word);
          changed = true;
        }
      }
      if (changed) {
        this.saveDailyLog(log);
      }
      this.updateTodayStatsUI();
      return changed;
    },

    undoDailyActivity(word, wasNew) {
      if (!word) return;
      const log = this.getDailyLog();
      let changed = false;
      if (wasNew) {
        if (log.newLearned.includes(word)) {
          log.newLearned = log.newLearned.filter(w => w !== word);
          changed = true;
        }
      } else {
        if (log.reviewed.includes(word)) {
          log.reviewed = log.reviewed.filter(w => w !== word);
          changed = true;
        }
      }
      if (changed) {
        this.saveDailyLog(log);
      }
      this.updateTodayStatsUI();
    },

    updateTodayStatsUI() {
      const log = this.getDailyLog();
      const newCount = log.newLearned ? log.newLearned.length : 0;
      const reviewCount = log.reviewed ? log.reviewed.length : 0;
      if (els.homeTodayLearnCount) els.homeTodayLearnCount.textContent = String(newCount);
      if (els.homeTodayReviewCount) els.homeTodayReviewCount.textContent = String(reviewCount);
    },

    renderHtmlStructure(container) {
      container.innerHTML = `
        <!-- MoMo Vocab Home Page (Matching User Figure 1: Pastoral Tree & Learn/Review Cards) -->
        <div class="vocab-home-frame" id="vocabHomeFrame">
          <div class="vocab-home-topbar">
            <div class="vocab-home-topbar-left" style="display:flex;align-items:center;gap:8px">
              <button class="vocab-home-btn-back" id="vocabHomeBtnBack" title="返回做题/阅读等界面" aria-label="返回阅读界面">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
              </button>
              <button type="button" class="vocab-home-dict-pill" id="vocabCloudSyncPill" title="点击登录云账号，多设备自动同步进度与生词本" style="font-size:12.5px;padding:6px 10px">
                <span>☁️</span>
                <span id="vocabCloudSyncPillText">云同步</span>
              </button>
            </div>
            <div class="vocab-home-topbar-right">
              <div class="vocab-home-dict-pill" id="vocabHomeDictPill" title="点击切换词书">
                <span class="dict-icon">📖</span>
                <span class="dict-name" id="vocabHomeDictName">考频速刷词库</span>
                <span class="dict-caret">▼</span>
              </div>
              <button class="vocab-home-btn-settings" id="vocabHomeBtnSettings" title="词书设置与生词管理">···</button>
            </div>
          </div>

          <div class="vocab-home-lookup-bar">
            <button type="button" class="vocab-home-lookup-pill" id="vocabHomeLookupPill" title="下拉屏幕或点击查词 (快捷键 /)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
              <span>下拉或点击查词</span>
            </button>
          </div>

          <div class="vocab-home-center-stage" id="vocabHomeCenterStage">
            <div class="vocab-home-word-card" id="vocabHomeWordCard" title="点击发音">
              <h1 class="vocab-home-word" id="vocabHomeWord">Pastoral</h1>
              <div class="vocab-home-phonetic" id="vocabHomePhonetic" title="朗读发音">
                <span class="phonetic-audio-btn">🔊</span>
                <span class="phonetic-text" id="vocabHomePhoneticText">/ˈpɑːstərəl/</span>
              </div>
              <div class="vocab-home-meaning" id="vocabHomeMeaning">adj. 田园的；乡村生活的；牧人的</div>
              <button class="vocab-home-btn-refresh" id="vocabHomeBtnRefresh" title="随机换一个单词">↻ 随机换词</button>
            </div>
          </div>

          <div class="vocab-home-actions-row">
            <div class="vocab-home-card vocab-home-card-learn" id="vocabHomeCardLearn" title="点击开始新学">
              <div class="card-meta">
                <span class="card-title">Learn</span>
                <span class="card-badge">新学</span>
              </div>
              <div class="card-count" id="vocabHomeCountLearn">0</div>
              <div class="card-sub">待学习单词</div>
              <div class="card-today-stat" id="vocabHomeTodayLearn" title="今日已新学单词数">
                <span class="stat-label">今日已新学</span>
                <span class="stat-num" id="vocabHomeTodayLearnCount">0</span>
              </div>
            </div>

            <div class="vocab-home-card vocab-home-card-review" id="vocabHomeCardReview" title="点击开始复习">
              <div class="card-meta">
                <span class="card-title">Review</span>
                <span class="card-badge">复习</span>
              </div>
              <div class="card-count" id="vocabHomeCountReview">0</div>
              <div class="card-sub">待巩固复习</div>
              <div class="card-today-stat" id="vocabHomeTodayReview" title="今日已复习单词数">
                <span class="stat-label">今日已复习</span>
                <span class="stat-num" id="vocabHomeTodayReviewCount">0</span>
              </div>
            </div>
          </div>

          <button type="button" class="vocab-home-forecast-bar" id="vocabHomeForecastBar" title="查看未来8天每天待复习单词情况">
            <span class="forecast-title">📅 未来8天待复习</span>
            <span class="forecast-preview" id="vocabHomeForecastPreview">今日 0 · 明日 0 · 后日 0</span>
            <span class="forecast-arrow">详情 ›</span>
          </button>

          <button type="button" class="vocab-home-forecast-bar vocab-home-rush-bar" id="vocabHomeRushBar" title="一屏多词列表速刷 + 遮罩自测 + 顺序报听写带背">
            <span class="forecast-title">🎧 列表带背速刷</span>
            <span class="forecast-preview">一屏词表 · 遮罩自测 · 顺序报听写</span>
            <span class="forecast-arrow">进入 ›</span>
          </button>
        </div>

        <div class="vocab-rush-frame" id="vocabRushFrame" style="display:none">
          <header class="vocab-rush-topbar">
            <div class="rush-topbar-left">
              <button type="button" class="momo-icon-btn momo-back-btn" id="vocabRushBtnBack" title="返回主页 (Esc)">‹</button>
              <div class="rush-title-wrap">
                <div class="rush-title-main" id="vocabRushTitle">🎧 列表带背速刷</div>
                <div class="rush-title-sub" id="vocabRushSubtitle">第 1/1 组 · 共 0 词</div>
              </div>
            </div>
            <div class="rush-topbar-right">
              <select id="vocabRushScopeSelect" class="vocab-rush-mini-select" title="筛选背诵范围">
                <option value="all" selected>当前范围全部</option>
                <option value="new">🌱 仅未学</option>
                <option value="due">🔥 仅待复习</option>
                <option value="marked">🚩 仅标红词</option>
              </select>
              <select id="vocabRushSortSelect" class="vocab-rush-mini-select" title="词表排序">
                <option value="default">词表顺序</option>
                <option value="frequency">🔥 考频降序</option>
                <option value="random">🔀 随机打乱</option>
              </select>
              <select id="vocabRushPageSizeSelect" class="vocab-rush-mini-select" title="每页词数">
                <option value="10">10词/页</option>
                <option value="12" selected>12词/页</option>
                <option value="15">15词/页</option>
                <option value="20">20词/页</option>
              </select>
              <button type="button" class="momo-icon-btn momo-more-btn" id="vocabRushBtnMore" title="切换词库与考频分层">···</button>
            </div>
          </header>

          <div class="vocab-rush-toolbar" id="vocabRushToolbar">
            <div class="rush-toolbar-group">
              <button type="button" class="vocab-rush-pill-btn is-primary" id="vocabRushBtnPlay">▶ 连续带背</button>
              <button type="button" class="vocab-rush-pill-btn" id="vocabRushBtnDictation">🎧 本页乱序听写</button>
              <button type="button" class="vocab-rush-pill-btn" id="vocabRushMaskToggle" title="切换遮罩模式">🙈 遮中文</button>
            </div>
            <div class="rush-toolbar-group rush-toolbar-prefs">
              <label class="rush-inline-opt">读
                <select id="vocabRushRepeatSelect" class="vocab-rush-tiny-select">
                  <option value="1">1遍</option>
                  <option value="2">2遍</option>
                </select>
              </label>
              <label class="rush-inline-opt">停顿
                <select id="vocabRushThinkSelect" class="vocab-rush-tiny-select">
                  <option value="1500">1.5s</option>
                  <option value="2000" selected>2.0s</option>
                  <option value="3500">3.5s</option>
                </select>
              </label>
              <button type="button" class="vocab-rush-pill-btn is-compact" id="vocabRushBtnSpeakZh" title="揭晓后是否中文播报释义">🗣️ 读中文: 开</button>
              <button type="button" class="vocab-rush-pill-btn is-compact is-active" id="vocabRushBtnAutoNext" title="本页带背结束后自动翻到下一组继续朗读">🔁 自动下组: 开</button>
              <button type="button" class="vocab-rush-pill-btn is-compact" id="vocabRushBtnFilterMarked" title="只看/重背已标红单词">🚩 标红 (<span id="vocabRushMarkedCount">0</span>)</button>
              <button type="button" class="vocab-rush-pill-btn is-compact is-subtle" id="vocabRushBtnClearMarked" title="清空所有标红记录">清空标红</button>
            </div>
          </div>

          <div class="vocab-rush-status-bar" id="vocabRushStatusBar" style="display:none">
            <span class="rush-status-dot"></span>
            <span class="rush-status-text" id="vocabRushStatusText">准备带背...</span>
          </div>

          <div class="vocab-rush-dictation-card" id="vocabRushDictationCard" style="display:none"></div>
          <div class="vocab-rush-complete-bar" id="vocabRushCompleteBar" style="display:none"></div>

          <div class="vocab-rush-table-wrap">
            <div class="vocab-rush-table-head">
              <span class="col-idx">#</span>
              <span class="col-word">单词 · 考频</span>
              <span class="col-meaning">核心词义（点击遮罩可偷看）</span>
              <span class="col-actions">操作</span>
            </div>
            <div class="vocab-rush-list" id="vocabRushList"></div>
          </div>

          <footer class="vocab-rush-pagination">
            <button type="button" class="vocab-rush-page-btn" id="vocabRushPrevPage">‹ 上一组</button>
            <div class="rush-page-indicator">
              第 <input type="number" id="vocabRushPageInput" class="vocab-rush-page-input" min="1" value="1"> / <span id="vocabRushTotalPages">1</span> 组
            </div>
            <button type="button" class="vocab-rush-page-btn" id="vocabRushNextPage">下一组 ›</button>
          </footer>
        </div>

        <div class="vocab-momo-frame" id="vocabMomoFrame" style="display:none">
          
          <!-- MoMo Top Bar -->
          <header class="vocab-momo-topbar">
            <div class="momo-topbar-left">
              <button class="momo-icon-btn momo-back-btn" id="vocabMomoBtnBack" title="返回主页">‹</button>
              <span class="momo-progress-text" id="vocabMomoProgress">1/1</span>
            </div>

            <div class="momo-topbar-right">
              <button class="momo-icon-btn momo-lookup-btn" id="vocabMomoBtnLookup" title="查词 (下拉屏幕或快捷键 /)" aria-label="查词">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
              </button>
              <button class="momo-icon-btn" id="vocabMomoBtnUndo" title="撤回评分 (快捷键 Z)">↩</button>
              <button class="momo-icon-btn momo-star-btn" id="vocabMomoBtnStar" title="收藏至生词本 (快捷键 S)">☆</button>
              <button class="momo-icon-btn momo-more-btn" id="vocabMomoBtnMore" title="切换词库与背诵设置">···</button>
            </div>
          </header>

          <!-- Top Word Mastery / Familiarity Bar -->
          <div class="momo-mastery-bar" id="vocabMomoMasteryBar" style="display:none" title="当前单词熟练度等级 (Lv.0 ~ Lv.10)">
            <span class="momo-mastery-pill tier-unseen" id="vocabMomoMasteryBadge">新词 · Lv.0</span>
            <div class="momo-mastery-track" aria-hidden="true">
              <div class="momo-mastery-fill tier-unseen" id="vocabMomoMasteryFill" style="width:0%"></div>
            </div>
            <span class="momo-mastery-meta" id="vocabMomoMasteryMeta">0/10</span>
          </div>

          <!-- Central Interactive Stage Area -->
          <main class="vocab-momo-stage" id="vocabMomoStage">
            
            <!-- Word Header Block -->
            <div class="momo-header-block">
              <div class="momo-word-title-row">
                <h1 class="momo-word" id="vocabMomoWord">Loading...</h1>
                <span class="momo-checkmark" id="vocabMomoCheckmark" style="display:none">✓</span>
                <span class="momo-freq-badge" id="vocabMomoFreqBadge" style="display:none">考频 1次</span>
              </div>

              <!-- Phonetic Badge (UK / US) -->
              <div class="momo-phonetic-pill" id="vocabMomoPhoneticPill" title="点击播放纯正美音 (快捷键 A)">
                <span id="vocabMomoPhoneticText">美 🔊 /'nɑ:sti/</span>
              </div>

              <!-- Unrevealed Skeletons (Covered Definition Placeholder Bars) -->
              <div class="momo-skeleton-wrap" id="vocabMomoSkeletons" title="点击查看释义 (快捷键 空格)">
                <div class="momo-skeleton-bar bar-1"></div>
                <div class="momo-skeleton-bar bar-2"></div>
              </div>

              <!-- Revealed Definitions Row -->
              <div class="momo-definitions-box" id="vocabMomoDefinitions" style="display:none"></div>
            </div>

            <!-- Card 1: Authentic Context Sentence Card -->
            <section class="vocab-momo-card vocab-momo-card-sentence" id="vocabMomoCardSentence" style="display:none">
              <div class="momo-sentence-en" id="vocabMomoSentenceEn"></div>
              <div class="momo-sentence-zh" id="vocabMomoSentenceZh"></div>
              <button class="momo-btn-speak-sentence" id="vocabMomoBtnSpeakSentence" title="朗读真题例句">🔊</button>
            </section>

            <!-- Card 2: Collocations, Synonyms & MindChain Card (Tabs at Top, Content Below) -->
            <section class="vocab-momo-card vocab-momo-card-relations" id="vocabMomoCardRelations" style="display:none">
              <div class="momo-relations-tabs-bar">
                <div class="momo-tabs-left" id="vocabMomoTabsList">
                  <button class="momo-tab-pill active" data-tab="phrases">词组搭配</button>
                  <button class="momo-tab-pill" data-tab="synonyms">近义</button>
                  <button class="momo-tab-pill" data-tab="mindchain">助记</button>
                  <button class="momo-tab-pill" data-tab="lookalikes">形近</button>
                </div>
                <div class="momo-tabs-right">
                  <button class="momo-tab-tool-btn" id="vocabMomoBtnNote" title="添加/编辑个人助记笔记">✎+</button>
                  <button class="momo-tab-tool-btn" id="vocabMomoBtnRelMore" title="查看更多考点关联">≡</button>
                </div>
              </div>

              <div class="momo-colloc-list" id="vocabMomoCollocList"></div>

              <!-- Personal Note Editor Box (Toggled by ✎+) -->
              <div class="momo-note-editor-box" id="vocabMomoNoteEditorBox" style="display:none">
                <textarea class="momo-note-textarea" id="vocabMomoNoteInput" placeholder="记录你对这个词的独特联想、易混点或助记口诀..." rows="3"></textarea>
                <div class="momo-note-actions">
                  <button class="momo-note-btn-cancel" id="vocabMomoNoteBtnCancel">取消</button>
                  <button class="momo-note-btn-save" id="vocabMomoNoteBtnSave">保存笔记</button>
                </div>
              </div>
            </section>

          </main>

          <!-- Bottom Action Bar -->
          <footer class="vocab-momo-bottombar">
            
            <!-- Unrevealed Phase (Prompt & 3 Grade Buttons) -->
            <div id="vocabMomoUnrevealedWrap" style="width:100%">
              <div class="momo-hint-text">
                瞬间想起词义，选「认识」<br>
                思考后想起词义，选「模糊」
              </div>
              <div class="momo-buttons-row" id="vocabMomoUnrevealedRow">
                <button class="momo-grade-btn" id="vocabMomoBtnGood" title="快捷键: 1 / ← / 空格">
                  <span class="momo-btn-text">认识</span>
                  <span class="momo-btn-bar bar-green"></span>
                </button>
                <button class="momo-grade-btn" id="vocabMomoBtnHard" title="快捷键: 2 / ↓">
                  <span class="momo-btn-text">模糊</span>
                  <span class="momo-btn-bar bar-amber"></span>
                </button>
                <button class="momo-grade-btn" id="vocabMomoBtnForgot" title="快捷键: 3 / →">
                  <span class="momo-btn-text">忘记了</span>
                  <span class="momo-btn-bar bar-red"></span>
                </button>
                <button type="button" class="momo-mastered-btn momo-mastered-inline-btn" id="vocabMomoBtnMastered" title="标为熟词（不再安排背诵）">熟</button>
              </div>
              <div class="momo-swap-link-wrap">
                <button type="button" class="momo-quick-swap-link" id="vocabQuickSwapUnrevealed" title="切换「认识 / 模糊 / 忘记」左右按键顺序">⇄ 切换左右顺序</button>
              </div>
            </div>

            <!-- Revealed Phase (2 Action Buttons: Continue & Wrong) -->
            <div id="vocabMomoRevealedWrap" style="width:100%;display:none">
              <div class="momo-buttons-row" id="vocabMomoRevealedRow" style="justify-content:space-around">
                <button class="momo-action-btn" id="vocabMomoBtnWrong" title="快捷键: 1 / ←">
                  <span class="momo-btn-text">记错了</span>
                  <span class="momo-btn-bar bar-red"></span>
                </button>
                <button class="momo-action-btn" id="vocabMomoBtnContinue" title="快捷键: 3 / → / 空格">
                  <span class="momo-btn-text">继续</span>
                  <span class="momo-btn-bar bar-green"></span>
                </button>
                <button type="button" class="momo-mastered-btn momo-mastered-inline-btn" id="vocabMomoBtnMasteredRevealed" title="标为熟词（不再安排背诵）">熟</button>
              </div>
              <div class="momo-swap-link-wrap">
                <button type="button" class="momo-quick-swap-link" id="vocabQuickSwapRevealed" title="切换「记错了 / 继续」左右按键顺序">⇄ 切换左右顺序</button>
              </div>
            </div>

          </footer>

        </div>

        <!-- Settings & Filters Drawer Modal Sheet (Triggered by ···) -->
        <div class="vocab-momo-sheet-overlay" id="vocabFilterModal">
          <div class="vocab-momo-sheet-card">
            <div class="momo-sheet-header">
              <div class="momo-sheet-title">
                <span>⚙️ 词库与背诵设置</span>
                <span class="vocab-sheet-count-pill">已匹配 <strong id="vocabCurrentListCount">0</strong> 词</span>
              </div>
              <button class="momo-sheet-close-btn" id="vocabFilterModalClose" aria-label="关闭设置">✕</button>
            </div>

            <div class="vocab-search-wrap">
              <span class="vocab-search-icon">🔍</span>
              <input type="text" id="vocabSearchInput" class="vocab-search-input" placeholder="搜索考研重点词汇或释义...">
            </div>

            <!-- 5-Column KPI Stats Ribbon -->
            <div class="vocab-stats-ribbon" id="vocabStatsRibbon">
              <div class="vocab-stats-chips-group">
                <div class="vocab-stat-chip" data-filter="all" title="点击显示全部单词">
                  <span class="vocab-stat-num" id="vocabStatTotal">0</span>
                  <span class="vocab-stat-label">📚 范围</span>
                </div>
                <div class="vocab-stat-chip is-due" data-filter="due" title="点击仅看今日到期复习">
                  <span class="vocab-stat-num" id="vocabStatDue">0</span>
                  <span class="vocab-stat-label">🔥 待办</span>
                </div>
                <div class="vocab-stat-chip" data-filter="new" title="点击仅看尚未学习/新学中">
                  <span class="vocab-stat-num" id="vocabStatNew">0</span>
                  <span class="vocab-stat-label">🌱 未学</span>
                </div>
                <div class="vocab-stat-chip" data-filter="all" title="记忆巩固中的单词数">
                  <span class="vocab-stat-num" id="vocabStatLearning">0</span>
                  <span class="vocab-stat-label">📖 记忆</span>
                </div>
                <div class="vocab-stat-chip is-mastered" data-filter="mastered" title="点击仅看已标记熟词">
                  <span class="vocab-stat-num" id="vocabStatMastered">0</span>
                  <span class="vocab-stat-label">🏆 掌握</span>
                </div>
              </div>
            </div>

            <!-- Section 1: Dictionary & Filters -->
            <div class="vocab-settings-section">
              <div class="vocab-settings-section-title">📚 词库与选词范围</div>
              <div class="vocab-filter-grid vocab-filter-grid-scope">
                <div class="vocab-filter-item vocab-filter-item-full">
                  <label class="vocab-filter-label">词库来源</label>
                  <select id="vocabSourceSelect" class="vocab-select vocab-select-primary">
                    <option value="nanxiao_sushua">📑 英语二高频速刷词库 (2,872词)</option>
                    <option value="en2_2020_2026_key">🎯 2020-2026英二真题关键词 (阅读/新题型精选 · 350词)</option>
                    <option value="en2_cet6">📘 英二+六级（六级考频+英二考频 · 4,848词）</option>
                    <option value="all">📚 全真题词库 (3,199词)</option>
                    <option value="bookmarked">⭐ 我的生词本 (已收藏词汇)</option>
                  </select>
                </div>
                <div class="vocab-filter-item vocab-filter-item-full">
                  <div class="vocab-filter-label-row">
                    <label class="vocab-filter-label" id="vocabFilterLabel1">定位年份</label>
                    <div class="vocab-tier-quick-actions" id="vocabYearQuickActions" style="display:none">
                      <span class="vocab-tier-hint">支持多选</span>
                      <button type="button" class="vocab-tier-quick-btn" data-tier-quick="all">全选</button>
                    </div>
                  </div>
                  <div class="vocab-year-multi-pills" id="vocabYearMultiPills" style="display:none"></div>
                  <select id="vocabYearSelect" class="vocab-select">
                    <option value="all">全量年份 (2010-2026)</option>
                  </select>
                </div>
                <div class="vocab-filter-item">
                  <label class="vocab-filter-label" id="vocabFilterLabel2">定位篇章</label>
                  <select id="vocabTextSelect" class="vocab-select">
                    <option value="all">全量篇章</option>
                  </select>
                </div>
                <div class="vocab-filter-item">
                  <label class="vocab-filter-label">复习状态</label>
                  <select id="vocabStateSelect" class="vocab-select">
                    <option value="all">全量词库</option>
                    <option value="due">🔥 今日急需复习</option>
                    <option value="new">🌱 尚未学习</option>
                    <option value="mastered">🏆 永久掌握</option>
                  </select>
                </div>
                <div class="vocab-filter-item">
                  <label class="vocab-filter-label">🌱 新学策略</label>
                  <select id="vocabLearnSortSelect" class="vocab-select">
                    <option value="default">真题/词书顺序</option>
                    <option value="frequency">🔥 考频降序 (高频优先)</option>
                    <option value="random">🔀 随机打乱</option>
                  </select>
                </div>
                <div class="vocab-filter-item">
                  <label class="vocab-filter-label">🔥 复习策略</label>
                  <select id="vocabReviewSortSelect" class="vocab-select">
                    <option value="urgency">🚨 遗忘紧迫优先</option>
                    <option value="frequency">🔥 考频降序 (高频优先)</option>
                    <option value="random">🔀 随机打乱</option>
                    <option value="default">真题/词书顺序</option>
                  </select>
                </div>
                <select id="vocabSortSelect" style="display:none" aria-hidden="true">
                  <option value="default">真题顺序</option>
                  <option value="frequency">🔥 考频降序 (高频优先)</option>
                  <option value="urgency">🚨 遗忘紧迫优先</option>
                  <option value="random">🔀 随机打乱</option>
                </select>
              </div>
            </div>

            <!-- Section 2: Interaction & Audio Preferences -->
            <div class="vocab-settings-section">
              <div class="vocab-settings-section-title">🎛️ 背诵交互与发音偏好</div>
              <div class="vocab-filter-grid vocab-filter-grid-prefs">
                <div class="vocab-filter-item">
                  <label class="vocab-filter-label">评级顺序 (未翻牌)</label>
                  <select id="vocabUnrevealedOrderSelect" class="vocab-select">
                    <option value="good_hard_forgot">认识 · 模糊 · 忘记 (默认)</option>
                    <option value="forgot_hard_good">忘记 · 模糊 · 认识</option>
                  </select>
                </div>
                <div class="vocab-filter-item">
                  <label class="vocab-filter-label">结算顺序 (翻牌后)</label>
                  <select id="vocabRevealedOrderSelect" class="vocab-select">
                    <option value="wrong_continue">记错了 · 继续 (默认)</option>
                    <option value="continue_wrong">继续 · 记错了</option>
                  </select>
                </div>
                <div class="vocab-filter-item">
                  <label class="vocab-filter-label">发音偏好</label>
                  <select id="vocabAudioAccentSelect" class="vocab-select">
                    <option value="us">🇺🇸 纯正美音 (默认)</option>
                    <option value="uk">🇬🇧 纯正英音</option>
                  </select>
                </div>
              </div>

              <div class="vocab-settings-actions-row">
                <div class="vocab-settings-actions-left">
                  <button type="button" class="vocab-action-pill-btn" id="vocabToggleAudioBtn">
                    <span>🔊</span> 自动发音: <span>关</span>
                  </button>
                  <button type="button" class="vocab-action-pill-btn vocab-action-forecast-btn" id="vocabBtnReviewForecast">📅 未来8天复习计划</button>
                </div>
                <button type="button" id="vocabBtnResetFilter" class="vocab-action-pill-btn vocab-action-danger-btn">🔄 重置当前词库</button>
              </div>
            </div>

            <!-- Section 3: Cloud Sync & Backup -->
            <div class="vocab-sync-bar">
              <div class="vocab-sync-bar-header">
                <span>☁️ 跨设备同步与备份（进度 & 生词本）</span>
              </div>
              <button type="button" class="vocab-action-pill-btn vocab-cloud-account-btn" id="vocabBtnCloudAccount">☁️ 登录云账号自动同步（未登录）</button>
              <div class="vocab-sync-io-grid">
                <button type="button" class="vocab-action-pill-btn vocab-sync-io-btn" id="vocabBtnExportProgress">📤 导出背诵进度</button>
                <button type="button" class="vocab-action-pill-btn vocab-sync-io-btn" id="vocabBtnImportProgress">📥 导入背诵进度</button>
                <button type="button" class="vocab-action-pill-btn vocab-sync-io-btn" id="vocabBtnExportBook">📒 导出生词本</button>
                <button type="button" class="vocab-action-pill-btn vocab-sync-io-btn" id="vocabBtnImportBook">📲 导入生词本</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Exam Citations Modal Sheet (Triggered by ≡) -->
        <div class="vocab-momo-sheet-overlay" id="vocabCitationsModal" style="display:none">
          <div class="momo-citations-sheet" id="vocabCitationsSheet">
            <div class="momo-sheet-header">
              <div class="momo-sheet-title">
                <span id="vocabCitationsTitle">考点关联 · 历年真题出处</span>
                <span style="font-size:12px;font-weight:normal;color:var(--momo-text-muted);margin-left:8px" id="vocabCitationsCount">共 3 处收录</span>
              </div>
              <button class="momo-sheet-close-btn" id="vocabCitationsBtnClose">✕</button>
            </div>
            <div class="momo-citations-body" id="vocabCitationsBody"></div>
          </div>
        </div>

        <!-- 8-Day Review Forecast Modal Sheet -->
        <div class="vocab-momo-sheet-overlay" id="vocabForecastModal" style="display:none;z-index:260">
          <div class="momo-citations-sheet vocab-forecast-sheet" id="vocabForecastSheet">
            <div class="momo-sheet-header">
              <div class="momo-sheet-title">📅 未来 8 天待复习单词计划</div>
              <button type="button" class="momo-sheet-close-btn" id="vocabForecastBtnClose">✕</button>
            </div>
            <div class="vocab-forecast-body" id="vocabForecastBody"></div>
          </div>
        </div>

        <!-- Pull-Down Quick Word Lookup Indicator & Slide-Down Drawer -->
        <div class="vocab-pull-lookup-hint" id="vocabPullLookupHint" aria-hidden="true">
          <span class="pull-hint-arrow">↓</span>
          <span class="pull-hint-text" id="vocabPullLookupHintText">下拉查词</span>
        </div>

        <div class="vocab-lookup-overlay" id="vocabQuickLookupModal" aria-hidden="true">
          <div class="vocab-lookup-panel" id="vocabQuickLookupPanel" role="dialog" aria-label="快速查词">
            <div class="vocab-lookup-header">
              <div class="vocab-lookup-input-box">
                <svg class="vocab-lookup-search-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <input type="search" id="vocabLookupInput" class="vocab-lookup-input" placeholder="输入英文单词或中文释义查词..." autocomplete="off" autocapitalize="off" spellcheck="false">
                <button type="button" class="vocab-lookup-clear-btn" id="vocabLookupClearBtn" style="display:none" title="清空输入">✕</button>
              </div>
              <button type="button" class="vocab-lookup-close-btn" id="vocabLookupCloseBtn">取消</button>
            </div>
            <div class="vocab-lookup-body" id="vocabLookupBody"></div>
            <button type="button" class="vocab-lookup-handle" id="vocabLookupHandle" title="收起查词面板" aria-label="收起查词面板"><span></span></button>
          </div>
        </div>

        <!-- Toast Feedback -->
        <div class="vocab-toast" id="vocabToast"></div>

        <!-- Compatibility Elements for Tests & Legacy Bridge (Hidden) -->
        <div style="display:none !important">
          <span id="vocabSessionProgressText">1 / 1</span>
          <span id="vocabSessionPercent">0%</span>
          <div id="vocabProgressBar"></div>
          <div id="vocabCardScene" class="vocab-card-scene">
            <div id="vocabCardFlipper" class="vocab-card-flipper">
              <div id="vocabFaceFront" class="vocab-face vocab-face-front">
                <div id="vocabProvenanceFront"></div>
                <div id="vocabBadgeFront"></div>
                <div id="vocabPosBadgeFront"></div>
                <div id="vocabWordFront"></div>
                <div id="vocabClozeBoxFront"></div>
                <button id="vocabBtnAudioFront"></button>
                <button id="vocabBtnStarFront"></button>
                <button id="vocabBtnForgotFront"></button>
                <button id="vocabBtnHardFront"></button>
                <button id="vocabBtnGoodFront"></button>
                <span id="vocabTimeForgotFront"></span>
                <span id="vocabTimeHardFront"></span>
                <span id="vocabTimeGoodFront"></span>
                <button id="vocabBtnNextFront"></button>
              </div>
              <div id="vocabFaceBack" class="vocab-face vocab-face-back">
                <div class="vocab-card-back-content">
                  <div class="vocab-back-col vocab-back-col-left">
                    <div id="vocabWordBack"></div>
                    <div id="vocabPosBadgeBack"></div>
                    <div id="vocabDefBack"></div>
                    <div id="vocabMindChainBox"><div id="vocabMindChainHeader"></div><div id="vocabMindChainContent"></div></div>
                  </div>
                  <div class="vocab-back-col vocab-back-col-right">
                    <div id="vocabSentenceBox">
                      <div id="vocabSentenceHeader"></div>
                      <div id="vocabSentenceEn"></div>
                      <div id="vocabSentenceZh"></div>
                      <div id="vocabSentenceCustom"></div>
                    </div>
                    <div id="vocabRelationsContainer"></div>
                  </div>
                </div>
                <button id="vocabBtnAudioBack"></button>
                <button id="vocabBtnStarBack"></button>
                <button id="vocabBtnForgotBack"></button>
                <button id="vocabBtnHardBack"></button>
                <button id="vocabBtnGoodBack"></button>
                <span id="vocabTimeForgotBack"></span>
                <span id="vocabTimeHardBack"></span>
                <span id="vocabTimeGoodBack"></span>
                <button id="vocabBtnUndo"></button>
                <button id="vocabBtnFlipBack"></button>
                <button id="vocabBtnNext"></button>
              </div>
            </div>
          </div>
          <div id="vocabProgressContainer" class="vocab-progress-container"></div>
          <div id="vocabEmptyState" class="vocab-empty-state"><div id="vocabEmptyTitle"></div><div id="vocabEmptyDesc"></div><button id="vocabBtnEmptyReset"></button></div>
          <div class="vocab-top-bar" id="vocabTopBar">
            <button id="vocabToggleDrawerBtn"></button>
          </div>
          <div id="vocabFilterDrawer" class="vocab-filter-drawer"></div>
        </div>
      `;
    },

    cacheDomElements() {
      els = {
        // Home Frame elements
        homeFrame: document.getElementById('vocabHomeFrame'),
        homeBtnBack: document.getElementById('vocabHomeBtnBack'),
        homeDictPill: document.getElementById('vocabHomeDictPill'),
        homeDictName: document.getElementById('vocabHomeDictName'),
        homeBtnSettings: document.getElementById('vocabHomeBtnSettings'),
        homeWordCard: document.getElementById('vocabHomeWordCard'),
        homeWordTag: document.getElementById('vocabHomeWordTag'),
        homeWord: document.getElementById('vocabHomeWord'),
        homePhonetic: document.getElementById('vocabHomePhonetic'),
        homePhoneticText: document.getElementById('vocabHomePhoneticText'),
        homeMeaning: document.getElementById('vocabHomeMeaning'),
        homeBtnRefresh: document.getElementById('vocabHomeBtnRefresh'),
        homeCardLearn: document.getElementById('vocabHomeCardLearn'),
        homeCountLearn: document.getElementById('vocabHomeCountLearn'),
        homeTodayLearn: document.getElementById('vocabHomeTodayLearn'),
        homeTodayLearnCount: document.getElementById('vocabHomeTodayLearnCount'),
        homeCardReview: document.getElementById('vocabHomeCardReview'),
        homeCountReview: document.getElementById('vocabHomeCountReview'),
        homeTodayReview: document.getElementById('vocabHomeTodayReview'),
        homeTodayReviewCount: document.getElementById('vocabHomeTodayReviewCount'),
        homeNavDict: document.getElementById('vocabHomeNavDict'),
        homeNavDeck: document.getElementById('vocabHomeNavDeck'),
        homeNavStats: document.getElementById('vocabHomeNavStats'),

        frame: document.getElementById('vocabMomoFrame'),
        momoWord: document.getElementById('vocabMomoWord'),
        momoCheckmark: document.getElementById('vocabMomoCheckmark'),
        momoFreqBadge: document.getElementById('vocabMomoFreqBadge'),
        momoProgress: document.getElementById('vocabMomoProgress'),
        momoMasteryBar: document.getElementById('vocabMomoMasteryBar'),
        momoMasteryBadge: document.getElementById('vocabMomoMasteryBadge'),
        momoMasteryFill: document.getElementById('vocabMomoMasteryFill'),
        momoMasteryMeta: document.getElementById('vocabMomoMasteryMeta'),
        momoPhoneticPill: document.getElementById('vocabMomoPhoneticPill'),
        momoPhoneticText: document.getElementById('vocabMomoPhoneticText'),
        momoSkeletons: document.getElementById('vocabMomoSkeletons'),
        momoDefinitions: document.getElementById('vocabMomoDefinitions'),

        cardSentence: document.getElementById('vocabMomoCardSentence'),
        sentenceEn: document.getElementById('vocabMomoSentenceEn'),
        sentenceZh: document.getElementById('vocabMomoSentenceZh'),
        btnSpeakSentence: document.getElementById('vocabMomoBtnSpeakSentence'),

        cardRelations: document.getElementById('vocabMomoCardRelations'),
        collocList: document.getElementById('vocabMomoCollocList'),
        relationsTabs: document.getElementById('vocabMomoTabsList'),
        btnNote: document.getElementById('vocabMomoBtnNote'),
        btnRelMore: document.getElementById('vocabMomoBtnRelMore'),

        noteEditorBox: document.getElementById('vocabMomoNoteEditorBox'),
        noteInput: document.getElementById('vocabMomoNoteInput'),
        noteBtnSave: document.getElementById('vocabMomoNoteBtnSave'),
        noteBtnCancel: document.getElementById('vocabMomoNoteBtnCancel'),

        citationsModal: document.getElementById('vocabCitationsModal'),
        citationsSheet: document.getElementById('vocabCitationsSheet'),
        citationsTitle: document.getElementById('vocabCitationsTitle'),
        citationsCount: document.getElementById('vocabCitationsCount'),
        citationsBody: document.getElementById('vocabCitationsBody'),
        citationsBtnClose: document.getElementById('vocabCitationsBtnClose'),

        unrevealedWrap: document.getElementById('vocabMomoUnrevealedWrap'),
        revealedWrap: document.getElementById('vocabMomoRevealedWrap'),

        btnBack: document.getElementById('vocabMomoBtnBack'),
        btnMomoLookup: document.getElementById('vocabMomoBtnLookup'),
        btnUndo: document.getElementById('vocabMomoBtnUndo'),
        btnStar: document.getElementById('vocabMomoBtnStar'),
        btnMastered: document.getElementById('vocabMomoBtnMastered'),
        btnMasteredRevealed: document.getElementById('vocabMomoBtnMasteredRevealed'),
        btnMore: document.getElementById('vocabMomoBtnMore'),

        homeLookupPill: document.getElementById('vocabHomeLookupPill'),
        pullLookupHint: document.getElementById('vocabPullLookupHint'),
        pullLookupHintText: document.getElementById('vocabPullLookupHintText'),
        lookupModal: document.getElementById('vocabQuickLookupModal'),
        lookupPanel: document.getElementById('vocabQuickLookupPanel'),
        lookupInput: document.getElementById('vocabLookupInput'),
        lookupClearBtn: document.getElementById('vocabLookupClearBtn'),
        lookupCloseBtn: document.getElementById('vocabLookupCloseBtn'),
        lookupBody: document.getElementById('vocabLookupBody'),
        lookupHandle: document.getElementById('vocabLookupHandle'),

        btnGood: document.getElementById('vocabMomoBtnGood'),
        btnHard: document.getElementById('vocabMomoBtnHard'),
        btnForgot: document.getElementById('vocabMomoBtnForgot'),
        btnContinue: document.getElementById('vocabMomoBtnContinue'),
        btnWrong: document.getElementById('vocabMomoBtnWrong'),

        sheetModal: document.getElementById('vocabFilterModal'),
        sheetClose: document.getElementById('vocabFilterModalClose'),

        searchInput: document.getElementById('vocabSearchInput'),
        sourceSelect: document.getElementById('vocabSourceSelect'),
        yearSelect: document.getElementById('vocabYearSelect'),
        yearMultiPills: document.getElementById('vocabYearMultiPills'),
        yearQuickActions: document.getElementById('vocabYearQuickActions'),
        textSelect: document.getElementById('vocabTextSelect'),
        stateSelect: document.getElementById('vocabStateSelect'),
        sortSelect: document.getElementById('vocabSortSelect'),
        learnSortSelect: document.getElementById('vocabLearnSortSelect'),
        reviewSortSelect: document.getElementById('vocabReviewSortSelect'),
        filterLabel1: document.getElementById('vocabFilterLabel1'),
        filterLabel2: document.getElementById('vocabFilterLabel2'),
        unrevealedOrderSelect: document.getElementById('vocabUnrevealedOrderSelect'),
        revealedOrderSelect: document.getElementById('vocabRevealedOrderSelect'),
        audioAccentSelect: document.getElementById('vocabAudioAccentSelect'),
        quickSwapUnrevealed: document.getElementById('vocabQuickSwapUnrevealed'),
        quickSwapRevealed: document.getElementById('vocabQuickSwapRevealed'),
        unrevealedRow: document.getElementById('vocabMomoUnrevealedRow'),
        revealedRow: document.getElementById('vocabMomoRevealedRow'),
        btnToggleAudio: document.getElementById('vocabToggleAudioBtn'),
        btnReviewForecast: document.getElementById('vocabBtnReviewForecast'),
        btnResetFilter: document.getElementById('vocabBtnResetFilter'),
        btnExportProgress: document.getElementById('vocabBtnExportProgress'),
        btnImportProgress: document.getElementById('vocabBtnImportProgress'),
        btnExportBook: document.getElementById('vocabBtnExportBook'),
        btnImportBook: document.getElementById('vocabBtnImportBook'),
        btnCloudAccount: document.getElementById('vocabBtnCloudAccount'),
        cloudSyncPill: document.getElementById('vocabCloudSyncPill'),
        homeForecastBar: document.getElementById('vocabHomeForecastBar'),
        homeForecastPreview: document.getElementById('vocabHomeForecastPreview'),
        homeRushBar: document.getElementById('vocabHomeRushBar'),
        rushFrame: document.getElementById('vocabRushFrame'),
        rushBtnBack: document.getElementById('vocabRushBtnBack'),
        rushTitle: document.getElementById('vocabRushTitle'),
        rushSubtitle: document.getElementById('vocabRushSubtitle'),
        rushScopeSelect: document.getElementById('vocabRushScopeSelect'),
        rushSortSelect: document.getElementById('vocabRushSortSelect'),
        rushPageSizeSelect: document.getElementById('vocabRushPageSizeSelect'),
        rushBtnMore: document.getElementById('vocabRushBtnMore'),
        rushBtnPlay: document.getElementById('vocabRushBtnPlay'),
        rushBtnDictation: document.getElementById('vocabRushBtnDictation'),
        rushMaskToggle: document.getElementById('vocabRushMaskToggle'),
        rushRepeatSelect: document.getElementById('vocabRushRepeatSelect'),
        rushThinkSelect: document.getElementById('vocabRushThinkSelect'),
        rushBtnSpeakZh: document.getElementById('vocabRushBtnSpeakZh'),
        rushBtnAutoNext: document.getElementById('vocabRushBtnAutoNext'),
        rushBtnFilterMarked: document.getElementById('vocabRushBtnFilterMarked'),
        rushMarkedCount: document.getElementById('vocabRushMarkedCount'),
        rushBtnClearMarked: document.getElementById('vocabRushBtnClearMarked'),
        rushStatusBar: document.getElementById('vocabRushStatusBar'),
        rushStatusText: document.getElementById('vocabRushStatusText'),
        rushDictationCard: document.getElementById('vocabRushDictationCard'),
        rushCompleteBar: document.getElementById('vocabRushCompleteBar'),
        rushList: document.getElementById('vocabRushList'),
        rushPrevPage: document.getElementById('vocabRushPrevPage'),
        rushNextPage: document.getElementById('vocabRushNextPage'),
        rushPageInput: document.getElementById('vocabRushPageInput'),
        rushTotalPages: document.getElementById('vocabRushTotalPages'),
        forecastModal: document.getElementById('vocabForecastModal'),
        forecastBtnClose: document.getElementById('vocabForecastBtnClose'),
        forecastBody: document.getElementById('vocabForecastBody'),
        currentListCount: document.getElementById('vocabCurrentListCount'),

        statTotal: document.getElementById('vocabStatTotal'),
        statDue: document.getElementById('vocabStatDue'),
        statNew: document.getElementById('vocabStatNew'),
        statLearning: document.getElementById('vocabStatLearning'),
        statMastered: document.getElementById('vocabStatMastered'),
        statChips: document.querySelectorAll('.vocab-stat-chip'),

        toast: document.getElementById('vocabToast'),

        // Compatibility aliases
        sessionProgressText: document.getElementById('vocabSessionProgressText'),
        sessionPercent: document.getElementById('vocabSessionPercent'),
        progressBar: document.getElementById('vocabProgressBar'),
        cardScene: document.getElementById('vocabCardScene'),
        cardFlipper: document.getElementById('vocabCardFlipper'),
        faceFront: document.getElementById('vocabFaceFront'),
        faceBack: document.getElementById('vocabFaceBack'),
        btnAudioFront: document.getElementById('vocabBtnAudioFront'),
        btnAudioBack: document.getElementById('vocabBtnAudioBack'),
        btnStarFront: document.getElementById('vocabBtnStarFront'),
        btnStarBack: document.getElementById('vocabBtnStarBack'),
        btnForgotFront: document.getElementById('vocabBtnForgotFront'),
        btnHardFront: document.getElementById('vocabBtnHardFront'),
        btnGoodFront: document.getElementById('vocabBtnGoodFront'),
        btnForgotBack: document.getElementById('vocabBtnForgotBack'),
        btnHardBack: document.getElementById('vocabBtnHardBack'),
        btnGoodBack: document.getElementById('vocabBtnGoodBack'),
        timeForgotFront: document.getElementById('vocabTimeForgotFront'),
        timeHardFront: document.getElementById('vocabTimeHardFront'),
        timeGoodFront: document.getElementById('vocabTimeGoodFront'),
        timeForgotBack: document.getElementById('vocabTimeForgotBack'),
        timeHardBack: document.getElementById('vocabTimeHardBack'),
        timeGoodBack: document.getElementById('vocabTimeGoodBack'),
        btnLegacyUndo: document.getElementById('vocabBtnUndo'),
        btnLegacyFlipBack: document.getElementById('vocabBtnFlipBack'),
        btnLegacyNext: document.getElementById('vocabBtnNext'),
        btnEmptyReset: document.getElementById('vocabBtnEmptyReset'),
        wordFront: document.getElementById('vocabWordFront'),
        wordBack: document.getElementById('vocabWordBack'),
        posBadgeFront: document.getElementById('vocabPosBadgeFront'),
        posBadgeBack: document.getElementById('vocabPosBadgeBack'),
        defBack: document.getElementById('vocabDefBack'),
        relationsContainer: document.getElementById('vocabRelationsContainer'),
        sentenceBox: document.getElementById('vocabSentenceBox'),
        sentenceHeader: document.getElementById('vocabSentenceHeader'),
        sentenceCustom: document.getElementById('vocabSentenceCustom'),
        mindChainBox: document.getElementById('vocabMindChainBox'),
        mindChainContent: document.getElementById('vocabMindChainContent'),
        badgeFront: document.getElementById('vocabBadgeFront'),
        badgeBack: document.getElementById('vocabBadgeBack'),
        provenanceFront: document.getElementById('vocabProvenanceFront'),
        provenanceBack: document.getElementById('vocabProvenanceBack'),
        filterDrawer: document.getElementById('vocabFilterDrawer')
      };
    },

    bindEvents() {
      // 1. Top bar: Back Button (Returns to Home Page)
      if (els.btnBack) {
        els.btnBack.onclick = () => {
          this.showHomeView();
        };
      }

      // Home Page Back Button (Returns to Reading / Practice / Review Mode)
      if (els.homeBtnBack) {
        els.homeBtnBack.onclick = () => {
          this.exitToReadingMode();
        };
      }

      // Home Page Events
      if (els.homeBtnRefresh) {
        els.homeBtnRefresh.onclick = (e) => {
          e.stopPropagation();
          this.pickRandomHomeWord();
        };
      }
      if (els.homePhonetic) {
        els.homePhonetic.onclick = (e) => {
          e.stopPropagation();
          this.speakWord(this.currentHomeWord || 'Pastoral');
        };
      }
      if (els.homeWordCard) {
        els.homeWordCard.onclick = () => {
          this.speakWord(this.currentHomeWord || 'Pastoral');
        };
      }

      if (els.homeCardLearn) {
        els.homeCardLearn.onclick = () => {
          this.showStudyView('new');
        };
      }
      if (els.homeCardReview) {
        els.homeCardReview.onclick = () => {
          this.showStudyView('review');
        };
      }

      if (els.homeDictPill) {
        els.homeDictPill.onclick = () => this.toggleSettingsSheet(true);
      }
      if (els.homeLookupPill) {
        els.homeLookupPill.onclick = () => this.openQuickLookup();
      }
      if (els.btnMomoLookup) {
        els.btnMomoLookup.onclick = () => this.openQuickLookup();
      }
      if (els.lookupCloseBtn) {
        els.lookupCloseBtn.onclick = () => this.closeQuickLookup();
      }
      if (els.lookupHandle) {
        els.lookupHandle.onclick = () => this.closeQuickLookup();
      }
      if (els.lookupModal) {
        els.lookupModal.onclick = (e) => {
          if (e.target === els.lookupModal) this.closeQuickLookup();
        };
      }
      if (els.lookupClearBtn) {
        els.lookupClearBtn.onclick = () => {
          if (els.lookupInput) {
            els.lookupInput.value = '';
            if (typeof els.lookupInput.focus === 'function') els.lookupInput.focus();
          }
          this.renderLookupResults('');
        };
      }
      if (els.lookupInput) {
        let lookupDebounce = null;
        els.lookupInput.oninput = () => {
          const val = els.lookupInput.value || '';
          if (els.lookupClearBtn) {
            els.lookupClearBtn.style.display = val.trim() ? 'inline-flex' : 'none';
          }
          clearTimeout(lookupDebounce);
          lookupDebounce = setTimeout(() => {
            this.renderLookupResults(val);
          }, 70);
        };
        els.lookupInput.onkeydown = (e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            this.closeQuickLookup();
          } else if (e.key === 'Enter') {
            e.preventDefault();
            const q = (els.lookupInput.value || '').trim();
            if (!q) return;
            const res = this.searchLookupEntries(q, 24);
            if (res.exactEntry) {
              this.openLookupDetail(res.exactEntry, res.matchedFrom, res.items.length > 1);
            } else if (res.items.length > 0) {
              this.openLookupDetail(res.items[0].entry, res.items[0].matchedFrom, res.items.length > 1);
            } else if (/^[a-zA-Z][a-zA-Z\s'-]*$/.test(q)) {
              this.fetchOnlineDictionary(q);
            }
          }
        };
      }
      if (els.lookupBody) {
        els.lookupBody.onclick = (e) => {
          const target = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-lookup-action]') : null;
          if (!target) return;
          const action = target.getAttribute('data-lookup-action');
          const word = decodeURIComponent(target.getAttribute('data-word') || '');
          if (action === 'select' || action === 'history-word') {
            if (action === 'history-word' && els.lookupInput) {
              els.lookupInput.value = word;
              if (els.lookupClearBtn) els.lookupClearBtn.style.display = word ? 'inline-flex' : 'none';
            }
            const res = this.searchLookupEntries(word, 24);
            if (res.exactEntry) {
              this.openLookupDetail(res.exactEntry, res.matchedFrom, true);
            } else if (res.items.length > 0) {
              this.openLookupDetail(res.items[0].entry, res.items[0].matchedFrom, true);
            }
          } else if (action === 'back-list') {
            this.renderLookupResults(els.lookupInput ? els.lookupInput.value : '');
          } else if (action === 'speak') {
            e.stopPropagation();
            this.playWordAudio(word);
          } else if (action === 'speak-sent') {
            const sent = decodeURIComponent(target.getAttribute('data-sent') || '');
            if (sent) this.speakSentence(sent);
          } else if (action === 'star') {
            this.toggleLookupBookmark(word, target);
          } else if (action === 'clear-history') {
            this.clearLookupHistory();
            this.renderLookupResults('');
          } else if (action === 'online') {
            this.fetchOnlineDictionary(word);
          }
        };
      }
      this.bindPullDownLookup();
      if (els.homeBtnSettings) {
        els.homeBtnSettings.onclick = () => this.toggleSettingsSheet(true);
      }
      if (els.homeNavDict) {
        els.homeNavDict.onclick = () => this.toggleSettingsSheet(true);
      }
      if (els.homeNavDeck) {
        els.homeNavDeck.onclick = () => this.showHomeView();
      }
      if (els.homeNavStats) {
        els.homeNavStats.onclick = () => this.toggleSettingsSheet(true);
      }

      // Personal Note Events
      if (els.btnNote) {
        els.btnNote.onclick = () => this.toggleNoteEditor();
      }
      if (els.noteBtnSave) {
        els.noteBtnSave.onclick = () => this.saveCurrentNote();
      }
      if (els.noteBtnCancel) {
        els.noteBtnCancel.onclick = () => {
          if (els.noteEditorBox) els.noteEditorBox.style.display = 'none';
        };
      }

      // Citations Modal Events
      if (els.btnRelMore) {
        els.btnRelMore.onclick = () => this.showCitationsModal();
      }
      if (els.citationsBtnClose) {
        els.citationsBtnClose.onclick = () => this.hideCitationsModal();
      }
      if (els.citationsModal) {
        els.citationsModal.onclick = (e) => {
          if (e.target === els.citationsModal) this.hideCitationsModal();
        };
      }

      // 8-Day Review Forecast Events
      if (els.homeForecastBar) {
        els.homeForecastBar.onclick = () => this.openForecastModal(0, 'current');
      }
      if (els.btnReviewForecast) {
        els.btnReviewForecast.onclick = () => this.openForecastModal(0, 'current');
      }
      if (els.forecastBtnClose) {
        els.forecastBtnClose.onclick = () => this.closeForecastModal();
      }
      if (els.forecastModal) {
        els.forecastModal.onclick = (e) => {
          if (e.target === els.forecastModal) this.closeForecastModal();
        };
      }

      // 2. Top bar: Undo
      if (els.btnUndo) els.btnUndo.onclick = () => this.undoLastGrade();
      if (els.btnLegacyUndo) els.btnLegacyUndo.onclick = () => this.undoLastGrade();

      // 3. Top bar: Star / Bookmark
      if (els.btnStar) els.btnStar.onclick = () => this.toggleBookmarkCurrentWord();
      if (els.btnStarFront) els.btnStarFront.onclick = () => this.toggleBookmarkCurrentWord();
      if (els.btnStarBack) els.btnStarBack.onclick = () => this.toggleBookmarkCurrentWord();

      // 4. Mastered (inline beside 认识 / 继续)
      if (els.btnMastered) els.btnMastered.onclick = () => this.markMastered();
      if (els.btnMasteredRevealed) els.btnMasteredRevealed.onclick = () => this.markMastered();

      // 5. Top bar: More Menu Sheet
      if (els.btnMore) els.btnMore.onclick = () => this.toggleSettingsSheet(true);
      if (els.sheetClose) els.sheetClose.onclick = () => this.toggleSettingsSheet(false);
      if (els.sheetModal) {
        els.sheetModal.onclick = (e) => {
          if (e.target === els.sheetModal) this.toggleSettingsSheet(false);
        };
      }

      // 6. Word & Skeletons Click: Flip to reveal
      if (els.momoSkeletons) els.momoSkeletons.onclick = () => this.flipCard(true);
      if (els.momoWord) els.momoWord.onclick = () => {
        if (!appState.isFlipped) this.flipCard(true);
        else this.playAudio();
      };
      if (els.faceFront) els.faceFront.onclick = () => this.flipCard(true);

      // 7. Audio Buttons
      if (els.momoPhoneticPill) els.momoPhoneticPill.onclick = () => this.playAudio();
      if (els.btnAudioFront) els.btnAudioFront.onclick = () => this.playAudio();
      if (els.btnAudioBack) els.btnAudioBack.onclick = () => this.playAudio();
      if (els.btnSpeakSentence) {
        els.btnSpeakSentence.onclick = (e) => {
          e.stopPropagation();
          this.speakCurrentSentence();
        };
      }

      // 9. Unrevealed Grade Buttons (认识 / 模糊 / 忘记了)
      if (els.btnGood) els.btnGood.onclick = () => this.gradeWord('good');
      if (els.btnHard) els.btnHard.onclick = () => this.gradeWord('hard');
      if (els.btnForgot) els.btnForgot.onclick = () => this.gradeWord('forgot');

      if (els.btnGoodFront) els.btnGoodFront.onclick = () => this.gradeWord('good');
      if (els.btnHardFront) els.btnHardFront.onclick = () => this.gradeWord('hard');
      if (els.btnForgotFront) els.btnForgotFront.onclick = () => this.gradeWord('forgot');

      // 10. Revealed Action Buttons (继续 / 记错了)
      if (els.btnContinue) els.btnContinue.onclick = () => this.goToNextCard();
      if (els.btnWrong) els.btnWrong.onclick = () => this.handleMarkWrong();

      // Button Order Customization & Quick Swap
      if (els.unrevealedOrderSelect) {
        els.unrevealedOrderSelect.onchange = () => {
          appState.unrevealedButtonOrder = els.unrevealedOrderSelect.value;
          this.saveSettings();
          this.applyButtonOrder();
          const isForgotFirst = appState.unrevealedButtonOrder === 'forgot_hard_good';
          this.showToast(isForgotFirst ? '已设为：忘记 · 模糊 · 认识' : '已设为：认识 · 模糊 · 忘记');
        };
      }

      if (els.revealedOrderSelect) {
        els.revealedOrderSelect.onchange = () => {
          appState.revealedButtonOrder = els.revealedOrderSelect.value;
          this.saveSettings();
          this.applyButtonOrder();
          const isContinueFirst = appState.revealedButtonOrder === 'continue_wrong';
          this.showToast(isContinueFirst ? '已设为：继续 · 记错了' : '已设为：记错了 · 继续');
        };
      }

      if (els.audioAccentSelect) {
        els.audioAccentSelect.value = appState.audioAccent || 'us';
        els.audioAccentSelect.onchange = () => {
          appState.audioAccent = els.audioAccentSelect.value;
          this.saveSettings();
          if (appState.currentView === 'study' && appState.currentList && appState.currentList[appState.currentIndex]) {
            this.renderCurrentCard();
          }
          this.showToast(appState.audioAccent === 'us' ? '已切至：🇺🇸 纯正美音' : '已切至：🇬🇧 纯正英音');
        };
      }

      if (els.quickSwapUnrevealed) {
        els.quickSwapUnrevealed.onclick = (e) => {
          if (e && e.stopPropagation) e.stopPropagation();
          appState.unrevealedButtonOrder = (appState.unrevealedButtonOrder === 'good_hard_forgot') ? 'forgot_hard_good' : 'good_hard_forgot';
          this.saveSettings();
          this.applyButtonOrder();
          const isForgotFirst = appState.unrevealedButtonOrder === 'forgot_hard_good';
          this.showToast(isForgotFirst ? '已换为：忘记 · 模糊 · 认识' : '已换为：认识 · 模糊 · 忘记');
        };
      }

      if (els.quickSwapRevealed) {
        els.quickSwapRevealed.onclick = (e) => {
          if (e && e.stopPropagation) e.stopPropagation();
          appState.revealedButtonOrder = (appState.revealedButtonOrder === 'wrong_continue') ? 'continue_wrong' : 'wrong_continue';
          this.saveSettings();
          this.applyButtonOrder();
          const isContinueFirst = appState.revealedButtonOrder === 'continue_wrong';
          this.showToast(isContinueFirst ? '已换为：继续 · 记错了' : '已换为：记错了 · 继续');
        };
      }

      if (els.btnGoodBack) els.btnGoodBack.onclick = () => this.goToNextCard();
      if (els.btnLegacyNext) els.btnLegacyNext.onclick = () => this.goToNextCard();
      if (els.btnForgotBack) els.btnForgotBack.onclick = () => this.handleMarkWrong();

      // 11. Relations Tab Switcher
      if (els.relationsTabs) {
        els.relationsTabs.onclick = (e) => {
          const pill = e.target.closest('.momo-tab-pill');
          if (!pill) return;
          const tab = pill.getAttribute('data-tab');
          if (tab) {
            appState.activeRelationTab = tab;
            this.updateRelationsTabDisplay();
          }
        };
      }

      // 12. Settings Sheet Dropdowns & Search
      const stopRushIfActive = () => {
        if (appState.currentView === 'rush') {
          this.stopRushPlayback();
          if (rushState.dictation.active) this.exitRushDictation(true);
        }
      };

      const handleSourceChange = () => {
        stopRushIfActive();
        const val = els.sourceSelect.value;
        appState.filters.source = val;

        const savedSrcPos = this.lastPosition?.sourcePositions?.[val];
        const savedYearPref = appState.yearFilterBySource ? appState.yearFilterBySource[val] : undefined;
        if (savedSrcPos) {
          appState.filters.year = savedYearPref !== undefined ? savedYearPref : (savedSrcPos.year || 'all');
          appState.filters.text = savedSrcPos.text || 'all';
          this.targetResumeWord = savedSrcPos.word;
        } else {
          appState.filters.year = savedYearPref !== undefined ? savedYearPref : 'all';
          appState.filters.text = 'all';
          this.targetResumeWord = null;
        }

        this.populateDropdowns();
        this.applyFiltersAndRender();
        let toastName = '📑 英语二高频速刷词库 (2,872词)';
        if (val === 'nanxiao_sushua') toastName = '📑 英语二高频速刷词库 (2,872词)';
        else if (val === 'en2_2020_2026_key') toastName = '🎯 2020-2026英二真题关键词 (350词)';
        else if (val === 'en2_cet6') toastName = '📘 英二+六级（六级考频+英二考频 · 4,848词）';
        else if (val === 'all') toastName = '📚 全真题词库 (3,199词)';
        else if (val === 'bookmarked') toastName = '⭐ 我的生词本';
        this.showToast(`已切至：${toastName}`);
      };

      if (els.sourceSelect) {
        els.sourceSelect.onchange = handleSourceChange;
      }

      if (els.yearSelect) {
        els.yearSelect.onchange = () => {
          stopRushIfActive();
          const val = els.yearSelect.value;
          if (val === '__multi__') return;
          appState.filters.year = val || 'all';
          this.saveSettings();
          this.renderYearMultiPills();
          this.updateTextDropdown();
          appState.filters.text = els.textSelect ? els.textSelect.value : 'all';
          this.applyFiltersAndRender();
        };
      }

      if (els.yearQuickActions) {
        els.yearQuickActions.onclick = (e) => {
          const btn = e.target && e.target.closest ? e.target.closest('[data-tier-quick]') : null;
          if (!btn) return;
          const action = btn.getAttribute('data-tier-quick');
          const tierOpts = this.getPrimaryTierOptions(appState.filters.source) || [];
          if (action === 'all') {
            appState.filters.year = 'all';
            this.showToast('已选：全部考频分组');
          }
          this.saveSettings();
          this.syncYearSelectControl(tierOpts);
          this.renderYearMultiPills();
          this.updateTextDropdown();
          appState.filters.text = els.textSelect ? els.textSelect.value : 'all';
          this.applyFiltersAndRender();
        };
      }

      if (els.yearMultiPills) {
        els.yearMultiPills.onclick = (e) => {
          const btn = e.target && e.target.closest ? e.target.closest('.vocab-tier-pill') : null;
          if (!btn) return;
          stopRushIfActive();
          const val = btn.getAttribute('data-tier-val');
          if (!val) return;
          const tierOpts = this.getPrimaryTierOptions(appState.filters.source) || [];
          const allValues = tierOpts.map(o => o.value);
          const currentSelected = appState.filters.year === 'all'
            ? [...allValues]
            : (Array.isArray(appState.filters.year) ? [...appState.filters.year] : [appState.filters.year]);

          const idx = currentSelected.indexOf(val);
          if (idx >= 0) {
            if (currentSelected.length <= 1) {
              this.showToast('⚠️ 至少保留 1 个考频分组（点「全选」可恢复全部）');
              return;
            }
            currentSelected.splice(idx, 1);
          } else {
            currentSelected.push(val);
          }

          appState.filters.year = normalizePrimaryFilter(currentSelected, allValues);
          this.saveSettings();
          this.syncYearSelectControl(tierOpts);
          this.renderYearMultiPills();
          this.updateTextDropdown();
          appState.filters.text = els.textSelect ? els.textSelect.value : 'all';
          this.applyFiltersAndRender();
        };
      }

      if (els.textSelect) {
        els.textSelect.onchange = () => {
          stopRushIfActive();
          appState.filters.text = els.textSelect.value;
          this.applyFiltersAndRender();
        };
      }

      if (els.stateSelect) {
        els.stateSelect.onchange = () => {
          const targetState = els.stateSelect.value;
          appState.filters.state = targetState;
          appState.studyMode = targetState === 'new' ? 'new' : (targetState === 'due' ? 'review' : 'all');
          this.applyFiltersAndRender();
        };
      }

      if (els.statChips && typeof els.statChips.forEach === 'function') {
        els.statChips.forEach(chip => {
          chip.onclick = () => {
            const targetState = chip.getAttribute && chip.getAttribute('data-filter');
            if (!targetState) return;
            appState.filters.state = targetState;
            appState.studyMode = targetState === 'new' ? 'new' : (targetState === 'due' ? 'review' : 'all');
            if (els.stateSelect) els.stateSelect.value = targetState;
            this.applyFiltersAndRender();
            this.toggleSettingsSheet(false);
            if (appState.currentView !== 'study' && appState.currentList.length > 0) {
              this.showStudyView();
            }
          };
        });
      }

      const sortLabelMap = {
        default: '真题/词书顺序',
        frequency: '🔥 考频降序 (高频优先)',
        urgency: '🚨 遗忘紧迫优先',
        random: '🔀 随机打乱'
      };

      if (els.learnSortSelect) {
        els.learnSortSelect.onchange = () => {
          appState.learnSort = els.learnSortSelect.value || 'default';
          if (appState.studyMode === 'new' || appState.filters.state === 'new') {
            appState.filters.sort = appState.learnSort;
            if (els.sortSelect) els.sortSelect.value = appState.learnSort;
          }
          this.saveSettings();
          if (appState.studyMode === 'new' || appState.filters.state === 'new' || appState.currentView === 'study') {
            this.targetResumeWord = null;
            appState.currentIndex = 0;
            this.applyFiltersAndRender();
          }
          this.showToast(`新学策略：${sortLabelMap[appState.learnSort] || appState.learnSort}`);
        };
      }

      if (els.reviewSortSelect) {
        els.reviewSortSelect.onchange = () => {
          appState.reviewSort = els.reviewSortSelect.value || 'urgency';
          if (appState.studyMode === 'review' || appState.filters.state === 'due') {
            appState.filters.sort = appState.reviewSort;
            if (els.sortSelect) els.sortSelect.value = appState.reviewSort;
          }
          this.saveSettings();
          if (appState.studyMode === 'review' || appState.filters.state === 'due' || appState.currentView === 'study') {
            this.targetResumeWord = null;
            appState.currentIndex = 0;
            this.applyFiltersAndRender();
          }
          this.showToast(`复习策略：${sortLabelMap[appState.reviewSort] || appState.reviewSort}`);
        };
      }

      if (els.sortSelect) {
        els.sortSelect.onchange = () => {
          const val = els.sortSelect.value;
          appState.filters.sort = val;
          if (val === 'default' || val === 'frequency' || val === 'random') {
            appState.learnSort = val;
            if (els.learnSortSelect) els.learnSortSelect.value = val;
          }
          appState.reviewSort = val;
          if (els.reviewSortSelect) els.reviewSortSelect.value = val;
          this.saveSettings();
          this.targetResumeWord = null;
          appState.currentIndex = 0;
          if (this.lastPosition) {
            this.lastPosition.sort = appState.filters.sort;
            this.lastPosition.lastWord = null;
            this.lastPosition.lastIndex = 0;
            if (this.lastPosition.sourcePositions && this.lastPosition.sourcePositions[appState.filters.source]) {
              this.lastPosition.sourcePositions[appState.filters.source].word = null;
              this.lastPosition.sourcePositions[appState.filters.source].index = 0;
            }
          }
          this.applyFiltersAndRender();
          this.showToast(`已切换背诵策略：${sortLabelMap[appState.filters.sort] || '真题顺序'}`);
        };
      }

      let debounceTimer = null;
      if (els.searchInput) {
        els.searchInput.oninput = () => {
          clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            appState.filters.search = els.searchInput.value.trim();
            this.applyFiltersAndRender();
          }, 200);
        };
      }

      // Auto Audio Toggle
      if (els.btnToggleAudio) {
        els.btnToggleAudio.onclick = () => {
          appState.autoAudio = !appState.autoAudio;
          this.saveSettings();
          this.updateAudioButtonState();
          this.showToast(appState.autoAudio ? '🔊 英文发音已开启' : '🔈 英文发音已关闭');
        };
      }


      // Reset Filter Progress
      if (els.btnResetFilter) {
        els.btnResetFilter.onclick = () => {
          if (confirm('确认重置当前词库/范围下所有单词的艾宾浩斯复习进度吗？')) {
            const { source, year, text } = appState.filters;
            const scopeItems = this.getScopedSourceItems(source, year, text);
            scopeItems.forEach(w => {
              const key = w.word || w.root;
              if (key) delete appState.progress[key];
            });
            appState.historyStack = [];
            if (appState.sessionRetryMap) appState.sessionRetryMap.clear();
            this.saveProgress();
            this.applyFiltersAndRender();
            this.showToast('已重置当前词库进度 🔄');
          }
        };
      }

      // Cross-device Data Sync (Progress & Vocab Book Export/Import)
      const openSync = (kind, action) => {
        if (typeof window !== 'undefined' && window.VocabSyncUI && typeof window.VocabSyncUI.open === 'function') {
          window.VocabSyncUI.open(kind, action);
        }
      };
      if (els.btnExportProgress) els.btnExportProgress.onclick = () => openSync('progress', 'export');
      if (els.btnImportProgress) els.btnImportProgress.onclick = () => openSync('progress', 'import');
      if (els.btnExportBook) els.btnExportBook.onclick = () => openSync('vocabBook', 'export');
      if (els.btnImportBook) els.btnImportBook.onclick = () => openSync('vocabBook', 'import');
      const openCloud = () => {
        if (typeof window !== 'undefined' && window.CloudSyncModule && typeof window.CloudSyncModule.openModal === 'function') {
          window.CloudSyncModule.openModal();
        }
      };
      if (els.btnCloudAccount) els.btnCloudAccount.onclick = openCloud;
      if (els.cloudSyncPill) els.cloudSyncPill.onclick = openCloud;

      // Rush Mode (列表带背速刷) Events
      if (els.homeRushBar) {
        els.homeRushBar.onclick = () => this.showRushView();
      }
      if (els.rushBtnBack) {
        els.rushBtnBack.onclick = () => this.showHomeView();
      }
      if (els.rushBtnMore) {
        els.rushBtnMore.onclick = () => this.toggleSettingsSheet(true);
      }
      if (els.rushScopeSelect) {
        els.rushScopeSelect.onchange = () => {
          const nextScope = els.rushScopeSelect.value || 'all';
          this.stopRushPlayback();
          rushState.scope = nextScope;
          rushState.page = 0;
          rushState.activeRowIdx = -1;
          rushState.revealedRows.clear();
          this.saveRushPrefs();
          this.renderRushView();
        };
      }
      if (els.rushSortSelect) {
        els.rushSortSelect.onchange = () => {
          const nextSort = els.rushSortSelect.value || 'default';
          this.stopRushPlayback();
          rushState.sort = nextSort;
          rushState.page = 0;
          rushState.activeRowIdx = -1;
          rushState.revealedRows.clear();
          if (rushState.sort === 'random') {
            this.reshuffleRushKeys();
          }
          this.saveRushPrefs();
          this.renderRushView();
        };
      }
      if (els.rushPageSizeSelect) {
        els.rushPageSizeSelect.onchange = () => {
          const nextSize = parseInt(els.rushPageSizeSelect.value, 10) || 12;
          this.stopRushPlayback();
          rushState.pageSize = nextSize;
          rushState.page = 0;
          rushState.activeRowIdx = -1;
          this.saveRushPrefs();
          this.renderRushView();
        };
      }
      if (els.rushMaskToggle) {
        els.rushMaskToggle.onclick = () => {
          const order = ['hide_zh', 'hide_en', 'show_all'];
          const nextIdx = (order.indexOf(rushState.maskMode) + 1) % order.length;
          rushState.maskMode = order[nextIdx];
          rushState.revealedRows.clear();
          this.saveRushPrefs();
          this.renderRushView();
        };
      }
      if (els.rushRepeatSelect) {
        els.rushRepeatSelect.onchange = () => {
          rushState.enRepeats = parseInt(els.rushRepeatSelect.value, 10) || 1;
          this.saveRushPrefs();
        };
      }
      if (els.rushThinkSelect) {
        els.rushThinkSelect.onchange = () => {
          rushState.thinkMs = parseInt(els.rushThinkSelect.value, 10) || 2000;
          this.saveRushPrefs();
        };
      }
      if (els.rushBtnSpeakZh) {
        els.rushBtnSpeakZh.onclick = () => {
          rushState.speakZh = !rushState.speakZh;
          this.saveRushPrefs();
          this.updateRushToolbarUI();
        };
      }
      if (els.rushBtnAutoNext) {
        els.rushBtnAutoNext.onclick = () => {
          rushState.autoNextPage = !rushState.autoNextPage;
          this.saveRushPrefs();
          this.updateRushToolbarUI();
          this.showToast(rushState.autoNextPage ? '🔁 已开启：本页结束后自动下一组' : '⏹️ 已关闭：仅带背当前页');
        };
      }
      if (els.rushBtnPlay) {
        els.rushBtnPlay.onclick = () => {
          if (rushState.isPlaying) {
            this.stopRushPlayback();
          } else {
            this.startRushPlayback();
          }
        };
      }
      if (els.rushBtnDictation) {
        els.rushBtnDictation.onclick = () => {
          if (rushState.dictation.active) {
            this.exitRushDictation();
          } else {
            this.startRushDictation();
          }
        };
      }
      if (els.rushBtnFilterMarked) {
        els.rushBtnFilterMarked.onclick = () => {
          this.stopRushPlayback();
          if (rushState.scope === 'marked') {
            rushState.scope = 'all';
          } else {
            if (rushState.markedWords.size === 0) {
              this.showToast('🚩 当前暂无标红单词，点击任意词条上的「🚩」即可标记');
              return;
            }
            rushState.scope = 'marked';
          }
          rushState.page = 0;
          rushState.activeRowIdx = -1;
          if (els.rushScopeSelect) els.rushScopeSelect.value = rushState.scope;
          this.renderRushView();
        };
      }
      if (els.rushBtnClearMarked) {
        els.rushBtnClearMarked.onclick = () => {
          if (rushState.markedWords.size === 0) return;
          rushState.markedWords.clear();
          this.saveRushMarked();
          if (rushState.scope === 'marked') {
            rushState.scope = 'all';
            if (els.rushScopeSelect) els.rushScopeSelect.value = 'all';
          }
          this.renderRushView();
          this.showToast('已清空标红记录');
        };
      }
      if (els.rushPrevPage) {
        els.rushPrevPage.onclick = () => this.changeRushPage(rushState.page - 1);
      }
      if (els.rushNextPage) {
        els.rushNextPage.onclick = () => this.changeRushPage(rushState.page + 1);
      }
      if (els.rushPageInput) {
        els.rushPageInput.onchange = () => {
          const val = parseInt(els.rushPageInput.value, 10);
          if (!isNaN(val)) this.changeRushPage(val - 1);
        };
      }
      if (els.rushList) {
        els.rushList.onclick = (e) => {
          const target = e.target && e.target.closest ? e.target.closest('[data-rush-action]') : null;
          if (!target) return;
          const action = target.getAttribute('data-rush-action');
          const word = decodeURIComponent(target.getAttribute('data-word') || '');
          const rowIdx = parseInt(target.getAttribute('data-idx'), 10);
          if (action === 'speak') {
            if (rushState.isPlaying) this.stopRushPlayback();
            this.playWordAudio(word);
          } else if (action === 'reveal') {
            this.toggleRushRowReveal(word);
          } else if (action === 'expand') {
            this.toggleRushRowExpand(word);
          } else if (action === 'mark') {
            this.toggleRushMark(word);
          } else if (action === 'star') {
            this.toggleRushBookmark(word);
          } else if (action === 'speak-ex') {
            if (rushState.isPlaying) this.stopRushPlayback();
            const sent = decodeURIComponent(target.getAttribute('data-sent') || '');
            this.speakSentence(sent);
          } else if (action === 'select-row' && !isNaN(rowIdx)) {
            rushState.activeRowIdx = rowIdx;
            this.syncRushActiveRowHighlight();
          }
        };
      }

      // Global Keyboard Shortcuts
      window.addEventListener('keydown', (e) => {
        if (!document.body.classList.contains('mode-vocab')) return;
        const tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') {
          return;
        }

        const isLookupOpen = els.lookupModal && els.lookupModal.classList && els.lookupModal.classList.contains('is-open');
        const isCitationsOpen = els.citationsModal && els.citationsModal.style.display && els.citationsModal.style.display !== 'none';
        const isForecastOpen = els.forecastModal && (els.forecastModal.classList.contains('is-open') || (els.forecastModal.style.display && els.forecastModal.style.display !== 'none'));
        const isSheetOpen = els.sheetModal && els.sheetModal.classList.contains('is-open');
        const cloudModal = typeof document !== 'undefined' ? document.getElementById('cloudSyncAccountModal') : null;
        const isCloudOpen = cloudModal && cloudModal.classList && cloudModal.classList.contains('show');
        const syncModal = typeof document !== 'undefined' ? document.getElementById('vocabSyncModal') : null;
        const isSyncOpen = syncModal && syncModal.classList && syncModal.classList.contains('show');

        if (e.key === 'Escape') {
          e.preventDefault();
          if (isLookupOpen) {
            this.closeQuickLookup();
          } else if (isCloudOpen && window.CloudSyncModule && typeof window.CloudSyncModule.closeModal === 'function') {
            window.CloudSyncModule.closeModal();
          } else if (isSyncOpen && window.VocabSyncUI && typeof window.VocabSyncUI.close === 'function') {
            window.VocabSyncUI.close();
          } else if (isCitationsOpen) {
            this.hideCitationsModal();
          } else if (isForecastOpen) {
            this.closeForecastModal();
          } else if (isSheetOpen) {
            this.toggleSettingsSheet(false);
          } else if (appState.currentView === 'rush') {
            if (rushState.dictation.active) {
              this.exitRushDictation();
            } else {
              this.showHomeView();
            }
          } else if (appState.currentView === 'study') {
            this.showHomeView();
          } else {
            this.exitToReadingMode();
          }
          return;
        }

        if (isLookupOpen || isCitationsOpen || isForecastOpen || isSheetOpen || isCloudOpen || isSyncOpen) {
          return;
        }

        if (e.key === '/') {
          e.preventDefault();
          this.openQuickLookup();
          return;
        }

        if (appState.currentView === 'rush') {
          if (e.key === ' ' || e.code === 'Space') {
            e.preventDefault();
            if (rushState.isPlaying) this.stopRushPlayback();
            else this.startRushPlayback();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            this.changeRushPage(rushState.page - 1);
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            this.changeRushPage(rushState.page + 1);
          }
          return;
        }

        // Prevent hotkeys from grading/flipping cards behind open modals
        if (appState.currentView !== 'study') {
          return;
        }

        if (e.key === ' ' || e.code === 'Space') {
          e.preventDefault();
          if (!appState.isFlipped) this.flipCard(true);
          else this.goToNextCard();
        } else if (e.key === '1' || e.key === 'ArrowLeft') {
          e.preventDefault();
          if (!appState.isFlipped) {
            if (appState.unrevealedButtonOrder === 'good_hard_forgot') {
              this.gradeWord('good');
            } else {
              this.gradeWord('forgot');
            }
          } else {
            if (appState.revealedButtonOrder === 'continue_wrong') {
              this.goToNextCard();
            } else {
              this.handleMarkWrong();
            }
          }
        } else if (e.key === '2' || e.key === 'ArrowDown') {
          e.preventDefault();
          if (!appState.isFlipped) this.gradeWord('hard');
        } else if (e.key === '3' || e.key === 'ArrowRight') {
          e.preventDefault();
          if (!appState.isFlipped) {
            if (appState.unrevealedButtonOrder === 'good_hard_forgot') {
              this.gradeWord('forgot');
            } else {
              this.gradeWord('good');
            }
          } else {
            if (appState.revealedButtonOrder === 'continue_wrong') {
              this.handleMarkWrong();
            } else {
              this.goToNextCard();
            }
          }
        } else if (e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          this.playAudio();
        } else if (e.key === 's' || e.key === 'S') {
          e.preventDefault();
          this.toggleBookmarkCurrentWord();
        } else if (e.key === 'z' || e.key === 'Z') {
          e.preventDefault();
          this.undoLastGrade();
        }
      });
    },

    toggleSettingsSheet(open) {
      if (!els.sheetModal) return;
      els.sheetModal.classList.toggle('is-open', !!open);
      if (open) this.updateAudioButtonState();
    },

    applyButtonOrder() {
      const unrevealedRow = els.unrevealedRow || (typeof document !== 'undefined' ? document.getElementById('vocabMomoUnrevealedRow') : null);
      const btnMastered = els.btnMastered || (typeof document !== 'undefined' ? document.getElementById('vocabMomoBtnMastered') : null);
      if (unrevealedRow && els.btnGood && els.btnHard && els.btnForgot && typeof unrevealedRow.appendChild === 'function') {
        if (appState.unrevealedButtonOrder === 'forgot_hard_good') {
          unrevealedRow.appendChild(els.btnForgot);
          unrevealedRow.appendChild(els.btnHard);
          unrevealedRow.appendChild(els.btnGood);
          if (typeof els.btnForgot.setAttribute === 'function') els.btnForgot.setAttribute('title', '快捷键: 1 / ←');
          if (typeof els.btnHard.setAttribute === 'function') els.btnHard.setAttribute('title', '快捷键: 2 / ↓');
          if (typeof els.btnGood.setAttribute === 'function') els.btnGood.setAttribute('title', '快捷键: 3 / → / 空格');
        } else {
          unrevealedRow.appendChild(els.btnGood);
          unrevealedRow.appendChild(els.btnHard);
          unrevealedRow.appendChild(els.btnForgot);
          if (typeof els.btnGood.setAttribute === 'function') els.btnGood.setAttribute('title', '快捷键: 1 / ← / 空格');
          if (typeof els.btnHard.setAttribute === 'function') els.btnHard.setAttribute('title', '快捷键: 2 / ↓');
          if (typeof els.btnForgot.setAttribute === 'function') els.btnForgot.setAttribute('title', '快捷键: 3 / →');
        }
        if (btnMastered) unrevealedRow.appendChild(btnMastered);
      }

      const revealedRow = els.revealedRow || (typeof document !== 'undefined' ? document.getElementById('vocabMomoRevealedRow') : null);
      const btnMasteredRevealed = els.btnMasteredRevealed || (typeof document !== 'undefined' ? document.getElementById('vocabMomoBtnMasteredRevealed') : null);
      if (revealedRow && els.btnWrong && els.btnContinue && typeof revealedRow.appendChild === 'function') {
        if (appState.revealedButtonOrder === 'continue_wrong') {
          revealedRow.appendChild(els.btnContinue);
          revealedRow.appendChild(els.btnWrong);
          if (typeof els.btnContinue.setAttribute === 'function') els.btnContinue.setAttribute('title', '快捷键: 1 / ← / 空格');
          if (typeof els.btnWrong.setAttribute === 'function') els.btnWrong.setAttribute('title', '快捷键: 3 / →');
        } else {
          revealedRow.appendChild(els.btnWrong);
          revealedRow.appendChild(els.btnContinue);
          if (typeof els.btnWrong.setAttribute === 'function') els.btnWrong.setAttribute('title', '快捷键: 1 / ←');
          if (typeof els.btnContinue.setAttribute === 'function') els.btnContinue.setAttribute('title', '快捷键: 3 / → / 空格');
        }
        if (btnMasteredRevealed) revealedRow.appendChild(btnMasteredRevealed);
      }

      if (els.unrevealedOrderSelect) {
        els.unrevealedOrderSelect.value = appState.unrevealedButtonOrder || 'good_hard_forgot';
      }
      if (els.revealedOrderSelect) {
        els.revealedOrderSelect.value = appState.revealedButtonOrder || 'wrong_continue';
      }
    },

    updateAudioButtonState() {
      if (els.btnToggleAudio) {
        els.btnToggleAudio.classList.toggle('active', appState.autoAudio);
        const stateSpan = els.btnToggleAudio.querySelector('span:last-child');
        if (stateSpan) stateSpan.textContent = appState.autoAudio ? '开' : '关';
      }
    },

    getPrimaryTierOptions(source) {
      if (source === 'nanxiao_sushua') {
        return [
          { value: '核心高频 (20次以上)', label: '核心高频 ≥20次', count: 155 },
          { value: '高频考词 (10-19次)', label: '高频 10-19次', count: 296 },
          { value: '中频考词 (5-9次)', label: '中频 5-9次', count: 515 },
          { value: '低频速刷 (2-4次)', label: '低频 2-4次', count: 1058 },
          { value: '偶考词汇 (1次)', label: '偶考 1次', count: 848 }
        ];
      }
      if (source === 'en2_2020_2026_key') {
        return [
          { value: '阅读题干选项高频词', label: '阅读题干选项', count: 162 },
          { value: '同义替换与解题词', label: '同义替换解题', count: 104 },
          { value: '新题型与多义考点词', label: '新题型/多义词', count: 71 },
          { value: '阅读文章核心考纲词', label: '阅读原文考纲词', count: 13 }
        ];
      }
      if (source === 'en2_cet6') {
        return [
          { value: '核心高频 (20次以上)', label: '核心高频 ≥20次', count: 98 },
          { value: '高频考词 (10-19次)', label: '高频 10-19次', count: 224 },
          { value: '中频考词 (5-9次)', label: '中频 5-9次', count: 477 },
          { value: '低频速刷 (2-4次)', label: '低频 2-4次', count: 1096 },
          { value: '偶考词汇 (1次)', label: '偶考 1次', count: 1254 },
          { value: '补充扩展 (0次)', label: '补充 0次', count: 1699 }
        ];
      }
      if (source === 'yuque_daxue') {
        return [
          { value: '考频5次以上', label: '考频 5次以上', count: 60 },
          { value: '考频3-4次', label: '考频 3-4次', count: 94 },
          { value: '考频2次', label: '考频 2次', count: 159 },
          { value: '考频1次', label: '考频 1次', count: 563 }
        ];
      }
      if (source === 'yuque_sucheng') {
        return [
          { value: '词根构词型', label: '词根构词型', count: 1675 },
          { value: '独立词型', label: '独立词型', count: 839 },
          { value: '直接背型', label: '直接背型', count: 354 }
        ];
      }
      return null;
    },

    getScopedSourceItems(source, yearFilter, textFilter) {
      let items = this.getSourceItems(source) || [];
      if (yearFilter && yearFilter !== 'all') {
        items = items.filter(w => matchesPrimaryFilter(w.year || w.category || w.freqTier || '', yearFilter));
      }
      if (textFilter && textFilter !== 'all') {
        items = items.filter(w => (w.textId || w.text || w.subbook || '') === textFilter);
      }
      return items;
    },

    syncYearSelectControl(tierOpts) {
      if (!els.yearSelect) return;
      const y = appState.filters.year || 'all';
      if (Array.isArray(y)) {
        if (y.length === 1 && Array.from(els.yearSelect.options).some(o => o.value === y[0])) {
          els.yearSelect.value = y[0];
        } else {
          const multiOpt = Array.from(els.yearSelect.options).find(o => o.value === '__multi__');
          if (!multiOpt && typeof document !== 'undefined' && typeof document.createElement === 'function') {
            const opt = document.createElement('option');
            opt.value = '__multi__';
            opt.textContent = `已选 ${y.length} 项`;
            if (typeof els.yearSelect.appendChild === 'function') {
              els.yearSelect.appendChild(opt);
            }
          } else if (multiOpt) {
            multiOpt.textContent = `已选 ${y.length} 项`;
          }
          els.yearSelect.value = '__multi__';
        }
      } else if (Array.from(els.yearSelect.options).some(o => o.value === y)) {
        els.yearSelect.value = y;
      } else {
        els.yearSelect.value = 'all';
        appState.filters.year = 'all';
      }
    },

    renderYearMultiPills() {
      const source = appState.filters.source;
      const tierOpts = this.getPrimaryTierOptions(source);
      if (!els.yearMultiPills) return;

      if (!tierOpts) {
        els.yearMultiPills.style.display = 'none';
        if (els.yearQuickActions) els.yearQuickActions.style.display = 'none';
        if (els.yearSelect) els.yearSelect.style.display = '';
        return;
      }

      els.yearMultiPills.style.display = 'flex';
      if (els.yearSelect) els.yearSelect.style.display = 'none';
      if (els.yearQuickActions) {
        els.yearQuickActions.style.display = 'inline-flex';
      }

      const allValues = tierOpts.map(o => o.value);
      const curYear = normalizePrimaryFilter(appState.filters.year, allValues);
      appState.filters.year = curYear;

      els.yearMultiPills.innerHTML = tierOpts.map(opt => {
        const isSelected = curYear === 'all' || matchesPrimaryFilter(opt.value, curYear);
        return `
          <button type="button" class="vocab-tier-pill ${isSelected ? 'is-selected' : ''}" data-tier-val="${this.escapeHtml(opt.value)}" aria-pressed="${isSelected ? 'true' : 'false'}">
            <span class="tier-check">${isSelected ? '✓' : '+'}</span>
            <span class="tier-label">${this.escapeHtml(opt.label)}</span>
            <span class="tier-count">${opt.count}</span>
          </button>
        `;
      }).join('');
    },

    populateDropdowns() {
      let source = appState.filters.source;

      if (els.sourceSelect) {
        if (els.sourceSelect.options && els.sourceSelect.options.length > 0) {
          const hasOption = Array.from(els.sourceSelect.options).some(o => o.value === source);
          if (!hasOption) {
            source = els.sourceSelect.options[0].value;
            appState.filters.source = source;
          }
        }
        els.sourceSelect.value = source;
      }

      if (source === 'nanxiao_sushua') {
        if (els.filterLabel1) els.filterLabel1.textContent = '考频分层';
        if (els.filterLabel2) els.filterLabel2.textContent = '频次细分';
        if (els.yearSelect) {
          els.yearSelect.innerHTML = `
            <option value="all">全量考频 (2,872词)</option>
            <option value="核心高频 (20次以上)">核心高频 (20次以上 · 155词)</option>
            <option value="高频考词 (10-19次)">高频考词 (10-19次 · 296词)</option>
            <option value="中频考词 (5-9次)">中频考词 (5-9次 · 515词)</option>
            <option value="低频速刷 (2-4次)">低频速刷 (2-4次 · 1,058词)</option>
            <option value="偶考词汇 (1次)">偶考词汇 (1次 · 848词)</option>
          `;
        }
      } else if (source === 'en2_2020_2026_key') {
        if (els.filterLabel1) els.filterLabel1.textContent = '考查分类';
        if (els.filterLabel2) els.filterLabel2.textContent = '真题年份';
        if (els.yearSelect) {
          els.yearSelect.innerHTML = `
            <option value="all">全部精选 (350词)</option>
            <option value="阅读题干选项高频词">阅读题干选项高频词 (162词)</option>
            <option value="同义替换与解题词">同义替换与解题词 (104词)</option>
            <option value="新题型与多义考点词">新题型与多义考点词 (71词)</option>
            <option value="阅读文章核心考纲词">阅读文章核心考纲词 (13词)</option>
          `;
        }
      } else if (source === 'en2_cet6') {
        if (els.filterLabel1) els.filterLabel1.textContent = '考频分层';
        if (els.filterLabel2) els.filterLabel2.textContent = '频次细分';
        if (els.yearSelect) {
          els.yearSelect.innerHTML = `
            <option value="all">全量考频 (4,848词)</option>
            <option value="核心高频 (20次以上)">核心高频 (20次以上 · 98词)</option>
            <option value="高频考词 (10-19次)">高频考词 (10-19次 · 224词)</option>
            <option value="中频考词 (5-9次)">中频考词 (5-9次 · 477词)</option>
            <option value="低频速刷 (2-4次)">低频速刷 (2-4次 · 1,096词)</option>
            <option value="偶考词汇 (1次)">偶考词汇 (1次 · 1,254词)</option>
            <option value="补充扩展 (0次)">补充扩展 (0次 · 1,699词)</option>
          `;
        }
      } else if (source === 'yuque_sucheng') {
        if (els.filterLabel1) els.filterLabel1.textContent = '构词分类';
        if (els.filterLabel2) els.filterLabel2.textContent = '分册定位';
        if (els.yearSelect) {
          els.yearSelect.innerHTML = `
            <option value="all">全量分类 (2,868词)</option>
            <option value="词根构词型">词根构词型 (1,675词)</option>
            <option value="独立词型">独立词型 (839词)</option>
            <option value="直接背型">直接背型 (354词)</option>
          `;
        }
      } else if (source === 'yuque_daxue') {
        if (els.filterLabel1) els.filterLabel1.textContent = '考频分层';
        if (els.filterLabel2) els.filterLabel2.textContent = '细分单元';
        if (els.yearSelect) {
          els.yearSelect.innerHTML = `
            <option value="all">全量分层 (876词根)</option>
            <option value="考频1次">考频1次 (563词根)</option>
            <option value="考频2次">考频2次 (159词根)</option>
            <option value="考频3-4次">考频3-4次 (94词根)</option>
            <option value="考频5次以上">考频5次以上 (60词根)</option>
          `;
        }
      } else if (source === 'bookmarked') {
        if (els.filterLabel1) els.filterLabel1.textContent = '定位年份';
        if (els.filterLabel2) els.filterLabel2.textContent = '定位篇章';
        if (els.yearSelect) {
          els.yearSelect.innerHTML = '<option value="all">全部收藏年份</option>';
        }
      } else {
        // Standard All Exam Bank
        if (els.filterLabel1) els.filterLabel1.textContent = '定位年份';
        if (els.filterLabel2) els.filterLabel2.textContent = '定位篇章';
        if (els.yearSelect) {
          const years = Array.from(new Set(appState.rawVocabData.map(w => w.year))).sort((a,b) => b-a);
          els.yearSelect.innerHTML = '<option value="all">全量年份 (2010-2026)</option>' +
            years.map(y => `<option value="${y}">${y} 年真题</option>`).join('');
        }
      }

      // Restore year filter (supports single string or multi-select array)
      const tierOpts = this.getPrimaryTierOptions(source);
      if (tierOpts) {
        appState.filters.year = normalizePrimaryFilter(appState.filters.year, tierOpts.map(o => o.value));
      }
      this.syncYearSelectControl(tierOpts);
      this.renderYearMultiPills();

      this.updateTextDropdown();

      // Restore textSelect value
      const targetText = appState.filters.text || 'all';
      if (els.textSelect) {
        if (Array.from(els.textSelect.options).some(o => o.value === targetText)) {
          els.textSelect.value = targetText;
        } else {
          els.textSelect.value = 'all';
          appState.filters.text = 'all';
        }
      }

      if (els.stateSelect && appState.filters.state) {
        els.stateSelect.value = appState.filters.state;
      }
      if (els.sortSelect && appState.filters.sort) {
        els.sortSelect.value = appState.filters.sort;
      }
      if (els.learnSortSelect) {
        els.learnSortSelect.value = appState.learnSort || 'default';
      }
      if (els.reviewSortSelect) {
        els.reviewSortSelect.value = appState.reviewSort || 'urgency';
      }
    },

    updateTextDropdown() {
      const source = appState.filters.source;
      const yearFilter = appState.filters.year || 'all';
      if (source === 'en2_2020_2026_key') {
        const list = window.EN2_2020_2026_KEY_VOCAB || [];
        const years = new Set();
        list.forEach(item => {
          if (matchesPrimaryFilter(item.category, yearFilter) && item.subbook) years.add(item.subbook);
        });
        if (els.textSelect) {
          els.textSelect.innerHTML = '<option value="all">全部真题年份</option>' +
            Array.from(years).sort((a, b) => {
              const numA = parseInt(a.replace(/\D/g, '')) || 0;
              const numB = parseInt(b.replace(/\D/g, '')) || 0;
              return numB - numA;
            }).map(sb => `<option value="${sb}">${sb}</option>`).join('');
          els.textSelect.value = 'all';
        }
      } else if (source === 'nanxiao_sushua' || source === 'en2_cet6') {
        const list = source === 'en2_cet6' ? (window.EN2_CET6_VOCAB || []) : (window.NANXIAO_SUSHUA_VOCAB || []);
        const subbooks = new Set();
        list.forEach(item => {
          if (matchesPrimaryFilter(item.category, yearFilter) && item.subbook) subbooks.add(item.subbook);
        });
        if (els.textSelect) {
          els.textSelect.innerHTML = '<option value="all">全量频次</option>' +
            Array.from(subbooks).sort((a, b) => {
              const numA = parseInt(a.replace(/\D/g, '')) || 0;
              const numB = parseInt(b.replace(/\D/g, '')) || 0;
              return numB - numA;
            }).map(sb => `<option value="${sb}">${sb}</option>`).join('');
          els.textSelect.value = 'all';
        }
      } else if (source === 'yuque_sucheng') {
        const list = window.YUQUE_SUCHENG_VOCAB || [];
        const subbooks = new Set();
        list.forEach(item => {
          if (matchesPrimaryFilter(item.category, yearFilter) && item.subbook) subbooks.add(item.subbook);
        });
        if (els.textSelect) {
          els.textSelect.innerHTML = '<option value="all">全量分册</option>' +
            Array.from(subbooks).sort().map(sb => `<option value="${sb}">${sb}</option>`).join('');
          els.textSelect.value = 'all';
        }
      } else if (source === 'yuque_daxue') {
        const list = window.YUQUE_DAXUE_VOCAB || [];
        const units = new Set();
        list.forEach(item => {
          if (matchesPrimaryFilter(item.freqTier, yearFilter) && item.subbook) units.add(item.subbook);
        });
        if (els.textSelect) {
          els.textSelect.innerHTML = '<option value="all">全量单元</option>' +
            Array.from(units).sort().map(u => `<option value="${u}">${u}</option>`).join('');
          els.textSelect.value = 'all';
        }
      } else if (source === 'bookmarked') {
        if (els.textSelect) {
          els.textSelect.innerHTML = '<option value="all">全部收藏篇章</option>';
          els.textSelect.value = 'all';
        }
      } else if (source === 'all') {
        if (els.textSelect) {
          const texts = ['Text 1', 'Text 2', 'Text 3', 'Text 4'];
          els.textSelect.innerHTML = '<option value="all">全量篇章</option>' +
            texts.map(t => `<option value="${t}">${t}</option>`).join('');
          els.textSelect.value = 'all';
        }
      }
    },

    switchToBookmarked() {
      if (els.sourceSelect) {
        els.sourceSelect.value = 'bookmarked';
        els.sourceSelect.onchange();
      }
      this.showStudyView();
    },

    ensureDatasetLoading(source) {
      if (source === 'nanxiao_sushua' && window.NANXIAO_SUSHUA_VOCAB) return Promise.resolve(true);
      if (source === 'en2_2020_2026_key' && window.EN2_2020_2026_KEY_VOCAB) return Promise.resolve(true);
      if (source === 'en2_cet6' && window.EN2_CET6_VOCAB) return Promise.resolve(true);
      if (source === 'yuque_sucheng' && window.YUQUE_SUCHENG_VOCAB) return Promise.resolve(true);
      if (source === 'yuque_daxue' && window.YUQUE_DAXUE_VOCAB) return Promise.resolve(true);

      if (this._datasetPromises && this._datasetPromises[source]) {
        return this._datasetPromises[source];
      }
      this._datasetPromises = this._datasetPromises || {};

      let name = '📚 词库';
      let p = null;
      if (source === 'nanxiao_sushua') {
        name = '📑 英语二高频速刷词库 (2,872词)';
        p = window.DataLoader.loadVocabNanxiao();
      } else if (source === 'en2_2020_2026_key') {
        name = '🎯 2020-2026英二真题关键词 (350词)';
        p = window.DataLoader.loadVocabEn2Key2020_2026();
      } else if (source === 'en2_cet6') {
        name = '📘 英二+六级（六级考频+英二考频 · 4,848词）';
        p = window.DataLoader.loadVocabEn2Cet6();
      } else if (source === 'yuque_sucheng') {
        name = '⚡ 2-4天速成词库 (2,868词)';
        p = window.DataLoader.loadVocabSucheng();
      } else {
        name = '❄️ 大雪深埋词根 (876词根)';
        p = window.DataLoader.loadVocabDaxue();
      }

      this.showToast(`正在加载 ${name}...`);

      const task = p.then(() => {
        delete this._datasetPromises[source];
        this.populateDropdowns();
        this.applyFiltersAndRender();
        this.updateHomeView();
        this.showToast(`已加载：${name}`);
        return true;
      }).catch(err => {
        delete this._datasetPromises[source];
        this.showToast(`词库加载失败，请检查网络后刷新重试`);
        console.error(err);
        throw err;
      });

      this._datasetPromises[source] = task;
      return task;
    },

    applyFiltersAndRender(options = {}) {
      const { source, year, text, state, sort, search } = appState.filters;
      let list = [];

      if (source === 'nanxiao_sushua' || source === 'en2_cet6' || source === 'en2_2020_2026_key') {
        const isEn2Cet6 = source === 'en2_cet6';
        const isEn2Key = source === 'en2_2020_2026_key';
        const rawList = isEn2Key ? window.EN2_2020_2026_KEY_VOCAB : (isEn2Cet6 ? window.EN2_CET6_VOCAB : window.NANXIAO_SUSHUA_VOCAB);
        const loaderFn = isEn2Key ? 'loadVocabEn2Key2020_2026' : (isEn2Cet6 ? 'loadVocabEn2Cet6' : 'loadVocabNanxiao');
        if (!rawList && typeof window !== 'undefined' && window.DataLoader && window.DataLoader[loaderFn]) {
          this.ensureDatasetLoading(source);
          return;
        }
        list = (rawList || []).map(item => ({
          word: item.word,
          meaning: item.meaning,
          year: item.category,
          text: item.subbook || (isEn2Key ? '2025真题' : (isEn2Cet6 ? '英二+六级' : '核心速刷')),
          freq: item.freq,
          morphology: item.morphology,
          sentence: item.sentence,
          sentenceZh: item.sentenceZh,
          provenance: item.provenance,
          source: item.provenance ? `${item.provenance} [${item.sentenceZh || ''}]` : (item.sentenceZh || ''),
          examUses: item.examUses,
          examples: item.examples
        }));
        if (year !== 'all') list = list.filter(w => matchesPrimaryFilter(w.year, year));
        if (text !== 'all') list = list.filter(w => w.text === text);
      } else if (source === 'yuque_sucheng') {
        if (!window.YUQUE_SUCHENG_VOCAB && typeof window !== 'undefined' && window.DataLoader && window.DataLoader.loadVocabSucheng) {
          this.ensureDatasetLoading('yuque_sucheng');
          return;
        }
        list = (window.YUQUE_SUCHENG_VOCAB || []).map(item => ({
          word: item.word,
          meaning: item.meaning,
          year: item.category,
          text: item.subbook || '核心大观',
          freq: item.freq,
          mindChain: item.mindChain,
          examUses: item.examUses,
          sentence: item.sentence,
          source: item.source,
          svgUrl: item.svgUrl
        }));
        if (year !== 'all') list = list.filter(w => matchesPrimaryFilter(w.year, year));
        if (text !== 'all') list = list.filter(w => w.text === text);
      } else if (source === 'yuque_daxue') {
        if (!window.YUQUE_DAXUE_VOCAB && typeof window !== 'undefined' && window.DataLoader && window.DataLoader.loadVocabDaxue) {
          this.ensureDatasetLoading('yuque_daxue');
          return;
        }
        list = (window.YUQUE_DAXUE_VOCAB || []).map(item => ({
          word: item.root,
          meaning: item.rootInfo || item.meaning,
          year: item.freqTier,
          text: item.subbook,
          mnemonic: item.mnemonic,
          coreWords: item.coreWords,
          additionalWords: item.additionalWords,
          allWords: item.allWords,
          svgUrl: item.svgUrl,
          isRoot: true
        }));
        if (year !== 'all') list = list.filter(w => matchesPrimaryFilter(w.year, year));
        if (text !== 'all') list = list.filter(w => w.text === text);
      } else if (source === 'bookmarked') {
        const bookmarked = window.StorageModule ? window.StorageModule.getVocabBook() : [];
        list = bookmarked.map(b => ({
          word: b.word,
          meaning: b.def || b.meaning || '',
          sentence: b.sentence || '',
          year: b.year || '',
          text: b.textId || b.text || ''
        }));
      } else {
        list = [...appState.rawVocabData];
        if (year !== 'all') list = list.filter(w => matchesPrimaryFilter(w.year, year));
        if (text !== 'all') list = list.filter(w => w.text === text);
      }

      // State Filter (due, new, mastered)
      const now = Date.now();
      if (state === 'due') {
        list = list.filter(w => {
          const rec = appState.progress[w.word || w.root];
          return rec && !isWordNewState(rec) && rec.status !== 'mastered' && (!rec.nextReviewTime || rec.nextReviewTime <= now);
        });
      } else if (state === 'new') {
        list = list.filter(w => {
          const rec = appState.progress[w.word || w.root];
          return isWordNewState(rec);
        });
      } else if (state === 'mastered') {
        list = list.filter(w => {
          const rec = appState.progress[w.word || w.root];
          return rec && rec.status === 'mastered';
        });
      }

      // Deduplicate cross-year occurrences in 'all' during Learn/Review so queue count matches Home stats 1:1
      if (source === 'all' && year === 'all' && text === 'all' && (state === 'new' || state === 'due')) {
        const seenQueueWords = new Set();
        list = list.filter(w => {
          const k = String(w.word || w.root || '').trim();
          if (!k || seenQueueWords.has(k)) return false;
          seenQueueWords.add(k);
          return true;
        });
      }

      // Keyword Search
      if (search) {
        const q = search.toLowerCase();
        list = list.filter(w => {
          return (w.word && w.word.toLowerCase().includes(q)) ||
                 (w.meaning && w.meaning.toLowerCase().includes(q)) ||
                 (w.mnemonic && w.mnemonic.toLowerCase().includes(q)) ||
                 (w.allWords && w.allWords.some(sub => sub.toLowerCase().includes(q)));
        });
      }

      // Sorting Strategy (supports independent Learn & Review strategies)
      const effectiveSort = (state === 'new' || appState.studyMode === 'new')
        ? (appState.learnSort || sort)
        : ((state === 'due' || appState.studyMode === 'review')
          ? (appState.reviewSort || sort)
          : sort);

      if (effectiveSort === 'urgency') {
        list.sort((a, b) => {
          const recA = appState.progress[a.word || a.root];
          const recB = appState.progress[b.word || b.root];
          const timeA = recA ? recA.nextReviewTime : 0;
          const timeB = recB ? recB.nextReviewTime : 0;
          return timeA - timeB;
        });
      } else if (effectiveSort === 'frequency') {
        list.sort((a, b) => {
          const freqA = this.getWordFrequency(a.word || a.root, a).num || 1;
          const freqB = this.getWordFrequency(b.word || b.root, b).num || 1;
          if (freqB !== freqA) {
            return freqB - freqA; // 降序：高频优先
          }
          const wordA = String(a.word || a.root || '').toLowerCase();
          const wordB = String(b.word || b.root || '').toLowerCase();
          return wordA.localeCompare(wordB);
        });
      } else if (effectiveSort === 'random') {
        for (let i = list.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [list[i], list[j]] = [list[j], list[i]];
        }
      }

      // Plan B：在「新学(new)」模式下，处理 0 档回炉词与冷却词顺序：
      // - 若新学策略为「考频降序(frequency)」，可立即学习的词（已到期回炉词 + 纯新词）严格保持考频降序，
      //   仅将仍在冷却中的词放到末尾（且同样按考频降序），避免低频旧词顶到高频词前面
      // - 其他策略（默认/紧迫/随机）下，已满 5 分钟/12 小时到期的 0 档词优先回炉，冷却词排最后
      if (state === 'new' && list.length > 1) {
        if (effectiveSort === 'frequency') {
          const ready = [];
          const cooldown = [];
          list.forEach(item => {
            const rec = appState.progress[item.word || item.root];
            const dueTs = rec ? Number(rec.nextReviewTime || 0) : 0;
            if (rec && dueTs > now) {
              cooldown.push(item);
            } else {
              ready.push(item);
            }
          });
          list = [...ready, ...cooldown];
        } else {
          const dueRetry = [];
          const untouched = [];
          const cooldown = [];
          list.forEach(item => {
            const rec = appState.progress[item.word || item.root];
            if (!rec) {
              untouched.push(item);
            } else {
              const dueTs = Number(rec.nextReviewTime || 0);
              if (!dueTs || dueTs <= now) {
                dueRetry.push(item);
              } else {
                cooldown.push(item);
              }
            }
          });
          dueRetry.sort((a, b) => {
            const rA = appState.progress[a.word || a.root];
            const rB = appState.progress[b.word || b.root];
            return (Number(rA && rA.nextReviewTime) || 0) - (Number(rB && rB.nextReviewTime) || 0);
          });
          cooldown.sort((a, b) => {
            const rA = appState.progress[a.word || a.root];
            const rB = appState.progress[b.word || b.root];
            return (Number(rA && rA.nextReviewTime) || 0) - (Number(rB && rB.nextReviewTime) || 0);
          });
          list = [...dueRetry, ...untouched, ...cooldown];
        }
      }

      // Resolve resume position
      let targetIndex = 0;
      const explicitResetToStart = this.targetResumeWord === null;
      const targetWord = explicitResetToStart
        ? null
        : ((this.targetResumeWord !== undefined) ?
          this.targetResumeWord :
          (this.lastPosition && this.lastPosition.source === source ? this.lastPosition.lastWord :
           (this.lastPosition?.sourcePositions?.[source]?.word || null)));
      this.targetResumeWord = undefined;

      const norm = s => String(s || '').trim().toLowerCase();

      if (search) {
        if (targetWord) {
          const foundIdx = list.findIndex(w => norm(w.word || w.root) === norm(targetWord));
          if (foundIdx !== -1) targetIndex = foundIdx;
          else targetIndex = 0;
        }
      } else if (targetWord) {
        const foundIdx = list.findIndex(w => norm(w.word || w.root) === norm(targetWord));
        if (foundIdx !== -1) {
          targetIndex = foundIdx;
        } else {
          const savedIdx = (this.lastPosition && this.lastPosition.source === source) ?
            this.lastPosition.lastIndex :
            (this.lastPosition?.sourcePositions?.[source]?.index ?? 0);
          if (savedIdx >= 0 && savedIdx < list.length) {
            targetIndex = savedIdx;
          }
        }
      }

      if (list.length > 0) {
        targetIndex = Math.min(Math.max(0, targetIndex), list.length - 1);
      } else {
        targetIndex = 0;
      }

      appState.currentList = list;
      appState.currentIndex = targetIndex;
      appState.isFlipped = false;
      if (!options.preserveHistory) {
        appState.historyStack = [];
      }

      this.updateStats();
      if (!options.skipHomeUpdate) {
        this.updateHomeView();
      }
      if (!options.skipRender) {
        this._skipNextSavePosition = !!options.skipSavePosition;
        try {
          this.renderCurrentCard();
        } finally {
          this._skipNextSavePosition = false;
        }
      }
      if (appState.currentView === 'rush') {
        rushState.page = 0;
        rushState.activeRowIdx = -1;
        rushState.revealedRows.clear();
        if (rushState.sort === 'random') {
          this.reshuffleRushKeys();
        }
        this.renderRushView();
      }
    },

    computeScopeStats(fullItems, nowTs) {
      const now = nowTs || Date.now();
      let dueCount = 0, newCount = 0, learningCount = 0, masteredCount = 0;
      const seen = new Set();
      (fullItems || []).forEach(item => {
        const w = String(item.word || item.root || '').trim();
        if (!w || seen.has(w)) return;
        seen.add(w);
        const rec = appState.progress[w];
        if (isWordNewState(rec)) {
          newCount++;
        } else if (rec.status === 'mastered') {
          masteredCount++;
        } else {
          learningCount++;
          if (!rec.nextReviewTime || rec.nextReviewTime <= now) dueCount++;
        }
      });
      return { dueCount, newCount, learningCount, masteredCount };
    },

    updateStats() {
      const source = appState.filters.source;
      const fullItems = this.getScopedSourceItems(source, appState.filters.year, appState.filters.text);
      const { dueCount, newCount, learningCount, masteredCount } = this.computeScopeStats(fullItems, Date.now());

      if (els.statTotal) els.statTotal.textContent = String(appState.currentList.length);
      if (els.statDue) els.statDue.textContent = String(dueCount);
      if (els.statNew) els.statNew.textContent = String(newCount);
      if (els.statLearning) els.statLearning.textContent = String(learningCount);
      if (els.statMastered) els.statMastered.textContent = String(masteredCount);
      if (els.currentListCount) els.currentListCount.textContent = String(appState.currentList.length);
    },

    getWordPhonetic(word) {
      if (!word) return { uk: '', us: '' };
      const wLow = word.trim().toLowerCase();
      if (window.KAOYAN_VOCAB_PHONETICS) {
        if (window.KAOYAN_VOCAB_PHONETICS[wLow]) {
          return window.KAOYAN_VOCAB_PHONETICS[wLow];
        }
        if (wLow.includes('/')) {
          for (const part of wLow.split('/')) {
            const p = part.trim();
            if (p && window.KAOYAN_VOCAB_PHONETICS[p]) {
              return window.KAOYAN_VOCAB_PHONETICS[p];
            }
          }
        }
      }
      return { uk: '', us: '' };
    },

    findExamSentence(word, year, textStr) {
      if (!window.KAOYAN_PURE_DATA) return null;
      const yData = window.KAOYAN_PURE_DATA[year];
      if (!yData || !yData.texts) return null;
      const tid = parseInt((textStr || '').replace(/\D/g, '')) || 1;
      const tObj = yData.texts.find(t => t.text_id === tid);
      if (!tObj || !tObj.sentences) return null;

      const cleanWord = word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`\\b${cleanWord}\\b`, 'i');
      let matched = tObj.sentences.find(s => re.test(s.text));
      if (!matched) {
        matched = tObj.sentences.find(s => s.text.toLowerCase().includes(cleanWord.toLowerCase()));
      }

      if (matched) {
        return {
          text: matched.text,
          translation: matched.translation || '',
          provenance: `${year} · ${textStr}`
        };
      }
      return null;
    },

    extractPosAndMeaning(word, meaning) {
      let pos = '';
      let cleanDef = meaning || '';

      const wLow = (word || '').toLowerCase().trim();
      const dObj = window.KAOYAN_VOCAB_DICT ? (window.KAOYAN_VOCAB_DICT[word] || window.KAOYAN_VOCAB_DICT[wLow]) : null;
      if (dObj) {
        if (dObj.pos) pos = dObj.pos;
        if (dObj.def) cleanDef = dObj.def;
      } else {
        const match = cleanDef.match(/^([a-zA-Z\.\/]+)\s+(.+)$/);
        if (match && POS_MAP[match[1]]) {
          pos = match[1];
          cleanDef = match[2];
        }
      }
      return { pos, cleanDef };
    },

    buildWordHighlightRegex(word) {
      const variants = String(word || '')
        .split('/')
        .map(v => v.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .filter(Boolean);
      if (variants.length === 0) return null;
      return new RegExp(`(\\b(?:${variants.join('|')})[a-z]*\\b)`, 'gi');
    },

    getNormalizedExamUses(cur) {
      if (!cur || !cur.examUses || !Array.isArray(cur.examUses) || cur.examUses.length === 0) {
        return [];
      }
      const list = [];
      const word = cur.word || '';
      const re = this.buildWordHighlightRegex(word);

      cur.examUses.forEach((u, idx) => {
        if (!u) return;
        // String entry (e.g. from nanxiao_sushua)
        if (typeof u === 'string') {
          let s = u.trim();
          let num = idx + 1;
          const numMatch = s.match(/^(\d+)\.\s*/);
          if (numMatch) {
            num = parseInt(numMatch[1], 10);
            s = s.substring(numMatch[0].length);
          }
          let freq = 0;
          let extraText = '';
          const freqMatch = s.match(/[（\(]\s*(\d+)\s*[）\)]/);
          if (freqMatch) {
            freq = parseInt(freqMatch[1], 10);
            extraText = s.substring(freqMatch.index + freqMatch[0].length).trim();
            s = s.substring(0, freqMatch.index).trim();
          }
          let pos = '';
          const posMatch = s.match(/^(前缀|后缀|短语|词组|[a-zA-Z\.\/\s]+)\s+/);
          if (posMatch) {
            pos = posMatch[1].trim();
            s = s.substring(posMatch[0].length).trim();
          }
          if (!freq && !pos && s.length < 15 && (!cur.examples || !cur.examples[idx])) {
            return;
          }
          const ex = (cur.examples && cur.examples[idx]) ? cur.examples[idx] : null;
          let sentence = ex ? (ex.en || '') : extraText;
          let sentenceZh = ex ? (ex.zh || '') : '';
          let source = ex ? (ex.provenance || '') : '真题语料';

          list.push({
            num,
            pos,
            def: s,
            freq,
            sentence,
            sentenceZh,
            source,
            highlightedEn: (re && sentence) ? sentence.replace(re, '<strong>$1</strong>') : sentence
          });
        } else if (typeof u === 'object') {
          // Object entry (e.g. from yuque_sucheng or structured datasets)
          let posAndDef = u.posMeaning || u.posAndDef || '';
          let num = u.itemNum || idx + 1;
          const numMatch = posAndDef.match(/^(\d+)\.\s*/);
          if (numMatch) {
            num = parseInt(numMatch[1], 10);
            posAndDef = posAndDef.substring(numMatch[0].length);
          }
          let freq = u.freq || 0;
          const freqMatch = posAndDef.match(/[（\(]\s*(\d+)\s*[）\)]/);
          if (freqMatch) {
            freq = parseInt(freqMatch[1], 10);
            posAndDef = posAndDef.substring(0, freqMatch.index).trim();
          }
          let pos = u.pos || '';
          const posMatch = posAndDef.match(/^(前缀|后缀|短语|词组|[a-zA-Z\.\/\s]+)\s+/);
          if (posMatch) {
            pos = posMatch[1].trim();
            posAndDef = posAndDef.substring(posMatch[0].length).trim();
          }
          const sentence = u.sentence || '';
          const sentenceZh = u.translation || u.sentenceZh || '';
          const source = u.provenance || u.source || '';
          const rawSents = Array.isArray(u.sentences) && u.sentences.length > 0
            ? u.sentences
            : (sentence ? [{ sentence, translation: sentenceZh, provenance: source }] : []);
          const sentences = rawSents
            .filter(item => item && item.sentence)
            .map(item => {
              const sText = item.sentence;
              return {
                sentence: sText,
                sentenceZh: item.translation || item.sentenceZh || '',
                source: item.provenance || item.source || '',
                highlightedEn: re ? sText.replace(re, '<strong>$1</strong>') : sText
              };
            });
          list.push({
            num,
            pos,
            def: posAndDef,
            freq,
            sentence,
            sentenceZh,
            source,
            highlightedEn: (re && sentence) ? sentence.replace(re, '<strong>$1</strong>') : sentence,
            sentences
          });
        }
      });
      return list;
    },

    getWordMasteryInfo(word) {
      const maxLevel = EBB_INTERVALS.length - 1;
      const wKey = String(word || '').trim();
      const rec = appState.progress
        ? (appState.progress[wKey] || appState.progress[wKey.toLowerCase()] || null)
        : null;
      const reviewCount = rec ? (Number(rec.reviewCount) || 0) : 0;

      if (rec && rec.status === 'mastered') {
        return {
          level: maxLevel,
          maxLevel,
          tier: 'mastered',
          label: '熟词',
          badgeText: `熟词 · Lv.${maxLevel}`,
          percent: 100,
          reviewCount
        };
      }

      if (!rec) {
        return {
          level: 0,
          maxLevel,
          tier: 'unseen',
          label: '新词',
          badgeText: '新词 · Lv.0',
          percent: 0,
          reviewCount: 0
        };
      }

      const level = Math.min(maxLevel, Math.max(0, Number(rec.level) || 0));
      const percent = Math.round((level / maxLevel) * 100);
      let tier = 'lv0';
      let label = '初识';
      if (level >= maxLevel) {
        tier = 'mastered';
        label = '精通';
      } else if (level >= 6) {
        tier = 'high';
        label = '掌握';
      } else if (level >= 3) {
        tier = 'mid';
        label = '熟悉';
      } else if (level >= 1) {
        tier = 'low';
        label = '初记';
      }

      return {
        level,
        maxLevel,
        tier,
        label,
        badgeText: `${label} · Lv.${level}`,
        percent,
        reviewCount
      };
    },

    renderCurrentCard() {
      const isRev = appState.studyMode === 'review' || appState.filters.state === 'due';
      const isNew = appState.studyMode === 'new' || appState.filters.state === 'new';

      if (appState.currentList.length === 0 || appState.currentIndex >= appState.currentList.length) {
        if (els.momoWord) els.momoWord.textContent = isRev ? '🎉 复习已全部完成！' : '🎉 新词已全部学完！';
        if (els.momoMasteryBar) els.momoMasteryBar.style.display = 'none';
        if (els.momoCheckmark) els.momoCheckmark.style.display = 'none';
        if (els.momoFreqBadge) els.momoFreqBadge.style.display = 'none';
        if (els.momoPhoneticPill) els.momoPhoneticPill.style.display = 'none';
        if (els.momoSkeletons) els.momoSkeletons.style.display = 'none';
        if (els.momoDefinitions) {
          els.momoDefinitions.style.display = 'block';
          els.momoDefinitions.innerHTML = `
            <div class="momo-finish-card" style="text-align:center;padding:32px 16px">
              <div style="font-size:48px;margin-bottom:12px">🏆</div>
              <div style="font-size:17px;font-weight:700;color:var(--momo-text-main);margin-bottom:8px">
                ${isRev ? '本次到期复习单词已全部巩固完毕！' : '当前所选词书的新词已全部学完！'}
              </div>
              <p style="font-size:13px;color:var(--momo-text-muted);line-height:1.6;margin-bottom:18px">
                ${isRev ? '按艾宾浩斯记忆曲线及时复习，抗遗忘效果最佳。' : '遵循记忆曲线定期复习，真正化为长期记忆！'}
              </p>
              <button class="btn momo-finish-btn" id="vocabMomoBtnFinishHome" style="background:#0f766e;color:#fff;border-radius:999px;padding:9px 26px;font-size:14px;cursor:pointer;border:none">返回背诵主页</button>
            </div>
          `;
          const btn = document.getElementById('vocabMomoBtnFinishHome');
          if (btn) btn.onclick = () => this.showHomeView();
        }
        if (els.cardSentence) els.cardSentence.style.display = 'none';
        if (els.cardRelations) els.cardRelations.style.display = 'none';
        if (els.unrevealedWrap) els.unrevealedWrap.style.display = 'none';
        if (els.revealedWrap) els.revealedWrap.style.display = 'none';
        if (els.momoProgress) {
          els.momoProgress.textContent = isRev ? '复习完成' : '学习完成';
        }
        return;
      }

      const total = appState.currentList.length;
      let idx = appState.currentIndex;
      const cur = appState.currentList[idx];
      if (!cur) return;
      const word = cur.word || cur.root || '';

      if (!this._skipNextSavePosition) {
        this.saveLastPosition();
      }

      // Update Topbar Progress (待复习剩余 / 未学剩余)
      const remaining = Math.max(0, total - idx);
      let progStr = `${idx + 1}/${total}`;
      if (isNew) {
        progStr = `未学剩余 ${remaining}`;
      } else if (isRev) {
        progStr = `待复习剩余 ${remaining}`;
      }

      if (els.momoProgress) {
        if (isNew) {
          els.momoProgress.innerHTML = `<span class="momo-prog-tag tag-new">新学</span> 剩余 <strong class="momo-prog-num">${remaining}</strong>`;
        } else if (isRev) {
          els.momoProgress.innerHTML = `<span class="momo-prog-tag tag-review">待复习</span> 剩余 <strong class="momo-prog-num">${remaining}</strong>`;
        } else {
          els.momoProgress.textContent = progStr;
        }
      }
      if (els.sessionProgressText) els.sessionProgressText.textContent = `${idx + 1} / ${total}`;

      // Top Word Mastery / Familiarity Bar
      const mastery = this.getWordMasteryInfo(word);
      if (els.momoMasteryBar) els.momoMasteryBar.style.display = 'flex';
      if (els.momoMasteryBadge) {
        els.momoMasteryBadge.textContent = mastery.badgeText;
        els.momoMasteryBadge.className = `momo-mastery-pill tier-${mastery.tier}`;
      }
      if (els.momoMasteryFill) {
        els.momoMasteryFill.style.width = `${mastery.percent}%`;
        els.momoMasteryFill.className = `momo-mastery-fill tier-${mastery.tier}`;
      }
      if (els.momoMasteryMeta) {
        els.momoMasteryMeta.textContent = mastery.reviewCount > 0
          ? `${mastery.level}/${mastery.maxLevel} · 已复习${mastery.reviewCount}次`
          : `${mastery.level}/${mastery.maxLevel}`;
      }

      // Star status
      const isBookmarkedFn = window.StorageModule && (window.StorageModule.isBookmarked || window.StorageModule.isWordBookmarked);
      const isStarred = isBookmarkedFn ? Boolean(isBookmarkedFn.call(window.StorageModule, word)) : false;
      if (els.btnStar) {
        els.btnStar.textContent = isStarred ? '★' : '☆';
        els.btnStar.classList.toggle('is-starred', isStarred);
      }
      if (els.btnStarFront) els.btnStarFront.textContent = isStarred ? '★' : '☆';
      if (els.btnStarBack) els.btnStarBack.textContent = isStarred ? '★' : '☆';

      // Phonetic Resolution & Cleaning (defaults to US pronunciation)
      const isUS = appState.audioAccent !== 'uk';
      const ph = this.getWordPhonetic(word);
      let ipa = isUS ? (ph.us || ph.uk) : (ph.uk || ph.us);
      if (!ipa && !cur.isRoot) ipa = `/'${word}/`;
      if (ipa) {
        ipa = ipa.replace(/\"/g, "'").replace(/\/+/g, '/').replace(/^\/+|\/+$/g, '');
        ipa = `/'${ipa.replace(/^'+|'+$/g, '')}/`;
      }
      if (els.momoPhoneticText) {
        const prefix = isUS ? '美 🔊' : '英 🔊';
        els.momoPhoneticText.textContent = ipa ? `${prefix} ${ipa}` : (isUS ? '🔊 美音' : '🔊 英音');
      }
      if (els.momoPhoneticPill) {
        els.momoPhoneticPill.style.display = '';
        els.momoPhoneticPill.title = isUS ? '点击播放纯正美音 (快捷键 A)' : '点击播放纯正英音 (快捷键 A)';
      }

      // Exam Frequency Badge on the right of the word
      const freqInfo = this.getWordFrequency(word, cur);
      if (els.momoFreqBadge) {
        els.momoFreqBadge.textContent = freqInfo.text;
        els.momoFreqBadge.classList.toggle('high-freq', freqInfo.num >= 3);
        els.momoFreqBadge.style.display = 'inline-flex';
      }

      // Word Title (Do not split syllables per user request)
      if (els.momoWord) {
        els.momoWord.textContent = word;
      }


      // Personal Note indicator update
      const userNotes = this.loadUserNotes();
      const hasNote = Boolean(userNotes[word.toLowerCase()]);
      if (els.btnNote) els.btnNote.classList.toggle('has-note', hasNote);
      if (els.noteEditorBox) els.noteEditorBox.style.display = 'none';

      // Rating badge icon next to word when revealed:
      // 'good' -> ✓ (绿勾), 'hard' -> ～ (黄波浪), 'forgot' -> ✕ (红叉)
      if (els.momoCheckmark) {
        if (appState.isFlipped) {
          els.momoCheckmark.style.display = 'inline-flex';
          if (typeof els.momoCheckmark.classList?.remove === 'function') {
            els.momoCheckmark.classList.remove('grade-good', 'grade-hard', 'grade-forgot');
          }
          if (appState.lastGrade === 'forgot') {
            els.momoCheckmark.textContent = '✕';
            if (typeof els.momoCheckmark.classList?.add === 'function') {
              els.momoCheckmark.classList.add('grade-forgot');
            }
            if (typeof els.momoCheckmark.setAttribute === 'function') {
              els.momoCheckmark.setAttribute('title', '忘记了');
            }
          } else if (appState.lastGrade === 'hard') {
            els.momoCheckmark.textContent = '～';
            if (typeof els.momoCheckmark.classList?.add === 'function') {
              els.momoCheckmark.classList.add('grade-hard');
            }
            if (typeof els.momoCheckmark.setAttribute === 'function') {
              els.momoCheckmark.setAttribute('title', '模糊');
            }
          } else {
            els.momoCheckmark.textContent = '✓';
            if (typeof els.momoCheckmark.classList?.add === 'function') {
              els.momoCheckmark.classList.add('grade-good');
            }
            if (typeof els.momoCheckmark.setAttribute === 'function') {
              els.momoCheckmark.setAttribute('title', '认识');
            }
          }
        } else {
          els.momoCheckmark.style.display = 'none';
        }
      }

      // Parse Part of Speech and Definitions
      const { pos, cleanDef } = this.extractPosAndMeaning(word, cur.meaning);
      const normalizedUses = this.getNormalizedExamUses(cur);
      const hasAccordion = normalizedUses.length >= 1;

      // Word morphology from PDF
      let morphHtml = '';
      if (cur && cur.morphology) {
        morphHtml = `
          <div class="momo-morphology-box">
            <span class="momo-morphology-tag">🧩 构词拆解</span>
            <span class="momo-morphology-content">${this.escapeHtml(cur.morphology)}</span>
          </div>
        `;
      }

      // Render Definitions with dotted underline OR Frequency-Folded Accordion
      if (els.momoDefinitions) {
        if (hasAccordion) {
          const autoExpandUses = appState.filters.source === 'en2_2020_2026_key';
          let accHtml = `
            ${morphHtml}
            <div class="momo-freq-accordion" id="vocabMomoAccordion">
              <div class="momo-acc-toolbar">
                <button type="button" class="momo-acc-toggle-all-btn" id="vocabAccToggleAll" title="一键展开/折叠所有义项例句">${autoExpandUses ? '全部折叠' : '全部展开'}</button>
              </div>
              <div class="momo-acc-list">
          `;
          normalizedUses.forEach((use, i) => {
            const freqClass = use.freq >= 20 ? 'freq-ultra' : use.freq >= 5 ? 'freq-high' : use.freq >= 2 ? 'freq-mid' : 'freq-low';
            const freqIcon = use.freq >= 20 ? '🔥 ' : use.freq >= 5 ? '⚡ ' : '';
            const freqBadge = use.freq ? `
              <span class="momo-acc-freq-badge ${freqClass}" title="该义项真题考频: ${use.freq}次">
                ${freqIcon}考频 ${use.freq}次
              </span>
            ` : '';
            const posHtml = use.pos ? `<span class="momo-acc-pos">${this.escapeHtml(use.pos)}</span>` : '';
            const sentEntries = (Array.isArray(use.sentences) && use.sentences.length > 0)
              ? use.sentences
              : (use.sentence ? [{ sentence: use.sentence, sentenceZh: use.sentenceZh, source: use.source, highlightedEn: use.highlightedEn }] : []);
            const hasSentence = sentEntries.length > 0;
            const showBody = autoExpandUses && hasSentence;

            accHtml += `
              <div class="momo-acc-item ${showBody ? 'is-expanded' : ''}" data-acc-idx="${i}">
                <div class="momo-acc-header" data-toggle-acc="${i}">
                  <span class="momo-acc-index">${use.num}</span>
                  ${posHtml}
                  <span class="momo-acc-def">${this.escapeHtml(use.def)}</span>
                  ${freqBadge}
                  ${hasSentence ? '<span class="momo-acc-chevron">▾</span>' : ''}
                </div>
                ${hasSentence ? `
                  <div class="momo-acc-body" style="display:${showBody ? 'block' : 'none'}">
                    ${sentEntries.map(se => `
                      <div class="momo-acc-sentence-card">
                        ${se.source ? `<div class="momo-acc-prov">🏛️ ${this.escapeHtml(se.source)}</div>` : ''}
                        <div class="momo-acc-en">${se.highlightedEn}</div>
                        ${se.sentenceZh ? `<div class="momo-acc-zh">${this.escapeHtml(se.sentenceZh)}</div>` : ''}
                        <div class="momo-acc-actions">
                          <button type="button" class="momo-acc-btn-speak" data-speak-en="${encodeURIComponent(se.sentence)}" title="朗读该义项真题例句">🔊 听例句</button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          });
          accHtml += `
              </div>
            </div>
          `;
          els.momoDefinitions.innerHTML = accHtml;
          this.bindAccordionEvents();
        } else if (cur.isRoot) {
          els.momoDefinitions.innerHTML = `<div class="momo-def-row"><span class="momo-meaning-item">${cleanDef.replace(/\n/g, '<br>')}</span></div>`;
        } else {
          // Split definitions by commas, semicolons or spaces
          const defParts = cleanDef.replace(/^[a-zA-Z\.\/]+\s*/, '').split(/[；;，,]/).map(d => d.trim()).filter(Boolean);
          const posPrefix = pos ? `<span class="momo-pos">${pos}</span>` : '';
          if (defParts.length === 0 && !posPrefix) {
            els.momoDefinitions.innerHTML = `${morphHtml}<div class="momo-def-row"><span class="momo-meaning-item" style="color:var(--momo-text-muted);text-decoration:none">（原词表暂无释义与例句记录）</span></div>`;
          } else {
            els.momoDefinitions.innerHTML = `
              ${morphHtml}
              <div class="momo-def-row">
                ${posPrefix}
                ${defParts.map(part => `<span class="momo-meaning-item">${part}</span>`).join('')}
              </div>
            `;
          }
        }
      }

      // Update Card 1: Context Sentence Card
      let sentenceObj = cur.sentence ? {
        text: cur.sentence,
        translation: cur.source || ''
      } : this.findExamSentence(word, cur.year, cur.text);

      if (!sentenceObj && window.KAOYAN_VOCAB_RELATIONS) {
        const relData = window.KAOYAN_VOCAB_RELATIONS[word.toLowerCase()];
        if (relData && relData.sentences && relData.sentences.length > 0) {
          sentenceObj = relData.sentences[0];
        }
      }

      if (sentenceObj && sentenceObj.text) {
        const re = this.buildWordHighlightRegex(word);
        const highlightedEn = re ? sentenceObj.text.replace(re, '<strong>$1</strong>') : sentenceObj.text;
        if (els.sentenceEn) els.sentenceEn.innerHTML = highlightedEn;
        if (els.sentenceZh) els.sentenceZh.textContent = sentenceObj.translation || '（真题核心考点例句）';
        if (els.cardSentence) els.cardSentence.style.display = (appState.isFlipped && !hasAccordion) ? 'block' : 'none';
      } else {
        if (els.cardSentence) els.cardSentence.style.display = 'none';
      }

      // Update Card 2: Collocations, Synonyms & MindChain Card
      this.renderRelationsCard(word, cur);

      // Toggle UI State (Unrevealed vs Revealed)
      if (!appState.isFlipped) {
        if (els.momoSkeletons) els.momoSkeletons.style.display = 'flex';
        if (els.momoDefinitions) els.momoDefinitions.style.display = 'none';
        if (els.cardSentence) els.cardSentence.style.display = 'none';
        if (els.cardRelations) els.cardRelations.style.display = 'none';
        if (els.unrevealedWrap) els.unrevealedWrap.style.display = 'block';
        if (els.revealedWrap) els.revealedWrap.style.display = 'none';
      } else {
        if (els.momoSkeletons) els.momoSkeletons.style.display = 'none';
        if (els.momoDefinitions) els.momoDefinitions.style.display = 'flex';
        if (els.cardSentence && sentenceObj?.text) els.cardSentence.style.display = hasAccordion ? 'none' : 'block';
        const hideRelations = hasAccordion || appState.filters.source === 'nanxiao_sushua';
        if (els.cardRelations) els.cardRelations.style.display = hideRelations ? 'none' : 'block';
        if (els.unrevealedWrap) els.unrevealedWrap.style.display = 'none';
        if (els.revealedWrap) els.revealedWrap.style.display = 'block';
      }

      // Auto Audio on card switch (only when actively in study view, debounced)
      if (this._autoAudioTimer) {
        clearTimeout(this._autoAudioTimer);
        this._autoAudioTimer = null;
      }
      if (appState.autoAudio && !appState.isFlipped && appState.currentView === 'study') {
        this._autoAudioTimer = setTimeout(() => {
          this._autoAudioTimer = null;
          if (appState.currentView === 'study' && appState.autoAudio && !appState.isFlipped) {
            this.playAudio();
          }
        }, 100);
      }

      // Sync Compatibility Elements for Tests
      if (els.wordFront) els.wordFront.textContent = word;
      if (els.wordBack) els.wordBack.textContent = word;
      if (els.posBadgeFront) els.posBadgeFront.textContent = cur.freq ? `考频: ${cur.freq}次` : (pos || '重点核心词');
      if (els.defBack) els.defBack.innerHTML = `<span>核心释义: ${cleanDef}</span>`;
      if (els.provenanceFront) els.provenanceFront.textContent = `${cur.year} · ${cur.text}`;
      if (els.provenanceBack) els.provenanceBack.textContent = `${cur.year} · ${cur.text}`;
    },

    bindAccordionEvents() {
      if (typeof document === 'undefined') return;
      const acc = document.getElementById('vocabMomoAccordion');
      if (!acc) return;

      // Toggle individual items
      const headers = acc.querySelectorAll('[data-toggle-acc]');
      for (let i = 0; i < headers.length; i++) {
        const header = headers[i];
        header.onclick = (e) => {
          if (e && e.stopPropagation) e.stopPropagation();
          const item = header.closest ? header.closest('.momo-acc-item') : header.parentElement;
          if (!item) return;
          const body = item.querySelector ? item.querySelector('.momo-acc-body') : null;
          if (!body) return;
          const isExp = item.classList.contains('is-expanded');
          if (isExp) {
            item.classList.remove('is-expanded');
            body.style.display = 'none';
          } else {
            item.classList.add('is-expanded');
            body.style.display = 'block';
          }
          const toggleAllBtn = document.getElementById('vocabAccToggleAll');
          if (toggleAllBtn) {
            const items = acc.querySelectorAll('.momo-acc-item');
            const isAnyCollapsed = Array.from(items).some(it => !it.classList.contains('is-expanded'));
            toggleAllBtn.textContent = isAnyCollapsed ? '全部展开' : '全部折叠';
          }
        };
      }

      // Toggle all items
      const toggleAllBtn = document.getElementById('vocabAccToggleAll');
      if (toggleAllBtn) {
        toggleAllBtn.onclick = (e) => {
          if (e && e.stopPropagation) e.stopPropagation();
          const items = acc.querySelectorAll('.momo-acc-item');
          const isAnyCollapsed = Array.from(items).some(it => !it.classList.contains('is-expanded'));
          items.forEach(it => {
            const body = it.querySelector ? it.querySelector('.momo-acc-body') : null;
            if (isAnyCollapsed) {
              it.classList.add('is-expanded');
              if (body) body.style.display = 'block';
            } else {
              it.classList.remove('is-expanded');
              if (body) body.style.display = 'none';
            }
          });
          toggleAllBtn.textContent = isAnyCollapsed ? '全部折叠' : '全部展开';
        };
      }

      // Speak sentence buttons
      const speakBtns = acc.querySelectorAll('[data-speak-en]');
      for (let i = 0; i < speakBtns.length; i++) {
        const btn = speakBtns[i];
        btn.onclick = (e) => {
          if (e && e.stopPropagation) e.stopPropagation();
          const txt = decodeURIComponent(btn.getAttribute('data-speak-en') || '');
          this.speakSentence(txt);
        };
      }

    },

    renderRelations(word) {
      if (appState.currentIndex < appState.currentList.length) {
        this.renderRelationsCard(word, appState.currentList[appState.currentIndex]);
      } else {
        this.renderRelationsCard(word, { word });
      }
    },

    renderRelationsCard(word, cur) {
      const wLow = (word || '').toLowerCase().trim();
      const getRel = (w) => {
        if (!window.KAOYAN_VOCAB_RELATIONS || !w) return null;
        const low = String(w).toLowerCase().trim();
        return window.KAOYAN_VOCAB_RELATIONS[low] ||
               window.KAOYAN_VOCAB_RELATIONS[String(w).trim()] ||
               window.KAOYAN_VOCAB_RELATIONS[low.replace(/s$/, '')] ||
               window.KAOYAN_VOCAB_RELATIONS[low.replace(/ed$/, '')] ||
               window.KAOYAN_VOCAB_RELATIONS[low.replace(/ing$/, '')] || null;
      };
      const relData = getRel(word);

      const phrases = (relData && relData.phrases) ? relData.phrases : [];
      const synonyms = (relData && relData.synonyms) ? relData.synonyms : [];
      const lookalikes = (relData && relData.lookalikes) ? relData.lookalikes : [];
      const mindChain = (cur && (cur.mindChain || cur.mnemonic)) || '';

      // Determine which tab to show by default
      if (phrases.length > 0) appState.activeRelationTab = 'phrases';
      else if (synonyms.length > 0) appState.activeRelationTab = 'synonyms';
      else if (mindChain) appState.activeRelationTab = 'mindchain';
      else if (lookalikes.length > 0) appState.activeRelationTab = 'lookalikes';
      else appState.activeRelationTab = 'phrases';

      // Store cached relations for tab clicks
      appState.currentRelationsData = { phrases, synonyms, lookalikes, mindChain, cur };
      this.updateRelationsTabDisplay();

      // Compatibility container update for tests
      if (els.relationsContainer) {
        let compHtml = '';
        if (phrases.length > 0) {
          compHtml += `<div class="vocab-rel-header phrases"><span>🔗 真题搭配词组</span>${phrases.map(p => `<span>${this.escapeHtml(p.phrase)}</span>`).join(' ')}</div>`;
        }
        if (lookalikes.length > 0) {
          compHtml += `<div class="vocab-rel-header lookalikes"><span>🔍 真题形近词辨析</span>${lookalikes.map(l => `<span class="pill-word">${this.escapeHtml(l.word)}</span>`).join(' ')}</div>`;
        }
        els.relationsContainer.innerHTML = compHtml;
      }
    },

    updateRelationsTabDisplay() {
      if (!els.collocList || !appState.currentRelationsData) return;
      const { phrases, synonyms, lookalikes, mindChain, cur } = appState.currentRelationsData;
      const tab = appState.activeRelationTab;
      const word = (cur && (cur.word || cur.root)) || '';
      const userNotes = this.loadUserNotes();
      const userNote = userNotes[word.toLowerCase()] || '';

      if (els.btnNote) {
        els.btnNote.classList.toggle('has-note', Boolean(userNote));
      }

      // Update tab button active states
      if (els.relationsTabs) {
        els.relationsTabs.querySelectorAll('.momo-tab-pill').forEach(btn => {
          btn.classList.toggle('active', btn.getAttribute('data-tab') === tab);
        });
      }

      let html = '';
      if (tab === 'phrases') {
        if (phrases.length > 0) {
          html = phrases.map(p => `
            <div class="momo-colloc-row">
              <span class="momo-colloc-en">${this.escapeHtml(p.phrase)}</span>
              <span class="momo-colloc-zh">${this.escapeHtml(p.def || '')}</span>
            </div>
          `).join('');
        } else {
          html = '<div style="color:var(--momo-text-muted);font-size:13.5px;padding:8px 0">暂无历年真题固定词组收录</div>';
        }
      } else if (tab === 'synonyms') {
        if (synonyms.length > 0) {
          html = synonyms.map(s => `
            <div class="momo-colloc-row">
              <span class="momo-colloc-en">${this.escapeHtml(s.word || s)}</span>
              <span class="momo-colloc-zh">${this.escapeHtml(s.def || '同义替换')}</span>
            </div>
          `).join('');
        } else {
          html = '<div style="color:var(--momo-text-muted);font-size:13.5px;padding:8px 0">暂无同义置换词收录</div>';
        }
      } else if (tab === 'mindchain') {
        let notePart = '';
        if (userNote) {
          notePart = `
            <div class="momo-user-note-card">
              <div class="momo-user-note-title">
                <span>📝 我的专属笔记</span>
                <button class="momo-note-mini-btn" id="vocabMomoBtnEditNote">编辑</button>
              </div>
              <div class="momo-user-note-text">${this.escapeHtml(userNote)}</div>
            </div>
          `;
        }
        let morphPart = '';
        if (cur && cur.morphology) {
          morphPart = `
            <div class="momo-mindchain-box" style="margin-bottom:8px;padding:8px 12px;background:rgba(4,120,87,0.06);border-left:3px solid #047857;border-radius:4px">
              <div style="font-size:11px;font-weight:700;color:#047857;margin-bottom:2px">🧩 词根构词拆解</div>
              <div style="font-size:13.5px;color:var(--momo-text-main);font-weight:600">${this.escapeHtml(cur.morphology)}</div>
            </div>
          `;
        }
        if (mindChain) {
          html = `${notePart}${morphPart}<div class="momo-mindchain-text">${this.escapeHtml(mindChain)}</div>`;
        } else if (morphPart || userNote) {
          html = `${notePart}${morphPart}`;
        } else {
          html = '<div style="color:var(--momo-text-muted);font-size:13.5px;padding:8px 0">暂无思维链路推导，可点击右上角 ✎+ 添加专属笔记</div>';
        }
      } else if (tab === 'lookalikes') {
        if (lookalikes.length > 0) {
          html = lookalikes.map(l => `
            <div class="momo-colloc-row">
              <span class="momo-colloc-en">${this.escapeHtml(l.word)}</span>
              <span class="momo-colloc-zh">${this.escapeHtml(l.def || '')}</span>
            </div>
          `).join('');
        } else {
          html = '<div style="color:var(--momo-text-muted);font-size:13.5px;padding:8px 0">暂无真题形近混淆词</div>';
        }
      }

      els.collocList.innerHTML = html;

      const editBtn = els.collocList.querySelector('#vocabMomoBtnEditNote');
      if (editBtn) {
        editBtn.onclick = () => this.toggleNoteEditor();
      }
    },

    flipCard(showBack) {
      if (appState.currentList.length === 0 || appState.currentIndex >= appState.currentList.length) return;
      if (appState.currentView !== 'study' && els.frame && els.frame.style.display === 'none') {
        this.showStudyView();
      }
      appState.isFlipped = !!showBack;
      if (els.cardFlipper) els.cardFlipper.classList.toggle('is-flipped', appState.isFlipped);
      this.renderCurrentCard();

    },

    gradeWord(grade) {
      if (appState.currentIndex >= appState.currentList.length) return;
      appState.lastGrade = grade;
      const currentWordObj = appState.currentList[appState.currentIndex];
      const word = currentWordObj.word || currentWordObj.root;
      const now = Date.now();

      let previousRecord = appState.progress[word] ? JSON.parse(JSON.stringify(appState.progress[word])) : null;
      const histEntry = {
        word,
        previousRecord,
        index: appState.currentIndex,
        activityType: null,
        addedDailyActivity: false
      };
      appState.historyStack.push(histEntry);

      let record = previousRecord ? JSON.parse(JSON.stringify(previousRecord)) : {
        status: 'new',
        level: 0,
        firstStudied: now,
        lastReviewed: now,
        nextReviewTime: now,
        reviewCount: 0
      };

      const baseLevel = Number(record.level) || 0;
      record.reviewCount = (record.reviewCount || 0) + 1;
      record.lastReviewed = now;

      if (grade === 'forgot') {
        record.level = Math.min(EBB_INTERVALS.length - 1, Math.max(0, baseLevel - 1));
        const intervalMs = (baseLevel === 0) ? LEARNING_NEW_RETRY_MS : EBB_INTERVALS[record.level];
        record.nextReviewTime = now + intervalMs;
        record.status = record.level === 0 ? 'new' : 'learning';
      } else if (grade === 'hard') {
        record.level = Math.min(EBB_INTERVALS.length - 1, Math.max(0, baseLevel));
        record.nextReviewTime = now + EBB_INTERVALS[record.level];
        record.status = record.level === 0 ? 'new' : 'learning';
      } else if (grade === 'good') {
        record.level = Math.min(EBB_INTERVALS.length - 1, baseLevel + 1);
        record.nextReviewTime = now + EBB_INTERVALS[record.level];
        record.status = 'learning';
      }

      if (appState.sessionRetryMap) {
        if (record.level === 0 && grade === 'forgot' && appState.studyMode === 'new') {
          appState.sessionRetryMap.set(word, currentWordObj);
        } else if (record.level > 0 || record.status !== 'new') {
          appState.sessionRetryMap.delete(word);
        }
      }

      appState.progress[word] = record;
      this.saveProgress();

      let isNewActivity = false;
      if (appState.studyMode === 'new') {
        isNewActivity = true;
      } else if (appState.studyMode === 'review') {
        isNewActivity = false;
      } else {
        isNewActivity = isWordNewState(previousRecord);
      }
      histEntry.activityType = isNewActivity ? 'new' : 'review';
      histEntry.addedDailyActivity = this.recordDailyActivity(word, histEntry.activityType);

      // If unrevealed, reveal the detailed answer; if already revealed, advance
      if (!appState.isFlipped) {
        this.flipCard(true);
      } else {
        this.goToNextCard();
      }
    },

    handleMarkWrong() {
      if (appState.currentIndex >= appState.currentList.length) return;
      appState.lastGrade = 'forgot';
      const cur = appState.currentList[appState.currentIndex];
      const word = cur.word || cur.root;
      const now = Date.now();
      const rawExisting = appState.progress[word] ? JSON.parse(JSON.stringify(appState.progress[word])) : null;
      const lastHist = appState.historyStack.length > 0 ? appState.historyStack[appState.historyStack.length - 1] : null;
      const flippedAfterGrade = Boolean(appState.isFlipped && lastHist && lastHist.word === word);

      let record = rawExisting || {
        status: 'new',
        level: 0,
        firstStudied: now,
        lastReviewed: now,
        nextReviewTime: now,
        reviewCount: 0
      };

      let baseLevel = Number(record.level) || 0;
      let newHistEntry = null;
      if (flippedAfterGrade) {
        baseLevel = lastHist.previousRecord ? (Number(lastHist.previousRecord.level) || 0) : 0;
      } else {
        // User flipped manually (Space/click) without pre-grading: record history & daily activity cleanly
        newHistEntry = {
          word,
          previousRecord: rawExisting,
          index: appState.currentIndex,
          activityType: null,
          addedDailyActivity: false
        };
        appState.historyStack.push(newHistEntry);
        record.reviewCount = (record.reviewCount || 0) + 1;
      }

      record.level = Math.min(EBB_INTERVALS.length - 1, Math.max(0, baseLevel - 1));
      const intervalMs = (baseLevel === 0) ? LEARNING_NEW_RETRY_MS : EBB_INTERVALS[record.level];
      record.lastReviewed = now;
      record.nextReviewTime = now + intervalMs;
      record.status = record.level === 0 ? 'new' : 'learning';

      if (appState.sessionRetryMap) {
        if (record.level === 0 && appState.studyMode === 'new') {
          appState.sessionRetryMap.set(word, cur);
        } else if (record.level > 0) {
          appState.sessionRetryMap.delete(word);
        }
      }

      appState.progress[word] = record;
      this.saveProgress();

      if (newHistEntry) {
        const isNewAct = appState.studyMode === 'new' || (appState.studyMode !== 'review' && isWordNewState(rawExisting));
        newHistEntry.activityType = isNewAct ? 'new' : 'review';
        newHistEntry.addedDailyActivity = this.recordDailyActivity(word, newHistEntry.activityType);
      }

      this.goToNextCard();
    },

    markMastered() {
      if (appState.currentIndex >= appState.currentList.length) return;
      const cur = appState.currentList[appState.currentIndex];
      const word = cur.word || cur.root;
      const now = Date.now();
      const lastHist = appState.historyStack.length > 0 ? appState.historyStack[appState.historyStack.length - 1] : null;
      const flippedAfterGrade = Boolean(appState.isFlipped && lastHist && lastHist.word === word);
      let previousRecord = flippedAfterGrade
        ? lastHist.previousRecord
        : (appState.progress[word] ? JSON.parse(JSON.stringify(appState.progress[word])) : null);

      let histEntry = lastHist;
      if (!flippedAfterGrade) {
        histEntry = {
          word,
          previousRecord,
          index: appState.currentIndex,
          activityType: null,
          addedDailyActivity: false
        };
        appState.historyStack.push(histEntry);
      }
      if (appState.sessionRetryMap) {
        appState.sessionRetryMap.delete(word);
      }
      let record = previousRecord ? JSON.parse(JSON.stringify(previousRecord)) : {
        status: 'mastered',
        level: EBB_INTERVALS.length - 1,
        firstStudied: now,
        lastReviewed: now,
        nextReviewTime: now,
        reviewCount: 0
      };
      record.status = 'mastered';
      record.level = EBB_INTERVALS.length - 1;
      record.lastReviewed = now;
      record.nextReviewTime = now + (365 * 24 * 60 * 60 * 1000);
      appState.progress[word] = record;
      this.saveProgress();

      if (!flippedAfterGrade) {
        let isNewActivity = false;
        if (appState.studyMode === 'new') {
          isNewActivity = true;
        } else if (appState.studyMode === 'review') {
          isNewActivity = false;
        } else {
          isNewActivity = isWordNewState(previousRecord);
        }
        histEntry.activityType = isNewActivity ? 'new' : 'review';
        histEntry.addedDailyActivity = this.recordDailyActivity(word, histEntry.activityType);
      }

      this.goToNextCard();
    },

    undoLastGrade() {
      if (appState.historyStack.length === 0) {
        this.showToast('⚠️ 当前无操作可撤销');
        return;
      }
      const last = appState.historyStack.pop();
      const wasNew = last.activityType ? (last.activityType === 'new') : isWordNewState(last.previousRecord);
      if (last.previousRecord) {
        appState.progress[last.word] = last.previousRecord;
      } else {
        delete appState.progress[last.word];
      }
      if (appState.sessionRetryMap) {
        appState.sessionRetryMap.delete(last.word);
      }
      if (last.addedDailyActivity !== false) {
        this.undoDailyActivity(last.word, wasNew);
      } else {
        this.updateTodayStatsUI();
      }
      appState.currentIndex = Math.max(0, Math.min(last.index, Math.max(0, appState.currentList.length - 1)));
      appState.isFlipped = false;
      appState.lastGrade = null;
      this.saveProgress();
      this.renderCurrentCard();
      this.showToast('↩ 已撤销上一次评分');
    },

    goToNextCard() {
      if (appState.currentView !== 'study' && els.frame && els.frame.style.display === 'none') {
        this.showStudyView();
      }
      if (appState.currentIndex >= appState.currentList.length) return;
      appState.currentIndex++;

      // Plan B：在「新学(new)」中，若有 0 档重学词已到 5 分钟则优先插在下一张；
      // 若本轮正常新词已滑完且仍有本轮待巩固的 0 档词，则追加到末尾避免误报“已学完”
      if (appState.studyMode === 'new' && appState.sessionRetryMap && appState.sessionRetryMap.size > 0) {
        const now = Date.now();
        let dueKey = null;
        let dueItem = null;
        let earliestKey = null;
        let earliestItem = null;
        let earliestTs = Infinity;

        appState.sessionRetryMap.forEach((itemObj, wKey) => {
          const rec = appState.progress[wKey];
          if (!rec || !isWordNewState(rec) || rec.status === 'mastered') {
            appState.sessionRetryMap.delete(wKey);
            return;
          }
          const dueTs = Number(rec.nextReviewTime || 0);
          if (dueTs <= now && !dueKey) {
            dueKey = wKey;
            dueItem = itemObj;
          }
          if (dueTs < earliestTs) {
            earliestTs = dueTs;
            earliestKey = wKey;
            earliestItem = itemObj;
          }
        });

        const pickKey = dueKey || (appState.currentIndex >= appState.currentList.length ? earliestKey : null);
        const pickItem = dueItem || (appState.currentIndex >= appState.currentList.length ? earliestItem : null);
        if (pickKey && pickItem) {
          appState.sessionRetryMap.delete(pickKey);
          for (let i = appState.currentList.length - 1; i >= appState.currentIndex; i--) {
            const cw = appState.currentList[i] && (appState.currentList[i].word || appState.currentList[i].root);
            if (cw === pickKey) appState.currentList.splice(i, 1);
          }
          appState.currentList.splice(appState.currentIndex, 0, pickItem);
        }
      }

      appState.isFlipped = false;
      appState.lastGrade = null;
      this.renderCurrentCard();
    },

    toggleBookmarkCurrentWord() {
      if (appState.currentIndex >= appState.currentList.length) return;
      const cur = appState.currentList[appState.currentIndex];
      if (!window.StorageModule || !window.StorageModule.toggleBookmark) return;

      const w = cur.word || cur.root;
      if (!w) return;
      const sentence = cur.sentence || '';
      const res = window.StorageModule.toggleBookmark(w, cur.meaning || cur.def || '', sentence, cur.year || '', cur.text || '');
      const isStarred = res.added;

      if (els.btnStar) {
        els.btnStar.textContent = isStarred ? '★' : '☆';
        els.btnStar.classList.toggle('is-starred', isStarred);
      }
      if (els.btnStarFront) els.btnStarFront.textContent = isStarred ? '★' : '☆';
      if (els.btnStarBack) els.btnStarBack.textContent = isStarred ? '★' : '☆';

      if (appState.filters.source === 'bookmarked') {
        this.updateStats();
        this.updateHomeView();
      }

      this.showToast(isStarred ? '⭐ 已加入生词本' : '🗑️ 已移出生词本');
    },

    escapeHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    },

    loadUserNotes() {
      try {
        const raw = localStorage.getItem('KAOYAN_VOCAB_USER_NOTES_V1');
        return raw ? JSON.parse(raw) : {};
      } catch (e) {
        return {};
      }
    },

    saveUserNotes(notes) {
      try {
        localStorage.setItem('KAOYAN_VOCAB_USER_NOTES_V1', JSON.stringify(notes || {}));
        this.emitDataChanged('userNotes');
      } catch (e) {}
    },

    toggleNoteEditor() {
      if (!els.noteEditorBox) return;
      const isVisible = els.noteEditorBox.style.display !== 'none';
      if (isVisible) {
        els.noteEditorBox.style.display = 'none';
      } else {
        const cur = appState.currentList[appState.currentIndex];
        const word = (cur && (cur.word || cur.root)) || '';
        const notes = this.loadUserNotes();
        if (els.noteInput) {
          els.noteInput.value = notes[word.toLowerCase()] || '';
        }
        els.noteEditorBox.style.display = 'flex';
        if (els.noteInput) {
          setTimeout(() => els.noteInput.focus(), 80);
        }
      }
    },

    saveCurrentNote() {
      if (!els.noteInput) return;
      const cur = appState.currentList[appState.currentIndex];
      const word = (cur && (cur.word || cur.root)) || '';
      if (!word) return;

      const txt = els.noteInput.value.trim();
      const notes = this.loadUserNotes();
      if (txt) {
        notes[word.toLowerCase()] = txt;
      } else {
        delete notes[word.toLowerCase()];
      }
      this.saveUserNotes(notes);
      this.showToast(txt ? '📝 个人笔记已保存' : '已清除个人笔记');
      if (els.noteEditorBox) els.noteEditorBox.style.display = 'none';
      this.updateRelationsTabDisplay();
    },

    showCitationsModal() {
      if (!appState.currentList || appState.currentList.length === 0) return;
      const cur = appState.currentList[appState.currentIndex];
      if (!cur) return;
      const word = String(cur.word || cur.root || '').trim();
      const low = word.toLowerCase();

      if (els.citationsTitle) els.citationsTitle.textContent = `考点关联 · ${word}`;

      const rel = (window.KAOYAN_VOCAB_RELATIONS && window.KAOYAN_VOCAB_RELATIONS[low]) || {};
      const sentences = rel.sentences || [];
      const occurrences = (appState.rawVocabData || []).filter(item => {
        return (item.word || '').toLowerCase() === low;
      });
      const phrases = rel.phrases || [];

      let totalCount = Math.max(sentences.length, occurrences.length);
      if (els.citationsCount) {
        els.citationsCount.textContent = `历年真题收录 ${totalCount} 处`;
      }

      let html = '';

      if (sentences.length > 0) {
        html += `<div style="font-size:13px;font-weight:700;color:var(--momo-text-muted);margin:4px 0 8px 0">📖 真题考查原句与语境</div>`;
        const cleanWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(\\b${cleanWord}\\b|\\b${cleanWord}s\\b|\\b${cleanWord}ed\\b|\\b${cleanWord}ing\\b)`, 'gi');

        sentences.forEach(s => {
          const highlightedEn = (s.text || '').replace(re, '<span class="vocab-exam-hl">$1</span>');
          html += `
            <div class="vocab-citation-card">
              <div class="vocab-citation-prov">🏛️ ${s.prov || (s.year + ' 年 · Text ' + s.textId)}</div>
              <div class="vocab-citation-en">${highlightedEn}</div>
              <div class="vocab-citation-zh">${s.translation || ''}</div>
            </div>
          `;
        });
      }

      if (occurrences.length > 0) {
        const otherOccs = occurrences.filter(occ => !sentences.some(s => String(s.year) === String(occ.year) && String(s.textId) === String(occ.text.replace(/\D/g, ''))));
        if (otherOccs.length > 0) {
          html += `<div style="font-size:13px;font-weight:700;color:var(--momo-text-muted);margin:12px 0 8px 0">📌 历年真题试卷考点分布</div>`;
          html += `<div style="display:flex;flex-wrap:wrap;gap:8px">`;
          otherOccs.forEach(occ => {
            html += `
              <div style="background:rgba(0,0,0,0.04);border-radius:8px;padding:6px 10px;font-size:12.5px;color:var(--momo-text-main)">
                <strong style="color:#0284c7">${occ.year} 年 ${occ.text}</strong>: ${occ.meaning}
              </div>
            `;
          });
          html += `</div>`;
        }
      }

      if (phrases.length > 0) {
        html += `<div style="font-size:13px;font-weight:700;color:var(--momo-text-muted);margin:12px 0 8px 0">🔗 真题高频核心搭配</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:6px">`;
        phrases.forEach(p => {
          html += `
            <div style="display:flex;justify-content:space-between;padding:6px 10px;background:rgba(0,0,0,0.03);border-radius:8px;font-size:13px">
              <span style="font-family:Georgia,serif;font-weight:700;color:#0d9488">${p.phrase}</span>
              <span style="color:var(--momo-text-muted)">${p.def || ''} ${p.prov ? `(${p.prov})` : ''}</span>
            </div>
          `;
        });
        html += `</div>`;
      }

      if (cur && cur.examples && cur.examples.length > 0) {
        html += `<div style="font-size:13px;font-weight:700;color:var(--momo-text-muted);margin:12px 0 8px 0">🎯 PDF速刷真题全量例句与考点 (${cur.examples.length}处)</div>`;
        cur.examples.forEach(ex => {
          html += `
            <div class="vocab-citation-card">
              <div class="vocab-citation-prov" style="font-weight:700;color:#047857">🏛️ ${ex.provenance || ''}</div>
              <div class="vocab-citation-en">${ex.en || ''}</div>
              <div class="vocab-citation-zh">${ex.zh || ''}</div>
            </div>
          `;
        });
      }

      if (!html) {
        html = '<div style="text-align:center;color:var(--momo-text-muted);padding:30px 0">暂无更多真题关联语料</div>';
      }

      if (els.citationsBody) els.citationsBody.innerHTML = html;
      if (els.citationsModal) els.citationsModal.style.display = 'flex';
    },

    hideCitationsModal() {
      if (els.citationsModal) els.citationsModal.style.display = 'none';
    },

    stopAllAudio() {
      this._audioSeq = (this._audioSeq || 0) + 1;
      if (this._autoAudioTimer) {
        clearTimeout(this._autoAudioTimer);
        this._autoAudioTimer = null;
      }
      this.stopRushPlayback();
      try {
        if (this._currentAudio) {
          this._currentAudio.onended = null;
          this._currentAudio.onerror = null;
          this._currentAudio.pause();
          this._currentAudio.currentTime = 0;
          this._currentAudio = null;
        }
      } catch (e) {}
      try {
        if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
          window.speechSynthesis.cancel();
        }
      } catch (e) {}
      if (els.momoPhoneticPill && els.momoPhoneticPill.classList) {
        els.momoPhoneticPill.classList.remove('is-playing');
      }
    },

    exitToReadingMode() {
      this.stopAllAudio();
      if (typeof window !== 'undefined' && typeof window.exitVocabMode === 'function') {
        window.exitVocabMode();
        return;
      }
      const practiceBtn = document.getElementById('practiceModeBtn');
      const reviewBtn = document.getElementById('reviewModeBtn');
      if (practiceBtn) practiceBtn.click();
      else if (reviewBtn) reviewBtn.click();
    },

    showHomeView() {
      this.stopAllAudio();
      const hadScopedFilter = appState.filters.state !== 'all' || Boolean(appState.filters.search);
      appState.currentView = 'home';
      appState.studyMode = null;
      appState.filters.state = 'all';
      appState.filters.search = '';
      appState.historyStack = [];
      if (appState.sessionRetryMap) appState.sessionRetryMap.clear();
      if (els.stateSelect) els.stateSelect.value = 'all';
      if (els.searchInput) els.searchInput.value = '';
      if (els.homeFrame) els.homeFrame.style.display = 'flex';
      if (els.frame) els.frame.style.display = 'none';
      if (els.rushFrame) els.rushFrame.style.display = 'none';
      if (hadScopedFilter) {
        this.applyFiltersAndRender({ skipSavePosition: true, skipHomeUpdate: true });
      }
      this.updateHomeView();
    },

    showStudyView(mode) {
      this.stopRushPlayback();
      const src = appState.filters.source;
      const isNanxiao = src === 'nanxiao_sushua';
      const isEn2Key = src === 'en2_2020_2026_key';
      const isEn2Cet6 = src === 'en2_cet6';
      const isSucheng = src === 'yuque_sucheng';
      const isDaxue = src === 'yuque_daxue';
      const needsLoad = (isNanxiao && !window.NANXIAO_SUSHUA_VOCAB) || (isEn2Key && !window.EN2_2020_2026_KEY_VOCAB) || (isEn2Cet6 && !window.EN2_CET6_VOCAB) || (isSucheng && !window.YUQUE_SUCHENG_VOCAB) || (isDaxue && !window.YUQUE_DAXUE_VOCAB);

      if (needsLoad && typeof window !== 'undefined' && window.DataLoader) {
        this.ensureDatasetLoading(src).then(() => {
          this.showStudyView(mode);
        }).catch(() => {});
        return;
      }

      if (mode === 'new') {
        appState.studyMode = 'new';
        appState.filters.state = 'new';
        appState.filters.sort = appState.learnSort || appState.filters.sort || 'default';
        appState.filters.search = '';
        appState.historyStack = [];
        if (appState.sessionRetryMap) appState.sessionRetryMap.clear();
        if (els.stateSelect) els.stateSelect.value = 'new';
        if (els.sortSelect) els.sortSelect.value = appState.filters.sort;
        if (els.searchInput) els.searchInput.value = '';
        this.targetResumeWord = null;
        this.applyFiltersAndRender({ skipRender: true });
        if (appState.currentList.length === 0) {
          const isFiltered = appState.filters.year !== 'all' || appState.filters.text !== 'all';
          this.showToast(isFiltered ? '🎉 当前筛选考频下新词已全部学完，请在设置中调整考频或去「复习」' : '🎉 当前词书所有单词已全部学完！请点击「复习」进行巩固');
          this.showHomeView();
          return;
        }
        appState.currentIndex = 0;
      } else if (mode === 'review') {
        appState.studyMode = 'review';
        appState.filters.state = 'due';
        appState.filters.sort = appState.reviewSort || appState.filters.sort || 'urgency';
        appState.filters.search = '';
        appState.historyStack = [];
        if (appState.sessionRetryMap) appState.sessionRetryMap.clear();
        if (els.stateSelect) els.stateSelect.value = 'due';
        if (els.sortSelect) els.sortSelect.value = appState.filters.sort;
        if (els.searchInput) els.searchInput.value = '';
        this.targetResumeWord = null;
        this.applyFiltersAndRender({ skipRender: true });
        if (appState.currentList.length === 0) {
          const isFiltered = appState.filters.year !== 'all' || appState.filters.text !== 'all';
          this.showToast(isFiltered ? '🎉 当前筛选考频下暂无到期复习单词！' : '🎉 当前词书暂无到期急需复习单词，已按记忆曲线全部巩固！');
          this.showHomeView();
          return;
        }
        appState.currentIndex = 0;
      } else if (!appState.studyMode) {
        appState.studyMode = 'all';
      }

      appState.currentView = 'study';
      if (els.homeFrame) els.homeFrame.style.display = 'none';
      if (els.rushFrame) els.rushFrame.style.display = 'none';
      if (els.frame) els.frame.style.display = 'flex';

      this.applyButtonOrder();
      this.renderCurrentCard();
    },

    // =========================================================================
    // Rush Mode: 方案四「词表分屏速刷 + 顺序报听写」极简冲刺模式
    // =========================================================================
    loadRushState() {
      try {
        const rawMarked = localStorage.getItem(RUSH_MARKED_KEY);
        if (rawMarked) {
          const arr = JSON.parse(rawMarked);
          if (Array.isArray(arr)) {
            rushState.markedWords = new Set(arr.filter(Boolean));
          }
        }
      } catch (e) {}
      try {
        const rawPrefs = localStorage.getItem(RUSH_PREFS_KEY);
        if (rawPrefs) {
          const p = JSON.parse(rawPrefs);
          if (p && typeof p === 'object') {
            if (['all', 'new', 'due', 'marked'].includes(p.scope)) rushState.scope = p.scope;
            if (['default', 'frequency', 'random'].includes(p.sort)) rushState.sort = p.sort;
            if ([10, 12, 15, 20].includes(Number(p.pageSize))) rushState.pageSize = Number(p.pageSize);
            if (['hide_zh', 'hide_en', 'show_all'].includes(p.maskMode)) rushState.maskMode = p.maskMode;
            if ([1, 2].includes(Number(p.enRepeats))) rushState.enRepeats = Number(p.enRepeats);
            if ([1500, 2000, 3500].includes(Number(p.thinkMs))) rushState.thinkMs = Number(p.thinkMs);
            if (typeof p.speakZh === 'boolean') rushState.speakZh = p.speakZh;
            if (typeof p.autoNextPage === 'boolean') rushState.autoNextPage = p.autoNextPage;
          }
        }
      } catch (e) {}
    },

    saveRushMarked() {
      try {
        localStorage.setItem(RUSH_MARKED_KEY, JSON.stringify(Array.from(rushState.markedWords)));
      } catch (e) {}
    },

    saveRushPrefs() {
      try {
        localStorage.setItem(RUSH_PREFS_KEY, JSON.stringify({
          scope: rushState.scope,
          sort: rushState.sort,
          pageSize: rushState.pageSize,
          maskMode: rushState.maskMode,
          enRepeats: rushState.enRepeats,
          thinkMs: rushState.thinkMs,
          speakZh: rushState.speakZh,
          autoNextPage: rushState.autoNextPage
        }));
      } catch (e) {}
    },

    showRushView() {
      const src = appState.filters.source;
      const needsLoad =
        (src === 'nanxiao_sushua' && !window.NANXIAO_SUSHUA_VOCAB) ||
        (src === 'en2_2020_2026_key' && !window.EN2_2020_2026_KEY_VOCAB) ||
        (src === 'en2_cet6' && !window.EN2_CET6_VOCAB) ||
        (src === 'yuque_sucheng' && !window.YUQUE_SUCHENG_VOCAB) ||
        (src === 'yuque_daxue' && !window.YUQUE_DAXUE_VOCAB);
      if (needsLoad && typeof window !== 'undefined' && window.DataLoader) {
        this.ensureDatasetLoading(src).then(() => {
          this.showRushView();
        }).catch(() => {});
        return;
      }

      this.stopAllAudio();
      appState.currentView = 'rush';
      if (els.homeFrame) els.homeFrame.style.display = 'none';
      if (els.frame) els.frame.style.display = 'none';
      if (els.rushFrame) els.rushFrame.style.display = 'flex';

      if (rushState.sort === 'random' && rushState.randomKeys.length === 0) {
        this.reshuffleRushKeys();
      }
      this.renderRushView();
    },

    getRushScopedItems() {
      const { source, year, text, search } = appState.filters;
      let items = this.getScopedSourceItems(source, year, text) || [];
      const seen = new Set();
      const deduped = [];
      items.forEach(raw => {
        const w = String(raw.word || raw.root || '').trim();
        if (!w || seen.has(w)) return;
        seen.add(w);
        deduped.push({
          word: w,
          meaning: raw.meaning || raw.rootInfo || raw.def || '',
          freq: raw.freq,
          freqTier: raw.freqTier,
          morphology: raw.morphology || '',
          mindChain: raw.mindChain || raw.mnemonic || '',
          examUses: raw.examUses || [],
          examples: raw.examples || [],
          sentence: raw.sentence || '',
          sentenceZh: raw.sentenceZh || '',
          provenance: raw.provenance || raw.source || '',
          category: raw.category || raw.year || '',
          subbook: raw.subbook || raw.text || ''
        });
      });

      const now = Date.now();
      let list = deduped;
      if (rushState.scope === 'new') {
        list = list.filter(w => isWordNewState(appState.progress[w.word]));
      } else if (rushState.scope === 'due') {
        list = list.filter(w => {
          const rec = appState.progress[w.word];
          return rec && !isWordNewState(rec) && rec.status !== 'mastered' && (!rec.nextReviewTime || rec.nextReviewTime <= now);
        });
      } else if (rushState.scope === 'marked') {
        list = list.filter(w => rushState.markedWords.has(w.word));
      }

      if (search) {
        const q = search.toLowerCase();
        list = list.filter(w =>
          w.word.toLowerCase().includes(q) ||
          (w.meaning && w.meaning.toLowerCase().includes(q))
        );
      }

      if (rushState.sort === 'frequency') {
        list.sort((a, b) => {
          const fA = this.getWordFrequency(a.word, a).num || 0;
          const fB = this.getWordFrequency(b.word, b).num || 0;
          if (fB !== fA) return fB - fA;
          return a.word.toLowerCase().localeCompare(b.word.toLowerCase());
        });
      } else if (rushState.sort === 'random') {
        if (!rushState.randomKeys || rushState.randomKeys.length === 0) {
          this.reshuffleRushKeys(list);
        }
        const rankMap = new Map();
        rushState.randomKeys.forEach((k, idx) => rankMap.set(k, idx));
        list.sort((a, b) => (rankMap.get(a.word) ?? 999999) - (rankMap.get(b.word) ?? 999999));
      }

      return list;
    },

    reshuffleRushKeys(sourceList) {
      const items = sourceList || this.getScopedSourceItems(appState.filters.source, appState.filters.year, appState.filters.text) || [];
      const keys = Array.from(new Set(items.map(x => String(x.word || x.root || '').trim()).filter(Boolean)));
      for (let i = keys.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [keys[i], keys[j]] = [keys[j], keys[i]];
      }
      rushState.randomKeys = keys;
    },

    getRushPageData() {
      const all = this.getRushScopedItems();
      const size = Math.max(5, Number(rushState.pageSize) || 12);
      const totalPages = Math.max(1, Math.ceil(all.length / size));
      if (rushState.page >= totalPages) rushState.page = totalPages - 1;
      if (rushState.page < 0) rushState.page = 0;
      const start = rushState.page * size;
      return {
        all,
        totalPages,
        start,
        pageItems: all.slice(start, start + size)
      };
    },

    changeRushPage(nextPage) {
      this.stopRushPlayback();
      const { totalPages } = this.getRushPageData();
      const clamped = Math.max(0, Math.min(totalPages - 1, Number(nextPage) || 0));
      rushState.page = clamped;
      rushState.activeRowIdx = -1;
      rushState.revealedRows.clear();
      if (rushState.dictation.active) {
        this.exitRushDictation(true);
      }
      if (els.rushList) els.rushList.scrollTop = 0;
      this.renderRushView();
    },

    updateRushToolbarUI() {
      if (els.rushScopeSelect) els.rushScopeSelect.value = rushState.scope;
      if (els.rushSortSelect) els.rushSortSelect.value = rushState.sort;
      if (els.rushPageSizeSelect) els.rushPageSizeSelect.value = String(rushState.pageSize);
      if (els.rushRepeatSelect) els.rushRepeatSelect.value = String(rushState.enRepeats);
      if (els.rushThinkSelect) els.rushThinkSelect.value = String(rushState.thinkMs);

      if (els.rushMaskToggle) {
        const labels = {
          hide_zh: '🙈 遮中文',
          hide_en: '🔤 遮英文',
          show_all: '👁️ 全显示'
        };
        els.rushMaskToggle.textContent = labels[rushState.maskMode] || '🙈 遮中文';
      }
      if (els.rushBtnSpeakZh) {
        els.rushBtnSpeakZh.textContent = rushState.speakZh ? '🗣️ 读中文: 开' : '🔇 读中文: 关';
        els.rushBtnSpeakZh.classList.toggle('is-active', rushState.speakZh);
      }
      if (els.rushBtnAutoNext) {
        els.rushBtnAutoNext.textContent = rushState.autoNextPage ? '🔁 自动下组: 开' : '⏹️ 自动下组: 关';
        els.rushBtnAutoNext.classList.toggle('is-active', rushState.autoNextPage);
      }
      if (els.rushBtnPlay) {
        els.rushBtnPlay.textContent = rushState.isPlaying
          ? '⏸ 暂停带背'
          : (rushState.autoNextPage ? '▶ 连续带背' : '▶ 顺序带背本页');
        els.rushBtnPlay.classList.toggle('is-playing', rushState.isPlaying);
      }
      if (els.rushBtnDictation) {
        els.rushBtnDictation.textContent = rushState.dictation.active ? '✕ 退出听写' : '🎧 本页乱序听写';
        els.rushBtnDictation.classList.toggle('is-active', rushState.dictation.active);
      }
      if (els.rushMarkedCount) {
        els.rushMarkedCount.textContent = String(rushState.markedWords.size);
      }
      if (els.rushBtnFilterMarked) {
        els.rushBtnFilterMarked.classList.toggle('is-active', rushState.scope === 'marked');
      }
    },

    getRushShortMeaning(item) {
      if (!item) return '';
      if (item.meaning) return item.meaning;
      const wLow = String(item.word || '').toLowerCase();
      if (window.KAOYAN_VOCAB_DICT && window.KAOYAN_VOCAB_DICT[wLow]) {
        const d = window.KAOYAN_VOCAB_DICT[wLow];
        return typeof d === 'string' ? d : `${d.pos || ''} ${d.def || ''}`.trim();
      }
      return '';
    },

    formatZhForSpeech(meaning) {
      if (!meaning) return '';
      let s = String(meaning)
        .replace(/[（\(]\s*\d+\s*\+\s*\d+\s*=\s*\d+\s*[）\)]/g, '')
        .replace(/\b(?:n|v|vt|vi|adj|adv|prep|conj|pron|num|art|int|modal|aux|phr)\.\s*/gi, '');
      const parts = s.split(/[；;]/).map(p => p.trim()).filter(Boolean).slice(0, 2);
      return parts.join('，');
    },

    renderRushView() {
      const { all, totalPages, start, pageItems } = this.getRushPageData();
      this.updateRushToolbarUI();

      if (els.rushTitle) {
        const src = appState.filters.source;
        let name = '考频速刷词库';
        if (src === 'en2_2020_2026_key') name = '2020-2026真题关键词';
        else if (src === 'en2_cet6') name = '英二+六级';
        else if (src === 'all') name = '全真题词库';
        else if (src === 'bookmarked') name = '我的生词本';
        els.rushTitle.textContent = `🎧 列表带背 · ${name}`;
      }
      if (els.rushSubtitle) {
        els.rushSubtitle.textContent = `第 ${rushState.page + 1}/${totalPages} 组 · 本页 ${pageItems.length} 词 / 共 ${all.length} 词`;
      }
      if (els.rushTotalPages) els.rushTotalPages.textContent = String(totalPages);
      if (els.rushPageInput) {
        els.rushPageInput.value = String(rushState.page + 1);
        els.rushPageInput.max = String(totalPages);
      }
      if (els.rushPrevPage) els.rushPrevPage.disabled = rushState.page <= 0;
      if (els.rushNextPage) els.rushNextPage.disabled = rushState.page >= totalPages - 1;

      if (els.rushCompleteBar && !rushState.isPlaying) {
        els.rushCompleteBar.style.display = 'none';
      }

      if (rushState.dictation.active) {
        this.renderRushDictationCard();
      } else if (els.rushDictationCard) {
        els.rushDictationCard.style.display = 'none';
      }

      if (!els.rushList) return;
      if (pageItems.length === 0) {
        els.rushList.innerHTML = `
          <div class="vocab-rush-empty">
            <div style="font-size:32px;margin-bottom:8px">📭</div>
            <div>当前筛选范围内暂无单词，请切换上方范围（如「当前范围全部」）或在设置中调整考频。</div>
          </div>
        `;
        return;
      }

      const prevScrollTop = els.rushList.scrollTop || 0;
      const effectiveMask = rushState.dictation.active ? 'hide_en' : rushState.maskMode;

      els.rushList.innerHTML = pageItems.map((item, idx) => {
        const w = item.word;
        const encW = encodeURIComponent(w);
        const freqInfo = this.getWordFrequency(w, item);
        const rawMeaning = this.getRushShortMeaning(item) || '（原词表暂无释义记录）';

        const isRevealed = rushState.revealedRows.has(w) || effectiveMask === 'show_all';
        const hideEn = effectiveMask === 'hide_en' && !isRevealed;
        const hideZh = effectiveMask === 'hide_zh' && !isRevealed;
        const isExpanded = rushState.expandedRows.has(w);
        const isMarked = rushState.markedWords.has(w);
        const isActive = rushState.activeRowIdx === idx;
        const isStarred = window.StorageModule && (window.StorageModule.isBookmarked || window.StorageModule.isWordBookmarked)
          ? Boolean((window.StorageModule.isBookmarked || window.StorageModule.isWordBookmarked).call(window.StorageModule, w))
          : false;

        let detailHtml = '';
        if (isExpanded) {
          const uses = this.getNormalizedExamUses(item);
          const morphHtml = item.morphology
            ? `<div class="rush-detail-morph"><span>🧩 构词拆解：</span>${this.escapeHtml(item.morphology)}</div>`
            : '';
          const usesHtml = uses.length > 0
            ? uses.map(u => {
                const sentList = (Array.isArray(u.sentences) && u.sentences.length > 0)
                  ? u.sentences
                  : (u.sentence ? [{ sentence: u.sentence, sentenceZh: u.sentenceZh, source: u.source, highlightedEn: u.highlightedEn }] : []);
                return `
                <div class="rush-detail-use">
                  <div class="rush-detail-use-head">
                    <span class="rush-detail-num">${u.num}</span>
                    ${u.pos ? `<span class="rush-detail-pos">${this.escapeHtml(u.pos)}</span>` : ''}
                    <span class="rush-detail-def">${this.escapeHtml(u.def)}</span>
                    ${u.freq ? `<span class="rush-detail-freq">考频 ${u.freq}次</span>` : ''}
                  </div>
                  ${sentList.map(se => `
                    <div class="rush-detail-sent">
                      <div class="rush-detail-en">${se.highlightedEn}</div>
                      ${se.sentenceZh ? `<div class="rush-detail-zh">${this.escapeHtml(se.sentenceZh)}</div>` : ''}
                      <div class="rush-detail-sent-meta">
                        <span>${se.source ? `🏛️ ${this.escapeHtml(se.source)}` : ''}</span>
                        <button type="button" class="rush-mini-speak-ex" data-rush-action="speak-ex" data-sent="${encodeURIComponent(se.sentence)}">🔊 听例句</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              `;
              }).join('')
            : (item.sentence ? `
                <div class="rush-detail-sent">
                  <div class="rush-detail-en">${this.escapeHtml(item.sentence)}</div>
                  ${item.sentenceZh ? `<div class="rush-detail-zh">${this.escapeHtml(item.sentenceZh)}</div>` : ''}
                </div>
              ` : '<div class="rush-detail-empty">暂无更多例句记录</div>');

          detailHtml = `
            <div class="vocab-rush-detail-drawer">
              ${morphHtml}
              <div class="rush-detail-uses">${usesHtml}</div>
            </div>
          `;
        }

        return `
          <div class="vocab-rush-row ${isActive ? 'is-rush-active' : ''} ${isMarked ? 'is-rush-marked' : ''} ${isRevealed ? 'is-revealed' : ''}" data-rush-row="${idx}" data-word="${encW}">
            <div class="rush-row-main" data-rush-action="select-row" data-idx="${idx}" data-word="${encW}">
              <span class="rush-col-idx">${String(start + idx + 1).padStart(2, '0')}</span>
              <div class="rush-col-word">
                <span class="rush-word-text ${hideEn ? 'is-masked' : ''}" data-rush-action="${hideEn ? 'reveal' : 'speak'}" data-word="${encW}" title="${hideEn ? '点击查看拼写' : '点击发音'}">
                  ${hideEn ? '•••••• 点击看拼写' : this.escapeHtml(w)}
                </span>
                <span class="rush-freq-pill ${freqInfo.num >= 10 ? 'is-high' : ''}">${this.escapeHtml(freqInfo.text)}</span>
              </div>
              <div class="rush-col-meaning ${hideZh ? 'is-masked' : ''}" data-rush-action="reveal" data-word="${encW}" title="${hideZh ? '点击揭晓词义' : this.escapeHtml(rawMeaning)}">
                ${hideZh
                  ? `<span class="rush-mask-cover">🙈 点击揭晓词义</span><span class="rush-meaning-blur">${this.escapeHtml(rawMeaning)}</span>`
                  : `<span class="rush-meaning-text">${this.escapeHtml(rawMeaning)}</span>`}
              </div>
              <div class="rush-col-actions">
                <button type="button" class="rush-row-btn ${isExpanded ? 'is-active' : ''}" data-rush-action="expand" data-word="${encW}" title="展开构词与真题例句">${isExpanded ? '收起 ▴' : '详情 ▾'}</button>
                <button type="button" class="rush-row-btn rush-flag-btn ${isMarked ? 'is-flagged' : ''}" data-rush-action="mark" data-word="${encW}" title="标红重背">🚩</button>
                <button type="button" class="rush-row-btn rush-star-btn ${isStarred ? 'is-starred' : ''}" data-rush-action="star" data-word="${encW}" title="收藏到生词本">${isStarred ? '★' : '☆'}</button>
              </div>
            </div>
            ${detailHtml}
          </div>
        `;
      }).join('');
      els.rushList.scrollTop = prevScrollTop;
    },

    syncRushActiveRowHighlight() {
      if (!els.rushList || !els.rushList.querySelectorAll) return;
      const rows = els.rushList.querySelectorAll('.vocab-rush-row');
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const idx = parseInt(r.getAttribute('data-rush-row'), 10);
        const active = idx === rushState.activeRowIdx;
        if (r.classList) r.classList.toggle('is-rush-active', active);
        if (active && typeof r.scrollIntoView === 'function') {
          try { r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
        }
      }
    },

    toggleRushRowReveal(word) {
      if (!word) return;
      if (rushState.revealedRows.has(word)) {
        rushState.revealedRows.delete(word);
      } else {
        rushState.revealedRows.add(word);
      }
      this.renderRushView();
    },

    toggleRushRowExpand(word) {
      if (!word) return;
      if (rushState.expandedRows.has(word)) {
        rushState.expandedRows.delete(word);
      } else {
        rushState.expandedRows.add(word);
      }
      this.renderRushView();
    },

    toggleRushMark(word) {
      if (!word) return;
      if (rushState.markedWords.has(word)) {
        rushState.markedWords.delete(word);
      } else {
        rushState.markedWords.add(word);
      }
      this.saveRushMarked();
      this.renderRushView();
    },

    toggleRushBookmark(word) {
      if (!word || !window.StorageModule || !window.StorageModule.toggleBookmark) return;
      const items = this.getRushScopedItems();
      const item = items.find(x => x.word === word) || { word, meaning: '' };
      const res = window.StorageModule.toggleBookmark(word, item.meaning || '', item.sentence || '', item.category || '', item.subbook || '');
      this.renderRushView();
      this.showToast(res.added ? '⭐ 已加入生词本' : '🗑️ 已移出生词本');
    },

    stopRushPlayback() {
      rushState.playRunId += 1;
      rushState.isPlaying = false;
      if (rushState.playTimer) {
        clearTimeout(rushState.playTimer);
        rushState.playTimer = null;
      }
      if (els.rushStatusBar) els.rushStatusBar.style.display = 'none';
      this.updateRushToolbarUI();
    },

    startRushPlayback(startIdx) {
      const { pageItems } = this.getRushPageData();
      if (pageItems.length === 0) {
        this.showToast('当前页没有可带背的单词');
        return;
      }
      if (rushState.dictation.active) {
        this.exitRushDictation(true);
      }
      this.stopRushPlayback();
      const runId = rushState.playRunId;
      rushState.isPlaying = true;
      if (els.rushCompleteBar) els.rushCompleteBar.style.display = 'none';
      if (els.rushStatusBar) els.rushStatusBar.style.display = 'flex';
      this.updateRushToolbarUI();

      let idx = (typeof startIdx === 'number' && startIdx >= 0 && startIdx < pageItems.length)
        ? startIdx
        : (rushState.activeRowIdx >= 0 && rushState.activeRowIdx < pageItems.length ? rushState.activeRowIdx : 0);

      const isPlaybackAlive = () => (
        runId === rushState.playRunId &&
        rushState.isPlaying &&
        appState.currentView === 'rush'
      );

      const stepRow = (i) => {
        if (!isPlaybackAlive()) return;
        if (i >= pageItems.length) {
          const { totalPages } = this.getRushPageData();
          if (rushState.autoNextPage && rushState.page < totalPages - 1) {
            const nextPageIdx = rushState.page + 1;
            if (els.rushStatusText) {
              els.rushStatusText.textContent = `⏭️ 第 ${rushState.page + 1}/${totalPages} 组完成，即将自动进入第 ${nextPageIdx + 1} 组...`;
            }
            rushState.playTimer = setTimeout(() => {
              if (!isPlaybackAlive()) return;
              const latest = this.getRushPageData();
              if (rushState.page >= latest.totalPages - 1) {
                this.stopRushPlayback();
                this.showRushPageComplete(pageItems, true);
                return;
              }
              rushState.page = Math.min(nextPageIdx, latest.totalPages - 1);
              rushState.activeRowIdx = -1;
              rushState.revealedRows.clear();
              if (els.rushList) els.rushList.scrollTop = 0;
              this.renderRushView();
              this.startRushPlayback(0);
            }, 900);
            return;
          }
          const finishedAll = Boolean(rushState.autoNextPage && totalPages > 1 && rushState.page >= totalPages - 1);
          this.stopRushPlayback();
          this.showRushPageComplete(pageItems, finishedAll);
          return;
        }
        const item = pageItems[i];
        rushState.activeRowIdx = i;
        this.syncRushActiveRowHighlight();

        if (els.rushStatusText) {
          els.rushStatusText.textContent = `🔊 [${i + 1}/${pageItems.length}] 朗读单词：${item.word}`;
        }

        const playRepeats = (left) => {
          if (!isPlaybackAlive()) return;
          this.playWordAudio(item.word, () => {
            if (!isPlaybackAlive()) return;
            if (left > 1) {
              rushState.playTimer = setTimeout(() => playRepeats(left - 1), 320);
            } else {
              if (els.rushStatusText) {
                els.rushStatusText.textContent = `⏳ [${i + 1}/${pageItems.length}] 回忆思考中 (${(rushState.thinkMs / 1000).toFixed(1)}s)...`;
              }
              rushState.playTimer = setTimeout(() => {
                if (!isPlaybackAlive()) return;
                rushState.revealedRows.add(item.word);
                this.renderRushView();
                this.syncRushActiveRowHighlight();

                const zhText = this.formatZhForSpeech(this.getRushShortMeaning(item));
                if (rushState.speakZh && zhText) {
                  if (els.rushStatusText) {
                    els.rushStatusText.textContent = `🗣️ [${i + 1}/${pageItems.length}] 揭晓释义：${zhText}`;
                  }
                  this.speakText(zhText, 'zh-CN', () => {
                    if (!isPlaybackAlive()) return;
                    rushState.playTimer = setTimeout(() => stepRow(i + 1), 550);
                  });
                } else {
                  if (els.rushStatusText) {
                    els.rushStatusText.textContent = `👁️ [${i + 1}/${pageItems.length}] 已揭晓释义`;
                  }
                  rushState.playTimer = setTimeout(() => stepRow(i + 1), 1200);
                }
              }, rushState.thinkMs);
            }
          });
        };

        playRepeats(rushState.enRepeats || 1);
      };

      stepRow(idx);
    },

    showRushPageComplete(pageItems, isAllDone = false) {
      if (!els.rushCompleteBar) return;
      const markedInPage = pageItems.filter(it => rushState.markedWords.has(it.word)).length;
      const { totalPages } = this.getRushPageData();
      const hasNext = rushState.page < totalPages - 1;
      const msgPrefix = isAllDone
        ? `🎉 已到最后一组，全部词组带背完成！`
        : `🎉 本页 ${pageItems.length} 词带背完成！`;
      els.rushCompleteBar.style.display = 'flex';
      els.rushCompleteBar.innerHTML = `
        <div class="rush-complete-msg">${msgPrefix}本页标红 <strong>${markedInPage}</strong> 词</div>
        <div class="rush-complete-actions">
          ${markedInPage > 0 ? '<button type="button" class="vocab-rush-pill-btn is-primary" id="vocabRushBtnRetryMarked">🚩 只重背标红词</button>' : ''}
          <button type="button" class="vocab-rush-pill-btn" id="vocabRushBtnCompleteDict">🎧 本页乱序听写</button>
          ${hasNext ? '<button type="button" class="vocab-rush-pill-btn" id="vocabRushBtnCompleteNext">下一组 ›</button>' : ''}
        </div>
      `;
      const btnRetry = document.getElementById('vocabRushBtnRetryMarked');
      const btnDict = document.getElementById('vocabRushBtnCompleteDict');
      const btnNext = document.getElementById('vocabRushBtnCompleteNext');
      if (btnRetry) {
        btnRetry.onclick = () => {
          rushState.scope = 'marked';
          rushState.page = 0;
          rushState.revealedRows.clear();
          this.renderRushView();
          this.startRushPlayback(0);
        };
      }
      if (btnDict) btnDict.onclick = () => this.startRushDictation();
      if (btnNext) btnNext.onclick = () => this.changeRushPage(rushState.page + 1);
    },

    startRushDictation() {
      const { pageItems } = this.getRushPageData();
      if (pageItems.length === 0) {
        this.showToast('当前页没有可听写的单词');
        return;
      }
      this.stopRushPlayback();
      const queue = [...pageItems];
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
      rushState.dictation = {
        active: true,
        queue,
        index: 0,
        results: [],
        checked: false,
        lastCorrect: false,
        lastInput: ''
      };
      rushState.revealedRows.clear();
      this.renderRushView();
      this.playWordAudio(queue[0].word);
      const inp = document.getElementById('vocabRushDictInput');
      if (inp && typeof inp.focus === 'function') inp.focus();
    },

    exitRushDictation(silent) {
      rushState.dictation.active = false;
      rushState.dictation.checked = false;
      if (els.rushDictationCard) els.rushDictationCard.style.display = 'none';
      if (!silent) this.renderRushView();
    },

    isRushSpellCorrect(input, targetWord) {
      const norm = String(input || '').trim().toLowerCase();
      if (!norm) return false;
      const variants = String(targetWord || '').split('/').map(s => s.trim().toLowerCase()).filter(Boolean);
      return variants.includes(norm);
    },

    submitRushDictation(skipAsWrong) {
      const d = rushState.dictation;
      if (!d.active || d.index >= d.queue.length) return;
      const cur = d.queue[d.index];
      const inp = document.getElementById('vocabRushDictInput');
      const val = skipAsWrong ? '' : (inp ? inp.value : '');
      const ok = !skipAsWrong && this.isRushSpellCorrect(val, cur.word);

      d.checked = true;
      d.lastCorrect = ok;
      d.lastInput = val;
      d.results.push({ word: cur.word, correct: ok, input: val });
      rushState.revealedRows.add(cur.word);
      if (!ok) {
        rushState.markedWords.add(cur.word);
        this.saveRushMarked();
      }
      this.renderRushView();
    },

    nextRushDictation() {
      const d = rushState.dictation;
      if (!d.active) return;
      d.index += 1;
      d.checked = false;
      d.lastInput = '';
      this.renderRushView();
      if (d.index < d.queue.length) {
        this.playWordAudio(d.queue[d.index].word);
        const inp = document.getElementById('vocabRushDictInput');
        if (inp && typeof inp.focus === 'function') inp.focus();
      }
    },

    renderRushDictationCard() {
      if (!els.rushDictationCard) return;
      const d = rushState.dictation;
      els.rushDictationCard.style.display = 'block';

      if (d.index >= d.queue.length) {
        const correctCnt = d.results.filter(r => r.correct).length;
        const wrongList = d.results.filter(r => !r.correct);
        els.rushDictationCard.innerHTML = `
          <div class="rush-dict-summary">
            <div class="rush-dict-score">🎯 本页乱序听写完成：<strong>${correctCnt} / ${d.queue.length}</strong> 正确</div>
            ${wrongList.length > 0
              ? `<div class="rush-dict-wrong-hint">拼错或跳过的 <strong>${wrongList.length}</strong> 个词已自动标红：${wrongList.map(w => `<code>${this.escapeHtml(w.word)}</code>`).join('、')}</div>`
              : '<div class="rush-dict-wrong-hint">全部拼写正确！太稳了！</div>'}
            <div class="rush-dict-actions">
              <button type="button" class="vocab-rush-pill-btn is-primary" id="vocabRushDictRestart">↻ 再测一次本页</button>
              <button type="button" class="vocab-rush-pill-btn" id="vocabRushDictClose">完成退出听写</button>
            </div>
          </div>
        `;
        const b1 = document.getElementById('vocabRushDictRestart');
        const b2 = document.getElementById('vocabRushDictClose');
        if (b1) b1.onclick = () => this.startRushDictation();
        if (b2) b2.onclick = () => this.exitRushDictation();
        return;
      }

      const cur = d.queue[d.index];
      const meaning = this.getRushShortMeaning(cur) || '';
      els.rushDictationCard.innerHTML = `
        <div class="rush-dict-head">
          <span class="rush-dict-badge">🎧 本页乱序听写 · 第 ${d.index + 1} / ${d.queue.length} 词</span>
          <button type="button" class="rush-dict-exit" id="vocabRushDictExitBtn">退出听写</button>
        </div>
        <div class="rush-dict-prompt">
          <button type="button" class="vocab-rush-pill-btn is-primary" id="vocabRushDictSpeakBtn">🔊 重听发音</button>
          <span class="rush-dict-hint-zh">词义提示：${this.escapeHtml(meaning)}</span>
        </div>
        ${!d.checked ? `
          <div class="rush-dict-input-row">
            <input type="text" id="vocabRushDictInput" class="rush-dict-input" placeholder="输入听到的英文单词，回车核对..." autocomplete="off" spellcheck="false">
            <button type="button" class="vocab-rush-pill-btn is-primary" id="vocabRushDictCheckBtn">核对</button>
            <button type="button" class="vocab-rush-pill-btn is-subtle" id="vocabRushDictSkipBtn">不会 / 看答案</button>
          </div>
        ` : `
          <div class="rush-dict-feedback ${d.lastCorrect ? 'is-ok' : 'is-err'}">
            <span>${d.lastCorrect ? '✅ 拼写正确：' : `❌ 你的拼写「${this.escapeHtml(d.lastInput || '空')}」→ 正确拼写：`}<strong>${this.escapeHtml(cur.word)}</strong></span>
            <button type="button" class="vocab-rush-pill-btn is-primary" id="vocabRushDictNextBtn">${d.index + 1 >= d.queue.length ? '查看结果 ›' : '下一词 (Enter) ›'}</button>
          </div>
        `}
      `;

      const exitBtn = document.getElementById('vocabRushDictExitBtn');
      const speakBtn = document.getElementById('vocabRushDictSpeakBtn');
      const inp = document.getElementById('vocabRushDictInput');
      const checkBtn = document.getElementById('vocabRushDictCheckBtn');
      const skipBtn = document.getElementById('vocabRushDictSkipBtn');
      const nextBtn = document.getElementById('vocabRushDictNextBtn');

      if (exitBtn) exitBtn.onclick = () => this.exitRushDictation();
      if (speakBtn) speakBtn.onclick = () => this.playWordAudio(cur.word);
      if (checkBtn) checkBtn.onclick = () => this.submitRushDictation(false);
      if (skipBtn) skipBtn.onclick = () => this.submitRushDictation(true);
      if (nextBtn) nextBtn.onclick = () => this.nextRushDictation();
      if (inp) {
        inp.onkeydown = (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            this.submitRushDictation(false);
          }
        };
      }
    },

    updateHomeView() {
      const src = appState.filters.source;
      let dictTitle = '📑 考频速刷词库';
      if (src === 'nanxiao_sushua') dictTitle = '📑 考频速刷词库';
      else if (src === 'en2_2020_2026_key') dictTitle = '🎯 2020-2026英二真题关键词';
      else if (src === 'en2_cet6') dictTitle = '📘 英二+六级（六级考频+英二考频）';
      else if (src === 'all') dictTitle = '📚 历年真题核心词库';
      else if (src === 'bookmarked') dictTitle = '⭐ 我的生词本';
      const curYear = appState.filters.year;
      if (Array.isArray(curYear) && curYear.length > 0) {
        dictTitle += ` · 已选${curYear.length}档`;
      } else if (curYear && curYear !== 'all') {
        dictTitle += ` · 已筛选`;
      }
      if (els.homeDictName) els.homeDictName.textContent = dictTitle;

      this.pickRandomHomeWord();

      if (src === 'nanxiao_sushua' && !window.NANXIAO_SUSHUA_VOCAB && typeof window !== 'undefined' && window.DataLoader && window.DataLoader.loadVocabNanxiao) {
        this.ensureDatasetLoading('nanxiao_sushua');
      } else if (src === 'en2_2020_2026_key' && !window.EN2_2020_2026_KEY_VOCAB && typeof window !== 'undefined' && window.DataLoader && window.DataLoader.loadVocabEn2Key2020_2026) {
        this.ensureDatasetLoading('en2_2020_2026_key');
      } else if (src === 'en2_cet6' && !window.EN2_CET6_VOCAB && typeof window !== 'undefined' && window.DataLoader && window.DataLoader.loadVocabEn2Cet6) {
        this.ensureDatasetLoading('en2_cet6');
      } else if (src === 'yuque_sucheng' && !window.YUQUE_SUCHENG_VOCAB && typeof window !== 'undefined' && window.DataLoader && window.DataLoader.loadVocabSucheng) {
        this.ensureDatasetLoading('yuque_sucheng');
      } else if (src === 'yuque_daxue' && !window.YUQUE_DAXUE_VOCAB && typeof window !== 'undefined' && window.DataLoader && window.DataLoader.loadVocabDaxue) {
        this.ensureDatasetLoading('yuque_daxue');
      }
      const fullItems = this.getScopedSourceItems(src, appState.filters.year, appState.filters.text);

      const now = Date.now();
      const { dueCount, newCount } = this.computeScopeStats(fullItems, now);

      if (els.homeCountLearn) els.homeCountLearn.textContent = String(newCount);
      if (els.homeCountReview) els.homeCountReview.textContent = String(dueCount);
      if (els.homeForecastPreview) {
        const fc = this.getReviewForecast(3, 'current', now);
        const d0 = fc.days[0] ? fc.days[0].count : 0;
        const d1 = fc.days[1] ? fc.days[1].count : 0;
        const d2 = fc.days[2] ? fc.days[2].count : 0;
        els.homeForecastPreview.textContent = `今日 ${d0} · 明日 ${d1} · 后日 ${d2}`;
      }
      this.updateTodayStatsUI();
    },

    getSourceItems(source) {
      if (source === 'nanxiao_sushua') return window.NANXIAO_SUSHUA_VOCAB || [];
      if (source === 'en2_2020_2026_key') return window.EN2_2020_2026_KEY_VOCAB || [];
      if (source === 'en2_cet6') return window.EN2_CET6_VOCAB || [];
      if (source === 'yuque_sucheng') return window.YUQUE_SUCHENG_VOCAB || [];
      if (source === 'yuque_daxue') return window.YUQUE_DAXUE_VOCAB || [];
      if (source === 'bookmarked') return window.StorageModule ? window.StorageModule.getVocabBook() : [];
      if (source === 'all') return appState.rawVocabData || [];
      return window.NANXIAO_SUSHUA_VOCAB || appState.rawVocabData || [];
    },

    formatIntervalLabel(level) {
      const lv = Math.max(0, Math.min(EBB_INTERVALS.length - 1, Number(level) || 0));
      const ms = EBB_INTERVALS[lv];
      const hours = Math.round(ms / (60 * 60 * 1000));
      if (hours < 24) return `${hours}小时`;
      return `${Math.round(hours / 24)}天`;
    },

    getReviewForecast(days = 8, scope = 'current', nowOverride) {
      const now = Number(nowOverride) || Date.now();
      const nowDate = new Date(now);
      const todayMidnight = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
      const DAY_MS = 24 * 60 * 60 * 1000;
      const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

      // Build day buckets [0 .. days-1]
      const buckets = [];
      for (let i = 0; i < days; i++) {
        const startTs = todayMidnight + i * DAY_MS;
        const endTs = startTs + DAY_MS;
        const dObj = new Date(startTs);
        const mm = dObj.getMonth() + 1;
        const dd = dObj.getDate();
        const wd = weekdays[dObj.getDay()];
        let shortLabel = `${mm}/${dd}`;
        if (i === 0) shortLabel = '今天';
        else if (i === 1) shortLabel = '明天';
        else if (i === 2) shortLabel = '后天';
        buckets.push({
          dayIndex: i,
          shortLabel,
          dateLabel: `${mm}月${dd}日`,
          weekday: wd,
          startTs,
          endTs,
          count: 0,
          overdueCount: 0,
          words: []
        });
      }

      // Build word lookup map for meanings
      const meaningByWord = new Map();
      const sourceItems = this.getSourceItems(appState.filters.source);
      sourceItems.forEach(item => {
        const w = String(item.word || item.root || '').trim();
        if (w && !meaningByWord.has(w)) {
          meaningByWord.set(w, item.meaning || item.def || item.rootInfo || '');
        }
      });

      const candidates = scope === 'all'
        ? Object.keys(appState.progress || {}).map(w => ({ word: w }))
        : sourceItems;

      const seenWords = new Set();
      let totalLearning = 0;
      let overdueNow = 0;
      let beyondWindowCount = 0;
      const windowEnd = todayMidnight + days * DAY_MS;

      candidates.forEach(item => {
        const w = String(item.word || item.root || '').trim();
        if (!w || seenWords.has(w)) return;
        seenWords.add(w);

        const rec = appState.progress ? appState.progress[w] : null;
        if (isWordNewState(rec) || rec.status === 'mastered') return;

        totalLearning++;
        const dueTs = Number(rec.nextReviewTime || 0);
        const isOverdue = !dueTs || dueTs <= now;
        if (isOverdue) overdueNow++;

        let bucketIdx = -1;
        if (dueTs < buckets[0].endTs) {
          bucketIdx = 0;
        } else if (dueTs < windowEnd) {
          bucketIdx = Math.floor((dueTs - todayMidnight) / DAY_MS);
        } else {
          beyondWindowCount++;
          return;
        }

        if (bucketIdx >= 0 && bucketIdx < buckets.length) {
          let meaning = meaningByWord.get(w) || '';
          if (!meaning && typeof this.lookupWordDetails === 'function') {
            const detail = this.lookupWordDetails(w);
            if (detail && detail.def) meaning = detail.def;
          }
          const entry = {
            word: w,
            meaning,
            level: Number(rec.level) || 0,
            intervalLabel: this.formatIntervalLabel(rec.level),
            nextReviewTime: dueTs,
            isOverdue
          };
          buckets[bucketIdx].words.push(entry);
          buckets[bucketIdx].count++;
          if (isOverdue) buckets[bucketIdx].overdueCount++;
        }
      });

      // Sort words within each day: overdue first, then ascending nextReviewTime
      buckets.forEach(b => {
        b.words.sort((a, bWord) => (a.nextReviewTime || 0) - (bWord.nextReviewTime || 0));
      });

      return {
        scope,
        source: appState.filters.source,
        daysCount: days,
        totalLearning,
        overdueNow,
        beyondWindowCount,
        days: buckets
      };
    },

    openForecastModal(selectedDay = 0, scope = 'current') {
      this._forecastState = {
        selectedDay: Number(selectedDay) || 0,
        scope: scope === 'all' ? 'all' : 'current'
      };
      this.renderForecastModal();
      if (els.forecastModal) {
        els.forecastModal.style.display = 'flex';
        els.forecastModal.classList.add('is-open');
      }
    },

    closeForecastModal() {
      if (els.forecastModal) {
        els.forecastModal.classList.remove('is-open');
        els.forecastModal.style.display = 'none';
      }
    },

    renderForecastModal() {
      if (!els.forecastBody) return;
      const st = this._forecastState || { selectedDay: 0, scope: 'current' };
      const forecast = this.getReviewForecast(8, st.scope);
      const maxCount = Math.max(1, ...forecast.days.map(d => d.count));
      const total8Days = forecast.days.reduce((sum, d) => sum + d.count, 0);
      const selectedDay = Math.max(0, Math.min(forecast.days.length - 1, st.selectedDay));
      const curDay = forecast.days[selectedDay];

      const formatDueTime = (ts, isOverdue) => {
        if (!ts || isOverdue) return '已到期';
        const d = new Date(ts);
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
      };

      const barsHtml = forecast.days.map(d => {
        const pct = d.count === 0 ? 4 : Math.max(12, Math.round((d.count / maxCount) * 100));
        const isSelected = d.dayIndex === selectedDay;
        return `
          <button type="button" class="vocab-fc-day-col ${isSelected ? 'is-selected' : ''} ${d.count === 0 ? 'is-empty' : ''}" data-day-idx="${d.dayIndex}" title="${d.dateLabel} ${d.weekday}：${d.count} 词">
            <span class="fc-col-count">${d.count}</span>
            <span class="fc-col-track">
              <span class="fc-col-bar ${d.dayIndex === 0 && d.overdueCount > 0 ? 'has-overdue' : ''}" style="height:${pct}%"></span>
            </span>
            <span class="fc-col-label">${d.shortLabel}</span>
            <span class="fc-col-wd">${d.dayIndex <= 2 ? d.dateLabel : d.weekday}</span>
          </button>
        `;
      }).join('');

      let listHtml = '';
      if (!curDay || curDay.words.length === 0) {
        listHtml = `<div class="vocab-fc-empty">✨ ${curDay ? `${curDay.shortLabel}（${curDay.dateLabel}）` : '当日'} 暂无待复习单词</div>`;
      } else {
        listHtml = curDay.words.map(item => `
          <div class="vocab-fc-word-row">
            <div class="fc-word-main">
              <div class="fc-word-top">
                <span class="fc-word-text">${this.escapeHtml(item.word)}</span>
                <span class="fc-word-lv" title="当前记忆级别与复习间隔">Lv.${item.level} · ${item.intervalLabel}</span>
                <button type="button" class="fc-word-audio" data-speak-word="${this.escapeHtml(item.word)}" title="朗读发音">🔊</button>
              </div>
              <div class="fc-word-def">${this.escapeHtml(item.meaning || '暂无简明释义')}</div>
            </div>
            <div class="fc-word-time ${item.isOverdue ? 'is-due' : ''}">${formatDueTime(item.nextReviewTime, item.isOverdue)}</div>
          </div>
        `).join('');
      }

      const startReviewBtnHtml = (selectedDay === 0 && forecast.overdueNow > 0 && st.scope === 'current')
        ? `<button type="button" class="btn" id="vocabFcStartTodayReview" style="background:#047857;color:#fff;font-size:12px;padding:5px 12px;border-radius:999px;font-weight:700;border:none;cursor:pointer">🎯 立即复习到期 ${forecast.overdueNow} 词</button>`
        : '';

      els.forecastBody.innerHTML = `
        <div class="vocab-fc-top-summary">
          <div class="vocab-fc-scope-tabs">
            <button type="button" class="fc-scope-btn ${st.scope === 'current' ? 'active' : ''}" data-fc-scope="current">当前词书</button>
            <button type="button" class="fc-scope-btn ${st.scope === 'all' ? 'active' : ''}" data-fc-scope="all">全部记录</button>
          </div>
          <div class="vocab-fc-summary-text">未来8天共 <strong>${total8Days}</strong> 词${forecast.beyondWindowCount > 0 ? ` · 另有 ${forecast.beyondWindowCount} 词在8天后` : ''}</div>
        </div>

        <div class="vocab-fc-chart-grid">${barsHtml}</div>

        <div class="vocab-fc-day-header">
          <div class="fc-day-heading">
            <strong>${curDay.shortLabel}（${curDay.dateLabel} ${curDay.weekday}）</strong>
            <span>待复习 ${curDay.count} 词${curDay.dayIndex === 0 && curDay.overdueCount > 0 ? `（含当前已到期 ${curDay.overdueCount} 词）` : ''}</span>
          </div>
          ${startReviewBtnHtml}
        </div>

        <div class="vocab-fc-word-list">${listHtml}</div>
      `;

      els.forecastBody.querySelectorAll('.vocab-fc-day-col').forEach(btn => {
        btn.onclick = () => {
          this._forecastState.selectedDay = Number(btn.getAttribute('data-day-idx')) || 0;
          this.renderForecastModal();
        };
      });
      els.forecastBody.querySelectorAll('.fc-scope-btn').forEach(btn => {
        btn.onclick = () => {
          this._forecastState.scope = btn.getAttribute('data-fc-scope') === 'all' ? 'all' : 'current';
          this.renderForecastModal();
        };
      });
      els.forecastBody.querySelectorAll('.fc-word-audio').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const w = btn.getAttribute('data-speak-word');
          if (w) this.playWordAudio(w);
        };
      });
      const startTodayBtn = els.forecastBody.querySelector('#vocabFcStartTodayReview');
      if (startTodayBtn) {
        startTodayBtn.onclick = () => {
          this.closeForecastModal();
          this.toggleSettingsSheet(false);
          this.showStudyView('review');
        };
      }
    },

    pickRandomHomeWord() {
      const src = appState.filters.source;
      const bookmarked = (window.StorageModule && window.StorageModule.getVocabBook()) || [];
      let targetWord = null;
      let isFromBookmarks = false;

      if (bookmarked.length > 0) {
        const randIdx = Math.floor(Math.random() * bookmarked.length);
        targetWord = bookmarked[randIdx];
        isFromBookmarks = true;
      } else if (src === 'nanxiao_sushua' && window.NANXIAO_SUSHUA_VOCAB && window.NANXIAO_SUSHUA_VOCAB.length > 0) {
        const randIdx = Math.floor(Math.random() * window.NANXIAO_SUSHUA_VOCAB.length);
        targetWord = window.NANXIAO_SUSHUA_VOCAB[randIdx];
      } else if (src === 'en2_2020_2026_key' && window.EN2_2020_2026_KEY_VOCAB && window.EN2_2020_2026_KEY_VOCAB.length > 0) {
        const randIdx = Math.floor(Math.random() * window.EN2_2020_2026_KEY_VOCAB.length);
        targetWord = window.EN2_2020_2026_KEY_VOCAB[randIdx];
      } else if (src === 'en2_cet6' && window.EN2_CET6_VOCAB && window.EN2_CET6_VOCAB.length > 0) {
        const randIdx = Math.floor(Math.random() * window.EN2_CET6_VOCAB.length);
        targetWord = window.EN2_CET6_VOCAB[randIdx];
      } else if (src === 'yuque_sucheng' && window.YUQUE_SUCHENG_VOCAB && window.YUQUE_SUCHENG_VOCAB.length > 0) {
        const randIdx = Math.floor(Math.random() * window.YUQUE_SUCHENG_VOCAB.length);
        targetWord = window.YUQUE_SUCHENG_VOCAB[randIdx];
      } else if (appState.rawVocabData && appState.rawVocabData.length > 0) {
        const randIdx = Math.floor(Math.random() * appState.rawVocabData.length);
        targetWord = appState.rawVocabData[randIdx];
      }

      if (!targetWord) {
        targetWord = { word: 'Pastoral', meaning: 'adj. 田园的；乡村生活的；牧人的' };
      }

      const w = String(targetWord.word || targetWord.root || 'Pastoral');
      let meaning = targetWord.meaning || targetWord.def || '';
      if (!meaning && window.KAOYAN_VOCAB_DICT && window.KAOYAN_VOCAB_DICT[w.toLowerCase()]) {
        meaning = `${window.KAOYAN_VOCAB_DICT[w.toLowerCase()].pos || ''} ${window.KAOYAN_VOCAB_DICT[w.toLowerCase()].def || ''}`;
      }

      if (els.homeWord) els.homeWord.textContent = w;
      if (els.homeMeaning) els.homeMeaning.textContent = meaning || '暂无释义';
      if (els.homeWordTag) {
        els.homeWordTag.textContent = '';
        els.homeWordTag.style.display = 'none';
      }

      const phon = this.getWordPhonetic(w);
      const phonStr = phon.us || phon.uk || (window.KAOYAN_VOCAB_DICT && window.KAOYAN_VOCAB_DICT[w.toLowerCase()]?.phonetic) || '';
      if (els.homePhoneticText) {
        els.homePhoneticText.textContent = phonStr
          ? (phonStr.startsWith('/') ? phonStr : `/${phonStr}/`)
          : (w.toLowerCase() === 'pastoral' ? '/ˈpɑːstərəl/' : '点击发音');
      }

      this.currentHomeWord = w;
    },

    playWordAudio(word, onEnd) {
      if (!word) {
        if (typeof onEnd === 'function') onEnd();
        return;
      }
      const primaryWord = String(word).split('/')[0].trim();
      const cleanWord = primaryWord.replace(/[^a-zA-Z\s\-']/g, '');
      if (!cleanWord) {
        if (typeof onEnd === 'function') onEnd();
        return;
      }

      const seq = (this._audioSeq = (this._audioSeq || 0) + 1);
      if (this._autoAudioTimer) {
        clearTimeout(this._autoAudioTimer);
        this._autoAudioTimer = null;
      }

      if (els.momoPhoneticPill) els.momoPhoneticPill.classList.add('is-playing');

      let ended = false;
      const handleEnd = () => {
        if (ended) return;
        ended = true;
        if (seq === this._audioSeq && els.momoPhoneticPill) {
          els.momoPhoneticPill.classList.remove('is-playing');
        }
        if (seq === this._audioSeq && typeof onEnd === 'function') onEnd();
      };

      try {
        if (this._currentAudio) {
          try {
            this._currentAudio.onended = null;
            this._currentAudio.onerror = null;
            this._currentAudio.pause();
            this._currentAudio.currentTime = 0;
          } catch (e) {}
          this._currentAudio = null;
        }
        try {
          if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
            window.speechSynthesis.cancel();
          }
        } catch (e) {}

        // Online natural human pronunciation from Youdao audio API (type=2 US / type=1 UK)
        // Defaults to US American accent (type=2) per user request
        const isUS = appState.audioAccent !== 'uk';
        const type = isUS ? 2 : 1;
        const langCode = isUS ? 'en-US' : 'en-GB';
        const audioUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(cleanWord)}&type=${type}`;
        const audio = new Audio(audioUrl);
        this._currentAudio = audio;

        let settled = false;
        const fallbackToTTS = () => {
          if (settled || seq !== this._audioSeq) return;
          settled = true;
          audio.onended = null;
          audio.onerror = null;
          if (this._currentAudio === audio) this._currentAudio = null;
          this.speakText(cleanWord, langCode, handleEnd, seq);
        };

        audio.onended = () => {
          if (settled || seq !== this._audioSeq) return;
          settled = true;
          if (this._currentAudio === audio) this._currentAudio = null;
          handleEnd();
        };
        audio.onerror = fallbackToTTS;

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(fallbackToTTS);
        }
      } catch (err) {
        if (seq === this._audioSeq) {
          this.speakText(cleanWord, 'en-US', handleEnd, seq);
        }
      }
    },

    speakSentence(text, onEnd) {
      if (!text) {
        if (typeof onEnd === 'function') onEnd();
        return;
      }
      const clean = String(text).replace(/<[^>]+>/g, '').trim();
      this.speakText(clean, 'en-US', onEnd);
    },

    speakCurrentSentence() {
      if (!els.sentenceEn) return;
      const text = els.sentenceEn.textContent;
      if (!text) return;
      this.speakSentence(text);
    },

    speakWord(word) {
      this.playWordAudio(word);
    },

    playAudio() {
      if (appState.currentIndex >= appState.currentList.length) return;
      const item = appState.currentList[appState.currentIndex];
      const word = item.word || item.root;
      if (!word) return;

      this.playWordAudio(word);
    },

    speakText(text, lang, onEnd, seqOverride) {
      const seq = (typeof seqOverride === 'number') ? seqOverride : (this._audioSeq = (this._audioSeq || 0) + 1);
      if (typeof seqOverride !== 'number' && this._currentAudio) {
        try {
          this._currentAudio.onended = null;
          this._currentAudio.onerror = null;
          this._currentAudio.pause();
          this._currentAudio.currentTime = 0;
        } catch (e) {}
        this._currentAudio = null;
      }
      if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (seq === this._audioSeq && typeof onEnd === 'function') onEnd();
        return;
      }

      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        window.speechSynthesis.cancel();
      } catch (e) {}

      let ended = false;
      const done = () => {
        if (ended) return;
        ended = true;
        if (seq === this._audioSeq && typeof onEnd === 'function') onEnd();
      };

      try {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang || 'zh-CN';
        utter.rate = (lang && lang.startsWith('zh')) ? 1.0 : 0.92;

        const maxDuration = Math.max(2500, text.length * 350);
        const timer = setTimeout(done, maxDuration);

        utter.onend = () => {
          clearTimeout(timer);
          done();
        };
        utter.onerror = (e) => {
          clearTimeout(timer);
          console.warn('[TTS] Synthesis utterance error:', e);
          done();
        };

        window.speechSynthesis.speak(utter);
      } catch (err) {
        console.warn('[TTS] Synthesis speak threw error:', err);
        done();
      }
    },

    lookupWordDetails(word) {
      const w = String(word || '').trim();
      const wLow = w.toLowerCase();
      if (!wLow) return null;

      let def = '';
      let sentence = '';
      let year = '';
      let textId = '';

      if (typeof window !== 'undefined' && Array.isArray(window.NANXIAO_SUSHUA_VOCAB)) {
        const hit = window.NANXIAO_SUSHUA_VOCAB.find(item => item && item.word && item.word.toLowerCase() === wLow);
        if (hit) {
          def = hit.meaning || hit.def || '';
          sentence = hit.sentence || '';
          if (hit.provenance) {
            const ym = String(hit.provenance).match(/(\d{4})/);
            if (ym) year = ym[1];
          }
        }
      }

      if (!def && typeof window !== 'undefined' && Array.isArray(window.EN2_2020_2026_KEY_VOCAB)) {
        const hit = window.EN2_2020_2026_KEY_VOCAB.find(item => item && item.word && item.word.toLowerCase() === wLow);
        if (hit) {
          def = hit.meaning || hit.def || '';
          sentence = hit.sentence || '';
          if (hit.provenance) {
            const ym = String(hit.provenance).match(/(\d{4})/);
            if (ym) year = ym[1];
          }
        }
      }

      if (!def && typeof window !== 'undefined' && Array.isArray(window.EN2_CET6_VOCAB)) {
        const hit = window.EN2_CET6_VOCAB.find(item => item && item.word && item.word.toLowerCase() === wLow);
        if (hit) {
          def = hit.meaning || hit.def || '';
          sentence = hit.sentence || '';
          if (hit.provenance) {
            const ym = String(hit.provenance).match(/(\d{4})/);
            if (ym) year = ym[1];
          }
        }
      }

      if (!def && typeof window !== 'undefined' && window.KAOYAN_VOCAB_DICT && window.KAOYAN_VOCAB_DICT[wLow]) {
        const d = window.KAOYAN_VOCAB_DICT[wLow];
        def = typeof d === 'string' ? d : (d.def || d.meaning || '');
      }

      if ((!def || !sentence) && typeof window !== 'undefined' && Array.isArray(window.KAOYAN_VOCAB_BANK)) {
        for (const [bYear, bText, words] of window.KAOYAN_VOCAB_BANK) {
          const found = (words || []).find(([bw]) => String(bw || '').toLowerCase().trim() === wLow);
          if (found) {
            if (!def) def = String(found[1] || '');
            if (!year) year = String(bYear || '');
            if (!textId) textId = String(bText || '').replace(/\D/g, '') || String(bText || '');
            break;
          }
        }
      }

      if (!sentence && typeof window !== 'undefined' && window.KAOYAN_VOCAB_RELATIONS && window.KAOYAN_VOCAB_RELATIONS[wLow]) {
        const rel = window.KAOYAN_VOCAB_RELATIONS[wLow];
        if (rel.sentences && rel.sentences.length > 0) {
          sentence = rel.sentences[0].text || '';
          if (!year && rel.sentences[0].year) year = String(rel.sentences[0].year);
          if (!textId && rel.sentences[0].textId) textId = String(rel.sentences[0].textId);
        }
      }

      if (!def && !sentence) return null;
      return { def, sentence, year, textId };
    },

    exportStudyProgress(options = {}) {
      const readJson = (key, fallback) => {
        try {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
          return fallback;
        }
      };

      const progress = appState.isInitialized
        ? Object.assign({}, appState.progress)
        : readJson(STORAGE_KEY, {});
      const lastPosition = (appState.isInitialized && this.lastPosition)
        ? this.lastPosition
        : readJson(LAST_POSITION_KEY, null);
      const dailyLog = readJson(DAILY_LOG_KEY, null);
      const userNotes = this.loadUserNotes();
      const settings = readJson(SETTINGS_KEY, null);
      const includeVocabBook = options.includeVocabBook !== false;
      const vocabBook = (includeVocabBook && typeof window !== 'undefined' && window.StorageModule && window.StorageModule.getVocabBook)
        ? window.StorageModule.getVocabBook()
        : undefined;

      let masteredCount = 0;
      let learningCount = 0;
      const keys = Object.keys(progress);
      keys.forEach(k => {
        const rec = progress[k];
        if (!rec) return;
        if (rec.status === 'mastered') masteredCount++;
        else if (!isWordNewState(rec)) learningCount++;
      });

      return {
        type: 'kaoyan_vocab_progress',
        version: 1,
        exportedAt: new Date().toISOString(),
        summary: {
          totalTrackedWords: keys.length,
          masteredCount,
          learningCount,
          vocabBookCount: Array.isArray(vocabBook) ? vocabBook.length : 0,
          notesCount: Object.keys(userNotes).length
        },
        progress,
        lastPosition,
        dailyLog,
        userNotes,
        settings,
        vocabBook
      };
    },

    importStudyProgress(rawInput, options = {}) {
      const mode = options.mode === 'replace' ? 'replace' : 'merge';
      const includeVocabBook = options.includeVocabBook !== false;

      let parsed = rawInput;
      if (typeof rawInput === 'string') {
        const trimmed = rawInput.trim();
        if (!trimmed) {
          return { ok: false, message: '请输入或选择背诵进度备份文件。' };
        }
        try {
          parsed = JSON.parse(trimmed);
        } catch (e) {
          return { ok: false, message: '背诵进度内容不是有效的 JSON 格式，请检查后重试。' };
        }
      }

      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { ok: false, message: '未识别到有效的背诵进度数据格式。' };
      }

      if (parsed.type === 'kaoyan_vocab_book' && !parsed.progress) {
        return { ok: false, message: '这是「生词本」备份文件，请点击「导入生词本」进行导入。' };
      }

      let impProgress = null;
      if (parsed.progress && typeof parsed.progress === 'object' && !Array.isArray(parsed.progress)) {
        impProgress = parsed.progress;
      } else if (parsed.type !== 'kaoyan_vocab_progress') {
        // Support direct progress dictionary format { word: { status, level, ... } }
        const vals = Object.values(parsed);
        if (vals.length > 0 && vals.every(v => v && typeof v === 'object' && ('status' in v || 'level' in v || 'nextReviewTime' in v))) {
          impProgress = parsed;
        }
      } else {
        impProgress = {};
      }

      if (!impProgress) {
        return { ok: false, message: '备份文件中缺少背诵进度 (progress) 字段。' };
      }

      const readJson = (key, fallback) => {
        try {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
          return fallback;
        }
      };

      const pickBetterProgress = (localRec, impRec) => {
        if (!localRec) return impRec;
        if (!impRec) return localRec;
        const tImp = Number(impRec.lastReviewed || impRec.lastReviewTime || impRec.firstStudied || 0);
        const tLoc = Number(localRec.lastReviewed || localRec.lastReviewTime || localRec.firstStudied || 0);
        if (tImp > 0 && tLoc > 0 && tImp !== tLoc) {
          return tImp > tLoc ? impRec : localRec;
        }
        if (impRec.status === 'mastered' && localRec.status !== 'mastered') return impRec;
        if (localRec.status === 'mastered' && impRec.status !== 'mastered') return localRec;
        const lvImp = Number(impRec.level || 0);
        const lvLoc = Number(localRec.level || 0);
        if (lvImp !== lvLoc) return lvImp > lvLoc ? impRec : localRec;
        return Number(impRec.reviewCount || 0) >= Number(localRec.reviewCount || 0) ? impRec : localRec;
      };

      try {
        // 1. Progress map
        const localProgress = mode === 'replace'
          ? {}
          : (appState.isInitialized ? Object.assign({}, appState.progress) : readJson(STORAGE_KEY, {}));

        let addedWords = 0;
        let updatedWords = 0;
        Object.keys(impProgress).forEach(wordKey => {
          const impRec = impProgress[wordKey];
          if (!impRec || typeof impRec !== 'object') return;
          if (!localProgress[wordKey]) {
            localProgress[wordKey] = impRec;
            addedWords++;
          } else if (mode === 'replace') {
            localProgress[wordKey] = impRec;
            updatedWords++;
          } else {
            const winner = pickBetterProgress(localProgress[wordKey], impRec);
            if (winner === impRec) updatedWords++;
            localProgress[wordKey] = winner;
          }
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(localProgress));
        appState.progress = localProgress;

        // 2. Daily Log
        if (parsed.dailyLog && typeof parsed.dailyLog === 'object') {
          if (mode === 'replace') {
            const repLog = Object.assign({}, parsed.dailyLog);
            if (Array.isArray(repLog.newLearned) && Array.isArray(repLog.reviewed)) {
              const repNewSet = new Set(repLog.newLearned);
              repLog.reviewed = repLog.reviewed.filter(w => !repNewSet.has(w));
            }
            localStorage.setItem(DAILY_LOG_KEY, JSON.stringify(repLog));
          } else {
            const locLog = readJson(DAILY_LOG_KEY, { date: this.getTodayKey(), newLearned: [], reviewed: [], history: {} });
            const impLog = parsed.dailyLog;
            const mergedHist = Object.assign({}, locLog.history || {});
            if (impLog.history && typeof impLog.history === 'object') {
              Object.keys(impLog.history).forEach(d => {
                const ih = impLog.history[d] || {};
                const lh = mergedHist[d] || {};
                mergedHist[d] = {
                  newCount: Math.max(Number(lh.newCount || 0), Number(ih.newCount || 0)),
                  reviewCount: Math.max(Number(lh.reviewCount || 0), Number(ih.reviewCount || 0))
                };
              });
            }
            const today = this.getTodayKey();
            let finalLog = { date: today, newLearned: [], reviewed: [], history: mergedHist };
            const locNew = locLog.date === today && Array.isArray(locLog.newLearned) ? locLog.newLearned : [];
            const locRev = locLog.date === today && Array.isArray(locLog.reviewed) ? locLog.reviewed : [];
            const impNew = impLog.date === today && Array.isArray(impLog.newLearned) ? impLog.newLearned : [];
            const impRev = impLog.date === today && Array.isArray(impLog.reviewed) ? impLog.reviewed : [];
            finalLog.newLearned = Array.from(new Set([...locNew, ...impNew]));
            const mergedNewSet = new Set(finalLog.newLearned);
            finalLog.reviewed = Array.from(new Set([...locRev, ...impRev])).filter(w => !mergedNewSet.has(w));
            if (impLog.date && impLog.date !== today) {
              const prevH = finalLog.history[impLog.date] || {};
              finalLog.history[impLog.date] = {
                newCount: Math.max(Number(prevH.newCount || 0), Array.isArray(impLog.newLearned) ? impLog.newLearned.length : 0),
                reviewCount: Math.max(Number(prevH.reviewCount || 0), Array.isArray(impLog.reviewed) ? impLog.reviewed.length : 0)
              };
            }
            localStorage.setItem(DAILY_LOG_KEY, JSON.stringify(finalLog));
          }
        }

        // 3. User Notes
        let notesAdded = 0;
        if (parsed.userNotes && typeof parsed.userNotes === 'object') {
          const mergedNotes = mode === 'replace' ? {} : this.loadUserNotes();
          Object.keys(parsed.userNotes).forEach(k => {
            const val = String(parsed.userNotes[k] || '').trim();
            if (val) {
              if (!mergedNotes[k]) notesAdded++;
              mergedNotes[k] = val;
            }
          });
          this.saveUserNotes(mergedNotes);
        }

        // 4. Last Position
        if (parsed.lastPosition && typeof parsed.lastPosition === 'object') {
          if (mode === 'replace') {
            this.lastPosition = parsed.lastPosition;
            localStorage.setItem(LAST_POSITION_KEY, JSON.stringify(this.lastPosition));
          } else {
            const locPos = readJson(LAST_POSITION_KEY, null);
            const impPos = parsed.lastPosition;
            if (!locPos) {
              this.lastPosition = Object.assign({}, impPos, {
                state: (impPos.state === 'new' || impPos.state === 'due') ? 'all' : (impPos.state || 'all')
              });
            } else {
              const mergedSrcPos = Object.assign({}, impPos.sourcePositions || {}, locPos.sourcePositions || {});
              this.lastPosition = Object.assign({}, impPos, locPos, { sourcePositions: mergedSrcPos });
            }
            localStorage.setItem(LAST_POSITION_KEY, JSON.stringify(this.lastPosition));
          }
        }

        // 5. Settings
        if (parsed.settings && typeof parsed.settings === 'object') {
          const mergedCfg = mode === 'replace'
            ? parsed.settings
            : Object.assign({}, readJson(SETTINGS_KEY, {}), parsed.settings);
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(mergedCfg));
        }

        // 6. Optional Vocab Book Sync
        let vocabBookImported = 0;
        if (includeVocabBook && Array.isArray(parsed.vocabBook) && typeof window !== 'undefined' && window.StorageModule && window.StorageModule.importVocabBookData) {
          if (mode === 'replace' || parsed.vocabBook.length > 0) {
            const vbRes = window.StorageModule.importVocabBookData(parsed.vocabBook, { mode });
            if (vbRes && vbRes.ok) vocabBookImported = vbRes.added + vbRes.updated;
          }
        }

        // 7. Refresh In-Memory & UI State
        let masteredCount = 0;
        let learningCount = 0;
        const totalTracked = Object.keys(localProgress).length;
        Object.keys(localProgress).forEach(k => {
          const r = localProgress[k];
          if (r && r.status === 'mastered') masteredCount++;
          else if (r && !isWordNewState(r)) learningCount++;
        });

        if (appState.isInitialized) {
          const wasInStudy = appState.currentView === 'study';
          const activeStudyMode = appState.studyMode;
          const activeFilterState = appState.filters.state;
          const activeFilterSource = appState.filters.source;
          const activeFilterYear = appState.filters.year;
          const activeFilterText = appState.filters.text;
          const activeFilterSort = appState.filters.sort;
          const activeLearnSort = appState.learnSort;
          const activeReviewSort = appState.reviewSort;
          const activeYearBySrc = Object.assign({}, appState.yearFilterBySource || {});
          const activeWord = (wasInStudy && appState.currentList && appState.currentList[appState.currentIndex])
            ? (appState.currentList[appState.currentIndex].word || appState.currentList[appState.currentIndex].root)
            : null;

          this.loadSettings();
          this.loadProgress();

          if (wasInStudy && mode === 'merge') {
            appState.studyMode = activeStudyMode;
            appState.filters.state = activeFilterState;
            appState.filters.source = activeFilterSource;
            appState.filters.year = activeFilterYear;
            appState.filters.text = activeFilterText;
            appState.filters.sort = activeFilterSort;
            appState.learnSort = activeLearnSort;
            appState.reviewSort = activeReviewSort;
            appState.yearFilterBySource = activeYearBySrc;

            if (appState.isFlipped && activeWord) {
              // Do not flip back or rip away a revealed flashcard while the user is reading it
              this.populateDropdowns();
              this.updateStats();
              this.updateHomeView();
              this.applyButtonOrder();
            } else {
              this.targetResumeWord = activeWord || null;
              this.populateDropdowns();
              this.applyFiltersAndRender();
              this.updateStats();
              this.updateHomeView();
              this.applyButtonOrder();
              this.renderCurrentCard();
            }
          } else {
            if (!wasInStudy) {
              appState.filters.state = 'all';
            }
            this.populateDropdowns();
            this.applyFiltersAndRender();
            this.updateStats();
            this.updateHomeView();
            this.applyButtonOrder();
            if (appState.currentView === 'study') {
              this.renderCurrentCard();
            }
          }
        }

        return {
          ok: true,
          addedWords,
          updatedWords,
          totalTracked,
          masteredCount,
          learningCount,
          vocabBookImported,
          notesAdded
        };
      } catch (e) {
        return { ok: false, message: '导入背诵进度失败，可能是数据格式错误或存储空间不足。' };
      }
    },

    /* ======================================================================
       Pull-Down Quick Word Lookup Engine
       ====================================================================== */
    bindPullDownLookup() {
      if (this._pullLookupBound || typeof document === 'undefined') return;
      const container = document.getElementById('vocabSection');
      if (!container || typeof container.addEventListener !== 'function') return;
      this._pullLookupBound = true;

      const THRESHOLD_PX = 64;
      let startX = 0;
      let startY = 0;
      let lastDy = 0;
      let tracking = false;
      let pulling = false;
      let mouseTracking = false;

      const hasScrolledAncestor = (target) => {
        let node = target;
        while (node && node !== container && node !== document.body) {
          if (typeof node.scrollHeight === 'number' && typeof node.clientHeight === 'number' && node.scrollHeight > node.clientHeight + 2 && (node.scrollTop || 0) > 2) {
            return true;
          }
          node = node.parentElement;
        }
        return false;
      };

      const isBlockedContext = (target) => {
        if (!document.body || !document.body.classList || !document.body.classList.contains('mode-vocab')) return true;
        const modals = ['vocabQuickLookupModal', 'vocabFilterModal', 'vocabForecastModal', 'vocabCitationsModal', 'cloudSyncAccountModal', 'vocabSyncModal'];
        for (const id of modals) {
          const m = document.getElementById(id);
          if (!m) continue;
          if ((m.classList && (m.classList.contains('is-open') || m.classList.contains('show'))) || (id === 'vocabCitationsModal' && m.style && m.style.display && m.style.display !== 'none')) {
            return true;
          }
        }
        if (target && typeof target.closest === 'function') {
          if (target.closest('input, textarea, select, [contenteditable="true"], .vocab-lookup-overlay')) {
            return true;
          }
        }
        return hasScrolledAncestor(target);
      };

      const updatePullIndicator = (dy) => {
        const hint = els.pullLookupHint || document.getElementById('vocabPullLookupHint');
        const hintText = els.pullLookupHintText || document.getElementById('vocabPullLookupHintText');
        if (!hint) return;
        const clamped = Math.max(0, Math.min(84, dy * 0.58));
        const progress = Math.min(1, dy / THRESHOLD_PX);
        hint.classList.add('is-pulling');
        hint.classList.toggle('is-ready', dy >= THRESHOLD_PX);
        hint.style.transform = `translate(-50%, ${clamped.toFixed(1)}px)`;
        hint.style.opacity = String(Math.max(0.15, progress));
        if (hintText) {
          hintText.textContent = dy >= THRESHOLD_PX ? '松开立即查词' : '下拉查词';
        }
      };

      const resetPullIndicator = () => {
        const hint = els.pullLookupHint || document.getElementById('vocabPullLookupHint');
        if (hint) {
          hint.classList.remove('is-pulling', 'is-ready');
          hint.style.transform = '';
          hint.style.opacity = '';
        }
        const hintText = els.pullLookupHintText || document.getElementById('vocabPullLookupHintText');
        if (hintText) hintText.textContent = '下拉查词';
        tracking = false;
        pulling = false;
        mouseTracking = false;
        lastDy = 0;
      };

      container.addEventListener('touchstart', (e) => {
        if (!e.touches || e.touches.length !== 1) {
          resetPullIndicator();
          return;
        }
        if (isBlockedContext(e.target)) {
          tracking = false;
          return;
        }
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        lastDy = 0;
        tracking = true;
        pulling = false;
      }, { passive: true });

      container.addEventListener('touchmove', (e) => {
        if (!tracking || !e.touches || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - startX;
        const dy = e.touches[0].clientY - startY;
        if (!pulling) {
          if (dy < -8 || Math.abs(dx) > 22) {
            tracking = false;
            return;
          }
          if (dy > 14 && dy > Math.abs(dx) * 1.35) {
            if (hasScrolledAncestor(e.target)) {
              tracking = false;
              return;
            }
            pulling = true;
          }
        }
        if (pulling) {
          if (e.cancelable && typeof e.preventDefault === 'function') e.preventDefault();
          lastDy = Math.max(0, dy);
          updatePullIndicator(lastDy);
        }
      }, { passive: false });

      const finishTouch = () => {
        const shouldOpen = pulling && lastDy >= THRESHOLD_PX;
        resetPullIndicator();
        if (shouldOpen) this.openQuickLookup();
      };
      container.addEventListener('touchend', finishTouch, { passive: true });
      container.addEventListener('touchcancel', resetPullIndicator, { passive: true });

      // Desktop mouse drag fallback on non-text chrome zones
      container.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || isBlockedContext(e.target)) return;
        const zone = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('.vocab-home-frame, .vocab-momo-topbar, .vocab-momo-bottombar')
          : null;
        if (!zone || e.target.closest('button, a, input, select, textarea')) return;
        startX = e.clientX;
        startY = e.clientY;
        lastDy = 0;
        mouseTracking = true;
        pulling = false;
      });

      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('mousemove', (e) => {
          if (!mouseTracking) return;
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          if (!pulling && dy > 16 && dy > Math.abs(dx) * 1.4) {
            pulling = true;
          }
          if (pulling) {
            lastDy = Math.max(0, dy);
            updatePullIndicator(lastDy);
          }
        });
        window.addEventListener('mouseup', () => {
          if (!mouseTracking) return;
          const shouldOpen = pulling && lastDy >= THRESHOLD_PX;
          resetPullIndicator();
          if (shouldOpen) this.openQuickLookup();
        });
      }
    },

    getLookupLemmaCandidates(rawWord) {
      const base = String(rawWord || '').toLowerCase().trim().replace(/’/g, "'").replace(/'s$/, '').replace(/^[“"'(]+|[”"').,!?;:]+$/g, '');
      if (!base) return [];
      const out = [];
      const push = (w) => {
        if (w && !out.includes(w)) out.push(w);
      };
      push(base);

      const stripped = base.replace(/[^a-z-]/g, '');
      if (stripped && stripped !== base) push(stripped);

      if (base.endsWith('ies') && base.length > 4) push(base.slice(0, -3) + 'y');
      if (base.endsWith('ves') && base.length > 4) {
        push(base.slice(0, -3) + 'f');
        push(base.slice(0, -3) + 'fe');
      }
      if (base.endsWith('es') && base.length > 3) {
        push(base.slice(0, -2));
        push(base.slice(0, -1));
      }
      if (base.endsWith('s') && base.length > 2) push(base.slice(0, -1));
      if (base.endsWith('ied') && base.length > 4) push(base.slice(0, -3) + 'y');
      if (base.endsWith('ed') && base.length > 3) {
        push(base.slice(0, -2));
        push(base.slice(0, -1));
        if (base.length > 4 && base[base.length - 3] === base[base.length - 4]) push(base.slice(0, -3));
      }
      if (base.endsWith('ying') && base.length > 4) push(base.slice(0, -4) + 'y');
      if (base.endsWith('ing') && base.length > 4) {
        push(base.slice(0, -3));
        push(base.slice(0, -3) + 'e');
        if (base.length > 5 && base[base.length - 4] === base[base.length - 5]) push(base.slice(0, -4));
      }
      if (base.endsWith('ily') && base.length > 4) push(base.slice(0, -3) + 'y');
      if (base.endsWith('ally') && base.length > 5) push(base.slice(0, -4));
      if (base.endsWith('ly') && base.length > 3) push(base.slice(0, -2));
      if (base.endsWith('ier') && base.length > 4) push(base.slice(0, -3) + 'y');
      if (base.endsWith('er') && base.length > 3) {
        push(base.slice(0, -2));
        push(base.slice(0, -1));
      }
      if (base.endsWith('iest') && base.length > 5) push(base.slice(0, -4) + 'y');
      if (base.endsWith('est') && base.length > 4) {
        push(base.slice(0, -3));
        push(base.slice(0, -2));
      }

      const IRREGULAR = {
        bought: 'buy', brought: 'bring', built: 'build', caught: 'catch', chose: 'choose', chosen: 'choose',
        came: 'come', dealt: 'deal', dug: 'dig', drew: 'draw', drawn: 'draw', dreamt: 'dream',
        drank: 'drink', drunk: 'drink', drove: 'drive', driven: 'drive', ate: 'eat', eaten: 'eat',
        fell: 'fall', fallen: 'fall', fed: 'feed', felt: 'feel', fought: 'fight', found: 'find',
        fled: 'flee', flew: 'fly', flown: 'fly', forgot: 'forget', forgotten: 'forget', forgave: 'forgive',
        forgiven: 'forgive', froze: 'freeze', frozen: 'freeze', got: 'get', gotten: 'get', gave: 'give',
        given: 'give', went: 'go', gone: 'go', grew: 'grow', grown: 'grow', hung: 'hang',
        heard: 'hear', held: 'hold', hurt: 'hurt', kept: 'keep', knew: 'know', known: 'know',
        laid: 'lay', led: 'lead', left: 'leave', lent: 'lend', lost: 'lose',
        made: 'make', meant: 'mean', met: 'meet', paid: 'pay', ran: 'run',
        risen: 'rise', rose: 'rise', said: 'say', saw: 'see', seen: 'see', sold: 'sell',
        sent: 'send', shook: 'shake', shaken: 'shake', shot: 'shoot', showed: 'show',
        shown: 'show', sang: 'sing', sung: 'sing', sat: 'sit', slept: 'sleep',
        spoke: 'speak', spoken: 'speak', spent: 'spend', stood: 'stand', stole: 'steal', stolen: 'steal',
        struck: 'strike', stuck: 'stick', swore: 'swear', sworn: 'swear', swept: 'sweep', swam: 'swim',
        took: 'take', taken: 'take', taught: 'teach', tore: 'tear', torn: 'tear', told: 'tell',
        thought: 'think', threw: 'throw', thrown: 'throw', understood: 'understand', woke: 'wake', woken: 'wake',
        wore: 'wear', worn: 'wear', won: 'win', wrote: 'write', written: 'write',
        better: 'good', best: 'good', worse: 'bad', worst: 'bad', further: 'far', farthest: 'far',
        children: 'child', men: 'man', women: 'woman', people: 'person', feet: 'foot', teeth: 'tooth', mice: 'mouse'
      };
      if (IRREGULAR[base]) push(IRREGULAR[base]);
      if (base.includes('our')) push(base.replace(/our/g, 'or'));
      if (base.includes('ise')) push(base.replace(/ise/g, 'ize'));
      if (base.endsWith('re') && base.length > 3) push(base.slice(0, -2) + 'er');
      return out;
    },

    getLookupIndex() {
      const nanxiaoList = (typeof window !== 'undefined' && Array.isArray(window.NANXIAO_SUSHUA_VOCAB)) ? window.NANXIAO_SUSHUA_VOCAB : [];
      const en2KeyList = (typeof window !== 'undefined' && Array.isArray(window.EN2_2020_2026_KEY_VOCAB)) ? window.EN2_2020_2026_KEY_VOCAB : [];
      const en2List = (typeof window !== 'undefined' && Array.isArray(window.EN2_CET6_VOCAB)) ? window.EN2_CET6_VOCAB : [];
      const suchengList = (typeof window !== 'undefined' && Array.isArray(window.YUQUE_SUCHENG_VOCAB)) ? window.YUQUE_SUCHENG_VOCAB : [];
      const bankList = (typeof window !== 'undefined' && Array.isArray(window.KAOYAN_VOCAB_BANK)) ? window.KAOYAN_VOCAB_BANK : [];
      const dictObj = (typeof window !== 'undefined' && window.KAOYAN_VOCAB_DICT && typeof window.KAOYAN_VOCAB_DICT === 'object') ? window.KAOYAN_VOCAB_DICT : {};
      const sig = `${nanxiaoList.length}:${en2KeyList.length}:${en2List.length}:${suchengList.length}:${bankList.length}:${Object.keys(dictObj).length}`;

      if (this._lookupIndexCache && this._lookupIndexCache.sig === sig) {
        return this._lookupIndexCache;
      }

      const map = new Map();
      const upsert = (rawWord, patch) => {
        const displayWord = String(rawWord || '').trim();
        const key = displayWord.toLowerCase();
        if (!key) return;
        let entry = map.get(key);
        if (!entry) {
          entry = {
            key,
            word: displayWord,
            freq: 0,
            pos: '',
            meaning: '',
            dictDef: '',
            morphology: '',
            sentence: '',
            sentenceZh: '',
            provenance: '',
            sourceLabel: ''
          };
          map.set(key, entry);
        }
        if (patch.freq && patch.freq > entry.freq) entry.freq = patch.freq;
        if (patch.pos && !entry.pos) entry.pos = String(patch.pos).trim();
        if (patch.meaning && !entry.meaning) entry.meaning = String(patch.meaning).trim();
        if (patch.dictDef && !entry.dictDef) entry.dictDef = String(patch.dictDef).trim();
        if (patch.morphology && !entry.morphology) entry.morphology = String(patch.morphology).trim();
        if (patch.sentence && !entry.sentence) {
          entry.sentence = String(patch.sentence).trim();
          entry.sentenceZh = String(patch.sentenceZh || '').trim();
          entry.provenance = String(patch.provenance || '').trim();
        }
        if (patch.sourceLabel && !entry.sourceLabel) entry.sourceLabel = patch.sourceLabel;
      };

      const mergeWordbook = (list, sourceLabel) => {
        list.forEach(item => {
          if (!item || !item.word) return;
          const meaning = item.meaning || item.def || (Array.isArray(item.examUses) && item.examUses[0] ? item.examUses[0].def : '');
          const firstUse = Array.isArray(item.examUses) && item.examUses[0] ? item.examUses[0] : null;
          upsert(item.word, {
            freq: Number(item.freq) || 0,
            pos: item.pos || (firstUse ? firstUse.pos : ''),
            meaning,
            morphology: item.morphology || '',
            sentence: item.sentence || (firstUse ? firstUse.sentence : ''),
            sentenceZh: item.sentenceZh || (firstUse ? firstUse.sentenceZh : ''),
            provenance: item.provenance || (firstUse ? firstUse.source : ''),
            sourceLabel
          });
        });
      };

      mergeWordbook(en2KeyList, '2020-2026英二真题关键');
      mergeWordbook(nanxiaoList, '英语二高频速刷');
      mergeWordbook(en2List, '英二+六级');
      mergeWordbook(suchengList, '真题速成');

      bankList.forEach(block => {
        if (!Array.isArray(block) || block.length < 3 || !Array.isArray(block[2])) return;
        const prov = `${block[0]} · ${block[1]}`;
        block[2].forEach(pair => {
          if (!Array.isArray(pair) || !pair[0]) return;
          upsert(pair[0], {
            meaning: pair[1] || '',
            provenance: prov,
            sourceLabel: '真题精读词库'
          });
        });
      });

      Object.keys(dictObj).forEach(k => {
        const d = dictObj[k];
        if (!d) return;
        const defText = d.def || d.full || '';
        upsert(k, {
          pos: d.pos || '',
          dictDef: defText,
          meaning: defText,
          sourceLabel: '考研离线词典'
        });
      });

      const list = Array.from(map.values()).map(entry => {
        const primary = entry.meaning || entry.dictDef || '';
        const alt = (entry.dictDef && entry.dictDef !== primary) ? entry.dictDef : '';
        return {
          ...entry,
          meaning: primary,
          dictDef: alt,
          searchBlob: `${primary} ${alt}`.toLowerCase()
        };
      });

      const index = { sig, map, list };
      this._lookupIndexCache = index;
      return index;
    },

    searchLookupEntries(rawQuery, limit = 24) {
      const q = String(rawQuery || '').trim();
      if (!q) return { query: '', exactEntry: null, matchedFrom: '', items: [] };

      const qLower = q.toLowerCase();
      const idx = this.getLookupIndex();
      let exactEntry = idx.map.get(qLower) ? idx.list.find(x => x.key === qLower) : null;
      let matchedFrom = '';

      if (!exactEntry && /^[a-zA-Z'’-]+$/.test(q)) {
        const candidates = this.getLookupLemmaCandidates(q);
        for (const cand of candidates) {
          if (idx.map.has(cand)) {
            exactEntry = idx.list.find(x => x.key === cand) || null;
            if (exactEntry && cand !== qLower) matchedFrom = q;
            break;
          }
        }
      }

      const scored = [];
      const seen = new Set();
      if (exactEntry) {
        scored.push({ entry: exactEntry, matchedFrom, score: 10000 + (exactEntry.freq || 0) });
        seen.add(exactEntry.key);
      }

      const isAsciiQuery = /[a-zA-Z]/.test(qLower);
      for (const entry of idx.list) {
        if (seen.has(entry.key)) continue;
        let score = 0;
        if (isAsciiQuery && entry.key.startsWith(qLower)) {
          score = 5000 + (entry.freq || 0) * 5 - Math.min(200, entry.key.length * 4);
        } else if (isAsciiQuery && entry.key.includes(qLower)) {
          score = 2000 + (entry.freq || 0) * 3 - Math.min(200, entry.key.length * 3);
        } else if (entry.searchBlob && entry.searchBlob.includes(qLower)) {
          score = 1200 + (entry.freq || 0) * 3;
        }
        if (score > 0) {
          scored.push({ entry, matchedFrom: '', score });
          seen.add(entry.key);
        }
      }

      scored.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.entry.key.localeCompare(b.entry.key);
      });

      return {
        query: q,
        exactEntry,
        matchedFrom,
        items: scored.slice(0, limit)
      };
    },

    getLookupHistory() {
      try {
        const raw = localStorage.getItem(LOOKUP_HISTORY_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && x.trim()) : [];
      } catch (e) {
        return [];
      }
    },

    addLookupHistory(word) {
      const clean = String(word || '').trim();
      if (!clean) return;
      const list = this.getLookupHistory().filter(w => w.toLowerCase() !== clean.toLowerCase());
      list.unshift(clean);
      try {
        localStorage.setItem(LOOKUP_HISTORY_KEY, JSON.stringify(list.slice(0, 12)));
      } catch (e) {}
    },

    clearLookupHistory() {
      try {
        localStorage.removeItem(LOOKUP_HISTORY_KEY);
      } catch (e) {}
    },

    openQuickLookup(initialQuery) {
      if (rushState && rushState.isPlaying) {
        this.stopRushPlayback();
      }
      if (els.lookupModal) {
        if (els.lookupModal.classList) els.lookupModal.classList.add('is-open');
        if (typeof els.lookupModal.setAttribute === 'function') els.lookupModal.setAttribute('aria-hidden', 'false');
      }
      if (els.lookupInput) {
        if (typeof initialQuery === 'string') {
          els.lookupInput.value = initialQuery;
        }
        const curVal = els.lookupInput.value || '';
        if (els.lookupClearBtn) els.lookupClearBtn.style.display = curVal.trim() ? 'inline-flex' : 'none';
        this.renderLookupResults(curVal);
        setTimeout(() => {
          if (els.lookupInput && typeof els.lookupInput.focus === 'function') {
            els.lookupInput.focus();
            if (typeof els.lookupInput.select === 'function' && curVal) els.lookupInput.select();
          }
        }, 40);
      } else {
        this.renderLookupResults(initialQuery || '');
      }
    },

    closeQuickLookup() {
      if (!els.lookupModal) return;
      if (els.lookupModal.classList) els.lookupModal.classList.remove('is-open');
      if (typeof els.lookupModal.setAttribute === 'function') els.lookupModal.setAttribute('aria-hidden', 'true');
      if (els.lookupInput && typeof els.lookupInput.blur === 'function') {
        els.lookupInput.blur();
      }
    },

    renderLookupResults(rawQuery) {
      if (!els.lookupBody) return;
      const q = String(rawQuery || '').trim();
      if (!q) {
        const history = this.getLookupHistory();
        const historyHtml = history.length > 0 ? `
          <div class="vocab-lookup-history-head">
            <span>最近查词</span>
            <button type="button" class="vocab-lookup-clear-hist" data-lookup-action="clear-history">清空记录</button>
          </div>
          <div class="vocab-lookup-history-chips">
            ${history.map(w => `<button type="button" class="vocab-lookup-chip" data-lookup-action="history-word" data-word="${encodeURIComponent(w)}">${this.escapeHtml(w)}</button>`).join('')}
          </div>
        ` : '';
        els.lookupBody.innerHTML = `
          ${historyHtml}
          <div class="vocab-lookup-tip-card">
            <div class="lookup-tip-title">📖 离线考研双语查词</div>
            <div class="lookup-tip-desc">支持输入 <strong>英文单词（含过去式/复数/分词自动还原）</strong> 或 <strong>中文关键词</strong> 查释义、考频、词根与真题例句；也可在界面顶部随时向下滑动呼出。</div>
          </div>
        `;
        return;
      }

      const res = this.searchLookupEntries(q, 24);
      if (res.items.length === 0) {
        const safeQ = this.escapeHtml(q);
        const isAscii = /^[a-zA-Z][a-zA-Z\s'-]*$/.test(q);
        els.lookupBody.innerHTML = `
          <div class="vocab-lookup-empty">
            <div class="lookup-empty-title">本地词库暂未收录 “${safeQ}”</div>
            <div class="lookup-empty-actions">
              ${isAscii ? `<button type="button" class="vocab-lookup-action-btn" data-lookup-action="speak" data-word="${encodeURIComponent(q)}">🔊 试听发音</button>` : ''}
              ${isAscii ? `<button type="button" class="vocab-lookup-action-btn primary" data-lookup-action="online" data-word="${encodeURIComponent(q)}">🌐 在线英英词典查询</button>` : ''}
            </div>
            <div id="vocabLookupOnlineResult" class="vocab-lookup-online-box"></div>
          </div>
        `;
        return;
      }

      // If exact/lemmatized match exists and query looks like a finished word (>= 2 chars), show full hero card + related suggestions
      if (res.exactEntry && q.length >= 2 && /^[a-zA-Z'’-]+$/.test(q)) {
        const rest = res.items.slice(1, 9);
        const detailHtml = this.buildLookupDetailHtml(res.exactEntry, res.matchedFrom, false);
        const restHtml = rest.length > 0 ? `
          <div class="vocab-lookup-subhead">相关词汇 (${rest.length})</div>
          <div class="vocab-lookup-list">${rest.map(item => this.buildLookupRowHtml(item.entry)).join('')}</div>
        ` : '';
        els.lookupBody.innerHTML = `${detailHtml}${restHtml}`;
        return;
      }

      els.lookupBody.innerHTML = `
        <div class="vocab-lookup-subhead">匹配结果 (${res.items.length})</div>
        <div class="vocab-lookup-list">${res.items.map(item => this.buildLookupRowHtml(item.entry)).join('')}</div>
      `;
    },

    openLookupDetail(entry, matchedFrom, showBackBtn) {
      if (!els.lookupBody || !entry) return;
      this.addLookupHistory(entry.word);
      els.lookupBody.innerHTML = this.buildLookupDetailHtml(entry, matchedFrom, !!showBackBtn);
      els.lookupBody.scrollTop = 0;
    },

    buildLookupRowHtml(entry) {
      const freqBadge = entry.freq > 0 ? `<span class="lookup-row-freq">考频 ${entry.freq}次</span>` : '';
      return `
        <div class="vocab-lookup-item" data-lookup-action="select" data-word="${encodeURIComponent(entry.word)}">
          <div class="lookup-row-main">
            <div class="lookup-row-top">
              <span class="lookup-row-word">${this.escapeHtml(entry.word)}</span>
              ${freqBadge}
            </div>
            <div class="lookup-row-def">${this.escapeHtml(entry.meaning || entry.dictDef || '暂无释义')}</div>
          </div>
          <button type="button" class="lookup-row-speak" data-lookup-action="speak" data-word="${encodeURIComponent(entry.word)}" title="朗读发音">🔊</button>
        </div>
      `;
    },

    buildLookupDetailHtml(entry, matchedFrom, showBackBtn) {
      const word = entry.word;
      const wLow = word.toLowerCase();
      const ph = this.getWordPhonetic(word);
      const isUS = appState.audioAccent !== 'uk';
      const phStr = isUS ? (ph.us || ph.uk) : (ph.uk || ph.us);
      const accentTag = isUS ? '美' : '英';

      const rec = appState.progress ? (appState.progress[word] || appState.progress[wLow]) : null;
      let statusBadge = '<span class="lookup-badge is-new">未学</span>';
      if (rec) {
        if (rec.status === 'mastered') statusBadge = '<span class="lookup-badge is-mastered">已标熟</span>';
        else if ((Number(rec.level) || 0) > 0) statusBadge = `<span class="lookup-badge is-learning">熟悉度 Lv.${rec.level}</span>`;
        else statusBadge = '<span class="lookup-badge is-new">新学中</span>';
      }

      const freqBadge = entry.freq > 0 ? `<span class="lookup-badge is-freq">🔥 考频 ${entry.freq}次</span>` : '';
      const lemmaBadge = matchedFrom ? `<span class="lookup-badge is-lemma">词形还原自 ${this.escapeHtml(matchedFrom)}</span>` : '';

      const relData = (typeof window !== 'undefined' && window.KAOYAN_VOCAB_RELATIONS)
        ? (window.KAOYAN_VOCAB_RELATIONS[wLow] || window.KAOYAN_VOCAB_RELATIONS[word] || null)
        : null;
      const sentText = entry.sentence || (relData && Array.isArray(relData.sentences) && relData.sentences[0] ? relData.sentences[0].en : '');
      const sentZh = entry.sentenceZh || (relData && Array.isArray(relData.sentences) && relData.sentences[0] ? relData.sentences[0].zh : '');
      const phrases = (relData && Array.isArray(relData.phrases)) ? relData.phrases.slice(0, 3) : [];

      const isBookmarked = (typeof window !== 'undefined' && window.StorageModule && typeof window.StorageModule.isBookmarked === 'function')
        ? window.StorageModule.isBookmarked(word)
        : false;

      return `
        <div class="vocab-lookup-detail-card">
          ${showBackBtn ? `<button type="button" class="vocab-lookup-back-btn" data-lookup-action="back-list">‹ 返回搜索列表</button>` : ''}
          <div class="lookup-detail-head">
            <h2 class="lookup-detail-word">${this.escapeHtml(word)}</h2>
            <button type="button" class="lookup-detail-phonetic" data-lookup-action="speak" data-word="${encodeURIComponent(word)}" title="点击发音">
              <span>${accentTag} 🔊 ${this.escapeHtml(phStr || '点击发音')}</span>
            </button>
          </div>
          <div class="vocab-lookup-badges">${lemmaBadge}${freqBadge}${statusBadge}</div>
          <div class="vocab-lookup-meaning">${this.escapeHtml(entry.meaning || entry.dictDef || '暂无中文释义')}</div>
          ${entry.dictDef ? `<div class="vocab-lookup-alt-def">📚 简明词典：${this.escapeHtml(entry.dictDef)}</div>` : ''}
          ${entry.morphology ? `<div class="vocab-lookup-extra"><span>🧬 构词拆解：</span>${this.escapeHtml(entry.morphology)}</div>` : ''}
          ${sentText ? `
            <div class="vocab-lookup-sentence">
              <div class="lookup-sent-en">
                <span>${this.escapeHtml(sentText)}</span>
                <button type="button" class="lookup-row-speak" data-lookup-action="speak-sent" data-sent="${encodeURIComponent(sentText)}" title="朗读例句">🔊</button>
              </div>
              ${sentZh ? `<div class="lookup-sent-zh">${this.escapeHtml(sentZh)}</div>` : ''}
              ${entry.provenance ? `<div class="lookup-sent-prov">🏛️ ${this.escapeHtml(entry.provenance)}</div>` : ''}
            </div>
          ` : ''}
          ${phrases.length > 0 ? `
            <div class="vocab-lookup-phrases">
              ${phrases.map(p => `<div class="lookup-phrase-row"><strong>${this.escapeHtml(p.phrase || '')}</strong> <span>${this.escapeHtml(p.meaning || p.zh || '')}</span></div>`).join('')}
            </div>
          ` : ''}
          <div class="vocab-lookup-actions">
            <button type="button" class="vocab-lookup-action-btn" data-lookup-action="speak" data-word="${encodeURIComponent(word)}">🔊 发音</button>
            <button type="button" class="vocab-lookup-action-btn ${isBookmarked ? 'is-starred' : ''}" data-lookup-action="star" data-word="${encodeURIComponent(word)}">${isBookmarked ? '★ 已在生词本' : '☆ 加入生词本'}</button>
          </div>
        </div>
      `;
    },

    toggleLookupBookmark(word, btnEl) {
      if (!word || typeof window === 'undefined' || !window.StorageModule || typeof window.StorageModule.toggleBookmark !== 'function') return;
      const resSearch = this.searchLookupEntries(word, 1);
      const entry = resSearch.exactEntry || (resSearch.items[0] ? resSearch.items[0].entry : null);
      const def = entry ? (entry.meaning || entry.dictDef || '') : '';
      const sentence = entry ? (entry.sentence || '') : '';
      const res = window.StorageModule.toggleBookmark(word, def, sentence, '', entry ? (entry.provenance || '') : '');
      const added = !!(res && res.added);
      if (btnEl) {
        btnEl.textContent = added ? '★ 已在生词本' : '☆ 加入生词本';
        if (btnEl.classList) btnEl.classList.toggle('is-starred', added);
      }
      if (appState.currentList && appState.currentList[appState.currentIndex]) {
        const cur = appState.currentList[appState.currentIndex];
        const curWord = (cur.word || cur.root || '').toLowerCase();
        if (curWord === word.toLowerCase() && els.btnStar) {
          els.btnStar.textContent = added ? '★' : '☆';
          if (els.btnStar.classList) els.btnStar.classList.toggle('is-starred', added);
        }
      }
      if (appState.filters.source === 'bookmarked') {
        this.updateStats();
        this.updateHomeView();
      }
      this.showToast(added ? `⭐ 已加入生词本: ${word}` : `已移出生词本: ${word}`);
    },

    async fetchOnlineDictionary(word) {
      const box = typeof document !== 'undefined' ? document.getElementById('vocabLookupOnlineResult') : null;
      if (!box || !word) return;
      box.innerHTML = '<div class="lookup-online-status">正在查询在线英英词典...</div>';
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 6000) : null;
      try {
        const resp = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
          signal: controller ? controller.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (!resp.ok) throw new Error('Not found');
        const data = await resp.json();
        const item = Array.isArray(data) ? data[0] : null;
        if (!item || !Array.isArray(item.meanings)) throw new Error('Empty');
        const phonetic = item.phonetic || (Array.isArray(item.phonetics) && item.phonetics.find(p => p.text)?.text) || '';
        const meaningsHtml = item.meanings.slice(0, 3).map(m => {
          const defs = (m.definitions || []).slice(0, 2).map(d => `<li>${this.escapeHtml(d.definition || '')}</li>`).join('');
          return `<div class="lookup-online-pos"><strong>${this.escapeHtml(m.partOfSpeech || '')}</strong><ul>${defs}</ul></div>`;
        }).join('');
        box.innerHTML = `
          <div class="lookup-online-card">
            <div class="lookup-online-head"><strong>${this.escapeHtml(item.word || word)}</strong> ${phonetic ? `<span>${this.escapeHtml(phonetic)}</span>` : ''}</div>
            ${meaningsHtml}
          </div>
        `;
      } catch (e) {
        if (timer) clearTimeout(timer);
        box.innerHTML = '<div class="lookup-online-status is-err">暂未查到在线释义，请检查拼写或稍后再试。</div>';
      }
    },

    showToast(msg) {
      if (!els.toast) return;
      clearTimeout(toastTimer);
      els.toast.textContent = msg;
      els.toast.classList.add('is-visible');
      toastTimer = setTimeout(() => {
        els.toast.classList.remove('is-visible');
      }, 1800);
    }
  };
})();
