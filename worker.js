// Salkkuseuranta – Cloudflare Worker, joka välittää Yahoo Financen tiedot puhelimen sovellukselle.
// Reitit:
//   /chart?s=SAMPO.HE&range=1y&interval=1d   kurssit ja kurssihistoria
//   /summary?s=SAMPO.HE                       tunnusluvut, toimiala ja analyytikkotiedot
//   /search?q=sampo                           osakehaku nimellä
//   /sync  (GET/PUT, otsake X-Sync-Key)        osakelistan synkronointi laitteiden välillä.
//          Vaatii KV-tilan, joka on liitetty Workeriin nimellä SALKKU.

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "*",
};

let auth = null; // { cookie, crumb, at }

async function getAuth(force = false) {
  if (!force && auth && Date.now() - auth.at < 30 * 60 * 1000) return auth;
  let cookie = "";
  for (const url of ["https://fc.yahoo.com/", "https://finance.yahoo.com/"]) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA }, redirect: "manual" });
      const sc = r.headers.get("set-cookie") || "";
      const m = sc.match(/A3=[^;]+/) || sc.match(/A1=[^;]+/) || sc.match(/B=[^;]+/);
      if (m) { cookie = m[0]; break; }
    } catch (e) {}
  }
  const r = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", {
    headers: { "User-Agent": UA, Cookie: cookie },
  });
  const crumb = (await r.text()).trim();
  auth = { cookie, crumb, at: Date.now() };
  return auth;
}

async function syncId(key) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("salkku:" + key));
  return "h:" + [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function json(body, status = 200, maxAge = 15) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": maxAge ? `max-age=${maxAge}` : "no-store" },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    const url = new URL(request.url);
    const p = url.searchParams;
    try {
      if (url.pathname === "/sync") {
        if (!env || !env.SALKKU) return json({ error: "KV-tilaa SALKKU ei ole liitetty Workeriin" }, 501, 0);
        const key = request.headers.get("X-Sync-Key") || "";
        if (key.length < 8) return json({ error: "Synkronointiavain on liian lyhyt (vähintään 8 merkkiä)" }, 400, 0);
        const id = await syncId(key);
        if (request.method === "PUT") {
          const body = await request.text();
          if (body.length > 100000) return json({ error: "Liian suuri" }, 413, 0);
          const d = JSON.parse(body);
          if (!Array.isArray(d.holdings)) return json({ error: "holdings puuttuu" }, 400, 0);
          await env.SALKKU.put(id, JSON.stringify({ holdings: d.holdings, t: +d.t || Date.now() }));
          return json({ ok: true }, 200, 0);
        }
        const v = await env.SALKKU.get(id);
        return json(v || { holdings: null, t: 0 }, 200, 0);
      }
      if (url.pathname === "/chart") {
        const s = p.get("s");
        if (!s) return json({ error: "s puuttuu" }, 400);
        const range = p.get("range") || "1y";
        const interval = p.get("interval") || "1d";
        const y = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=${range}&interval=${interval}&events=div%2Csplit&includeAdjustedClose=true`;
        const r = await fetch(y, { headers: { "User-Agent": UA } });
        return json(await r.text(), r.status, 15);
      }
      if (url.pathname === "/summary") {
        const s = p.get("s");
        if (!s) return json({ error: "s puuttuu" }, 400);
        const modules =
          "assetProfile,price,summaryDetail,defaultKeyStatistics,financialData,recommendationTrend,upgradeDowngradeHistory";
        for (let attempt = 0; attempt < 2; attempt++) {
          const a = await getAuth(attempt > 0);
          const y = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(s)}?modules=${modules}&crumb=${encodeURIComponent(a.crumb)}`;
          const r = await fetch(y, { headers: { "User-Agent": UA, Cookie: a.cookie } });
          if (r.status === 401 || r.status === 403) continue;
          return json(await r.text(), r.status, 600);
        }
        return json({ error: "Yahoo hylkäsi pyynnön (crumb)" }, 502);
      }
      if (url.pathname === "/search") {
        const q = p.get("q") || "";
        const y = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0`;
        const r = await fetch(y, { headers: { "User-Agent": UA } });
        return json(await r.text(), r.status, 3600);
      }
      return json({ ok: true, routes: ["/chart?s=", "/summary?s=", "/search?q=", "/sync"], sync: !!(env && env.SALKKU) });
    } catch (e) {
      return json({ error: String(e) }, 500);
    }
  },
};
