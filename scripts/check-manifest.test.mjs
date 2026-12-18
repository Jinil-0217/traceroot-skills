import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { checkDirectoryNames } from "./catalog-files.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const name = "traceroot-fifth";

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "skills-catalog-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(join(root, "skills"), join(dir, "skills"), { recursive: true });
  for (const file of ["server.json", "gemini-extension.json", "mcp.json"]) {
    copyFileSync(join(root, file), join(dir, file));
  }
  const manifestPath = join(dir, "skills/manifest.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  manifest.skills.push({ name, description: "Use a test workflow.", bestFor: ["testing"], bundledWithCli: false });
  const skill = join(dir, "skills", name);
  mkdirSync(join(skill, "references/deeper"), { recursive: true });
  const guide = join(skill, "SKILL.md");
  writeFileSync(guide, `---\nname: ${name}\ndescription: Run a test workflow.\n---\nSee [a guide](references/deeper/guide.md#section).\n`);
  writeFileSync(join(skill, "references/deeper/guide.md"), "See [the workflow](../../SKILL.md).\n");
  writeFileSync(manifestPath, JSON.stringify(manifest));
  function git(...args) {
    const result = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
  }
  git("init", "--quiet");
  return {
    dir, skill, guide, manifest,
    check() {
      writeFileSync(manifestPath, JSON.stringify(manifest));
      git("add", "--all");
      // Execute the same checker and imports as CI against the disposable checkout.
      return spawnSync(process.execPath, [join(root, "scripts/check-manifest.mjs"), dir], { cwd: dir, encoding: "utf8" });
    },
  };
}

test("publishes the fifth skill with an unbundled nested reference", (t) => {
  const result = fixture(t).check();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /5 skill/);
});

test("resolves one installed directory across supported reference forms", (t) => {
  const f = fixture(t);
  appendFileSync(join(f.skill, "references/deeper/guide.md"), [
    "See `references/deeper/guide.md` for a root-relative reference.",
    "[main]: ../../SKILL.md#setup",
    "[web](https://example.com/guide) and [anchor](#section)",
    "~~~md",
    "[example](missing-example.md)",
    "~~~",
    "`[literal](uninstalled.md)`",
  ].join("\n"));
  const result = f.check();
  assert.equal(result.status, 0, result.stderr);
});

test("rejects sibling filenames that collide on case-insensitive disks", () => {
  assert.throws(() => checkDirectoryNames(["Example.md", "example.md"]), /collision/);
});

const invalid = [
  ["unsupported manifest version", (f) => { f.manifest.version = 2; }, /version/],
  ["duplicate entry", (f) => { f.manifest.skills.push(f.manifest.skills[0]); }, /duplicate|more than once/],
  ["sibling-only reference", (f) => writeFileSync(join(f.skill, "references/deeper/guide.md"), "[other](../../../traceroot-cli/SKILL.md)"), /reference/],
  ["missing reference", (f) => writeFileSync(join(f.skill, "references/deeper/guide.md"), "`references/lost.md`"), /reference/],
  ["case-colliding entry", (f) => { f.manifest.skills.push({ ...f.manifest.skills.at(-1), name: name.toUpperCase() }); }, /name/],
  ["wrong frontmatter name", (f) => writeFileSync(f.guide, "---\nname: other\ndescription: Wrong.\n---\n"), /frontmatter/],
  ["symlink", (f) => symlinkSync("SKILL.md", join(f.skill, "second.md")), /regular file/],
  ["reserved file name", (f) => writeFileSync(join(f.skill, "NUL.md"), ""), /portable/],
  ["oversized skill file", (f) => writeFileSync(join(f.skill, "large.md"), Buffer.alloc(1024 * 1024 + 1)), /limit/],
  ["unrelated asset exceeds repository budget", (f) => writeFileSync(join(f.dir, "art"), Buffer.alloc(4 * 1024 * 1024)), /repository.*limit/],
];
for (const [label, mutate, diagnostic] of invalid) {
  test(`rejects ${label}`, (t) => {
    const f = fixture(t);
    mutate(f);
    const result = f.check();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, diagnostic);
  });
}
