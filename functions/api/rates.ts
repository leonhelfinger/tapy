interface FrankfurterRatesResponse {
  readonly rates: Record<string, number>;
}

interface BinanceTickerResponseItem {
  readonly symbol: string;
  readonly price: string;
}

const FALLBACK_RATES_IN_USD: Record<string, number> = {
  USD: 1.0,
  EUR: 1.08,
  GBP: 1.28,
  CHF: 1.12,
  JPY: 0.0065,
  CAD: 0.74,
  AUD: 0.65,
  CNY: 0.14,
  BTC: 65000,
  ETH: 3500,
  SOL: 140,
};

async function fetchFiatRates(): Promise<Record<string, number>> {
  const response = await fetch("https://api.frankfurter.app/latest?from=USD", {
    headers: { "User-Agent": "Tapy/1.0 (gettapy.com)" },
  });
  if (!response.ok)
    throw new Error("Frankfurter unreachable: " + response.status);
  const data = (await response.json()) as FrankfurterRatesResponse;
  const fiat: Record<string, number> = { USD: 1.0 };
  for (const [code, rate] of Object.entries(data.rates)) {
    if (rate > 0) fiat[code.toUpperCase()] = 1 / rate;
  }
  return fiat;
}

async function fetchCryptoRates(): Promise<Record<string, number>> {
  const url =
    "https://api.binance.com/api/v3/ticker/price?symbols=%5B%22BTCUSDT%22%2C%22ETHUSDT%22%2C%22SOLUSDT%22%5D";
  const response = await fetch(url, {
    headers: { "User-Agent": "Tapy/1.0 (gettapy.com)" },
  });
  if (!response.ok) throw new Error("Binance unreachable: " + response.status);
  const data = (await response.json()) as BinanceTickerResponseItem[];
  const crypto: Record<string, number> = {};
  for (const item of data) {
    crypto[item.symbol.replace("USDT", "")] = parseFloat(item.price);
  }
  return crypto;
}

export async function onRequestGet(): Promise<Response> {
  let fiat: Record<string, number> = {};
  let crypto: Record<string, number> = {};
  let isLive = false;

  try {
    fiat = await fetchFiatRates();
    isLive = true;
  } catch {
    // Keep fallback fiat
  }

  try {
    crypto = await fetchCryptoRates();
    isLive = true;
  } catch {
    // Keep fallback crypto
  }

  const ratesInUsd = {
    ...FALLBACK_RATES_IN_USD,
    ...fiat,
    ...crypto,
  };

  return new Response(
    JSON.stringify({
      baseCurrency: "USD",
      ratesInUsd,
      lastUpdatedAt: Date.now(),
      isLive,
    }),
    {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}
