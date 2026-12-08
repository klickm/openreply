/**
 * pickMessageTrigger — one inbound DM must be answered by exactly one campaign.
 */

import { describe, it, expect } from "vitest";
import {
  pickInboundTrigger,
  pickMessageTrigger,
} from "../lib/automation/message-trigger";

function campaign(
  name: string,
  keywords: string[],
  createdAt: string,
  overrides: { matchAnyWord?: boolean; wholeWordMatch?: boolean } = {}
) {
  return {
    name,
    keywords,
    createdAt: new Date(createdAt),
    matchAnyWord: overrides.matchAnyWord ?? false,
    wholeWordMatch: overrides.wholeWordMatch ?? true,
  };
}

describe("pickMessageTrigger", () => {
  it("returns null when no campaign matches", () => {
    const picked = pickMessageTrigger("bom dia", [
      campaign("ad", ["ad"], "2026-12-02"),
    ]);
    expect(picked).toBeNull();
  });

  it("picks the newest campaign when a keyword is reused across reels", () => {
    const picked = pickMessageTrigger("anuncio", [
      campaign("16/11", ["anúncio", "anuncio"], "2026-11-16"),
      campaign("24/11", ["anuncio"], "2026-11-24"),
      campaign("23/11", ["anuncio"], "2026-11-23"),
    ]);
    expect(picked?.automation.name).toBe("24/11");
    expect(picked?.matchedKeyword).toBe("anuncio");
  });

  it("picks a single campaign when the message holds two campaigns' keywords", () => {
    const picked = pickMessageTrigger("quero editar e escalar, manda escala", [
      campaign("edits", ["edits", "editar"], "2026-11-09"),
      campaign("escala", ["escala"], "2026-11-30"),
    ]);
    expect(picked?.automation.name).toBe("escala");
  });

  it("prefers a keyword match over a newer any-word catch-all", () => {
    const picked = pickMessageTrigger("ad", [
      campaign("ad", ["ad"], "2026-12-02"),
      campaign("catch-all", [], "2026-12-03", { matchAnyWord: true }),
    ]);
    expect(picked?.automation.name).toBe("ad");
  });

  it("falls back to the newest any-word campaign when no keyword matches", () => {
    const picked = pickMessageTrigger("oi", [
      campaign("ad", ["ad"], "2026-12-02"),
      campaign("old catch-all", [], "2026-11-01", { matchAnyWord: true }),
      campaign("new catch-all", [], "2026-11-20", { matchAnyWord: true }),
    ]);
    expect(picked?.automation.name).toBe("new catch-all");
    expect(picked?.matchedKeyword).toBeNull();
  });

  it("keeps whole-word matching: 'ad' does not fire inside 'obrigado'", () => {
    const picked = pickMessageTrigger("obrigado, nada mais", [
      campaign("ad", ["ad"], "2026-12-02"),
    ]);
    expect(picked).toBeNull();
  });
});

describe("pickInboundTrigger", () => {
  function inbound(
    name: string,
    keywords: string[],
    createdAt: string,
    trigger: {
      dm?: boolean;
      story?: boolean;
      storyId?: string | null;
      matchAnyWord?: boolean;
    }
  ) {
    return {
      ...campaign(name, keywords, createdAt, {
        matchAnyWord: trigger.matchAnyWord,
      }),
      dmTriggerEnabled: trigger.dm ?? false,
      storyTriggerEnabled: trigger.story ?? false,
      storyId: trigger.storyId ?? null,
    };
  }

  it("never answers a plain DM with a story campaign", () => {
    const picked = pickInboundTrigger("leite", undefined, [
      inbound("story", ["leite"], "2026-12-08", { story: true }),
    ]);
    expect(picked).toBeNull();
  });

  it("answers a story reply with a campaign for any story", () => {
    const picked = pickInboundTrigger("LEITE", "story_1", [
      inbound("story", ["leite"], "2026-12-08", { story: true }),
    ]);
    expect(picked?.automation.name).toBe("story");
    expect(picked?.matchedKeyword).toBe("leite");
  });

  it("ignores a campaign bound to a different story", () => {
    const picked = pickInboundTrigger("leite", "story_2", [
      inbound("other story", ["leite"], "2026-12-08", {
        story: true,
        storyId: "story_1",
      }),
    ]);
    expect(picked).toBeNull();
  });

  it("prefers this exact story, then any story, then the plain DM trigger", () => {
    const candidates = [
      inbound("dm", ["leite"], "2026-12-09", { dm: true }),
      inbound("any story", ["leite"], "2026-12-09", { story: true }),
      inbound("this story", ["leite"], "2026-12-01", {
        story: true,
        storyId: "story_1",
      }),
    ];
    expect(pickInboundTrigger("leite", "story_1", candidates)?.automation.name).toBe(
      "this story"
    );
    expect(pickInboundTrigger("leite", "story_2", candidates)?.automation.name).toBe(
      "any story"
    );
    expect(pickInboundTrigger("leite", undefined, candidates)?.automation.name).toBe(
      "dm"
    );
  });

  it("still lets a plain DM campaign answer a story reply when no story campaign matches", () => {
    const picked = pickInboundTrigger("black", "story_1", [
      inbound("story", ["leite"], "2026-12-08", { story: true }),
      inbound("black", ["black"], "2026-10-22", { dm: true }),
    ]);
    expect(picked?.automation.name).toBe("black");
  });

  it("lets a story campaign answer any reply when it matches any word", () => {
    const picked = pickInboundTrigger("que legal!", "story_1", [
      inbound("story", [], "2026-12-08", {
        story: true,
        storyId: "story_1",
        matchAnyWord: true,
      }),
    ]);
    expect(picked?.automation.name).toBe("story");
    expect(picked?.matchedKeyword).toBeNull();
  });
});
