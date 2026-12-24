import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "../../../..");
const apps = ["admin-api", "page-api", "permission-api", "client-permission-api"];
const allowed = new Set(["backchannel-logout"]);
const routePattern =
  /@(?:Controller|Get|Post|Put|Patch|Delete|All)\(\s*(?:\[\s*)?["'`]([^"'`]*)["'`]/g;
const bad = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      walk(path);
      continue;
    }
    if (!name.endsWith(".ts")) {
      continue;
    }
    const source = readFileSync(path, "utf8");
    for (const match of source.matchAll(routePattern)) {
      for (const segment of match[1].split("/").filter(Boolean)) {
        if (segment.startsWith(":") || segment.startsWith("*") || allowed.has(segment)) {
          continue;
        }
        if (segment.includes("-")) {
          bad.push(`${path.replace(root + "\\", "").replace(root + "/", "")}: ${match[1]}`);
        }
      }
    }
  }
}

for (const app of apps) {
  walk(join(root, "apps", app, "src"));
}

if (bad.length > 0) {
  console.error("接口路径名要使用驼峰：");
  for (const item of [...new Set(bad)]) {
    console.error(`- ${item}`);
  }
  process.exit(1);
}

console.log("OK");
