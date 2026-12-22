const timeoutMs = 2000;

export type HealthCheck = {
  status: "ok" | "error";
  message?: string;
};

export async function check(name: string, task: () => Promise<void>): Promise<HealthCheck> {
  try {
    await task();
    return { status: "ok" };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : `${name} 不可用`,
    };
  }
}

export async function checkHttp(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) {
    throw new Error(`返回 ${response.status}`);
  }
}

export function isHealthy(checks: Record<string, HealthCheck>) {
  return Object.values(checks).every((item) => item.status === "ok");
}
