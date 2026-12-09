import { describe, expect, test } from "vitest";
import {
  FEATURE_SLUGS,
  HOME_INSIGHT_AGENT_PLAN_GRANTS,
  HOME_INSIGHT_PLAN_GRANTS,
  RELLO_SURFACE_SLUGS,
  isRelloSurfaceSlug,
  isSurfaceOpen,
  isSurfaceSlug,
  type HomeInsightAgentPlanGrant,
  type SurfaceAccess,
} from "../src/index";

// HOME INSIGHT HI-69e (a) (recon RELLO-HOME-INSIGHT/HI-69e-RECON-261209.md; KA ruling K3, prompt 475): the grants of
// the sponsored agent's own Home Insight plan. On her own account she does not find or sponsor other agents, so the
// agent list is the loan officer's list without Team › Realtor Prospects, Team › Performance and the Realtor Partners
// quick action. Anything added to the loan officer's list later reaches the agent's unless it is removed on purpose.

const REMOVED_FOR_AGENT = [
  "rello-team-realtor-prospects",
  "rello-quick-action-realtor-partners",
  "rello-team-performance",
];

// HOME INSIGHT HI-69g (a0) (recon RELLO-HOME-INSIGHT/HI-69g-RECON-261209.md §1.2, prompt 486): on their own plan the// agent invites and links a loan officer from Settings › MLO Partners. Rello gates /settings/mlo-partners/* and the
// invite routes on rello-full today (src/lib/access/surface-route-map.ts:138-140, :392-394 @ 9450453f7), so the agent
// list gains one key the loan officer's list does not have.
const ADDED_FOR_AGENT = ["rello-settings-mlo-partners"];

// HI-69g (a0 round 2; KA ruling on prompt 486's BLOCKER): the loan officer answers an agent's partner request and
// gives the joint-advertising consent (/api/partners/mlo/[partnershipId]/attest and the incoming-requests list, mapped
// in HI-69g (a)). The loan officer's list gains this key; the agent's list must never inherit it.
const LOAN_OFFICER_ONLY = ["rello-partner-requests"];

// HOME_INSIGHT_PLAN_GRANTS as it stood at origin/main 15148598 (v0.16.0), written out, so a change to the loan
// officer's list is caught here and not silently mirrored.
const LOAN_OFFICER_GRANTS_AT_V0_16_0 = [
  "rello-dashboard",
  "rello-today",
  "rello-today-tasks",
  "rello-leads-all",
  "rello-leads-home-insight",
  "rello-team-realtor-prospects",
  "rello-team-performance",
  "rello-settings",
  "rello-team-settings-brand",
  "rello-team-settings-billing",
  "rello-apps-the-oven",
  "rello-calendar",
  "rello-quick-action-create-lead",
  "rello-quick-action-all-leads",
  "rello-quick-action-realtor-partners",
  "rello-quick-action-past-clients",
  "rello-quick-action-send-homeowner-hub",
];

const AGENT_GRANTS = [
  "rello-dashboard",
  "rello-today",
  "rello-today-tasks",
  "rello-leads-all",
  "rello-leads-home-insight",
  "rello-settings",
  "rello-team-settings-brand",
  "rello-team-settings-billing",
  "rello-apps-the-oven",
  "rello-calendar",
  "rello-quick-action-create-lead",
  "rello-quick-action-all-leads",
  "rello-quick-action-past-clients",
  "rello-quick-action-send-homeowner-hub",
  "rello-settings-mlo-partners",
];

