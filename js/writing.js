/**
 * ZY_English Writing Masterclass Module (Minimalist Paper Aesthetic)
 * Integrates Three Active Writing Systems:
 * - System 1 (onepage): 大作文一页纸 (极简点填工作台 / 七类价值观语料 / 20-26英二四档实操 / 使用说明)
 * - System 2 (simplified5): 新简化版3套模板 (左题右练独立分栏 / 20-26英二套写)
 * - System 3 (small_system): 小作文套路与语料 (南萧极简考研小作文模板与词块)
 */

(function(window) {
  'use strict';

  const WritingModule = {
    initialized: false,
    container: null,
    activeSystem: (function() {
      try {
        const s = window.localStorage && window.localStorage.getItem('ZY_WRITING_ACTIVE_SYSTEM');
        return (s === 'onepage' || s === 'simplified5' || s === 'small_system' || s === 'en2_sprint') ? s : 'onepage';
      } catch (e) { return 'onepage'; }
    })(),
    fontSize: (function() {
      try {
        const s = parseInt(window.localStorage && window.localStorage.getItem('ZY_WRITING_FONT_SIZE'), 10);
        return (s >= 14 && s <= 26) ? s : 18;
      } catch (e) { return 18; }
    })(),
    selectedExamYear: 2025,

    init(containerId, initialYear) {
      this.container = document.getElementById(containerId);
      if (!this.container) return;

      if (initialYear) {
        const y = parseInt(initialYear, 10);
        if (!isNaN(y)) this.selectedExamYear = y;
      }

      if (!this.initialized) {
        this.renderShell();
        this.bindTabEvents();
        this.initialized = true;
      }

      this.applyFontSize(this.fontSize, true);
      this.switchSystem(this.activeSystem, true);
    },

    applyFontSize(px, skipSave) {
      const clamped = Math.max(14, Math.min(26, Number(px) || 18));
      this.fontSize = clamped;
      if (document.body && document.body.style && document.body.style.setProperty) {
        document.body.style.setProperty('--w-font-size', clamped + 'px');
      }
      if (this.container && this.container.style && this.container.style.setProperty) {
        this.container.style.setProperty('--w-font-size', clamped + 'px');
      }
      const badge = document.getElementById('writingFontVal');
      if (badge) badge.textContent = clamped + 'px';
      const s5Badge = document.getElementById('s5FontVal');
      if (s5Badge) s5Badge.textContent = clamped + 'px';
      if (!skipSave) {
        try { localStorage.setItem('ZY_WRITING_FONT_SIZE', String(clamped)); } catch (e) {}
      }
    },

    onYearChange(year) {
      const y = parseInt(year, 10);
      if (!isNaN(y)) {
        this.selectedExamYear = y;
        if (this.activeSystem === 'onepage' && window.WritingOnePageModule) {
          window.WritingOnePageModule.onYearChange(y);
          return;
        }
        if (this.activeSystem === 'simplified5' && window.WritingSimplified5Module) {
          window.WritingSimplified5Module.onYearChange(y);
          return;
        }
      }
    },

    switchSystem(sysKey, skipSave) {
      this.activeSystem = (sysKey === 'simplified5' || sysKey === 'small_system' || sysKey === 'en2_sprint') ? sysKey : 'onepage';
      if (!skipSave) {
        try { localStorage.setItem('ZY_WRITING_ACTIVE_SYSTEM', this.activeSystem); } catch (e) {}
      }

      const onepageBox = this.container.querySelector('#onePageSystemContainer');
      const s5Box = this.container.querySelector('#simplified5SystemContainer');
      const smallSysBox = this.container.querySelector('#smallSystemContainer');
      const sprintBox = this.container.querySelector('#en2SprintSystemContainer');
      this.container.querySelectorAll('.system-switch-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.system === this.activeSystem);
      });

      if (onepageBox) onepageBox.style.display = 'none';
      if (s5Box) s5Box.style.display = 'none';
      if (smallSysBox) smallSysBox.style.display = 'none';
      if (sprintBox) sprintBox.style.display = 'none';

      if (this.activeSystem === 'simplified5') {
        if (s5Box) {
          s5Box.style.display = '';
          if (window.WritingSimplified5Module && !s5Box.dataset.mounted) {
            window.WritingSimplified5Module.mount(s5Box, this.selectedExamYear);
            s5Box.dataset.mounted = '1';
          }
        }
      } else if (this.activeSystem === 'small_system') {
        if (smallSysBox) {
          smallSysBox.style.display = '';
          if (window.WritingSmallSystemModule && !smallSysBox.dataset.mounted) {
            window.WritingSmallSystemModule.mount(smallSysBox);
            smallSysBox.dataset.mounted = '1';
          }
        }
      } else if (this.activeSystem === 'en2_sprint') {
        if (sprintBox) {
          sprintBox.style.display = '';
          if (window.WritingEn2SprintModule && !sprintBox.dataset.mounted) {
            window.WritingEn2SprintModule.mount(sprintBox);
            sprintBox.dataset.mounted = '1';
          }
        }
      } else {
        if (onepageBox) {
          onepageBox.style.display = '';
          if (window.WritingOnePageModule && !onepageBox.dataset.mounted) {
            window.WritingOnePageModule.mount(onepageBox, null, this.selectedExamYear);
            onepageBox.dataset.mounted = '1';
          }
        }
      }

      if (this.container) this.container.scrollTop = 0;
    },

    renderShell() {
      this.container.innerHTML = `
        <div class="writing-inner-container">
          <!-- Minimalist Header + System Segmented Control -->
          <div class="writing-minimal-header">
            <div class="writing-minimal-title">
              <h2>写作宝典</h2>
              <span>三段式模板 · 语料库 · 真题套写</span>
            </div>
            <div class="writing-header-actions">
              <div class="writing-font-control" role="group" aria-label="写作字号调节">
                <button class="font-step-btn" id="writingFontDecBtn" title="缩小字体">A-</button>
                <span class="font-size-val" id="writingFontVal" title="点击恢复默认大小 (18px)">${this.fontSize}px</span>
                <button class="font-step-btn" id="writingFontIncBtn" title="放大字体">A+</button>
              </div>
              <div class="writing-segmented-control" role="group" aria-label="写作体系切换">
                <button class="system-switch-btn ${this.activeSystem === 'onepage' ? 'active' : ''}" data-system="onepage">
                  大作文一页纸
                </button>
                <button class="system-switch-btn ${this.activeSystem === 'simplified5' ? 'active' : ''}" data-system="simplified5">
                  新简化版3套模板
                </button>
                <button class="system-switch-btn ${this.activeSystem === 'small_system' ? 'active' : ''}" data-system="small_system">
                  小作文套路与语料
                </button>
                <button class="system-switch-btn ${this.activeSystem === 'en2_sprint' ? 'active' : ''}" data-system="en2_sprint">
                  英二带背
                </button>
              </div>
            </div>
          </div>

          <!-- 体系一容器 (大作文一页纸) -->
          <div id="onePageSystemContainer" style="display:none"></div>

          <!-- 体系二容器 (20-26新简化版3套模板) -->
          <div id="simplified5SystemContainer" style="display:none"></div>

          <!-- 体系三容器 (南萧极简考研 · 小作文套路与语料) -->
          <div id="smallSystemContainer" style="display:none"></div>

          <!-- 体系四容器 (英二带背 · 考前速通) -->
          <div id="en2SprintSystemContainer" style="display:none"></div>
        </div>
      `;
    },

    bindTabEvents() {
      const decBtn = this.container.querySelector('#writingFontDecBtn');
      const incBtn = this.container.querySelector('#writingFontIncBtn');
      const valBadge = this.container.querySelector('#writingFontVal');
      if (decBtn) decBtn.addEventListener('click', () => this.applyFontSize(this.fontSize - 1));
      if (incBtn) incBtn.addEventListener('click', () => this.applyFontSize(this.fontSize + 1));
      if (valBadge) valBadge.addEventListener('click', () => this.applyFontSize(18));

      this.container.querySelectorAll('.system-switch-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const sys = btn.dataset.system;
          if (sys) this.switchSystem(sys);
        });
      });
    },

    /* ==========================================================================
       Utility: Copy to Clipboard
       ========================================================================== */
    copyToClipboard(text, btnElement) {
      if (!text) return;
      const performCopy = () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          return Promise.resolve();
        }
      };

      performCopy().then(() => {
        if (btnElement) {
          const originalText = btnElement.innerHTML;
          btnElement.innerHTML = '已复制 ✓';
          setTimeout(() => { btnElement.innerHTML = originalText; }, 1600);
        }
        if (typeof window.showToast === 'function') {
          window.showToast('已复制到剪贴板');
        }
      }).catch(err => {
        console.error('Copy failed:', err);
      });
    }
  };

  window.loadSectionFromWriting = function(sectionId, year) {
    if (window.AppState) {
      if (window.AppState.examType !== 'en2') {
        window.AppState.examType = 'en2';
        if (typeof window.setupYearDropdown === 'function') {
          window.setupYearDropdown();
        }
      }
      window.AppState.mode = 'practice';
      window.AppState.year = Number(year);
      window.AppState.textId = sectionId;
      window.AppState.savedStepIndex = 0;

      document.body.classList.remove('mode-writing');
      document.body.classList.add('mode-practice');
      const writingSection = document.getElementById('writingSection');
      if (writingSection) {
        writingSection.style.display = 'none';
        writingSection.inert = true;
      }
      const writingBtn = document.getElementById('writingModeBtn');
      if (writingBtn) writingBtn.classList.remove('active');
      const practiceBtn = document.getElementById('practiceModeBtn');
      if (practiceBtn) practiceBtn.classList.add('active');

      const yearSelect = document.getElementById('yearSelect');
      if (yearSelect) yearSelect.value = String(year);

      if (typeof window.loadCurrentText === 'function') {
        window.loadCurrentText();
      } else if (window.WritingRenderer) {
        window.WritingRenderer.render(year, sectionId, 'practice');
      }
    }
  };

  window.WritingModule = WritingModule;
})(window);
