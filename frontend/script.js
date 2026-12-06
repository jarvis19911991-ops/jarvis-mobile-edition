// ===== 1. API KEY (Safe: browser లో మాత్రమే) =====
let API_KEY = localStorage.getItem('jarvis_key');

if(!API_KEY){
    API_KEY = prompt('Enter your Gemini API Key:');
    if(API_KEY) localStorage.setItem('jarvis_key', API_KEY);
}

// ===== 2. SMART MODELS (ఒకటి fail అయితే next auto try) =====

const MODELS = [
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite"
];

// ===== 3. GEMINI BRAIN (auto-fallback) =====
async function callGemini(p){

    let lastErr;

    for(const m of MODELS){
        try{
            const res = await fetch(
                "https://generativelanguage.googleapis.com/v1beta/models/"+m+":generateContent?key="+API_KEY,
                {
                    method:"POST",
                    headers:{"Content-Type":"application/json"},
                    body:JSON.stringify({contents:[{parts:[{text:p}]}]})
                }
            );

            const data = await res.json();

            if(data.error){
                lastErr = new Error(data.error.message);

                if(/high demand|temporal|quota|rate|unavailable|no longer available|deprecated/i.test(data.error.message)) continue;

                throw lastErr;
            }

            return data.candidates[0].content.parts[0].text;

        }catch(e){
            lastErr = e;
        }
    }

    throw lastErr;
}

async function askGemini(p){

    add('J.A.R.V.I.S: Thinking...','ai');

    try{
        const reply = await callGemini(p);

        chat.lastChild.innerText='J.A.R.V.I.S: '+reply;

        speak(reply); // reply చెప్పే వాయిస్

    }catch(e){
        chat.lastChild.innerText='J.A.R.V.I.S: ERROR - '+e.message;
    }
}

// ===== 4. SPEECH RECOGNITION (వినడం) =====
const SR = window.SpeechRecognition||window.webkitSpeechRecognition;

const rec = new SR();
rec.lang='en-US'; // Telugu కి 'te-IN'

rec.onresult=(e)=>{
    const t=e.results[0][0].transcript;
    add('YOU: '+t,'user');
    askGemini(t);
};

micBtn.onclick=()=>{
    rec.start();
    micBtn.innerText='LISTENING...';
};

rec.onend=()=>{
    micBtn.innerText='🎙️';
};

// ===== 5. TEXT-TO-SPEECH (మాట్లాడటం) =====
let voices=[];

function loadVoices(){
    voices=speechSynthesis.getVoices();
}

loadVoices();

speechSynthesis.onvoiceschanged=loadVoices;

function speak(t){

    const u=new SpeechSynthesisUtterance(t);

    u.rate=1.05;
    u.pitch=0.85;

    const v=voices.find(v=>v.lang.startsWith('en'));

    if(v) u.voice=v;

    speechSynthesis.speak(u);
}

// ===== 6. TEXT SEND BUTTON =====
document.getElementById('send').onclick=()=>{

    const t=input.value.trim();

    if(!t)return;

    add('YOU: '+t,'user');

    input.value='';

    askGemini(t);
};

function add(t,w){
    const d=document.createElement('div');
    d.className='msg '+w;
    d.innerText=t;
    chat.appendChild(d);
    chat.scrollTop=chat.scrollHeight;
}

// ================================================
// J.A.R.V.I.S GROWTH OS
// ADVANCED TOOL ROUTER - 18 FREE TOOLS
// ================================================

