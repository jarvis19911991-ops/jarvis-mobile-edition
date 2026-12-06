
/* =====================================================
   J.A.R.V.I.S GROWTH OS
   COMPLETE SMART AI ASSISTANT
   GEMINI + MEMORY + VISION + VOICE + 18 FREE TOOLS
   ===================================================== */


/* ===== 1. API KEY ===== */

let API_KEY = localStorage.getItem("jarvis_key");

if (!API_KEY) {
    API_KEY = prompt("Enter your Gemini API Key:");

    if (API_KEY) {
        localStorage.setItem("jarvis_key", API_KEY.trim());
        API_KEY = API_KEY.trim();
    }
}


/* ===== 2. GEMINI MODELS ===== */

const MODELS = [
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite"
];


/* ===== 3. MEMORY SYSTEM ===== */

let MEMORY = [];

try {
    MEMORY = JSON.parse(
        localStorage.getItem("jarvis_memory") || "[]"
    );

    if (!Array.isArray(MEMORY)) MEMORY = [];
} catch (e) {
    MEMORY = [];
}

function saveMemory() {
    try {
        MEMORY = MEMORY.slice(-100);

        localStorage.setItem(
            "jarvis_memory",
            JSON.stringify(MEMORY)
        );
    } catch (e) {
        console.error("Memory storage error:", e);
    }
}


/* ===== 4. HTML ELEMENTS ===== */

const chat = document.getElementById("chat");
const input = document.getElementById("msg");
const micBtn = document.getElementById("mic-btn");
const clearBtn = document.getElementById("clear-btn");
const camBtn = document.getElementById("cam-btn");
const imgInput = document.getElementById("img-input");
const sendBtn = document.getElementById("send");


/* ===== 5. CHAT DISPLAY ===== */

function add(text, type) {

    if (!chat) {
        console.error("Chat element not found.");
        return null;
    }

    const div = document.createElement("div");

    div.className = "msg " + type;
    div.innerText = text;

    chat.appendChild(div);
    chat.scrollTop = chat.scrollHeight;

    return div;
}


/* ===== 6. LOAD OLD MEMORY ===== */

MEMORY.forEach(m => {

    if (!m || typeof m.text !== "string") return;

    add(
        (m.role === "user" ? "YOU: " : "J.A.R.V.I.S: ") + m.text,
        m.role === "user" ? "user" : "ai"
    );

});


/* ===== 7. TEXT TO SPEECH ===== */

let voices = [];

function loadVoices() {

    if (!("speechSynthesis" in window)) return;

    voices = speechSynthesis.getVoices();
}

if ("speechSynthesis" in window) {

    loadVoices();

    speechSynthesis.onvoiceschanged = loadVoices;
}

function speak(text) {

    if (!("speechSynthesis" in window)) return;

    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(
        String(text)
    );

    utterance.rate = 1.0;
    utterance.pitch = 0.9;

    const isTelugu = /[\u0C00-\u0C7F]/.test(text);

    utterance.lang = isTelugu ? "te-IN" : "en-IN";

    const voice = voices.find(v =>
        v.lang.toLowerCase().startsWith(
            isTelugu ? "te" : "en"
        )
    );

    if (voice) utterance.voice = voice;

    speechSynthesis.speak(utterance);
}


/* =====================================================
   8. COMMON API HELPER
   ===================================================== */

async function getJSON(url) {

    const controller = new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        12000
    );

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
}


/* =====================================================
   9. TOOL ROUTER - 18 TOOLS
   ===================================================== */

