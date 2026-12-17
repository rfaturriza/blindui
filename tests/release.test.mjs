// Release hygiene: nothing private ships, and the release docs exist.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (path) => readFileSync(join(root, path), "utf8");
const skip = new Set([
  "node_modules",
  ".next",
  ".data",
  "test-results",
  "playwright-report",
  "logs",
  ".git",
]);
function files(dir = root, out = []) {
  for (const name of readdirSync(dir)) {
    if (skip.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else out.push(relative(root, path));
  }
  return out;
}

test("package cannot be published to a registry", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.private, true);
  assert.equal(pkg.publishConfig, undefined);
  assert.equal(pkg.license, "MIT");
  for (const script of Object.values(pkg.scripts))
    assert.doesNotMatch(script, /\b(publish|deploy|vercel|wrangler|supabase db push)\b/);
});

test("ignore rules keep databases, secrets, test output and logs private", () => {
  const ignored = read(".gitignore").split(/\r?\n/);
  for (const entry of [
    ".data/",
    ".env*",
    "test-results/",
    "playwright-report/",
    "scripts/ralph/logs/",
  ])
    assert.ok(ignored.includes(entry), entry + " is not ignored");
});

test("no databases, env files, keys or uploads outside ignored folders", () => {
  const all = files();
  const leaked = all.filter(
    (f) =>
      /\.(sqlite|sqlite3|db|pem|key|p12)(-wal|-shm|-journal)?$/i.test(f) ||
      /(^|\/)\.env(?!\.example$)/.test(f)
  );
  assert.deepEqual(leaked, []);
  // Public assets are served verbatim; keep them free of poll data.
  const publicFiles = existsSync(join(root, "public"))
    ? files(join(root, "public"))
    : [];
  assert.deepEqual(
    publicFiles.filter((f) => !/\.(svg|ico|txt)$/.test(f)),
    []
  );
});

test("source has no credentials or remote telemetry", () => {
  const source = files().filter((f) =>
    /^(src|e2e|tests|supabase)\/|^[^/]+\.(ts|mjs|json|md|html)$/.test(f)
  );
  for (const f of source) {
    const text = read(f);
    assert.doesNotMatch(text, /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/, f + " has a JWT");
    assert.doesNotMatch(text, /sk_(live|test)_[A-Za-z0-9]{8,}/, f + " has a key");
    assert.doesNotMatch(text, /https:\/\/[a-z0-9]{20}\.supabase\.co/, f + " has a project URL");
  }
  for (const f of source.filter((f) => /^src\//.test(f)))
    assert.doesNotMatch(
      read(f),
      /google-analytics|googletagmanager|plausible|segment\.io|fonts\.googleapis/,
      f + " loads a third-party service"
    );
});

test("release docs cover local start, self-hosting, limits, contributing and license", () => {
  const readme = read("README.md");
  for (const heading of [
    "## Local start",
    "## Self-hosting",
    "## Privacy and data",
    "## Limitations",
    "## Tests",
    "## Contributing",
    "## License",
  ])
    assert.ok(readme.includes(heading), "README lacks " + heading);
  assert.match(read("CONTRIBUTING.md"), /npm run verify/);
  const license = read("LICENSE");
  assert.match(license, /^MIT License/);
  assert.match(license, /WITHOUT WARRANTY OF ANY KIND/);
});
