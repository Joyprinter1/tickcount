import React from 'react';
import { observer } from 'mobx-react-lite';
import { api_base } from '@/external/bot-skeleton/services/api/api-base';
import { useStore } from '@/hooks/useStore';

type TBuyRequest = { rid: number; price: number; parameters: Record<string, unknown> };

/**
 * Bulk Trader tab. The page itself (public/bulk-trader.html) never sees a token: it asks this component, which
 * trades through the account the user is already logged in with (the same connection the bots use).
 */
const BulkTrader = observer(() => {
    const { client, transactions } = useStore();
    const frame = React.useRef<HTMLIFrameElement>(null);
    const tracked = React.useRef<Set<number>>(new Set());

    const post = React.useCallback((message: Record<string, unknown>) => {
        frame.current?.contentWindow?.postMessage({ source: 'td-bulk', ...message }, window.location.origin);
    }, []);

    const sendAccount = React.useCallback(() => {
        const connected = !!client?.loginid && !!api_base.api;
        post({
            type: 'account',
            account: {
                connected,
                loginid: client?.loginid ?? '',
                currency: client?.currency ?? 'USD',
                balance: client?.balance ?? '',
                is_virtual: !!client?.is_virtual,
            },
        });
    }, [client, post]);

    // keep the page informed about the account and balance
    React.useEffect(() => {
        sendAccount();
    }, [sendAccount, client?.loginid, client?.balance, client?.currency, client?.is_virtual]);

    // contract results for the trades placed from this page
    React.useEffect(() => {
        if (!api_base.api) return undefined;
        const subscription = api_base.api.onMessage().subscribe(({ data }: { data: any }) => {
            if (data?.msg_type !== 'proposal_open_contract') return;
            const contract = data.proposal_open_contract;
            if (!contract || !tracked.current.has(Number(contract.contract_id))) return;
            // Show the trade in the run panel (Transactions and Summary), the same way a bot's trades appear.
            try {
                transactions.onBotContractEvent({ accountID: api_base.account_info?.loginid, ...contract });
            } catch (e) {
                // the page still gets its result below
            }
            post({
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
    }, [post, client?.loginid, transactions]);

    // buy requests from the page
    React.useEffect(() => {
        const onMessage = (e: MessageEvent) => {
            if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
            const m = e.data;
            if (!m || m.source !== 'td-bulk-page') return;
            if (m.type === 'ready') {
                sendAccount();
                return;
            }
            if (m.type !== 'buy' || !Array.isArray(m.requests)) return;
            const requests = (m.requests as TBuyRequest[]).slice(0, 100);
            requests.forEach(r => {
                if (!api_base.api || !client?.loginid) {
                    post({ type: 'buy-error', rid: r.rid, message: 'Log in to Joytrader first' });
                    return;
                }
                const price = Number(r.price);
                const parameters = { ...r.parameters, currency: client.currency || 'USD', amount: price };
                Promise.resolve(api_base.api.send({ buy: '1', price, parameters }))
                    .then((res: any) => {
                        const id = res?.buy?.contract_id;
                        if (id) {
                            tracked.current.add(Number(id));
                            post({ type: 'bought', rid: r.rid, contract_id: id });
                            api_base.api?.send({ proposal_open_contract: 1, contract_id: id });
                        } else {
                            post({ type: 'buy-error', rid: r.rid, message: res?.error?.message ?? 'Not accepted' });
                        }
                    })
                    .catch((err: any) =>
                        post({ type: 'buy-error', rid: r.rid, message: err?.error?.message ?? err?.message ?? 'Not accepted' })
                    );
            });
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [client, post, sendAccount]);

    return <iframe ref={frame} className='signals-frame' src='/bulk-trader.html' title='Bulk Trader' onLoad={sendAccount} />;
});

export default BulkTrader;
