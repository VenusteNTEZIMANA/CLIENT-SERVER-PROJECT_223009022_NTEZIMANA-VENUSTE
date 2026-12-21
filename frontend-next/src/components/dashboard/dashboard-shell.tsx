"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

import {
  createCheckIn,
  createHabit,
  deleteHabit,
  getCheckIns,
  getHabits,
  getLocalDateString,
  getStreakAnalytics,
  updateHabit,
  type CheckIn,
  type Habit,
  type StreakAnalytics,
} from "@/lib/dashboard/api";
import {
  getProfile,
  updateProfile,
  uploadProfileAvatar,
  type UserProfile,
} from "@/lib/dashboard/profile";

import { ActivityHeatmap } from "./activity-heatmap";
import styles from "./dashboard.module.css";

type View =
  | "Dashboard"
  | "My Habits"
  | "Calendar"
  | "Progress"
  | "Profile"
  | "Settings"
  | "Habit Detail";

interface DashboardShellProps {
  userEmail: string;
  userName: string;
}

interface Feedback {
  kind: "success" | "error";
  message: string;
}

const CATEGORIES = [
  "Personal Growth",
  "Health",
  "Fitness",
  "Mindfulness",
  "Productivity",
  "Education",
];

const NAV_ITEMS: Array<{ label: Exclude<View, "Habit Detail">; icon: string }> = [
  { label: "Dashboard", icon: "⌂" },
  { label: "My Habits", icon: "✓" },
  { label: "Calendar", icon: "▦" },
  { label: "Progress", icon: "↗" },
  { label: "Profile", icon: "◉" },
  { label: "Settings", icon: "⚙" },
];

const DEFAULT_STREAK: StreakAnalytics = {
  habit_id: null,
  current_streak: 0,
  longest_streak: 0,
};

