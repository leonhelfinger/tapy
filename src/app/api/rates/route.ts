import { NextResponse } from "next/server";
import {
  CurrencyRatesMap,
  DEFAULT_FALLBACK_RATES_IN_USD,
  ExchangeRatesApiResponse,
} from "@/types/currency";

interface FrankfurterResponse {
  readonly rates: Record<string, number>;
}

interface BinanceTickerItem {
  readonly symbol: string;
  readonly price: string;
}

interface CacheContainer {
  ratesInUsd: CurrencyRatesMap;
  lastUpdatedAt: number;
}

let serverMemoryCache: CacheContainer | null = null;
const CACHE_TTL_MILLISECONDS = 60 * 60 * 1000; // 1 Stunde TTL

function isCacheValid(cache: CacheContainer | null): boolean {
  if (!cache) return false;
  return Date.now() - cache.lastUpdatedAt < CACHE_TTL_MILLISECONDS;
}

async function fetchFiatRatesFromFrankfurter(): Promise<CurrencyRatesMap> {
  const response = await fetch("https://api.frankfurter.app/latest?from=USD", {
    next: { revalidate: 3600 },
  });
  if (!response.ok) throw new Error("Frankfurter API nicht erreichbar");
  const data = (await response.json()) as FrankfurterResponse;

  const fiatRatesInUsd: CurrencyRatesMap = { USD: 1.0 };
  for (const [currencyCode, unitsPerUsd] of Object.entries(data.rates)) {
    if (unitsPerUsd > 0) {
      fiatRatesInUsd[currencyCode.toUpperCase()] = 1 / unitsPerUsd;
    }
  }
  return fiatRatesInUsd;
}

async function fetchCryptoRatesFromBinance(): Promise<CurrencyRatesMap> {
  const symbols = '["BTCUSDT","ETHUSDT","SOLUSDT"]';
  const url = `https://api.binance.com/api/v3/ticker/price?symbols=${encodeURIComponent(symbols)}`;
  const response = await fetch(url, { next: { revalidate: 3600 } });
  if (!response.ok) throw new Error("Binance API nicht erreichbar");
  const data = (await response.json()) as BinanceTickerItem[];

  const cryptoRates: CurrencyRatesMap = {};
  for (const item of data) {
    const cleanSymbol = item.symbol.replace("USDT", "");
    cryptoRates[cleanSymbol] = parseFloat(item.price);
  }
  return cryptoRates;
}

async function loadCombinedRates(): Promise<CurrencyRatesMap> {
  const [fiatRates, cryptoRates] = await Promise.all([
    fetchFiatRatesFromFrankfurter(),
    fetchCryptoRatesFromBinance(),
  ]);
  return {
    ...DEFAULT_FALLBACK_RATES_IN_USD,
    ...fiatRates,
    ...cryptoRates,
  };
}

function respondWithCachedRates(
  cache: CacheContainer
): NextResponse<ExchangeRatesApiResponse> {
  return NextResponse.json({
    baseCurrency: "USD",
    ratesInUsd: cache.ratesInUsd,
    lastUpdatedAt: cache.lastUpdatedAt,
    isLive: true,
  });
}

function respondWithFallbackRates(): NextResponse<ExchangeRatesApiResponse> {
  const fallbackRates =
    serverMemoryCache?.ratesInUsd ?? DEFAULT_FALLBACK_RATES_IN_USD;
  return NextResponse.json({
    baseCurrency: "USD",
    ratesInUsd: fallbackRates,
    lastUpdatedAt: serverMemoryCache?.lastUpdatedAt ?? Date.now(),
    isLive: false,
  });
}

export const dynamic = "force-static";

export async function GET(): Promise<NextResponse<ExchangeRatesApiResponse>> {
  if (isCacheValid(serverMemoryCache)) {
    return respondWithCachedRates(serverMemoryCache!);
  }

  try {
    const freshRates = await loadCombinedRates();
    serverMemoryCache = {
      ratesInUsd: freshRates,
      lastUpdatedAt: Date.now(),
    };
    return respondWithCachedRates(serverMemoryCache);
  } catch {
    return respondWithFallbackRates();
  }
}
