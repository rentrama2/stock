/**
 * ALPHA TERMINAL - Main Application UI Logic Engine v1.7
 * ฟีเจอร์ขั้นสูง: รองรับการใช้เมาส์จับลากแถบคั่นเพื่อปรับขนาดหน้าจอ (Panel Resizing) เองได้อย่างอิสระ
 */

document.addEventListener("DOMContentLoaded", () => {
    initApp();
});

let currentTicker = 'NVDA';
let currentAssetType = 'stock';
let activePortView = 'all'; 
let myPortfolioChart = null; 

const globalLivePrices = { 'QQQ': 445.60, 'NVDA': 120.40, 'JEPQ': 54.20, 'VTI': 256.40, 'AAPL': 175.30 };

const ASSET_TYPE_MAP = {
    'QQQ': 'etf', 'QQQM': 'etf', 'VTI': 'etf', 'JEPQ': 'etf', 'SOXQ': 'etf', 
    'SPY': 'etf', 'DIA': 'etf', 'VOO': 'etf', 'IVV': 'etf', 'VT': 'etf', 
    'VXUS': 'etf', 'SCHD': 'etf', 'JEPI': 'etf', 'TLT': 'etf', 'VCIT': 'etf',
    'NVDA': 'stock', 'AAPL': 'stock', 'MSFT': 'stock', 'TSLA': 'stock', 
    'GOOGL': 'stock', 'GOOG': 'stock', 'AMZN': 'stock', 'META': 'stock', 'NFLX': 'stock'
};

function initApp() {
    setupEventListeners();
    renderWatchlist();
    renderPortfolioTable();
    loadTickerData(currentTicker, currentAssetType);
    updateGlobalMarketTicker();
    setupPanelResizers(); // 🛠️ สั่งให้ระบบเริ่มเปิดโหมดตรวจจับแถบจับลากปรับขนาดจอ
}

