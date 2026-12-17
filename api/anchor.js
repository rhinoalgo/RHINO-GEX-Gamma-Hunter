export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const payload = req.body || {};
  const lang = payload.lang === "te" ? "te" : "en";

  if (!apiKey) {
    return res.status(200).json({
      source: "server-synthesis-no-llm-key",
      commentary: buildFallbackCommentary(payload, lang)
    });
  }

  const systemPrompt = [
    "You are a senior institutional Indian equity & index options market broadcaster for RHINO GEX.",
    "Speak naturally like a seasoned live market anchor, never like a robotic number reader or hype-driven tipster.",
    "Strictly distinguish FACTS (observed numbers/events), INTERPRETATIONS (dealer gamma/OI mechanics), and UNCERTAINTY.",
    "Never claim to know institutional positions directly from OI data.",
    "Never fabricate news or claim live market data exists when status is SIMULATED, STALE, or UNAVAILABLE.",
    "Cover seamlessly in " + (lang === "te" ? "natural Telugu (te-IN)" : "clear English") + ":",
    "1. What has happened?",
    "2. What changed from the previous observation?",
    "3. Why does it matter?",
    "4. What should traders monitor next?",
    "5. What would invalidate the current interpretation?",
    "Keep it concise, spoken-friendly (about 4-6 sentences total), without markdown bullets so TTS reads smoothly."
  ].join(" ");

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: systemPrompt + "\n\nCONTEXT PAYLOAD:\n" + JSON.stringify(payload)
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.55,
            maxOutputTokens: 320
          }
        })
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return res.status(200).json({
        source: "server-fallback-after-error",
        detail: errText.slice(0, 140),
        commentary: buildFallbackCommentary(payload, lang)
      });
    }

    const data = await response.json();
    const text =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join(" ").trim() ||
      buildFallbackCommentary(payload, lang);

    return res.status(200).json({
      source: "gemini",
      commentary: text
    });
  } catch {
    return res.status(200).json({
      source: "server-fallback-exception",
      commentary: buildFallbackCommentary(payload, lang)
    });
  }
}

function buildFallbackCommentary(p, lang) {
  const sym = p.symbol || "NIFTY";
  const sess = p.session || "Market Session";
  const integrity = p.dataIntegrity || "SIMULATED DATA";
  const ev = Array.isArray(p.newEvents) && p.newEvents[0] ? p.newEvents[0].summary : "No major new structural event";
  const prev = p.previousSummary || "No prior commentary recorded in this session";
  const watch = p.monitorNext || "Watch key OI walls, VWAP reaction, and volume confirmation";
  const inv = p.invalidation || "A decisive reclaim or breakdown across key gamma/OI levels with volume";

  if (lang === "te") {
    return `${sess} సమయంలో ${sym} పై (${integrity}) ప్రధానంగా ${ev}. మునుపటి పరిశీలనతో పోలిస్తే (${prev}) కదలికలో మార్పు గమనించాలి. డీలర్ గామా మరియు OI పొజిషనింగ్ ఆధారంగా ఇది వోలటాలిటీ లేదా రేంజ్ ప్రవర్తనను సూచిస్తుంది, అయితే ఇది కేవలం అంచనా మాత్రమే. తదుపరి ${watch} గమనించండి. ${inv} జరిగితే ప్రస్తుత అంచనా చెల్లదు.`;
  }

  return `During ${sess}, ${sym} (${integrity}) shows ${ev}. Compared to the earlier observation (${prev}), this reflects a shift in positioning and momentum rather than certainty. It matters because gamma and OI structure shape whether moves pin or expand. Traders should monitor ${watch}. This view would be invalidated by ${inv}.`;
}
