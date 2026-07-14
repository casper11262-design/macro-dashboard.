// Vercel serverless function: proxies GNews.io so the free API key never
// reaches the browser. Requires the GNEWS_API_KEY environment variable to be
// set in the hosting project's settings.
module.exports = async (req, res) => {
  var q = req.query && req.query.q;
  if (!q || typeof q !== "string") {
    res.status(400).json({ error: "missing 'q' query parameter" });
    return;
  }
  var apiKey = process.env.GNEWS_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "GNEWS_API_KEY is not configured on the server" });
    return;
  }

  var url = "https://gnews.io/api/v4/search?" + new URLSearchParams({
    q: q, lang: "en", max: "5", sortby: "publishedAt", token: apiKey
  }).toString();

  try {
    var upstream = await fetch(url);
    var data = await upstream.json();
    if (!upstream.ok) {
      res.status(upstream.status).json({ error: data.errors || data.message || "GNews request failed" });
      return;
    }
    var articles = (data.articles || []).map(function (a) {
      return {
        title: a.title,
        url: a.url,
        source: a.source && a.source.name ? a.source.name : "",
        publishedAt: a.publishedAt
      };
    });
    res.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate=3600");
    res.status(200).json({ articles: articles });
  } catch (e) {
    res.status(500).json({ error: String(e && e.message ? e.message : e) });
  }
};
