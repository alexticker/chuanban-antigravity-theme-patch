/**
 * chuanban-antigravity-theme-patch (metrics-only edition) · Browser Runtime Engine (core/runtime.js)
 * 仅保留实时上下文/会话遥测胶囊与悬浮详情卡（metrics），不修改 Antigravity 原生主题、字体、语言或右键/设置界面。
 * 由 core/daemon.mjs 读取并将文件末尾的启动载荷占位符替换为实时配置与资源对象。
 */
(function runBoot(boot, fromDcl) {
  // 0. 顶层主窗口隔离（绝不注入子 iframe / Artifact / HTML 预览 / Swarm 插件帧）
  if (window.top !== window) return;
  if (!boot || typeof boot !== 'object') return;

  if (window.__ag_boot_dcl_handler) {
    try {
      window.removeEventListener('DOMContentLoaded', window.__ag_boot_dcl_handler);
    } catch (e) {}
    window.__ag_boot_dcl_handler = null;
  }
  if (window.__ag_boot_doc_observer) {
    try {
      window.__ag_boot_doc_observer.disconnect();
    } catch (e) {}
    window.__ag_boot_doc_observer = null;
  }

  const isPreloadHost = () => {
    if (window.location && window.location.protocol === 'vscode-file:') {
      return true;
    }
    if (window.__APP_CONFIG__ && window.__APP_CONFIG__.productName === 'antigravity') {
      return true;
    }
    return !!(
      window.electronNative &&
      ((typeof window.electronNative.setTitleBarOverlay === 'function' &&
        window.nativeStorage &&
        typeof window.nativeStorage.getItems === 'function') ||
        (typeof window.electronNative.getZoomLevel === 'function' &&
          window.electronNative.wcvBrowser &&
          typeof window.electronNative.wcvBrowser.setThemeColor === 'function'))
    );
  };

  const isAntigravityHost = () => {
    if (isPreloadHost()) return true;
    return !!(
      typeof document !== 'undefined' &&
      typeof document.querySelector === 'function' &&
      document.querySelector(
        'link[href*="/jetbox.css"], body[data-agy-theme], body[data-newux-theme], [id="antigravity.agentSidePanelInputBox"]'
      )
    );
  };

  const scheduleBootOnDcl = () => {
    if (typeof window.addEventListener !== 'function') return;
    window.__ag_boot_dcl_handler = () => {
      window.__ag_boot_dcl_handler = null;
      runBoot(boot, true);
    };
    window.addEventListener('DOMContentLoaded', window.__ag_boot_dcl_handler, { once: true });
  };

  if (typeof document === 'undefined' || !document.documentElement) {
    if (typeof document !== 'undefined') {
      if (isPreloadHost() && typeof MutationObserver === 'function') {
        try {
          const obs = new MutationObserver(() => {
            if (document.documentElement) {
              try {
                obs.disconnect();
              } catch (e) {}
              window.__ag_boot_doc_observer = null;
              runBoot(boot, false);
            }
          });
          window.__ag_boot_doc_observer = obs;
          obs.observe(document, { childList: true });
        } catch (e) {}
      }
      if (!fromDcl && document.readyState === 'loading') {
        scheduleBootOnDcl();
      }
    }
    return;
  }

  if (!isAntigravityHost()) {
    if (!fromDcl && document.readyState === 'loading') {
      scheduleBootOnDcl();
      return;
    }
    window.__ag_skip_non_host = true;
    return;
  }

  if (window.__ag_skip_non_host) {
    try {
      delete window.__ag_skip_non_host;
    } catch (e) {
      window.__ag_skip_non_host = false;
    }
  }

  const PATCH_VERSION = boot.version || '20261204-v6.3.0-metrics-only';
  const ENABLED = boot.enabled !== false;
  const CSS_TEXT = boot.cssText || '';
  const CUSTOM_CSS_TEXT = boot.customCss || '';
  const MODULES = Object.assign(
    {
      metrics: true,
      cdpAutoRelaunch: true,
      customCss: true,
      customJs: true
    },
    boot.modules || {}
  );
  const METRICS_LOCALE =
    boot.metricsLocale === 'en' || boot.installedLocale === 'none' ? 'en' : 'zh-CN';

  function isUiEnglish() {
    return METRICS_LOCALE === 'en';
  }

  const SELECTORS = Object.assign(
    {
      inputBoxId: 'antigravity.agentSidePanelInputBox',
      branchPillInBox:
        '[data-testid="branch-pill-trigger"], [data-testid="project-branch-picker"], [data-testid="project-selector-trigger"], [data-testid="location-selector-trigger"], [aria-label^="Select project"], [aria-label^="选择项目"]',
      homeGreeting: '[data-testid="home-greeting"], [data-testid="home-splash-content"]'
    },
    boot.selectors || {}
  );

  // 执行上一轮注册的生命周期清理函数（防止热重载或卸载逃逸）
  if (Array.isArray(window.__ag_cleanup_fns) && window.__ag_cleanup_fns.length > 0) {
    const prevCleanups = window.__ag_cleanup_fns.splice(0, window.__ag_cleanup_fns.length);
    for (let i = 0; i < prevCleanups.length; i++) {
      try {
        if (typeof prevCleanups[i] === 'function') prevCleanups[i]();
      } catch (e) {}
    }
  }
  window.__ag_cleanup_fns = [];

  // 若从完整版或旧分支热切换至本精简版，自动清理所有已移除模块遗留的样式表、DOM、属性、定时器与汉化文本
  function restoreLegacyTranslations(root) {
    if (!root) return;
    try {
      const origTextMap = window.__ag_orig_text_map;
      if (origTextMap && typeof origTextMap.get === 'function') {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const rec = origTextMap.get(node);
          if (rec) {
            if (node.nodeValue === rec.lastVal) {
              node.nodeValue = rec.origRaw;
            }
            origTextMap.delete(node);
          }
        }
      }
      const attrNames = ['title', 'placeholder', 'aria-label'];
      const attrEls = root.querySelectorAll
        ? root.querySelectorAll(
            '[data-ag-orig-title], [data-ag-orig-title-last], [data-ag-orig-placeholder], [data-ag-orig-placeholder-last], [data-ag-orig-aria-label], [data-ag-orig-aria-label-last]'
          )
        : [];
      for (let i = 0; i < attrEls.length; i++) {
        const el = attrEls[i];
        for (let j = 0; j < attrNames.length; j++) {
          const attr = attrNames[j];
          const origAttr = 'data-ag-orig-' + attr;
          const lastAttr = origAttr + '-last';
          if (el.hasAttribute(origAttr) || el.hasAttribute(lastAttr)) {
            const savedOrig = el.getAttribute(origAttr);
            const savedLast = el.getAttribute(lastAttr);
            const cur = el.getAttribute(attr);
            if (savedOrig !== null && (savedLast === null || cur === savedLast)) {
              el.setAttribute(attr, savedOrig);
            }
            el.removeAttribute(origAttr);
            el.removeAttribute(lastAttr);
            delete el['__ag_attr_ver_' + attr];
          }
        }
        delete el.__ag_attr_ver;
      }
    } catch (e) {}
  }

  function cleanupRemovedFeatureArtifacts() {
    try {
      for (const id of [
        'ag-font-faces',
        'ag-custom-fonts',
        'ag-theme-bridge-vars',
        'ag-custom-fonts-dark',
        'ag-ui-widgets',
        'ag-ui-widgets-settings',
        'ag-ui-widgets-ctxmenu',
        'ag-user-theme-vars',
        'ag-swarm-google-fonts',
        'ag-google-sans-flex-fonts',
        'ag-theme-btn-tooltip',
        'ag-token-nav-section',
        'ag-token-analytics-panel',
        'ag-quota-panel-token-btn',
        'ag-ta-tooltip',
        'ag-ta-cursor-tip',
        'ag-custom-context-menu',
        'ag-custom-context-submenu'
      ]) {
        const el = document.getElementById(id);
        if (el) el.remove();
      }
      const legacyBridgeWp = document.querySelector('[data-chuanban-bridge-wallpaper]');
      if (legacyBridgeWp) legacyBridgeWp.remove();
      document.querySelectorAll('[data-ag-sys-follow-row="1"], [data-ag-lang-row="1"], [data-ag-patch-update-row="1"], [data-ag-patch-update-drawer="1"], [data-ag-update-nav-dot="1"]').forEach((el) => el.remove());
      document.querySelectorAll('button[data-ag-warm-night-btn], button[data-ag-morandi-btn], button[data-ag-meadow-btn], button[data-ag-forest-night-btn], svg[data-ag-agy-logo="1"], svg[data-ag-claude-spark="1"]').forEach((el) => el.remove());
      document.querySelectorAll('[data-ag-theme-toggle-group]').forEach((g) => {
        g.removeAttribute('data-ag-theme-toggle-group');
        g.removeAttribute('data-ag-active-slot');
        g.removeAttribute('data-ag-active-night');
        g.removeAttribute('data-ag-active-light');
        g.removeAttribute('data-ag-active-native');
      });
      document.querySelectorAll('[data-ag-native-theme-slot]').forEach((b) => {
        b.removeAttribute('data-ag-native-theme-slot');
      });
      for (const obsKey of [
        '__ag_i18n_observer',
        '__ag_user_231_observer',
        '__ag_theme_mode_observer',
        '__ag_appearance_toggle_observer',
        '__ag_appearance_btn_attr_observer'
      ]) {
        if (window[obsKey]) {
          try {
            window[obsKey].disconnect();
          } catch (e) {}
          window[obsKey] = null;
        }
      }
      if (window.__ag_cm_translate_listener) {
        try {
          document.removeEventListener('__ag_cm_req', window.__ag_cm_translate_listener);
        } catch (e) {}
        window.__ag_cm_translate_listener = null;
      }
      if (typeof window.__ag_clear_v620_bridge === 'function') {
        try {
          window.__ag_clear_v620_bridge();
        } catch (e) {}
      }
      for (const attr of [
        'data-ag-v7-mode',
        'data-ag-v7-theme',
        'data-ag-prose',
        'data-ag-flat-surface',
        'data-ag-zero-ink-bleed',
        'data-ag-preset',
        'data-ag-dark-preset',
        'data-ag-theme-mode',
        'data-ag-page-type',
        'data-ag-wax-seal',
        'data-ag-perf-shield',
        'data-ag-window-hidden',
        'data-ag-pane-animating',
        'data-ag-suppress-native-tt',
        'data-ag-os',
        'data-ag-lang',
        'data-ag-font-mode',
        'data-ag-custom-font-size'
      ]) {
        document.documentElement.removeAttribute(attr);
      }
      if (document.body) {
        restoreLegacyTranslations(document.body);
      }
    } catch (e) {}
  }

  cleanupRemovedFeatureArtifacts();

  if (window.__ag_metrics_ro) {
    try {
      window.__ag_metrics_ro.disconnect();
    } catch (e) {}
    window.__ag_metrics_ro = null;
    window.__ag_metrics_ro_target = null;
    window.__ag_metrics_ro_observed = null;
    window.__ag_last_metrics_layout_sig = '';
  }
  if (window.__ag_metrics_raf) {
    try {
      cancelAnimationFrame(window.__ag_metrics_raf);
    } catch (e) {}
    window.__ag_metrics_raf = 0;
  }
  if (window.__ag_dcl_handler) {
    try {
      window.removeEventListener('DOMContentLoaded', window.__ag_dcl_handler);
    } catch (e) {}
    window.__ag_dcl_handler = null;
  }
  if (window.__ag_metrics_tt_hide_timer) {
    try {
      clearTimeout(window.__ag_metrics_tt_hide_timer);
    } catch (e) {}
    window.__ag_metrics_tt_hide_timer = null;
  }
  if (window.__ag_metrics_tt_show_timer) {
    try {
      clearTimeout(window.__ag_metrics_tt_show_timer);
    } catch (e) {}
    window.__ag_metrics_tt_show_timer = null;
  }
  window.__ag_metrics_tt_intent_pill = null;
  window.__ag_watched_cascade_sig = undefined;

  try {
    document.querySelectorAll('#ag-live-metrics-pill, .ag-live-metrics-pill, [data-ag-metrics-pill]').forEach((el) => {
      if (el.getAttribute('data-ag-pill-ver') !== PATCH_VERSION) {
        el.remove();
      }
    });
    const staleTt = document.getElementById('ag-live-metrics-tooltip');
    if (staleTt && staleTt.getAttribute('data-ag-tt-ver') !== PATCH_VERSION) {
      staleTt.remove();
    }
  } catch (e) {}

  // 若用户在 user/config.json 中将 enabled 设为 false，执行无损卸载还原
  if (!ENABLED) {
    for (const rmId of ['ag-live-metrics-style', 'antigravity-user-custom-style']) {
      const el = document.getElementById(rmId);
      if (el) el.remove();
    }
    try {
      document.querySelectorAll('#ag-live-metrics-pill, .ag-live-metrics-pill, [data-ag-metrics-pill]').forEach((el) => el.remove());
      document.querySelectorAll('[data-ag-row-mode]').forEach((el) => el.removeAttribute('data-ag-row-mode'));
    } catch (e) {}
    const tt = document.getElementById('ag-live-metrics-tooltip');
    if (tt) tt.remove();
    if (window.__ag_metrics_route_watcher) {
      try {
        clearInterval(window.__ag_metrics_route_watcher);
      } catch (e) {}
      window.__ag_metrics_route_watcher = null;
    }
    window.__ag_active_tooltip_pill = null;
    window.__ag_pill_tooltip_map = null;
    window.__ag_metrics_focusin_fn = null;
    window.__ag_metrics_click_fn = null;
    window.__ag_metrics_by_id = null;
    window.__ag_watched_cascade_ids = null;
    window.__ag_watched_cascade_id = '';
    window.__ag_watched_cascade_sig = '';
    window.__ag_last_metrics = null;
    window.__ag_is_pane_animating = false;
    window.__ag_body_ready = false;
    window.__ag_patch_version = PATCH_VERSION + '-disabled';
    return;
  }
