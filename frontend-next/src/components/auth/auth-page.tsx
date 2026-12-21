"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import {
  getCurrentUser,
  requestPasswordReset,
  signInWithEmail,
  signUpWithEmail,
  updatePassword,
} from "@/lib/auth/client";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import styles from "./auth-page.module.css";

type AuthPageMode = "login" | "signup" | "forgot-password" | "reset-password";
type Feedback = { kind: "error" | "success"; message: string } | null;

interface AuthPageProps {
  mode: AuthPageMode;
}

const pageCopy: Record<
  AuthPageMode,
  { eyebrow: string; title: string; description: string }
> = {
  login: {
    eyebrow: "WELCOME BACK",
    title: "Sign in to your account",
    description: "Pick up where you left off and keep your routines moving.",
  },
  signup: {
    eyebrow: "START YOUR JOURNEY",
    title: "Create your account",
    description: "A few minutes today can build habits that last.",
  },
  "forgot-password": {
    eyebrow: "ACCOUNT RECOVERY",
    title: "Reset your password",
    description: "Enter your email and we’ll send you a secure recovery link.",
  },
  "reset-password": {
    eyebrow: "ACCOUNT RECOVERY",
    title: "Choose a new password",
    description: "Use a strong password you have not used before.",
  },
};

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "We couldn’t complete that request. Please try again.";
}

function getPostAuthPath(): string {
  const requestedPath = new URLSearchParams(window.location.search).get("next");
  if (
    !requestedPath ||
    !requestedPath.startsWith("/") ||
    requestedPath.startsWith("//")
  ) {
    return "/";
  }

  const destination = new URL(requestedPath, window.location.origin);
  if (destination.origin !== window.location.origin) return "/";

  return `${destination.pathname}${destination.search}${destination.hash}`;
}

