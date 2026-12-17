import * as React from "react";

const MOBILE_MEDIA_QUERY = "(max-width: 767px)";

function subscribeToMobileMediaQuery(onViewportChange: () => void): () => void {
  const mediaQueryList = window.matchMedia(MOBILE_MEDIA_QUERY);
  mediaQueryList.addEventListener("change", onViewportChange);
  return () => {
    mediaQueryList.removeEventListener("change", onViewportChange);
  };
}

function getMobileSnapshot(): boolean {
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

function getServerMobileSnapshot(): boolean {
  return false;
}

export function useIsMobile(): boolean {
  return React.useSyncExternalStore(
    subscribeToMobileMediaQuery,
    getMobileSnapshot,
    getServerMobileSnapshot
  );
}
