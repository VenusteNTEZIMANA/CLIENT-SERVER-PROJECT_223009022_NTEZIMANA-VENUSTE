function getApiBaseUrl(): string {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  if (!apiUrl) {
    throw new Error("Django API URL is not configured.");
  }
  return apiUrl;
}

function getBackendError(payload: unknown): string {
  if (typeof payload !== "object" || payload === null) {
    return "Backend authentication failed.";
  }

  const result = payload as Record<string, unknown>;
  for (const key of ["detail", "message"]) {
    const value = result[key];
    if (typeof value === "string" && value.trim()) return value;
    if (Array.isArray(value) && typeof value[0] === "string") {
      return value[0];
    }
  }

  return "Backend authentication failed.";
}

export async function verifyDjangoAccessToken(
  accessToken: string,
): Promise<void> {
  const response = await fetch(`${getApiBaseUrl()}/api/auth/me/`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
  });
  const payload: unknown = await response.json().catch(() => null);
  const isAuthenticated =
    typeof payload === "object" &&
    payload !== null &&
    (payload as Record<string, unknown>).authenticated === true;

  if (!response.ok || !isAuthenticated) {
    throw new Error(getBackendError(payload));
  }
}
