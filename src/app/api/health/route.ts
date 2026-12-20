import { NextResponse } from "next/server";
import { evaluateSheet } from "@/engine";

export const dynamic = "force-static";

export function GET(): NextResponse {
  // 1. Rechen-Engine Liveness Prüfung
  let engineStatus: "ready" | "degraded" = "ready";
  try {
    const evaluatedLines = evaluateSheet(["1 + 1"]);
    const firstLine = evaluatedLines[0];
    if (
      !firstLine ||
      firstLine.calculationResult.status !== "Success" ||
      firstLine.calculationResult.computedValue !== 2
    ) {
      engineStatus = "degraded";
    }
  } catch {
    engineStatus = "degraded";
  }

  const payload = {
    status: engineStatus === "ready" ? "healthy" : "degraded",
    app: "tapy",
    version: "1.1.0",
    timestamp: new Date().toISOString(),
    services: {
      storage: "local-first",
      engine: engineStatus,
      sync: "operational",
    },
  };

  return NextResponse.json(payload, {
    status: engineStatus === "ready" ? 200 : 503,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
