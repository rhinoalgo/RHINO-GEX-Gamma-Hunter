let cache = { ts: 0, payload: null };
const CACHE_TTL_MS = 120 * 1000;

export default async function handler(req, res) {
  const now = Date.now();
  if (cache.payload && now - cache.ts < CACHE_TTL_MS) {
    return res.status(200).json(cache.payload);
  }

  const feedUrl = process.env.MARKET_NEWS_FEED_URL;
  if (!feedUrl) {
    return res.status(200).json({
      available: false,
      status: "NEWS INTELLIGENCE UNAVAILABLE",
      reason: "No verified MARKET_NEWS_FEED_URL configured on server.",
      fetchedAt: new Date(now).toISOString(),
      items: []
    });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(feedUrl, {
      signal: controller.signal,
      headers: { Accept: "application/json, application/rss+xml, text/xml" }
    });
    clearTimeout(timeout);

    if (!resp.ok) {
      return res.status(200).json({
        available: false,
        status: "NEWS INTELLIGENCE UNAVAILABLE",
        reason: `Upstream feed returned HTTP ${resp.status}.`,
        fetchedAt: new Date(now).toISOString(),
        items: []
      });
    }

    const raw = await resp.text();
    let items = [];

    try {
      const json = JSON.parse(raw);
      const list = Array.isArray(json.items) ? json.items : Array.isArray(json.articles) ? json.articles : [];
      items = list.slice(0, 12).map((item, idx) => ({
        id: item.id || item.url || `news-${idx}`,
        headline: String(item.title || item.headline || "").trim(),
        source: String(item.source?.name || item.source || "Verified Feed").trim(),
        publishedAt: item.publishedAt || item.pubDate || new Date(now).toISOString(),
        url: item.url || item.link || ""
      })).filter((x) => x.headline);
    } catch {
      const matches = [...raw.matchAll(/<item[\s\S]*?<\/item>/gi)].slice(0, 12);
      items = matches.map((m, idx) => {
        const block = m[0];
        const title = ((block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i) || [])[1] || "").trim();
        const pubDate = ((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || new Date(now).toISOString()).trim();
        const source = ((block.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || "RSS Feed").trim();
        return { id: `rss-${idx}`, headline: title, source, publishedAt: pubDate, url: "" };
      }).filter((x) => x.headline);
    }

    if (!items.length) {
      return res.status(200).json({
        available: false,
        status: "NEWS INTELLIGENCE UNAVAILABLE",
        reason: "Feed responded with no parseable headlines.",
        fetchedAt: new Date(now).toISOString(),
        items: []
      });
    }

    const okPayload = {
      available: true,
      status: "VERIFIED NEWS FEED",
      fetchedAt: new Date(now).toISOString(),
      items
    };
    cache = { ts: now, payload: okPayload };
    return res.status(200).json(okPayload);
  } catch (err) {
    return res.status(200).json({
      available: false,
      status: "NEWS INTELLIGENCE UNAVAILABLE",
      reason: err?.name === "AbortError" ? "News feed timed out." : "Unable to reach news feed.",
      fetchedAt: new Date(now).toISOString(),
      items: []
    });
  }
}
