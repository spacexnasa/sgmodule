// 11v_request.js — optimized rewrite of Maasea youtube.request.js, NO third-party worker
// Behaviour-compatible with Maasea build 2026/7/12 22:44:32
// except: initplayback is never redirected to init-stream.maasea.workers.dev;
// it always falls back to /youtubei/v1/player, which 11v_response.js cleans locally.
(() => {
  "use strict";
  const CONFIG_KEY = "YouTubeConfig";
  const HOT_HASH = "x-youtube-hot-hash-data";
  const CONTENT_ENCODING = "content-encoding";
  const DEFAULT_PARAMS = { captionLang: "off", blockUpload: true, blockImmersive: true, blockShorts: false };

  // Shadowrocket: always use the Surge-compatible API ($persistentStore, $request.body)
  const isQuanX = false;
  let DEBUG = false;
  const log = (m) => DEBUG && console.log(m);

  // ---------- environment ----------
  const store = {
    read: (k) => (isQuanX ? $prefs.valueForKey(k) : $persistentStore.read(k)),
    write: (v, k) => (isQuanX ? $prefs.setValueForKey(v, k) : $persistentStore.write(v, k)),
  };
  function getJSON(k) {
    try { const v = store.read(k); return v ? JSON.parse(v) : {}; } catch { return {}; }
  }
  function readArgs() {
    let a = typeof $argument !== "undefined" ? $argument : undefined;
    if (typeof a === "string") {
      if (a.includes("{{{")) a = undefined;
      else { try { a = JSON.parse(a); } catch { a = undefined; } }
    }
    const params = { ...DEFAULT_PARAMS };
    if (a && typeof a === "object") {
      for (const k of Object.keys(params)) if (a[k] !== undefined) params[k] = a[k];
      DEBUG = a.debug === true || a.debug === "true";
    }
    return params;
  }
  function header(h, name) {
    for (const k in h) if (k.toLowerCase() === name) return h[k];
    return undefined;
  }

  // ---------- main ----------
  function platformKey() {
    const ua = header($request.headers || {}, "user-agent") || "";
    return ua.includes("music") ? "youtubeMusic" : "youtube";
  }

  function onLogEvent(cfg, key) {
    const hasKey = !!cfg[key]?.clientKey;
    const headers = { ...$request.headers };
    for (const k of Object.keys(headers)) {
      const l = k.toLowerCase();
      if (l === CONTENT_ENCODING || (!hasKey && l === HOT_HASH)) delete headers[k];
    }
    log("log_event: 剥离 content-encoding 头，并按缓存状态决定是否删 hot-hash 头");
    $done({ headers });
  }

  // Always answer initplayback with an empty 200 so the app falls back to
  // /youtubei/v1/player (handled locally by youtube.response.js). Nothing is sent anywhere.
  function onInitPlayback() {
    log("initplayback: 不使用 Worker，返回空响应以退回 v1/player");
    $done({ response: { status: 200, headers: { "Content-Type": "text/plain" }, body: new Uint8Array() } });
  }

  try {
    const params = readArgs();
    const url = $request.url;
    if (url.includes("log_event")) onLogEvent(getJSON(CONFIG_KEY), platformKey());
    else if (url.includes("initplayback")) onInitPlayback();
    else $done({});
  } catch (e) {
    console.log("youtube.request: " + e);
    $done({});
  }
})();
