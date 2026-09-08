/**
 * One-shot codemod: convert API routes from global Mongoose models to
 * per-tenant models. Run once, then delete.
 *
 *   node scripts/_migrate-routes.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = "app/api";

// Routes that must NOT be touched: they either have no database access or
// need hand-written handling.
const SKIP = new Set([
  "auth/login/route.ts",
  "auth/logout/route.ts",
  "platform/health/route.ts",
  "stripe/promotion-codes/route.ts",
]);

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(p));
    else if (/^route\.tsx?$/.test(entry.name)) out.push(p);
  }
  return out;
}

const files = walk(ROOT);
const report = { migrated: [], skipped: [], manual: [] };

for (const file of files) {
  const rel = file.split(path.sep).slice(2).join("/");
  if (SKIP.has(rel)) {
    report.skipped.push(rel);
    continue;
  }

  let src = fs.readFileSync(file, "utf8");
  const original = src;

  // Which models does this file import from lib/models?
  const modelImports = [...src.matchAll(/^import\s+(\w+)\s+from\s+"@\/lib\/models\/(\w+)";?\s*$/gm)];
  const models = modelImports.map((m) => m[1]);

  const usesConnect = /await\s+connectToDB\(\)\s*;?/.test(src);
  if (!usesConnect && models.length === 0) {
    report.skipped.push(rel + " (no db access)");
    continue;
  }

  // Strip the old imports.
  src = src.replace(/^import\s+\{\s*connectToDB\s*\}\s+from\s+"@\/lib\/mongoDB";?\s*\r?\n/gm, "");
  src = src.replace(/^import\s+\w+\s+from\s+"@\/lib\/models\/\w+";?\s*\r?\n/gm, "");

  // Add the tenant-context import after the next/server import.
  if (!src.includes('from "@/lib/tenant-context"')) {
    src = src.replace(
      /^(import\s+\{[^}]*\}\s+from\s+"next\/server";?\s*\r?\n)/m,
      `$1import { requireTenantContext, withCors } from "@/lib/tenant-context";\n`
    );
  }

  // Replace each connectToDB() call with tenant resolution + model binding.
  const destructure = models.length ? `\n    const { ${models.join(", ")} } = ctx.models;` : "";
  const replacement =
    `const { ctx, error } = await requireTenantContext(req);\n` +
    `    if (error) return error;${destructure}`;

  src = src.replace(/await\s+connectToDB\(\)\s*;?/g, replacement);

  // Handlers whose request parameter is not named `req` need a manual pass.
  const paramNames = [...src.matchAll(/export\s+(?:const|async function)\s+(?:GET|POST|PUT|PATCH|DELETE)\s*=?\s*(?:async\s*)?\(\s*(\w+)\s*:/g)].map((m) => m[1]);
  const oddParam = paramNames.some((n) => n !== "req");

  if (src === original) {
    report.skipped.push(rel + " (no change)");
    continue;
  }

  fs.writeFileSync(file, src);
  if (oddParam || (usesConnect && models.length === 0 && destructure === "")) {
    report.manual.push(rel + (oddParam ? " (request param not named `req`)" : ""));
  } else {
    report.migrated.push(rel);
  }
}

console.log(`\nMigrated (${report.migrated.length}):`);
for (const r of report.migrated) console.log("  " + r);
console.log(`\nNeeds review (${report.manual.length}):`);
for (const r of report.manual) console.log("  " + r);
console.log(`\nSkipped (${report.skipped.length}):`);
for (const r of report.skipped) console.log("  " + r);
