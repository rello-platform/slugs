import { describe, expect, test } from "vitest";
import {
  APP_SLUGS,
  ENGINE_SLUGS,
  PLATFORM_BRAND,
  PLATFORM_SLUGS,
  RESERVED_SYSTEM_NAMES,
  isReservedSystemName,
} from "../src/index";
import censusText from "./fixtures/reserved-names-a4-3129.txt?raw";

// Platform KA prompt 3130. Kelly, 2026-12-09: "we should reserve those big names
// for the system like /help, etc., and not allow another to reserve those
// names." One list here; every app's slug, subdomain and page-path check imports
// it instead of keeping its own copy.

// Platform KA prompt 3132: the list is Agent 4's census (prompt 3129), copied
// byte for byte into tests/fixtures/ (sha256 8e9e2e9c…). The fixture is the one
// source for the exact-list test; it is not retyped here.
const CENSUS_LIST = censusText.split("\n").filter((line) => line.length > 0);

describe("RESERVED_SYSTEM_NAMES (v0.19.0)", () => {
  test("the census fixture is 401 sorted, unique, lower-case names", () => {
    expect(CENSUS_LIST.length).toBe(401);
    expect(censusText.endsWith("\n")).toBe(true);
    expect([...CENSUS_LIST]).toEqual([...CENSUS_LIST].sort());
    expect(new Set(CENSUS_LIST).size).toBe(CENSUS_LIST.length);
  });

  test("is frozen, sorted, unique and every entry is lower case as given", () => {
    expect(Object.isFrozen(RESERVED_SYSTEM_NAMES)).toBe(true);
    expect([...RESERVED_SYSTEM_NAMES]).toEqual([...RESERVED_SYSTEM_NAMES].sort());
    expect(new Set(RESERVED_SYSTEM_NAMES).size).toBe(RESERVED_SYSTEM_NAMES.length);
    for (const name of RESERVED_SYSTEM_NAMES) {
      expect(name).toMatch(/^[a-z0-9._-]+$/);
    }
  });

  test("holds exactly the census list plus every platform slug", () => {
    const want = [...new Set([...CENSUS_LIST, ...PLATFORM_SLUGS])].sort();
    expect([...RESERVED_SYSTEM_NAMES]).toEqual(want);
  });

  test("every APP, ENGINE and PLATFORM slug is reserved", () => {
    for (const slug of [...APP_SLUGS, ...ENGINE_SLUGS, ...PLATFORM_SLUGS]) {
      expect(RESERVED_SYSTEM_NAMES).toContain(slug);
      expect(isReservedSystemName(slug)).toBe(true);
    }
  });

  test("rallyroo and rello are on the list as typed names", () => {
    expect(RESERVED_SYSTEM_NAMES).toContain("rallyroo");
    expect(RESERVED_SYSTEM_NAMES).toContain("rello");
  });

  test("the brand name and the legacy name are reserved", () => {
    expect(isReservedSystemName(PLATFORM_BRAND.name)).toBe(true);
    expect(isReservedSystemName(PLATFORM_BRAND.legacyName)).toBe(true);
  });

  test("every list entry is reserved as written", () => {
    for (const name of RESERVED_SYSTEM_NAMES) expect(isReservedSystemName(name)).toBe(true);
  });
});

describe("isReservedSystemName normalisation", () => {
  test.each([
    ["help", "exact"],
    ["  help  ", "surrounding whitespace"],
    ["HELP", "upper case"],
    ["Help", "mixed case"],
    ["/help", "one leading slash"],
    ["help/", "one trailing slash"],
    ["/help/", "both slashes"],
    ["Help_Center", "underscore and case"],
    ["help_center", "underscore"],
    ["help.center", "dot"],
    ["/help/", "slashes"],
    ["  /Help_Center/  ", "everything at once"],
    ["SIGN_IN", "upper snake"],
    ["sign.up", "dot in a hyphenated name"],
    ["Home_Ready", "a platform slug, snake case"],
    ["MILO.ENGINE", "an engine slug, dotted upper case"],
  ])("%j is reserved (%s)", (input) => {
    expect(isReservedSystemName(input)).toBe(true);
  });

  test.each([
    ["help/anything"],
    ["/help/anything"],
    ["/help/anything/"],
    ["API/v1/leads"],
    ["admin/users/42"],
    ["Help_Center/articles"],
    ["home-ready/quiz"],
  ])("first path segment %j is reserved", (input) => {
    expect(isReservedSystemName(input)).toBe(true);
  });

  test.each([
    ["smith-team"],
    ["helpful"],
    ["apis"],
    ["helpcenter"],
    ["my-help"],
    ["smith-team/help"],
    ["the-smith-team/admin"],
    ["janes-homes"],
  ])("%j is not reserved", (input) => {
    expect(isReservedSystemName(input)).toBe(false);
  });

  // KA 3132: the list is run through the same normaliser as the input, and the
  // folded result is trimmed of leading and trailing "-". Without that,
  // "favicon.ico" on the list could never match, because the input is folded.
  test.each([
    ["favicon.ico", "a dotted list entry, as written"],
    ["/robots.txt", "a dotted root file as a path"],
    ["llms.txt", "a dotted list entry"],
    ["site.webmanifest", "a dotted list entry"],
    ["app.js", "a dotted list entry"],
    [".well-known", "the dotted form of well-known"],
    ["/.well-known/acme-challenge/x", "a well-known path"],
    ["_astro", "a list entry with a leading underscore"],
    ["/_astro/chunk.js", "a path under _astro"],
    ["_version", "a list entry with a leading underscore"],
    ["__rello-sites/x", "two leading underscores, then a path"],
    ["FAVICON.ICO", "upper case"],
    ["-help-", "leading and trailing hyphens"],
  ])("%j is reserved (%s)", (input) => {
    expect(isReservedSystemName(input)).toBe(true);
  });

  test("a name that only contains a reserved file name is not reserved", () => {
    expect(isReservedSystemName("my-favicon")).toBe(false);
    expect(isReservedSystemName("my-robots-txt")).toBe(false);
  });

  test("only one leading slash is stripped, so an empty first segment is not reserved", () => {
    expect(isReservedSystemName("//help")).toBe(false);
  });

  test.each([
    [""],
    ["   "],
    ["/"],
    ["-"],
    ["_"],
    ["."],
    [null],
    [undefined],
    [42],
    [{}],
    [["help"]],
    [true],
  ])("%j returns false (the caller's own validation handles empties and non-strings)", (input) => {
    expect(isReservedSystemName(input)).toBe(false);
  });
});
