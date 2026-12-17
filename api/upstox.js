export default async function handler(req, res) {
  const { p = "health", ...rest } = req.query || {};
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim() || process.env.UPSTOX_ACCESS_TOKEN || "";

  if (p === "health") {
    return res.status(200).json({
      status: "success",
      data: {
        ok: true,
        has_auth: Boolean(token),
        timestamp: new Date().toISOString()
      }
    });
  }

  if (!token) {
    return res.status(401).json({
      status: "error",
      message: "Missing Upstox access token. Provide Bearer token in LINK drawer or set UPSTOX_ACCESS_TOKEN."
    });
  }

  try {
    const cleanPath = String(p).replace(/^\/+/, "");
    const queryStr = new URLSearchParams(rest).toString();
    const targetUrl = `https://api.upstox.com/${cleanPath}${queryStr ? "?" + queryStr : ""}`;

    const upstream = await fetch(targetUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`
      }
    });

    const text = await upstream.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return res.status(upstream.status || 502).json({
        status: "error",
        message: "Non-JSON response from Upstox API",
        raw: text.slice(0, 200)
      });
    }

    return res.status(upstream.status || 200).json(parsed);
  } catch (err) {
    return res.status(502).json({
      status: "error",
      message: err?.message || "Upstream Upstox proxy error"
    });
  }
}