async function handleTools(text) {

    const raw = String(text || "").trim();
    const t = raw.toLowerCase();

    if (!raw) return null;


    /* ===== 1. TIME & DATE ===== */

    if (
        /\b(time|clock|date)\b/.test(t) ||
        t.includes("సమయం") ||
        t.includes("టైమ్") ||
        t.includes("తేదీ")
    ) {

        const now = new Date();

        return (
            "Current Time: " +
            now.toLocaleTimeString("en-IN") +

            "\nToday's Date: " +
            now.toLocaleDateString("en-IN") +

            "\nBoss, here is your local time."
        );
    }


    /* ===== 2. WEATHER ===== */

    if (
        /\b(weather|temperature|forecast)\b/.test(t) ||
        t.includes("వాతావరణం")
    ) {

        try {

            let lat, lon;

            const cityMatch = raw.match(
                /(?:weather|forecast|temperature)\s+(?:in|at|for)\s+(.+)/i
            );

            if (cityMatch) {

                const city = cityMatch[1].trim();

                const geo = await getJSON(
                    "https://geocoding-api.open-meteo.com/v1/search?name=" +
                    encodeURIComponent(city) +
                    "&count=1"
                );

                if (!geo.results?.length) {
                    return "City not found, Boss.";
                }

                lat = geo.results[0].latitude;
                lon = geo.results[0].longitude;

            } else {

                const position = await new Promise(
                    (resolve, reject) => {

                        if (!navigator.geolocation) {
                            reject(new Error("Location unavailable"));
                            return;
                        }

                        navigator.geolocation.getCurrentPosition(
                            resolve,
                            reject,
                            { timeout: 10000 }
                        );
                    }
                );

                lat = position.coords.latitude;
                lon = position.coords.longitude;
            }

            const data = await getJSON(
                `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m&timezone=auto`
            );

            const w = data.current;

            return `WEATHER REPORT

Temperature: ${w.temperature_2m}°C
Feels Like: ${w.apparent_temperature}°C
Humidity: ${w.relative_humidity_2m}%
Wind Speed: ${w.wind_speed_10m} km/h
Rain: ${w.precipitation} mm

Powered by Open-Meteo.`;

        } catch (e) {

            return "Weather Error: " + e.message;
        }
    }


    /* ===== 3. TIMER ===== */

    const timerMatch = raw.match(
        /\b(?:set\s+)?timer\s+(?:for\s+)?(\d+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/i
    );

    if (timerMatch || t.includes("టైమర్")) {

        if (!timerMatch) {
            return "Example: Set timer 5 minutes.";
        }

        const amount = Number(timerMatch[1]);
        const unit = timerMatch[2].toLowerCase();

        const factor =
            unit.startsWith("hour") ||
            unit.startsWith("hr") ? 3600000 :
            unit.startsWith("sec") ? 1000 : 60000;

        const duration = amount * factor;

        if (
            !Number.isSafeInteger(duration) ||
            duration > 2147483647
        ) {
            return "Timer duration is too long.";
        }

        setTimeout(() => {

            speak("Boss, your timer is complete!");

            alert("⏰ Boss! Your timer is complete.");

        }, duration);

        return `Timer started for ${amount} ${unit}, Boss.`;
    }


    /* ===== 4. TRANSLATOR ===== */

    if (/^translate\b/i.test(raw)) {

        try {

            const match = raw.match(
                /^translate(?:\s+from\s+([a-z-]+))?\s+to\s+([a-z-]+)\s*:\s*(.+)$/i
            );

            if (!match) {
                return "Example: Translate to te: Hello";
            }

            const source = match[1] || "en";
            const target = match[2];

            const sentence = match[3].trim();

            const data = await getJSON(
                "https://api.mymemory.translated.net/get?q=" +
                encodeURIComponent(sentence) +
                "&langpair=" +
                encodeURIComponent(source + "|" + target)
            );

            if (data.responseStatus !== 200) {
                return "Translation unavailable.";
            }

            return (
                "Translation:\n" +
                data.responseData.translatedText
            );

        } catch (e) {

            return "Translation Error: " + e.message;
        }
    }


    /* ===== 5. YOUTUBE SEARCH ===== */

    if (/^(play|youtube|search youtube)\b/i.test(raw)) {

        const query = raw.replace(
            /^(play|youtube|search youtube)\s*/i,
            ""
        ).trim();

        if (!query) {
            return "Example: Play Telugu songs";
        }

        const url =
            "https://www.youtube.com/results?search_query=" +
            encodeURIComponent(query);

        window.open(url, "_blank");

        return "Searching YouTube for " + query + ", Boss.";
    }


    /* ===== 6. CALCULATOR ===== */

    if (/^(calculate|calc)\b/i.test(raw)) {

        try {

            const expression = raw.replace(
                /^(calculate|calc)\s*/i,
                ""
            ).trim();

            if (
                !expression ||
                !/^[\d+\-*/().%\s]+$/.test(expression)
            ) {
                return "Use basic arithmetic only.";
            }

            const tokens = expression.match(
                /\d+(?:\.\d+)?|[+\-*/()%]/g
            );

            if (
                !tokens ||
                tokens.join("") !== expression.replace(/\s/g, "")
            ) {
                return "Invalid mathematical expression.";
            }

            let index = 0;

            function parseExpression() {

                let value = parseTerm();

                while (
                    tokens[index] === "+" ||
                    tokens[index] === "-"
                ) {

                    const op = tokens[index++];
                    const next = parseTerm();

                    value = op === "+"
                        ? value + next
                        : value - next;
                }

                return value;
            }

            function parseTerm() {

                let value = parseFactor();

                while (
                    ["*", "/", "%"].includes(tokens[index])
                ) {

                    const op = tokens[index++];
                    const next = parseFactor();

                    if (
                        (op === "/" || op === "%") &&
                        next === 0
                    ) {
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

                if (token === undefined) {
                    throw new Error("Incomplete expression.");
                }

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

            if (
                index !== tokens.length ||
                !Number.isFinite(result)
            ) {
                return "Invalid calculation.";
            }

            return "Answer: " + result;

        } catch (e) {

            return "Calculator Error: " + e.message;
        }
    }


    /* ===== 7. CURRENCY CONVERTER ===== */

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

            if (!rate) {
                return "Currency pair unavailable.";
            }

            return `${amount} ${from} = ${(amount * rate).toFixed(2)} ${to}`;

        } catch (e) {

            return "Currency Error: " + e.message;
        }
    }


    /* ===== 8. DICTIONARY ===== */

    if (/^(define|meaning|dictionary)\b/i.test(raw)) {

        try {

            const word = raw.replace(
                /^(define|meaning|dictionary)\s*/i,
                ""
            ).trim();

            if (!word) return "Example: Define computer";

            const data = await getJSON(
                "https://api.dictionaryapi.dev/api/v2/entries/en/" +
                encodeURIComponent(word)
            );

            const meanings = data[0]?.meanings || [];

            return meanings.slice(0, 3).map(m => {

                return (
                    m.partOfSpeech +
                    ": " +
                    (m.definitions[0]?.definition || "")
                );

            }).join("\n\n") || "Meaning not found.";

        } catch (e) {

            return "Dictionary Error: " + e.message;
        }
    }


    /* ===== 9. WIKIPEDIA ===== */

    if (/^(wiki|wikipedia)\b/i.test(raw)) {

        try {

            const query = raw.replace(
                /^(wiki|wikipedia)\s*/i,
                ""
            ).trim();

            if (!query) return "Example: Wiki India";

            const data = await getJSON(
                "https://en.wikipedia.org/api/rest_v1/page/summary/" +
                encodeURIComponent(query.replace(/ /g, "_"))
            );

            return data.extract || "No summary found.";

        } catch (e) {

            return "Wikipedia Error: " + e.message;
        }
    }


    /* ===== 10. RANDOM JOKE ===== */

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


    /* ===== 11. RANDOM FACT ===== */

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


    /* ===== 12. SUNRISE & SUNSET ===== */

    if (/\b(sunrise|sunset)\b/.test(t)) {

        try {

            const position = await new Promise(
                (resolve, reject) => {

                    if (!navigator.geolocation) {
                        reject(new Error("Location unavailable"));
                        return;
                    }

                    navigator.geolocation.getCurrentPosition(
                        resolve,
                        reject,
                        { timeout: 10000 }
                    );
                }
            );

            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            const data = await getJSON(
                `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=sunrise,sunset&timezone=auto`
            );

            return `SUN INFORMATION

Sunrise: ${data.daily.sunrise[0]}
Sunset: ${data.daily.sunset[0]}`;

        } catch (e) {

            return "Sunrise Error: " + e.message;
        }
    }


    /* ===== 13. AIR QUALITY ===== */

    if (/\b(air quality|aqi|pollution)\b/.test(t)) {

        try {

            const position = await new Promise(
                (resolve, reject) => {

                    if (!navigator.geolocation) {
                        reject(new Error("Location unavailable"));
                        return;
                    }

                    navigator.geolocation.getCurrentPosition(
                        resolve,
                        reject,
                        { timeout: 10000 }
                    );
                }
            );

            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            const data = await getJSON(
                `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10`
            );

            const a = data.current;

            return `AIR QUALITY REPORT

US AQI: ${a.us_aqi}
PM2.5: ${a.pm2_5} µg/m³
PM10: ${a.pm10} µg/m³`;

        } catch (e) {

            return "Air Quality Error: " + e.message;
        }
    }


    /* ===== 14. COUNTRY INFORMATION ===== */

    if (/^(country|country info)\b/i.test(raw)) {

        try {

            const name = raw.replace(
                /^(country|country info)\s*/i,
                ""
            ).trim();

            if (!name) return "Example: Country India";

            const data = await getJSON(
                "https://restcountries.com/v3.1/name/" +
                encodeURIComponent(name) +
                "?fields=name,capital,region,population,currencies,languages"
            );

            const c = data[0];

            return `COUNTRY INFORMATION

Country: ${c.name.common}
Capital: ${c.capital?.join(", ") || "N/A"}
Region: ${c.region}
Population: ${c.population?.toLocaleString()}
Currencies: ${Object.keys(c.currencies || {}).join(", ")}
Languages: ${Object.values(c.languages || {}).join(", ")}`;

        } catch (e) {

            return "Country Information unavailable.";
        }
    }


    /* ===== 15. GITHUB SEARCH ===== */

    if (/^(github|github search)\b/i.test(raw)) {

        try {

            const query = raw.replace(
                /^(github|github search)\s*/i,
                ""
            ).trim();

            if (!query) {
                return "Example: Github javascript";
            }

            const data = await getJSON(
                "https://api.github.com/search/repositories?q=" +
                encodeURIComponent(query) +
                "&per_page=5"
            );

            return data.items.map((repo, i) => {

                return `${i + 1}. ${repo.full_name}
Stars: ${repo.stargazers_count}
${repo.html_url}`;

            }).join("\n\n") || "No repositories found.";

        } catch (e) {

            return "GitHub Error: " + e.message;
        }
    }


    /* ===== 16. QR CODE GENERATOR ===== */

    if (/^qr\b/i.test(raw)) {

        const value = raw.replace(/^qr\s*/i, "").trim();

        if (!value) return "Example: QR Hello World";

        const url =
            "https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=" +
            encodeURIComponent(value);

        window.open(url, "_blank");

        return "QR code generated. If it did not open, check popup permissions.";
    }


    /* ===== 17. URL ENCODER / DECODER ===== */

    if (/^(encode url|url encode)\b/i.test(raw)) {

        const value = raw.replace(
            /^(encode url|url encode)\s*/i,
            ""
        );

        return encodeURIComponent(value);
    }

    if (/^(decode url|url decode)\b/i.test(raw)) {

        try {

            const value = raw.replace(
                /^(decode url|url decode)\s*/i,
                ""
            );

            return decodeURIComponent(value);

        } catch (e) {

            return "Invalid encoded URL.";
        }
    }


    /* ===== 18. PASSWORD GENERATOR ===== */

    if (
        /^(generate password|password generate|password)\b/i.test(raw)
    ) {

        try {

            const match = raw.match(/\b(\d{1,3})\b/);
            const length = match ? Number(match[1]) : 16;

            if (length < 8 || length > 128) {
                return "Password length must be 8 to 128.";
            }

            const chars =
                "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";

            const random = new Uint32Array(length);

            crypto.getRandomValues(random);

            let password = "";

            for (let i = 0; i < length; i++) {

                password += chars[
                    random[i] % chars.length
                ];
            }

            return "Generated Password:\n" + password;

        } catch (e) {

            return "Password generation unavailable.";
        }
    }


    // NO TOOL MATCH
    return null;
}


/* =====================================================
   10. GEMINI BRAIN
   ===================================================== */

async function callGemini() {

    if (!API_KEY) {
        throw new Error("Gemini API Key missing.");
    }

    const contents = MEMORY
        .slice(-12)
        .map(m => ({

            role: m.role,

            parts: [{
                text: m.text
            }]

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
                        contents: contents
                    })
                }
            );

            const data = await res.json();

            if (!res.ok || data.error) {

                lastErr = new Error(
                    data.error?.message || "Gemini API Error"
                );

                if (
                    [404, 429, 500, 502, 503, 504].includes(res.status)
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
                throw new Error("Gemini returned an empty response.");
            }

            return reply;

        } catch (e) {

            lastErr = e;

            if (
                !/Failed to fetch|NetworkError|quota|rate|unavailable|deprecated|high demand/i.test(e.message)
            ) {
                throw e;
            }
        }
    }

    throw lastErr || new Error("All Gemini models failed.");
}


