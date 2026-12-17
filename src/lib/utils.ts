import { createCn } from "cn/config";

/**
 * Klassen zusammenfuehren. Die Type-Skala aus `globals.css` (`text-ui`,
 * `text-meta`, `text-title`, `text-display`) ist eigene Utility, die der
 * Standard-Merge nicht kennt: er haelt sie fuer eine Textfarbe und wirft sie
 * weg, sobald `text-foreground` folgt. Deshalb hier als Schriftgroesse
 * eintragen — sonst gewinnt die geerbte 16 px des Browsers.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [{ text: ["ui", "meta", "title", "display"] }],
    },
  },
});