describe("HOME_INSIGHT_AGENT_PLAN_GRANTS", () => {
  test("is exported as a non-empty array", () => {
    expect(Array.isArray(HOME_INSIGHT_AGENT_PLAN_GRANTS)).toBe(true);
    expect(HOME_INSIGHT_AGENT_PLAN_GRANTS.length).toBeGreaterThan(0);
  });

  test("is the loan officer's list minus the three agent-less keys and the loan-officer-only key, in order, then the agent-only key", () => {
    const expected = [
      ...HOME_INSIGHT_PLAN_GRANTS.filter((g) => !REMOVED_FOR_AGENT.includes(g) && !LOAN_OFFICER_ONLY.includes(g)),
      ...ADDED_FOR_AGENT,
    ];
    expect([...HOME_INSIGHT_AGENT_PLAN_GRANTS]).toEqual(expected);
    expect(HOME_INSIGHT_AGENT_PLAN_GRANTS.length).toBe(
      HOME_INSIGHT_PLAN_GRANTS.length - REMOVED_FOR_AGENT.length - LOAN_OFFICER_ONLY.length + ADDED_FOR_AGENT.length,
    );
    expect([...HOME_INSIGHT_AGENT_PLAN_GRANTS]).toEqual(AGENT_GRANTS);
  });

  test("HI-69g: opens the MLO Partners surface for the agent and never for the loan officer", () => {
    for (const key of ADDED_FOR_AGENT) {
      expect(RELLO_SURFACE_SLUGS as readonly string[]).toContain(key);
      expect(FEATURE_SLUGS as readonly string[]).toContain(key);
      expect(HOME_INSIGHT_AGENT_PLAN_GRANTS as readonly string[]).toContain(key);
      expect(HOME_INSIGHT_PLAN_GRANTS as readonly string[]).not.toContain(key);
      const agent: SurfaceAccess = { state: "known", mode: "GRANTS_ONLY", grants: HOME_INSIGHT_AGENT_PLAN_GRANTS, trialEndsAt: null };
      const loanOfficer: SurfaceAccess = { state: "known", mode: "GRANTS_ONLY", grants: HOME_INSIGHT_PLAN_GRANTS, trialEndsAt: null };
      expect(isSurfaceOpen(agent, key as HomeInsightAgentPlanGrant)).toBe(true);
      expect(isSurfaceOpen(loanOfficer, key as HomeInsightAgentPlanGrant)).toBe(false);
    }
  });

  test("HI-69g: rello-partner-requests opens for the loan officer and never for the agent (the other direction)", () => {
    const agent: SurfaceAccess = { state: "known", mode: "GRANTS_ONLY", grants: HOME_INSIGHT_AGENT_PLAN_GRANTS, trialEndsAt: null };
    const loanOfficer: SurfaceAccess = { state: "known", mode: "GRANTS_ONLY", grants: HOME_INSIGHT_PLAN_GRANTS, trialEndsAt: null };
    for (const key of LOAN_OFFICER_ONLY) {
      expect(RELLO_SURFACE_SLUGS as readonly string[]).toContain(key);
      expect(FEATURE_SLUGS as readonly string[]).toContain(key);
      expect(HOME_INSIGHT_PLAN_GRANTS as readonly string[]).toContain(key);
      expect(HOME_INSIGHT_AGENT_PLAN_GRANTS as readonly string[]).not.toContain(key);
      expect(isSurfaceOpen(loanOfficer, key as (typeof HOME_INSIGHT_PLAN_GRANTS)[number])).toBe(true);
      expect(isSurfaceOpen(agent, key as (typeof HOME_INSIGHT_PLAN_GRANTS)[number])).toBe(false);
    }
  });

  test("each removed key is on the loan officer's list (so the removal is real) and off the agent's", () => {
    for (const key of [...REMOVED_FOR_AGENT, ...LOAN_OFFICER_ONLY]) {
      expect(HOME_INSIGHT_PLAN_GRANTS as readonly string[]).toContain(key);
      expect(HOME_INSIGHT_AGENT_PLAN_GRANTS as readonly string[]).not.toContain(key);
    }
  });

  test("every agent key is a Rello surface key and a feature slug (Plan.grants vocabulary), with no duplicate", () => {
    for (const key of HOME_INSIGHT_AGENT_PLAN_GRANTS) {
      expect(isRelloSurfaceSlug(key)).toBe(true);
      expect(isSurfaceSlug(key)).toBe(true);
      expect(RELLO_SURFACE_SLUGS as readonly string[]).toContain(key);
      expect(FEATURE_SLUGS as readonly string[]).toContain(key);
    }
    expect(new Set(HOME_INSIGHT_AGENT_PLAN_GRANTS).size).toBe(HOME_INSIGHT_AGENT_PLAN_GRANTS.length);
  });

  test("never opens every surface or lead buying", () => {
    expect(HOME_INSIGHT_AGENT_PLAN_GRANTS as readonly string[]).not.toContain("rello-full");
    expect(HOME_INSIGHT_AGENT_PLAN_GRANTS as readonly string[]).not.toContain("hh-lead-buying");
  });

  test("is frozen, so no consumer can add a grant at runtime", () => {
    expect(Object.isFrozen(HOME_INSIGHT_AGENT_PLAN_GRANTS)).toBe(true);
    expect(() => (HOME_INSIGHT_AGENT_PLAN_GRANTS as unknown as string[]).push("rello-team-realtor-prospects")).toThrow();
    expect(HOME_INSIGHT_AGENT_PLAN_GRANTS as readonly string[]).not.toContain("rello-team-realtor-prospects");
  });

  test("isSurfaceOpen on the agent's grants opens exactly them: Realtor Prospects, Performance and Partners stay shut", () => {
    const access: SurfaceAccess = { state: "known", mode: "GRANTS_ONLY", grants: HOME_INSIGHT_AGENT_PLAN_GRANTS, trialEndsAt: null };
    for (const key of RELLO_SURFACE_SLUGS) {
      expect(isSurfaceOpen(access, key)).toBe((AGENT_GRANTS as readonly string[]).includes(key));
    }
    for (const key of REMOVED_FOR_AGENT) expect(isSurfaceOpen(access, key as HomeInsightAgentPlanGrant)).toBe(false);
  });

  test("the agent grant type excludes the three keys", () => {
    const ok: HomeInsightAgentPlanGrant = "rello-today";
    expect(ok).toBe("rello-today");
    const partners: HomeInsightAgentPlanGrant = "rello-settings-mlo-partners";
    expect(partners).toBe("rello-settings-mlo-partners");
    // @ts-expect-error: Realtor Prospects is not an agent grant.
    const notAgent: HomeInsightAgentPlanGrant = "rello-team-realtor-prospects";
    expect(notAgent).toBe("rello-team-realtor-prospects");
    // @ts-expect-error: a loan officer's partner requests are not an agent grant.
    const loanOfficerOnly: HomeInsightAgentPlanGrant = "rello-partner-requests";
    expect(loanOfficerOnly).toBe("rello-partner-requests");
  });
});

describe("HOME_INSIGHT_PLAN_GRANTS: v0.16.0's 17 keys, then only rello-partner-requests (HI-69g)", () => {
  test("v0.16.0's 17 keys, in order, then the loan-officer-only key appended", () => {
    expect([...HOME_INSIGHT_PLAN_GRANTS]).toEqual([...LOAN_OFFICER_GRANTS_AT_V0_16_0, ...LOAN_OFFICER_ONLY]);
  });

  test("its bytes, as JSON, are v0.16.0's plus the appended key; frozen", () => {
    expect(JSON.stringify(HOME_INSIGHT_PLAN_GRANTS)).toBe(
      JSON.stringify([...LOAN_OFFICER_GRANTS_AT_V0_16_0, ...LOAN_OFFICER_ONLY]),
    );
    expect(Object.isFrozen(HOME_INSIGHT_PLAN_GRANTS)).toBe(true);
  });

  test("never gains the agent-only key", () => {
    for (const key of ADDED_FOR_AGENT) expect(HOME_INSIGHT_PLAN_GRANTS as readonly string[]).not.toContain(key);
  });
});