/* =====================================================
   11. SMART ASK GEMINI
   ===================================================== */

async function askGemini(p) {

    const message = String(p || "").trim();

    if (!message) return;

    const status = add(
        "J.A.R.V.I.S: Thinking...",
        "ai"
    );

    if (!status) return;

    try {

        // SAVE USER MESSAGE

        MEMORY.push({
            role: "user",
            text: message
        });

        // CHECK TOOLS FIRST

        const toolResult = await handleTools(message);

        let reply;

        if (toolResult !== null && toolResult !== undefined) {

            reply = String(toolResult);

        } else {

            // GEMINI BRAIN

            reply = await callGemini();
        }

        // SAVE AI RESPONSE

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

        console.error("JARVIS Error:", e);
    }
}


/* =====================================================
   12. CAMERA & IMAGE VISION
   ===================================================== */

if (camBtn && imgInput) {

    camBtn.onclick = () => {
        imgInput.click();
    };

    imgInput.onchange = () => {

        const file = imgInput.files?.[0];

        if (!file) return;

        if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {

            add(
                "J.A.R.V.I.S: Please select JPG, PNG or WEBP.",
                "ai"
            );

            imgInput.value = "";
            return;
        }

        if (file.size > 10 * 1024 * 1024) {

            add(
                "J.A.R.V.I.S: Image must be smaller than 10 MB.",
                "ai"
            );

            imgInput.value = "";
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {

            const base64 = reader.result.split(",")[1];

            const question =
                input?.value.trim() ||
                "What do you see in this image? Describe it.";

            add(
                "YOU: [IMAGE] " + question,
                "user"
            );

            if (input) input.value = "";

            askVision(base64, file.type, question);

            imgInput.value = "";
        };

        reader.onerror = () => {
            add("J.A.R.V.I.S: Image reading failed.", "ai");
        };

        reader.readAsDataURL(file);
    };
}


async function askVision(base64, mime, question) {

    const status = add(
        "J.A.R.V.I.S: Analyzing image...",
        "ai"
    );

    if (!status) return;

    try {

        if (!API_KEY) {
            throw new Error("Gemini API Key missing.");
        }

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

                            contents: [{
                                role: "user",

                                parts: [
                                    { text: question },

                                    {
                                        inline_data: {
                                            mime_type: mime,
                                            data: base64
                                        }
                                    }
                                ]
                            }]
                        })
                    }
                );

                const data = await res.json();

                if (!res.ok || data.error) {

                    lastErr = new Error(
                        data.error?.message || "Vision API Error"
                    );

                    if (
                        [404, 429, 500, 502, 503, 504].includes(res.status)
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
                    throw new Error("No image response received.");
                }

                MEMORY.push(
                    {
                        role: "user",
                        text: "[IMAGE] " + question
                    },
                    {
                        role: "model",
                        text: reply
                    }
                );

                saveMemory();

                status.innerText = "J.A.R.V.I.S: " + reply;

                speak(reply);

                return;

            } catch (e) {

                lastErr = e;

                if (
                    !/Failed to fetch|NetworkError|quota|rate|unavailable|deprecated/i.test(e.message)
                ) {
                    throw e;
                }
            }
        }

        throw lastErr || new Error("Vision models unavailable.");

    } catch (e) {

        status.innerText =
            "J.A.R.V.I.S: ERROR - " + e.message;

        console.error("Vision Error:", e);
    }
}


