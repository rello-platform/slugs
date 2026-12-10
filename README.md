# @rello-platform/slugs

Canonical platform slug registry for the Rello ecosystem. A single source of truth for every repo that identifies a platform app or engine (Rello, Harvest Home, all spokes, Milo Engine, Content Engine, Property Engine, Journey Engine, trigger workers, Prisma seeds). Consuming this package makes a slug rename a **compile error** in every consumer instead of silent data drift.

## Install

```bash
npm install "github:rello-platform/slugs"
```

## Module format (v0.16.0)

The package is ESM and says so: `"type": "module"` plus an `"exports"` map, so tsx, plain Node and bundlers all load
`dist/index.js` the same way. Up to v0.15.0 it shipped ESM syntax with neither field, and tsx's loader took the file as
CommonJS: a named import such as `import { HUB_DOMAINS } from "@rello-platform/slugs"` from a `.mts` file threw
`does not provide an export named 'HUB_DOMAINS'`, and so did loading api-client v2.49.0+ (which imports it) under tsx.

- `import` resolves `./dist/index.js`; `types` resolves `./dist/index.d.ts`.
- `require()` resolves the same ESM entry through Node's require of an ES module (Node ≥ 22.12, which every platform
  service runs). CommonJS consumers exist (Milo-Engine's build, PreQual-Pro, The-Oven's `.cjs` self-check,
  api-client's `dist/index.cjs`); there is deliberately no separate CJS build.
- `@rello-platform/slugs/package.json` is exported for tools that read the version.
- `main` and `types` stay for resolvers that ignore `exports` (TypeScript `moduleResolution: "node"`).
- The source compiles under `NodeNext`, so a relative import without its `.js` extension is a compile error.

`npm test` ends with `npm run test:consumer` (`scripts/consumer-test.mjs`): it packs the package, installs the tarball
into a fresh typeless project and loads it through tsx (`.ts`, `.mts`, and an ESM package importing it, api-client's
shape), plain Node ESM, `require()` from a `.cjs` file, and `tsc` under node16, nodenext (ESM and CommonJS), bundler
and node10. Every load way must expose exactly the runtime exports `src/index.ts` declares.

## Usage

```ts
import {
  APP_SLUGS,          // consumer apps (12) — mirror of Rello's App table
  ENGINE_SLUGS,       // service engines (7) — no App table row
  PLATFORM_SLUGS,     // union of both (18) — derived
  CANONICAL_SET,
  LEGACY_ALIASES,
  normalizeSlug,
  tryNormalizeSlug,
  isCanonicalSlug,
  isAppSlug,
  isEngineSlug,
  type AppSlug,
  type EngineSlug,
  type PlatformSlug,
} from "@rello-platform/slugs";

// Type-safe app identifier (consumer apps only):
const app: AppSlug = "home-ready";

// Type-safe engine identifier:
const engine: EngineSlug = "property-engine";

// Type-safe any-platform-slug identifier:
const origin: PlatformSlug = "milo-engine";

// Normalize any legacy / mixed-case / UPPER_SNAKE input:
normalizeSlug("HomeReady");         // → "home-ready"
normalizeSlug("the-home-scout");    // → "home-scout"
normalizeSlug("property-engine");   // → "property-engine"
normalizeSlug("PROPERTY_ENGINE");   // → "property-engine"  (routing identifier folds back)
normalizeSlug("neighborhood-intel");// → null (NOT a platform slug — Property Engine feature)
normalizeSlug("FUB");                // → null (non-platform origin) + console.warn

// Same resolution, no warning — use when a miss is expected and handled:
tryNormalizeSlug("FUB");             // → null (silent)

// Type guards:
if (isCanonicalSlug(value)) { /* value is PlatformSlug */ }
if (isAppSlug(value))       { /* value is AppSlug (consumer app) */ }
if (isEngineSlug(value))    { /* value is EngineSlug */ }
```

## Exports

| Export | Kind | Count | Use when |
|---|---|---|---|
| `APP_SLUGS` | `readonly string[]` | 12 | Indexing App-table rows, tenant entitlements, plan features, spoke embed routes |
| `ENGINE_SLUGS` | `readonly string[]` | 7 | Signal-router origin classification, engine-specific service-to-service auth |
| `PLATFORM_SLUGS` | `readonly string[]` | 18 | Any allow-list accepting either apps or engines (e.g., X-App-Source header validation) |
| `AppSlug` | `type` | — | Narrow "this is a consumer app" type |
| `EngineSlug` | `type` | — | Narrow "this is a service engine" type |
| `PlatformSlug` | `type` | — | Union — anything valid in the ecosystem |
| `normalizeSlug` | `(raw) => PlatformSlug \| null` | — | Canonicalize any inbound slug string; unrecognized → null + loud-warn |
| `tryNormalizeSlug` | `(raw) => PlatformSlug \| null` | — | Identical resolution, **never warns** — use when a miss is expected and handled |
| `isCanonicalSlug` | type guard | — | Runtime "is this a known platform slug?" |
| `isAppSlug` | type guard | — | Runtime "is this a consumer app?" |
| `isEngineSlug` | type guard | — | Runtime "is this a service engine?" |
| `LEGACY_ALIASES` | `Record<string, PlatformSlug>` | — | Drifted-variant → canonical mapping, consumed by `normalizeSlug` |
| `CANONICAL_SET` | `ReadonlySet<PlatformSlug>` | 18 | Fast `.has()` check (pre-populated from `PLATFORM_SLUGS`) |
| `PLATFORM_BRAND` | frozen `as const` object | — | Any visible product name, domain, support address or logo URL (v0.14.0) |
| `PlatformBrand` | `type` | — | The type of `PLATFORM_BRAND` |
| `RESERVED_SYSTEM_NAMES` | frozen `readonly string[]` | 401 | Names no tenant may claim as a slug, subdomain or first path segment (v0.19.0) |
| `isReservedSystemName` | `(value: unknown) => boolean` | — | The claim check: normalises like a slug, refuses the first path segment (v0.19.0) |

## Home Insight exports (v0.15.0)

Added for Home Insight (spec `RELLO-HOME-INSIGHT/_SPEC-FEATURE.md`, unit HI-01). Additive: nothing changes for a consumer until it re-pins.

| Export | Kind | Use when |
|---|---|---|
| `RELLO_SURFACE_SLUGS` / `RelloSurfaceSlug` / `isRelloSurfaceSlug` | frozen list (25), type, guard | The key each hub surface carries. `rello-full` is the key of every surface not named, including later ones. Internal identifiers: never shown to customers. **v0.18.0 (HI-69g):** appends `rello-settings-mlo-partners` (Settings › MLO Partners, agents) and `rello-partner-requests` (a loan officer's partner requests and joint-advertising consent). **v0.20.0 (Platform KA 3184):** appends `rello-dashboard-neighborhood-intel` (the dashboard's Neighborhood Intel card and its data route, so a plan can include that one card). |
| `HH_SURFACE_SLUGS` | frozen list (`hh-lead-buying`) | Harvest Home lead buying, decided by Rello's plan access. |
| `SURFACE_SLUGS` / `SurfaceSlug` / `isSurfaceSlug` | derived list, type, guard | Every key `isSurfaceOpen` answers for. |
| `HOME_INSIGHT_PLAN_GRANTS` | frozen list (18) | The Home Insight plan's grants, the one copy. Never contains `rello-full`. **v0.18.0 (HI-69g):** appends `rello-partner-requests` (loan officers only). |
| `HOME_INSIGHT_AGENT_PLAN_GRANTS` / `HomeInsightAgentPlanGrant` | frozen list (15), type | **v0.17.0 (HI-69e).** The agent's own Home Insight plan's grants: `HOME_INSIGHT_PLAN_GRANTS` without `rello-team-realtor-prospects`, `rello-team-performance` and `rello-quick-action-realtor-partners`, in the same order. Built from the loan officer's list, so a key added there reaches it unless removed on purpose. **v0.18.0 (HI-69g):** then `rello-settings-mlo-partners`, the agent-only key that opens Settings › MLO Partners so the agent can invite and link a loan officer. Never inherits `rello-partner-requests`, the loan officer's own key. |
| `isSurfaceOpen(access, key)` / `SurfaceAccess` | pure function, type | `FULL` → open; `GRANTS_ONLY` → open only if granted; `unknown` or malformed → `false`. `false` on unknown is not "locked": check `access.state` and treat unknown as unknown. |
| `PRO_CATEGORIES` / `PRO_CATEGORY_VALUES` / `ProCategory` / `isProCategory` | 40 entries `{value, label, group, settlementService, hubTab}` | The one pro category list (NS `PartnerType` + `PROPERTY_MANAGER`). The Oven, Home Scout, NS and Rello's wizard follow it. |
| `PRO_CATEGORY_GROUPS` | 6 `{key, label}` | Group headings, in screen order. |
| `PRO_CATEGORY_ALIASES` / `normalizeProCategory` | map, function | Old Oven spellings (`HVAC`, `CLEANER`) → current values. |
| `HOME_CARE_TO_PRO_CATEGORY` / `proCategoryForHomeCare` | map, function | Content Engine care-tip category → the pro who does it. |
| `HUB_TRADE_TABS` | 6 values | The homeowner page's trade tabs, in order. |
| `NURTURE_STREAM_SLUGS` / `isNurtureStreamSlug` | `["home-insight-monthly"]` | Stream a person can opt out of. |
| `HUB_DOMAINS` / `HubDomain` / `isHubDomain` | `["THEHOMESCOUT","HOMEINSIGHT"]` | Rello's and Home Scout's `HubDomain` enums mirror it. |
| `MORTGAGE_DATA_SOURCES` / `MortgageDataSource` / `isMortgageDataSource` | 8 values | Where one mortgage field came from; PE's enum mirrors it. |
| `HOME_FIGURE_SOURCES` / `HomeFigureSource` | 9 values | `MORTGAGE_DATA_SOURCES` plus `VALUATION` (value and equity). |

The surface keys are appended to `FEATURE_SLUGS` after the five gateway features. **The first five keep their indexes**: PathfinderPro and Rello read `FEATURE_SLUGS[3]` / `[4]` by position.

## Slug resolution — how `normalizeSlug` / `tryNormalizeSlug` decide

Both functions share one resolution body. `normalizeSlug` adds a `console.warn` when a **present but unrecognized** value fails to resolve; `tryNormalizeSlug` is silent. Missing / empty / whitespace-only input returns `null` silently from both — an absent value is not a drift signal.

Resolution order (**load-bearing — do not reorder**):

1. **Canonical set** — the trimmed, lowercased input is already a `PlatformSlug`.
2. **`LEGACY_ALIASES`** — an explicitly-mapped drifted variant (`homeready`, `the-home-scout`, `drumbeat`, …).
3. **Underscore fold** — `_` → `-`, accepted only if the result is in `CANONICAL_SET`.

Step 3 is what makes UPPER_SNAKE **routing identifiers** resolve. `toSourceAppIdentifier(slug)` defines a routing identifier as a mechanical `-`→`_` uppercase of the canonical slug, so the inverse fold is a bijection this package already owns — every `ApiKey.appSource` / `ApiKey.targetApp` / `Event.sourceApp` / `Journey.appSource` value round-trips back to its slug. Because it is derived rather than enumerated, **a new app or engine added to `APP_SLUGS` / `ENGINE_SLUGS` is covered automatically** — no second edit, no chance of the two lists drifting apart.

Step 2 must precede step 3: several aliases map to a target that is *not* their hyphenated spelling — `rello_crm`, `inbound_sms`, `inbound_email`, `inbound_call` → `rello`, and `open_house` → `open-house-hub`. The explicit mapping has to win before any mechanical transform gets a look.

The fold is deliberately narrow — it only accepts a result already in `CANONICAL_SET`, so genuinely unknown input (`neighborhood-intel`, `daily_plan`, `FUB`) still resolves to `null`. No canonical slug contains an underscore, so the fold can never shadow a canonical value.

Do **not** work around a miss by adding an UPPER_SNAKE form to `LEGACY_ALIASES`, and do not hand-roll a `_`→`-` retry in a consumer — both re-introduce the drift the fold exists to remove.

## `neighborhood-intel` is NOT a platform slug

`neighborhood-intel` is a **feature** inside Property Engine (see `Property-Engine/src/app/api/neighborhood-intel/`), not a consumer app or a standalone engine. It has no App table row, no tenant entitlement, no signal origin. `normalizeSlug("neighborhood-intel")` returns `null`, and no `LEGACY_ALIASES` entry resolves to it. If a caller tries to set `X-App-Source: neighborhood-intel` on a signal, it will be rejected by any allow-list derived from `PLATFORM_SLUGS`.

## Feature slugs (`FEATURE_SLUGS`)

`FEATURE_SLUGS` (`pfp-rates`, `pfp-full`, `check-your-rate`, `refi-radar`, `pfp-signature`) are what a Rello `Plan.grants` may list (PFP Gateway §4.1). A feature names a part of an app a plan buys, not an App row, so feature slugs are not platform slugs and never normalize to one. Rello's plan editor refuses an off-list slug, so a new feature is a release of this package first (additive: `0.x.y` → `0.x+1.0`). Use `isFeatureSlug()` to validate input.

## Platform brand (`PLATFORM_BRAND`)

`PLATFORM_BRAND` is the one source for the product name and public addresses users see (added v0.14.0, PLATFORM-RENAME-RALLYROO Phase 2). It is a frozen `as const` object, so each field has a literal, readonly type:

| Field | Value |
|---|---|
| `name` | `"Rallyroo"` (capital R only) |
| `domain` | `"hellorallyroo.com"` |
| `appUrl` | `"https://hellorallyroo.com"` (no trailing slash) |
| `supportEmail` | `"support@hellorallyroo.com"` |
| `logoUrl` | `"https://hellorallyroo.com/email/logos/rallyroo.png"` (the file lands with the logo work) |
| `legacyName` | `"Rello"` — for the lint rule and redirects only; never render it |

```ts
import { PLATFORM_BRAND } from "@rello-platform/slugs";
const shownName = tenant?.tenantName || PLATFORM_BRAND.name;
```

Never type the brand into a visible string; `platform-rules/no-legacy-brand-in-visible-text` (eslint-plugin-platform-rules) refuses it. Internal names stay "Rello": the `rello` slug in `APP_SLUGS`, the `@rello-platform` scope, `RELLO_*` env vars, `X-Rello-*` headers, DB names, logs and internal hosts.

## Reserved system names (`RESERVED_SYSTEM_NAMES`, v0.19.0)

Names the platform keeps for itself, so no tenant, team or user can claim `/help`, `admin`, `api` and the like. Kelly, 2026-12-09: *"we should reserve those big names for the system like /help, etc., and not allow another to reserve those names."* Every app's slug, subdomain and page-path check imports this one list; none keeps its own copy.

The list has 401 names. It is Agent 4's census of every claimable name across the apps (Platform prompt 3129), unioned with every value of `PLATFORM_SLUGS`, which is computed from that export. Every platform slug is already in the census, and a new app or engine is reserved by the same edit that adds it. The census covers:
- system words (help, admin, api, auth, null, undefined, …);
- every app's static top-level route segment;
- DNS and mail labels (mx, ns1, postmaster, …);
- environment words (dev, staging, preview, …);
- link prefixes (the single letters c, d, f, r, s, t, v, plus go, track, …);
- the brand spellings (rallyroo, rello, hellorallyroo, …);
- the root web files (favicon.ico, robots.txt, llms.txt, …).

`RESERVED_SYSTEM_NAMES` is the human-readable list as given: deduplicated, sorted, lower case and frozen. Its entries may contain `.` and `_` (`favicon.ico`, `_astro`, `__rello-sites`). The test suite holds it equal to `tests/fixtures/reserved-names-a4-3129.txt`, a byte-for-byte copy of the census file.

```ts
import { isReservedSystemName } from "@rello-platform/slugs";

if (isReservedSystemName(requestedSlug)) {
  return NextResponse.json({ error: "That name is reserved. Choose another." }, { status: 409 });
}
```

`isReservedSystemName(value)` runs the claimed value **and every list entry** through the same normaliser, so the two sides can never be folded differently:

1. trim, then lower-case;
2. strip one leading and one trailing `/`;
3. treat `_` and `.` the same as `-`;
4. take the first path segment;
5. trim leading and trailing `-` from that segment.

So:
- `"Help_Center"`, `"/help/"` and `"help.center"` all match `help-center`;
- `"help/anything"` is reserved because its first segment is `help`;
- `"/robots.txt"` and `"FAVICON.ICO"` match the list entries `robots.txt` and `favicon.ico`;
- `".well-known/acme-challenge/x"` matches `well-known`;
- `"__rello-sites/x"` matches `__rello-sites`.

Because the list is folded too, the folded spellings are reserved as well: `favicon-ico`, `astro`, `version` and `rello-sites`. `"smith-team"`, `"helpful"`, `"apis"` and `"my-favicon"` are not reserved.

Pass the claimed label or path, not a full hostname: `"help.example.com"` reads as `help-example-com`. A non-string, an empty or whitespace-only string, and a value whose first segment is empty (`"/"`, `"//help"`, `"-"`) return `false`. Those are not reserved names; the caller's own validation refuses an empty or malformed claim.

To reserve another name, add it to both the fixture and the base list in `src/index.ts` (the test fails until they agree), and release a minor version.

## Adding a new slug

**New consumer app** (has an App table row, a tenant entitlement, probably a `/apps/{slug}/*` route):

1. Add the canonical slug to `APP_SLUGS` in `src/index.ts`.
2. Bump the version (`0.x.y` → `0.x+1.0` for additive changes).
3. In Rello, update `prisma/seed-platform.ts` to seed the new `App` row.
4. In the spoke repo, set the `APP_SLUG` constant to the canonical form.
5. In Harvest Home, update `HARDCODED_FALLBACK` in `src/lib/app-registry.ts` — the HH CI test asserts equality and will fail until they agree.
6. Update `~/.claude/CLAUDE.md` canonical slug table.

**New engine** (service component, no App table row, no `/apps/{slug}/*` route):

1. Add the canonical slug to `ENGINE_SLUGS` in `src/index.ts`.
2. Bump the version.
3. In the engine's own repo, register the slug in its outbound `X-App-Source` / `X-App-Slug` headers.
4. No Rello seed change; no HH whitelist change; engines don't appear in consumer-facing lists.
5. Update `~/.claude/CLAUDE.md` canonical slug table if the canonical table is maintained there.

## Distribution

This package is consumed via `github:` install (not published to npm). The compiled `dist/` output is **committed to the repo** so consumers don't need to run a build step at install time. Rebuild before commit:

```bash
npm run compile
git add dist
```

## See also

- `~/.claude/CLAUDE.md` — canonical slug table and forbidden-variants list.
- `SPOKE-SLUG-CANONICAL-ALIGNMENT-ARCHITECTURE-041726.md` — the 12-PR rollout plan this package anchors.
- `SPOKE-SLUG-ALIGNMENT-PR-01-AMEND-DESIGN-B-041826-DONE.md` — the companion for the 0.1.0 → 0.2.0 amendment that split APP_SLUGS + ENGINE_SLUGS and removed `neighborhood-intel`.

## Contributor setup

After cloning, run `npm run hooks` once to wire the husky hooks (`core.hooksPath .husky`). This used to be the `prepare` script; C-33 (2026-09-16) moved it off the `prepare` name because npm runs a nested, lockfile-less install inside every git dependency whose manifest carries `prepare` (or `build`), and one such install failed two app builds on a registry blip.
