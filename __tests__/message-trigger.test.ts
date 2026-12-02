/**
 * pickMessageTrigger — one inbound DM must be answered by exactly one campaign.
 */

import { describe, it, expect } from "vitest";
import { pickMessageTrigger } from "../lib/automation/message-trigger";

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
