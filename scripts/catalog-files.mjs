import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import MarkdownIt from "markdown-it";
import { parse } from "yaml";

export const maxFileBytes = 1024 * 1024;

function checkSegment(segment) {
  const portable = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}$/.test(segment);
  const device = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment);
  if (!portable || device || segment.endsWith(".")) {
    throw new Error(`non-portable catalog name: ${segment}`);
  }
}

export function checkDirectoryNames(names) {
  const seen = new Set();
  for (const name of names) {
    checkSegment(name);
    const key = name.toLowerCase();
    if (seen.has(key)) throw new Error(`case-insensitive name collision: ${name}`);
    seen.add(key);
  }
}

function skillFiles(root) {
  const files = new Set();
  function walk(relativeDir) {
    const entries = readdirSync(join(root, relativeDir), { withFileTypes: true });
    checkDirectoryNames(entries.map((entry) => entry.name));
    for (const entry of entries) {
      const path = posix.join(relativeDir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (entry.isFile()) {
        if (lstatSync(join(root, path)).size > maxFileBytes) throw new Error(`catalog file exceeds size limit: ${path}`);
        files.add(path);
      } else {
        throw new Error(`expected a regular file or directory: ${path}`);
      }
    }
  }
  walk("");
  return files;
}

const markdown = new MarkdownIt("commonmark");

// skills add skips metadata.json at every depth and these cache directories.
function includedByDirectInstall(path) {
  const parts = path.split("/");
  return !parts.includes("metadata.json") &&
    !parts.slice(0, -1).some((dir) => [".git", "__pycache__", "__pypackages__"].includes(dir));
}

function checkReferences(text, path, files) {
  function check(raw, base = posix.dirname(path)) {
    if (raw === "" || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(raw)) return;
    const target = raw.split("#")[0];
    const resolved = posix.join(base, target);
    if (!target || /[\\%?]/.test(target) || posix.isAbsolute(target) || !files.has(resolved)) {
      throw new Error(`unresolved local reference in ${path}: ${raw}`);
    }
  }

  const env = {};
  const tokens = markdown.parse(text, env);
  for (const reference of Object.values(env.references ?? {})) check(reference.href);
  for (const block of tokens) {
    for (const token of block.children ?? []) {
      if (token.type === "link_open") check(token.attrGet("href"));
      if (token.type === "image") check(token.attrGet("src"));
      if (token.type === "code_inline" && /^references\/\S+$/.test(token.content)) {
        check(token.content, "");
      }
    }
  }
}

export function checkSkill(skillsDir, name, archived) {
  checkSegment(name);
  const root = join(skillsDir, name);
  const sourceFiles = skillFiles(root);
  const installedFiles = new Set([...sourceFiles].filter((path) =>
    archived.has(`skills/${name}/${path}`) && includedByDirectInstall(path)));
  if (!installedFiles.has("SKILL.md")) throw new Error(`missing skills/${name}/SKILL.md in the installable files`);
  for (const path of sourceFiles) {
    if (!path.toLowerCase().endsWith(".md")) continue;
    let text = readFileSync(join(root, path), "utf8");
    if (path === "SKILL.md") {
      const frontmatter = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
      const metadata = frontmatter && parse(frontmatter[1]);
      if (metadata?.name !== name || typeof metadata.description !== "string" || !metadata.description.trim()) {
        throw new Error(`skills/${name}/SKILL.md frontmatter must declare its matching name and a description`);
      }
      text = text.slice(frontmatter[0].length);
    }
    checkReferences(text, path, installedFiles);
  }
}
