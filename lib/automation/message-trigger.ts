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

export interface InboundTriggerCandidate extends MessageTriggerCandidate {
  dmTriggerEnabled: boolean;
  storyTriggerEnabled?: boolean | null;
  storyId?: string | null;
}

/**
 * Pick the single campaign that answers an inbound DM, story replies included.
 *
 * Story campaigns only ever answer replies to a story, never a plain DM. The
 * more precise trigger wins: a campaign bound to this exact story, then one
 * for any story, then the plain DM-keyword campaigns (a story reply is still a
 * DM, so those keep answering it as they always have). Within a tier the usual
 * rules apply: keyword over catch-all, newest first.
 */
export function pickInboundTrigger<T extends InboundTriggerCandidate>(
  messageText: string,
  storyId: string | null | undefined,
  candidates: T[]
): { automation: T; matchedKeyword: string | null } | null {
  if (storyId) {
    const tiers = [
      candidates.filter((c) => c.storyTriggerEnabled && c.storyId === storyId),
      candidates.filter((c) => c.storyTriggerEnabled && !c.storyId),
    ];
    for (const tier of tiers) {
      const picked = pickMessageTrigger(messageText, tier);
      if (picked) return picked;
    }
  }

  return pickMessageTrigger(
    messageText,
    candidates.filter((c) => c.dmTriggerEnabled)
  );
}
