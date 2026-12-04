#!/usr/bin/env node
/**
 * Chuanban Antigravity Context Metrics — Build Pipeline (`scripts/build.mjs`)
 *
 * Usage:
 *   node scripts/build.mjs [--check] [--target all|styles|runtime] [--out-core <dir>]
 *
 * Targets:
 *   - styles:  `src/styles/*.css` -> `core/theme.css` (validated balanced braces & selector safety)
 *   - runtime: `src/runtime/*.js` -> `core/runtime.js` (`vm.Script` verified)
 */

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function parseFlag(name, fallback) {
  const idx = process.argv.indexOf(name);
  if (idx >= 0 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  const eq = process.argv.find((a) => a.startsWith(`${name}=`));
  if (eq) return eq.slice(name.length + 1);
  return fallback;
}

const checkOnly = process.argv.includes("--check");
const target = parseFlag("--target", "all");
const outCoreDir = path.resolve(REPO_ROOT, parseFlag("--out-core", "core"));

const VALID_TARGETS = new Set(["all", "styles", "runtime"]);
if (!VALID_TARGETS.has(target)) {
  console.error(`Unknown --target "${target}" (supported: ${[...VALID_TARGETS].join(", ")})`);
  process.exit(1);
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function validateCompiledCss(css) {
  // Check balanced `{` / `}` outside comments and strings
  const clean = stripCssComments(css);
  let depth = 0;
  let inQuote = null;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuote) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === inQuote) inQuote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      inQuote = ch;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth < 0) {
        throw new Error(`Unmatched closing "}" in compiled CSS near offset ${i}`);
      }
    }
  }
  if (depth !== 0) {
    throw new Error(`Unbalanced braces in compiled CSS (final depth=${depth})`);
  }

  // Guard against accidental right-most universal `*` selector regression
  const selectorBlocks = clean.split("}");
  for (const rawBlock of selectorBlocks) {
    const openIdx = rawBlock.indexOf("{");
    if (openIdx < 0) continue;
    const selGroup = rawBlock.slice(0, openIdx).trim();
    if (!selGroup || selGroup.startsWith("@")) continue;
    for (const sel of selGroup.split(",")) {
      const s = sel.trim();
      if (/(?:^|[\s>+~])\*$/.test(s)) {
        throw new Error(`Forbidden right-most universal "*" selector detected: "${s}"`);
      }
    }
  }
}

function buildStyles({ checkOnly = false } = {}) {
  const stylesDir = path.join(REPO_ROOT, "src", "styles");
  const files = fs
    .readdirSync(stylesDir)
    .filter((f) => f.endsWith(".css"))
    .sort();
  if (files.length === 0) {
    throw new Error("No CSS source modules found in src/styles/");
  }

  const header =
    "/*\n" +
    " * chuanban-antigravity-theme-patch (metrics-only) · Compiled Native-Aligned Metrics Stylesheet (core/theme.css)\n" +
    " * Auto-generated from `src/styles/*.css` by `scripts/build.mjs`. Do not hand-edit `core/theme.css`.\n" +
    " */\n\n";

  const combined =
    header +
    files
      .map((f) => fs.readFileSync(path.join(stylesDir, f), "utf8").trim())
      .join("\n\n") +
    "\n";

  validateCompiledCss(combined);

  const outPath = path.join(outCoreDir, "theme.css");
  if (!checkOnly) {
    fs.mkdirSync(outCoreDir, { recursive: true });
    fs.writeFileSync(outPath, combined, "utf8");
  }
  const bytes = Buffer.byteLength(combined, "utf8");
  console.log(`✓ Styles ${checkOnly ? "checked" : "built"}: ${files.length} module(s) -> ${path.relative(REPO_ROOT, outPath)} (${bytes} B)`);
  return { bytes, moduleCount: files.length };
}

function buildRuntime({ checkOnly = false } = {}) {
  const runtimeDir = path.join(REPO_ROOT, "src", "runtime");
  const files = fs
    .readdirSync(runtimeDir)
    .filter((f) => f.endsWith(".js"))
    .sort();
  if (files.length === 0) {
    throw new Error("No runtime source modules found in src/runtime/");
  }

  const assembled = files.map((f) => fs.readFileSync(path.join(runtimeDir, f), "utf8")).join("\n");
  if (!assembled.trimEnd().endsWith("})(__AG_BOOT_PAYLOAD__);")) {
    throw new Error("Compiled runtime must end with `})(__AG_BOOT_PAYLOAD__);`");
  }

  // Verify JavaScript syntax with real V8 parser (both template & hydrated boot payload)
  new vm.Script(assembled, { filename: "core/runtime.js" });
  const hydratedTest = assembled.replace(
    "})(__AG_BOOT_PAYLOAD__);",
    () => `})(${JSON.stringify({ version: "v6.3.0-metrics-only-test", enabled: true, metricsLocale: "zh-CN" })});`
  );
  new vm.Script(hydratedTest, { filename: "core/runtime.hydrated.js" });

  const outPath = path.join(outCoreDir, "runtime.js");
  if (!checkOnly) {
    fs.mkdirSync(outCoreDir, { recursive: true });
    fs.writeFileSync(outPath, assembled, "utf8");
  }
  const bytes = Buffer.byteLength(assembled, "utf8");
  console.log(
    `✓ Runtime ${checkOnly ? "checked" : "built"}: ${files.length} modules -> ${path.relative(REPO_ROOT, outPath)} (${bytes} B)`
  );
  return { bytes, moduleCount: files.length };
}

console.log(`=== Chuanban Metrics-Only Build Pipeline [target=${target}, mode=${checkOnly ? "check" : "emit"}] ===`);
if (target === "all" || target === "styles") {
  buildStyles({ checkOnly });
}
if (target === "all" || target === "runtime") {
  buildRuntime({ checkOnly });
}
console.log("=== Build Pipeline Succeeded ===");
