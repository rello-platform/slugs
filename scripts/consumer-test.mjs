// Consumer test: install the PACKED package into a fresh project and load it every way the platform's consumers do.
// Run by `npm test` (and so by .husky/pre-push, which runs `npm run compile` first).
//
// WHY (Platform KA 2595, from PFP Gateway's 2026-12-01 ruling 1). Up to v0.15.0 this package shipped ESM syntax in
// dist/index.js with no "type" and no "exports". tsx's loader took that file as CommonJS, so a named ESM import of it
// threw "does not provide an export named 'HUB_DOMAINS'". api-client v2.49.0+ imports HUB_DOMAINS at runtime, so every
// spoke's `tsx scripts/rello-permission-selfcheck.ts` prebuild that loads api-client stopped checking anything. The
// unit tests (vitest, which bundles) and tsc of the source were green the whole time: only a real install of the real
// artifact, loaded by the real loaders, sees it. Hence, in a temp dir that is removed in `finally`:
//   1. `npm pack` this repo (exactly the files a git install gets) and install the tarball into a fresh project that,
//      like every spoke, has no "type" field;
//   2. (a) tsx: a .ts and a .mts file importing { HUB_DOMAINS, APP_SLUGS }, and a .ts file that dynamically imports an
//      ESM package which itself imports HUB_DOMAINS from slugs (api-client's exact shape, the one that failed);
//   3. (b) plain Node ESM (`node --input-type=module -e`);
//   4. (c) tsc --noEmit of tiny consumers under node16, nodenext (ESM and CommonJS) and bundler resolution;
//   5. (d) require() from a .cjs file — real CommonJS consumers exist (census, KA 2595): Milo-Engine compiles to
//      CommonJS, PreQual-Pro's src/services/support/hubContract.js and The-Oven's rello-permission-selfcheck.cjs
//      require() it, and api-client's dist/index.cjs require()s it. They load the ESM entry through Node's require of
//      an ES module (Node >= 22.12; every one of them runs Node 22).
// Every load way must expose EXACTLY the runtime exports declared in src/index.ts (derived below by parsing the source,
// independent of any loader), so a loader that sees an empty or partial module fails here.
// Any failure exits 1. Nothing here is optional and nothing is swallowed.

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PKG = "@rello-platform/slugs";
const TSC = join(REPO, "node_modules", "typescript", "bin", "tsc");
const TSX = join(REPO, "node_modules", "tsx", "dist", "cli.mjs");
const VERSION = JSON.parse(readFileSync(join(REPO, "package.json"), "utf8")).version;

// The runtime export names, read from the source. Any top-level export form other than `export const`,
// `export function`, `export type` or `export interface` makes this throw rather than silently miss a name.
function runtimeExportsFromSource() {
  const src = readFileSync(join(REPO, "src", "index.ts"), "utf8");
  const names = [];
  for (const line of src.split("\n")) {
    if (!line.startsWith("export ")) continue;
    const m = /^export (const|function) ([A-Za-z_$][\w$]*)/.exec(line);
    if (m) {
      names.push(m[2]);
      continue;
    }
    if (/^export (type|interface) /.test(line)) continue;
    throw new Error(`consumer-test: unhandled export form in src/index.ts, add it to runtimeExportsFromSource: ${line}`);
  }
  if (names.length === 0) throw new Error("consumer-test: found no runtime exports in src/index.ts");
  return names.sort();
}

const WANT = runtimeExportsFromSource();

// One assertion body, shared by every runtime load way. `m` is the loaded module namespace / exports object.
const ASSERT_BODY = `
const want = ${JSON.stringify(WANT)};
const got = Object.keys(m).filter((k) => k !== "default" && k !== "module.exports" && k !== "__esModule").sort();
assert.deepEqual(got, want, "the runtime exports are not exactly the ones src/index.ts declares");
assert.deepEqual([...m.HUB_DOMAINS], ["THEHOMESCOUT", "HOMEINSIGHT"]);
assert.ok(Array.isArray(m.APP_SLUGS) && m.APP_SLUGS.includes("rello") && m.APP_SLUGS.includes("pathfinder-pro"));
assert.equal(m.normalizeSlug("HomeReady"), "home-ready");
assert.ok(m.CANONICAL_SET instanceof Set && m.CANONICAL_SET.has("milo-engine"));
`;

