export type AppLocale =
  "de" | "en" | "es" | "fr" | "it" | "pt" | "zh" | "ja" | "id";

export interface LocaleOption {
  readonly value: AppLocale;
  readonly label: string;
}

export const SUPPORTED_LOCALE_OPTIONS: ReadonlyArray<LocaleOption> = [
  { value: "de", label: "Deutsch (de)" },
  { value: "en", label: "English (en)" },
  { value: "es", label: "Español (es)" },
  { value: "fr", label: "Français (fr)" },
  { value: "it", label: "Italiano (it)" },
  { value: "pt", label: "Português (pt)" },
  { value: "zh", label: "中文 (zh)" },
  { value: "ja", label: "日本語 (ja)" },
  { value: "id", label: "Bahasa Indonesia (id)" },
];

export interface SyntaxCategoryTranslations {
  readonly basicMath: string;
  readonly powers: string;
  readonly percentages: string;
  readonly markupDiscount: string;
  readonly fiat: string;
  readonly crypto: string;
  readonly mixedCurrencies: string;
  readonly variables: string;
  readonly labels: string;
  readonly lineReferences: string;
  readonly prevLine: string;
  readonly total: string;
  readonly notes: string;
}

export interface SyntaxDescriptionTranslations {
  readonly liveRateUsd: string;
  readonly liveRateEur: string;
  readonly sumInUsd: string;
  readonly lineSum: string;
  readonly lastResultTimesTwo: string;
  readonly totalSum: string;
  readonly ignored: string;
}

export interface SyntaxTranslations {
  readonly categories: SyntaxCategoryTranslations;
  readonly descriptions: SyntaxDescriptionTranslations;
}

export type SyntaxCategoryKey = keyof SyntaxCategoryTranslations;
export type SyntaxDescriptionKey = keyof SyntaxDescriptionTranslations;

export type SyntaxCategoryPath = `syntax.categories.${SyntaxCategoryKey}`;
export type SyntaxDescriptionPath =
  `syntax.descriptions.${SyntaxDescriptionKey}`;
export type SyntaxTranslationPath = SyntaxCategoryPath | SyntaxDescriptionPath;

