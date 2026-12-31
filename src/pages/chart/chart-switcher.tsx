import React, { useState } from 'react';
import './chart-switcher.scss';

const KEY = 'td.chartview';
const EO_KEY = 'td.chart.eo';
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
    // Even/Odd timer panel under the chart: open by default, remembered once the person closes it.
    const [eo_open, setEoOpen] = useState<boolean>(() => {
        try {
            return localStorage.getItem(EO_KEY) !== '0';
        } catch {
            return true;
        }
    });
    const toggleEo = () => {
        const next = !eo_open;
        setEoOpen(next);
        try {
            localStorage.setItem(EO_KEY, next ? '1' : '0');
        } catch {
            // ignore
        }
    };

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
        <div className='chart-switcher'>
            <div className='chart-switcher__bar'>
                {btn('smart', 'Deriv Chart')}
                {btn('tv', 'TradingView')}
                <button
                    type='button'
                    onClick={toggleEo}
                    aria-pressed={eo_open}
                    className='chart-switcher__eo-btn'
                    style={{
                        padding: '6px 14px',
                        borderRadius: 16,
                        border: '1px solid var(--general-section-1, #444)',
                        background: eo_open ? 'var(--button-primary-default, #ff444f)' : 'transparent',
                        color: eo_open ? '#fff' : 'var(--text-general, inherit)',
                        fontWeight: 600,
                        fontSize: 13,
                        cursor: 'pointer',
                    }}
                >
                    Even/Odd timer
                </button>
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
            <div className='chart-switcher__body'>
                <div className='chart-switcher__pane' style={{ display: view === 'smart' ? 'block' : 'none' }}>
                    {children}
                </div>
                {tv_opened && (
                    <iframe
                        className='chart-switcher__frame'
                        title='Deriv TradingView chart'
                        src={DERIV_CHARTS_URL}
                        style={{ display: view === 'tv' ? 'block' : 'none' }}
                    />
                )}
            </div>
            {eo_open && (
                <iframe className='chart-switcher__eo' title='Even/Odd timer' src='/eo-panel.html' />
            )}
        </div>
    );
};

export default ChartSwitcher;
