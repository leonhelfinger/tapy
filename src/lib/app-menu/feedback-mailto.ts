/**
 * Aufbau der Feedback-Mail als reine Funktion: kein `window`, kein Zustand.
 *
 * Das Ergebnis ist ein `mailto:`-Link. Der Aufrufer uebergibt bereits
 * uebersetzte Labels; hier wird nur zusammengesetzt und kodiert, damit ein
 * Test den Link ohne DOM pruefen kann.
 */

export const FEEDBACK_RECIPIENT = "support@gettapy.com";

export interface FeedbackMailtoLabels {
  readonly version: string;
  readonly system: string;
  readonly language: string;
}

export interface FeedbackMailtoInput {
  readonly subject: string;
  readonly version: string;
  readonly system: string;
  readonly language: string;
  readonly labels: FeedbackMailtoLabels;
}

/** Eine Zeile je technischer Angabe, damit der Support sie einzeln lesen kann. */
export function buildFeedbackBody(input: FeedbackMailtoInput): string {
  return [
    `${input.labels.version}: ${input.version}`,
    `${input.labels.system}: ${input.system}`,
    `${input.labels.language}: ${input.language}`,
  ].join("\n");
}

export function buildFeedbackMailto(input: FeedbackMailtoInput): string {
  const subject = encodeURIComponent(input.subject);
  const body = encodeURIComponent(buildFeedbackBody(input));
  return `mailto:${FEEDBACK_RECIPIENT}?subject=${subject}&body=${body}`;
}
