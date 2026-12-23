export type ApiPreviewResult = {
  ok: boolean;
  status: number;
  statusText: string;
  durationMs: number;
  method: string;
  url: string;
  body: unknown;
  text: string;
};

function cleanQuery(query: Record<string, unknown>) {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value == null || value === "") {
      continue;
    }
    next[key] = value;
  }
  return next;
}

export async function previewApi(
  source: { url: string; method?: string },
  query: Record<string, unknown> = {},
): Promise<ApiPreviewResult> {
  const url = source.url.trim();
  if (!url) {
    throw new Error("请填写接口地址");
  }
  const method = source.method === "POST" ? "POST" : "GET";
  const params = cleanQuery(query);
  let requestUrl = url;
  let body: string | undefined;
  if (method === "GET") {
    const target = new URL(url, window.location.origin);
    for (const [key, value] of Object.entries(params)) {
      target.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    requestUrl = `${target.pathname}${target.search}`;
  } else {
    body = JSON.stringify(params);
  }

  const started = performance.now();
  let response: Response;
  try {
    response = await fetch(requestUrl, {
      method,
      headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
      body,
    });
  } catch {
    throw new Error("请求失败，请检查地址或跨域设置");
  }
  const durationMs = Math.round(performance.now() - started);
  const text = await response.text();
  let parsed: unknown = text;
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      parsed = text;
    }
  } else {
    parsed = null;
  }
  return {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    durationMs,
    method,
    url: requestUrl,
    body: parsed,
    text: typeof parsed === "string" ? parsed : JSON.stringify(parsed, null, 2),
  };
}
