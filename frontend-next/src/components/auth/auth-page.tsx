"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  getCurrentUser,
  requestPasswordReset,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  updatePassword,
} from "@/lib/auth/client";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import styles from "./auth-page.module.css";

export type AuthPageMode =
  | "login"
  | "signup"
  | "forgot-password"
  | "reset-password";
export type ModalAuthMode = Exclude<AuthPageMode, "reset-password">;
type AuthPagePresentation = "page" | "modal";
type Feedback = { kind: "error" | "success"; message: string } | null;

interface AuthPageProps {
  mode: AuthPageMode;
  presentation?: AuthPagePresentation;
  onClose?: () => void;
  onModeChange?: (mode: ModalAuthMode) => void;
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

const modalCopy: Record<AuthPageMode, { title: string; description: string }> = {
  login: {
    title: "Welcome Back",
    description: "Sign in and continue building better habits.",
  },
  signup: {
    title: "Create Account",
    description: "Start your journey towards a better you.",
  },
  "forgot-password": {
    title: "Forgot Password?",
    description:
      "Enter your registered email address. We will send you a password reset link.",
  },
  "reset-password": {
    title: "Create New Password",
    description: "Create a new secure password for your account.",
  },
};

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "We couldn’t complete that request. Please try again.";
}

function getPostAuthPath(fallback = "/"): string {
  const requestedPath = new URLSearchParams(window.location.search).get("next");
  if (
    !requestedPath ||
    !requestedPath.startsWith("/") ||
    requestedPath.startsWith("//")
  ) {
    return fallback;
  }

  const destination = new URL(requestedPath, window.location.origin);
  if (destination.origin !== window.location.origin) return fallback;

  return `${destination.pathname}${destination.search}${destination.hash}`;
}

