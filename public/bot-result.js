/* Celebration popup: shown when a bot stops by itself: profit (celebration), loss or break-even.
   The run panel fires the 'td:bot-finished' event (see run-panel-store.ts). */
(function () {
    if (window.top !== window) return;
    var CSS = '#td-win{position:fixed;inset:0;z-index:2147482000;display:grid;place-items:center;padding:20px;background:rgba(2,6,23,.72);backdrop-filter:blur(4px);animation:tdw-in .25s ease-out}' +
        '#td-win *{box-sizing:border-box}' +
        '#td-win .c{position:relative;width:min(360px,100%);border-radius:24px;padding:30px 22px 22px;text-align:center;color:#fff;overflow:hidden;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;' +
        'background:radial-gradient(120% 80% at 50% 0%,#1E3A8A 0%,#14206B 45%,#0B1240 100%);border:1px solid rgba(125,211,252,.55);' +
        'box-shadow:0 0 0 1px rgba(56,189,248,.25),0 0 28px rgba(56,189,248,.45),0 0 70px rgba(99,102,241,.45),0 20px 60px rgba(0,0,0,.6);animation:tdw-pop .45s cubic-bezier(.2,1.3,.4,1),tdw-glow 3s ease-in-out infinite .5s}' +
        '#td-win .dots{position:absolute;inset:0;pointer-events:none}' +
        '#td-win .dots i{position:absolute;width:7px;height:7px;border-radius:50%;opacity:.0;animation:tdw-fall linear infinite}' +
        '#td-win .badge{position:relative;width:92px;height:92px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;font-size:44px;' +
        'background:radial-gradient(circle,#1D4ED8,#172554);border:3px solid #67E8F9;box-shadow:0 0 22px #22D3EE,0 0 50px rgba(99,102,241,.7),inset 0 0 18px rgba(34,211,238,.45);animation:tdw-pulse 2s ease-in-out infinite}' +
        '#td-win h2{position:relative;margin:0;font-size:32px;font-weight:800;letter-spacing:-.01em;text-shadow:0 0 18px rgba(103,232,249,.9),0 0 40px rgba(129,140,248,.8)}' +
        '#td-win .sub{position:relative;margin:6px 0 16px;font-weight:700;font-size:15px;color:#BAE6FD}' +
        '#td-win .box{position:relative;border-radius:16px;padding:14px 10px;margin-bottom:18px;background:rgba(15,23,42,.55);border:1px solid rgba(125,211,252,.45);box-shadow:inset 0 0 22px rgba(56,189,248,.18),0 0 18px rgba(99,102,241,.35)}' +
        '#td-win .box small{display:block;font-size:12px;letter-spacing:.16em;font-weight:700;color:#93C5FD}' +
        '#td-win .box b{display:block;margin-top:4px;font-size:38px;font-weight:800;color:#67E8F9;text-shadow:0 0 16px rgba(34,211,238,.85),0 0 34px rgba(34,211,238,.5)}' +
        '#td-win .box b.neg{color:#FDA4AF;text-shadow:0 0 16px rgba(251,113,133,.8),0 0 34px rgba(251,113,133,.45)}' +
        '#td-win button{position:relative;width:100%;min-height:50px;border:0;border-radius:14px;font:800 18px system-ui,sans-serif;color:#04122E;cursor:pointer;' +
        'background:linear-gradient(90deg,#22D3EE,#60A5FA 50%,#A78BFA);box-shadow:0 0 22px rgba(34,211,238,.6),0 0 44px rgba(167,139,250,.4)}' +
        '#td-win button:focus-visible{outline:3px solid #fff;outline-offset:2px}' +
        '#td-win .note{position:relative;margin:12px 0 0;font-size:11.5px;color:#93C5FD}' +
        '@keyframes tdw-in{from{opacity:0}to{opacity:1}}' +
        '@keyframes tdw-pop{from{transform:scale(.8);opacity:0}to{transform:none;opacity:1}}' +
        '@keyframes tdw-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}' +
        '@keyframes tdw-glow{0%,100%{filter:brightness(1)}50%{filter:brightness(1.18) saturate(1.2)}}' +
        '@keyframes tdw-fall{0%{transform:translateY(-12px);opacity:0}10%{opacity:.95}100%{transform:translateY(420px);opacity:0}}' +
        '@media (prefers-reduced-motion:reduce){#td-win *{animation-duration:.01s!important;animation-iteration-count:1!important}}';
    var COLORS = ['#22D3EE', '#60A5FA', '#A78BFA', '#F472B6', '#FFFFFF', '#38BDF8'];
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function show(d) {
        var old = document.getElementById('td-win'); if (old) old.remove();
        if (!document.getElementById('td-win-css')) { var st = document.createElement('style'); st.id = 'td-win-css'; st.textContent = CSS; document.head.appendChild(st); }
        var dots = '';
        for (var i = 0; i < 26; i++) {
            dots += '<i style="left:' + Math.round(Math.random() * 100) + '%;background:' + COLORS[i % COLORS.length] + ';animation-duration:' + (2.6 + Math.random() * 2.4).toFixed(1) + 's;animation-delay:' + (Math.random() * 2.5).toFixed(1) + 's;box-shadow:0 0 8px ' + COLORS[i % COLORS.length] + '"></i>';
        }
        var amt = Number(d.profit); if (!isFinite(amt)) return;
        var win = amt > 0, loss = amt < 0;
        var label = win ? 'Bot finished in profit' : loss ? 'Bot finished with a loss' : 'Bot finished at break-even';
        var el = document.createElement('div'); el.id = 'td-win'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', label);
        el.innerHTML = '<div class="c"><div class="dots">' + (win ? dots : '') + '</div><div class="badge">' + (win ? '🎉' : loss ? '📉' : '➖') + '</div><h2>' + (win ? 'Congratulations!' : 'Bot finished') + '</h2>' +
            '<p class="sub">' + (win ? '🎯 Your bot finished in profit' : loss ? 'Your bot finished with a loss' : 'Your bot finished at break-even') + '</p>' +
            '<div class="box"><small>' + (win ? 'TOTAL PROFIT' : loss ? 'TOTAL LOSS' : 'TOTAL RESULT') + '</small><b' + (loss ? ' class="neg"' : '') + '>' + (win ? '+' : loss ? '-' : '') + Math.abs(amt).toFixed(2) + ' ' + esc(d.currency || 'USD') + '</b></div>' +
            '<button type="button" id="td-win-ok">OK</button><p class="note">Past results do not guarantee future ones. Trade only what you can afford to lose.</p></div>';
        document.body.appendChild(el);
        var close = function () { el.remove(); };
        el.querySelector('#td-win-ok').onclick = close;
        el.addEventListener('click', function (e) { if (e.target === el) close(); });
        document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
        setTimeout(function () { var b = el.querySelector('#td-win-ok'); if (b) b.focus(); }, 50);
    }
    window.addEventListener('td:bot-finished', function (e) { if (e && e.detail) show(e.detail); });
    window.tdShowWin = show;
})();
