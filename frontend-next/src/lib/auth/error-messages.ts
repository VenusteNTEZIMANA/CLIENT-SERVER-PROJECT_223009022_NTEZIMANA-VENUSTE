interface AuthErrorDetails {
  code?: unknown;
  message?: unknown;
  name?: unknown;
  status?: unknown;
}

const GENERIC_AUTH_ERROR =
  "We couldn’t complete that authentication request. Please try again.";
const RATE_LIMIT_ERROR =
  "Too many attempts. Please wait a few minutes before trying again.";
const NETWORK_ERROR =
  "We couldn’t reach the authentication service. Check your connection and try again.";
const INVALID_CREDENTIALS_ERROR = "Email or password is incorrect.";
const EXISTING_ACCOUNT_ERROR =
  "We couldn’t create an account with those details. Try signing in or resetting your password.";
const WEAK_PASSWORD_ERROR = "Choose a stronger password and try again.";

const rateLimitCodes = new Set([
  "over_request_rate_limit",
  "over_email_send_rate_limit",
  "over_sms_send_rate_limit",
  "email_rate_limit_exceeded",
]);

export function getSafeAuthErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return GENERIC_AUTH_ERROR;

  const details = error as Error & AuthErrorDetails;
  const code =
    typeof details.code === "string" ? details.code.toLowerCase() : "";
  const name = typeof details.name === "string" ? details.name : "";
  const status = typeof details.status === "number" ? details.status : 0;
  const message = error.message.toLowerCase();

  if (
    status === 429 ||
    rateLimitCodes.has(code) ||
    message.includes("rate limit") ||
    message.includes("too many requests")
  ) {
    return RATE_LIMIT_ERROR;
  }

  if (
    code === "invalid_credentials" ||
    message.includes("invalid login credentials") ||
    message === "invalid credentials"
  ) {
    return INVALID_CREDENTIALS_ERROR;
  }

  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return "Please confirm your email before signing in. Check your inbox for the confirmation link.";
  }

  if (
    code === "email_exists" ||
    code === "user_already_exists" ||
    message.includes("user already registered")
  ) {
    return EXISTING_ACCOUNT_ERROR;
  }

  if (
    code === "weak_password" ||
    name === "AuthWeakPasswordError" ||
    message.includes("weak password")
  ) {
    return WEAK_PASSWORD_ERROR;
  }

  if (
    name === "AuthRetryableFetchError" ||
    name === "TypeError" ||
    status >= 500 ||
    message === "failed to fetch" ||
    message.includes("network error")
  ) {
    return NETWORK_ERROR;
  }

  if (code === "email_address_invalid") {
    return "Enter a valid email address and try again.";
  }

  if (code === "signup_disabled") {
    return "New account creation is temporarily unavailable. Please try again later.";
  }

  if (name === "AuthSessionMissingError" || code === "session_expired") {
    return "Your session has expired. Please sign in again.";
  }

  if (message.startsWith("we couldn’t send a password reset email")) {
    return "We couldn’t send a password reset email. Please try again.";
  }

  if (message.startsWith("we couldn’t update your password")) {
    return "We couldn’t update your password. Your recovery link may have expired; request a new one and try again.";
  }

  if (
    message.startsWith("supabase is not configured") ||
    message === "django api url is not configured."
  ) {
    return "Authentication setup is incomplete. Please try again later.";
  }

  if (
    message.includes("invalid or expired supabase access token") ||
    message.includes("backend authentication failed")
  ) {
    return "We couldn’t verify your account. Please try again later.";
  }

  return GENERIC_AUTH_ERROR;
}