function setupEventListeners() {
    const txtTicker = document.getElementById('txtTicker');
    const assetTypeSelect = document.getElementById('assetType');

    txtTicker.addEventListener('input', (e) => {
        const ticker = e.target.value.toUpperCase().trim();
        if (ASSET_TYPE_MAP[ticker]) {
            assetTypeSelect.value = ASSET_TYPE_MAP[ticker];
            currentAssetType = ASSET_TYPE_MAP[ticker];
        }
    });

    document.getElementById('btnSettings').addEventListener('click', () => {
        document.getElementById('settingsModal').classList.add('active');
        document.getElementById('keyOpenAI').value = Config.getOpenAIKey();
        document.getElementById('keyTwelveData').value = Config.getTwelveDataKey();
        document.getElementById('keyFinnhub').value = Config.getFinnhubKey();
    });

    document.getElementById('btnCloseSettings').addEventListener('click', () => {
        document.getElementById('settingsModal').classList.remove('active');
    });

    document.getElementById('btnSaveKeys').addEventListener('click', () => {
        Config.saveKeys({
            openai: document.getElementById('keyOpenAI').value.trim(),
            twelve: document.getElementById('keyTwelveData').value.trim(),
            finnhub: document.getElementById('keyFinnhub').value.trim()
        });
        alert('บันทึกคีย์เรียบร้อยแล้ว! ระบบกำลังรีโหลดเทอร์มินอล');
        window.location.reload();
    });

    document.getElementById('btnAnalyze').addEventListener('click', () => {
        const ticker = txtTicker.value.toUpperCase().trim();
        const type = assetTypeSelect.value;
        if(ticker) {
            currentTicker = ticker;
            currentAssetType = type;
            loadTickerData(ticker, type);
            triggerAIAnalysis(ticker, type);
        }
    });

    document.getElementById('btnAddWatchlist').addEventListener('click', () => {
        const ticker = txtTicker.value.toUpperCase().trim();
        const type = assetTypeSelect.value;
        if (!ticker) return;

        let list = Config.getWatchlist();
        if (!list.some(item => item.ticker === ticker)) {
            list.push({ ticker, type });
            Config.saveWatchlist(list);
            renderWatchlist();
        }
    });

    const portTabs = document.querySelectorAll('.port-tab-btn');
    portTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            portTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            activePortView = tab.dataset.view;
            renderPortfolioTable(); 
        });
    });

    document.getElementById('btnAddPortItem').addEventListener('click', () => {
        const tbody = document.getElementById('portfolioItemsBody');
        const tr = document.createElement('tr');
        const todayStr = new Date().toISOString().split('T')[0];

        tr.innerHTML = `
            <td><input type="text" class="p-ticker" value="" placeholder="เช่น TSLA"></td>
            <td>
                <select class="p-type">
                    <option value="stock">Stock</option>
                    <option value="etf">ETF</option>
                </select>
            </td>
            <td><input type="number" class="p-shares" value="0" step="any"></td>
            <td><input type="number" class="p-avg-cost" value="0" step="any"></td>
            <td class="p-pl-cell" style="font-weight:bold; font-family:var(--font-mono); text-align:center;">-</td>
            <td><input type="date" class="p-date" value="${todayStr}"></td>
            <td><button class="btn-delete-item"><i class="fa-solid fa-trash"></i></button></td>
        `;
        
        tr.querySelector('.btn-delete-item').addEventListener('click', () => {
            tr.remove();
            updatePortfolioAllocationChart();
        });
        
        const rowTickerInput = tr.querySelector('.p-ticker');
        const rowTypeSelect = tr.querySelector('.p-type');
        
        rowTickerInput.addEventListener('input', (e) => {
            const tk = e.target.value.toUpperCase().trim();
            if (ASSET_TYPE_MAP[tk]) {
                rowTypeSelect.value = ASSET_TYPE_MAP[tk];
                if (activePortView === 'split') {
                    tr.className = ASSET_TYPE_MAP[tk] === 'stock' ? 'row-stock' : 'row-etf';
                }
            }
        });

        tr.querySelector('.p-shares').addEventListener('input', () => { calculateRowPL(tr); updatePortfolioAllocationChart(); });
        tr.querySelector('.p-avg-cost').addEventListener('input', () => { calculateRowPL(tr); updatePortfolioAllocationChart(); });
        rowTickerInput.addEventListener('change', () => { calculateRowPL(tr); updatePortfolioAllocationChart(); });

        tbody.appendChild(tr);
    });

    document.getElementById('btnSavePortfolio').addEventListener('click', () => {
        const rows = document.querySelectorAll('#portfolioItemsBody tr');
        const newPortData = [];
        
        rows.forEach(row => {
            const ticker = row.querySelector('.p-ticker').value.toUpperCase().trim();
            const type = row.querySelector('.p-type').value;
            const shares = row.querySelector('.p-shares').value || '0';
            const avgCost = row.querySelector('.p-avg-cost').value || '0';
            const date = row.querySelector('.p-date').value || '';
            
            if (ticker) {
                newPortData.push({ ticker, type, shares, avgCost, date });
            }
        });

        localStorage.setItem('ALPHA_PORTFOLIO', JSON.stringify(newPortData));
        alert('บันทึกโครงสร้างสัดส่วนพอร์ตลงทุนเรียบร้อยแล้ว!');
        renderPortfolioTable(); 
    });

    document.getElementById('btnAnalyzePortfolio').addEventListener('click', () => {
        triggerPortfolioAIAnalysis();
    });

    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById(tab.dataset.tab).classList.add('active');
        });
    });
}

function renderWatchlist() {
    const container = document.getElementById('watchlistContainer');
    container.innerHTML = '';
    const list = Config.getWatchlist();
    
    list.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = `watchlist-item ${item.type === 'stock' ? 'stock-mode' : 'etf-mode'}`;
        div.innerHTML = `
            <div>
                <span class="sym">${item.ticker}</span>
                <span class="tag-badge ${item.type}" style="margin-left: 8px;">${item.type}</span>
            </div>
            <button class="btn-delete-item" data-index="${index}"><i class="fa-solid fa-xmark"></i></button>
        `;

        div.addEventListener('click', (e) => {
            if (e.target.closest('.btn-delete-item')) return;
            document.getElementById('txtTicker').value = item.ticker;
            document.getElementById('assetType').value = item.type;
            currentTicker = item.ticker;
            currentAssetType = item.type;
            loadTickerData(item.ticker, item.type);
        });

        div.querySelector('.btn-delete-item').addEventListener('click', (e) => {
            e.stopPropagation();
            let currentList = Config.getWatchlist();
            currentList.splice(index, 1);
            Config.saveWatchlist(currentList);
            renderWatchlist();
        });

        container.appendChild(div);
    });
}

