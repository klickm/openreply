import { matchKeywords } from "@/lib/utils/keyword-matcher";

export interface MessageTriggerCandidate {
  keywords: string[];
  wholeWordMatch: boolean;
  matchAnyWord: boolean;
  createdAt: Date;
}

/**
 * Pick the single campaign that answers an inbound DM.
 *
 * More than one campaign can match the same message, but the sender must get
 * one reply, not one per campaign. A campaign whose keyword is in the message
 * beats an "any word" catch-all, and among equals the newest campaign wins —
 * a keyword reused on a newer reel means the newer offer.
 */
export function pickMessageTrigger<T extends MessageTriggerCandidate>(
  messageText: string,
  candidates: T[]
): { automation: T; matchedKeyword: string | null } | null {
  const newestFirst = [...candidates].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );

  for (const automation of newestFirst) {
    if (automation.matchAnyWord) continue;
    const result = matchKeywords(
      messageText,
      automation.keywords,
      automation.wholeWordMatch
    );
    if (result.matched) {
      return { automation, matchedKeyword: result.matchedKeyword };
    }
  }

  const catchAll = newestFirst.find((automation) => automation.matchAnyWord);
  return catchAll ? { automation: catchAll, matchedKeyword: null } : null;
}
