type ApiResult<T> = {
  code: number;
  msg: string;
  data: T;
  requestId: string;
  requestTime: string;
};

let redirecting = false;

/** 会话失效时回到 Keycloak 登录，登录后回到当前页面。 */
export function redirectToLogin() {
  if (redirecting) {
    return;
  }
  redirecting = true;
  const returnTo = `${window.location.pathname}${window.location.search}`;
  window.location.assign(`/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
}

export async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  if (response.status === 401) {
    redirectToLogin();
  }
  let result: ApiResult<T>;
  try {
    result = (await response.json()) as ApiResult<T>;
  } catch {
    throw new Error(`请求失败（${response.status}）`);
  }
  if (!response.ok || result.code !== 0) {
    throw new Error(result.msg || `请求失败（${response.status}）`);
  }
  return result.data;
}