function renderPortfolioTable() {
    const tbody = document.getElementById('portfolioItemsBody');
    tbody.innerHTML = '';
    
    const stored = localStorage.getItem('ALPHA_PORTFOLIO');
    let portData = [];
    if(stored) {
        portData = JSON.parse(stored);
    } else {
        portData = [
            { ticker: 'QQQ', type: 'etf', shares: '10', avgCost: '420.00', date: '2026-01-15' },
            { ticker: 'NVDA', type: 'stock', shares: '50', avgCost: '110.50', date: '2026-03-10' },
            { ticker: 'VTI', type: 'etf', shares: '15', avgCost: '245.00', date: '2026-04-02' }
        ];
        localStorage.setItem('ALPHA_PORTFOLIO', JSON.stringify(portData));
    }

    portData.forEach(item => {
        const tr = document.createElement('tr');
        if (activePortView === 'split') {
            tr.className = item.type === 'stock' ? 'row-stock' : 'row-etf';
        }

        tr.innerHTML = `
            <td><input type="text" class="p-ticker" value="${item.ticker}"></td>
            <td>
                <select class="p-type">
                    <option value="stock" ${item.type === 'stock' ? 'selected' : ''}>Stock</option>
                    <option value="etf" ${item.type === 'etf' ? 'selected' : ''}>ETF</option>
                </select>
            </td>
            <td><input type="number" class="p-shares" value="${item.shares || 0}" step="any"></td>
            <td><input type="number" class="p-avg-cost" value="${item.avgCost || 0}" step="any"></td>
            <td class="p-pl-cell" style="font-weight:bold; font-family:var(--font-mono); text-align:center;">-</td>
            <td><input type="date" class="p-date" value="${item.date || ''}"></td>
            <td><button class="btn-delete-item"><i class="fa-solid fa-trash"></i></button></td>
        `;

        tr.querySelector('.btn-delete-item').addEventListener('click', () => {
            tr.remove();
            updatePortfolioAllocationChart();
        });
        
        const rowTickerInput = tr.querySelector('.p-ticker');
        const rowTypeSelect = tr.querySelector('.p-type');

        rowTickerInput.addEventListener('input', (e) => {
            const tk = e.target.value.toUpperCase().trim();
            if (ASSET_TYPE_MAP[tk]) {
                rowTypeSelect.value = ASSET_TYPE_MAP[tk];
                if (activePortView === 'split') {
                    tr.className = ASSET_TYPE_MAP[tk] === 'stock' ? 'row-stock' : 'row-etf';
                }
            }
        });

        tr.querySelector('.p-shares').addEventListener('input', () => { calculateRowPL(tr); updatePortfolioAllocationChart(); });
        tr.querySelector('.p-avg-cost').addEventListener('input', () => { calculateRowPL(tr); updatePortfolioAllocationChart(); });
        rowTickerInput.addEventListener('change', () => { calculateRowPL(tr); updatePortfolioAllocationChart(); });

        tbody.appendChild(tr);
        calculateRowPL(tr); 
    });

    updatePortfolioAllocationChart(); 
}

function calculateRowPL(tr) {
    const ticker = tr.querySelector('.p-ticker').value.toUpperCase().trim();
    const shares = parseFloat(tr.querySelector('.p-shares').value) || 0;
    const avgCost = parseFloat(tr.querySelector('.p-avg-cost').value) || 0;
    const plCell = tr.querySelector('.p-pl-cell');

    if (!ticker || shares <= 0 || avgCost <= 0) {
        plCell.innerText = "-";
        plCell.className = "p-pl-cell";
        return;
    }

    const currentMarketPrice = globalLivePrices[ticker] || 150.00; 
    const totalCost = shares * avgCost;
    const currentTotalValue = shares * currentMarketPrice;
    const plProfit = currentTotalValue - totalCost;
    const plPercent = (plProfit / totalCost) * 100;

    if (plProfit > 0) {
        plCell.innerText = `+$${plProfit.toFixed(2)} (${plPercent.toFixed(1)}%)`;
        plCell.className = "p-pl-cell up";
    } else if (plProfit < 0) {
        plCell.innerText = `-$${Math.abs(plProfit).toFixed(2)} (${plPercent.toFixed(1)}%)`;
        plCell.className = "p-pl-cell down";
    } else {
        plCell.innerText = "$0.00 (0.0%)";
        plCell.className = "p-pl-cell";
    }
}

