/* Joytrader floating AI signal.
   Watches the last 100 ticks of every volatility market and shows the markets where the digits have lately leaned
   toward a trade (Over 2, Under 7, Over 4, Under 5, Even, Odd). Tapping the card loads a ready-made bot for that
   market into the Bot Builder (same message the Signals page uses), the user then presses Run.
   It only describes recent digits. It never predicts the next one. */
(function () {
    'use strict';
    if (window.top !== window || window.__tdAiSig) return;
    window.__tdAiSig = true;

    var WS_URL = 'wss://api.derivws.com/trading/v1/options/ws/public';
    var WIN = 100;
    var MARKETS = [
        ['R_10', 'Volatility 10 Index'], ['R_25', 'Volatility 25 Index'], ['R_50', 'Volatility 50 Index'],
        ['R_75', 'Volatility 75 Index'], ['R_100', 'Volatility 100 Index'],
        ['1HZ10V', 'Volatility 10 (1s) Index'], ['1HZ15V', 'Volatility 15 (1s) Index'], ['1HZ25V', 'Volatility 25 (1s) Index'],
        ['1HZ30V', 'Volatility 30 (1s) Index'], ['1HZ50V', 'Volatility 50 (1s) Index'], ['1HZ75V', 'Volatility 75 (1s) Index'],
        ['1HZ90V', 'Volatility 90 (1s) Index'], ['1HZ100V', 'Volatility 100 (1s) Index']
    ];
    // base = how often it happens by chance, min = the share of the last 100 digits needed to call it a signal
    var RULES = [
        { id: 'o2', label: 'Over 2', contract: 'DIGITOVER', kind: 'OVER', barrier: 2, base: 70, min: 78, test: function (d) { return d > 2; } },
        { id: 'u7', label: 'Under 7', contract: 'DIGITUNDER', kind: 'UNDER', barrier: 7, base: 70, min: 78, test: function (d) { return d < 7; } },
        { id: 'o4', label: 'Over 4', contract: 'DIGITOVER', kind: 'OVER', barrier: 4, base: 50, min: 62, test: function (d) { return d > 4; } },
        { id: 'u5', label: 'Under 5', contract: 'DIGITUNDER', kind: 'UNDER', barrier: 5, base: 50, min: 62, test: function (d) { return d < 5; } },
        { id: 'ev', label: 'Even', contract: 'DIGITEVEN', kind: 'EVEN', barrier: null, base: 50, min: 62, test: function (d) { return d % 2 === 0; } },
        { id: 'od', label: 'Odd', contract: 'DIGITODD', kind: 'ODD', barrier: null, base: 50, min: 62, test: function (d) { return d % 2 === 1; } }
    ];
    var BOT = { stake: 0.55, mult: 2, tp: 100, sl: 20, runs: 30 };

    function loggedIn() {
        try {
            var ks = ['active_loginid', 'authToken', 'auth_info', 'clientAccounts'];
            for (var i = 0; i < ks.length; i++) if (localStorage.getItem(ks[i])) return true;
            if (sessionStorage.getItem('deriv_accounts') || sessionStorage.getItem('auth_info')) return true;
            var list = JSON.parse(localStorage.getItem('accountsList') || '{}');
            return Object.keys(list || {}).length > 0;
        } catch (e) { return false; }
    }
    function get(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
    function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

    var data = {}; // symbol -> { digits:[], pip }
    MARKETS.forEach(function (m) { data[m[0]] = { digits: [], pip: 2 }; });
    var results = []; // every market's best rule, sorted
    var signals = []; // those that reach the signal line
    var shownKey = '', shownIdx = 0, dismissedAt = {}, seen = {}, popTimer = null, cycleTimer = null;
    var ws = null, retry = 0, dirty = false, open = false, listOpen = false;

    /* ---------- analysis ---------- */
    function analyse() {
        results = [];
        MARKETS.forEach(function (m) {
            var d = data[m[0]].digits.slice(-WIN);
            if (d.length < 50) return;
            var best = null;
            RULES.forEach(function (r) {
                var hit = 0;
                d.forEach(function (x) { if (r.test(x)) hit++; });
                var pct = hit * 100 / d.length;
                var sd = Math.sqrt(r.base * (100 - r.base) / d.length);
                var z = (pct - r.base) / sd;
                var item = { sym: m[0], name: m[1], rule: r, pct: pct, z: z, n: d.length, hot: pct >= r.min };
                if (!best || item.z > best.z) best = item;
            });
            results.push(best);
        });
        results.sort(function (a, b) { return b.z - a.z; });
        signals = results.filter(function (x) { return x.hot; });
    }
    function key(x) { return x.sym + ':' + x.rule.id; }

    /* ---------- feed ---------- */
    function connect() {
        if (ws || document.hidden) return;
        try { ws = new WebSocket(WS_URL); } catch (e) { later(); return; }
        var w = ws;
        w.onopen = function () {
            retry = 0;
            MARKETS.forEach(function (m) { w.send(JSON.stringify({ ticks_history: m[0], count: WIN, end: 'latest', style: 'ticks', subscribe: 1 })); });
        };
        w.onmessage = function (e) {
            var m; try { m = JSON.parse(e.data); } catch (x) { return; }
            if (m.msg_type === 'history' && m.history && m.echo_req && data[m.echo_req.ticks_history]) {
                var s = data[m.echo_req.ticks_history]; s.pip = m.pip_size || 2;
                s.digits = m.history.prices.map(function (q) { return +Number(q).toFixed(s.pip).slice(-1); });
                dirty = true;
            } else if (m.msg_type === 'tick' && m.tick && data[m.tick.symbol]) {
                var t = data[m.tick.symbol]; t.pip = m.tick.pip_size || t.pip;
                t.digits.push(+Number(m.tick.quote).toFixed(t.pip).slice(-1));
                if (t.digits.length > WIN + 20) t.digits.shift();
                dirty = true;
            }
        };
        w.onclose = function () { if (ws === w) { ws = null; later(); } };
        w.onerror = function () { try { w.close(); } catch (e) { /* ignore */ } };
    }
    function later() { if (document.hidden) return; retry = Math.min(retry + 1, 6); setTimeout(connect, 1000 * Math.pow(2, retry)); }
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) { var w = ws; ws = null; if (w) try { w.close(); } catch (e) { /* ignore */ } } else connect();
    });

    /* ---------- ui ---------- */
    var css = '#td-ai{position:fixed;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 104px);z-index:1000;display:flex;flex-direction:column;align-items:flex-end;gap:8px;font:13px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#EAF4EE;max-width:calc(100vw - 24px)}' +
        '#td-ai *{box-sizing:border-box}#td-ai button{font-family:inherit}' +
        '#td-ai .orb{width:46px;height:46px;border-radius:50%;border:2px solid #31C98A;background:radial-gradient(circle at 50% 40%,#12302A,#0A1713);color:#5CF0B0;font-weight:800;font-size:15px;letter-spacing:.5px;cursor:grab;touch-action:none;position:relative;box-shadow:0 4px 16px rgba(0,0,0,.4);padding:0}' +
        '#td-ai .orb b{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;border-radius:10px;background:#F2B544;color:#1A1303;font-size:11px;display:grid;place-items:center;padding:0 5px}' +
        '#td-ai .orb.on{animation:tdai 2.2s ease-in-out infinite}@keyframes tdai{50%{box-shadow:0 0 0 7px rgba(49,201,138,.18),0 4px 16px rgba(0,0,0,.4)}}' +
        '@media (prefers-reduced-motion:reduce){#td-ai .orb.on{animation:none}}' +
        '#td-ai .card{width:min(244px,calc(100vw - 24px));background:#0E1B17;border:1.5px solid #31C98A;border-radius:14px;padding:9px 11px;box-shadow:0 10px 30px rgba(0,0,0,.5);display:flex;flex-direction:column;gap:6px}' +
        '#td-ai .head{cursor:grab;touch-action:none;display:flex;align-items:center;gap:8px;font-size:11px;font-weight:800;letter-spacing:.6px}' +
        '#td-ai .tag{background:#12804F;color:#fff;border-radius:6px;padding:2px 7px;font-size:10.5px}' +
        '#td-ai .sp{flex:1}#td-ai .x{background:none;border:0;color:#9DB3A8;font-size:18px;cursor:pointer;line-height:1;padding:2px 4px}' +
        '#td-ai .mkt{font-size:14.5px;font-weight:800;color:#fff}' +
        '#td-ai .chips{display:flex;flex-wrap:wrap;gap:6px}' +
        '#td-ai .chip{background:#142A23;border-radius:8px;padding:2px 6px;font-weight:700;font-size:12px}' +
        '#td-ai .chip.ok{color:#5CF0B0}#td-ai .chip .t{color:#5CF0B0;margin-left:3px}' +
        '#td-ai .go{background:#31C98A;color:#06231A;border:0;border-radius:10px;min-height:36px;font-weight:800;font-size:13px;cursor:pointer;padding:6px 12px}' +
        '#td-ai .go:disabled{background:#26413A;color:#7C978B;cursor:default}' +
        '#td-ai .foot{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11px;color:#9DB3A8}' +
        '#td-ai .lnk{background:none;border:0;color:#7FE7BC;cursor:pointer;font:inherit;font-size:11.5px;text-decoration:underline;padding:2px 0}' +
        '#td-ai .dots{display:flex;gap:4px}#td-ai .dots i{width:6px;height:6px;border-radius:50%;background:#2B4A40}#td-ai .dots i.a{background:#5CF0B0}' +
        '#td-ai .list{max-height:34vh;overflow:auto;display:flex;flex-direction:column;gap:4px;border-top:1px solid #21382F;padding-top:6px}' +
        '#td-ai .row{display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:5px 6px;border-radius:8px;background:#11231D;cursor:pointer;border:0;color:inherit;text-align:left;font-family:inherit}' +
        '#td-ai .row.hot b{color:#5CF0B0}#td-ai .row span{color:#B9CCC2}' +
        '#td-ai .note{font-size:9.5px;color:#7F968B;line-height:1.35}';
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var root = document.createElement('div'); root.id = 'td-ai';
    // saved position (distance from the right and bottom edges), so the AI can be dragged anywhere
    function place(r, b) {
        var w = root.offsetWidth || 54, h = root.offsetHeight || 54;
        r = Math.max(4, Math.min(window.innerWidth - w - 4, r)); b = Math.max(4, Math.min(window.innerHeight - h - 4, b));
        root.style.right = r + 'px'; root.style.bottom = b + 'px'; return [r, b];
    }
    try { var pos = JSON.parse(get('td.aisig.pos', 'null')); if (pos) { root.style.right = pos[0] + 'px'; root.style.bottom = pos[1] + 'px'; } } catch (e) { /* ignore */ } root.setAttribute('aria-live', 'polite');
    document.body.appendChild(root);

    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function auto() { return get('td.aisig.auto', '1') !== '0'; }

    function marketChips(sym) {
        var d = data[sym].digits.slice(-WIN), out = '';
        RULES.forEach(function (r) {
            var hit = 0; d.forEach(function (x) { if (r.test(x)) hit++; });
            var pct = hit * 100 / d.length;
            if (pct >= r.min) out += '<span class="chip ok">' + r.label + ' ' + pct.toFixed(1) + '%<span class="t">&#10003;</span></span>';
        });
        return out;
    }
    function render() {
        var cur = signals.length ? signals[shownIdx % signals.length] : null;
        var html = '';
        if (open) {
            html += '<div class="card" role="dialog" aria-label="AI signal"><div class="head"><span style="color:#5CF0B0">AI SIGNAL</span>' +
                (cur ? '<span class="tag">TRADE NOW</span>' : '<span class="tag" style="background:#3A4A44">SCANNING</span>') +
                '<span class="sp"></span><button class="x" data-a="close" aria-label="Close">&times;</button></div>';
            if (cur) {
                html += '<div class="mkt">' + esc(cur.name) + '</div><div class="chips">' + marketChips(cur.sym) + '</div>' +
                    '<button class="go" data-a="load" data-i="' + (shownIdx % signals.length) + '">Tap to load this bot &rarr;</button>' +
                    '<div class="foot"><div class="dots">' + signals.slice(0, 8).map(function (s, i) { return '<i class="' + (i === shownIdx % signals.length ? 'a' : '') + '"></i>'; }).join('') + '</div>' +
                    '<span>' + signals.length + ' of ' + MARKETS.length + ' markets</span></div>';
            } else {
                html += '<div class="mkt" style="font-size:14px;font-weight:700">' + (results.length ? 'No market is leaning right now' : 'Reading ' + MARKETS.length + ' markets...') + '</div>';
            }
            html += '<div class="foot"><button class="lnk" data-a="list">' + (listOpen ? 'Hide' : 'Show') + ' all markets</button>' +
                '<button class="lnk" data-a="auto">Pop-up: ' + (auto() ? 'On' : 'Off') + '</button></div>';
            if (listOpen) {
                html += '<div class="list">' + results.map(function (x, i) {
                    return '<button class="row ' + (x.hot ? 'hot' : '') + '" data-a="load-r" data-i="' + i + '"><span>' + esc(x.name.replace(' Index', '')) + '</span><b>' + x.rule.label + ' ' + x.pct.toFixed(0) + '%' + (x.hot ? ' &#10003;' : '') + '</b></button>';
                }).join('') + '</div>';
            }
            html += '<div class="note">Based on the last ' + WIN + ' ticks of each market. It shows where digits have been, it does not predict the next digit. Test on Demo first.</div></div>';
        }
        html += '<button class="orb ' + (signals.length ? 'on' : '') + '" data-a="orb" aria-label="AI signal">AI' + (signals.length ? '<b>' + signals.length + '</b>' : '') + '</button>';
        root.innerHTML = html;
    }

    var drag = null, moved = false;
    root.addEventListener('pointerdown', function (e) {
        if (!e.target.closest('.orb, .head') || e.target.closest('.x')) return;
        var rc = root.getBoundingClientRect();
        drag = { x: e.clientX, y: e.clientY, r: window.innerWidth - rc.right, b: window.innerHeight - rc.bottom, id: e.pointerId }; moved = false;
    });
    window.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 8) return;
        moved = true;
        place(drag.r - dx, drag.b - dy);
    });
    function endDrag(e) {
        if (!drag) return;
        if (moved) {
            var rc = root.getBoundingClientRect();
            set('td.aisig.pos', JSON.stringify(place(window.innerWidth - rc.right, window.innerHeight - rc.bottom)));
            setTimeout(function () { moved = false; }, 0);
        }
        drag = null;
    }
    window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag);
    window.addEventListener('resize', function () { var rc = root.getBoundingClientRect(); place(window.innerWidth - rc.right, window.innerHeight - rc.bottom); });
    function load(x) {
        if (!x) return;
        var r = x.rule;
        window.postMessage({ type: 'tickdesk:signal', signal: {
            symbol: x.sym, name: x.name, contract: r.contract, kind: r.kind, barrier: r.barrier, trigger: [], runs: BOT.runs, ticks: 1,
            stake: BOT.stake, mult: BOT.mult, tp: BOT.tp, sl: BOT.sl, rate: Math.round(x.pct), base: r.base, at: Date.now()
        } }, window.location.origin);
        open = false; render();
    }
    root.addEventListener('click', function (e) {
        if (moved) { moved = false; return; }
        var b = e.target.closest('[data-a]'); if (!b) return;
        var a = b.getAttribute('data-a');
        if (a === 'orb') { open = !open; if (open) shownIdx = 0; render(); }
        else if (a === 'close') { open = false; if (signals[shownIdx % (signals.length || 1)]) dismissedAt[key(signals[shownIdx % signals.length])] = Date.now(); render(); }
        else if (a === 'load') load(signals[+b.getAttribute('data-i')]);
        else if (a === 'load-r') load(results[+b.getAttribute('data-i')]);
        else if (a === 'list') { listOpen = !listOpen; render(); }
        else if (a === 'auto') { set('td.aisig.auto', auto() ? '0' : '1'); render(); }
    });

    function tick() {
        // the signals are for logged-in users only: stay hidden and quiet until the user logs in
        if (!loggedIn()) {
            if (root.style.display !== 'none') { root.style.display = 'none'; open = false; }
            return;
        }
        if (root.style.display === 'none') { root.style.display = ''; dirty = true; }
        if (!dirty) return; dirty = false;
        analyse();
        // pop the card up when a market newly reaches the signal line
        var fresh = signals.filter(function (s) { return !seen[key(s)] && Date.now() - (dismissedAt[key(s)] || 0) > 90000; });
        var now = {}; signals.forEach(function (s) { now[key(s)] = 1; }); seen = now;
        if (fresh.length && auto() && !open) {
            open = true; shownIdx = signals.indexOf(fresh[0]);
            clearTimeout(popTimer); popTimer = setTimeout(function () { open = false; render(); }, 25000);
        }
        render();
    }
    // show the next market with a signal every few seconds while the card is open
    cycleTimer = setInterval(function () { if (open && signals.length > 1 && !listOpen) { shownIdx = (shownIdx + 1) % signals.length; render(); } }, 6000);
    setInterval(tick, 2000);
    render(); connect();
    window.__tdAiSigTest = { analyse: analyse, data: data, rules: RULES, get signals() { return signals; } };
})();