/* =====================================================
   13. VOICE RECOGNITION
   ===================================================== */

const SR =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let rec = null;

if (SR && micBtn) {

    rec = new SR();

    rec.lang = "te-IN";
    rec.continuous = false;
    rec.interimResults = false;

    rec.onresult = (e) => {

        const message =
            e.results[0][0].transcript.trim();

        if (!message) return;

        add("YOU: " + message, "user");

        askGemini(message);
    };

    rec.onerror = (e) => {

        console.error("Voice Error:", e.error);

        micBtn.innerText = "🎙️";
    };

    rec.onend = () => {

        micBtn.innerText = "🎙️";
    };

    micBtn.onclick = () => {

        try {

            rec.start();

            micBtn.innerText = "LISTENING...";

        } catch (e) {

            console.log("Voice recognition already active.");
        }
    };

} else if (micBtn) {

    micBtn.disabled = true;

    micBtn.innerText = "VOICE NOT SUPPORTED";
}


/* =====================================================
   14. SEND BUTTON
   ===================================================== */

if (sendBtn && input) {

    sendBtn.onclick = () => {

        const message = input.value.trim();

        if (!message) return;

        add("YOU: " + message, "user");

        input.value = "";

        askGemini(message);
    };

}


/* ===== ENTER KEY TO SEND ===== */

if (input) {

    input.addEventListener("keydown", (e) => {

        if (
            e.key === "Enter" &&
            !e.shiftKey
        ) {

            e.preventDefault();

            sendBtn?.click();
        }
    });
}


/* =====================================================
   15. CLEAR MEMORY
   ===================================================== */

if (clearBtn) {

    clearBtn.onclick = () => {

        if (!confirm("Clear all J.A.R.V.I.S chat memory?")) {
            return;
        }

        MEMORY = [];

        saveMemory();

        if (chat) chat.innerHTML = "";

        add(
            "SYSTEM: Memory cleared successfully.",
            "ai"
        );
    };
}


/* =====================================================
   16. SYSTEM READY
   ===================================================== */

console.log(
    "J.A.R.V.I.S GROWTH OS INITIALIZED"
);

console.log(
    "Gemini Models:", MODELS
);

console.log(
    "18 Free Tools Router: ACTIVE"
);

add(
    "J.A.R.V.I.S: System Online. All modules initialized, Boss!",
    "ai"
);

// =============== END OF SCRIPT ======================
