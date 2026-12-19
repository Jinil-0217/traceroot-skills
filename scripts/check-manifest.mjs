import { execFileSync } from "node:child_process";
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkSkill, maxFileBytes } from "./catalog-files.mjs";

const root = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL("../", import.meta.url));
const skillsDir = join(root, "skills");
const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

function checkArchiveBudget() {
  // Include unrelated tracked content because GitHub serves a whole-repository
  // archive. Reserve space for tar headers, padding, directories and gzip framing.
  const paths = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
  const entries = new Set(["."]);
  let bytes = 0;
  for (const path of paths) {
    const stat = lstatSync(join(root, path));
    if (!stat.isFile()) throw new Error(`expected a tracked regular file: ${path}`);
    if (Buffer.byteLength(path) > 240) throw new Error(`repository path exceeds archive path limit: ${path}`);
    bytes += stat.size;
    for (let entry = path; entry !== "."; entry = dirname(entry)) entries.add(entry);
  }
  if (bytes > 4 * 1024 * 1024 || entries.size > 1024) {
    throw new Error(`repository exceeds archive limit of 4 MiB or 1,024 entries (${bytes} bytes, ${entries.size} entries)`);
  }
}

function archivedSkillFiles() {
  // Use the index so local staged changes and clean CI checkouts get the same
  // export-ignore handling, including rules on parent directories.
  const tree = execFileSync("git", ["write-tree"], { cwd: root, encoding: "utf8" }).trim();
  const archive = execFileSync("git", ["archive", "--format=tar", tree, "--", "skills"], {
    cwd: root, maxBuffer: 16 * 1024 * 1024,
  });
  const paths = execFileSync("tar", ["-tf", "-"], { input: archive, encoding: "utf8" });
  return new Set(paths.trimEnd().split("\n"));
}

function checkCatalog(archived) {
  if (!archived.has("skills/manifest.json")) throw new Error("skills/manifest.json is missing from the Git archive");
  const stat = lstatSync(join(skillsDir, "manifest.json"));
  if (!stat.isFile() || stat.size > maxFileBytes) throw new Error("manifest must be a regular file within the catalog size limit");
  const manifest = readJson("skills/manifest.json");
  if (manifest?.version !== 1) throw new Error("unsupported manifest version");
  if (!Array.isArray(manifest.skills) || !manifest.skills.length) throw new Error("expected a nonempty skills array");
  const names = new Set();
  const nonempty = (text) => typeof text === "string" && text.trim() !== "";
  for (const skill of manifest.skills) {
    const name = skill?.name;
    if (typeof name !== "string" || name.length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
      throw new Error(`invalid skill name: ${name}`);
    }
    if (names.has(name)) throw new Error(`duplicate skill name: ${name}`);
    names.add(name);
    if (!nonempty(skill.description) || !Array.isArray(skill.bestFor) || !skill.bestFor.length ||
        !skill.bestFor.every(nonempty) || typeof skill.bundledWithCli !== "boolean") {
      throw new Error(`invalid description, bestFor or bundledWithCli for ${name}`);
    }
  }
  const dirs = readdirSync(skillsDir, { withFileTypes: true });
  for (const entry of dirs) {
    if (entry.name === "manifest.json") continue;
    if (!entry.isDirectory() || !names.has(entry.name)) throw new Error(`unexpected entry in skills/: ${entry.name}`);
  }
  for (const name of names) {
    if (!dirs.some((entry) => entry.isDirectory() && entry.name === name)) throw new Error(`missing directory skills/${name}`);
    checkSkill(skillsDir, name, archived);
  }
  return names.size;
}

try {
  checkArchiveBudget();
  const count = checkCatalog(archivedSkillFiles());
  const urls = [
    readJson("server.json").remotes?.[0]?.url,
    readJson("gemini-extension.json").mcpServers?.["traceroot-docs"]?.url,
    readJson("mcp.json").mcpServers?.["traceroot-docs"]?.url,
  ];
  if (urls.includes(undefined) || new Set(urls).size !== 1) throw new Error("the docs MCP URL differs between client files");
  console.log(`ok: skills/manifest.json matches all ${count} skill directories and their local references`);
} catch (error) {
  console.error(`error: ${error.message}`);
  process.exitCode = 1;
}
