"use client";

import { getAccessToken } from "@/lib/auth/client";

export async function authenticatedApiFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const accessToken = await getAccessToken();

  if (!accessToken) {
    throw new Error("Authentication is required to call the Django API.");
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);

  return fetch(input, { ...init, headers });
}
