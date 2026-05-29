/**
 * ALPHA TERMINAL - AI Orchestrator Module (OPENROUTER FREE CORRECTION)
 * ระบบคัดกรองคำสั่งยิงไปประมวลผลผ่านโมเดลฟรีชั้นนำในกลุ่ม OpenRouter (เช่น Gemma 2 / Llama 3)
 */
const AIModule = {
    
    async fetchAIAnalysis(promptText) {
        // ดึงคีย์จากช่องแรก (OpenAI เดิม) ซึ่งตอนนี้นำคีย์ OpenRouter (sk-or-...) มาใส่แทนได้เลย
        const apiKey = Config.getOpenAIKey(); 
        if (!apiKey) {
            throw new Error("ไม่พบ API Key สำหรับประมวลผล กรุณานำคีย์จาก OpenRouter มาระบุที่ปุ่มรูปเฟือง (⚙️)");
        }

        try {
            const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${apiKey}`,
                    "HTTP-Referer": "https://openrouter.ai", 
                    "X-Title": "Alpha Terminal Live Dashboard"
                },
                body: JSON.stringify({
                    model: "google/gemma-2-9b-it:free", 
                    messages: [
                        {
                            role: "system",
                            content: `คุณคือนักวิเคราะห์หุ้นระดับโลกและผู้เชี่ยวชาญด้าน Macro ETF ประจำกองทุนเฮดจ์ฟันด์ระดับท็อป 
                            จงวิเคราะห์ข้อมูลที่ส่งมาให้อย่างตรงไปตรงมา เฉียบคม ดุดันแบบนักวิเคราะห์อาชีพ 
                            สรุปข้อมูลในรูปแบบโครงสร้างที่อ่านง่าย ไม่น้ำท่วมทุ่ง แบ่งหัวข้อชัดเจน ให้คะแนนเป็นตัวเลขดิบที่ชัดเจน 
                            และต้องตอบเป็นภาษาไทยเท่านั้น`
                        },
                        {
                            role: "user",
                            content: promptText
                        }
                    ],
                    temperature: 0.3
                })
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.error?.message || "เซิร์ฟเวอร์ OpenRouter ปฏิเสธการเชื่อมต่อ");
            }

            const result = await response.json();
            
            if (result.choices && result.choices.length > 0) {
                return result.choices[0].message.content;
            } else {
                throw new Error("API ส่งข้อมูลกลับมาสำเร็จ แต่ไม่มีเนื้อหาบทวิเคราะห์ (Empty Response)");
            }

        } catch (error) {
            console.error("AI Generation Failure:", error);
            throw new Error(`${error.message} (แนะนำให้เช็กความถูกต้องของ Key และปิดโปรแกรม Ad-Blocker บนเบราว์เซอร์ชั่วคราว)`);
        }
    },

    async analyzeStock(ticker, priceData, technicals, news) {
        const prompt = `วิเคราะห์หุ้นรายตัวเชิงลึกขั้นสูง:
        Ticker: ${ticker}
        ราคาปัจจุบัน: ${priceData.price || 'N/A'}
        ข้อมูลอินดิเคเตอร์เชิงเทคนิค:
        - RSI (14): ${technicals.rsi || '55'}
        - MACD Signal: ${technicals.macd || 'Bullish Crossover'}
        
        ข่าวสารล่าสุดและ Market Sentiment ประจำตัวหุ้น:
        ${JSON.stringify(news.slice(0, 3))}

        จงประมวลผลและตอบคำถามดังต่อไปนี้:
        1. แนวโน้มราคาปัจจุบันและระดับ Momentum (ขาขึ้น/ขาลง/ออกข้าง) พร้อมแรงกระตุ้น
        2. การวิเคราะห์ RSI / MACD และประเมินแนวรับแนวต้านสำคัญทางสถิติ
        3. สรุปความเสี่ยงระยะสั้น ความเสี่ยงระยะยาว และโอกาสในการเติบโตทางธุรกิจ
        4. ประเมินคะแนนความน่าสนใจให้ชัดเจนในบรรทัดสุดท้าย รูปแบบเฉพาะ: "AI_SCORE: [ระบุคะแนน 0-100]"`;

        return await this.fetchAIAnalysis(prompt);
    },

    async analyzeETF(ticker, priceData, technicals) {
        const prompt = `วิเคราะห์กองทุน ETF เชิงรุกระดับมหภาค:
        Ticker กองทุน: ${ticker}
        ราคาตลาดปัจจุบัน: ${priceData.price}
        Technical Trend Context: RSI อยู่ที่ ${technicals.rsi}

        จงใช้ฐานข้อมูลขนาดใหญ่ของคุณในการเป็นผู้เชี่ยวชาญวิเคราะห์โครงสร้างกองทุนนี้:
        1. ประเมินสัดส่วน Sector Allocation และระดับความหลากหลาย (Diversification) ของกองทุนนี้
        2. ประเมินการเติบโต และความคุ้มค่าของผลตอบแทนเงินปันผล (Dividend Quality)
        3. วิเคราะห์ผลกระทบเศรษฐกิจมหภาคในปัจจุบัน (Macroeconomic Impact) ที่มีต่อ ETF ตัวนี้
        4. สรุปคำแนะนำว่ากองทุนนี้เหมาะสำหรับแนวกลยุทธ์การสะสมลงทุนระยะยาวแบบ DCA หรือไม่
        5. ลงท้ายด้วยสเตตัสพอร์ตในรูปแบบจำลอง: "AI_SCORE: [ระบุคะแนน 0-100]"`;

        return await this.fetchAIAnalysis(prompt);
    },

    async analyzePortfolio(portfolioAssets) {
        const prompt = `วิเคราะห์ความเสี่ยงและปรับสมดุลพอร์ตโฟิลิโอ (Portfolio Optimization):
        รายการสินทรัพย์และสัดส่วนในพอร์ตปัจจุบัน:
        ${JSON.stringify(portfolioAssets)}

        จงทำหน้าที่เป็นที่ปรึกษาทางการเงินส่วนบุคคลชั้นนำ:
        1. วิเคราะห์การกระจุกตัวของพอร์ต (Concentration Risk) และสัดส่วนกลุ่มอุตสาหกรรม (Sector Balance)
        2. ให้คะแนนความหลากหลายการกระจายความเสี่ยง (Diversification Score) จาก 0-100 คะแนน
        3. แนะนำจุด Rebalance หรือการจัดทัพสัดส่วนใหม่เพื่อรับมือกับภาวะตลาดปัจจุบัน
        4. ระบุแนวโน้มสเตตัสพอร์ตโดยสรุป`;

        return await this.fetchAIAnalysis(prompt);
    }
};