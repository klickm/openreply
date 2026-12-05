/**
 * isReadFallbackDue — a read receipt may only re-deliver the reveal of a
 * campaign whose opening DM is recent and still unanswered.
 */

import { describe, it, expect } from "vitest";
import {
  isReadFallbackDue,
  READ_FALLBACK_MAX_AGE_MS,
} from "../lib/automation/read-fallback";

const now = new Date("2026-12-05T15:00:00Z");
const minutesAgo = (minutes: number) =>
  new Date(now.getTime() - minutes * 60_000);

function log(
  commentId: string,
  sentMinutesAgo: number | null,
  overrides: { status?: string; dmDeliveryUnconfirmed?: boolean } = {}
) {
  return {
    commentId,
    status: overrides.status ?? "SENT",
    dmSentAt: sentMinutesAgo === null ? null : minutesAgo(sentMinutesAgo),
    dmDeliveryUnconfirmed: overrides.dmDeliveryUnconfirmed ?? false,
  };
}

describe("isReadFallbackDue", () => {
  it("is due for a recent opening DM that was never answered", () => {
    expect(isReadFallbackDue([log("comment_1", 10)], now)).toBe(true);
  });

  it("is not due when the person has no log for the campaign", () => {
    expect(isReadFallbackDue([], now)).toBe(false);
  });

  it("is not due when a button tap already delivered the reveal", () => {
    const logs = [log("comment_1", 10), log("reveal:user_1", 8)];
    expect(isReadFallbackDue(logs, now)).toBe(false);
  });

  it("is not due when the DM keyword trigger already delivered the reveal", () => {
    // A story reply: the reveal went out directly, logged under dm:<mid>.
    expect(isReadFallbackDue([log("dm:mid_abc", 5)], now)).toBe(false);
    expect(
      isReadFallbackDue([log("comment_1", 30), log("dm:mid_abc", 5)], now)
    ).toBe(false);
  });

  it("is not due when a reveal's delivery was left unconfirmed by Meta", () => {
    const logs = [
      log("comment_1", 10),
      log("reveal:user_1", 8, { status: "FAILED", dmDeliveryUnconfirmed: true }),
    ];
    expect(isReadFallbackDue(logs, now)).toBe(false);
  });

  it("is still due when an earlier reveal attempt definitely failed", () => {
    const logs = [
      log("comment_1", 10),
      log("reveal:user_1", null, { status: "FAILED" }),
    ];
    expect(isReadFallbackDue(logs, now)).toBe(true);
  });

  it("is not due for an opening DM sent weeks ago", () => {
    expect(isReadFallbackDue([log("comment_1", 60 * 24 * 20)], now)).toBe(false);
  });

  it("uses a 24-hour boundary on the opening DM's age", () => {
    const maxMinutes = READ_FALLBACK_MAX_AGE_MS / 60_000;
    expect(isReadFallbackDue([log("comment_1", maxMinutes)], now)).toBe(true);
    expect(isReadFallbackDue([log("comment_1", maxMinutes + 1)], now)).toBe(
      false
    );
  });

  it("is not due when the opening DM itself never went out", () => {
    const logs = [log("comment_1", null, { status: "FAILED" })];
    expect(isReadFallbackDue(logs, now)).toBe(false);
  });
});
