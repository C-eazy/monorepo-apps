import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const apps = ["admin-api", "page-api", "permission-api", "client-permission-api"];
const root = join(import.meta.dirname, "../../../..");
const missing = [];

for (const app of apps) {
  const dir = join(root, "apps", app, "drizzle");
  let files = [];
  try {
    files = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();
  } catch {
    missing.push(`${app}: 找不到 drizzle 目录`);
    continue;
  }

  const tables = new Map();
  const tableComments = new Set();
  const columnComments = new Set();

  for (const file of files) {
    const sql = readFileSync(join(dir, file), "utf8");
    for (const match of sql.matchAll(/CREATE TABLE "([^"]+)"\."([^"]+)" \(([\s\S]*?)\);/g)) {
      const key = `${match[1]}.${match[2]}`;
      const columns = [...match[3].matchAll(/^\s*"([^"]+)"/gm)].map((item) => item[1]);
      tables.set(key, { file, columns: new Set(columns) });
    }
    for (const match of sql.matchAll(/ALTER TABLE "([^"]+)"\."([^"]+)" ADD COLUMN "([^"]+)"/g)) {
      const key = `${match[1]}.${match[2]}`;
      const current = tables.get(key) ?? { file, columns: new Set() };
      current.columns.add(match[3]);
      tables.set(key, current);
    }
    for (const match of sql.matchAll(/COMMENT ON TABLE "([^"]+)"\."([^"]+)" IS '([^']*)'/g)) {
      if (match[3].trim()) {
        tableComments.add(`${match[1]}.${match[2]}`);
      }
    }
    for (const match of sql.matchAll(/COMMENT ON COLUMN "([^"]+)"\."([^"]+)"\."([^"]+)" IS '([^']*)'/g)) {
      if (match[4].trim()) {
        columnComments.add(`${match[1]}.${match[2]}.${match[3]}`);
      }
    }
  }

  for (const [table, info] of tables) {
    if (!tableComments.has(table)) {
      missing.push(`${app} ${info.file}: 缺少表注释 ${table}`);
    }
    for (const column of info.columns) {
      if (!columnComments.has(`${table}.${column}`)) {
        missing.push(`${app} ${info.file}: 缺少字段注释 ${table}.${column}`);
      }
    }
  }
}

if (missing.length > 0) {
  console.error(missing.join("\n"));
  process.exit(1);
}

console.log("OK");
