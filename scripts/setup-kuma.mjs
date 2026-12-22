import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const baseUrl = process.env.KUMA_URL ?? "http://127.0.0.1:3001";
const username = process.env.KUMA_USERNAME ?? "admin";
const password = process.env.KUMA_PASSWORD ?? "adminadmin1";

const monitors = [
  { name: "PostgreSQL", type: "port", hostname: "host.docker.internal", port: 5432 },
  { name: "Keycloak", type: "http", url: "http://host.docker.internal:8080/realms/ai-admin" },
  { name: "permission-api", type: "http", url: "http://host.docker.internal:4400/health" },
  { name: "page-api", type: "http", url: "http://host.docker.internal:4300/health" },
  { name: "client-permission-api", type: "http", url: "http://host.docker.internal:4500/health" },
  { name: "admin-api", type: "http", url: "http://host.docker.internal:4600/health" },
  { name: "agent-api", type: "http", url: "http://host.docker.internal:4111" },
  { name: "studio", type: "http", url: "http://host.docker.internal:5174" },
  { name: "admin-web", type: "http", url: "http://host.docker.internal:5173" },
  { name: "Grafana", type: "http", url: "http://grafana:3000" },
  { name: "Dozzle", type: "http", url: "http://dozzle:8080" },
];

async function waitForKuma() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok || response.status === 302) {
        return;
      }
    } catch {
      // 容器还在启动
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("Uptime Kuma 没有在 3001 端口起来");
}

function loadSocketIo() {
  try {
    return require("socket.io-client");
  } catch {
    throw new Error("缺少 socket.io-client，请先在仓库根目录执行 pnpm install");
  }
}

function connect() {
  const { io } = loadSocketIo();
  return io(baseUrl, {
    transports: ["websocket"],
    timeout: 8000,
  });
}

function emit(socket, event, ...payload) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${event} 超时`)), 8000);
    socket.emit(event, ...payload, (result) => {
      clearTimeout(timer);
      resolve(result);
    });
  });
}

function waitEvent(socket, event) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`等待 ${event} 超时`)), 8000);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

await waitForKuma();
const socket = connect();

await new Promise((resolve, reject) => {
  socket.on("connect", resolve);
  socket.on("connect_error", reject);
});

const needSetup = await emit(socket, "needSetup");
if (needSetup) {
  const setup = await emit(socket, "setup", username, password);
  if (setup?.ok === false) {
    throw new Error(setup.msg ?? "Uptime Kuma 初始化失败");
  }
}

const login = await emit(socket, "login", { username, password, token: "" });
if (login?.ok === false) {
  throw new Error(login.msg ?? "Uptime Kuma 登录失败。如果已经改过密码，请设置 KUMA_USERNAME 和 KUMA_PASSWORD");
}

socket.emit("getMonitorList");
const list = (await waitEvent(socket, "monitorList")) ?? {};

for (const monitor of monitors) {
  const payload = {
    type: monitor.type,
    name: monitor.name,
    interval: 20,
    retryInterval: 20,
    maxretries: 2,
    timeout: 10,
    accepted_statuscodes: ["200-299"],
    method: "GET",
    ignoreTls: true,
    upsideDown: false,
    expiryNotification: false,
    ...(monitor.type === "http"
      ? { url: monitor.url }
      : { hostname: monitor.hostname, port: monitor.port }),
  };
  const current = Object.values(list).find((item) => item.name === monitor.name);
  if (current) {
    const changed = monitor.type === "http" ? current.url !== monitor.url : Number(current.port) !== monitor.port;
    if (!changed) {
      continue;
    }
    const result = await emit(socket, "editMonitor", { ...current, ...payload, id: current.id });
    if (result?.ok === false) {
      throw new Error(`${monitor.name} 更新失败：${result.msg}`);
    }
    console.log(`已更新监控：${monitor.name}`);
    continue;
  }
  const result = await emit(socket, "add", payload);
  if (result?.ok === false) {
    throw new Error(`${monitor.name} 添加失败：${result.msg}`);
  }
  console.log(`已添加监控：${monitor.name}`);
}

socket.close();
console.log(`Uptime Kuma 已就绪：${baseUrl}  账号 ${username}`);
