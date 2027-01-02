import React, { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { api_base } from '@/external/bot-skeleton/services/api/api-base';
import { useStore } from '@/hooks/useStore';
import './chart-switcher.scss';

const KEY = 'td.chartview';
const EO_KEY = 'td.chart.eo';
const DERIV_CHARTS_URL = 'https://charts.deriv.com/deriv?hide-signup=true';

/**
 * Chart page with two views: the built-in Deriv chart (default) and the Deriv TradingView chart
 * (charts.deriv.com). The TradingView page only loads the first time it is opened.
 */
type TBuyRequest = { rid: number; price: number; parameters: Record<string, unknown> };

const ChartSwitcher = observer(({ children }: { children: React.ReactNode }) => {
    const { client, transactions } = useStore();
    const eo_frame = React.useRef<HTMLIFrameElement>(null);
    const eo_tracked = React.useRef<Set<number>>(new Set());
    const eo_post = React.useCallback((message: Record<string, unknown>) => {
        eo_frame.current?.contentWindow?.postMessage({ source: 'td-eo', ...message }, window.location.origin);
    }, []);
    const eo_account = React.useCallback(() => {
        eo_post({
            type: 'account',
            account: {
                connected: !!client?.loginid && !!api_base.api,
                loginid: client?.loginid ?? '',
                currency: client?.currency ?? 'USD',
                balance: client?.balance ?? '',
                is_virtual: !!client?.is_virtual,
            },
        });
    }, [client, eo_post]);
    React.useEffect(() => {
        eo_account();
    }, [eo_account, client?.loginid, client?.balance, client?.currency, client?.is_virtual]);
    // results of the trades the Even/Odd panel placed
    React.useEffect(() => {
        if (!api_base.api) return undefined;
        const subscription = api_base.api.onMessage().subscribe(({ data }: { data: any }) => {
            if (data?.msg_type !== 'proposal_open_contract') return;
            const contract = data.proposal_open_contract;
            if (!contract || !eo_tracked.current.has(Number(contract.contract_id))) return;
            try {
                transactions.onBotContractEvent({ accountID: api_base.account_info?.loginid, ...contract });
            } catch (e) {
                // the panel still gets its result below
            }
            eo_post({
                type: 'poc',
                contract: {
                    contract_id: contract.contract_id,
                    is_sold: contract.is_sold,
                    status: contract.status,
                    profit: contract.profit,
                },
            });
        });
        return () => subscription?.unsubscribe?.();
    }, [eo_post, client?.loginid, transactions]);
    // buy requests from the panel. It never sees a token: trades go through the account you are logged in with.
    React.useEffect(() => {
        const onMessage = (e: MessageEvent) => {
            if (e.origin !== window.location.origin || e.source !== eo_frame.current?.contentWindow) return;
            const m = e.data;
            if (!m || m.source !== 'td-eo-page') return;
            if (m.type === 'ready') {
                eo_account();
                return;
            }
            if (m.type !== 'buy' || !Array.isArray(m.requests)) return;
            (m.requests as TBuyRequest[]).slice(0, 1).forEach(r => {
                if (!api_base.api || !client?.loginid) {
                    eo_post({ type: 'buy-error', rid: r.rid, message: 'Log in to Joytrader first' });
                    return;
                }
                const price = Number(r.price);
                const parameters = { ...r.parameters, currency: client.currency || 'USD', amount: price };
                Promise.resolve(api_base.api.send({ buy: '1', price, parameters }))
                    .then((res: any) => {
                        const id = res?.buy?.contract_id;
                        if (id) {
                            eo_tracked.current.add(Number(id));
                            eo_post({ type: 'bought', rid: r.rid, contract_id: id });
                            api_base.api?.send({ proposal_open_contract: 1, contract_id: id });
                        } else {
                            eo_post({ type: 'buy-error', rid: r.rid, message: res?.error?.message ?? 'Not accepted' });
                        }
                    })
                    .catch((err: any) =>
                        eo_post({ type: 'buy-error', rid: r.rid, message: err?.error?.message ?? err?.message ?? 'Not accepted' })
                    );
            });
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [client, eo_post, eo_account]);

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
                <iframe
                    ref={eo_frame}
                    className='chart-switcher__eo'
                    title='Even/Odd timer'
                    src='/eo-panel.html'
                    onLoad={eo_account}
                />
            )}
        </div>
    );
});

export default ChartSwitcher;
