"use client";

import { useMemo, useState } from "react";

import type { CheckIn, Habit } from "@/lib/dashboard/api";

import styles from "./dashboard.module.css";

interface ActivityHeatmapProps {
  habits: Habit[];
  checkIns: CheckIn[];
  habitId?: number;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function habitStartDate(habit: Habit): string {
  return habit.created_at ? habit.created_at.slice(0, 10) : "";
}

export function ActivityHeatmap({
  habits,
  checkIns,
  habitId,
}: ActivityHeatmapProps) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(
    dateKey(now.getFullYear(), now.getMonth(), now.getDate()),
  );
  const todayKey = dateKey(now.getFullYear(), now.getMonth(), now.getDate());
  const activeHabits = useMemo(
    () => (habitId ? habits.filter((habit) => habit.id === habitId) : habits),
    [habitId, habits],
  );
  const checkInsByDate = useMemo(() => {
    const grouped = new Map<string, CheckIn[]>();
    for (const checkIn of checkIns) {
      if (!checkIn.completed) continue;
      const current = grouped.get(checkIn.date) ?? [];
      current.push(checkIn);
      grouped.set(checkIn.date, current);
    }
    return grouped;
  }, [checkIns]);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startingWeekday = new Date(year, month, 1).getDay();
  const years = Array.from({ length: 5 }, (_, index) => now.getFullYear() - index);
  const selectedCheckIns = checkInsByDate.get(selectedDate) ?? [];
  const completedHabitNames = selectedCheckIns
    .map((checkIn) => activeHabits.find((habit) => habit.id === checkIn.habit)?.name)
    .filter((name): name is string => Boolean(name));

  function setMonthForYear(nextMonth: number) {
    setMonth(nextMonth);
    setSelectedDate(dateKey(year, nextMonth, 1));
  }

  function setSelectedYear(nextYear: number) {
    const nextMonth =
      nextYear === now.getFullYear() ? Math.min(month, now.getMonth()) : month;
    setYear(nextYear);
    setMonth(nextMonth);
    setSelectedDate(dateKey(nextYear, nextMonth, 1));
  }

  function getDayState(day: number): "complete" | "missed" | "future" | "excluded" {
    const key = dateKey(year, month, day);
    if (key > todayKey) return "future";
    if (!activeHabits.some((habit) => habitStartDate(habit) <= key)) {
      return "excluded";
    }
    const completed = (checkInsByDate.get(key) ?? []).some((checkIn) =>
      activeHabits.some((habit) => habit.id === checkIn.habit),
    );
    return completed ? "complete" : "missed";
  }

  return (
    <section className={`${styles.panel} ${styles.heatmapPanel}`}>
      <div className={`${styles.panelHeading} ${styles.heatmapHeading}`}>
        <div>
          <span className={styles.eyebrow}>ACTIVITY</span>
          <h2>{habitId ? "Habit activity" : "Your habit activity"}</h2>
          <p>Daily check-ins across your habits.</p>
        </div>
        <label className={styles.yearPicker}>
          <span className={styles.srOnly}>Activity year</span>
          <select
            value={year}
            onChange={(event) => setSelectedYear(Number(event.target.value))}
          >
            {years.map((availableYear) => (
              <option key={availableYear} value={availableYear}>
                {availableYear}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={styles.monthTabs} aria-label="Activity month">
        {MONTHS.map((monthName, index) => (
          <button
            type="button"
            key={monthName}
            className={month === index ? styles.monthActive : ""}
            disabled={year === now.getFullYear() && index > now.getMonth()}
            aria-pressed={month === index}
            onClick={() => setMonthForYear(index)}
          >
            {monthName.slice(0, 3)}
          </button>
        ))}
      </div>

      <div className={styles.heatmapGrid} aria-label={`${MONTHS[month]} ${year}`}>
        {WEEKDAYS.map((weekday) => (
          <span className={styles.heatmapWeekday} key={weekday}>
            {weekday}
          </span>
        ))}
        {Array.from({ length: startingWeekday }, (_, index) => (
          <span
            className={styles.heatmapEmpty}
            key={`empty-${year}-${month}-${index}`}
            aria-hidden="true"
          />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1;
          const key = dateKey(year, month, day);
          const state = getDayState(day);
          const dayCheckIns = checkInsByDate.get(key) ?? [];
          const count = dayCheckIns.filter((checkIn) =>
            activeHabits.some((habit) => habit.id === checkIn.habit),
          ).length;

          return (
            <button
              type="button"
              key={key}
              className={[
                styles.heatmapDay,
                styles[`heatmap${state[0].toUpperCase()}${state.slice(1)}`],
                selectedDate === key ? styles.heatmapSelected : "",
              ].join(" ")}
              disabled={state === "future" || state === "excluded"}
              aria-pressed={selectedDate === key}
              aria-label={`${MONTHS[month]} ${day}, ${year}: ${state}${count ? `, ${count} check-ins` : ""}`}
              onClick={() => setSelectedDate(key)}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className={styles.heatmapLegend} aria-label="Activity legend">
        <span><i className={styles.legendComplete} /> Completed</span>
        <span><i className={styles.legendMissed} /> No check-in</span>
        <span><i className={styles.legendFuture} /> Future</span>
        <span><i className={styles.legendExcluded} /> Before habit</span>
      </div>

      <div className={styles.heatmapDetail} aria-live="polite">
        <strong>
          {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, {
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </strong>
        {completedHabitNames.length > 0 ? (
          <ul>
            {completedHabitNames.map((name, index) => (
              <li key={`${name}-${index}`}>{name}</li>
            ))}
          </ul>
        ) : (
          <p>No check-ins recorded for this day.</p>
        )}
      </div>
    </section>
  );
}
