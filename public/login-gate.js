/* Joytrader: pages of the site open only for people who are logged in. If someone opens a page directly (outside the
   app) without a Deriv login on this browser, cover it with "Log in first". Uses the same keys the app saves on login. */
(function () {
    'use strict';
    function loggedIn() {
        try {
            var ks = ['active_loginid', 'authToken', 'auth_info', 'clientAccounts'];
            for (var i = 0; i < ks.length; i++) if (localStorage.getItem(ks[i])) return true;
            if (sessionStorage.getItem('deriv_accounts') || sessionStorage.getItem('auth_info')) return true;
            var list = JSON.parse(localStorage.getItem('accountsList') || '{}');
            return Object.keys(list || {}).length > 0;
        } catch (e) { return false; }
    }
    if (loggedIn()) return;
    function show() {
        var d = document.createElement('div');
        d.setAttribute('role', 'dialog');
        d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#0B1117;color:#E7EDF2;display:flex;align-items:center;justify-content:center;padding:20px;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center';
        d.innerHTML = '<div style="max-width:340px"><div style="font-size:42px">&#128274;</div><h2 style="margin:8px 0 6px;font-size:22px">Log in first</h2>' +
            '<p style="margin:0 0 18px;opacity:.85">Log in or sign up with Deriv on Joytrader to use the signals, bots and tools.</p>' +
            '<a href="/" target="_top" style="display:inline-block;background:#ff444f;color:#fff;text-decoration:none;font-weight:800;padding:13px 26px;border-radius:10px">Go to Joytrader</a></div>';
        document.body.appendChild(d);
        document.documentElement.style.overflow = 'hidden';
    }
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
