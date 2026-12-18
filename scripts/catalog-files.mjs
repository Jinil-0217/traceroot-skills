import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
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

// Document paths are relative to the containing file. Backticked references/ paths
// are the skill-root shorthand used in the installed recipes.
function checkReferences(text, path, files) {
  let fence = "";
  for (const line of text.split(/\r?\n/)) {
    const delimiter = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (delimiter && !delimiter[2].trim() && delimiter[1].startsWith(fence)) fence = "";
      continue;
    }
    if (delimiter) {
      fence = delimiter[1];
      continue;
    }
    function check(raw, base) {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(raw)) return;
      const target = raw.split("#")[0];
      const resolved = posix.join(base, target);
      if (!target || /[\\%?]/.test(target) || posix.isAbsolute(target) || !files.has(resolved)) {
        throw new Error(`unresolved local reference in ${path}: ${raw}`);
      }
    }
    for (const match of line.matchAll(/`(references\/[^`\s]+)`/g)) check(match[1], "");
    const prose = line.replace(/`+([^`]*?)`+/g, "");
    for (const match of prose.matchAll(/\]\(\s*(?:<([^>]+)>|([^\s)]+))/g)) {
      check(match[1] ?? match[2], posix.dirname(path));
    }
    const definition = /^ {0,3}\[[^\]]+\]:\s*(?:<([^>]+)>|(\S+))/.exec(prose);
    if (definition) check(definition[1] ?? definition[2], posix.dirname(path));
  }
}

export function checkSkill(skillsDir, name) {
  checkSegment(name);
  const root = join(skillsDir, name);
  const files = skillFiles(root);
  if (!files.has("SKILL.md")) throw new Error(`missing skills/${name}/SKILL.md`);
  for (const path of files) {
    if (!path.toLowerCase().endsWith(".md")) continue;
    const text = readFileSync(join(root, path), "utf8");
    if (path === "SKILL.md") {
      const frontmatter = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
      const metadata = frontmatter && parse(frontmatter[1]);
      if (metadata?.name !== name || typeof metadata.description !== "string" || !metadata.description.trim()) {
        throw new Error(`skills/${name}/SKILL.md frontmatter must declare its matching name and a description`);
      }
    }
    checkReferences(text, path, files);
  }
}
