"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import AuthPage, { type ModalAuthMode } from "@/components/auth/auth-page";
import styles from "./page.module.css";

type SocialPlatform = "facebook" | "instagram" | "google" | "x";

function SocialIcon({ name }: { name: SocialPlatform }) {
  const common = {
    width: 23,
    height: 23,
    viewBox: "0 0 24 24",
    fill: "currentColor",
    "aria-hidden": true as const,
  };

  switch (name) {
    case "facebook":
      return (
        <svg {...common}>
          <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.413c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.885v2.266h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z" />
        </svg>
      );
    case "instagram":
      return (
        <svg {...common}>
          <rect
            x="3"
            y="3"
            width="18"
            height="18"
            rx="5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            cx="12"
            cy="12"
            r="4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle cx="18" cy="6.5" r="1.2" />
        </svg>
      );
    case "google":
      return (
        <svg {...common}>
          <path
            fill="#4285F4"
            d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.87h5.38a4.6 4.6 0 0 1-2 3.02v2.52h3.24c1.9-1.75 2.98-4.32 2.98-7.36Z"
          />
          <path
            fill="#34A853"
            d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.52c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.59-4.13H3.06v2.6A10 10 0 0 0 12 22Z"
          />
          <path
            fill="#FBBC05"
            d="M6.41 13.9a6 6 0 0 1 0-3.8V7.5H3.06a10 10 0 0 0 0 9l3.35-2.6Z"
          />
          <path
            fill="#EA4335"
            d="M12 5.97c1.47 0 2.78.5 3.82 1.5l2.86-2.86C16.95 2.98 14.7 2 12 2a10 10 0 0 0-8.94 5.5l3.35 2.6c.79-2.37 2.99-4.13 5.59-4.13Z"
          />
        </svg>
      );
    case "x":
      return (
        <svg {...common}>
          <path d="M18.9 2H22l-6.78 7.75L23.2 22h-6.25l-4.9-7.41L5.57 22H2.43l7.25-8.29L1.8 2h6.4l4.43 6.77L18.9 2Zm-1.1 18h1.73L7.27 3.88H5.42L17.8 20Z" />
        </svg>
      );
  }
}

export default function HomePage() {
  const [authMode, setAuthMode] = useState<ModalAuthMode | null>(null);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get("auth") !== "login") return;

    const frameId = window.requestAnimationFrame(() => {
      setAuthMode("login");
    });

    return () => window.cancelAnimationFrame(frameId);
  }, []);

  return (
    <main className={styles.homePage}>
      <nav className={styles.homeNav} aria-label="Main navigation">
        <Link href="/" className={styles.homeLogo}>
          <span className={styles.homeLogoIcon} aria-hidden="true">
            ✓
          </span>
          Habit<span>Tracker</span>
        </Link>

        <button
          type="button"
          className={styles.homeNavButton}
          onClick={() => setAuthMode("login")}
        >
          Login
        </button>
      </nav>

      <section className={styles.homeHero} aria-labelledby="landing-title">
        <div className={styles.homeHeroContent}>
          <span className={styles.homeEyebrow}>YOUR JOURNEY STARTS HERE</span>

          <h1 id="landing-title">
            Build better habits.
            <br />
            <span>Become your best self.</span>
          </h1>

          <p>
            Small daily actions create remarkable results. Track your habits,
            celebrate your progress, and become the person you want to be.
          </p>

          <div className={styles.homeActions}>
            <button
              type="button"
              className={styles.homePrimaryButton}
              onClick={() => setAuthMode("signup")}
            >
              Get Started →
            </button>

            <button
              type="button"
              className={styles.homeSecondaryButton}
              onClick={() => setAuthMode("login")}
            >
              I already have an account
            </button>
          </div>

          <div className={styles.homeBenefits}>
            <span>✓ Track your habits</span>
            <span>✓ Monitor your progress</span>
            <span>✓ Build consistency</span>
          </div>
        </div>

        <aside className={styles.homeVisual} aria-label="Habit progress preview">
          <div className={styles.homeVisualCard}>
            <div className={styles.visualTop}>
              <div>
                <span>YOUR DAILY ROUTINE</span>
                <h3>Today&apos;s Progress</h3>
              </div>
              <span className={styles.visualCheck} aria-hidden="true">
                ✓
              </span>
            </div>

            <div className={styles.visualProgress}>
              <div className={styles.visualProgressCircle}>
                <strong>75%</strong>
                <span>Complete</span>
              </div>
            </div>

            <div className={styles.visualHabit}>
              <span
                className={`${styles.visualIcon} ${styles.purple}`}
                aria-hidden="true"
              >
                ✦
              </span>
              <div>
                <strong>Morning Meditation</strong>
                <small>Mindfulness</small>
              </div>
              <span className={styles.visualDone} aria-hidden="true">
                ✓
              </span>
            </div>

            <div className={styles.visualHabit}>
              <span
                className={`${styles.visualIcon} ${styles.blue}`}
                aria-hidden="true"
              >
                ▤
              </span>
              <div>
                <strong>Read 20 Pages</strong>
                <small>Personal Growth</small>
              </div>
              <span className={styles.visualDone} aria-hidden="true">
                ✓
              </span>
            </div>

            <div className={styles.visualHabit}>
              <span
                className={`${styles.visualIcon} ${styles.orange}`}
                aria-hidden="true"
              >
                ◉
              </span>
              <div>
                <strong>Drink Water</strong>
                <small>Health</small>
              </div>
              <span className={styles.visualPending} aria-hidden="true">
                ○
              </span>
            </div>

            <div className={styles.visualMotivation}>
              🔥 Keep going! Every small step counts.
            </div>
          </div>
        </aside>
      </section>

      <footer className={styles.homeFooter}>
        <div className={styles.footerGrid}>
          <div className={styles.footerSection}>
            <Link href="/" className={styles.homeLogo}>
              <span className={styles.homeLogoIcon} aria-hidden="true">
                ✓
              </span>
              Habit<span>Tracker</span>
            </Link>
            <p>Build better habits, stay consistent and achieve your goals.</p>
          </div>

          <div className={styles.footerSection}>
            <h4>Follow Us</h4>
            <div className={styles.footerSocials}>
              <a
                href="https://www.facebook.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className={styles.socialLink}
              >
                <SocialIcon name="facebook" />
              </a>
              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className={styles.socialLink}
              >
                <SocialIcon name="instagram" />
              </a>
              <a
                href="https://www.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Google"
                className={styles.socialLink}
              >
                <SocialIcon name="google" />
              </a>
              <a
                href="https://x.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="X"
                className={styles.socialLink}
              >
                <SocialIcon name="x" />
              </a>
            </div>
          </div>

          <div className={styles.footerSection}>
            <h4>Contact Support</h4>
            <p>
              WhatsApp: <a href="https://wa.me/250798506155">0798506155</a>
            </p>
            <p>
              Call: <a href="tel:+250737027451">0737027451</a>
            </p>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <p className={styles.footerStudentInfo}>
            NTEZIMANA VENUSTE | REG: 223009022 | BIT | CBE
          </p>
          <p>© {new Date().getFullYear()} HabitTracker. All rights reserved.</p>
        </div>
      </footer>

      {authMode && (
        <AuthPage
          mode={authMode}
          presentation="modal"
          onClose={() => setAuthMode(null)}
          onModeChange={setAuthMode}
        />
      )}
    </main>
  );
}
