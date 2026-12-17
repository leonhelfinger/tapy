"use client";

import * as React from "react";

/* Die Tabs teilen sich die Leiste, statt zu scrollen: 220 oben, 28 unten.
   Die Breite kommt aus der gemessenen Leiste, nicht aus einer festen Zahl —
   der Ausleger fuer den Bereich waechst mit dem Inhalt, der "+"-Knopf folgt
   dem letzten Tab. */
export function useTabWidth(tabCount: number): {
  readonly stripRef: React.RefObject<HTMLDivElement | null>;
  readonly toolbarRef: React.RefObject<HTMLDivElement | null>;
} {
  const stripRef = React.useRef<HTMLDivElement>(null);
  const toolbarRef = React.useRef<HTMLDivElement>(null);


  /* Die Tabs teilen sich die Leiste, statt zu scrollen: 220 oben, 40 unten —
     und wenn selbst 40 nicht mehr passen, gibt die Untergrenze nach, damit
     die Leiste nie einen Scrollbalken bekommt (20 Tabs = 34 px). */
  React.useEffect(() => {
    const strip = stripRef.current;
    const toolbar = toolbarRef.current;
    /* Die Leiste selbst schrumpft auf ihren Inhalt; der verfuegbare Platz
       steht im Elternknoten (flex-1). Ohne ihn rechnet ein einzelner Tab
       gegen seine eigene Breite und faellt auf 28 px. */
    const host = strip?.parentElement ?? null;
    if (!strip || !toolbar || !host) return;
    const GAP = 4;
    const update = (): void => {
      const count = Math.max(tabCount, 1);
      const hostStyle = window.getComputedStyle(host);
      const hostInner = host.clientWidth -
        parseFloat(hostStyle.paddingLeft || "0") -
        parseFloat(hostStyle.paddingRight || "0");
      const available = hostInner - toolbar.offsetWidth - GAP;
      const share = Math.floor((available - GAP * (count - 1)) / count);
      strip.style.setProperty(
        "--tab-w",
        `${Math.min(Math.max(share, 28), 220)}px`
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(host);
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, [tabCount]);


  return { stripRef, toolbarRef };
}
