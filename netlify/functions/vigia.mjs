export default async (req) => {
  const API_KEY = "349ff046930142d98e2a74638aedd588";
  const NTFY_URL = "https://ntfy.sh/nasdaq_821_327_alerts";
  const INTERVAL = "5min";

  const isManual = req && req.method === "GET" && new URL(req.url).searchParams.get("cron") !== "1";

  const url = `https://api.twelvedata.com/time_series?symbol=QQQ&interval=${INTERVAL}&outputsize=220&apikey=${API_KEY}`;
  const res = await fetch(url);
  const data = await res.json();

  if (!data.values || data.values.length < 205) {
    return new Response("Error API Twelve Data: " + JSON.stringify(data), { status: 200 });
  }

  const bars = data.values.slice().reverse();
  const closes = bars.map(b => parseFloat(b.close));

  const calcEMA = (arr, period) => {
    const k = 2 / (period + 1);
    let ema = arr[0];
    return arr.map((val, idx) => {
      if (idx > 0) ema = val * k + ema * (1 - k);
      return ema;
    });
  };

  const ema8 = calcEMA(closes, 8);
  const ema21 = calcEMA(closes, 21);
  const ema50 = calcEMA(closes, 50);
  const ema200 = calcEMA(closes, 200);

  const n = closes.length - 2;
  const c8 = ema8[n], p8 = ema8[n - 1];
  const c21 = ema21[n], p21 = ema21[n - 1];
  const c50 = ema50[n], p50 = ema50[n - 1];
  const c200 = ema200[n], p200 = ema200[n - 1];
  const precio = closes[n].toFixed(2);

  const sendPush = async (title, msg, priority, tags) => {
    await fetch(NTFY_URL, {
      method: "POST",
      headers: { "Title": title, "Priority": priority, "Tags": tags },
      body: msg
    });
  };

  const abanicoUpNow = c8 > c21 && c21 > c50 && c50 > c200;
  const abanicoUpPrev = p8 > p21 && p21 > p50 && p50 > p200;
  const abanicoDnNow = c8 < c21 && c21 < c50 && c50 < c200;
  const abanicoDnPrev = p8 < p21 && p21 < p50 && p50 < p200;
  const cruceUp = p8 <= p21 && c8 > c21;
  const cruceDn = p8 >= p21 && c8 < c21;

  let estado = "Sin cruce nuevo";

  if (abanicoUpNow && !abanicoUpPrev) {
    estado = "ABANICO ALCISTA";
    await sendPush(`ABANICO ALCISTA QQQ (${INTERVAL})`, `8 > 21 > 50 > 200 en $${precio}`, "urgent", "rocket");
  } else if (abanicoDnNow && !abanicoDnPrev) {
    estado = "ABANICO BAJISTA";
    await sendPush(`ABANICO BAJISTA QQQ (${INTERVAL})`, `8 < 21 < 50 < 200 en $${precio}`, "urgent", "warning");
  } else if (cruceUp) {
    estado = "CRUCE ALCISTA 8/21";
    await sendPush(`CRUCE ALCISTA 8/21 QQQ (${INTERVAL})`, `EMA 8 cruzo arriba de EMA 21 en $${precio}`, "high", "green_circle");
  } else if (cruceDn) {
    estado = "CRUCE BAJISTA 8/21";
    await sendPush(`CRUCE BAJISTA 8/21 QQQ (${INTERVAL})`, `EMA 8 cruzo debajo de EMA 21 en $${precio}`, "high", "red_circle");
  } else if (isManual) {
    estado = "Prueba manual enviada";
    await sendPush(
      "VIGIA NETLIFY ACTIVO (QQQ)",
      `Precio: $${precio} | EMA8: ${c8.toFixed(2)} | EMA21: ${c21.toFixed(2)}`,
      "high",
      "white_check_mark"
    );
  }

  return new Response(`OK - QQQ: $${precio} (${estado})`, { status: 200 });
};

export const config = {
  schedule: "*/5 * * * *"
};