const NODE_ESM = `
import assert from "node:assert/strict";
import * as m from "${PKG}";
import { HUB_DOMAINS, APP_SLUGS } from "${PKG}";
${ASSERT_BODY}
assert.equal(HUB_DOMAINS, m.HUB_DOMAINS);
assert.equal(APP_SLUGS, m.APP_SLUGS);
console.log("(b) plain node ESM: named + namespace import OK, " + want.length + " runtime exports, node " + process.version);
`;

const TSX_TS = (label) => `
import assert from "node:assert/strict";
import * as m from "${PKG}";
import { HUB_DOMAINS, APP_SLUGS } from "${PKG}";
${ASSERT_BODY}
assert.equal(HUB_DOMAINS, m.HUB_DOMAINS);
assert.equal(APP_SLUGS, m.APP_SLUGS);
console.log("(a) tsx ${label}: import { HUB_DOMAINS, APP_SLUGS } OK, " + want.length + " runtime exports");
`;

// api-client's shape: an ESM package ("type": "module") whose entry imports HUB_DOMAINS from slugs, loaded from a
// .ts script by dynamic import — what rello-permission-selfcheck.ts does with api-client.
const REEXPORTER_PKG = { name: "esm-hub-consumer", version: "1.0.0", type: "module", exports: { ".": "./index.js" } };
const REEXPORTER_JS = `import { HUB_DOMAINS } from "${PKG}";\nexport const hubDomains = HUB_DOMAINS;\n`;
const TSX_TRANSITIVE = `
import assert from "node:assert/strict";
import("esm-hub-consumer")
  .then((mod: { hubDomains: readonly string[] }) => {
    assert.deepEqual([...mod.hubDomains], ["THEHOMESCOUT", "HOMEINSIGHT"]);
    console.log("(a) tsx transitive: an ESM package importing { HUB_DOMAINS } loads (api-client's shape)");
  })
  .catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
`;

const CJS = `
"use strict";
const assert = require("node:assert/strict");
const resolved = require.resolve("${PKG}");
assert.match(resolved, /dist[\\\\/]index\\.js$/, "require.resolve: " + resolved);
const pkgJson = require("${PKG}/package.json");
assert.equal(pkgJson.version, "${VERSION}", "the ./package.json subpath must resolve to this package");
const m = require("${PKG}");
${ASSERT_BODY}
const { HUB_DOMAINS } = require("${PKG}");
assert.equal(HUB_DOMAINS, m.HUB_DOMAINS);
console.log("(d) require() from .cjs OK: resolves dist/index.js, " + want.length + " runtime exports, ./package.json subpath OK, node " + process.version);
`;

const TS_BODY = `
const hubs: readonly ("THEHOMESCOUT" | "HOMEINSIGHT")[] = HUB_DOMAINS;
const apps: readonly AppSlug[] = APP_SLUGS;
const app: AppSlug = "home-ready";
const norm: PlatformSlug | null = normalizeSlug("HomeReady");
// The types are real, not \`any\`: this must be a compile error.
// @ts-expect-error not an app slug
const bad: AppSlug = "not-an-app";
`;
const TS_ESM_CONSUMER = `import { HUB_DOMAINS, APP_SLUGS, normalizeSlug, type AppSlug, type PlatformSlug } from "${PKG}";
${TS_BODY}
export { hubs, apps, app, norm, bad };
`;
const TS_CJS_CONSUMER = `import slugs = require("${PKG}");
const { HUB_DOMAINS, APP_SLUGS, normalizeSlug } = slugs;
type AppSlug = slugs.AppSlug;
type PlatformSlug = slugs.PlatformSlug;
${TS_BODY}
export = { hubs, apps, app, norm, bad };
`;

function run(cmd, args, opts) {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts });
  } catch (err) {
    // A spawn failure (ENOENT, timeout) has no status: name its code and message.
    const how = err.status ?? err.signal ?? `${err.code ?? "spawn error"}: ${err.message}`;
    const out = [err.stdout, err.stderr].filter(Boolean).join("\n").trim();
    throw new Error(`${[cmd, ...args].join(" ").slice(0, 200)}\n  exited ${how}\n${out}`);
  }
}