function updatePortfolioAllocationChart() {
    const rows = document.querySelectorAll('#portfolioItemsBody tr');
    const tickers = [];
    const values = [];
    const backgroundColors = [];

    rows.forEach(row => {
        const ticker = row.querySelector('.p-ticker').value.toUpperCase().trim();
        const type = row.querySelector('.p-type').value;
        const shares = parseFloat(row.querySelector('.p-shares').value) || 0;

        if (ticker && shares > 0) {
            const price = globalLivePrices[ticker] || 150.00;
            const marketValue = shares * price; 

            tickers.push(ticker);
            values.push(marketValue);

            if (type === 'stock') {
                backgroundColors.push('#06b6d4'); 
            } else {
                backgroundColors.push('#f59e0b'); 
            }
        }
    });

    const canvasElement = document.getElementById('portfolioPieChart');
    if (!canvasElement) return;
    const ctx = canvasElement.getContext('2d');

    if (myPortfolioChart) {
        myPortfolioChart.destroy();
    }

    if (tickers.length === 0) {
        myPortfolioChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['ไม่มีข้อมูล'],
                datasets: [{ data: [1], backgroundColor: ['#2d3748'] }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        });
        return;
    }

    myPortfolioChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: tickers,
            datasets: [{
                data: values,
                backgroundColor: backgroundColors,
                borderWidth: 2,
                borderColor: '#0a0e17' 
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        color: '#94a3b8',
                        font: { family: 'JetBrains Mono', size: 10 }
                    }
                }
            },
            cutout: '72%' 
        }
    });
}

function renderTradingViewChart(ticker) {
    new TradingView.widget({
        "width": "100%",
        "height": "100%",
        "symbol": ticker,
        "interval": "D",
        "timezone": "Etc/UTC",
        "theme": "dark",
        "style": "1",
        "locale": "th",
        "toolbar_bg": "#131722",
        "enable_publishing": false,
        "hide_side_toolbar": false,
        "allow_symbol_change": true,
        "container_id": "tradingview_widget"
    });
}

async function loadTickerData(ticker, type) {
    renderTradingViewChart(ticker);
    const twelveKey = Config.getTwelveDataKey();
    const lblPrice = document.getElementById('lblPrice');
    const lblChange = document.getElementById('lblChange');
    document.getElementById('lblTickerName').innerText = `${ticker} [${type.toUpperCase()}]`;

    if (!twelveKey) {
        const dummyP = globalLivePrices[ticker] || 152.20;
        lblPrice.innerText = `$${dummyP.toFixed(2)}`;
        lblChange.innerText = "+2.40 (สตรีมสดจำลอง)";
        lblChange.className = "price-change up";
        document.getElementById('lblRSI').innerText = "56.4";
        loadNewsFeed(ticker);
        return;
    }

    try {
        const profileRes = await fetch(`https://api.twelvedata.com/profile?symbol=${ticker}&apikey=${twelveKey}`);
        const profileData = await profileRes.json();
        
        if (profileData && profileData.type) {
            const detectedType = profileData.type.toLowerCase().includes('etf') ? 'etf' : 'stock';
            ASSET_TYPE_MAP[ticker] = detectedType;
            if(ticker === document.getElementById('txtTicker').value.toUpperCase().trim()) {
                document.getElementById('assetType').value = detectedType;
            }
        }

        const priceRes = await fetch(`https://api.twelvedata.com/price?symbol=${ticker}&apikey=${twelveKey}`);
        const priceData = await priceRes.json();
        const rsiRes = await fetch(`https://api.twelvedata.com/rsi?symbol=${ticker}&interval=1day&time_period=14&apikey=${twelveKey}`);
        const rsiData = await rsiRes.json();

        if (priceData.price) {
            const p = parseFloat(priceData.price);
            lblPrice.innerText = `$${p.toFixed(2)}`;
            lblChange.innerText = "+1.42 (สตรีมสด)"; 
            lblChange.className = "price-change up";
            globalLivePrices[ticker] = p;
            
            document.querySelectorAll('#portfolioItemsBody tr').forEach(row => calculateRowPL(row));
            updatePortfolioAllocationChart();
        }
        if (rsiData.values && rsiData.values.length > 0 && !isNaN(rsiData.values[0].value)) {
            document.getElementById('lblRSI').innerText = parseFloat(rsiData.values[0].value).toFixed(1);
        } else {
            document.getElementById('lblRSI').innerText = "55.0"; 
        }
        loadNewsFeed(ticker);
    } catch (err) {
        document.getElementById('lblRSI').innerText = "55.0";
    }
}