export default function AuthPage({ mode }: AuthPageProps) {
  const router = useRouter();
  const copy = pageCopy[mode];
  const usesPassword = mode !== "forgot-password";
  const isNewPassword = mode === "signup" || mode === "reset-password";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [resetSessionValid, setResetSessionValid] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    const checkAuthentication = async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
          if (active && session?.user && mode !== "reset-password") {
            router.replace(getPostAuthPath());
          }
        });
        unsubscribe = () => subscription.unsubscribe();

        const user = await getCurrentUser();
        if (!active) return;

        if (mode === "reset-password") {
          setResetSessionValid(Boolean(user));
        } else if (user) {
          router.replace(getPostAuthPath());
        }
      } catch (error) {
        if (active) {
          setFeedback({ kind: "error", message: getErrorMessage(error) });
        }
      } finally {
        if (active) setCheckingAuth(false);
      }
    };

    void checkAuthentication();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [mode, router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);
    setCompleted(false);

    if (isNewPassword && password.length < 8) {
      setFeedback({
        kind: "error",
        message: "Use a password with at least 8 characters.",
      });
      return;
    }

    if (isNewPassword && password !== confirmPassword) {
      setFeedback({ kind: "error", message: "The passwords do not match." });
      return;
    }

    setSubmitting(true);

    try {
      if (mode === "login") {
        await signInWithEmail({ email, password });
        router.replace(getPostAuthPath());
        router.refresh();
        return;
      }

      if (mode === "signup") {
        const { session } = await signUpWithEmail({ email, password });
        if (session) {
          router.replace(getPostAuthPath());
          router.refresh();
          return;
        }

        setPassword("");
        setConfirmPassword("");
        setCompleted(true);
        return;
      }

      if (mode === "forgot-password") {
        await requestPasswordReset(email);
        setCompleted(true);
        return;
      }

      await updatePassword(password);
      setPassword("");
      setConfirmPassword("");
      setCompleted(true);
    } catch (error) {
      setFeedback({ kind: "error", message: getErrorMessage(error) });
    } finally {
      setSubmitting(false);
    }
  };

  const renderLoading = () => (
    <div className={styles.loadingState} role="status">
      <span className={styles.spinner} aria-hidden="true" />
      <span>Checking your account…</span>
    </div>
  );

  const renderCompletion = () => {
    const completion =
      mode === "signup"
        ? {
            title: "Check your inbox",
            message:
              "Your account request is ready. Follow the confirmation link in your email to finish signing up.",
            link: "/login",
            linkText: "Return to sign in",
          }
        : mode === "forgot-password"
          ? {
              title: "Check your inbox",
              message:
                "If an account exists for that email, a secure password reset link is on its way.",
              link: "/login",
              linkText: "Return to sign in",
            }
          : {
              title: "Password updated",
              message:
                "Your new password has been saved. You can continue to HabitFlow.",
              link: "/",
              linkText: "Continue to HabitFlow",
            };

    return (
      <div className={styles.completion} role="status">
        <span className={styles.completionIcon} aria-hidden="true">
          ✓
        </span>
        <h2>{completion.title}</h2>
        <p>{completion.message}</p>
        <Link className={styles.primaryButton} href={completion.link}>
          {completion.linkText}
        </Link>
      </div>
    );
  };

  const renderForm = () => (
    <form className={styles.form} onSubmit={handleSubmit}>
      {mode !== "reset-password" && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="auth-email">
            Email address
          </label>
          <input
            autoComplete="email"
            className={styles.input}
            id="auth-email"
            name="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
            type="email"
            value={email}
          />
        </div>
      )}

      {usesPassword && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="auth-password">
            {mode === "reset-password" ? "New password" : "Password"}
          </label>
          <input
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            className={styles.input}
            id="auth-password"
            minLength={isNewPassword ? 8 : undefined}
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            placeholder={
              mode === "login" ? "Enter your password" : "At least 8 characters"
            }
            required
            type="password"
            value={password}
          />
          {isNewPassword && (
            <span className={styles.fieldHint}>
              Use at least 8 characters.
            </span>
          )}
        </div>
      )}

      {isNewPassword && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="auth-confirm-password">
            Confirm password
          </label>
          <input
            autoComplete="new-password"
            className={styles.input}
            id="auth-confirm-password"
            minLength={8}
            name="confirm-password"
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Enter your password again"
            required
            type="password"
            value={confirmPassword}
          />
        </div>
      )}

      {feedback && (
        <p
          className={`${styles.feedback} ${
            feedback.kind === "error" ? styles.error : styles.success
          }`}
          role={feedback.kind === "error" ? "alert" : "status"}
        >
          {feedback.message}
        </p>
      )}

      <button
        className={styles.primaryButton}
        disabled={submitting || checkingAuth}
        type="submit"
      >
        {submitting ? (
          <>
            <span className={styles.buttonSpinner} aria-hidden="true" />
            Please wait…
          </>
        ) : mode === "login" ? (
          "Sign in"
        ) : mode === "signup" ? (
          "Create account"
        ) : mode === "forgot-password" ? (
          "Send reset link"
        ) : (
          "Save new password"
        )}
      </button>
    </form>
  );

  return (
    <main className={styles.authPage}>
      <header className={styles.topbar}>
        <Link aria-label="HabitFlow home" className={styles.brand} href="/">
          <span className={styles.brandMark} aria-hidden="true">
            ✓
          </span>
          <span>
            Habit<span className={styles.brandAccent}>Flow</span>
          </span>
        </Link>
        <Link className={styles.homeLink} href="/">
          Back to home
        </Link>
      </header>

      <div className={styles.layout}>
        <section aria-labelledby="auth-title" className={styles.formColumn}>
          <div className={styles.card}>
            <div className={styles.eyebrow}>
              <span className={styles.eyebrowDot} aria-hidden="true" />
              {copy.eyebrow}
            </div>
            <h1 className={styles.title} id="auth-title">
              {copy.title}
            </h1>
            <p className={styles.description}>{copy.description}</p>

            {checkingAuth ? (
              renderLoading()
            ) : mode === "reset-password" && !resetSessionValid ? (
              <div className={styles.expired} role="alert">
                <strong>
                  {feedback?.kind === "error"
                    ? "We couldn’t verify your reset link."
                    : "This reset link is unavailable."}
                </strong>
                <p>
                  {feedback?.kind === "error"
                    ? feedback.message
                    : "It may have expired, or it may already have been used. Request a new link to continue."}
                </p>
                <Link
                  className={styles.primaryButton}
                  href="/forgot-password"
                >
                  Request a new link
                </Link>
              </div>
            ) : completed ? (
              renderCompletion()
            ) : (
              <>
                {renderForm()}
                <div className={styles.formFooter}>
                  {mode === "login" && (
                    <Link
                      className={styles.textLink}
                      href="/forgot-password"
                    >
                      Forgot password?
                    </Link>
                  )}
                  {mode === "signup" && (
                    <p>
                      Already have an account?{" "}
                      <Link className={styles.textLink} href="/login">
                        Sign in
                      </Link>
                    </p>
                  )}
                  {mode === "login" && (
                    <p>
                      New to HabitFlow?{" "}
                      <Link className={styles.textLink} href="/signup">
                        Create an account
                      </Link>
                    </p>
                  )}
                  {mode === "forgot-password" && (
                    <p>
                      Remembered your password?{" "}
                      <Link className={styles.textLink} href="/login">
                        Sign in
                      </Link>
                    </p>
                  )}
                  {mode === "reset-password" && (
                    <p>
                      Need a different link?{" "}
                      <Link className={styles.textLink} href="/forgot-password">
                        Start recovery again
                      </Link>
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
          <p className={styles.trustNote}>
            Your account is protected with Supabase Authentication.
          </p>
        </section>

        <aside className={styles.visualPanel}>
          <div className={styles.visualGlow} aria-hidden="true" />
          <div className={styles.visualContent}>
            <span className={styles.visualEyebrow}>SMALL STEPS. BIG CHANGES.</span>
            <h2 className={styles.visualTitle}>
              Make consistency
              <br />
              your superpower.
            </h2>
            <p className={styles.visualDescription}>
              Build a routine that feels achievable, celebrate your progress,
              and keep showing up for yourself.
            </p>
            <ul className={styles.benefits}>
              <li>
                <span aria-hidden="true">✓</span>
                Your habits, organized in one place
              </li>
              <li>
                <span aria-hidden="true">✓</span>
                A clear view of your growing streaks
              </li>
              <li>
                <span aria-hidden="true">✓</span>
                Progress built one day at a time
              </li>
            </ul>
            <div className={styles.visualQuote}>
              <span aria-hidden="true">“</span>
              <p>Every small step is a promise you keep to yourself.</p>
            </div>
          </div>
          <span className={styles.visualFooter}>BUILD BETTER, EVERY DAY</span>
        </aside>
      </div>

      <footer className={styles.footer}>
        © {new Date().getFullYear()} HabitFlow
        <span aria-hidden="true">·</span>
        A little progress adds up.
      </footer>
    </main>
  );
}
