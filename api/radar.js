import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const operators=require('../web/operators.json')
const snapshot=require('../web/radar.json')
let cached,
  expires = 0;
async function radar() {
  if (Date.now() > expires) {
    expires = Date.now() + 180000;
    try {
      const source = await fetch("https://opensky-network.org/api/states/all", {
        signal: AbortSignal.timeout(9000),
      });
      if (!source.ok) throw Error();
      const raw = await source.json(),
        flights = [];
      for (let v of raw.states || []) {
        let code = (v[1] || "").trim(),
          op = operators[code.slice(0, 3)];
        if (
          !op ||
          v[8] ||
          !v[3] ||
          raw.time - v[3] >= 120 ||
          !/^[A-Z]{3}[0-9][A-Z0-9]*$/.test(code) ||
          [5, 6, 7, 9, 10].some((k) => v[k] == null)
        )
          continue;
        flights.push([
          code,
          +v[6].toFixed(3),
          +v[5].toFixed(3),
          Math.round(v[7] * 3.28084),
          Math.round(v[9] * 3.6),
          Math.round(v[10]),
          op,
        ]);
      }
      if (flights.length) cached = JSON.stringify({ time: raw.time, flights });
    } catch {}
  }
  return cached
    ? new Response(cached, {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "private, max-age=60",
        },
      })
    : new Response("Feed unavailable", { status: 503 });
}

export default async function handler(req,res){
 const result=await radar()
 res.setHeader('Cache-Control','public, max-age=60, s-maxage=180, stale-while-revalidate=300')
 res.setHeader('X-FlightScope-Data',result.ok?'opensky':'archive')
 return res.status(200).json(result.ok?await result.json():snapshot)
}