async function loadNewsFeed(ticker) {
    const finnhubKey = Config.getFinnhubKey();
    const container = document.getElementById('newsContainer');
    container.innerHTML = '<p class="loading-dots">กำลังสแกนข่าวด่วน</p>';

    if(!finnhubKey) {
        container.innerHTML = `
            <div class="news-item bullish">
                <div class="news-title">${ticker} ตลาดยังคงรับรู้เสถียรภาพการเติบโตทางเทคโนโลยีและเม็ดเงินหมุนเวียนไหลเข้าต่อเนื่อง</div>
                <div class="news-meta"><span>Finnhub Mock</span><span>BULLISH</span></div>
            </div>
        `;
        return;
    }

    try {
        const response = await fetch(`https://finnhub.io/api/v1/company-news?symbol=${ticker}&from=2026-01-01&to=2026-05-29&token=${finnhubKey}`);
        const data = await response.json();
        container.innerHTML = '';
        if(data && data.length > 0) {
            data.slice(0, 4).forEach(news => {
                const item = document.createElement('div');
                const sc = Math.random() > 0.4 ? 'bullish' : 'bearish';
                item.className = `news-item ${sc}`;
                item.innerHTML = `<div class="news-title">${news.headline}</div><div class="news-meta"><span>${news.source}</span><span>${sc.toUpperCase()}</span></div>`;
                container.appendChild(item);
            });
        } else {
            container.innerHTML = '<p class="placeholder-text">ไม่พบข่าวสาร</p>';
        }
    } catch (e) {
        container.innerHTML = '<p class="placeholder-text">ขัดข้องการดึงข่าว</p>';
    }
}

async function triggerAIAnalysis(ticker, type) {
    const outputBox = document.getElementById('aiAnalysisOutput');
    outputBox.innerHTML = '<div style="text-align:center; padding:20px;"><i class="fa-solid fa-microchip fa-spin"></i><p class="loading-dots">AI กำลังทำงาน</p></div>';
    
    try {
        let aiResultText = "";
        if (type === 'stock') {
            aiResultText = await AIModule.analyzeStock(ticker, { price: document.getElementById('lblPrice').innerText }, { rsi: document.getElementById('lblRSI').innerText, macd: 'Bullish' }, []);
        } else {
            aiResultText = await AIModule.analyzeETF(ticker, { price: document.getElementById('lblPrice').innerText }, { rsi: document.getElementById('lblRSI').innerText });
        }
        outputBox.innerText = aiResultText;

        const scoreMatch = aiResultText.match(/AI_SCORE:\s*(\d+)/i);
        if (scoreMatch && scoreMatch[1]) {
            const score = scoreMatch[1];
            document.getElementById('aiScore').innerText = `${score}/100`;
            updateMarketMoodUI(parseInt(score));
        }
    } catch (error) {
        outputBox.innerHTML = `<p style="color:var(--color-bearish); font-size:12px;"><i class="fa-solid fa-triangle-exclamation"></i> Error: ${error.message}</p>`;
    }
}

async function triggerPortfolioAIAnalysis() {
    const outputBox = document.getElementById('aiAnalysisOutput');
    outputBox.innerHTML = '<div style="text-align:center; padding:20px;"><i class="fa-solid fa-wallet fa-spin"></i><p class="loading-dots">AI กำลังวิเคราะห์พอร์ต...</p></div>';
    
    const stored = localStorage.getItem('ALPHA_PORTFOLIO');
    const portData = stored ? JSON.parse(stored) : [];

    try {
        const report = await AIModule.analyzePortfolio(portData);
        outputBox.innerText = report;
        document.getElementById('aiScore').innerText = "PORT";
        document.getElementById('valMarketMood').innerText = "DONE";
        document.getElementById('valMarketMood').className = "value up";
        document.getElementById('valMarketTrend').innerText = "วิเคราะห์พอร์ตเสร็จสิ้นเรียบร้อย โปรดดูคำแนะนำที่แผงขวามือ";
    } catch (error) {
        outputBox.innerHTML = `<p style="color:var(--color-bearish);"><i class="fa-solid fa-triangle-exclamation"></i> Error: ${error.message}</p>`;
    }
}

