/* ============================================================================
   SILLY WEAPON FORGE v4 - FORCED PWA AUTO-UPDATER (SAFE-BOUNDARY RELOAD)
   Strictly a no-op on file:// so offline sharing and local tests never error.
   ============================================================================ */

const AppUpdater = (() => {
  const RELOAD_GUARD_KEY = "swf_reloaded_ver";
  const MIN_POLL_INTERVAL_MS = 60000;

  let initialized = false;
  let registration = null;
  let lastCheckMs = 0;
  let pendingVersion = null;
  let isReloading = false;
  let callbacks = {
    onBeforeReload: null,
    onToast: null,
    onManualReloadNeeded: null
  };

  function isSupportedEnv() {
    if (typeof location === "undefined") return false;
    if (typeof window !== "undefined" && window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform()) {
      return false;
    }
    if (location.protocol === "file:") return false;
    return (
      location.protocol === "https:" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1"
    );
  }

  function getBuildInfo() {
    if (typeof window !== "undefined" && window.__SWF_BUILD__) {
      return window.__SWF_BUILD__;
    }
    return { version: "v4-dev", schemaVersion: 4, minCompatSchema: 1, builtAt: "" };
  }

  function emitToast(msg) {
    if (callbacks.onToast) callbacks.onToast(msg);
  }

  function isSafeToReload() {
    if (typeof BattleSystem !== "undefined" && BattleSystem.isActive && BattleSystem.isActive()) {
      return false;
    }
    return true;
  }

  function applyUpdate(remoteVersion) {
    if (isReloading || !remoteVersion) return;
    if (!isSafeToReload()) {
      pendingVersion = remoteVersion;
      emitToast("Update ready — applying after battle!");
      return;
    }

    try {
      if (sessionStorage.getItem(RELOAD_GUARD_KEY) === remoteVersion) {
        if (callbacks.onManualReloadNeeded) callbacks.onManualReloadNeeded(remoteVersion);
        return;
      }
      sessionStorage.setItem(RELOAD_GUARD_KEY, remoteVersion);
    } catch (_) {}

    isReloading = true;
    pendingVersion = null;
    if (callbacks.onBeforeReload) {
      try { callbacks.onBeforeReload(); } catch (_) {}
    }
    if (registration && registration.waiting) {
      try { registration.waiting.postMessage({ type: "SKIP_WAITING" }); } catch (_) {}
    }
    emitToast("Updating to latest build...");
    setTimeout(() => {
      try { window.location.reload(); } catch (_) {}
    }, 250);
  }

  function checkVersionJson(force) {
    if (!isSupportedEnv()) return Promise.resolve({ checked: false, reason: "offline_protocol" });
    const now = Date.now();
    if (!force && now - lastCheckMs < MIN_POLL_INTERVAL_MS) {
      return Promise.resolve({ checked: false, reason: "throttled" });
    }
    lastCheckMs = now;
    const localVer = getBuildInfo().version;

    return fetch("./version.json?t=" + now, { cache: "no-store" })
      .then((res) => {
        if (!res || !res.ok) return { checked: false, reason: "http_error" };
        return res.json();
      })
      .then((remote) => {
        if (!remote || !remote.version) return { checked: true, upToDate: true };
        if (remote.version !== localVer) {
          applyUpdate(remote.version);
          return { checked: true, upToDate: false, remoteVersion: remote.version };
        }
        return { checked: true, upToDate: true, version: localVer };
      })
      .catch(() => ({ checked: false, reason: "network" }));
  }

  function checkNow() {
    if (!isSupportedEnv()) return Promise.resolve({ checked: false, reason: "offline_protocol" });
    if (registration && typeof registration.update === "function") {
      registration.update().catch(() => {});
    }
    return checkVersionJson(true);
  }

  function flushPendingUpdate() {
    if (pendingVersion && isSafeToReload()) {
      applyUpdate(pendingVersion);
    }
  }

  function init(opts) {
    if (initialized) return;
    initialized = true;
    if (opts && typeof opts === "object") {
      callbacks.onBeforeReload = opts.onBeforeReload || null;
      callbacks.onToast = opts.onToast || null;
      callbacks.onManualReloadNeeded = opts.onManualReloadNeeded || null;
    }

    if (!isSupportedEnv()) return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        // Re-check version.json or reload safely when a new SW claims control
        if (pendingVersion) {
          applyUpdate(pendingVersion);
        } else {
          checkVersionJson(true);
        }
      });

      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
          .then((reg) => {
            registration = reg;
            reg.addEventListener("updatefound", () => {
              const installing = reg.installing;
              if (!installing) return;
              installing.addEventListener("statechange", () => {
                if (installing.state === "installed" && navigator.serviceWorker.controller) {
                  checkVersionJson(true);
                }
              });
            });
            reg.update().catch(() => {});
          })
          .catch(() => {});
      });
    }

    window.addEventListener("load", () => { checkVersionJson(true); });
    window.addEventListener("online", () => { checkNow(); });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) checkVersionJson(false);
    });
  }

  return {
    init: init,
    checkNow: checkNow,
    flushPendingUpdate: flushPendingUpdate,
    getBuildInfo: getBuildInfo,
    isSupportedEnv: isSupportedEnv
  };
})();
