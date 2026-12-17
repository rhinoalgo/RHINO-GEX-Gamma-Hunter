# RHINO GEX — Gamma Hunter (Git / Vercel Ready)

## Repository Structure
- `index.html` — Single-page GEX terminal with Live Stream Verdict Strip, Premiums (CE/PE LTP), Gamma Torus, Score Ladder, Event Engine, Conversational Memory, Data Integrity & Session awareness, and Telugu/English Voice Anchor.
- `api/anchor.js` — Vercel Serverless Function calling Gemini (`GEMINI_API_KEY`) with structured 5-part market anchor commentary and safe fallback when unconfigured.
- `api/news.js` — Vercel Serverless Function for verified market news (`MARKET_NEWS_FEED_URL`) with 120s caching and explicit unavailable status when no verified feed is configured.
- `api/upstox.js` — Vercel Serverless proxy for Upstox option contracts and option chain endpoints.

## Vercel Environment Variables
- `GEMINI_API_KEY` (optional, server-side only) — Enables LLM-generated natural market commentary via `/api/anchor`.
- `MARKET_NEWS_FEED_URL` (optional, server-side only) — JSON or RSS URL returning verified, timestamped market headlines for `/api/news`.
- `UPSTOX_ACCESS_TOKEN` (optional fallback) — Can also be supplied per session in the UI `LINK` drawer.
