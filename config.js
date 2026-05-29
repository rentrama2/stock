/**
 * ALPHA TERMINAL - Configuration Management Engine
 * จัดการข้อมูลหน่วยความจำจำลอง (LocalStorage) บนบราวเซอร์
 */
const Config = {
    getOpenAIKey: () => localStorage.getItem('ALPHA_KEY_OPENAI') || '',
    getTwelveDataKey: () => localStorage.getItem('ALPHA_KEY_TWELVE') || '',
    getFinnhubKey: () => localStorage.getItem('ALPHA_KEY_FINNHUB') || '',

    saveKeys: (keys) => {
        if(keys.openai !== undefined) localStorage.setItem('ALPHA_KEY_OPENAI', keys.openai);
        if(keys.twelve !== undefined) localStorage.setItem('ALPHA_KEY_TWELVE', keys.twelve);
        if(keys.finnhub !== undefined) localStorage.setItem('ALPHA_KEY_FINNHUB', keys.finnhub);
    },

    // ระบบดึงและบันทึก Watchlist ส่วนตัว
    getWatchlist: () => {
        const stored = localStorage.getItem('ALPHA_WATCHLIST');
        if (stored) return JSON.parse(stored);
        
        const defaultList = [
            { ticker: 'NVDA', type: 'stock' },
            { ticker: 'AAPL', type: 'stock' },
            { ticker: 'QQQ', type: 'etf' },
            { ticker: 'VTI', type: 'etf' }
        ];
        localStorage.setItem('ALPHA_WATCHLIST', JSON.stringify(defaultList));
        return defaultList;
    },

    saveWatchlist: (list) => {
        localStorage.setItem('ALPHA_WATCHLIST', JSON.stringify(list));
    }
};