export interface TranslationDictionary {
  readonly syntax: SyntaxTranslations;
  readonly newSheet: string;
  /* „Meine Sheets": die Zeile in der Sidebar und die Ansicht im Tab. */
  readonly mySheets: string;
  readonly mySheetsFilterAll: string;
  readonly mySheetsFilterRecent: string;
  readonly mySheetsFilterFavorites: string;
  readonly mySheetsSelected: string;
  readonly mySheetsFavorite: string;
  readonly mySheetsSelectSheet: string;
  readonly mySheetsSelectAll: string;
  readonly tagsLabel: string;
  /* Der Knopf in der Auswahl-Leiste; „Tags“ bleibt die Zeile im Formular. */
  readonly tagBulkLabel: string;
  readonly tagAdd: string;
  readonly tagNew: string;
  readonly tagNamePlaceholder: string;
  readonly tagCreate: string;
  readonly tagColorPurple: string;
  readonly tagColorBlue: string;
  readonly tagColorTeal: string;
  readonly tagColorGreen: string;
  readonly tagColorYellow: string;
  readonly tagColorOrange: string;
  readonly tagColorRed: string;
  readonly tagColorPink: string;
  readonly mySheetsEmpty: string;
  readonly mySheetsEmptyHint: string;
  readonly mySheetsEmptyFavorites: string;
  readonly mySheetsEmptyFavoritesHint: string;
  readonly dateToday: string;
  readonly dateYesterday: string;
  /* Das Erstellen-Fenster, das beide „+" oeffnen. */
  readonly sheetComposerTitle: string;
  readonly sheetTitlePlaceholder: string;
  readonly sheetDescriptionPlaceholder: string;
  readonly sheetComposerCreateMore: string;
  readonly sheetComposerSubmit: string;
  readonly newFolder: string;
  readonly folderNamePlaceholder: string;
  readonly createFolderConfirm: string;
  readonly defaultFolderName: string;
  readonly moveToFolder: string;
  readonly deleteFolder: string;
  readonly emptyFolderHint: string;
  readonly trashFolderTitle: string;
  readonly trashEmptyHint: string;
  readonly moveToTrash: string;
  readonly restoreSheet: string;
  readonly deletePermanently: string;
  readonly confirmPermanentDeleteTitle: string;
  readonly confirmPermanentDeleteDescription: string;
  readonly filterSheetsPlaceholder: string;
  readonly listViewLabel: string;
  readonly gridViewLabel: string;
  readonly renameSheet: string;
  readonly deleteSheet: string;
  readonly emptySheet: string;
  readonly noSheetsFound: string;
  readonly sheetActions: string;
  readonly syntaxHelpTooltip: string;
  readonly settingsTooltip: string;
  readonly accountSignOut: string;
  readonly changeWorkspace: string;
  readonly accountOnly: string;
  readonly settingsCategoriesAriaLabel: string;
  readonly editorPlaceholder: string;
  readonly editorAriaLabel: string;
  readonly resultsAriaLabel: string;
  readonly quickTabsAriaLabel: string;
  readonly newTabAriaLabel: string;
  readonly closeTabAriaLabel: string;
  readonly goToSheet: string;
  readonly copiedTooltip: string;
  readonly resultActionTooltip: string;
  readonly syntaxErrorBadge: string;
  readonly totalLabel: string;
  readonly renameTitle: string;
  readonly renameDescription: string;
  readonly cancel: string;
  readonly save: string;
  readonly close: string;
  readonly syntaxHelpTitle: string;
  readonly syntaxHelpDescription: string;
  readonly categoryColumn: string;
  readonly inputColumn: string;
  readonly resultColumn: string;
  readonly groupPreferences: string;
  readonly groupFormatting: string;
  readonly groupDataSources: string;
  readonly groupTapy: string;
  readonly tabGeneral: string;
  readonly tabEditing: string;
  readonly tabStyling: string;
  readonly tabBehavior: string;
  readonly tabVariables: string;
  readonly tabNumbers: string;
  readonly tabDatesTimes: string;
  readonly tabMoney: string;
  readonly tabCurrencies: string;
  readonly tabAbout: string;
  readonly languageTitle: string;
  readonly languageDescription: string;
  readonly trashRetentionTitle: string;
  readonly trashRetentionDescription: string;
  readonly retentionImmediate: string;
  readonly retention7Days: string;
  readonly retention30Days: string;
  readonly retention90Days: string;
  readonly retentionNever: string;
  readonly sheetbooksTitle: string;
  readonly sheetbooksDescription: string;
  readonly locationLabel: string;
  readonly managedByTapy: string;
  readonly contentsLabel: string;
  readonly sheetsWorkspaceSummary: string;
  readonly sheetsWorkspaceSummaryOne: string;
  readonly exportJson: string;
  readonly resetWorkspace: string;
  readonly resetWorkspaceTitle: string;
  readonly resetWorkspaceDescription: string;
  readonly syncTitle: string;
  readonly syncDescription: string;
  readonly backupsHeading: string;
  readonly autoBackupsTitle: string;
  readonly autoBackupsDescription: string;
  readonly makeBackupNow: string;
  readonly backupSaveTitle: string;
  readonly backupFailed: string;
  readonly noBackupYet: string;
  readonly lastBackupTodayAt: string;
  readonly smartTypingHeading: string;
  readonly padOperatorsTitle: string;
  readonly padOperatorsDescription: string;
  readonly replaceTimesTitle: string;
  readonly replaceTimesDescription: string;
  readonly quickOperatorsTitle: string;
  readonly quickOperatorsDescription: string;
  readonly closingParenTitle: string;
  readonly closingParenDescription: string;
  readonly workspaceSheetsHeading: string;
  readonly onLaunchTitle: string;
  readonly onLaunchDescription: string;
  readonly launchLastSheet: string;
  readonly launchNewSheet: string;
  readonly launchSheetList: string;
  readonly sortSheetsByTitle: string;
  readonly sortSheetsByDescription: string;
  readonly sortUpdated: string;
  readonly sortTitle: string;
  readonly sortManual: string;
  readonly resultsColumnHeading: string;
  readonly floatingTotalTitle: string;
  readonly floatingTotalDescription: string;
  readonly answerClickTitle: string;
  readonly answerClickDescription: string;
  readonly answerClickCopy: string;
  readonly answerClickReference: string;
  readonly answerClickNothing: string;
  readonly appearanceHeading: string;
  readonly themeSystem: string;
  readonly themeLight: string;
  readonly themeDark: string;
  readonly typographyHeading: string;
  readonly fontFamilyLabel: string;
  readonly fontSansLabel: string;
  readonly fontMonoLabel: string;
  readonly fontSizeLabel: string;
  readonly fontSizeSmall: string;
  readonly fontSizeMedium: string;
  readonly fontSizeLarge: string;
  readonly lineSpacingLabel: string;
  readonly spacingCompact: string;
  readonly spacingRegular: string;
  readonly spacingLarge: string;
  readonly syntaxColorsHeading: string;
  readonly syntaxNumbers: string;
  readonly syntaxOperators: string;
  readonly syntaxVariables: string;
  readonly syntaxUnits: string;
  readonly syntaxComments: string;
  readonly syntaxResults: string;
  readonly layoutHeading: string;
  readonly showLineNumbersTitle: string;
  readonly showLineNumbersDescription: string;
  readonly answerAlignmentLabel: string;
  readonly alignLeft: string;
  readonly alignRight: string;
  readonly colorStandard: string;
  readonly colorBlue: string;
  readonly colorGreen: string;
  readonly colorPink: string;
  readonly colorPurple: string;
  readonly colorOrange: string;
  readonly colorTeal: string;
  readonly colorRed: string;
  readonly colorYellow: string;
  readonly colorIndigo: string;
  readonly colorGray: string;
  readonly colorMuted: string;
  readonly variablesIntro: string;
  readonly variableNameColumn: string;
  readonly variableValueColumn: string;
  readonly globalVariablesCount: string;
  readonly numberFormatHeading: string;
  readonly numberFormattingTitle: string;
  readonly numberFormattingDescription: string;
  readonly numberLocaleDe: string;
  readonly numberLocaleEn: string;
  readonly numberLocaleCh: string;
  readonly decimalPlacesLabel: string;
  readonly decimalPlacesUnit: string;
  readonly previewBadgeLabel: string;
  readonly thousandsSeparatorTitle: string;
  readonly thousandsSeparatorDescription: string;
  readonly largeNumbersNotationTitle: string;
  readonly largeNumbersNotationDescription: string;
  readonly clockDurationHeading: string;
  readonly timeFormatTitle: string;
  readonly timeFormatDescription: string;
  readonly timeFormat24h: string;
  readonly timeFormat12h: string;
  readonly timeUnitStyleTitle: string;
  readonly timeUnitStyleDescription: string;
  readonly timeUnitShort: string;
  readonly timeUnitFull: string;
  readonly workingHoursTitle: string;
  readonly workingHoursDescription: string;
  readonly moneyTabGeneral: string;
  readonly moneyTabSymbols: string;
  readonly moneyTabTax: string;
  readonly useCurrencySymbolsTitle: string;
  readonly useCurrencySymbolsDescription: string;
  readonly showTrailingZerosTitle: string;
  readonly showTrailingZerosDescription: string;
  readonly isoCryptoCodeColumn: string;
  readonly prefixSymbolColumn: string;
  readonly defaultVatHeading: string;
  readonly standardTaxRateTitle: string;
  readonly standardTaxRateDescription: string;
  readonly liveCurrencyFeedsHeading: string;
  readonly autoUpdateRatesTitle: string;
  readonly autoUpdateRatesDescription: string;
  readonly refreshIntervalTitle: string;
  readonly interval15m: string;
  readonly interval1h: string;
  readonly interval6h: string;
  readonly interval24h: string;
  readonly liveFeedActive: string;
  readonly fallbackCache: string;
  readonly releaseDaySnapshot: string;
  readonly fiatCryptoSummary: string;
  readonly fetchLatestRates: string;
  readonly currencyAssetColumn: string;
  readonly usdEquivalentColumn: string;
  readonly aboutTagline: string;
  readonly aboutTabLinks: string;
  readonly aboutTabPeople: string;
  readonly aboutTabTech: string;
  readonly officialWebsiteLabel: string;
  readonly interactiveSyntaxDocsLabel: string;
  readonly sendFeedbackLabel: string;
  readonly aboutPeopleDevelopmentLabel: string;
  readonly aboutPeopleTeamValue: string;
  readonly aboutPeopleDesignLabel: string;
  readonly aboutPeopleDesignValue: string;
  readonly aboutTechFrameworkLabel: string;
  readonly aboutTechUiLabel: string;
  readonly aboutTechFeedsLabel: string;
  readonly aboutTechFeedsValue: string;
  readonly aboutLicenseNotice: string;
  // Menue am Logo: Eintraege, Dialoge und der Abschnitt "Was ist neu".
  readonly appMenuDocumentation: string;
  readonly appMenuContact: string;
  readonly appMenuFeedback: string;
  readonly appMenuShortcuts: string;
  readonly appMenuStatus: string;
  readonly appMenuDownloads: string;
  readonly appMenuWhatsNew: string;
  readonly shortcutPalette: string;
  readonly shortcutSidebar: string;
  readonly statusVersion: string;
  readonly statusReleased: string;
  readonly statusSystem: string;
  readonly statusRates: string;
  readonly statusUpdates: string;
  readonly statusUpdatesOn: string;
  readonly statusUpdatesOff: string;
  readonly statusLanguage: string;
  readonly feedbackSubject: string;
  readonly whatsNewOne: string;
  readonly whatsNewTwo: string;
  readonly whatsNewThree: string;
  // Sidebar-Kopf und Abschnitte (Linear-Form).
  readonly sidebarSectionSheets: string;
  readonly sidebarSectionWorkspace: string;
  readonly sidebarHistory: string;
  readonly historyEmpty: string;
  // Sheet-Menü in der Zeile und die beiden Verlaufskürzel.
  readonly shortcutBack: string;
  readonly shortcutForward: string;
  readonly sheetDuplicate: string;
  readonly sheetCopyContent: string;
  readonly sheetContentCopied: string;
  readonly sheetFavoriteAdd: string;
  readonly sheetFavoriteRemove: string;
  readonly sheetReadingMode: string;
  readonly sheetOfflineAvailable: string;
  // Recovery, Backup-Import und lokalisierte Kopie-Suffixe (Sprint 2).
  readonly workspaceRecoveryTitle: string;
  readonly workspaceRecoveryDescription: string;
  readonly workspaceRecoveryDownloadRaw: string;
  readonly backupImportButton: string;
  readonly backupImportInvalid: string;
  readonly backupImportSuccess: string;
  readonly sheetDuplicateSuffix: string;
  readonly calcErrorUnknownVariable: string;
  readonly calcErrorUnexpectedEnd: string;
  readonly calcErrorMissingClosingParenthesis: string;
  readonly calcErrorMissingTargetCurrency: string;
  readonly calcErrorUnexpectedToken: string;
  readonly calcErrorUnexpectedTokenAtEnd: string;
  readonly calcErrorDivisionByZero: string;
  readonly calcErrorUnknownOperator: string;
  readonly calcErrorInvalidPercentageOperation: string;
  readonly calcErrorUnknownCurrency: string;
  readonly calcErrorCurrencyWithoutRate: string;
  readonly calcErrorExchangeRateUnavailable: string;
  readonly calcErrorCircularLineReference: string;
  readonly calcErrorMissingLineReference: string;
  readonly calcErrorNoPreviousResult: string;
  readonly calcErrorInvalidOperationNan: string;
  readonly calcErrorNumericOverflow: string;
  readonly historyCurrentAuthor: string;
  readonly historyTitle: string;
  readonly historyLastEdited: string;
  readonly historyStatistics: string;
  readonly historyWords: string;
  readonly historyChars: string;
  readonly historyVersionSnapshots: string;
  readonly historyAuthor: string;
  readonly historyCurrent: string;
  readonly historyEmptyContent: string;
  readonly historyRestore: string;
  readonly commandSearchPlaceholder: string;
  readonly commandSearchOpenInNewTab: string;
  readonly commandSearchCopyLink: string;
  readonly commandSearchLabel: string;
  readonly commandSearchSelectPreview: string;
  readonly commandSearchEmptySheet: string;
  readonly commandSearchNewSheet: string;
  readonly commandSearchToday: string;
  readonly commandSearchPast30Days: string;
  readonly commandSearchOlder: string;
  readonly commandSearchLinkCopied: string;
  readonly commandSearchTogglePreview: string;
  readonly commandSearchTitle: string;
  readonly commandSearchDescription: string;
  readonly recentSheetsTitle: string;
  readonly recentSheetsRename: string;
  readonly recentSheetsMore: string;
  readonly hideTotal: string;
  readonly resizeSidebarLabel: string;
  readonly resizeResultsLabel: string;
  readonly exchangeRatesSnapshotHeading: string;
  readonly liveRatesNotIncluded: string;
  readonly sheetMenuLastEditedBy: string;
  readonly notebookTitle: string;
  readonly notebookDescription: string;
  readonly notebookDesktopOnly: string;
  readonly notebookChooseFolder: string;
  readonly notebookPendingExisting: string;
  readonly notebookPendingEmpty: string;
  readonly notebookOpen: string;
  readonly notebookMigrate: string;
  readonly notebookCreateEmpty: string;
  readonly notebookMigrateHint: string;
  readonly notebookActive: string;
  readonly notebookSwitchLocal: string;
  readonly notebookRelink: string;
  readonly notebookRetry: string;
  readonly notebookRelinkTitle: string;
  readonly notebookRelinkDescription: string;
  readonly notebookTemporaryTitle: string;
  readonly notebookTemporaryDescription: string;
  readonly notebookMigrationFailed: string;
  readonly notebookMigrationFailedDescription: string;
  readonly notebookDownloadBackup: string;
  readonly notebookBackupSaved: string;
  readonly notebookRestoreBackup: string;
  readonly notebookClearBackup: string;
  readonly notebookCheckNow: string;
  readonly notebookConflictTitle: string;
  readonly notebookConflictDescription: string;
  readonly notebookConflictView: string;
  readonly notebookConflictKeepMine: string;
  readonly notebookConflictUseCopy: string;
  readonly notebookConflictArchive: string;
  readonly notebookConflictPreviewTitle: string;
  readonly notebookConflictArchived: string;
  readonly notebookConflictFailed: string;
  readonly sheetMenuYou: string;
  readonly sheetMenuMoreActions: string;
  readonly sheetMenuSearchActions: string;
  readonly sheetMenuCopyContent: string;
  readonly sheetMenuLockSheet: string;
  readonly sheetMenuVersionHistory: string;
  readonly headerViewHistory: string;
  readonly headerEdited: string;
  readonly headerContentCopied: string;
  readonly headerShare: string;
  readonly headerFavoriteAdd: string;
  readonly headerFavoriteRemove: string;
  readonly headerCollapseResults: string;
  readonly headerExpandResults: string;
  readonly headerCollapseResultsFull: string;
  // Persistenzwarnung und Zwischenablagefehler (Sprint 1).
  readonly persistenceWarningTitle: string;
  readonly persistenceWarningDescription: string;
  readonly persistenceWarningDownload: string;
  readonly persistenceWarningDownloaded: string;
  readonly persistenceWarningDownloadFailed: string;
  readonly resultCopyFailed: string;
  readonly fileDropUnsupported: string;
  readonly notebookFsaDescription: string;
  readonly notebookFallbackDescription: string;
  readonly notebookStoredInBrowser: string;
  readonly notebookReconnectTitle: string;
  readonly notebookReconnectDescription: string;
  readonly notebookReconnect: string;
  readonly notebookOpenBrowserNotebook: string;
  readonly notebookMigrateBrowser: string;
  readonly notebookCreateBrowser: string;
  readonly notebookExportZip: string;
  readonly notebookImportZip: string;
  readonly notebookImportHint: string;
  readonly notebookImportSuccess: string;
  readonly notebookImportFailed: string;
  readonly notebookZipFailed: string;
}

