import { describe, expect, test } from "vitest";
import {
  APP_SLUGS,
  ENGINE_SLUGS,
  PLATFORM_BRAND,
  PLATFORM_SLUGS,
  RESERVED_SYSTEM_NAMES,
  isReservedSystemName,
} from "../src/index";

// Platform KA prompt 3130. Kelly, 2026-12-09: "we should reserve those big names
// for the system like /help, etc., and not allow another to reserve those
// names." One list here; every app's slug, subdomain and page-path check imports
// it instead of keeping its own copy.

const STARTING_LIST = [
  "help", "help-center", "docs", "guide", "guides", "faq", "learn", "support",
  "api", "admin", "auth", "oauth", "login", "logout", "signin", "sign-in",
  "signup", "sign-up", "register", "account", "accounts", "billing", "settings",
  "dashboard", "app", "apps", "www", "mail", "email", "blog", "about", "contact",
  "privacy", "terms", "legal", "pricing", "status", "static", "assets", "cdn",
  "unsubscribe", "preferences", "system", "root", "null", "undefined",
  "rallyroo", "rello",
];

describe("RESERVED_SYSTEM_NAMES (v0.19.0)", () => {
  test("is frozen, sorted, unique and every entry is a lower-case hyphenated slug", () => {
    expect(Object.isFrozen(RESERVED_SYSTEM_NAMES)).toBe(true);
    expect([...RESERVED_SYSTEM_NAMES]).toEqual([...RESERVED_SYSTEM_NAMES].sort());
    expect(new Set(RESERVED_SYSTEM_NAMES).size).toBe(RESERVED_SYSTEM_NAMES.length);
    for (const name of RESERVED_SYSTEM_NAMES) {
      expect(name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  test("holds exactly the starting list plus every platform slug", () => {
    const want = [...new Set([...STARTING_LIST, ...PLATFORM_SLUGS])].sort();
    expect([...RESERVED_SYSTEM_NAMES]).toEqual(want);
  });

  test("every APP, ENGINE and PLATFORM slug is reserved", () => {
    for (const slug of [...APP_SLUGS, ...ENGINE_SLUGS, ...PLATFORM_SLUGS]) {
      expect(RESERVED_SYSTEM_NAMES).toContain(slug);
      expect(isReservedSystemName(slug)).toBe(true);
    }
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

  test("only one leading slash is stripped, so an empty first segment is not reserved", () => {
    expect(isReservedSystemName("//help")).toBe(false);
  });

  test.each([
    [""],
    ["   "],
    ["/"],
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
