/* ============================================================================
   SILLY WEAPON FORGE - CAPACITOR NATIVE BRIDGE (NO-OP ON WEB / GITHUB PAGES)
   Capacitor injects window.Capacitor only inside the native Android/iOS shell.
   No npm packages are bundled into dist/app.js.
   ============================================================================ */

const NativeBridge = (() => {
  let _inited = false;

  function isNative() {
    try {
      return !!(
        typeof window !== "undefined" &&
        window.Capacitor &&
        typeof window.Capacitor.isNativePlatform === "function" &&
        window.Capacitor.isNativePlatform()
      );
    } catch (_) {
      return false;
    }
  }

  function getPlugin(name) {
    if (!isNative() || !name) return null;
    try {
      const plugins = window.Capacitor && window.Capacitor.Plugins;
      return (plugins && plugins[name]) || null;
    } catch (_) {
      return null;
    }
  }

  function vibrate(pattern) {
    if (!isNative()) return false;
    const haptics = getPlugin("Haptics");
    if (!haptics) return false;
    try {
      let maxMs = 18;
      if (typeof pattern === "number") {
        maxMs = pattern;
      } else if (Array.isArray(pattern) && pattern.length > 0) {
        maxMs = Math.max.apply(null, pattern.map((n) => Number(n) || 0));
      }
      if (typeof haptics.impact === "function") {
        const style = maxMs >= 32 ? "HEAVY" : (maxMs >= 16 ? "MEDIUM" : "LIGHT");
        const p = haptics.impact({ style });
        if (p && typeof p.catch === "function") p.catch(() => {});
        return true;
      }
      if (typeof haptics.vibrate === "function") {
        const p = haptics.vibrate({ duration: Math.max(8, Math.min(120, Math.round(maxMs))) });
        if (p && typeof p.catch === "function") p.catch(() => {});
        return true;
      }
    } catch (_) {}
    return false;
  }

  function mirrorSet(key, val) {
    if (!isNative() || !key) return Promise.resolve(false);
    const prefs = getPlugin("Preferences");
    if (!prefs || typeof prefs.set !== "function") return Promise.resolve(false);
    try {
      return Promise.resolve(prefs.set({ key: String(key), value: String(val) }))
        .then(() => true)
        .catch(() => false);
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  function mirrorRemove(key) {
    if (!isNative() || !key) return Promise.resolve(false);
    const prefs = getPlugin("Preferences");
    if (!prefs || typeof prefs.remove !== "function") return Promise.resolve(false);
    try {
      return Promise.resolve(prefs.remove({ key: String(key) }))
        .then(() => true)
        .catch(() => false);
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  function mirrorGetAll(keys) {
    if (!isNative() || !Array.isArray(keys) || keys.length === 0) return Promise.resolve(null);
    const prefs = getPlugin("Preferences");
    if (!prefs || typeof prefs.get !== "function") return Promise.resolve(null);
    const out = {};
    return Promise.all(
      keys.map((k) =>
        Promise.resolve(prefs.get({ key: String(k) }))
          .then((res) => {
            if (res && typeof res.value === "string" && res.value.length > 0) {
              out[k] = res.value;
            }
          })
          .catch(() => {})
      )
    )
      .then(() => (Object.keys(out).length ? out : null))
      .catch(() => null);
  }

  function init(hooks) {
    if (_inited || !isNative()) return;
    _inited = true;
    const h = hooks || {};

    const statusBar = getPlugin("StatusBar");
    if (statusBar) {
      try {
        if (typeof statusBar.setOverlaysWebView === "function") {
          Promise.resolve(statusBar.setOverlaysWebView({ overlay: false })).catch(() => {});
        }
        if (typeof statusBar.setStyle === "function") {
          Promise.resolve(statusBar.setStyle({ style: "DARK" })).catch(() => {});
        }
        if (typeof statusBar.setBackgroundColor === "function") {
          Promise.resolve(statusBar.setBackgroundColor({ color: "#120e14" })).catch(() => {});
        }
      } catch (_) {}
    }

    const app = getPlugin("App");
    if (app && typeof app.addListener === "function") {
      try {
        app.addListener("appStateChange", (state) => {
          if (state && !state.isActive && typeof h.onBackgroundFlush === "function") {
            try { h.onBackgroundFlush(); } catch (_) {}
          }
        });
      } catch (_) {}
      try {
        app.addListener("backButton", () => {
          let handled = false;
          if (typeof h.onBack === "function") {
            try { handled = !!h.onBack(); } catch (_) { handled = false; }
          }
          if (!handled) {
            try {
              if (typeof app.minimizeApp === "function") {
                app.minimizeApp();
              } else if (typeof app.exitApp === "function") {
                app.exitApp();
              }
            } catch (_) {}
          }
        });
      } catch (_) {}
    }
  }

  return {
    isNative: isNative,
    vibrate: vibrate,
    mirrorSet: mirrorSet,
    mirrorRemove: mirrorRemove,
    mirrorGetAll: mirrorGetAll,
    init: init
  };
})();