export const SETTINGS_PATH_TO_KEY = {
  "settings.dialog.title": "settingsTooltip",
  "settings.dialog.description": "sheetbooksDescription",
  "settings.dialog.close": "close",
  "settings.dialog.categoriesAriaLabel": "settingsCategoriesAriaLabel",
  "settings.nav.groupPreferences": "groupPreferences",
  "settings.nav.groupFormatting": "groupFormatting",
  "settings.nav.groupDataSources": "groupDataSources",
  "settings.nav.groupTapy": "groupTapy",
  "settings.nav.general": "tabGeneral",
  "settings.nav.editing": "tabEditing",
  "settings.nav.styling": "tabStyling",
  "settings.nav.behavior": "tabBehavior",
  "settings.nav.variables": "tabVariables",
  "settings.nav.numbers": "tabNumbers",
  "settings.nav.datesTimes": "tabDatesTimes",
  "settings.nav.money": "tabMoney",
  "settings.nav.currencies": "tabCurrencies",
  "settings.nav.about": "tabAbout",
  "settings.general.languageTitle": "languageTitle",
  "settings.general.languageDescription": "languageDescription",
  "settings.general.trashRetentionTitle": "trashRetentionTitle",
  "settings.general.trashRetentionDescription": "trashRetentionDescription",
  "settings.general.retentionImmediate": "retentionImmediate",
  "settings.general.retention7Days": "retention7Days",
  "settings.general.retention30Days": "retention30Days",
  "settings.general.retention90Days": "retention90Days",
  "settings.general.retentionNever": "retentionNever",
  "settings.general.sheetbooksTitle": "sheetbooksTitle",
  "settings.general.sheetbooksDescription": "sheetbooksDescription",
  "settings.general.locationLabel": "locationLabel",
  "settings.general.managedByTapy": "managedByTapy",
  "settings.general.contentsLabel": "contentsLabel",
  "settings.general.sheetsWorkspaceSummary": "sheetsWorkspaceSummary",
  "settings.general.sheetsWorkspaceSummaryOne": "sheetsWorkspaceSummaryOne",
  "settings.general.exportJson": "exportJson",
  "settings.general.resetWorkspace": "resetWorkspace",
  "settings.general.resetWorkspaceTitle": "resetWorkspaceTitle",
  "settings.general.resetWorkspaceDescription": "resetWorkspaceDescription",
  "settings.general.syncTitle": "syncTitle",
  "settings.general.syncDescription": "syncDescription",
  "settings.general.backupsHeading": "backupsHeading",
  "settings.general.autoBackupsTitle": "autoBackupsTitle",
  "settings.general.autoBackupsDescription": "autoBackupsDescription",
  "settings.general.makeBackupNow": "makeBackupNow",
  "settings.general.backupSaveTitle": "backupSaveTitle",
  "settings.general.backupFailed": "backupFailed",
  "settings.general.noBackupYet": "noBackupYet",
  "settings.general.lastBackupTodayAt": "lastBackupTodayAt",
  "settings.editing.smartTypingHeading": "smartTypingHeading",
  "settings.editing.padOperatorsTitle": "padOperatorsTitle",
  "settings.editing.padOperatorsDescription": "padOperatorsDescription",
  "settings.editing.replaceTimesTitle": "replaceTimesTitle",
  "settings.editing.replaceTimesDescription": "replaceTimesDescription",
  "settings.editing.quickOperatorsTitle": "quickOperatorsTitle",
  "settings.editing.quickOperatorsDescription": "quickOperatorsDescription",
  "settings.editing.closingParenTitle": "closingParenTitle",
  "settings.editing.closingParenDescription": "closingParenDescription",
  "settings.styling.appearanceHeading": "appearanceHeading",
  "settings.styling.themeSystem": "themeSystem",
  "settings.styling.themeLight": "themeLight",
  "settings.styling.themeDark": "themeDark",
  "settings.styling.typographyHeading": "typographyHeading",
  "settings.styling.fontFamilyLabel": "fontFamilyLabel",
  "settings.styling.fontSansLabel": "fontSansLabel",
  "settings.styling.fontMonoLabel": "fontMonoLabel",
  "settings.styling.fontSizeLabel": "fontSizeLabel",
  "settings.styling.fontSizeSmall": "fontSizeSmall",
  "settings.styling.fontSizeMedium": "fontSizeMedium",
  "settings.styling.fontSizeLarge": "fontSizeLarge",
  "settings.styling.lineSpacingLabel": "lineSpacingLabel",
  "settings.styling.spacingCompact": "spacingCompact",
  "settings.styling.spacingRegular": "spacingRegular",
  "settings.styling.spacingLarge": "spacingLarge",
  "settings.styling.syntaxColorsHeading": "syntaxColorsHeading",
  "settings.styling.syntaxNumbers": "syntaxNumbers",
  "settings.styling.syntaxOperators": "syntaxOperators",
  "settings.styling.syntaxVariables": "syntaxVariables",
  "settings.styling.syntaxUnits": "syntaxUnits",
  "settings.styling.syntaxComments": "syntaxComments",
  "settings.styling.syntaxResults": "syntaxResults",
  "settings.styling.layoutHeading": "layoutHeading",
  "settings.styling.showLineNumbersTitle": "showLineNumbersTitle",
  "settings.styling.showLineNumbersDescription": "showLineNumbersDescription",
  "settings.styling.answerAlignmentLabel": "answerAlignmentLabel",
  "settings.styling.alignLeft": "alignLeft",
  "settings.styling.alignRight": "alignRight",
  "settings.styling.colorStandard": "colorStandard",
  "settings.styling.colorBlue": "colorBlue",
  "settings.styling.colorGreen": "colorGreen",
  "settings.styling.colorPink": "colorPink",
  "settings.styling.colorPurple": "colorPurple",
  "settings.styling.colorOrange": "colorOrange",
  "settings.styling.colorTeal": "colorTeal",
  "settings.styling.colorRed": "colorRed",
  "settings.styling.colorYellow": "colorYellow",
  "settings.styling.colorIndigo": "colorIndigo",
  "settings.styling.colorGray": "colorGray",
  "settings.styling.colorMuted": "colorMuted",
  "settings.behavior.workspaceSheetsHeading": "workspaceSheetsHeading",
  "settings.behavior.onLaunchTitle": "onLaunchTitle",
  "settings.behavior.onLaunchDescription": "onLaunchDescription",
  "settings.behavior.launchLastSheet": "launchLastSheet",
  "settings.behavior.launchNewSheet": "launchNewSheet",
  "settings.behavior.launchSheetList": "launchSheetList",
  "settings.behavior.sortSheetsByTitle": "sortSheetsByTitle",
  "settings.behavior.sortSheetsByDescription": "sortSheetsByDescription",
  "settings.behavior.sortUpdated": "sortUpdated",
  "settings.behavior.sortTitle": "sortTitle",
  "settings.behavior.sortManual": "sortManual",
  "settings.behavior.resultsColumnHeading": "resultsColumnHeading",
  "settings.behavior.floatingTotalTitle": "floatingTotalTitle",
  "settings.behavior.floatingTotalDescription": "floatingTotalDescription",
  "settings.behavior.answerClickTitle": "answerClickTitle",
  "settings.behavior.answerClickDescription": "answerClickDescription",
  "settings.behavior.answerClickCopy": "answerClickCopy",
  "settings.behavior.answerClickReference": "answerClickReference",
  "settings.behavior.answerClickNothing": "answerClickNothing",
  "settings.variables.variablesIntro": "variablesIntro",
  "settings.variables.variableNameColumn": "variableNameColumn",
  "settings.variables.variableValueColumn": "variableValueColumn",
  "settings.variables.globalVariablesCount": "globalVariablesCount",
  "settings.variables.deleteSheet": "deleteSheet",
  "settings.numbers.numberFormatHeading": "numberFormatHeading",
  "settings.numbers.numberFormattingTitle": "numberFormattingTitle",
  "settings.numbers.numberFormattingDescription": "numberFormattingDescription",
  "settings.numbers.numberLocaleDe": "numberLocaleDe",
  "settings.numbers.numberLocaleEn": "numberLocaleEn",
  "settings.numbers.numberLocaleCh": "numberLocaleCh",
  "settings.numbers.decimalPlacesLabel": "decimalPlacesLabel",
  "settings.numbers.decimalPlacesUnit": "decimalPlacesUnit",
  "settings.numbers.previewBadgeLabel": "previewBadgeLabel",
  "settings.numbers.thousandsSeparatorTitle": "thousandsSeparatorTitle",
  "settings.numbers.thousandsSeparatorDescription":
    "thousandsSeparatorDescription",
  "settings.numbers.largeNumbersNotationTitle": "largeNumbersNotationTitle",
  "settings.numbers.largeNumbersNotationDescription":
    "largeNumbersNotationDescription",
  "settings.datesTimes.clockDurationHeading": "clockDurationHeading",
  "settings.datesTimes.timeFormatTitle": "timeFormatTitle",
  "settings.datesTimes.timeFormatDescription": "timeFormatDescription",
  "settings.datesTimes.timeFormat24h": "timeFormat24h",
  "settings.datesTimes.timeFormat12h": "timeFormat12h",
  "settings.datesTimes.timeUnitStyleTitle": "timeUnitStyleTitle",
  "settings.datesTimes.timeUnitStyleDescription": "timeUnitStyleDescription",
  "settings.datesTimes.timeUnitShort": "timeUnitShort",
  "settings.datesTimes.timeUnitFull": "timeUnitFull",
  "settings.datesTimes.workingHoursTitle": "workingHoursTitle",
  "settings.datesTimes.workingHoursDescription": "workingHoursDescription",
  "settings.money.moneyTabGeneral": "moneyTabGeneral",
  "settings.money.moneyTabSymbols": "moneyTabSymbols",
  "settings.money.moneyTabTax": "moneyTabTax",
  "settings.money.useCurrencySymbolsTitle": "useCurrencySymbolsTitle",
  "settings.money.useCurrencySymbolsDescription":
    "useCurrencySymbolsDescription",
  "settings.money.showTrailingZerosTitle": "showTrailingZerosTitle",
  "settings.money.showTrailingZerosDescription": "showTrailingZerosDescription",
  "settings.money.isoCryptoCodeColumn": "isoCryptoCodeColumn",
  "settings.money.prefixSymbolColumn": "prefixSymbolColumn",
  "settings.money.defaultVatHeading": "defaultVatHeading",
  "settings.money.standardTaxRateTitle": "standardTaxRateTitle",
  "settings.money.standardTaxRateDescription": "standardTaxRateDescription",
  "settings.dataSources.liveCurrencyFeedsHeading": "liveCurrencyFeedsHeading",
  "settings.dataSources.autoUpdateRatesTitle": "autoUpdateRatesTitle",
  "settings.dataSources.autoUpdateRatesDescription":
    "autoUpdateRatesDescription",
  "settings.dataSources.refreshIntervalTitle": "refreshIntervalTitle",
  "settings.dataSources.interval15m": "interval15m",
  "settings.dataSources.interval1h": "interval1h",
  "settings.dataSources.interval6h": "interval6h",
  "settings.dataSources.interval24h": "interval24h",
  "settings.dataSources.liveFeedActive": "liveFeedActive",
  "settings.dataSources.fallbackCache": "fallbackCache",
  "settings.dataSources.releaseDaySnapshot": "releaseDaySnapshot",
  "settings.dataSources.fiatCryptoSummary": "fiatCryptoSummary",
  "settings.dataSources.fetchLatestRates": "fetchLatestRates",
  "settings.dataSources.currencyAssetColumn": "currencyAssetColumn",
  "settings.dataSources.usdEquivalentColumn": "usdEquivalentColumn",
  "settings.about.aboutTagline": "aboutTagline",
  "settings.about.aboutTabLinks": "aboutTabLinks",
  "settings.about.aboutTabPeople": "aboutTabPeople",
  "settings.about.aboutTabTech": "aboutTabTech",
  "settings.about.officialWebsiteLabel": "officialWebsiteLabel",
  "settings.about.interactiveSyntaxDocsLabel": "interactiveSyntaxDocsLabel",
  "settings.about.sendFeedbackLabel": "sendFeedbackLabel",
  "settings.about.aboutPeopleDevelopmentLabel": "aboutPeopleDevelopmentLabel",
  "settings.about.aboutPeopleTeamValue": "aboutPeopleTeamValue",
  "settings.about.aboutPeopleDesignLabel": "aboutPeopleDesignLabel",
  "settings.about.aboutPeopleDesignValue": "aboutPeopleDesignValue",
  "settings.about.aboutTechFrameworkLabel": "aboutTechFrameworkLabel",
  "settings.about.aboutTechUiLabel": "aboutTechUiLabel",
  "settings.about.aboutTechFeedsLabel": "aboutTechFeedsLabel",
  "settings.about.aboutTechFeedsValue": "aboutTechFeedsValue",
  "settings.about.aboutLicenseNotice": "aboutLicenseNotice",
} as const satisfies Record<string, keyof TranslationDictionary>;

export type SettingsTranslationPath = keyof typeof SETTINGS_PATH_TO_KEY;
export type TranslationKeyOrPath =
  | Exclude<keyof TranslationDictionary, "syntax">
  | SettingsTranslationPath
  | SyntaxTranslationPath;
export type TranslationParameterValue = string | number;
export type TranslationParameters = Readonly<
  Record<string, TranslationParameterValue>
>;
export type TranslateFn = (
  key: TranslationKeyOrPath,
  parameters?: TranslationParameters
) => string;
