"use client";

import { useCallback, useEffect, useState } from "react";
import { liveDataEnabled } from "@/lib/features";
import {
  CurrencyRatesMap,
  DEFAULT_FALLBACK_RATES_IN_USD,
  ExchangeRatesApiResponse,
} from "@/types/currency";

export interface ExchangeRatesState {
  readonly ratesInUsd: CurrencyRatesMap;
  readonly lastUpdatedAt: number | null;
  readonly isLive: boolean;
  readonly isRefreshing: boolean;
  readonly refreshRates: () => Promise<void>;
}

interface InternalRatesSnapshot {
  readonly ratesInUsd: CurrencyRatesMap;
  readonly lastUpdatedAt: number | null;
  readonly isLive: boolean;
}

const INITIAL_RATES_SNAPSHOT: InternalRatesSnapshot = {
  ratesInUsd: DEFAULT_FALLBACK_RATES_IN_USD,
  lastUpdatedAt: null,
  isLive: false,
};

async function requestRatesEndpoint(): Promise<InternalRatesSnapshot> {
  const response = await fetch("/api/rates");
  if (!response.ok) {
    throw new Error("Wechselkurse konnten nicht geladen werden");
  }
  const payload = (await response.json()) as ExchangeRatesApiResponse;
  return {
    ratesInUsd: payload.ratesInUsd,
    lastUpdatedAt: payload.lastUpdatedAt,
    isLive: payload.isLive,
  };
}

function useInitialRatesLoad(
  onLoaded: (snapshot: InternalRatesSnapshot) => void,
  onFailed: () => void
): void {
  useEffect(() => {
    // 1.0 ships with fixed fallback rates and must not hit /api/rates.
    if (!liveDataEnabled) return;
    let isCancelled = false;
    requestRatesEndpoint()
      .then((nextSnapshot) => {
        if (!isCancelled) onLoaded(nextSnapshot);
      })
      .catch(() => {
        if (!isCancelled) onFailed();
      });
    return () => {
      isCancelled = true;
    };
  }, [onLoaded, onFailed]);
}

/**
 * Lädt die aktuellen Fiat- und Krypto-Wechselkurse einmalig beim Start im Hintergrund.
 */
export function useExchangeRates(): ExchangeRatesState {
  const [snapshot, setSnapshot] = useState<InternalRatesSnapshot>(
    INITIAL_RATES_SNAPSHOT
  );
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const markFallback = useCallback((): void => {
    setSnapshot((previous) => ({ ...previous, isLive: false }));
  }, []);

  const refreshRates = useCallback(async (): Promise<void> => {
    if (!liveDataEnabled) return;
    setIsRefreshing(true);
    try {
      setSnapshot(await requestRatesEndpoint());
    } catch {
      markFallback();
    } finally {
      setIsRefreshing(false);
    }
  }, [markFallback]);

  useInitialRatesLoad(setSnapshot, markFallback);
  return { ...snapshot, isRefreshing, refreshRates };
}
