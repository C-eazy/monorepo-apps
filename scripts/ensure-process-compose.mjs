import { createWriteStream, existsSync, mkdirSync } from "node:fs";
import { chmod } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const version = "v1.130.0";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const toolsDir = join(root, ".tools");
const isWindows = process.platform === "win32";
const binaryName = isWindows ? "process-compose.exe" : "process-compose";
const binaryPath = join(toolsDir, binaryName);

function assetName() {
  const arch = process.arch === "arm64" ? "arm64" : "amd64";
  if (process.platform === "win32") {
    return `process-compose_windows_${arch}.zip`;
  }
  if (process.platform === "darwin") {
    return `process-compose_darwin_${arch}.tar.gz`;
  }
  return `process-compose_linux_${arch}.tar.gz`;
}

async function download(url, dest) {
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(`下载失败：${url} (${response.status})`);
  }
  await pipeline(response.body, createWriteStream(dest));
}

export async function ensureProcessCompose() {
  if (existsSync(binaryPath)) {
    return binaryPath;
  }

  mkdirSync(toolsDir, { recursive: true });
  const asset = assetName();
  const archivePath = join(toolsDir, asset);
  const url = `https://github.com/F1bonacc1/process-compose/releases/download/${version}/${asset}`;
  console.log(`正在下载 process-compose ${version}...`);
  await download(url, archivePath);

  if (asset.endsWith(".zip")) {
    execFileSync("powershell", ["-NoProfile", "-Command", `Expand-Archive -Force -Path '${archivePath}' -DestinationPath '${toolsDir}'`], {
      stdio: "inherit",
    });
  } else {
    execFileSync("tar", ["-xzf", archivePath, "-C", toolsDir], { stdio: "inherit" });
  }

  if (!existsSync(binaryPath)) {
    throw new Error("解压后没有找到 process-compose");
  }
  if (!isWindows) {
    await chmod(binaryPath, 0o755);
  }
  return binaryPath;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const path = await ensureProcessCompose();
  console.log(path);
}
