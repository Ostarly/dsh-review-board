/* Browser harness: mimics the shared client modules and sidebar services used by the plugin. */
(function bootHarness() {
  const runtime = window.__TEST_RUNTIME__;
  const requireFn = (id) => {
    if (id === 'react') return runtime.React;
    if (id === 'react/jsx-runtime') return runtime.jsxRuntime;
    if (id === 'react-dom') return runtime.ReactDOMClient;
    if (id === 'react-dom/client') return runtime.ReactDOMClient;
    throw new Error(`missing shared module: ${id}`);
  };
  const entry = window.__MODULE_LOADER_ENTRIES__.find((item) => item.id === '@local/presence-ui-review');
  if (!entry) throw new Error('plugin factory was not registered');
  if (window.__MODULE_LOADER_ENTRIES__.length !== 1) throw new Error('expected exactly one module registration');
  const plugin = entry.factory(requireFn);
  window.__PLUGIN__ = plugin;

  const dictionaries = {};
  const locale = {
    register(ns, value) {
      dictionaries[ns] = value;
      return () => {
        delete dictionaries[ns];
      };
    },
    bind(ns) {
      return (key, params) => {
        const lang = window.__TEST_LANG__ || 'zh';
        const dict = (dictionaries[ns] || {})[lang] || (dictionaries[ns] || {}).zh || {};
        let template = dict[key] ?? key;
        if (params) {
          template = template.replace(/\{(\w+)\}/g, (match, name) =>
            name in params ? String(params[name]) : match,
          );
        }
        return template;
      };
    },
    getSnapshot() {
      return { active: window.__TEST_LANG__ || 'zh' };
    },
  };

  const tabDefs = [];
  const slotRegs = [];
  const disposers = [];
  const sidebarRight = {
    fullscreen: false,
    isFullscreen() {
      return this.fullscreen;
    },
    enterFullscreen() {
      this.fullscreen = true;
      window.__FULLSCREEN_CALLS__ = (window.__FULLSCREEN_CALLS__ || 0) + 1;
    },
    exitFullscreen() {
      this.fullscreen = false;
    },
    openTab(kind) {
      window.__OPENED_TABS__ = (window.__OPENED_TABS__ || []).concat(kind);
    },
  };
  window.__VISION_CALLS__ = [];
  const ctx = {
    inject(names, fn) {
      if (!names.includes('connection')) throw new Error('Unknown service');
      const rpc = {
        async call(path, endpoint, payload, signal) {
          if (path !== '/api') throw new Error('Bad gateway');
          window.__VISION_CALLS__.push({ endpoint, payload });
          if (endpoint === 'uiReview/models') return { ok: true, value: window.__MODELS__ || [] };
          if (window.__REJECT__) return { ok: false };
          if (window.__DELAY__)
            return new Promise((resolve) => {
              window.finishLate = () => resolve({ ok: true, value: window.__FINDINGS__ });
            });
          if (window.__STALL__)
            return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
          return { ok: true, value: window.__FINDINGS__ };
        },
      };
      fn({ effect: ctx.effect, get: () => ({ rpc }) });
    },
    effect(fn) {
      const dispose = fn();
      if (typeof dispose === 'function') disposers.push(dispose);
      return dispose;
    },
    locale,
    sidebarRight,
    sidebarRightTabs: {
      register(def) {
        tabDefs.push(def);
        return () => {
          const index = tabDefs.indexOf(def);
          if (index >= 0) tabDefs.splice(index, 1);
        };
      },
    },
    slots: {
      inject(ownerKey, factory) {
        return factory();
      },
      register(options, component) {
        const registration = { options, component };
        slotRegs.push(registration);
        return () => {
          const index = slotRegs.indexOf(registration);
          if (index >= 0) slotRegs.splice(index, 1);
        };
      },
    },
  };

  plugin.apply(ctx);
  window.__MOCK__ = { tabDefs, slotRegs, sidebarRight, locale, ctx, disposers, dictionaries };

  const t = locale.bind('presenceUiReview');
  const bodyReg = slotRegs.find(
    (item) => item.options.name === 'sidebar.right.pane.tab' && item.options.key === '@local/presence-ui-review',
  );
  const headerReg = slotRegs.find((item) => item.options.name === 'conversation.session.header.actions');
  if (!bodyReg || !headerReg) throw new Error('expected tab body and header action registrations');

  const tabInfoState = { visible: true };
  const useTabInfo = () => ({
    sidebar: { expanded: true, fullscreen: sidebarRight.isFullscreen() },
    panel: { id: 'pane-test', isFloating: false },
    tab: { id: 'tab-test', visible: tabInfoState.visible },
  });
  window.__TAB_INFO_STATE__ = tabInfoState;

  const bodyInjected = bodyReg.options.inject('test-session');
  const bodyProps = { t, useTabInfo, ...bodyInjected };
  const root = runtime.ReactDOMClient.createRoot(document.getElementById('root'));
  root.render(runtime.React.createElement(bodyReg.component, bodyProps));
  window.__REVIEW_ROOT__ = root;

  const headerInjected = headerReg.options.inject('test-session');
  const headerRoot = runtime.ReactDOMClient.createRoot(document.getElementById('header-root'));
  headerRoot.render(runtime.React.createElement(headerReg.component, { t, ...headerInjected }));

  window.__HARNESS_READY__ = true;
})();
