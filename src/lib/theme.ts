/* The first paint must not guess: next-themes adds the theme class only after
   hydration. This script runs blocking in the app shell and sets the class,
   color-scheme and canvas color before anything becomes visible. */

/** next-themes writes "light" | "dark" | "system" under this key. */
export const APP_THEME_KEY = "theme";

/** Canvas colors painted before the first stylesheet; mirrors --shell-canvas. */
export const BOOT_CANVAS = { light: "#efeff2", dark: "#08090a" } as const;

export type BootTheme = "light" | "dark";

/** A stored choice wins. Without one the app stays dark (layout defaultTheme). */
export function resolveBootTheme(stored: string | null): BootTheme {
  return stored === "light" || stored === "dark" ? stored : "dark";
}

export function themeBootScript(): string {
  const { light, dark } = BOOT_CANVAS;
  return `(function(){try{
var s=localStorage.getItem("${APP_THEME_KEY}");
var t=(s==="light"||s==="dark")?s:"dark",r=document.documentElement;
r.style.colorScheme=t;
r.style.backgroundColor=t==="dark"?"${dark}":"${light}";
if(t==="dark"){r.classList.add("dark");}else{r.classList.remove("dark");}
}catch(e){}})();`;
}