function initials(name: string, email: string): string {
  const source = name.trim() || email.split("@")[0] || "H";
  return source
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function todayLabel(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function displayError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

function getTodayCheckIns(
  checkIns: CheckIn[],
  today = getLocalDateString(),
): Set<number> {
  return new Set(
    checkIns
      .filter((checkIn) => checkIn.completed && checkIn.date === today)
      .map((checkIn) => checkIn.habit),
  );
}

export function DashboardShell({
  userEmail,
  userName,
}: DashboardShellProps) {
  const router = useRouter();
  const [view, setView] = useState<View>("Dashboard");
  const [habits, setHabits] = useState<Habit[]>([]);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [overallStreak, setOverallStreak] =
    useState<StreakAnalytics>(DEFAULT_STREAK);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [habitDialogOpen, setHabitDialogOpen] = useState(false);
  const [editingHabitId, setEditingHabitId] = useState<number | null>(null);
  const [habitName, setHabitName] = useState("");
  const [habitCategory, setHabitCategory] = useState(CATEGORIES[0]);
  const [savingHabit, setSavingHabit] = useState(false);
  const [actionError, setActionError] = useState("");
  const [busyCheckInId, setBusyCheckInId] = useState<number | null>(null);
  const [selectedHabitId, setSelectedHabitId] = useState<number | null>(null);
  const [habitStreak, setHabitStreak] =
    useState<StreakAnalytics>(DEFAULT_STREAK);
  const [habitStreakLoading, setHabitStreakLoading] = useState(false);
  const [habitStreakError, setHabitStreakError] = useState("");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const profileFileInput = useRef<HTMLInputElement>(null);

  const currentUserName = profile?.full_name || userName;
  const currentAvatar = profile?.avatar_url || "";
  const todayKey = getLocalDateString();
  const todayCheckIns = useMemo(
    () => getTodayCheckIns(checkIns, todayKey),
    [checkIns, todayKey],
  );
  const visibleHabits = useMemo(() => {
    const query = search.toLowerCase();
    return query
      ? habits.filter((habit) => habit.name.toLowerCase().includes(query))
      : habits;
  }, [habits, search]);
  const selectedHabit = habits.find((habit) => habit.id === selectedHabitId);
  const completedToday = habits.filter((habit) =>
    todayCheckIns.has(habit.id),
  ).length;
  const completionRate = habits.length
    ? Math.round((completedToday / habits.length) * 100)
    : 0;
  const today = new Date();
  const mondayOffset = (today.getDay() + 6) % 7;
  const weeklyActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - mondayOffset + index);
    const key = getLocalDateString(date);
    const count = checkIns.filter(
      (checkIn) => checkIn.completed && checkIn.date === key,
    ).length;
    return {
      key,
      label: date.toLocaleDateString("en-US", { weekday: "short" }),
      count,
    };
  });
  const maxWeeklyActivity = Math.max(1, ...weeklyActivity.map(({ count }) => count));

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [nextHabits, nextCheckIns, nextStreak] = await Promise.all([
        getHabits(),
        getCheckIns(),
        getStreakAnalytics(),
      ]);
      setHabits(nextHabits);
      setCheckIns(nextCheckIns);
      setOverallStreak(nextStreak);
    } catch (error) {
      setLoadError(displayError(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadDashboard);
  }, [loadDashboard]);

  async function loadProfile() {
    if (profileLoaded || profileLoading) return;
    setProfileLoading(true);
    setFeedback(null);
    try {
      setProfile(await getProfile());
      setProfileLoaded(true);
    } catch (error) {
      setFeedback({ kind: "error", message: displayError(error) });
    } finally {
      setProfileLoading(false);
    }
  }

  function navigate(nextView: View) {
    setView(nextView);
    setSidebarOpen(false);
    setSearch("");
    setFeedback(null);
    setActionError("");
    if (nextView === "Profile") void loadProfile();
  }

  function openCreateHabit() {
    setEditingHabitId(null);
    setHabitName("");
    setHabitCategory(CATEGORIES[0]);
    setActionError("");
    setHabitDialogOpen(true);
  }

  function openEditHabit(habit: Habit) {
    setEditingHabitId(habit.id);
    setHabitName(habit.name);
    setHabitCategory(
      CATEGORIES.includes(habit.category) ? habit.category : CATEGORIES[0],
    );
    setActionError("");
    setHabitDialogOpen(true);
  }

  async function saveHabit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError("");
    const trimmedName = habitName.trim();
    if (!trimmedName) {
      setActionError("Enter a name for this habit.");
      return;
    }

    setSavingHabit(true);
    try {
      if (editingHabitId === null) {
        const created = await createHabit({
          name: trimmedName,
          category: habitCategory,
        });
        setHabits((current) => [created, ...current]);
        setFeedback({ kind: "success", message: "Habit created." });
      } else {
        const updated = await updateHabit(editingHabitId, {
          name: trimmedName,
          category: habitCategory,
        });
        setHabits((current) =>
          current.map((habit) => (habit.id === updated.id ? updated : habit)),
        );
        setFeedback({ kind: "success", message: "Habit updated." });
      }
      setHabitDialogOpen(false);
    } catch (error) {
      setActionError(displayError(error));
    } finally {
      setSavingHabit(false);
    }
  }

  async function removeHabit(habit: Habit) {
    if (!window.confirm("Are you sure you want to delete this habit?")) {
      return;
    }

    setFeedback(null);
    try {
      await deleteHabit(habit.id);
      setHabits((current) => current.filter((item) => item.id !== habit.id));
      setCheckIns((current) =>
        current.filter((checkIn) => checkIn.habit !== habit.id),
      );
      if (selectedHabitId === habit.id) {
        setSelectedHabitId(null);
        setView("My Habits");
      }
      setFeedback({ kind: "success", message: "Habit deleted." });
    } catch (error) {
      setFeedback({ kind: "error", message: displayError(error) });
    }
  }

  async function checkIn(habit: Habit) {
    if (todayCheckIns.has(habit.id) || busyCheckInId !== null) return;
    setBusyCheckInId(habit.id);
    setFeedback(null);

    try {
      const newCheckIn = await createCheckIn(habit.id, getLocalDateString());
      setCheckIns((current) => [...current, newCheckIn]);
      setFeedback({
        kind: "success",
        message: `${habit.name} checked in successfully for today.`,
      });

      const refreshHabitStreak = selectedHabitId === habit.id;
      const streakRequests = [getStreakAnalytics()];
      if (refreshHabitStreak) {
        streakRequests.push(getStreakAnalytics(habit.id));
      }
      const streakResults = await Promise.allSettled(streakRequests);
      const refreshErrors: string[] = [];
      const overallStreakResult = streakResults[0];

      if (overallStreakResult.status === "fulfilled") {
        setOverallStreak(overallStreakResult.value);
      } else {
        refreshErrors.push(displayError(overallStreakResult.reason));
      }

      if (refreshHabitStreak) {
        const habitStreakResult = streakResults[1];
        if (habitStreakResult.status === "fulfilled") {
          setHabitStreak(habitStreakResult.value);
          setHabitStreakError("");
        } else {
          const errorMessage = displayError(habitStreakResult.reason);
          setHabitStreakError(errorMessage);
          refreshErrors.push(errorMessage);
        }
      }

      if (refreshErrors.length > 0) {
        setFeedback({
          kind: "success",
          message: `Check-in saved, but streak data could not be refreshed: ${refreshErrors.join(" ")}`,
        });
      }
    } catch (error) {
      setFeedback({
        kind: "error",
        message: displayError(error),
      });
    } finally {
      setBusyCheckInId(null);
    }
  }

  async function openHabitDetail(habit: Habit) {
    setSelectedHabitId(habit.id);
    setHabitStreakLoading(true);
    setHabitStreakError("");
    setHabitStreak(DEFAULT_STREAK);
    setView("Habit Detail");
    try {
      setHabitStreak(await getStreakAnalytics(habit.id));
    } catch (error) {
      setHabitStreakError(displayError(error));
    } finally {
      setHabitStreakLoading(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setProfileSaving(true);
    setFeedback(null);
    try {
      const updated = await updateProfile({
        full_name: profile.full_name.trim(),
        phone: profile.phone.trim(),
        date_of_birth: profile.date_of_birth,
        gender: profile.gender,
        location: profile.location.trim(),
        bio: profile.bio.trim(),
      });
      setProfile(updated);
      setFeedback({ kind: "success", message: "Profile saved." });
    } catch (error) {
      setFeedback({ kind: "error", message: displayError(error) });
    } finally {
      setProfileSaving(false);
    }
  }

  async function selectAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFeedback({ kind: "error", message: "Choose an image file." });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({
        kind: "error",
        message: "The image must be smaller than 5 MB.",
      });
      return;
    }

    setAvatarSaving(true);
    setFeedback(null);
    try {
      const updated = await uploadProfileAvatar(file);
      setProfile(updated);
      setFeedback({ kind: "success", message: "Profile photo updated." });
    } catch (error) {
      setFeedback({ kind: "error", message: displayError(error) });
    } finally {
      setAvatarSaving(false);
    }
  }

  async function signOut() {
    try {
      const { createSupabaseBrowserClient } = await import(
        "@/lib/supabase/client"
      );
      const { error } = await createSupabaseBrowserClient().auth.signOut();
      if (error) throw error;
      router.replace("/login");
      router.refresh();
    } catch (error) {
      setFeedback({ kind: "error", message: displayError(error) });
    }
  }

  function renderFeedback() {
    if (!feedback) return null;
    return (
      <div
        className={`${styles.feedback} ${
          feedback.kind === "error" ? styles.feedbackError : styles.feedbackSuccess
        }`}
        role={feedback.kind === "error" ? "alert" : "status"}
      >
        {feedback.message}
        <button
          type="button"
          aria-label="Dismiss message"
          onClick={() => setFeedback(null)}
        >
          ×
        </button>
      </div>
    );
  }

  function renderHabitRow(habit: Habit): ReactNode {
    const complete = todayCheckIns.has(habit.id);
    const busy = busyCheckInId === habit.id;
    return (
      <article
        className={`${styles.habitRow} ${complete ? styles.habitDone : ""}`}
        key={habit.id}
      >
        <span className={styles.habitIcon} aria-hidden="true">
          {habit.icon}
        </span>
        <div className={styles.habitInfo}>
          <button
            type="button"
            className={styles.habitName}
            onClick={() => void openHabitDetail(habit)}
          >
            {habit.name}
          </button>
          <span>{habit.category}</span>
        </div>
        <span className={styles.habitTime}>◷ {habit.time}</span>
        <button
          type="button"
          className={`${styles.checkInButton} ${complete ? styles.checked : ""}`}
          onClick={() => void checkIn(habit)}
          disabled={complete || busyCheckInId !== null}
          aria-label={
            complete
              ? `${habit.name} already checked in today`
              : `Check in ${habit.name}`
          }
          title={complete ? "Already checked in today" : "Check in today"}
        >
          {busy ? "…" : complete ? "✓" : ""}
        </button>
        <div className={styles.rowActions}>
          <button
            type="button"
            onClick={() => openEditHabit(habit)}
            aria-label={`Edit ${habit.name}`}
          >
            ✎
          </button>
          <button
            type="button"
            className={styles.dangerText}
            onClick={() => void removeHabit(habit)}
            aria-label={`Delete ${habit.name}`}
          >
            🗑
          </button>
        </div>
      </article>
    );
  }

  function renderDashboard() {
    const percent = habits.length
      ? Math.round((completedToday / habits.length) * 100)
      : 0;
    return (
      <>
        <div className={styles.welcome}>
          <div>
            <span className={styles.dateLabel}>◷ {todayLabel()}</span>
            <h1>Good day! <span aria-hidden="true">👋</span></h1>
            <p>
              Welcome back, {currentUserName || "User"}! Keep building your
              best self.
            </p>
          </div>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={openCreateHabit}
          >
            <span aria-hidden="true">＋</span> Add New Habit
          </button>
        </div>

        <div className={styles.statsGrid}>
          <section className={styles.statCard}>
            <span className={styles.statLabel}>Total Habits</span>
            <strong className={styles.statValue}>{habits.length}</strong>
          </section>
          <section className={styles.statCard}>
            <span className={styles.statLabel}>Completed Today</span>
            <strong className={styles.statValue}>
              {completedToday}/{habits.length}
            </strong>
          </section>
          <section className={styles.statCard}>
            <span className={styles.statLabel}>Daily Progress</span>
            <strong className={styles.statValue}>{percent}%</strong>
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-label="Daily progress"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
          </section>
          <section className={styles.statCard}>
            <span className={styles.statLabel}>Longest Streak</span>
            <strong className={styles.statValue}>
              {overallStreak.longest_streak}
            </strong>
            <span className={styles.statDescription}>
              Days · calculated by Django
            </span>
          </section>
        </div>

        <div className={styles.contentGrid}>
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <div>
                <span className={styles.eyebrow}>YOUR ROUTINE</span>
                <h2>Today&apos;s Habits</h2>
                <p>Track your daily activities.</p>
              </div>
              <button
                type="button"
                className={styles.textButton}
                onClick={() => navigate("My Habits")}
              >
                View All →
              </button>
            </div>
            <div className={styles.habitList}>
              {habits.length === 0 ? (
                <p className={styles.emptyHabitMessage}>
                  No habits yet. Add your first habit!
                </p>
              ) : (
                habits.slice(0, 5).map((habit) => renderHabitRow(habit))
              )}
            </div>
            <button
              type="button"
              className={styles.addHabitLink}
              onClick={openCreateHabit}
            >
              ＋ Add another habit
            </button>
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <div>
                <span className={styles.eyebrow}>YOUR PERFORMANCE</span>
                <h2>Weekly Activity</h2>
              </div>
            </div>
            <div
              className={styles.weeklyChart}
              aria-label="Check-ins from Monday through Sunday this week"
            >
              {weeklyActivity.map((day) => (
                <div className={styles.chartColumn} key={day.key}>
                  <div className={styles.chartBarArea}>
                    <span
                      className={`${styles.chartBar} ${
                        day.key === todayKey ? styles.chartBarHighlight : ""
                      }`}
                      style={{
                        height: `${
                          day.count === 0
                            ? 4
                            : (day.count / maxWeeklyActivity) * 100
                        }%`,
                      }}
                      title={`${day.count} check-ins`}
                    />
                  </div>
                  <span>{day.label}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </>
    );
  }

  function renderHabits() {
    return (
      <>
        <div className={styles.welcome}>
          <div>
            <span className={styles.eyebrow}>YOUR ROUTINE</span>
            <h1>My Habits</h1>
            <p>Manage your personal habits.</p>
          </div>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={openCreateHabit}
          >
            ＋ Add Habit
          </button>
        </div>
        <section className={`${styles.panel} ${styles.pagePanel}`}>
          <h2>All Your Habits ({habits.length})</h2>
          <div className={styles.habitList}>
            {visibleHabits.length === 0 ? (
              <p className={styles.emptyHabitMessage}>No habits found.</p>
            ) : (
              visibleHabits.map((habit) => renderHabitRow(habit))
            )}
          </div>
        </section>
      </>
    );
  }

  function renderProgress() {
    return (
      <>
        <div className={styles.statsGrid}>
          <StatCard
            label="Habits created"
            value={habits.length}
            description="Your current routine"
            icon="✓"
            color="purple"
          />
          <StatCard
            label="Completed today"
            value={`${completedToday}/${habits.length}`}
            description={`${completionRate}% completion`}
            icon="◷"
            color="orange"
            progress={completionRate}
          />
          <StatCard
            label="Current streak"
            value={overallStreak.current_streak}
            description="Consecutive days"
            icon="♨"
            color="green"
          />
          <StatCard
            label="Longest streak"
            value={overallStreak.longest_streak}
            description="Personal best"
            icon="↗"
            color="blue"
          />
        </div>
        <ActivityHeatmap habits={habits} checkIns={checkIns} />
      </>
    );
  }

  function renderHabitDetail() {
    if (!selectedHabit) {
      return (
        <section className={`${styles.panel} ${styles.pagePanel}`}>
          <EmptyState
            title="Habit not found"
            message="This habit may have been deleted."
            action="Return to habits"
            onAction={() => navigate("My Habits")}
          />
        </section>
      );
    }

    const habitCheckIns = checkIns.filter(
      (checkIn) => checkIn.habit === selectedHabit.id && checkIn.completed,
    );
    const checkedInToday = todayCheckIns.has(selectedHabit.id);
    const checkingIn = busyCheckInId === selectedHabit.id;
    return (
      <>
        <button
          type="button"
          className={styles.backButton}
          onClick={() => navigate("My Habits")}
        >
          ← Back to habits
        </button>
        <section className={`${styles.panel} ${styles.detailPanel}`}>
          <div className={styles.panelHeading}>
            <div>
              <span className={styles.eyebrow}>HABIT DETAILS</span>
              <h2>{selectedHabit.name}</h2>
              <p>
                {selectedHabit.category} · {habitCheckIns.length} recorded
                check-in{habitCheckIns.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className={styles.detailActions}>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => void checkIn(selectedHabit)}
                disabled={checkedInToday || busyCheckInId !== null}
              >
                {checkedInToday
                  ? "✓ Completed today"
                  : checkingIn
                    ? "Saving..."
                    : "＋ Check in today"}
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => openEditHabit(selectedHabit)}
              >
                Edit habit
              </button>
              <button
                type="button"
                className={`${styles.secondaryButton} ${styles.dangerButton}`}
                onClick={() => void removeHabit(selectedHabit)}
              >
                Delete
              </button>
            </div>
          </div>
          <div className={styles.detailStats}>
            <StatCard
              label="Current streak"
              value={habitStreakLoading ? "…" : habitStreak.current_streak}
              description="Consecutive days"
              icon="♨"
              color="green"
            />
            <StatCard
              label="Longest streak"
              value={habitStreakLoading ? "…" : habitStreak.longest_streak}
              description="Personal best"
              icon="↗"
              color="blue"
            />
            <StatCard
              label="Total check-ins"
              value={habitCheckIns.length}
              description="Completed days"
              icon="✓"
              color="purple"
            />
          </div>
          {habitStreakError && (
            <p className={styles.inlineError} role="alert">{habitStreakError}</p>
          )}
          <ActivityHeatmap
            habits={habits}
            checkIns={checkIns}
            habitId={selectedHabit.id}
          />
        </section>
      </>
    );
  }

  function renderProfile() {
    if (profileLoading) {
      return <div className={styles.panel}><LoadingState label="Loading your profile…" /></div>;
    }
    if (!profile) {
      return (
        <section className={`${styles.panel} ${styles.pagePanel}`}>
          <EmptyState
            title="Profile unavailable"
            message="Your profile could not be loaded."
            action="Try again"
            onAction={() => {
              setProfileLoaded(false);
              void loadProfile();
            }}
          />
        </section>
      );
    }

    return (
      <section className={`${styles.panel} ${styles.pagePanel}`}>
        <div className={styles.panelHeading}>
          <div>
            <span className={styles.eyebrow}>ACCOUNT</span>
            <h2>My profile</h2>
            <p>Manage the personal details connected to your account.</p>
          </div>
        </div>
        <div className={styles.profileUpload}>
          <div className={styles.profileAvatarLarge}>
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt={`${profile.full_name || "Your"} profile`} />
            ) : (
              initials(profile.full_name, userEmail)
            )}
          </div>
          <div>
            <strong>{profile.full_name || userEmail}</strong>
            <p>JPG, PNG, GIF or WebP. Maximum file size 5 MB.</p>
            <input
              ref={profileFileInput}
              type="file"
              accept="image/*"
              className={styles.srOnly}
              onChange={(event) => void selectAvatar(event)}
              aria-label="Upload profile image"
            />
            <button
              type="button"
              className={styles.secondaryButton}
              disabled={avatarSaving}
              onClick={() => profileFileInput.current?.click()}
            >
              {avatarSaving ? "Uploading…" : "Change photo"}
            </button>
          </div>
        </div>
        <form className={styles.profileForm} onSubmit={(event) => void saveProfile(event)}>
          <label htmlFor="profile-name">Full name</label>
          <input
            id="profile-name"
            value={profile.full_name}
            onChange={(event) =>
              setProfile({ ...profile, full_name: event.target.value })
            }
            autoComplete="name"
          />
          <label htmlFor="profile-email">Email address</label>
          <input
            id="profile-email"
            type="email"
            value={userEmail}
            disabled
            autoComplete="email"
          />
          <label htmlFor="profile-phone">Phone</label>
          <input
            id="profile-phone"
            type="tel"
            value={profile.phone}
            onChange={(event) =>
              setProfile({ ...profile, phone: event.target.value })
            }
            autoComplete="tel"
          />
          <label htmlFor="profile-date-of-birth">Date of birth</label>
          <input
            id="profile-date-of-birth"
            type="date"
            value={profile.date_of_birth}
            onChange={(event) =>
              setProfile({ ...profile, date_of_birth: event.target.value })
            }
          />
          <label htmlFor="profile-gender">Gender</label>
          <select
            id="profile-gender"
            value={profile.gender}
            onChange={(event) =>
              setProfile({ ...profile, gender: event.target.value })
            }
          >
            <option value="">Select gender</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
            <option value="Prefer not to say">Prefer not to say</option>
          </select>
          <label htmlFor="profile-location">Location</label>
          <input
            id="profile-location"
            value={profile.location}
            onChange={(event) =>
              setProfile({ ...profile, location: event.target.value })
            }
            autoComplete="address-level2"
          />
          <label htmlFor="profile-bio">About me</label>
          <textarea
            id="profile-bio"
            rows={4}
            value={profile.bio}
            onChange={(event) =>
              setProfile({ ...profile, bio: event.target.value })
            }
          />
          <button
            type="submit"
            className={styles.primaryButton}
            disabled={profileSaving}
          >
            {profileSaving ? "Saving…" : "Save profile"}
          </button>
        </form>
      </section>
    );
  }

  function renderSettings() {
    return (
      <section className={`${styles.panel} ${styles.pagePanel}`}>
        <span className={styles.settingsIcon}>⚙</span>
        <span className={styles.eyebrow}>ACCOUNT SETTINGS</span>
        <h2>Account</h2>
        <p className={styles.settingsText}>
          You are signed in with this email address:
        </p>
        <strong className={styles.settingsEmail}>{userEmail}</strong>
        <p className={styles.settingsText}>
          {habits.length} {habits.length === 1 ? "habit" : "habits"} in your
          tracker.
        </p>
        <button
          type="button"
          className={`${styles.secondaryButton} ${styles.dangerButton}`}
          onClick={() => void signOut()}
        >
          ⇥ Sign out
        </button>
      </section>
    );
  }

  function renderView(): ReactNode {
    switch (view) {
      case "My Habits":
        return renderHabits();
      case "Calendar":
        return <ActivityHeatmap habits={habits} checkIns={checkIns} />;
      case "Progress":
        return renderProgress();
      case "Profile":
        return renderProfile();
      case "Settings":
        return renderSettings();
      case "Habit Detail":
        return renderHabitDetail();
      default:
        return renderDashboard();
    }
  }

  return (
    <div className={styles.dashboardLayout}>
      {sidebarOpen && (
        <button
          type="button"
          className={styles.mobileOverlay}
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ""}`}>
        <a
          className={styles.brand}
          href="/dashboard"
          onClick={(event) => {
            event.preventDefault();
            navigate("Dashboard");
          }}
        >
          <span className={styles.brandIcon}>✓</span>
          <span>Habit<span>Tracker</span></span>
        </a>
        <p className={styles.sidebarLabel}>MENU</p>
        <nav className={styles.navigation} aria-label="Dashboard navigation">
          {NAV_ITEMS.map((item) => (
            <button
              type="button"
              key={item.label}
              className={`${styles.navButton} ${
                view === item.label ? styles.navActive : ""
              }`}
              onClick={() => navigate(item.label)}
              aria-current={view === item.label ? "page" : undefined}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
              {view === item.label && <i aria-hidden="true" />}
            </button>
          ))}
        </nav>
        <div className={styles.sidebarBottom}>
          <div className={styles.motivationCard}>
            <span aria-hidden="true">✦</span>
            <strong>Keep it going</strong>
            <p>Every small step takes you closer to your goals.</p>
          </div>
          <div className={styles.sidebarProfile}>
            <div className={styles.avatar}>
              {currentAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={currentAvatar} alt="" />
              ) : (
                initials(currentUserName, userEmail)
              )}
            </div>
            <div className={styles.profileDetails}>
              <strong>{currentUserName || "Habit tracker"}</strong>
              <span>{userEmail}</span>
            </div>
            <button
              type="button"
              className={styles.signOutIcon}
              onClick={() => void signOut()}
              aria-label="Sign out"
              title="Sign out"
            >
              ⇥
            </button>
          </div>
        </div>
      </aside>

      <main className={styles.dashboardMain}>
        <header className={styles.topbar}>
          <button
            type="button"
            className={styles.menuButton}
            aria-label={sidebarOpen ? "Close menu" : "Open menu"}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            ☰
          </button>
          <div className={styles.breadcrumb}>
            <span>Workspace</span><span aria-hidden="true">/</span>
            <strong>{view === "Habit Detail" ? "Habit details" : view}</strong>
          </div>
          <div className={styles.topActions}>
            <label className={styles.topSearch}>
              <span aria-hidden="true">⌕</span>
              <span className={styles.srOnly}>Search habits</span>
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  const query = event.target.value;
                  setSearch(query);
                  if (query) setView("My Habits");
                }}
                placeholder="Search habits..."
              />
            </label>
            <div className={styles.noticeWrap}>
              <button
                type="button"
                className={styles.noticeButton}
                aria-label="Notifications"
                aria-expanded={noticeOpen}
                onClick={() => setNoticeOpen((open) => !open)}
              >
                ♧
                {habits.length > 0 && <i aria-hidden="true" />}
              </button>
              {noticeOpen && (
                <div className={styles.noticePopover} role="status">
                  <strong>You&apos;re all set</strong>
                  <p>Your habit updates will appear here.</p>
                  <button type="button" onClick={() => setNoticeOpen(false)}>
                    Close
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              className={styles.topAvatar}
              aria-label="Open profile"
              onClick={() => navigate("Profile")}
            >
              {currentAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={currentAvatar} alt="" />
              ) : (
                initials(currentUserName, userEmail)
              )}
            </button>
          </div>
        </header>

        <div className={styles.content}>
          {renderFeedback()}
          {loadError ? (
            <section className={`${styles.panel} ${styles.loadError}`} role="alert">
              <span className={styles.errorIcon}>!</span>
              <h1>Dashboard unavailable</h1>
              <p>{loadError}</p>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => void loadDashboard()}
              >
                Try again
              </button>
            </section>
          ) : loading ? (
            <div className={styles.loadingPanel}>
              <LoadingState label="Loading your dashboard…" />
            </div>
          ) : (
            <>
              {actionError && (
                <p className={styles.inlineError} role="alert">{actionError}</p>
              )}
              {renderView()}
              <footer className={styles.footer}>
                <span>© {new Date().getFullYear()} HabitTracker</span>
                <span>Build consistency, one day at a time.</span>
              </footer>
            </>
          )}
        </div>
      </main>

      {habitDialogOpen && (
        <div
          className={styles.modalOverlay}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingHabit) {
              setHabitDialogOpen(false);
            }
          }}
        >
          <section
            className={styles.habitModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="habit-modal-title"
          >
            <button
              type="button"
              className={styles.modalClose}
              aria-label="Close dialog"
              disabled={savingHabit}
              onClick={() => setHabitDialogOpen(false)}
            >
              ×
            </button>
            <span className={styles.modalIcon}>＋</span>
            <span className={styles.eyebrow}>
              {editingHabitId === null ? "START SMALL" : "MAKE A CHANGE"}
            </span>
            <h2 id="habit-modal-title">
              {editingHabitId === null ? "Create a habit" : "Edit habit"}
            </h2>
            <p>
              Choose a name and category. Your habit will be saved to your
              account.
            </p>
            <form onSubmit={(event) => void saveHabit(event)}>
              <label htmlFor="habit-name">Habit name</label>
              <input
                id="habit-name"
                value={habitName}
                onChange={(event) => setHabitName(event.target.value)}
                placeholder="e.g. Read for 20 minutes"
                maxLength={120}
                required
                autoFocus
              />
              <label htmlFor="habit-category">Category</label>
              <select
                id="habit-category"
                value={habitCategory}
                onChange={(event) => setHabitCategory(event.target.value)}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
              {actionError && (
                <p className={styles.inlineError} role="alert">{actionError}</p>
              )}
              <button
                type="submit"
                className={`${styles.primaryButton} ${styles.submitButton}`}
                disabled={savingHabit}
              >
                {savingHabit
                  ? "Saving…"
                  : editingHabitId === null
                    ? "Create habit"
                    : "Save changes"}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  description,
  icon,
  color,
  progress,
}: {
  label: string;
  value: string | number;
  description: string;
  icon: string;
  color: "purple" | "orange" | "blue" | "green";
  progress?: number;
}) {
  const colorClass = {
    purple: styles.statPurple,
    orange: styles.statOrange,
    blue: styles.statBlue,
    green: styles.statGreen,
  }[color];

  return (
    <section className={styles.statCard}>
      <div className={styles.statTop}>
        <span className={`${styles.statIcon} ${colorClass}`} aria-hidden="true">
          {icon}
        </span>
        {progress !== undefined && (
          <span className={styles.statTrend}>{progress}%</span>
        )}
      </div>
      <span className={styles.statLabel}>{label}</span>
      <strong className={styles.statValue}>{value}</strong>
      {progress !== undefined && (
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-label={label}
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span style={{ width: `${progress}%` }} />
        </div>
      )}
      <span className={styles.statDescription}>{description}</span>
    </section>
  );
}

function EmptyState({
  title,
  message,
  action,
  onAction,
}: {
  title: string;
  message: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className={styles.emptyState}>
      <span aria-hidden="true">○</span>
      <strong>{title}</strong>
      <p>{message}</p>
      {action && onAction && (
        <button type="button" className={styles.textButton} onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className={styles.loadingState} role="status" aria-live="polite">
      <span className={styles.spinner} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
