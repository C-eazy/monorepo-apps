import { spawn, spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureProcessCompose } from "./ensure-process-compose.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const headless = args.includes("--headless");
const all = args.includes("--all");
const namespaces = all ? ["studio", "admin", "agent", "tools"] : ["studio", "admin", "agent"];

mkdirSync(join(root, "logs"), { recursive: true });

const compose = spawnSync("docker", ["compose", "up", "-d"], {
  cwd: root,
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (compose.status !== 0) {
  process.exit(compose.status ?? 1);
}

const setup = spawnSync(process.execPath, [join(root, "scripts/setup-kuma.mjs")], {
  cwd: root,
  stdio: "inherit",
});
if (setup.status !== 0) {
  console.warn("Uptime Kuma 监控项还没配好，可以稍后执行 pnpm ops:kuma");
}

const binary = await ensureProcessCompose();
// process-compose 默认占用 8080，会抢走本机 Keycloak。
const pcArgs = ["up", "-f", "process-compose.yaml", "--port", "18080"];
if (headless) {
  pcArgs.push("-t=false");
}
for (const namespace of namespaces) {
  pcArgs.push("-n", namespace);
}

const child = spawn(binary, pcArgs, {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