const root = mkdtempSync(join(tmpdir(), "slugs-consumer-"));
const failures = [];
// Each load way runs even when an earlier one failed, so one run shows every way that is red.
function way(label, fn) {
  try {
    fn();
  } catch (err) {
    failures.push(label);
    console.error(`${label}: FAIL\n${err instanceof Error ? err.message : String(err)}`);
  }
}

try {
  const packDir = join(root, "pack");
  const app = join(root, "app");
  mkdirSync(packDir, { recursive: true });
  mkdirSync(app, { recursive: true });

  const packed = JSON.parse(run("npm", ["pack", "--json", "--pack-destination", packDir], { cwd: REPO, timeout: 120_000 }));
  const tarball = join(packDir, packed[0].filename);
  console.log(`packed: ${packed[0].filename} (${packed[0].entryCount} files)`);

  // No "type" field: every spoke's package.json is typeless, which is the case tsx got wrong.
  writeFileSync(join(app, "package.json"), JSON.stringify({ name: "slugs-consumer", private: true }, null, 2));
  run("npm", ["install", "--no-audit", "--no-fund", "--no-package-lock", "--ignore-scripts", tarball], { cwd: app, timeout: 300_000 });
  console.log("installed the tarball into a fresh typeless project");

  const reexporter = join(app, "node_modules", REEXPORTER_PKG.name);
  mkdirSync(reexporter, { recursive: true });
  writeFileSync(join(reexporter, "package.json"), JSON.stringify(REEXPORTER_PKG, null, 2));
  writeFileSync(join(reexporter, "index.js"), REEXPORTER_JS);

  // (a) tsx
  writeFileSync(join(app, "tsx-consumer.ts"), TSX_TS(".ts"));
  writeFileSync(join(app, "tsx-consumer.mts"), TSX_TS(".mts"));
  writeFileSync(join(app, "tsx-transitive.ts"), TSX_TRANSITIVE);
  for (const file of ["tsx-consumer.ts", "tsx-consumer.mts", "tsx-transitive.ts"]) {
    way(`(a) tsx ${file}`, () => process.stdout.write(run(process.execPath, [TSX, file], { cwd: app, timeout: 60_000 })));
  }

  // (b) plain Node ESM
  way("(b) plain node ESM", () =>
    process.stdout.write(run(process.execPath, ["--input-type=module", "-e", NODE_ESM], { cwd: app, timeout: 60_000 })),
  );

  // (c) TypeScript resolution
  writeFileSync(join(app, "esm-consumer.mts"), TS_ESM_CONSUMER);
  writeFileSync(join(app, "esm-consumer.ts"), TS_ESM_CONSUMER);
  writeFileSync(join(app, "cjs-consumer.cts"), TS_CJS_CONSUMER);
  const base = ["--noEmit", "--strict", "--target", "es2022"];
  for (const [label, flags, file] of [
    ["node16, ESM consumer (.mts)", ["--module", "node16", "--moduleResolution", "node16"], "esm-consumer.mts"],
    ["nodenext, ESM consumer (.mts)", ["--module", "nodenext", "--moduleResolution", "nodenext"], "esm-consumer.mts"],
    ["nodenext, CommonJS consumer (.cts, require of ESM)", ["--module", "nodenext", "--moduleResolution", "nodenext"], "cjs-consumer.cts"],
    ["bundler (every Next.js spoke)", ["--module", "esnext", "--moduleResolution", "bundler"], "esm-consumer.ts"],
    ["node10 (Milo-Engine: module CommonJS, moduleResolution Node)", ["--module", "commonjs", "--moduleResolution", "node10"], "esm-consumer.ts"],
  ]) {
    way(`(c) tsc ${label}`, () => {
      run(process.execPath, [TSC, ...base, ...flags, file], { cwd: app, timeout: 120_000 });
      console.log(`(c) tsc --noEmit OK: ${label}`);
    });
  }

  // (d) CommonJS require()
  writeFileSync(join(app, "cjs-consumer.cjs"), CJS);
  way("(d) require() from .cjs", () =>
    process.stdout.write(run(process.execPath, ["cjs-consumer.cjs"], { cwd: app, timeout: 60_000 })),
  );
} catch (err) {
  failures.push("setup");
  console.error(`consumer test setup: FAIL\n${err instanceof Error ? err.message : String(err)}`);
} finally {
  rmSync(root, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`consumer test: FAIL (${failures.length}: ${failures.join("; ")})`);
  process.exit(1);
}
console.log("consumer test: PASS");
