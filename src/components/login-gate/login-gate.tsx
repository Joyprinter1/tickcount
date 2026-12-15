import React from 'react';
import { generateOAuthURL } from '@/components/shared';

/** True when this browser already holds a Deriv login (the same keys the app saves on login and clears on logout). */
export const hasStoredLogin = (): boolean => {
    try {
        const keys = ['active_loginid', 'authToken', 'auth_info', 'clientAccounts'];
        if (keys.some(k => !!localStorage.getItem(k))) return true;
        if (sessionStorage.getItem('deriv_accounts') || sessionStorage.getItem('auth_info')) return true;
        const list = JSON.parse(localStorage.getItem('accountsList') ?? '{}');
        return Object.keys(list || {}).length > 0;
    } catch (e) {
        return false;
    }
};

type TProps = { onClose: () => void };

/** "Log in first" dialog shown when someone who is not logged in taps a page of the site. */
const LoginGate = ({ onClose }: TProps) => {
    const [busy, setBusy] = React.useState(false);
    const go = async (mode?: 'registration') => {
        try {
            setBusy(true);
            const url = await generateOAuthURL(mode);
            if (url) window.location.replace(url);
            else setBusy(false);
        } catch (e) {
            setBusy(false);
        }
    };
    return (
        <div
            role='dialog'
            aria-modal='true'
            aria-label='Log in first'
            onClick={onClose}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 2000,
                background: 'rgba(0,0,0,.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
            }}
        >
            <div
                onClick={e => e.stopPropagation()}
                style={{
                    width: 'min(380px, 100%)',
                    background: 'var(--general-main-1, #fff)',
                    color: 'var(--text-general, #0e0e0e)',
                    borderRadius: 16,
                    padding: 22,
                    boxShadow: '0 20px 50px rgba(0,0,0,.45)',
                    textAlign: 'center',
                }}
            >
                <div style={{ fontSize: 40, lineHeight: 1 }} aria-hidden='true'>
                    🔒
                </div>
                <div style={{ fontSize: 20, fontWeight: 800, margin: '10px 0 6px' }}>Log in first</div>
                <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.5, opacity: 0.85 }}>
                    Log in or sign up with Deriv to use the Joytrader signals, bots and tools. It is free and takes a
                    minute.
                </p>
                <div style={{ display: 'flex', gap: 10 }}>
                    <button
                        type='button'
                        disabled={busy}
                        onClick={() => go()}
                        style={{
                            flex: 1,
                            minHeight: 46,
                            border: 0,
                            borderRadius: 10,
                            fontWeight: 800,
                            fontSize: 15,
                            cursor: 'pointer',
                            background: '#ff444f',
                            color: '#fff',
                        }}
                    >
                        Log in
                    </button>
                    <button
                        type='button'
                        disabled={busy}
                        onClick={() => go('registration')}
                        style={{
                            flex: 1,
                            minHeight: 46,
                            borderRadius: 10,
                            fontWeight: 800,
                            fontSize: 15,
                            cursor: 'pointer',
                            background: 'transparent',
                            color: 'inherit',
                            border: '1.5px solid currentColor',
                        }}
                    >
                        Sign up
                    </button>
                </div>
                <button
                    type='button'
                    onClick={onClose}
                    style={{ marginTop: 12, background: 'none', border: 0, cursor: 'pointer', fontSize: 13, opacity: 0.7, color: 'inherit' }}
                >
                    Not now
                </button>
            </div>
        </div>
    );
};

export default LoginGate;
