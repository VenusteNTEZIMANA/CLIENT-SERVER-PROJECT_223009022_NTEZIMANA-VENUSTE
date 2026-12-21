import assert from "node:assert/strict";
import { test } from "node:test";

import { getSafeAuthErrorMessage } from "./error-messages.ts";

function providerError(message, code, status = 400, name = "AuthApiError") {
  const error = new Error(message);
  error.name = name;
  error.code = code;
  error.status = status;
  return error;
}

test("maps invalid credentials without showing the provider message", () => {
  const rawMessage = "private provider detail: invalid login credentials";
  const result = getSafeAuthErrorMessage(
    providerError(rawMessage, "invalid_credentials"),
  );

  assert.equal(result, "Email or password is incorrect.");
  assert.equal(result.includes(rawMessage), false);
});

test("does not confirm whether a signup email is already registered", () => {
  const rawMessage = "User already registered for someone@example.com";
  const result = getSafeAuthErrorMessage(
    providerError(rawMessage, "user_already_exists"),
  );

  assert.match(result, /Try signing in or resetting your password/);
  assert.equal(result.includes(rawMessage), false);
  assert.equal(result.includes("someone@example.com"), false);
});

test("maps weak-password errors to safe guidance", () => {
  assert.equal(
    getSafeAuthErrorMessage(
      providerError("Password rejected by provider", "weak_password"),
    ),
    "Choose a stronger password and try again.",
  );
});

test("maps rate limits and transient network errors", () => {
  assert.match(
    getSafeAuthErrorMessage(
      providerError(
        "provider-specific throttle detail",
        "over_request_rate_limit",
        429,
      ),
    ),
    /wait a few minutes/,
  );

  assert.match(
    getSafeAuthErrorMessage(
      providerError(
        "provider-specific network detail",
        undefined,
        503,
        "AuthRetryableFetchError",
      ),
    ),
    /Check your connection/,
  );
});

test("unknown provider details are replaced with a generic message", () => {
  const rawMessage = "token=do-not-display; internal server trace";
  const result = getSafeAuthErrorMessage(
    providerError(rawMessage, "unrecognized_provider_error"),
  );

  assert.equal(
    result,
    "We couldn’t complete that authentication request. Please try again.",
  );
  assert.equal(result.includes(rawMessage), false);
  assert.equal(result.includes("do-not-display"), false);
});
