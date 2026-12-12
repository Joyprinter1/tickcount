type TTabsTitle = {
    [key: string]: string | number;
};

type TDashboardTabIndex = {
    [key: string]: number;
};

export const tabs_title: TTabsTitle = Object.freeze({
    WORKSPACE: 'Workspace',
    CHART: 'Chart',
});

export const DBOT_TABS: TDashboardTabIndex = Object.freeze({
    DASHBOARD: 0,
    BOT_BUILDER: 1,
    FREE_BOTS: 2,
    ANALYSIS: 3,
    SIGNALS: 4,
    DERIVSCOPE: 5,
    HEDGING: 6,
    BULK: 7,
    COPY_TRADING: 8,
    CHART: 9,
    ANALYZER: 10,
    SCANNER: 11,
    SCANNER_AI: 12,
    // Deriv's tutorials tab was removed; old links to it open the dashboard
    TUTORIAL: 0,
});

export const MAX_STRATEGIES = 10;

export const TAB_IDS = ['id-dbot-dashboard', 'id-bot-builder', 'id-free-bots', 'id-analysis', 'id-signals', 'id-derivscope', 'id-hedging', 'id-bulk', 'id-copy-trading', 'id-charts', 'id-analyzer', 'id-scanner', 'id-scanner-ai'];

export const DEBOUNCE_INTERVAL_TIME = 500;
