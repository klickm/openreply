/**
 * Read fallback: when someone reads an opening DM and never taps its button,
 * the next-step DM (the reveal) is delivered a few minutes later.
 *
 * It is speculative, so it has to be narrow. A read receipt covers the whole
 * conversation, not one message: without these limits, a single read
 * re-delivers the reveal of every campaign the person ever got an opening DM
 * from — and re-sends a reveal that already went out through the DM keyword
 * trigger, which logs under `dm:<mid>` rather than `reveal:<userId>`.
 */

/** An opening DM older than this is no longer what the person just read. */
export const READ_FALLBACK_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface ReadFallbackLog {
  commentId: string;
  status: string;
  dmSentAt: Date | null;
  dmDeliveryUnconfirmed: boolean;
}

function isOpeningDmLog(log: ReadFallbackLog): boolean {
  return !log.commentId.startsWith("dm:") && !log.commentId.startsWith("reveal:");
}

/**
 * Decide whether a read fallback should deliver a campaign's reveal, given
 * every DM log that campaign holds for the person.
 *
 * Due only when an opening DM was sent within the last 24 hours and the reveal
 * has not gone out by any path: a button tap (`reveal:` log), a DM keyword
 * trigger (`dm:` log), or a send Meta left unconfirmed (it may have landed).
 */
export function isReadFallbackDue(
  logs: ReadFallbackLog[],
  now: Date = new Date()
): boolean {
  const revealWentOut = logs.some(
    (log) =>
      !isOpeningDmLog(log) &&
      (log.status === "SENT" || log.dmDeliveryUnconfirmed)
  );
  if (revealWentOut) return false;

  return logs.some(
    (log) =>
      isOpeningDmLog(log) &&
      log.status === "SENT" &&
      log.dmSentAt !== null &&
      now.getTime() - log.dmSentAt.getTime() <= READ_FALLBACK_MAX_AGE_MS
  );
}
