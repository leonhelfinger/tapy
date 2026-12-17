"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import {
  ActivityIcon,
  BookOpenIcon,
  CommandIcon,
  DownloadIcon,
  InfoIcon,
  MailIcon,
  MessageSquareIcon,
  PaletteIcon,
  PanelLeftIcon,
  PanelRightIcon,
  SettingsIcon,
  Trash2Icon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buildFeedbackMailto } from "@/lib/app-menu/feedback-mailto";
import { isAllowedExternalUrl } from "@/lib/app-menu/external-link";
import { describeSystem } from "@/lib/app-menu/system-description";
import { useSystemInfo } from "@/lib/app-menu/use-system-info";
import { openExternal } from "@/lib/desktop/desktop-bridge";
import { RELEASE } from "@/lib/release";
import { useSettings, useT, useTranslations } from "@/lib/settings-store";

export interface AppMenuProps {
  readonly onOpenSettings: () => void;
  readonly onOpenAbout: () => void;
  readonly onOpenTrash: () => void;
  readonly onOpenShortcuts: () => void;
  readonly onOpenStatus: () => void;
  readonly trashedCount: number;
}

const ICON_CLASS = "size-4";

/* Seitenleiste und Ergebnisspalte sind reine Umschalter: der Arbeitsbereich
   hoert die Events, die auch die Tastenkuerzel ausloesen. */
function toggleShellRegion(eventName: string): void {
  window.dispatchEvent(new CustomEvent(eventName));
}
const HINT_CLASS = "ml-auto text-meta text-muted-foreground";

/* Das Menue am Logo, gemessen an Linears Menue: 222 breit, Zeilen 32,
   Icons 16, Labels auf derselben Kante, Shortcut-Hinweise rechtsbuendig. */
const DOCS_URL = "https://gettapy.com/docs";

export function AppMenu(props: AppMenuProps): React.JSX.Element {
  const translations = useTranslations();
  const t = useT();
  const settings = useSettings();
  const system = useSystemInfo();
  const { theme, setTheme } = useTheme();

  const feedbackHref = buildFeedbackMailto({
    subject: t("feedbackSubject", { version: RELEASE.version }),
    version: RELEASE.version,
    system: describeSystem(system),
    language: settings.language,
    labels: {
      version: t("statusVersion"),
      system: t("statusSystem"),
      language: t("statusLanguage"),
    },
  });

  /* Ein `<a href>` reicht nicht: WKWebView bricht `mailto:` und fremde
     `https:`-Ziele ohne Handler ab. Alles hier geht ueber `open_external`,
     das nur `mailto:` und gettapy.com zulaesst. */
  const openLink = React.useCallback((url: string): void => {
    if (!isAllowedExternalUrl(url)) return;
    void openExternal(url);
  }, []);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Tapy"
            aria-haspopup="menu"
            className="size-8 rounded-full text-muted-foreground hover:bg-surface-hover"
          />
        }
      >
        {/* Zwei Dateien statt einer Theme-Abfrage: `resolvedTheme` kommt
            im ersten Render `undefined` an, dann wäre das weiße Zeichen
            auch im hellen Theme zu sehen. `dark:` entscheidet im CSS. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/tapy-icon-black.png"
          alt=""
          width={20}
          height={20}
          className="size-5 object-contain dark:hidden"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/tapy-icon-white.png"
          alt=""
          width={20}
          height={20}
          className="hidden size-5 object-contain dark:block"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-[222px]">
        <DropdownMenuItem onClick={() => openLink(DOCS_URL)}>
          <BookOpenIcon className={ICON_CLASS} />
          {translations.appMenuDocumentation}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => openLink("mailto:support@gettapy.com")}
        >
          <MailIcon className={ICON_CLASS} />
          {translations.appMenuContact}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openLink(feedbackHref)}>
          <MessageSquareIcon className={ICON_CLASS} />
          {translations.appMenuFeedback}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => props.onOpenShortcuts()}>
          <CommandIcon className={ICON_CLASS} />
          {translations.appMenuShortcuts}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => props.onOpenStatus()}>
          <ActivityIcon className={ICON_CLASS} />
          {translations.appMenuStatus}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openLink("https://gettapy.com")}>
          <DownloadIcon className={ICON_CLASS} />
          {translations.appMenuDownloads}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => props.onOpenSettings()}>
          <SettingsIcon className={ICON_CLASS} />
          {translations.settingsTooltip}
          <span className={HINT_CLASS}>⌘,</span>
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="h-(--height-menu-row)">
            <PaletteIcon className={ICON_CLASS} />
            {translations.appearanceHeading}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup
              value={theme ?? "system"}
              onValueChange={setTheme}
            >
              <DropdownMenuRadioItem value="system">
                {translations.themeSystem}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="light">
                {translations.themeLight}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">
                {translations.themeDark}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {props.trashedCount > 0 ? (
          <DropdownMenuItem onClick={() => props.onOpenTrash()}>
            <Trash2Icon className={ICON_CLASS} />
            {translations.trashFolderTitle}
            <span className="ml-auto font-mono text-meta tabular-nums text-muted-foreground">
              {props.trashedCount}
            </span>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem
          onClick={() => toggleShellRegion("tapy:toggle-left-sidebar")}
        >
          <PanelLeftIcon className={ICON_CLASS} />
          {translations.shortcutSidebar}
          <span className={HINT_CLASS}>⌘/</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => toggleShellRegion("tapy:toggle-right-results")}
        >
          <PanelRightIcon className={ICON_CLASS} />
          {translations.resultsAriaLabel}
          <span className={HINT_CLASS}>⌘B</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => props.onOpenAbout()}>
          <InfoIcon className={ICON_CLASS} />
          {translations.tabAbout}
        </DropdownMenuItem>
        <div className="px-2 pt-1 pb-1.5 select-none">
          <p className="text-meta font-medium uppercase tracking-[0.04em] text-muted-foreground">
            {translations.appMenuWhatsNew}
          </p>
          {/* Jeder Punkt bleibt eine Zeile: was nicht passt, wird
              abgeschnitten und steht im `title`, statt umzubrechen. */}
          <ul className="mt-1 flex flex-col gap-0.5 text-meta text-muted-foreground">
            <li className="truncate" title={translations.whatsNewOne}>
              {translations.whatsNewOne}
            </li>
            <li className="truncate" title={translations.whatsNewTwo}>
              {translations.whatsNewTwo}
            </li>
            <li className="truncate" title={translations.whatsNewThree}>
              {translations.whatsNewThree}
            </li>
          </ul>
        </div>
        <DropdownMenuSeparator />
        <div className="ps-8 pe-2 py-1.5 text-meta text-muted-foreground select-none">
          Tapy {RELEASE.version}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
