export default async (req) => {
  const API_KEY = "349ff046930142d98e2a74638aedd588";
  const NTFY_URL = "https://ntfy.sh/nasdaq_821_327_alerts";
  const INTERVAL = "5min";

  async function sendPush(title, body, priority = "high", tags = "chart_with_upwards_trend") {
    await fetch(NTFY_URL, {
      method: "POST",
      headers: {
        "Title": title,
        "Priority": priority,
        "Tags": tags
      },
      body: body
    });
  }

  function calcEMA(closes, period) {
    const k = 2 / (period + 1);
    let ema = closes[0];
    const result = [ema];
    for (let i = 1; i < closes.length; i++) {
      ema = closes[i] * k + ema * (1 - k);
      result.push(ema);
    }
    return result;
  }

  try {
    const url = `https://api.twelvedata.com/time_series?symbol=QQQ&interval=${INTERVAL}&outputsize=220&apikey=${API_KEY}`;
    const res = await fetch(url);
    const data = await res.json();

    if (!data.values || data.values.length < 205) {
      return new Response("Error API TwelveData: " + JSON.stringify(data), { status: 200 });
    }

    const bars = data.values.slice().reverse();
    const closes = bars.map(b => parseFloat(b.close));

    const ema8   = calcEMA(closes, 8);
    const ema21  = calcEMA(closes, 21);
    const ema50  = calcEMA(closes, 50);
    const ema200 = calcEMA(closes, 200);

    const n = closes.length - 2;
    const c8 = ema8[n],     p8 = ema8[n - 1];
    const c21 = ema21[n],   p21 = ema21[n - 1];
    const c50 = ema50[n],   p50 = ema50[n - 1];
    const c200 = ema200[n], p200 = ema200[n - 1];
    const precio = closes[n].toFixed(2);

    const abanicoUpNow  = c8 > c21 && c21 > c50 && c50 > c200;
    const abanicoUpPrev = p8 > p21 && p21 > p50 && p50 > p200;
    const abanicoDnNow  = c8 < c21 && c21 < c50 && c50 < c200;
    const abanicoDnPrev = p8 < p21 && p21 < p50 && p50 < p200;
    const cruceUp = p8 <= p21 && c8 > c21;
    const cruceDn = p8 >= p21 && c8 < c21;

    if (abanicoUpNow && !abanicoUpPrev) {
      await sendPush(`ABANICO ALCISTA QQQ (${INTERVAL})`, `8 > 21 > 50 > 200 en $${precio}`, "urgent", "rocket");
    } else if (abanicoDnNow && !abanicoDnPrev) {
      await sendPush(`ABANICO BAJISTA QQQ (${INTERVAL})`, `8 < 21 < 50 < 200 en $${precio}`, "urgent", "warning");
    } else if (cruceUp) {
      await sendPush(`CRUCE ALCISTA 8/21 QQQ (${INTERVAL})`, `EMA 8 cruzo arriba de EMA 21 en $${precio}`, "high", "green_circle");
    } else if (cruceDn) {
      await sendPush(`CRUCE BAJISTA 8/21 QQQ (${INTERVAL})`, `EMA 8 cruzo debajo de EMA 21 en $${precio}`, "high", "red_circle");
    }

    return new Response(`OK - QQQ: $${precio}`, { status: 200 });
  } catch (err) {
    return new Response("Error interno: " + err.message, { status: 200 });
  }
};

export const config = {
  schedule: "*/5 * * * *"
};
