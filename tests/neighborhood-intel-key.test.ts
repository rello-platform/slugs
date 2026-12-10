// Platform KA 3184 (v0.20.0): `rello-dashboard-neighborhood-intel`, the key of the dashboard's Neighborhood Intel card
// and its data route, so a plan can include that one card (Kelly agreed 2026-12-10: the Free plan includes it).
import { describe, expect, test } from "vitest";
import {
  FEATURE_SLUGS,
  HOME_INSIGHT_AGENT_PLAN_GRANTS,
  HOME_INSIGHT_PLAN_GRANTS,
  RELLO_SURFACE_SLUGS,
  SURFACE_SLUGS,
  isFeatureSlug,
  isSurfaceOpen,
  isSurfaceSlug,
} from "../src/index";

const KEY = "rello-dashboard-neighborhood-intel";

describe("rello-dashboard-neighborhood-intel (v0.20.0)", () => {
  test("is a Rello surface key, a surface key and a feature key", () => {
    expect(RELLO_SURFACE_SLUGS as readonly string[]).toContain(KEY);
    expect(SURFACE_SLUGS as readonly string[]).toContain(KEY);
    expect(FEATURE_SLUGS as readonly string[]).toContain(KEY);
    expect(isSurfaceSlug(KEY)).toBe(true);
    expect(isFeatureSlug(KEY)).toBe(true);
  });

  test("is appended last among the Rello keys, so no earlier index moves", () => {
    expect(RELLO_SURFACE_SLUGS[RELLO_SURFACE_SLUGS.length - 1]).toBe(KEY);
    expect(FEATURE_SLUGS.slice(0, 5)).toEqual(["pfp-rates", "pfp-full", "check-your-rate", "refi-radar", "pfp-signature"]);
  });

  test("a GRANTS_ONLY plan granting only this key opens it and nothing else", () => {
    const access = { state: "known", mode: "GRANTS_ONLY", grants: [KEY] } as const;
    expect(isSurfaceOpen(access, KEY)).toBe(true);
    for (const other of SURFACE_SLUGS) {
      if (other === KEY) continue;
      expect(isSurfaceOpen(access, other)).toBe(false);
    }
  });

  test("a FULL plan opens it; a GRANTS_ONLY plan without it does not", () => {
    expect(isSurfaceOpen({ state: "known", mode: "FULL" }, KEY)).toBe(true);
    expect(isSurfaceOpen({ state: "known", mode: "GRANTS_ONLY", grants: ["rello-dashboard"] }, KEY)).toBe(false);
  });

  test("neither Home Insight plan list gains it (this unit adds it to no plan)", () => {
    expect(HOME_INSIGHT_PLAN_GRANTS as readonly string[]).not.toContain(KEY);
    expect(HOME_INSIGHT_AGENT_PLAN_GRANTS as readonly string[]).not.toContain(KEY);
  });
});
