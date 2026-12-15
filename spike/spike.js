// Spike page for build step 0. Standalone; not reused in the app (bouwplan step 0, DoD).
// Keys use the "spike:" prefix so they never collide with the app ("o7:/training/", B84).
'use strict';

(function () {
  var LOG_KEY = 'spike:log';
  var LOG_MAX = 2000;
  var BEEP_EVERY_MS = 60 * 1000;

  var $ = function (id) { return document.getElementById(id); };

  // ---- storage helpers (every access guarded, like the app will do) ----
  function read(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
  }

  // ---- log ----
  var logLines = [];
  try { logLines = JSON.parse(read(LOG_KEY) || '[]'); } catch (e) { logLines = []; }

  function stamp() {
    var d = new Date();
    var pad = function (n, w) { return String(n).padStart(w || 2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
      pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + '.' + pad(d.getMilliseconds(), 3);
  }
  function log(msg) {
    logLines.push(stamp() + ' ' + msg);
    if (logLines.length > LOG_MAX) logLines = logLines.slice(-LOG_MAX);
    write(LOG_KEY, JSON.stringify(logLines));
    renderLog();
  }
  function renderLog() {
    $('log').textContent = logLines.slice().reverse().join('\n');
  }

  // ---- wake lock ----
  var wakeLock = null;
  var wantWakeLock = false;
  function setWl(text) { $('wl-status').textContent = text; }

  async function requestWakeLock(reason) {
    if (!('wakeLock' in navigator)) { setWl('niet beschikbaar'); log('wakelock: API niet beschikbaar'); return; }
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      setWl('actief');
      log('wakelock: aangevraagd (' + reason + '), actief');
      wakeLock.addEventListener('release', function () {
        setWl('vrijgegeven');
        log('wakelock: release-event (visibility=' + document.visibilityState + ')');
      });
    } catch (e) {
      setWl('geweigerd: ' + e.name);
      log('wakelock: geweigerd (' + reason + '): ' + e.name + ' ' + e.message);
    }
  }

  // ---- audio + vibrate ----
  var audioCtx = null;
  var startedAt = null;
  var lastBeepSlot = 0;
  var beeps = 0;

  function setAudio(text) { $('audio-status').textContent = text; }

  function startAudio() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) { setAudio('niet beschikbaar'); log('audio: AudioContext niet beschikbaar'); return; }
    if (!audioCtx) audioCtx = new Ctx();
    audioCtx.resume().then(function () {
      setAudio(audioCtx.state);
      log('audio: resume in tik, state=' + audioCtx.state);
    });
  }

  function beep(reason) {
    var visible = document.visibilityState === 'visible';
    if (!visible) { log('signaal: overgeslagen, pagina niet zichtbaar (' + reason + ')'); return; }
    var state = audioCtx ? audioCtx.state : 'geen';
    if (audioCtx && audioCtx.state === 'running') {
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0.6;
      osc.connect(gain); gain.connect(audioCtx.destination);
      var t = audioCtx.currentTime;
      osc.start(t); osc.stop(t + 0.6);
    }
    var vib = 'niet beschikbaar';
    if (typeof navigator.vibrate === 'function') vib = String(navigator.vibrate([400, 150, 400]));
    $('vib-status').textContent = vib;
    beeps += 1;
    $('beeps').textContent = String(beeps);
    setAudio(state);
    log('signaal: ' + reason + ', audio.state=' + state + ', vibrate()=' + vib);
  }

  function tick() {
    if (startedAt === null) return;
    var elapsed = Date.now() - startedAt;
    var s = Math.floor(elapsed / 1000);
    $('elapsed').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    var slot = Math.floor(elapsed / BEEP_EVERY_MS);
    if (slot > lastBeepSlot) {
      // Only a boundary crossed just now gives a signal; after a hidden or frozen period the missed
      // ones are logged, never replayed (B63), so the log shows what the app would do.
      var justCrossed = slot === lastBeepSlot + 1 && elapsed - slot * BEEP_EVERY_MS < 2000;
      if (justCrossed) beep('minuut ' + slot);
      else log('signaal: minuut ' + (lastBeepSlot + 1) + '–' + slot + ' gemist (pagina was verborgen of bevroren), niet achteraf afgespeeld');
      lastBeepSlot = slot;
    }
  }

  // ---- storage test ----
  function renderStorage() {
    $('stored').textContent = read('spike:value') || '(leeg)';
    $('first-open').textContent = read('spike:firstOpen') || '(leeg)';
    $('opens').textContent = read('spike:opens') || '(leeg)';
  }
  function countOpen() {
    if (!read('spike:firstOpen')) write('spike:firstOpen', stamp());
    var n = parseInt(read('spike:opens') || '0', 10) + 1;
    var ok = write('spike:opens', String(n));
    log('opslag: opening ' + n + ', schrijven ' + (ok ? 'gelukt' : 'MISLUKT') + ', spike:value=' + (read('spike:value') || '(leeg)'));
  }
  function persistedCheck() {
    if (navigator.storage && navigator.storage.persisted) {
      navigator.storage.persisted().then(function (p) {
        $('persisted').textContent = String(p);
        log('opslag: persisted()=' + p);
      });
    } else {
      $('persisted').textContent = 'niet beschikbaar';
    }
  }
  var persistAsked = false;
  function askPersist() {
    if (persistAsked) return;
    persistAsked = true;
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().then(function (p) {
        $('persist').textContent = String(p);
        log('opslag: persist()=' + p);
      });
    } else {
      $('persist').textContent = 'niet beschikbaar';
    }
  }

  // ---- load measurement ----
  function navTiming() {
    var nav = performance.getEntriesByType('navigation')[0];
    var lines = [];
    if (nav) {
      lines.push('navigatie: type=' + nav.type + ', responseEnd=' + Math.round(nav.responseEnd) +
        ' ms, DOMContentLoaded=' + Math.round(nav.domContentLoadedEventEnd) + ' ms, load=' + Math.round(nav.loadEventEnd) +
        ' ms, transferSize=' + nav.transferSize + ' B');
    }
    performance.getEntriesByType('resource').forEach(function (r) {
      lines.push('bestand ' + r.name.split('/').pop() + ': duur=' + Math.round(r.duration) + ' ms, transferSize=' +
        r.transferSize + ' B, encodedBodySize=' + r.encodedBodySize + ' B');
    });
    var fcp = performance.getEntriesByName('first-contentful-paint')[0];
    if (fcp) lines.push('first-contentful-paint=' + Math.round(fcp.startTime) + ' ms');
    return lines;
  }

  async function measureLoad() {
    var lines = navTiming();
    var files = ['index.html', 'spike.js', 'spike.css', 'payload.json'];
    for (var i = 0; i < files.length; i++) {
      var t0 = performance.now();
      try {
        var res = await fetch(files[i], { cache: 'default' });
        var body = await res.text();
        var dt = Math.round(performance.now() - t0);
        lines.push(files[i] + ': status=' + res.status + ', ' + dt + ' ms, ' + body.length + ' tekens, cache-control=' +
          res.headers.get('cache-control') + ', etag=' + res.headers.get('etag') + ', age=' + res.headers.get('age') +
          ', last-modified=' + res.headers.get('last-modified') + ', content-encoding=' + res.headers.get('content-encoding'));
      } catch (e) {
        lines.push(files[i] + ': fout ' + e.name + ' ' + e.message);
      }
    }
    $('load').textContent = lines.join('\n');
    lines.forEach(function (l) { log('laden: ' + l); });
  }

  // ---- wiring ----
  document.addEventListener('DOMContentLoaded', function () {
    $('ua').textContent = navigator.userAgent;
    log('pagina geladen, visibility=' + document.visibilityState + ', ua=' + navigator.userAgent);
    countOpen();
    renderStorage();
    persistedCheck();
    renderLog();
    $('vis-status').textContent = document.visibilityState;
    // Load the budget-sized payload once at startup, as the app will load its bundle (architectuur §5.4).
    var p0 = performance.now();
    fetch('payload.json').then(function (r) { return r.json(); }).then(function (d) {
      log('laden: payload.json bij opstart, ' + d.items.length + ' items, ' + Math.round(performance.now() - p0) +
        ' ms, klaar op ' + Math.round(performance.now()) + ' ms na navigatiestart');
    }, function (e) { log('laden: payload.json fout ' + e.name); });
    window.addEventListener('load', function () {
      setTimeout(function () { $('load').textContent = navTiming().join('\n'); navTiming().forEach(function (l) { log('laden: ' + l); }); }, 0);
    });

    $('start').addEventListener('click', function () {
      startedAt = Date.now();
      lastBeepSlot = 0;
      wantWakeLock = true;
      log('tik: start');
      startAudio();
      requestWakeLock('tik');
      askPersist();
    });
    $('beep-now').addEventListener('click', function () { if (!audioCtx) startAudio(); beep('handmatig'); });
    $('store-write').addEventListener('click', function () {
      var v = 'geschreven ' + stamp();
      var ok = write('spike:value', v);
      log('opslag: spike:value schrijven ' + (ok ? 'gelukt' : 'MISLUKT'));
      renderStorage();
      askPersist();
    });
    $('load-measure').addEventListener('click', measureLoad);
    $('log-clear').addEventListener('click', function () { logLines = []; write(LOG_KEY, '[]'); renderLog(); });
    $('log-copy').addEventListener('click', function () {
      var text = logLines.join('\n');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () { $('copy-status').textContent = 'Gekopieerd (' + logLines.length + ' regels).'; },
          function (e) { $('copy-status').textContent = 'Kopiëren mislukt: ' + e.name; });
      } else {
        $('copy-status').textContent = 'Kopiëren niet beschikbaar.';
      }
    });
    $('taps-reset').addEventListener('click', function () { $('taps').textContent = '0'; log('tikteller: op 0'); });

    var taps = 0;
    document.addEventListener('pointerdown', function (ev) {
      if (ev.target && ev.target.tagName === 'BUTTON') return;
      taps += 1;
      $('taps').textContent = String(taps);
      log('tik buiten knop #' + taps + ' op (' + Math.round(ev.clientX) + ',' + Math.round(ev.clientY) + ')');
    });

    document.addEventListener('visibilitychange', function () {
      $('vis-status').textContent = document.visibilityState;
      log('visibilitychange: ' + document.visibilityState);
      if (document.visibilityState === 'visible') {
        if (audioCtx) log('audio na terugkeer: state=' + audioCtx.state);
        if (wantWakeLock && (wakeLock === null || wakeLock.released)) requestWakeLock('visibilitychange');
      }
    });
    window.addEventListener('pagehide', function (e) { log('pagehide, persisted=' + e.persisted); });
    document.addEventListener('freeze', function () { log('freeze'); });
    document.addEventListener('resume', function () { log('resume'); });

    setInterval(tick, 250);
  });
})();
