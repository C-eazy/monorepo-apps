import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tsxLoader = pathToFileURL(join(root, "node_modules/tsx/dist/loader.mjs")).href;
const mastraCli = join(root, "node_modules/mastra/dist/index.js");
const nodeOptions = [process.env.NODE_OPTIONS, `--import ${tsxLoader}`].filter(Boolean).join(" ");

const child = spawn(process.execPath, ["--import", tsxLoader, mastraCli, "dev"], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_OPTIONS: nodeOptions,
  },
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
