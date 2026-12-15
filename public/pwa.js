(function () {
    if (window.top !== window) return;
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
    }
    var standalone = window.matchMedia && matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (standalone) return;
    var ev = null, btn = null;
    function dismissed() { try { return sessionStorage.getItem('td.pwa.no') === '1'; } catch (e) { return false; } }
    function show() {
        if (btn || !ev || dismissed()) return;
        btn = document.createElement('div');
        btn.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:1500;display:flex;gap:6px;align-items:center;background:#2a0f63;color:#fff;border:1px solid #7c4dff;border-radius:999px;padding:6px 8px 6px 14px;font:700 14px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.4)';
        btn.innerHTML = '<span>Install Joytrader app</span><button id="pwa-go" style="background:#22c55e;color:#04210f;border:0;border-radius:999px;padding:7px 14px;font:800 13px system-ui;cursor:pointer">Install</button><button id="pwa-x" aria-label="Close" style="background:none;border:0;color:#fff;font-size:16px;padding:4px 8px;cursor:pointer">✕</button>';
        document.body.appendChild(btn);
        btn.querySelector('#pwa-go').onclick = function () { ev.prompt(); ev = null; btn.remove(); };
        btn.querySelector('#pwa-x').onclick = function () { try { sessionStorage.setItem('td.pwa.no', '1'); } catch (e) {} btn.remove(); };
    }
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ev = e; if (document.body) show(); else document.addEventListener('DOMContentLoaded', show); });
    window.addEventListener('appinstalled', function () { if (btn) btn.remove(); ev = null; });
})();