async function handleTools(text) {
  const raw = String(text || "").trim();
  const t = raw.toLowerCase();

  if (!raw) return null;

  // ---------- COMMON HELPERS ----------
  const getJSON = async (url) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(url, {
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }

      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  };

  const speakMessage = (message) => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const speech = new SpeechSynthesisUtterance(message);
      speech.lang = "en-IN";
      window.speechSynthesis.speak(speech);
    }
  };

  // ================================================
  // 1. TIME & DATE
  // ================================================

  if (
    /\b(time|clock)\b/.test(t) ||
    t.includes("సమయం") ||
    t.includes("టైమ్") ||
    t.includes("తేదీ")
  ) {
    const now = new Date();

    return "Current time: " +
      now.toLocaleTimeString("en-IN") +
      "\nToday's date: " +
      now.toLocaleDateString("en-IN") +
      ", Boss.";
  }

  // ================================================
  // 2. WEATHER
  // ================================================

  if (
    /\b(weather|temperature|forecast)\b/.test(t) ||
    t.includes("వాతావరణం")
  ) {
    try {
      let latitude, longitude;

      const cityMatch = raw.match(
        /(?:weather|forecast|temperature)\s+(?:in|at|for)\s+(.+)/i
      );

      if (cityMatch) {
        const city = cityMatch[1].trim();

        const geo = await getJSON(
          "https://geocoding-api.open-meteo.com/v1/search?name=" +
          encodeURIComponent(city) + "&count=1"
        );

        if (!geo.results?.length) {
          return "City not found, Boss.";
        }

        latitude = geo.results[0].latitude;
        longitude = geo.results[0].longitude;
      } else {
        const position = await new Promise((resolve, reject) => {
          if (!navigator.geolocation) {
            reject(new Error("Location unavailable"));
            return;
          }

          navigator.geolocation.getCurrentPosition(
            resolve,
            reject,
            { timeout: 10000 }
          );
        });

        latitude = position.coords.latitude;
        longitude = position.coords.longitude;
      }

      const data = await getJSON(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m&timezone=auto`
      );

      const w = data.current;

      return `Weather Report:
Temperature: ${w.temperature_2m}°C
Feels like: ${w.apparent_temperature}°C
Humidity: ${w.relative_humidity_2m}%
Wind: ${w.wind_speed_10m} km/h
Rain: ${w.precipitation} mm

Weather data by Open-Meteo, Boss.`;

    } catch (e) {
      return "Weather error: " + e.message;
    }
  }

  // ================================================
  // 3. TIMER
  // ================================================

  const timerMatch = raw.match(
    /\b(?:set\s+)?timer\s+(?:for\s+)?(\d+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/i
  );

  if (timerMatch || t.includes("టైమర్")) {
    if (!timerMatch) {
      return "Example: Set timer 5 minutes, Boss.";
    }

    const amount = Number(timerMatch[1]);
    const unit = timerMatch[2].toLowerCase();

    const factor = unit.startsWith("hour") ||
      unit.startsWith("hr") ? 3600000 :
      unit.startsWith("sec") ? 1000 : 60000;

    const duration = amount * factor;

    if (!Number.isSafeInteger(duration) ||
        duration > 2147483647) {
      return "Timer duration is too long.";
    }

    setTimeout(() => {
      speakMessage("Boss, your timer is complete!");
      alert("⏰ Boss! Your timer is complete.");
    }, duration);

    return `Timer started for ${amount} ${unit}, Boss.`;
  }

  // ================================================
  // 4. TRANSLATOR
  // ================================================

  if (/^translate\b/i.test(raw)) {
    try {
      const match = raw.match(
        /^translate(?:\s+from\s+([a-z-]+))?\s+to\s+([a-z-]+)\s*:\s*(.+)$/i
      );

      if (!match) {
        return "Use: translate to te: Hello";
      }

      const source = match[1] || "autodetect";
      const target = match[2];
      const sentence = match[3].trim();

      const data = await getJSON(
        "https://api.mymemory.translated.net/get?q=" +
        encodeURIComponent(sentence) +
        "&langpair=" +
        encodeURIComponent(source + "|" + target)
      );

      if (data.responseStatus !== 200) {
        return "Translation service could not translate this text.";
      }

      return "Translation: " +
        data.responseData.translatedText;

    } catch (e) {
      return "Translation error: " + e.message;
    }
  }

  // ================================================
  // 5. YOUTUBE SEARCH
  // ================================================

  if (
    /\b(play|youtube|search youtube)\b/.test(t)
  ) {
    const query = raw.replace(
      /^(play|youtube|search youtube)\s*/i, ""
    ).trim();

    if (!query) {
      return "Example: Play Telugu songs";
    }

    window.open(
      "https://www.youtube.com/results?search_query=" +
      encodeURIComponent(query),
      "_blank"
    );

    return "Searching YouTube for " + query + ", Boss.";
  }

  // ================================================
  // 6. CALCULATOR
  // ================================================

  if (/^(calculate|calc)\b/i.test(raw)) {
    try {
      const expression = raw.replace(
        /^(calculate|calc)\s*/i, ""
      );

      if (!/^[\d+\-*/().%\s]+$/.test(expression)) {
        return "Only basic arithmetic is supported.";
      }

      const tokens = expression.match(
        /\d+(?:\.\d+)?|[+\-*/()%]/g
      );

      if (!tokens || tokens.join("") !== expression.replace(/\s/g, "")) {
        return "Invalid mathematical expression.";
      }

      let index = 0;

      function parseExpression() {
        let value = parseTerm();

        while (tokens[index] === "+" ||
               tokens[index] === "-") {
          const op = tokens[index++];
          const next = parseTerm();
          value = op === "+" ? value + next : value - next;
        }

        return value;
      }

      function parseTerm() {
        let value = parseFactor();

        while (["*", "/", "%"].includes(tokens[index])) {
          const op = tokens[index++];
          const next = parseFactor();

          if ((op === "/" || op === "%") && next === 0) {
            throw new Error("Cannot divide by zero.");
          }

          if (op === "*") value *= next;
          if (op === "/") value /= next;
          if (op === "%") value %= next;
        }

        return value;
      }

      function parseFactor() {
        const token = tokens[index++];

        if (token === "+") return parseFactor();
        if (token === "-") return -parseFactor();

        if (token === "(") {
          const value = parseExpression();

          if (tokens[index++] !== ")") {
            throw new Error("Missing closing bracket.");
          }

          return value;
        }

        const number = Number(token);

        if (!Number.isFinite(number)) {
          throw new Error("Invalid number.");
        }

        return number;
      }

      const result = parseExpression();

      if (index !== tokens.length || !Number.isFinite(result)) {
        return "Invalid calculation.";
      }

      return "Answer: " + result;

    } catch (e) {
      return "Calculator error: " + e.message;
    }
  }

  // ================================================
  // 7. CURRENCY CONVERTER
  // ================================================

  if (/^(convert|currency)\b/i.test(raw)) {
    try {
      const match = raw.match(
        /(?:convert|currency)\s+([\d.]+)\s+([a-z]{3})\s+(?:to|in)\s+([a-z]{3})/i
      );

      if (!match) {
        return "Example: Convert 100 USD to INR";
      }

      const amount = Number(match[1]);
      const from = match[2].toUpperCase();
      const to = match[3].toUpperCase();

      if (!Number.isFinite(amount) || amount < 0) {
        return "Invalid amount.";
      }

      const data = await getJSON(
        `https://api.frankfurter.dev/v2/rates?base=${from}&quotes=${to}`
      );

      const rate = data[0]?.rate;

      if (!rate) return "Currency pair not available.";

      return `${amount} ${from} = ${(amount * rate).toFixed(2)} ${to}
Reference exchange rate by Frankfurter.`;

    } catch (e) {
      return "Currency error: " + e.message;
    }
  }

  // ================================================
  // 8. DICTIONARY
  // ================================================

  if (/^(define|meaning|dictionary)\b/i.test(raw)) {
    try {
      const word = raw.replace(
        /^(define|meaning|dictionary)\s*/i, ""
      ).trim();

      if (!word) return "Example: Define computer";

      const data = await getJSON(
        "https://api.dictionaryapi.dev/api/v2/entries/en/" +
        encodeURIComponent(word)
      );

      const meanings = data[0]?.meanings || [];

      return meanings.slice(0, 3).map(m =>
        `${m.partOfSpeech}: ${m.definitions[0]?.definition || ""}`
      ).join("\n\n") || "Meaning not found.";

    } catch (e) {
      return "Dictionary error: " + e.message;
    }
  }

  // ================================================
  // 9. WIKIPEDIA SEARCH
  // ================================================

  if (/^(wiki|wikipedia)\b/i.test(raw)) {
    try {
      const query = raw.replace(
        /^(wiki|wikipedia)\s*/i, ""
      ).trim();

      if (!query) return "Example: Wiki Artificial Intelligence";

      const data = await getJSON(
        "https://en.wikipedia.org/api/rest_v1/page/summary/" +
        encodeURIComponent(query)
      );

      return data.extract || "No Wikipedia summary found.";

    } catch (e) {
      return "Wikipedia error: " + e.message;
    }
  }

  // ================================================
  // 10. RANDOM JOKE
  // ================================================

  if (/\b(joke|tell me a joke)\b/.test(t)) {
    try {
      const data = await getJSON(
        "https://v2.jokeapi.dev/joke/Any?safe-mode"
      );

      return data.type === "twopart"
        ? data.setup + "\n" + data.delivery
        : data.joke || "No joke available.";

    } catch (e) {
      return "Joke service unavailable.";
    }
  }

  // ================================================
  // 11. RANDOM FACT
  // ================================================

  if (/\b(random fact|interesting fact)\b/.test(t)) {
    try {
      const data = await getJSON(
        "https://uselessfacts.jsph.pl/api/v2/facts/random?language=en"
      );

      return "Interesting Fact:\n" + data.text;

    } catch (e) {
      return "Fact service unavailable.";
    }
  }

  // ================================================
  // 12. SUNRISE & SUNSET
  // ================================================

  if (/\b(sunrise|sunset)\b/.test(t)) {
    try {
      const position = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error("Location unavailable"));
          return;
        }

        navigator.geolocation.getCurrentPosition(
          resolve,
          reject
        );
      });

      const lat = position.coords.latitude;
      const lon = position.coords.longitude;

      const data = await getJSON(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=sunrise,sunset&timezone=auto`
      );

      return `Sunrise: ${data.daily.sunrise[0]}
Sunset: ${data.daily.sunset[0]}
Boss, today's solar timings.`;

    } catch (e) {
      return "Sunrise/Sunset error: " + e.message;
    }
  }

  // ================================================
  // 13. AIR QUALITY
  // ================================================

  if (/\b(air quality|aqi|pollution)\b/.test(t)) {
    try {
      const position = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error("Location unavailable"));
          return;
        }

        navigator.geolocation.getCurrentPosition(
          resolve,
          reject
        );
      });

      const lat = position.coords.latitude;
      const lon = position.coords.longitude;

      const data = await getJSON(
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10`
      );

      const a = data.current;

      return `Air Quality Report:
US AQI: ${a.us_aqi}
PM2.5: ${a.pm2_5} µg/m³
PM10: ${a.pm10} µg/m³`;

    } catch (e) {
      return "Air quality error: " + e.message;
    }
  }

  // ================================================
  // 14. COUNTRY INFORMATION
  // ================================================

  if (/^(country|country info)\b/i.test(raw)) {
    try {
      const name = raw.replace(
        /^(country|country info)\s*/i, ""
      ).trim();

      if (!name) return "Example: Country India";

      const data = await getJSON(
        "https://restcountries.com/v3.1/name/" +
        encodeURIComponent(name) +
        "?fields=name,capital,region,population,currencies,languages"
      );

      const c = data[0];

      return `Country: ${c.name.common}
Capital: ${c.capital?.join(", ") || "N/A"}
Region: ${c.region}
Population: ${c.population?.toLocaleString()}
Currencies: ${Object.keys(c.currencies || {}).join(", ")}
Languages: ${Object.values(c.languages || {}).join(", ")}`;

    } catch (e) {
      return "Country information unavailable.";
    }
  }

  // ================================================
  // 15. GITHUB SEARCH
  // ================================================

  if (/^(github|github search)\b/i.test(raw)) {
    try {
      const query = raw.replace(
        /^(github|github search)\s*/i, ""
      ).trim();

      if (!query) return "Example: Github search javascript";

      const data = await getJSON(
        "https://api.github.com/search/repositories?q=" +
        encodeURIComponent(query) +
        "&per_page=5"
      );

      return data.items.map((repo, i) =>
        `${i + 1}. ${repo.full_name}
⭐ ${repo.stargazers_count}
${repo.html_url}`
      ).join("\n\n") || "No repositories found.";

    } catch (e) {
      return "GitHub search error: " + e.message;
    }
  }

  // ================================================
  // 16. QR CODE GENERATOR
  // ================================================

  if (/^qr\b/i.test(raw)) {
    const value = raw.replace(/^qr\s*/i, "").trim();

    if (!value) return "Example: QR Hello World";

    const url =
      "https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=" +
      encodeURIComponent(value);

    window.open(url, "_blank");

    return "QR code generated, Boss.";
  }

  // ================================================
  // 17. URL ENCODE / DECODE
  // ================================================

  if (/^(encode url|url encode)\b/i.test(raw)) {
    const value = raw.replace(
      /^(encode url|url encode)\s*/i, ""
    );

    return encodeURIComponent(value);
  }

  if (/^(decode url|url decode)\b/i.test(raw)) {
    try {
      const value = raw.replace(
        /^(decode url|url decode)\s*/i, ""
      );

      return decodeURIComponent(value);

    } catch (e) {
      return "Invalid encoded URL.";
    }
  }

  // ================================================
  // 18. PASSWORD GENERATOR
  // ================================================

  if (/^(generate password|password generate|password)\b/i.test(raw)) {
    try {
      const match = raw.match(/\b(\d{1,3})\b/);
      const length = match ? Number(match[1]) : 16;

      if (length < 8 || length > 128) {
        return "Password length must be 8–128.";
      }

      const chars =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";

      const random = new Uint32Array(length);
      crypto.getRandomValues(random);

      let password = "";

      for (let i = 0; i < length; i++) {
        password += chars[random[i] % chars.length];
      }

      return "Generated Password:\n" + password;

    } catch (e) {
      return "Password generation unavailable.";
    }
  }

  // ================================================
  // NO TOOL MATCH
  // SEND TO MAIN GEMINI BRAIN
  // ================================================

  return null;
}
const toolResult = await handleTools(userMessage);

if (toolResult !== null) {
  return toolResult;
}

// Tool match కాకపోతే Gemini Brain కు పంపాలి
// ================================================
// J.A.R.V.I.S - SMART GEMINI + 18 TOOLS
// ================================================

async function askGemini(p) {
    const message = String(p || "").trim();
    if (!message) return;

    const status = add("J.A.R.V.I.S: Thinking...", "ai");

    try {
        // 1. SAVE USER MESSAGE
        MEMORY.push({
            role: "user",
            text: message
        });

        // 2. CHECK FREE TOOLS FIRST
        let toolResult = null;

        try {
            toolResult = await handleTools(message);
        } catch (toolError) {
            console.error("Tool error:", toolError);
        }

        // 3. TOOL RESULT
        if (toolResult !== null && toolResult !== undefined) {
            const reply = String(toolResult);

            MEMORY.push({
                role: "model",
                text: reply
            });

            saveMemory();

            status.innerText = "J.A.R.V.I.S: " + reply;
            speak(reply);
            return;
        }

        // 4. GEMINI BRAIN
        const reply = await callGemini(message);

        MEMORY.push({
            role: "model",
            text: reply
        });

        saveMemory();

        status.innerText = "J.A.R.V.I.S: " + reply;
        speak(reply);

    } catch (e) {
        status.innerText =
            "J.A.R.V.I.S: ERROR - " + e.message;

        console.error("JARVIS error:", e);
    }
}

// ================================================
// GEMINI API CONNECTION
// ================================================

async function callGemini(p) {
    if (!API_KEY) {
        throw new Error("Gemini API Key missing.");
    }

    const contents = MEMORY
        .slice(-12)
        .map(m => ({
            role: m.role,
            parts: [{ text: m.text }]
        }));

    let lastErr;

    for (const model of MODELS) {
        try {
            const res = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(API_KEY)}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        contents,
                        generationConfig: {
                            temperature: 0.7,
                            maxOutputTokens: 2048
                        }
                    })
                }
            );

            const data = await res.json();

            if (!res.ok || data.error) {
                lastErr = new Error(
                    data.error?.message || "Gemini API error"
                );

                if (
                    res.status === 429 ||
                    res.status === 500 ||
                    res.status === 502 ||
                    res.status === 503 ||
                    res.status === 504 ||
                    /quota|rate|unavailable|deprecated|high demand/i.test(lastErr.message)
                ) {
                    continue;
                }

                throw lastErr;
            }

            const reply = data.candidates?.[0]?.content?.parts
                ?.filter(part => typeof part.text === "string")
                .map(part => part.text)
                .join("\n");

            if (!reply) {
                throw new Error(
                    "Gemini returned an empty response."
                );
            }

            return reply;

        } catch (e) {
            lastErr = e;

            if (
                !/quota|rate|unavailable|high demand|deprecated/i.test(e.message) &&
                !/Failed to fetch|NetworkError/i.test(e.message)
            ) {
                throw e;
            }
        }
    }

    throw lastErr || new Error("All Gemini models failed.");
}
