import { getRoundedNumber } from '@/components/shared';
import { observer as globalObserver } from '../../../utils/observer';
import { api_base } from '../../api/api-base';
import { contract as broadcastContract, contractStatus } from '../utils/broadcast';
import { openContractReceived, sell } from './state/actions';

export default Engine =>
    class OpenContract extends Engine {
        observeOpenContract() {
            if (!api_base.api) return;
            const subscription = api_base.api.onMessage().subscribe(({ data }) => {
                if (data.msg_type === 'proposal_open_contract') {
                    const contract = data.proposal_open_contract;

                    // Tickdesk hedging: the second leg is bought next to the main contract (see Purchase.js).
                    const hid = this.hedgeContractId;
                    if (hid && hid !== 'pending' && contract?.contract_id === hid) {
                        this.hedgeData = contract;
                        // Show the hedge leg as its own row (own stake and result) in Transactions.
                        broadcastContract({ accountID: api_base.account_info.loginid, ...contract });
                        if (contract.is_sold && this.bulkDone?.() !== false) this.flushHedge();
                        return;
                    }

                    // Bulk trading: extra identical contracts bought next to the main one (see Purchase.js).
                    if (contract && this.bulkIds && this.bulkIds.includes(contract.contract_id)) {
                        this.bulkData[contract.contract_id] = contract;
                        broadcastContract({ accountID: api_base.account_info.loginid, ...contract });
                        if (contract.is_sold) this.afterBulkLeg();
                        return;
                    }

                    if (!contract || !this.expectedContractId(contract?.contract_id)) {
                        return;
                    }

                    // Wait until both legs of a hedge have finished, then report them as one trade.
                    if (contract.is_sold && ((this.hedgeContractId && !this.hedgeData?.is_sold) || !this.bulkDone?.())) {
                        this.hedgeWaiting = contract;
                        clearTimeout(this.hedgePoll);
                        this.hedgePoll = setTimeout(() => {
                            if (!this.hedgeWaiting) return;
                            if (this.hedgeContractId && this.hedgeContractId !== 'pending') {
                                api_base.api.send({ proposal_open_contract: 1, contract_id: this.hedgeContractId });
                            }
                            (this.bulkIds || []).forEach(id => {
                                if (!this.bulkData?.[id]?.is_sold) {
                                    api_base.api.send({ proposal_open_contract: 1, contract_id: id });
                                }
                            });
                            this.hedgePoll = setTimeout(() => {
                                this.hedgeContractId = '';
                                this.bulkIds = (this.bulkIds || []).filter(id => this.bulkData?.[id]?.is_sold);
                                this.bulkPending = 0;
                                this.flushHedge();
                            }, 20000);
                        }, 8000);
                        return;
                    }

                    this.processOpenContract(contract);
                }
            });
            api_base.pushSubscription(subscription);
        }

        flushHedge() {
            const waiting = this.hedgeWaiting;
            if (!waiting) return;
            this.hedgeWaiting = null;
            clearTimeout(this.hedgePoll);
            this.processOpenContract(waiting);
        }

        // Called when a bulk copy has finished (or failed). Once every leg is done the waiting main contract is reported.
        afterBulkLeg() {
            const hedgeOpen = this.hedgeContractId && !this.hedgeData?.is_sold;
            if (this.bulkDone() && !hedgeOpen) this.flushHedge();
        }

        mergeHedge(contract) {
            const h = this.hedgeData;
            const legs = [];
            if (this.hedgeContractId && h && h.is_sold) legs.push(h);
            (this.bulkIds || []).forEach(id => {
                if (this.bulkData?.[id]?.is_sold) legs.push(this.bulkData[id]);
            });
            if (!legs.length) return contract;
            const add = key => (Number(contract[key]) || 0) + legs.reduce((sum, l) => sum + (Number(l[key]) || 0), 0);
            return {
                ...contract,
                buy_price: add('buy_price'),
                sell_price: add('sell_price'),
                bid_price: add('bid_price'),
                payout: add('payout'),
                profit: Math.round(add('profit') * 100) / 100,
            };
        }

        processOpenContract(raw) {
            const contract = this.mergeHedge(raw);
            this.setContractFlags(contract);

            // The bot itself reasons about the combined result of both hedge legs (martingale, take profit...),
            // but the Transactions list shows each leg as its own contract.
            this.data.contract = contract;

            broadcastContract({ accountID: api_base.account_info.loginid, ...raw });

            if (this.isSold) {
                if (this.switchState) {
                    this.switchState.loss = Number(contract.profit) < 0;
                    const ex = String(contract.exit_tick_display_value ?? contract.exit_tick ?? '');
                    const dg = parseInt(ex.slice(-1), 10);
                    this.switchState.digit = Number.isNaN(dg) ? -1 : dg;
                    // Even/Odd recovery by analysis (variable PARITY|ANALYSIS): count the last 20 digits now, the next trade uses it.
                    try {
                        const sw = this.switchState;
                        sw.pick = '';
                        sw.pickNote = '';
                        Promise.resolve(this.getLastDigitList ? this.getLastDigitList() : [])
                            .then(list => {
                                const w = (Array.isArray(list) ? list : []).slice(-20);
                                if (w.length < 10) return;
                                const odd = w.filter(d => d % 2 === 1).length;
                                const even = w.length - odd;
                                const side = odd === even ? (sw.digit % 2 === 1 ? 'DIGITODD' : 'DIGITEVEN') : odd > even ? 'DIGITODD' : 'DIGITEVEN';
                                sw.pick = side;
                                sw.pickNote = 'Analysis of the last ' + w.length + ' digits: ' + even + ' even, ' + odd + ' odd. Recovering with ' + (side === 'DIGITODD' ? 'Odd' : 'Even');
                            })
                            .catch(() => {});
                    } catch (e) {
                        // never let analysis affect the bot
                    }
                }
                // Journal: how the last ticks ran and the digit the trade finished on (every bot)
                try {
                    const exitTxt = String(contract.exit_tick_display_value ?? contract.exit_tick ?? '');
                    const exitDigit = parseInt(exitTxt.slice(-1), 10);
                    const won = Number(contract.profit) >= 0;
                    const barrier = /^DIGIT(MATCH|DIFF|OVER|UNDER)$/.test(String(contract.contract_type ?? ''))
                        ? ' · barrier ' + String(contract.barrier ?? '')
                        : '';
                    Promise.resolve(this.getLastDigitList ? this.getLastDigitList() : [])
                        .then(list => {
                            const recent = (Array.isArray(list) ? list : []).slice(-12).join(',');
                            globalObserver.emit('ui.log.notify', {
                                className: 'journal__text--info',
                                message:
                                    (won ? 'WON' : 'LOST') +
                                    ' · exit digit ' +
                                    (Number.isNaN(exitDigit) ? '?' : exitDigit) +
                                    barrier +
                                    (recent ? ' · last digits: ' + recent : ''),
                            });
                        })
                        .catch(() => {});
                } catch (e) {
                    // never let logging affect the bot
                }
                this.contractId = '';
                this.hedgeContractId = '';
                this.hedgeData = null;
                this.bulkIds = [];
                this.bulkData = {};
                this.bulkPending = 0;
                clearTimeout(this.transaction_recovery_timeout);
                this.updateTotals(contract);
                contractStatus({
                    id: 'contract.sold',
                    data: contract.transaction_ids.sell,
                    contract,
                });

                if (this.afterPromise) {
                    this.afterPromise();
                }

                this.store.dispatch(sell());
            } else {
                this.store.dispatch(openContractReceived());
            }
        }

        waitForAfter() {
            return new Promise(resolve => {
                this.afterPromise = resolve;
            });
        }

        setContractFlags(contract) {
            const { is_expired, is_valid_to_sell, is_sold, entry_tick } = contract;

            this.isSold = Boolean(is_sold);
            this.isSellAvailable = !this.isSold && Boolean(is_valid_to_sell);
            this.isExpired = Boolean(is_expired);
            this.hasEntryTick = Boolean(entry_tick);
        }

        expectedContractId(contractId) {
            return this.contractId && contractId === this.contractId;
        }

        getSellPrice() {
            const { bid_price: bidPrice, buy_price: buyPrice, currency } = this.data.contract;
            return getRoundedNumber(Number(bidPrice) - Number(buyPrice), currency);
        }
    };