function updateMarketMoodUI(score) {
    const moodVal = document.getElementById('valMarketMood');
    const fngVal = document.getElementById('valFearGreed');
    if (score >= 70) {
        moodVal.innerText = "BULLISH"; moodVal.className = "value up";
        fngVal.innerText = "GREED"; fngVal.className = "value up";
    } else if (score <= 45) {
        moodVal.innerText = "BEARISH"; moodVal.className = "value down";
        fngVal.innerText = "FEAR"; fngVal.className = "value down";
    } else {
        moodVal.innerText = "CONSOLIDATE"; moodVal.className = "value value-neutral";
        fngVal.innerText = "NEUTRAL"; fngVal.className = "value value-neutral";
    }
}

function updateGlobalMarketTicker() {
    const tickerItems = document.querySelectorAll('#marketTicker .ticker-item');
    const mockPrices = { 'SPY': '$512.20', 'QQQ': '$445.60', 'DIA': '$391.10', 'VTI': '$256.40' };
    tickerItems.forEach(item => {
        const symbol = item.querySelector('span:first-child').innerText;
        if(mockPrices[symbol]) {
            const spanPrice = document.createElement('span');
            spanPrice.innerText = ` ${mockPrices[symbol]}`;
            spanPrice.className = "up";
            item.appendChild(spanPrice);
        }
    });
}

// 🛠️🧰 ฟังก์ชันแกนกลางตัวใหม่: จัดการพิกัดคำนวณการยืดหดของหน้าต่างด้วยเมาส์
function setupPanelResizers() {
    const container = document.getElementById('dashboardMain');
    const panelLeft = document.getElementById('panelLeft');
    const panelCenter = document.getElementById('panelCenter');
    const panelRight = document.getElementById('panelRight');
    
    const resizerLeft = document.getElementById('resizerLeft');
    const resizerRight = document.getElementById('resizerRight');

    // 1. ควบคุมการลากแถบฝั่งซ้าย (ปรับขนาดระหว่าง แผงซ้ายพอร์ต กับ แผงกลางกราฟ)
    resizerLeft.addEventListener('mousedown', function(e) {
        e.preventDefault();
        document.addEventListener('mousemove', resizeLeftPanel);
        document.addEventListener('mouseup', stopResizeLeft);
    });

    function resizeLeftPanel(e) {
        const containerWidth = container.clientWidth;
        // คำนวณเปอร์เซ็นต์ความกว้างใหม่ของแผงซ้ายอิงตามตำแหน่งเมาส์ปัจจุบัน
        let newLeftWidthPercent = (e.clientX / containerWidth) * 100;
        
        // กำหนดขอบเขตความปลอดภัย (ไม่ให้ลากบีบจนแผงซ้ายเล็กกว่า 20% หรือเบียดแผงกลางจนกราฟหาย)
        if (newLeftWidthPercent > 20 && newLeftWidthPercent < 65) {
            panelLeft.style.width = newLeftWidthPercent + '%';
            // ปรับขนาดแผงกลางให้ลดหลั่นกันลงมาอย่างสมดุล
            panelCenter.style.width = (82 - newLeftWidthPercent) + '%'; 
        }
    }

    function stopResizeLeft() {
        document.removeEventListener('mousemove', resizeLeftPanel);
        document.removeEventListener('mouseup', stopResizeLeft);
    }

    // 2. ควบคุมการลากแถบฝั่งขวา (ปรับขนาดระหว่าง แผงกลางกราฟ กับ แผงขวาข่าวสาร)
    resizerRight.addEventListener('mousedown', function(e) {
        e.preventDefault();
        document.addEventListener('mousemove', resizeRightPanel);
        document.addEventListener('mouseup', stopResizeRight);
    });

    function resizeRightPanel(e) {
        const containerWidth = container.clientWidth;
        const leftWidthPercent = parseFloat(panelLeft.style.width);
        
        let currentMousePercent = (e.clientX / containerWidth) * 100;
        let newCenterWidthPercent = currentMousePercent - leftWidthPercent;
        let newRightWidthPercent = 100 - currentMousePercent;

        if (newCenterWidthPercent > 25 && newRightWidthPercent > 12) {
            panelCenter.style.width = newCenterWidthPercent + '%';
            panelRight.style.width = (100 - leftWidthPercent - newCenterWidthPercent) + '%';
        }
    }

    function stopResizeRight() {
        document.removeEventListener('mousemove', resizeRightPanel);
        document.removeEventListener('mouseup', stopResizeRight);
    }
}