export default function AuthPage({
  mode,
  presentation = "page",
  onClose,
  onModeChange,
}: AuthPageProps) {
  const router = useRouter();
  const isModal = presentation === "modal";
  const copy = isModal ? modalCopy[mode] : pageCopy[mode];
  const usesPassword = mode !== "forgot-password";
  const isNewPassword = mode === "signup" || mode === "reset-password";

  const dialogRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const submittingRef = useRef(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [resetSessionValid, setResetSessionValid] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    submittingRef.current = submitting;
  }, [submitting]);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    const checkAuthentication = async () => {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        if (
          mode === "reset-password" &&
          (searchParams.has("recovery_error") ||
            searchParams.get("recovery") !== "1")
        ) {
          setResetSessionValid(false);
          setFeedback({
            kind: "error",
            message:
              "This password reset link is invalid or expired. Request a new reset link to continue.",
          });
          return;
        }
        if (
          mode === "login" &&
          searchParams.get("callback_error") === "confirmation"
        ) {
          setFeedback({
            kind: "error",
            message:
              "We couldn’t verify that email link. Request a new link or sign in again.",
          });
          return;
        }
        if (
          mode === "login" &&
          searchParams.get("password_reset") === "success"
        ) {
          setFeedback({
            kind: "success",
            message:
              "Password changed successfully! Please login with your new password.",
          });
          return;
        }

        const supabase = createSupabaseBrowserClient();
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
          if (
            active &&
            session?.user &&
            mode !== "reset-password" &&
            !submittingRef.current
          ) {
            router.replace(getPostAuthPath(isModal ? "/dashboard" : "/"));
          }
        });
        unsubscribe = () => subscription.unsubscribe();

        const user = await getCurrentUser();
        if (!active) return;

        if (mode === "reset-password") {
          setResetSessionValid(Boolean(user));
        } else if (user) {
          router.replace(getPostAuthPath(isModal ? "/dashboard" : "/"));
        }
      } catch (error) {
        if (active) {
          setFeedback({
            kind: "error",
            message:
              mode === "reset-password"
                ? "We couldn’t verify your recovery session. Request a new reset link and try again."
                : getErrorMessage(error),
          });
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
  }, [isModal, mode, router]);

  function changeModalMode(nextMode: ModalAuthMode) {
    setPassword("");
    setConfirmPassword("");
    setCompleted(false);
    setFeedback(null);
    setResetSessionValid(false);
    onModeChange?.(nextMode);
    window.requestAnimationFrame(() => {
      dialogRef.current?.querySelector<HTMLInputElement>("input")?.focus();
    });
  }

  useEffect(() => {
    if (!isModal) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleDialogKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!submittingRef.current) onCloseRef.current?.();
        return;
      }

      if (event.key !== "Tab") return;
      const focusableElements = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.getAttribute("aria-hidden") !== "true");

      if (focusableElements.length === 0) {
        event.preventDefault();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;

      if (!dialogRef.current?.contains(activeElement)) {
        event.preventDefault();
        firstElement.focus();
      } else if (event.shiftKey && activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    document.addEventListener("keydown", handleDialogKeyDown);

    return () => {
      document.removeEventListener("keydown", handleDialogKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isModal]);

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
        router.replace(getPostAuthPath(isModal ? "/dashboard" : "/"));
        router.refresh();
        return;
      }

      if (mode === "signup") {
        const { session } = await signUpWithEmail({ email, password });
        if (session) {
          router.replace(getPostAuthPath(isModal ? "/dashboard" : "/"));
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
      try {
        await signOut();
        router.replace("/?auth=login&password_reset=success");
        router.refresh();
      } catch {
        setFeedback({
          kind: "error",
          message:
            "Your password was updated, but we couldn’t end the recovery session. Please close this page and sign in again.",
        });
      }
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
              message: "Your password was changed. Sign in with your new password.",
              link: "/?auth=login",
              linkText: "Return to sign in",
            };

    return (
      <div className={styles.completion} role="status">
        <span className={styles.completionIcon} aria-hidden="true">
          ✓
        </span>
        <h2>{completion.title}</h2>
        <p>{completion.message}</p>
        {feedback?.kind === "error" && (
          <p className={styles.error} role="alert">
            {feedback.message}
          </p>
        )}
        {isModal && mode !== "reset-password" ? (
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => changeModalMode("login")}
          >
            {completion.linkText}
          </button>
        ) : (
          <Link className={styles.primaryButton} href={completion.link}>
            {completion.linkText}
          </Link>
        )}
      </div>
    );
  };

  const renderForm = () => (
    <form
      className={`${styles.form} ${isModal ? styles.modalForm : ""}`}
      onSubmit={handleSubmit}
    >
      {mode !== "reset-password" && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="auth-email">
            {isModal ? "Email Address" : "Email address"}
          </label>
          <input
            autoComplete="email"
            className={styles.input}
            id="auth-email"
            name="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder={
              isModal && mode === "forgot-password"
                ? "Enter your registered email"
                : "you@example.com"
            }
            required
            type="email"
            value={email}
          />
        </div>
      )}

      {usesPassword && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="auth-password">
            {mode === "reset-password"
              ? "New Password"
              : "Password"}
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
            {mode === "reset-password"
              ? "Confirm New Password"
              : "Confirm password"}
          </label>
          <input
            autoComplete="new-password"
            className={styles.input}
            id="auth-confirm-password"
            minLength={8}
            name="confirm-password"
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder={
              mode === "reset-password"
                ? "Confirm new password"
                : "Enter your password again"
            }
            required
            type="password"
            value={confirmPassword}
          />
        </div>
      )}

      {isModal && mode === "login" && (
        <div className={styles.modalForgotLink}>
          <button
            type="button"
            onClick={() => changeModalMode("forgot-password")}
            disabled={submitting}
          >
            Forgot Password?
          </button>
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
            {isModal && mode === "forgot-password"
              ? "Sending..."
              : isModal
                ? "Please wait..."
                : "Please wait…"}
          </>
        ) : isModal && mode === "login" ? (
          "Login to Account"
        ) : isModal && mode === "signup" ? (
          "Create My Account"
        ) : isModal && mode === "forgot-password" ? (
          "Send Reset Link"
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

      {isModal && mode === "forgot-password" && (
        <button
          type="button"
          className={styles.modalBackButton}
          disabled={submitting}
          onClick={() => changeModalMode("login")}
        >
          ← Back to Login
        </button>
      )}
    </form>
  );

  const renderAuthContent = () => (
    <>
      {isModal ? (
        <div className={styles.modalBrand}>
          <span className={styles.modalIcon} aria-hidden="true">
            ✓
          </span>
          <span className={styles.modalEyebrow}>WELCOME TO HABITTRACKER</span>
        </div>
      ) : (
        <div className={styles.eyebrow}>
          <span className={styles.eyebrowDot} aria-hidden="true" />
          {pageCopy[mode].eyebrow}
        </div>
      )}
      <h1
        className={isModal ? styles.modalTitle : styles.title}
        id={isModal ? "auth-modal-title" : "auth-title"}
      >
        {copy.title}
      </h1>
      <p
        className={isModal ? styles.modalDescription : styles.description}
        id={isModal ? "auth-modal-description" : undefined}
      >
        {copy.description}
      </p>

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
          <Link className={styles.primaryButton} href="/forgot-password">
            Request a new link
          </Link>
        </div>
      ) : completed ? (
        renderCompletion()
      ) : (
        <>
          {renderForm()}
          <div
            className={`${styles.formFooter} ${
              isModal ? styles.modalFooter : ""
            }`}
          >
            {mode === "login" && !isModal && (
              <Link className={styles.textLink} href="/forgot-password">
                Forgot password?
              </Link>
            )}
            {mode === "signup" && (
              <p>
                Already have an account?{" "}
                {isModal ? (
                  <button
                    type="button"
                    className={styles.modalSwitchButton}
                    disabled={submitting}
                    onClick={() => changeModalMode("login")}
                  >
                    Sign in
                  </button>
                ) : (
                  <Link className={styles.textLink} href="/login">
                    Sign in
                  </Link>
                )}
              </p>
            )}
            {mode === "login" && (
              <p>
                {isModal ? "Don't have an account?" : "New to HabitFlow?"}{" "}
                {isModal ? (
                  <button
                    type="button"
                    className={styles.modalSwitchButton}
                    disabled={submitting}
                    onClick={() => changeModalMode("signup")}
                  >
                    Sign Up
                  </button>
                ) : (
                  <Link className={styles.textLink} href="/signup">
                    Create an account
                  </Link>
                )}
              </p>
            )}
            {mode === "forgot-password" && !isModal && (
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
    </>
  );

  if (isModal) {
    const closeModal = () => {
      if (!submitting) onClose?.();
    };

    return (
      <div
        className={styles.modalOverlay}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeModal();
        }}
      >
        <section
          ref={dialogRef}
          className={styles.authModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          aria-describedby="auth-modal-description"
        >
          <button
            ref={closeButtonRef}
            type="button"
            className={styles.modalClose}
            onClick={closeModal}
            disabled={submitting}
            aria-label="Close authentication dialog"
          >
            ×
          </button>
          {renderAuthContent()}
        </section>
      </div>
    );
  }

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
          <div className={styles.card}>{renderAuthContent()}</div>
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
