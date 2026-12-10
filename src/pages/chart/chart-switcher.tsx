import React, { useState } from 'react';

const KEY = 'td.chartview';
const DERIV_CHARTS_URL = 'https://charts.deriv.com/deriv?hide-signup=true';

/**
 * Chart page with two views: the built-in Deriv chart (default) and the Deriv TradingView chart
 * (charts.deriv.com). The TradingView page only loads the first time it is opened.
 */
const ChartSwitcher = ({ children }: { children: React.ReactNode }) => {
    const [view, setView] = useState<'smart' | 'tv'>(() => {
        try {
            return localStorage.getItem(KEY) === 'tv' ? 'tv' : 'smart';
        } catch {
            return 'smart';
        }
    });
    const [tv_opened, setTvOpened] = useState(view === 'tv');

    const pick = (v: 'smart' | 'tv') => {
        setView(v);
        if (v === 'tv') setTvOpened(true);
        try {
            localStorage.setItem(KEY, v);
        } catch {
            // ignore
        }
    };

    const btn = (v: 'smart' | 'tv', label: string) => (
        <button
            type='button'
            onClick={() => pick(v)}
            aria-pressed={view === v}
            style={{
                padding: '6px 14px',
                borderRadius: 16,
                border: '1px solid var(--general-section-1, #444)',
                background: view === v ? 'var(--button-primary-default, #ff444f)' : 'transparent',
                color: view === v ? '#fff' : 'var(--text-general, inherit)',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
            }}
        >
            {label}
        </button>
    );

    return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 12px', flex: '0 0 auto' }}>
                {btn('smart', 'Deriv Chart')}
                {btn('tv', 'TradingView')}
                {view === 'tv' && (
                    <a
                        href='https://charts.deriv.com/deriv'
                        target='_blank'
                        rel='noopener noreferrer'
                        style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-general, inherit)' }}
                    >
                        Open in new tab
                    </a>
                )}
            </div>
            <div style={{ flex: '1 1 auto', minHeight: 0, position: 'relative' }}>
                <div style={{ height: '100%', display: view === 'smart' ? 'block' : 'none' }}>{children}</div>
                {tv_opened && (
                    <iframe
                        title='Deriv TradingView chart'
                        src={DERIV_CHARTS_URL}
                        style={{
                            width: '100%',
                            height: '100%',
                            border: 0,
                            background: '#fff',
                            display: view === 'tv' ? 'block' : 'none',
                        }}
                    />
                )}
            </div>
        </div>
    );
};

export default ChartSwitcher;
