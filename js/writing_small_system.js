/**
 * ZY_English Small Essay Minimalist System Workspace
 * 写作宝典体系：南萧极简考研 · 小作文套路与语料（by Camellia）
 */
(function(window) {
  'use strict';

  const CORPUS_PICKS_KEY = 'ZY_SM_CORPUS_PICKS_V1';
  const CORPUS_COLUMNS = [
    { key: 'object', label: '[对象名称]' },
    { key: 'highlight', label: '[核心特色或具体亮点]' },
    { key: 'actions', label: '[两步具体做法：动作1 / 动作2]' },
    { key: 'benefit', label: '[通用好处]' }
  ];

  const WritingSmallSystemModule = {
    container: null,
    activeTab: 'sm_bookends', // 'sm_bookends' | 'sm_body' | 'sm_corpus' | 'sm_formal'
    corpusPreviewAll: false,
    corpusPicks: (function() {
      try {
        const raw = window.localStorage && window.localStorage.getItem(CORPUS_PICKS_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
      } catch (e) { return {}; }
    })(),
    examType: (function() {
      try {
        const s = window.localStorage && window.localStorage.getItem('ZY_SM_EXAM');
        return (s === 'en1' || s === 'en2') ? s : 'en2';
      } catch (e) { return 'en2'; }
    })(),
    editionFilter: (function() {
      try {
        const s = window.localStorage && window.localStorage.getItem('ZY_SM_EDITION');
        return (s === 'fast' || s === 'advanced' || s === 'both') ? s : 'both';
      } catch (e) { return 'both'; }
    })(),
    showAllCn: (function() {
      try {
        const s = window.localStorage && window.localStorage.getItem('ZY_SM_ALL_CN');
        return s === '1';
      } catch (e) { return false; }
    })(),
    hideCorpusEn: (function() {
      try {
        const s = window.localStorage && window.localStorage.getItem('ZY_SM_CORPUS_HIDE_EN');
        return s === '1';
      } catch (e) { return false; }
    })(),
    toggledCnKeys: new Set(),
    showFormalCn: (function() {
      try {
        const s = window.localStorage && window.localStorage.getItem('ZY_SM_FORMAL_CN');
        return s !== '0';
      } catch (e) { return true; }
    })(),

    getData() {
      return window.WRITING_SMALL_SYSTEM_DATA || {};
    },

    mount(containerEl) {
      this.container = containerEl;
      if (!this.container) return;
      if (window.AppState && (window.AppState.examType === 'en1' || window.AppState.examType === 'en2')) {
        try {
          if (!window.localStorage.getItem('ZY_SM_EXAM')) {
            this.examType = window.AppState.examType;
          }
        } catch (e) {}
      }
      this.render();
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
            return `<strong class="sm-r sm-copy-chip" data-copy="${content}" title="点击复制该语料">${content}</strong>`;
          }
          return `<strong class="sm-r">${content}</strong>`;
        }
        return content;
      });
      return rendered.replace(/\n/g, '<br>');
    },

    isCnOpen(key) {
      if (!key) return this.showAllCn;
      return this.showAllCn ? !this.toggledCnKeys.has(key) : this.toggledCnKeys.has(key);
    },

    toggleCnKey(key, triggerEl) {
      if (!key) return;
      if (this.toggledCnKeys.has(key)) {
        this.toggledCnKeys.delete(key);
      } else {
        this.toggledCnKeys.add(key);
      }
      const open = this.isCnOpen(key);
      if (triggerEl) {
        triggerEl.setAttribute('aria-expanded', open ? 'true' : 'false');
        triggerEl.classList.toggle('is-cn-open', open);
        const cnBox = triggerEl.querySelector('.sm-inline-cn');
        if (cnBox) {
          cnBox.hidden = !open;
        }
      }
    },

    renderInlineCnHtml(cnText, open) {
      if (!cnText) return '';
      return `<div class="sm-inline-cn" ${open ? '' : 'hidden'}>${this.escapeHtml(cnText).replace(/\n/g, '<br>')}</div>`;
    },

    renderTranslatableCell(key, enMarkup, cnText, extraClass, clickableRed) {
      if (!cnText) {
        return `<td class="${extraClass || ''}">${this.formatMarkup(enMarkup, clickableRed)}</td>`;
      }
      const open = this.isCnOpen(key);
      return `
        <td class="${extraClass || ''} sm-translatable-cell ${open ? 'is-cn-open' : ''}" data-cn-key="${this.escapeHtml(key)}" tabindex="0" role="button" aria-expanded="${open ? 'true' : 'false'}" title="点击句子展开/收起中文释义">
          <div class="sm-cell-en">${this.formatMarkup(enMarkup, clickableRed)}</div>
          ${this.renderInlineCnHtml(cnText, open)}
        </td>
      `;
    },

    copyText(text, btnEl) {
      const clean = this.stripMarkup(text);
      if (window.WritingModule && window.WritingModule.copyToClipboard) {
        window.WritingModule.copyToClipboard(clean, btnEl);
      }
    },

    setExamType(nextExam) {
      this.examType = nextExam === 'en1' ? 'en1' : 'en2';
      try { localStorage.setItem('ZY_SM_EXAM', this.examType); } catch (e) {}
      this.renderActiveTab();
    },

    setEditionFilter(nextEd) {
      this.editionFilter = (nextEd === 'fast' || nextEd === 'advanced') ? nextEd : 'both';
      try { localStorage.setItem('ZY_SM_EDITION', this.editionFilter); } catch (e) {}
      this.renderActiveTab();
    },

    saveCorpusPicks() {
      try {
        localStorage.setItem(CORPUS_PICKS_KEY, JSON.stringify(this.corpusPicks || {}));
      } catch (e) {}
    },

    getCorpusPresets() {
      return (this.getData().corpusPresets || []);
    },

    isCorpusPresetActive(presetId) {
      const preset = this.getCorpusPresets().find(p => p.id === presetId);
      if (!preset || !preset.picks) return false;
      const presetKeys = Object.keys(preset.picks);
      const currentKeys = Object.keys(this.corpusPicks || {}).filter(
        k => Array.isArray(this.corpusPicks[k]) && this.corpusPicks[k].length > 0
      );
      if (presetKeys.length !== currentKeys.length) return false;
      return presetKeys.every(k => {
        const a = preset.picks[k] || [];
        const b = this.corpusPicks[k] || [];
        return a.length === b.length && a.every((v, i) => v === b[i]);
      });
    },

    applyCorpusPreset(presetId) {
      const preset = this.getCorpusPresets().find(p => p.id === presetId);
      if (!preset || !preset.picks) return;
      const next = {};
      Object.keys(preset.picks).forEach(k => {
        next[k] = preset.picks[k].slice();
      });
      this.corpusPicks = next;
      this.corpusPreviewAll = false;
      this.saveCorpusPicks();
      this.refreshCorpusHost();
      if (typeof window.showToast === 'function') {
        window.showToast(`已套用「${preset.label}」`);
      }
    },

    parseCorpusCellOptions(rawStr) {
      const out = [];
      if (!rawStr || String(rawStr).trim() === '无') return out;
      const lines = String(rawStr).split(/\n+/);
      for (const rawLine of lines) {
        let line = rawLine.trim().replace(/^[／/]\s*/, '');
        if (!line.includes('{r:')) continue;
        let step = '';
        const stepM = line.match(/^([①②])\s*/);
        if (stepM) {
          step = stepM[1];
          line = line.slice(stepM[0].length);
        }
        let lineTag = '';
        const leadTagM = line.match(/^（([^（）:：]+)[:：]/);
        if (leadTagM) {
          lineTag = leadTagM[1];
        }
        const re = /\{r:([^}]+)\}(（[^（）]+）)?/g;
        let m;
        while ((m = re.exec(line)) !== null) {
          const inner = m[1].trim();
          const tailNote = m[2] || '';
          const safe = inner.replace('short play / sharing session', 'short play __SLASH__ sharing session');
          const parts = safe.split(/\s+\/\s+/).map(s => s.replace('__SLASH__', '/').trim()).filter(Boolean);
          for (const en of parts) {
            const note = tailNote || (lineTag ? `（${lineTag}）` : '');
            out.push({ en, step, note });
          }
        }
      }
      return out;
    },

    getPickedCorpusOptions(storyKey, colKey, allOpts) {
      const cellKey = `${storyKey}:${colKey}`;
      const saved = this.corpusPicks && this.corpusPicks[cellKey];
      if (!Array.isArray(saved) || !saved.length) return [];
      const savedSet = new Set(saved);
      return allOpts.filter(o => savedSet.has(o.en));
    },

    toggleCorpusPick(storyKey, colKey, enStr, allOpts) {
      const cellKey = `${storyKey}:${colKey}`;
      const current = this.getPickedCorpusOptions(storyKey, colKey, allOpts).map(o => o.en);
      const nextSet = new Set(current);
      if (nextSet.has(enStr)) nextSet.delete(enStr);
      else nextSet.add(enStr);

      if (nextSet.size === 0 || nextSet.size >= allOpts.length) {
        delete this.corpusPicks[cellKey];
      } else {
        this.corpusPicks[cellKey] = allOpts.filter(o => nextSet.has(o.en)).map(o => o.en);
      }
      this.corpusPreviewAll = false;
      this.saveCorpusPicks();
    },

    renderCorpusCellHtml(storyKey, colKey, rawStr, cnStr) {
      const cnKey = `cp_${storyKey}_${colKey}`;
      const hasCn = Boolean(cnStr);
      const open = hasCn && this.isCnOpen(cnKey);
      const allOpts = this.parseCorpusCellOptions(rawStr);
      const phraseCnMap = (this.getData().storylinePhraseCn || {});
      const picked = this.getPickedCorpusOptions(storyKey, colKey, allOpts);
      const isFiltered = picked.length > 0 && picked.length < allOpts.length;
      const showPickedView = isFiltered && !this.corpusPreviewAll;

      if (this.hideCorpusEn && allOpts.length > 0) {
        const itemsToShow = showPickedView ? picked : allOpts;
        const btnLabel = isFiltered ? `已挑 ${picked.length}/${allOpts.length} · 调整` : '挑选';
        const isPromptExample = storyKey === 'routine' && colKey === 'object';
        return `
          <td class="sm-en-cell sm-corpus-cell ${showPickedView ? 'sm-cell-customized' : ''} sm-dictation-cell">
            <div class="sm-cell-body">
              ${isPromptExample ? '<div class="sm-picked-note" style="margin-bottom:4px">无（直接用题干日常事项，示例）：</div>' : ''}
              <div class="sm-dictation-list">
                ${itemsToShow.map(o => {
                  const zh = phraseCnMap[o.en] || o.en;
                  const cleanNote = o.note ? o.note.replace(/[（）]/g, '') : '';
                  const extraNote = (o.note && cleanNote && !zh.includes(cleanNote)) ? ` ${o.note}` : '';
                  return `
                    <div class="sm-dictation-item">
                      <div class="sm-dictation-zh-line" title="点击中文核对／收起英文">
                        ${o.step ? `<span class="sm-picked-step">${this.escapeHtml(o.step)}</span>` : ''}
                        <span class="sm-dictation-zh">${this.escapeHtml(zh)}</span>
                        ${extraNote ? `<span class="sm-picked-note">${this.escapeHtml(extraNote)}</span>` : ''}
                      </div>
                      <div class="sm-dictation-en-line">
                        <span class="sm-dictation-peek">点击中文核对英文</span>
                        <strong class="sm-r sm-copy-chip sm-dictation-en" data-copy="${this.escapeHtml(o.en)}" title="点击复制该英文词块">${this.escapeHtml(o.en)}</strong>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
            ${allOpts.length > 1 ? `
              <div class="sm-cell-actions">
                <button type="button" class="sm-pick-btn ${isFiltered ? 'is-picked' : ''}" data-story="${this.escapeHtml(storyKey)}" data-col="${this.escapeHtml(colKey)}" title="挑选 1–2 个最顺手的表达持久显示">${btnLabel}</button>
              </div>
            ` : ''}
          </td>
        `;
      }

      if (allOpts.length <= 1) {
        return this.renderTranslatableCell(cnKey, rawStr, cnStr, 'sm-en-cell', true);
      }

      const bodyHtml = showPickedView
        ? `<div class="sm-picked-list">
            ${picked.map(o => `
              <div class="sm-picked-item">
                ${o.step ? `<span class="sm-picked-step">${this.escapeHtml(o.step)}</span>` : ''}
                <strong class="sm-r sm-copy-chip" data-copy="${this.escapeHtml(o.en)}" title="点击复制该语料并展开/收起中文释义">${this.escapeHtml(o.en)}</strong>
                ${o.note ? `<span class="sm-picked-note">${this.escapeHtml(o.note)}</span>` : ''}
              </div>
            `).join('')}
          </div>`
        : this.formatMarkup(rawStr, true);

      let displayCnStr = cnStr;
      if (showPickedView && hasCn) {
        const pickedCn = picked.map(o => {
          const zh = phraseCnMap[o.en];
          if (!zh) return '';
          const prefix = o.step ? `${o.step} ` : '';
          const cleanNote = o.note ? o.note.replace(/[（）]/g, '') : '';
          const suffix = (o.note && cleanNote && !zh.includes(cleanNote)) ? ` ${o.note}` : '';
          return `${prefix}${zh}${suffix}`;
        }).filter(Boolean).join('\n');
        if (pickedCn) displayCnStr = pickedCn;
      }

      const btnLabel = isFiltered ? `已挑 ${picked.length}/${allOpts.length} · 调整` : '挑选';
      return `
        <td class="sm-en-cell sm-corpus-cell ${showPickedView ? 'sm-cell-customized' : ''} ${hasCn ? 'sm-translatable-cell' : ''} ${open ? 'is-cn-open' : ''}" ${hasCn ? `data-cn-key="${this.escapeHtml(cnKey)}" tabindex="0" role="button" aria-expanded="${open ? 'true' : 'false'}" title="点击展开/收起中文释义"` : ''}>
          <div class="sm-cell-body">${bodyHtml}</div>
          ${hasCn ? this.renderInlineCnHtml(displayCnStr, open) : ''}
          <div class="sm-cell-actions">
            <button type="button" class="sm-pick-btn ${isFiltered ? 'is-picked' : ''}" data-story="${this.escapeHtml(storyKey)}" data-col="${this.escapeHtml(colKey)}" title="挑选 1–2 个最顺手的表达持久显示">${btnLabel}</button>
          </div>
        </td>
      `;
    },

    render() {
      if (!this.container) return;
      this.container.innerHTML = `
        <nav class="writing-nav-tabs sm-nav-tabs" role="tablist" aria-label="小作文套路与语料导航">
          <button class="writing-tab-btn sm-tab-btn ${this.activeTab === 'sm_bookends' ? 'active' : ''}" data-smtab="sm_bookends" role="tab">2.1 首尾段与格式</button>
          <button class="writing-tab-btn sm-tab-btn ${this.activeTab === 'sm_body' ? 'active' : ''}" data-smtab="sm_body" role="tab">2.2 第二段四大套路</button>
          <button class="writing-tab-btn sm-tab-btn ${this.activeTab === 'sm_corpus' ? 'active' : ''}" data-smtab="sm_corpus" role="tab">6条故事线万能语料</button>
          <button class="writing-tab-btn sm-tab-btn ${this.activeTab === 'sm_formal' ? 'active' : ''}" data-smtab="sm_formal" role="tab">告示·公文·纪要（选背）</button>
        </nav>
        <div class="writing-tab-panel active" id="smPanelHost" role="tabpanel"></div>
      `;

      this.container.querySelectorAll('.sm-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this.activeTab = btn.dataset.smtab;
          this.container.querySelectorAll('.sm-tab-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.smtab === this.activeTab);
          });
          this.renderActiveTab();
          const host = this.container.querySelector('#smPanelHost');
          if (host) host.scrollTop = 0;
        });
      });

      this.renderActiveTab();
    },

    renderLegendBox(legend, showClickHint) {
      const l = legend || {
        k: '固定句架（含称呼与落款）',
        b: '功能词块或句内 / 可选项',
        r: '结合题干或语料填入的具体事项'
      };
      return `
        <div class="sm-legend-bar">
          <span class="sm-legend-title">颜色说明：</span>
          <span><strong class="sm-k">黑色加粗</strong> 为${this.escapeHtml(l.k)}</span>
          <span class="sm-legend-sep">·</span>
          <span><strong class="sm-b">蓝色加粗</strong> 为${this.escapeHtml(l.b)}</span>
          <span class="sm-legend-sep">·</span>
          <span><strong class="sm-r">红色加粗</strong> 为${this.escapeHtml(l.r)}</span>
          ${showClickHint ? '<span class="sm-click-hint">（点击任意英文句子即可展开／收起中文释义）</span>' : ''}
        </div>
      `;
    },

    renderExampleBlocks(examples, keyPrefix) {
      if (!examples) return '';
      const blocks = [];
      if (this.editionFilter !== 'advanced' && examples.fast) {
        blocks.push({ key: 'fast', ...examples.fast });
      }
      if (this.editionFilter !== 'fast' && examples.advanced) {
        blocks.push({ key: 'advanced', ...examples.advanced });
      }
      return blocks.map(b => {
        const cnKey = `${keyPrefix}_ex_${b.key}`;
        const hasCn = Boolean(b.cn);
        const open = hasCn && this.isCnOpen(cnKey);
        return `
          <div class="sm-example-box">
            <div class="sm-example-head">
              <span class="sm-example-label">${this.escapeHtml(b.label)}</span>
              <button type="button" class="paper-text-btn sm-copy-btn" data-copy="${this.escapeHtml(this.stripMarkup(b.text))}">复制示例</button>
            </div>
            <div class="sm-example-body ${hasCn ? 'sm-translatable-body' : ''} ${open ? 'is-cn-open' : ''}" ${hasCn ? `data-cn-key="${this.escapeHtml(cnKey)}" tabindex="0" role="button" aria-expanded="${open ? 'true' : 'false'}" title="点击句子展开/收起中文释义"` : ''}>
              <div class="sm-cell-en">${this.formatMarkup(b.text)}</div>
              ${hasCn ? this.renderInlineCnHtml(b.cn, open) : ''}
            </div>
          </div>
        `;
      }).join('');
    },

    renderToolbar({ showExamToggle = false, showEditionToggle = false, showAllCnToggle = false, showHideEnToggle = false, showCnToggle = false } = {}) {
      const year = (window.WritingModule && window.WritingModule.selectedExamYear) || 2025;
      return `
        <div class="writing-inline-bar">
          <div class="filter-group" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            ${showExamToggle ? `
              <div class="filter-group">
                <button type="button" class="filter-btn sm-exam-btn ${this.examType === 'en2' ? 'active' : ''}" data-exam="en2">英语二</button>
                <button type="button" class="filter-btn sm-exam-btn ${this.examType === 'en1' ? 'active' : ''}" data-exam="en1">英语一</button>
              </div>
            ` : ''}
            ${showEditionToggle ? `
              <div class="filter-group">
                <button type="button" class="filter-btn sm-edition-btn ${this.editionFilter === 'both' ? 'active' : ''}" data-edition="both">速通 + 进阶对比</button>
                <button type="button" class="filter-btn sm-edition-btn ${this.editionFilter === 'fast' ? 'active' : ''}" data-edition="fast">仅看速通版</button>
                <button type="button" class="filter-btn sm-edition-btn ${this.editionFilter === 'advanced' ? 'active' : ''}" data-edition="advanced">仅看进阶版</button>
              </div>
            ` : ''}
            ${showAllCnToggle && !(showHideEnToggle && this.hideCorpusEn) ? `
              <label class="w-switch-label" title="默认点击单句展开中文释义，开启后显示全部中文">
                <input type="checkbox" class="w-switch-input" id="smAllCnToggle" ${this.showAllCn ? 'checked' : ''}>
                <span class="w-switch-track"><span class="w-switch-thumb"></span></span>
                <span>全部译文</span>
              </label>
            ` : ''}
            ${showHideEnToggle ? `
              <label class="w-switch-label" title="隐藏英文词块，看中文提示练习默写（点击单条中文可核对英文）">
                <input type="checkbox" class="w-switch-input" id="smCorpusHideEnToggle" ${this.hideCorpusEn ? 'checked' : ''}>
                <span class="w-switch-track"><span class="w-switch-thumb"></span></span>
                <span>隐藏英文</span>
              </label>
            ` : ''}
            ${showCnToggle ? `
              <label class="w-switch-label">
                <input type="checkbox" class="w-switch-input" id="smFormalCnToggle" ${this.showFormalCn ? 'checked' : ''}>
                <span class="w-switch-track"><span class="w-switch-thumb"></span></span>
                <span>参考译文</span>
              </label>
            ` : ''}
          </div>
          <div class="filter-group" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="sm-attr-badge">${this.escapeHtml(this.getData().attribution || 'by Camellia, 南萧极简考研团队')}</span>
            <button type="button" class="paper-text-btn sm-jump-taoxie" data-year="${year}" title="前往英二小作文交互式逐句套写（进阶版 / 速通版）">✨ 进入小作文套写</button>
          </div>
        </div>
      `;
    },

    renderActiveTab() {
      const host = this.container && this.container.querySelector('#smPanelHost');
      if (!host) return;

      if (this.activeTab === 'sm_bookends') {
        this.renderBookends(host);
      } else if (this.activeTab === 'sm_body') {
        this.renderBody(host);
      } else if (this.activeTab === 'sm_corpus') {
        this.renderCorpus(host);
      } else if (this.activeTab === 'sm_formal') {
        this.renderFormal(host);
      }

      this.bindPanelEvents(host);
    },

    renderBookends(host) {
      const data = this.getData().bookends;
      if (!data) return;
      const showFast = this.editionFilter !== 'advanced';
      const showAdv = this.editionFilter !== 'fast';

      host.innerHTML = `
        ${this.renderToolbar({ showEditionToggle: true, showAllCnToggle: true })}

        <div class="paper-sheet">
          <div class="paper-toolbar">
            <div class="paper-toolbar-left">
              <strong>${this.escapeHtml(data.title)}</strong>
            </div>
          </div>
          <div class="paper-section">
            <div class="paper-note-text" style="margin-top:0">${this.escapeHtml(data.intro)}</div>
            ${this.renderLegendBox(data.legend, true)}
          </div>
        </div>

        <div class="paper-sheet">
          <div class="paper-toolbar">
            <div class="paper-toolbar-left">
              <strong>一、称呼与落款格式（英一／英二通用）</strong>
            </div>
          </div>
          <div class="clean-table-wrap">
            <table class="clean-table sm-table">
              <thead>
                <tr>
                  <th style="width:170px">收信人对象</th>
                  <th style="width:270px">顶格称呼写法</th>
                  <th style="width:155px">结尾落款</th>
                  <th>注意事项</th>
                </tr>
              </thead>
              <tbody>
                ${data.salutations.map((row, idx) => `
                  <tr>
                    <td><strong>${this.escapeHtml(row.target)}</strong></td>
                    ${this.renderTranslatableCell(`bk_sal_${idx}`, row.salutation, row.salutationCn, 'sm-en-cell')}
                    ${this.renderTranslatableCell(`bk_cls_${idx}`, row.closing, row.closingCn, 'sm-en-cell')}
                    <td>${this.formatMarkup(row.notes)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="paper-sheet">
          <div class="paper-toolbar">
            <div class="paper-toolbar-left">
              <strong>二、第一段（首段）模板与常用目的词块</strong>
            </div>
          </div>
          <div class="paper-section">
            <div class="paper-section-head">
              <span class="paper-section-title">1. 首段句式模板</span>
            </div>
            ${this.renderExampleBlocks(data.p1.examples, 'bk_p1')}
          </div>
          <div class="clean-table-wrap">
            <table class="clean-table sm-table">
              <thead>
                <tr>
                  <th style="width:165px">开篇情境</th>
                  ${showFast ? '<th>速通版（固定1句）</th>' : ''}
                  ${showAdv ? '<th>进阶版（1—2句）</th>' : ''}
                  <th style="width:240px">注意事项</th>
                </tr>
              </thead>
              <tbody>
                ${data.p1.patterns.map((row, idx) => `
                  <tr>
                    <td>
                      <strong>${this.escapeHtml(row.scene)}</strong>
                      ${row.sceneSub ? `<div class="sm-sub-note">${this.escapeHtml(row.sceneSub)}</div>` : ''}
                    </td>
                    ${showFast ? this.renderTranslatableCell(`bk_p1_f_${idx}`, row.fast, row.fastCn, 'sm-en-cell') : ''}
                    ${showAdv ? this.renderTranslatableCell(`bk_p1_a_${idx}`, row.advanced, row.advancedCn, 'sm-en-cell') : ''}
                    <td>${this.formatMarkup(row.notes)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <div class="paper-section" style="border-top:1px solid var(--w-line)">
            <div class="paper-section-head">
              <span class="paper-section-title">2. 首段常用 [目的词块] 表（双任务用 and 连接）</span>
            </div>
          </div>
          <div class="clean-table-wrap">
            <table class="clean-table sm-table">
              <thead>
                <tr>
                  <th style="width:170px">写信目的</th>
                  <th>填入首段的「蓝色目的词块 ＋ 红色题干事项」</th>
                  <th style="width:260px">注意事项</th>
                </tr>
              </thead>
              <tbody>
                ${data.p1.purposeChunks.map((row, idx) => `
                  <tr>
                    <td><strong>${this.escapeHtml(row.purpose)}</strong></td>
                    ${this.renderTranslatableCell(`bk_chunk_${idx}`, row.expr, row.exprCn, 'sm-en-cell')}
                    <td>${this.formatMarkup(row.notes)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="paper-sheet">
          <div class="paper-toolbar">
            <div class="paper-toolbar-left">
              <strong>三、第三段（尾段）模板</strong>
            </div>
          </div>
          <div class="paper-section">
            <div class="paper-note-text" style="margin-top:0;margin-bottom:10px">${this.escapeHtml(data.p3.intro)}</div>
            ${this.renderExampleBlocks(data.p3.examples, 'bk_p3')}
          </div>
          <div class="clean-table-wrap">
            <table class="clean-table sm-table">
              <thead>
                <tr>
                  <th style="width:170px">收尾情境</th>
                  ${showFast ? '<th>速通版（固定2句）</th>' : ''}
                  ${showAdv ? '<th>进阶版（按情境选1行，固定2句）</th>' : ''}
                  <th style="width:250px">注意事项</th>
                </tr>
              </thead>
              <tbody>
                ${data.p3.rows.map((row, idx) => `
                  <tr>
                    <td>
                      <strong>${this.escapeHtml(row.scene)}</strong>
                      ${row.sceneSub ? `<div class="sm-sub-note">${this.escapeHtml(row.sceneSub)}</div>` : ''}
                    </td>
                    ${showFast ? this.renderTranslatableCell(`bk_p3_f_${idx}`, row.fast, row.fastCn, row.isFastSame ? 'sm-muted-cell' : 'sm-en-cell') : ''}
                    ${showAdv ? this.renderTranslatableCell(`bk_p3_a_${idx}`, row.advanced, row.advancedCn, 'sm-en-cell') : ''}
                    <td>${this.formatMarkup(row.notes)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    renderBody(host) {
      const bodyData = (this.getData().bodyByExam || {})[this.examType];
      if (!bodyData) return;
      const showFast = this.editionFilter !== 'advanced';
      const showAdv = this.editionFilter !== 'fast';

      host.innerHTML = `
        ${this.renderToolbar({ showExamToggle: true, showEditionToggle: true, showAllCnToggle: true })}

        <div class="paper-sheet">
          <div class="paper-toolbar">
            <div class="paper-toolbar-left">
              <strong>${this.escapeHtml(bodyData.title)}</strong>
            </div>
          </div>
          <div class="paper-section">
            <div class="paper-note-text" style="margin-top:0">${this.escapeHtml(bodyData.intro)}</div>
            ${this.renderLegendBox({
              k: '固定句架',
              b: '句内 / 可选项、速通版固定收尾句或进阶版分支句',
              r: '填入的语料内容'
            }, true)}
          </div>
        </div>

        <div class="paper-sheet">
          <div class="paper-toolbar">
            <div class="paper-toolbar-left">
              <strong>一、四个套路选用一览表（${this.examType === 'en2' ? '英语二考频顺位' : '英语一考频顺位'}）</strong>
            </div>
          </div>
          <div class="clean-table-wrap">
            <table class="clean-table sm-table">
              <thead>
                <tr>
                  <th style="width:100px">考频顺位</th>
                  <th>中文审题：这封信主要办什么事？</th>
                  <th style="width:230px">选用套路</th>
                  <th style="width:155px">备考说明</th>
                </tr>
              </thead>
              <tbody>
                ${bodyData.ranks.map((r, idx) => `
                  <tr>
                    <td><strong>${this.escapeHtml(r.rank)}</strong></td>
                    <td>${this.escapeHtml(r.desc)}</td>
                    <td>
                      <button type="button" class="clean-link-btn sm-routine-jump" data-routine="${bodyData.routines[idx].id}">${this.escapeHtml(r.routine)}</button>
                    </td>
                    <td><span class="sm-rank-tag">${this.escapeHtml(r.note)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        ${bodyData.routines.map(routine => {
          const rows = routine.rows.filter(row => {
            if (this.editionFilter === 'fast') return Boolean(row.fast);
            if (this.editionFilter === 'advanced') return Boolean(row.advanced);
            return true;
          });
          return `
            <div class="paper-sheet" id="sm-routine-${routine.id}">
              <div class="paper-toolbar">
                <div class="paper-toolbar-left">
                  <strong>${this.escapeHtml(routine.title)}</strong>
                </div>
              </div>
              <div class="paper-section">
                ${this.renderExampleBlocks(routine.examples, `bd_${this.examType}_${routine.id}`)}
              </div>
              <div class="clean-table-wrap">
                <table class="clean-table sm-table">
                  <thead>
                    <tr>
                      <th style="width:155px">句序与分支</th>
                      ${showFast ? '<th>速通版（固定3句）</th>' : ''}
                      ${showAdv ? '<th>进阶版（前2句＋第3句选分支）</th>' : ''}
                      <th style="width:235px">注意事项</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows.map((row, idx) => `
                      <tr>
                        <td>
                          <strong>${this.escapeHtml(row.seq)}</strong>
                          ${row.seqSub ? `<div class="sm-sub-note">${this.escapeHtml(row.seqSub)}</div>` : ''}
                        </td>
                        ${showFast ? (row.fast
                          ? this.renderTranslatableCell(`bd_${this.examType}_${routine.id}_f_${idx}`, row.fast, row.fastCn, 'sm-en-cell')
                          : '<td class="sm-muted-cell">无</td>') : ''}
                        ${showAdv ? (row.advanced
                          ? this.renderTranslatableCell(`bd_${this.examType}_${routine.id}_a_${idx}`, row.advanced, row.advancedCn, 'sm-en-cell')
                          : '<td class="sm-muted-cell">无</td>') : ''}
                        <td>${this.formatMarkup(row.notes)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `;
        }).join('')}
      `;
    },

    renderCorpus(host) {
      const data = this.getData();
      const corpusCfg = (data.corpusByExam || {})[this.examType];
      const storylines = data.storylines || {};
      if (!corpusCfg) return;

      let pickedCellCount = 0;
      corpusCfg.order.forEach(key => {
        const s = storylines[key];
        if (!s) return;
        CORPUS_COLUMNS.forEach(col => {
          const allOpts = this.parseCorpusCellOptions(s[col.key]);
          const picked = this.getPickedCorpusOptions(key, col.key, allOpts);
          if (picked.length > 0 && picked.length < allOpts.length) pickedCellCount++;
        });
      });

      host.innerHTML = `
        ${this.renderToolbar({ showExamToggle: true, showAllCnToggle: true, showHideEnToggle: true })}

        <div class="paper-sheet">
          <div class="paper-toolbar">
            <div class="paper-toolbar-left">
              <strong>${this.escapeHtml(corpusCfg.title)}</strong>
              <span style="font-size:0.88em;color:var(--w-muted)">${this.hideCorpusEn ? '默写模式：已隐藏英文，点击各条中文可核对英文 · 点「挑选」可精简显示' : '点击格子展开中文释义 · 点红色词块同时复制 · 点「挑选」可精简显示'}</span>
            </div>
            <div class="paper-toolbar-right" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              ${(data.corpusPresets || []).map(p => {
                const active = this.isCorpusPresetActive(p.id);
                return `<button type="button" class="paper-text-btn sm-preset-btn ${active ? 'active' : ''}" data-preset="${this.escapeHtml(p.id)}" title="${this.escapeHtml(p.desc || '')}">${active ? '✓ ' : '✨ '}${this.escapeHtml(p.label)}</button>`;
              }).join('')}
              ${pickedCellCount > 0 ? `
                <span class="sm-pick-summary">已精简 ${pickedCellCount} 格</span>
                <button type="button" class="paper-text-btn" id="smCorpusPreviewToggle">${this.corpusPreviewAll ? '仅看已挑顺手项' : '展开全部对照'}</button>
                <button type="button" class="paper-text-btn" id="smCorpusResetAll">恢复默认全部</button>
              ` : ''}
            </div>
          </div>
          <div class="paper-section">
            <div class="paper-note-text" style="margin-top:0">${this.formatMarkup(corpusCfg.tip, true)}</div>
          </div>
          <div class="clean-table-wrap">
            <table class="clean-table sm-table sm-corpus-table">
              <thead>
                <tr>
                  <th style="width:150px">主题故事线（按行取用）</th>
                  <th style="width:185px">[对象名称]</th>
                  <th style="width:185px">[核心特色或具体亮点]</th>
                  <th style="width:260px">[两步具体做法：动作1 ／ 动作2]</th>
                  <th style="width:185px">[通用好处]</th>
                </tr>
              </thead>
              <tbody>
                ${corpusCfg.order.map((key, idx) => {
                  const s = storylines[key];
                  if (!s) return '';
                  return `
                    <tr>
                      <td>
                        <strong>${idx + 1}. ${this.escapeHtml(s.topicBase)}</strong>
                        <div class="sm-sub-note">${this.escapeHtml(s.topicSub)}</div>
                      </td>
                      ${this.renderCorpusCellHtml(key, 'object', s.object, s.objectCn)}
                      ${this.renderCorpusCellHtml(key, 'highlight', s.highlight, s.highlightCn)}
                      ${this.renderCorpusCellHtml(key, 'actions', s.actions, s.actionsCn)}
                      ${this.renderCorpusCellHtml(key, 'benefit', s.benefit, s.benefitCn)}
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    closeCorpusPickPopover() {
      const b = document.getElementById('smCorpusBackdrop');
      const p = document.getElementById('smCorpusPopover');
      if (b) b.remove();
      if (p) p.remove();
    },

    openCorpusPickPopover(storyKey, colKey) {
      this.closeCorpusPickPopover();
      const data = this.getData();
      const s = (data.storylines || {})[storyKey];
      if (!s) return;
      const colMeta = CORPUS_COLUMNS.find(c => c.key === colKey) || { key: colKey, label: colKey };
      const allOpts = this.parseCorpusCellOptions(s[colKey]);
      if (!allOpts.length) return;

      const backdrop = document.createElement('div');
      backdrop.id = 'smCorpusBackdrop';
      backdrop.className = 'slot-popover-backdrop';

      const pop = document.createElement('div');
      pop.id = 'smCorpusPopover';
      pop.className = 'slot-popover sm-pick-popover';

      const renderPopContent = () => {
        const picked = this.getPickedCorpusOptions(storyKey, colKey, allOpts);
        const pickedSet = new Set(picked.map(o => o.en));
        const isFiltered = picked.length > 0 && picked.length < allOpts.length;

        pop.innerHTML = `
          <div class="slot-popover-head">
            <div>
              <strong>挑选顺手语料 · ${this.escapeHtml(s.topicBase)} · ${this.escapeHtml(colMeta.label)}</strong>
              <div style="font-size:0.82em;color:var(--w-muted);margin-top:2px">勾选 1–2 个最顺手的表达，表格该格将只显示所选内容（自动记住，下次进来仍保留）</div>
            </div>
            <button type="button" class="paper-icon-btn" id="smPickClose">✕</button>
          </div>
          <div class="slot-popover-body">
            <div class="slot-popover-list sm-pick-list">
              ${allOpts.map((o, idx) => {
                const checked = pickedSet.has(o.en);
                const zh = (data.storylinePhraseCn && data.storylinePhraseCn[o.en]) || '';
                const cleanNote = o.note ? o.note.replace(/[（）]/g, '') : '';
                const extraNote = (o.note && cleanNote && !zh.includes(cleanNote)) ? ` ${o.note}` : (!zh && o.note ? o.note : '');
                const subText = `${zh}${extraNote}`.trim();
                return `
                  <button type="button" class="slot-popover-opt sm-pick-opt ${checked ? 'selected' : ''}" data-en="${encodeURIComponent(o.en)}">
                    <span class="sm-pick-check" aria-hidden="true">${checked ? '✓' : ''}</span>
                    <span class="sm-pick-opt-text">
                      <span class="opt-en">${o.step ? `<span class="sm-picked-step">${this.escapeHtml(o.step)}</span> ` : ''}${this.escapeHtml(o.en)}</span>
                      ${subText ? `<span class="opt-zh">${this.escapeHtml(subText)}</span>` : ''}
                    </span>
                  </button>
                `;
              }).join('')}
            </div>
            <div class="sm-pick-footer">
              <span class="sm-pick-status">${isFiltered ? `已选 <strong>${picked.length}</strong> / ${allOpts.length} 项（精简显示）` : `当前显示全部 ${allOpts.length} 项（点击任意选项开始精简）`}</span>
              <div style="display:flex;gap:8px">
                ${isFiltered ? `<button type="button" class="paper-text-btn" id="smPickShowAll">恢复显示全部</button>` : ''}
                <button type="button" class="paper-text-btn sm-pick-done-btn" id="smPickDone">完成</button>
              </div>
            </div>
          </div>
        `;

        pop.querySelector('#smPickClose').addEventListener('click', () => this.closeCorpusPickPopover());
        pop.querySelector('#smPickDone').addEventListener('click', () => this.closeCorpusPickPopover());
        const showAllBtn = pop.querySelector('#smPickShowAll');
        if (showAllBtn) {
          showAllBtn.addEventListener('click', () => {
            delete this.corpusPicks[`${storyKey}:${colKey}`];
            this.corpusPreviewAll = false;
            this.saveCorpusPicks();
            this.refreshCorpusHost();
            renderPopContent();
          });
        }
        pop.querySelectorAll('.sm-pick-opt').forEach(optBtn => {
          optBtn.addEventListener('click', () => {
            const enStr = decodeURIComponent(optBtn.dataset.en || '');
            this.toggleCorpusPick(storyKey, colKey, enStr, allOpts);
            this.refreshCorpusHost();
            renderPopContent();
          });
        });
      };

      document.body.appendChild(backdrop);
      document.body.appendChild(pop);
      renderPopContent();

      const rectWidth = Math.min(540, window.innerWidth - 24);
      pop.style.width = rectWidth + 'px';
      pop.style.maxWidth = rectWidth + 'px';
      pop.style.left = Math.max(12, Math.round((window.innerWidth - rectWidth) / 2)) + 'px';
      pop.style.top = Math.max(24, Math.round(window.innerHeight * 0.14)) + 'px';
      backdrop.addEventListener('click', () => this.closeCorpusPickPopover());
    },

    refreshCorpusHost() {
      const host = this.container && this.container.querySelector('#smPanelHost');
      if (!host || this.activeTab !== 'sm_corpus') return;
      const prevScroll = host.scrollTop;
      this.renderCorpus(host);
      this.bindPanelEvents(host);
      host.scrollTop = prevScroll;
    },

    renderFormalBlock(item, showChunks) {
      const enPlain = (item.en || []).map(line => this.stripMarkup(line)).join('\n\n');
      return `
        <div class="paper-sheet">
          <div class="paper-toolbar">
            <div class="paper-toolbar-left">
              <strong>${this.escapeHtml(item.title)}</strong>
            </div>
            <div class="paper-toolbar-right">
              <button type="button" class="paper-text-btn sm-copy-btn" data-copy="${this.escapeHtml(enPlain)}">复制英文模板</button>
            </div>
          </div>
          ${item.note ? `
            <div class="paper-section">
              <div class="paper-note-text" style="margin-top:0">${this.formatMarkup(item.note)}</div>
            </div>
          ` : ''}
          <div class="paper-section">
            <div class="sm-formal-en">
              ${(item.en || []).map(line => `<p class="sm-formal-line">${this.formatMarkup(line)}</p>`).join('')}
            </div>
            ${this.showFormalCn && item.cn ? `
              <div class="sm-formal-cn">
                <div class="sm-formal-cn-label">参考译文：</div>
                ${item.cn.map(line => `<p class="sm-formal-cn-line">${this.escapeHtml(line)}</p>`).join('')}
              </div>
            ` : ''}
          </div>
          ${showChunks && item.chunks && item.chunks.length ? `
            <div class="paper-section" style="border-top:1px solid var(--w-line)">
              <div class="sm-chunks-list">
                ${item.chunks.map(c => `
                  <div class="sm-chunk-item">
                    <strong>${this.escapeHtml(c.label)}：</strong>${this.formatMarkup(c.items, true)}
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    },

    renderFormal(host) {
      const fg = this.getData().formalGenres;
      if (!fg) return;

      host.innerHTML = `
        ${this.renderToolbar({ showCnToggle: true })}

        <div class="paper-sheet">
          <div class="paper-toolbar">
            <div class="paper-toolbar-left">
              <strong>${this.escapeHtml(fg.title)}</strong>
            </div>
          </div>
          <div class="paper-section">
            <div class="paper-note-text" style="margin-top:0">${this.escapeHtml(fg.intro)}</div>
            ${this.renderLegendBox({
              k: '直接默写的固定正文',
              b: '按题意二选一的词项或衔接句',
              r: '根据题干或通用语料替换的具体内容'
            })}
          </div>
        </div>

        ${this.renderFormalBlock(fg.notice, true)}

        <div class="paper-sheet">
          <div class="paper-toolbar">
            <div class="paper-toolbar-left">
              <strong>二、公文三类信（几乎不考并且措辞要正式，学有余力直接背模板）</strong>
            </div>
          </div>
        </div>
        ${(fg.officialLetters || []).map(l => this.renderFormalBlock(l, true)).join('')}

        ${this.renderFormalBlock(fg.minutes, true)}
      `;
    },

    bindPanelEvents(host) {
      host.querySelectorAll('.sm-exam-btn').forEach(btn => {
        btn.addEventListener('click', () => this.setExamType(btn.dataset.exam));
      });

      host.querySelectorAll('.sm-edition-btn').forEach(btn => {
        btn.addEventListener('click', () => this.setEditionFilter(btn.dataset.edition));
      });

      const hideEnToggle = host.querySelector('#smCorpusHideEnToggle');
      if (hideEnToggle) {
        hideEnToggle.addEventListener('change', e => {
          this.hideCorpusEn = Boolean(e.target.checked);
          try { localStorage.setItem('ZY_SM_CORPUS_HIDE_EN', this.hideCorpusEn ? '1' : '0'); } catch (err) {}
          this.refreshCorpusHost();
        });
      }

      host.querySelectorAll('.sm-dictation-item').forEach(item => {
        item.addEventListener('click', e => {
          if (e.target && e.target.closest && e.target.closest('.sm-dictation-en-line')) {
            return;
          }
          if (e.target && e.target.closest && e.target.closest('.sm-dictation-zh-line')) {
            e.stopPropagation();
            item.classList.toggle('is-revealed');
          }
        });
      });

      const allCnToggle = host.querySelector('#smAllCnToggle');
      if (allCnToggle) {
        allCnToggle.addEventListener('change', e => {
          this.showAllCn = Boolean(e.target.checked);
          this.toggledCnKeys.clear();
          try { localStorage.setItem('ZY_SM_ALL_CN', this.showAllCn ? '1' : '0'); } catch (err) {}
          this.renderActiveTab();
        });
      }

      host.querySelectorAll('[data-cn-key]').forEach(el => {
        el.addEventListener('click', e => {
          if (e.target && e.target.closest && e.target.closest('button, a')) return;
          const sel = window.getSelection && window.getSelection();
          if (sel && sel.toString().trim().length > 0) return;
          this.toggleCnKey(el.dataset.cnKey, el);
        });
        el.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.toggleCnKey(el.dataset.cnKey, el);
          }
        });
      });

      const cnToggle = host.querySelector('#smFormalCnToggle');
      if (cnToggle) {
        cnToggle.addEventListener('change', e => {
          this.showFormalCn = Boolean(e.target.checked);
          try { localStorage.setItem('ZY_SM_FORMAL_CN', this.showFormalCn ? '1' : '0'); } catch (err) {}
          this.renderActiveTab();
        });
      }

      host.querySelectorAll('.sm-copy-btn').forEach(btn => {
        btn.addEventListener('click', () => this.copyText(btn.dataset.copy || '', btn));
      });

      host.querySelectorAll('.sm-copy-chip').forEach(chip => {
        chip.addEventListener('click', () => this.copyText(chip.dataset.copy || chip.textContent || '', null));
      });

      host.querySelectorAll('.sm-routine-jump').forEach(btn => {
        btn.addEventListener('click', () => {
          const target = host.querySelector(`#sm-routine-${btn.dataset.routine}`);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            target.style.boxShadow = '0 0 0 2px var(--w-accent)';
            setTimeout(() => { target.style.boxShadow = ''; }, 1800);
          }
        });
      });

      const taoxieBtn = host.querySelector('.sm-jump-taoxie');
      if (taoxieBtn) {
        taoxieBtn.addEventListener('click', () => {
          if (window.loadSectionFromWriting) {
            window.loadSectionFromWriting('writing_a', taoxieBtn.dataset.year || 2025);
          }
        });
      }

      host.querySelectorAll('.sm-pick-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.openCorpusPickPopover(btn.dataset.story, btn.dataset.col);
        });
      });

      const previewBtn = host.querySelector('#smCorpusPreviewToggle');
      if (previewBtn) {
        previewBtn.addEventListener('click', () => {
          this.corpusPreviewAll = !this.corpusPreviewAll;
          this.refreshCorpusHost();
        });
      }

      host.querySelectorAll('.sm-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this.applyCorpusPreset(btn.dataset.preset);
        });
      });

      const resetAllBtn = host.querySelector('#smCorpusResetAll');
      if (resetAllBtn) {
        resetAllBtn.addEventListener('click', () => {
          this.corpusPicks = {};
          this.corpusPreviewAll = false;
          this.saveCorpusPicks();
          this.refreshCorpusHost();
          if (typeof window.showToast === 'function') {
            window.showToast('已恢复全部默认语料显示');
          }
        });
      }
    }
  };

  window.WritingSmallSystemModule = WritingSmallSystemModule;
})(window);
