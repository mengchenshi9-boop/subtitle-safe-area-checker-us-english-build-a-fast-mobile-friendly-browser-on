// The words the site's own code writes, in every language the site serves.
// Page copy lives in content/*.json; a client component never imports lib/site-config.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // chrome
  skipToContent: "Skip to content",
  menuLabel: "Menu",
  navLabel: "Main",
  footerNavLabel: "Site pages",
  footerNoteLabel: "About this site",
  signIn: "Sign in",
  homeAria: "Subtitle Safe Area Checker home",
  // tool: input
  toolLabel: "Subtitle safe area checker",
  fileTitle: "Subtitle file",
  fileHint: "Drop an .srt file here, or choose one below.",
  chooseFile: "Choose an .srt file",
  fileChosen: "Chosen: {name} ({size} KB), {cues} cues",
  fileInvalid: "That file is not a valid SRT. Export a fresh .srt from your editor and try again.",
  fileReadError: "The file could not be read. Choose it again; if it still fails, re-export the .srt.",
  platform: "Platform",
  position: "Caption position",
  fontSize: "Caption size (px)",
  check: "Check captions",
  checkNotReady: "Choose an SRT file first",
  reading: "Reading the subtitle file…",
  optionsLabel: "Caption position and size",
  // tool: result
  summary: "{covered} covered of {cues} cues on {platform} at {position}, {size} px",
  allClear: "No cue is covered. Every caption sits clear of {platform}'s buttons and bars.",
  colTime: "Timecode",
  colCue: "Caption",
  colZone: "Covered by",
  colFix: "Fix",
  noFix: "No clear spot: split this cue or use a smaller size",
  copyList: "Copy list",
  copied: "Copied to the clipboard",
  copyFailed: "Could not copy. Select the table and copy it by hand.",
  feedbackInvite: "Did this check help? Tell us on the contact page.",
  downloadSrt: "Download corrected SRT",
  downloadText: "Download fix text",
  downloadPng: "Download PNG overlay",
  frameAlt: "A 1080 by 1920 phone frame with {platform}'s blocked zones shaded and each covered caption drawn where it sits",
  legendZones: "Shaded: {platform}'s buttons and bars",
  legendBoxes: "Outlined: covered captions",
  zoneTopBar: "Top bar",
  zoneSideActions: "Side actions",
  zoneCaptionBar: "Caption bar",
  zoneSoundDisc: "Sound disc",
  fixLeft: "move left {n} px",
  fixRight: "move right {n} px",
  fixUp: "move up {n} px",
  fixDown: "move down {n} px",
  zoneBottomBar: "Bottom bar",
  zoneReplyBar: "Reply bar",
  platformNames: "TikTok,Instagram Reels,YouTube Shorts,Story",
  positionNames: "Bottom,Center,Top",
  // closing
  closingTitle: "Check a caption file now",
  closingLine: "Bring one .srt and see every covered cue with its fix, before you post.",
  closingAction: "Check my captions",
  faqTitle: "Questions",
  closingBack: "Back to the checker",
  billingPeriod: "Billing period",
  payMonthly: "Monthly",
  payYearly: "Yearly",

  pricingSalesPaused: "Purchases are paused on this preview. The plans below show what Pro and Studio include.",
  comingSoon: "Coming soon",
  pricingPlansTitle: "Plans",
  periodLabel: "Billing period",
  perMonth: "/mo",
  billedMonthly: "billed monthly",
  billedYearly: "billed yearly",
  freeForever: "Free forever",
  // contact form
  contactName: "Your name",
  contactEmail: "Email for the reply",
  contactTopic: "What is this about?",
  contactTopics: "A check that looks wrong,A missing feature,A plan or billing question,Your data,Something else",
  contactMessage: "Message",
  contactMessagePlaceholder: "What you put in, what you expected, what you saw.",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSent: "Your message was stored. The owner replies to the email address you gave.",
  contactFailed: "The message could not be stored. Check your connection and press Send again.",
  contactInvalid: "Add an email address and a message before sending.",
  contactRetention: "Messages are kept for 90 days, then deleted.",
  contactRequired: "required",
  contactFormTitle: "Send a message",
  contactKindLabel: "Topic",
  contactKindList: "A check that looks wrong,A missing feature,A plan or billing question,Your data,Something else",
  periodMonth: "Monthly",
  periodYear: "Yearly",
  startFree: "Use the checker free",
  salesPausedShort: "Not on sale yet",
  buyPlan: "Choose this plan",
  pricingFaqTitle: "Pricing questions",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.fileChosen, { name: "a.srt" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}

/** A comma-separated list string ("A,B,C") as a lookup by id position. */
export function namesList(t: UiStrings, key: UiStringKey): string[] {
  return String(t[key]).split(",");
}
