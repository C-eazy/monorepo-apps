import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function run(command, args) {
  const bin = process.platform === "win32" && command === "pnpm" ? "pnpm.cmd" : command;
  const result = spawnSync(bin, args, {
    cwd: root,
    stdio: "inherit",
    shell: false,
    env: { ...process.env, MSYS_NO_PATHCONV: "1" },
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function writeProdPackage(appDir) {
  const pkg = JSON.parse(readFileSync(join(root, appDir, "package.json"), "utf8"));
  pkg.dependencies = Object.fromEntries(
    Object.entries(pkg.dependencies ?? {}).filter(([name]) => !name.startsWith("@ai-admin/")),
  );
  pkg.devDependencies = {};
  const outDir = join(root, ".deploy", appDir);
  mkdirSync(outDir, { recursive: true });
  const outFile = join(outDir, "package.json");
  writeFileSync(outFile, JSON.stringify(pkg, null, 2));
  return outFile;
}

function seedNest(volume, appDir) {
  const pkgFile = writeProdPackage(appDir);
  run("docker", ["volume", "create", volume]);
  spawnSync("docker", ["rm", "-f", "ai-admin-seed"], { stdio: "ignore" });
  run("docker", [
    "run",
    "-d",
    "--name",
    "ai-admin-seed",
    "--dns",
    "8.8.8.8",
    "--dns",
    "223.5.5.5",
    "-v",
    `${volume}:/out`,
    "-w",
    "/out",
    "node:22-alpine",
    "sleep",
    "3600",
  ]);
  run("docker", ["exec", "ai-admin-seed", "sh", "-c", "rm -rf /out/node_modules /out/dist /out/package.json /out/package-lock.json"]);
  run("docker", ["cp", pkgFile, "ai-admin-seed:/out/package.json"]);
  run("docker", ["exec", "ai-admin-seed", "npm", "install", "--omit=dev", "--no-fund", "--no-audit"]);
  run("docker", ["exec", "ai-admin-seed", "mkdir", "-p", "/out/dist"]);
  run("docker", ["cp", `${appDir}/dist/.`, "ai-admin-seed:/out/dist"]);
  run("docker", ["rm", "-f", "ai-admin-seed"]);
}

function seedWeb(volume, distDir) {
  run("docker", ["volume", "create", volume]);
  spawnSync("docker", ["rm", "-f", "ai-admin-seed"], { stdio: "ignore" });
  run("docker", ["run", "-d", "--name", "ai-admin-seed", "-v", `${volume}:/out`, "node:22-alpine", "sleep", "3600"]);
  run("docker", ["exec", "ai-admin-seed", "sh", "-c", "rm -rf /out/*"]);
  run("docker", ["cp", `${distDir}/.`, "ai-admin-seed:/out"]);
  run("docker", ["rm", "-f", "ai-admin-seed"]);
}

run("docker", ["compose", "up", "-d"]);

for (const app of ["permission-api", "client-permission-api", "page-api", "admin-api"]) {
  run("pnpm", ["--dir", `apps/${app}`, "db:migrate"]);
}

for (const app of ["permission-api", "page-api", "client-permission-api", "admin-api"]) {
  run("pnpm", ["--dir", `apps/${app}`, "build"]);
}
run("pnpm", ["--dir", "apps/studio", "build"]);
run("pnpm", ["--dir", "apps/admin-web", "build"]);

seedNest("ai-admin-deploy-permission-api", "apps/permission-api");
seedNest("ai-admin-deploy-page-api", "apps/page-api");
seedNest("ai-admin-deploy-client-permission-api", "apps/client-permission-api");
seedNest("ai-admin-deploy-admin-api", "apps/admin-api");
seedWeb("ai-admin-deploy-studio", "apps/studio/dist");
seedWeb("ai-admin-deploy-admin-web", "apps/admin-web/dist");

run("docker", ["compose", "--profile", "apps", "up", "-d"]);
