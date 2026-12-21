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
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function ActivityHeatmap({
  habits,
  checkIns,
  habitId,
}: ActivityHeatmapProps) {
  const today = new Date();
  const todayKey = dateKey(today);
  const currentYear = today.getFullYear();
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const visibleHabits = useMemo(
    () =>
      habitId === undefined
        ? habits
        : habits.filter((habit) => habit.id === habitId),
    [habitId, habits],
  );
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const years = Array.from({ length: 6 }, (_, index) => currentYear - 5 + index);
  const completedByHabit = useMemo(() => {
    const grouped = new Map<number, Set<string>>();

    for (const checkIn of checkIns) {
      if (!checkIn.completed || !checkIn.date.startsWith(monthPrefix)) continue;

      const dates = grouped.get(checkIn.habit) ?? new Set<string>();
      dates.add(checkIn.date);
      grouped.set(checkIn.habit, dates);
    }

    return grouped;
  }, [checkIns, monthPrefix]);
  const selectedCheckIns = checkIns.filter(
    (checkIn) =>
      checkIn.date === selectedDate &&
      checkIn.completed &&
      (habitId === undefined || checkIn.habit === habitId),
  );
  const selectedHabitNames = selectedCheckIns.map(
    (checkIn) =>
      habits.find((habit) => habit.id === checkIn.habit)?.name ??
      `Habit #${checkIn.habit}`,
  );
  const selectedMonthLabel = new Date(year, month, 1).toLocaleDateString(
    "en-US",
    { month: "long", year: "numeric" },
  );

  function selectMonth(nextMonth: number) {
    setMonth(nextMonth);
    const safeDay = Math.min(
      today.getDate(),
      new Date(year, nextMonth + 1, 0).getDate(),
    );
    setSelectedDate(dateKey(new Date(year, nextMonth, safeDay)));
  }

  function selectYear(nextYear: number) {
    setYear(nextYear);
    const safeDay = Math.min(
      today.getDate(),
      new Date(nextYear, month + 1, 0).getDate(),
    );
    setSelectedDate(dateKey(new Date(nextYear, month, safeDay)));
  }

  return (
    <section
      className={`${styles.panel} ${styles.heatmapPanel} ${styles.activityMatrixPanel}`}
    >
      <div className={`${styles.panelHeading} ${styles.activityMatrixHeading}`}>
        <div>
          <span className={styles.eyebrow}>CONSISTENCY</span>
          <h2>Activity calendar</h2>
          <p>Choose a day to see which habits you completed.</p>
        </div>
        <label className={styles.activityYearPicker}>
          <span className={styles.srOnly}>Calendar year</span>
          <select
            value={year}
            onChange={(event) => selectYear(Number(event.target.value))}
          >
            {years.map((availableYear) => (
              <option key={availableYear} value={availableYear}>
                {availableYear}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div
        className={styles.activityMonthTabs}
        aria-label="Choose calendar month"
      >
        {MONTHS.map((monthName, index) => (
          <button
            type="button"
            key={monthName}
            className={month === index ? styles.activityMonthActive : ""}
            aria-pressed={month === index}
            onClick={() => selectMonth(index)}
          >
            {monthName}
          </button>
        ))}
      </div>

      <div className={styles.activityMatrixScroll}>
        <table className={styles.activityMatrix}>
          <thead>
            <tr>
              <th className={styles.activityHabitColumn} scope="col">
                HABIT
              </th>
              {Array.from({ length: daysInMonth }, (_, index) => index + 1).map(
                (day) => (
                  <th
                    key={day}
                    className={styles.activityDayHeading}
                    scope="col"
                  >
                    {day}
                  </th>
                ),
              )}
              <th className={styles.activityTotalColumn} scope="col">
                TOTAL
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleHabits.length === 0 ? (
              <tr>
                <td
                  colSpan={daysInMonth + 2}
                  className={styles.activityEmptyRow}
                >
                  {habits.length === 0
                    ? "No habits yet. Add your first habit."
                    : "No matching habit."}
                </td>
              </tr>
            ) : (
              visibleHabits.map((habit) => {
                const completedDates =
                  completedByHabit.get(habit.id) ?? new Set<string>();
                const createdDate = habit.created_at?.slice(0, 10) ?? "0000-00-00";

                return (
                  <tr key={habit.id}>
                    <th
                      className={styles.activityHabitName}
                      scope="row"
                      title={habit.name}
                    >
                      <span>{habit.name}</span>
                      <small>{habit.category}</small>
                    </th>
                    {Array.from(
                      { length: daysInMonth },
                      (_, index) => index + 1,
                    ).map((day) => {
                      const cellDate = dateKey(new Date(year, month, day));
                      const isFuture = cellDate > todayKey;
                      const isExcluded = cellDate < createdDate;
                      const isCompleted = completedDates.has(cellDate);
                      const status = isExcluded
                        ? "excluded"
                        : isFuture
                          ? "future"
                          : isCompleted
                            ? "completed"
                            : "missed";
                      const statusClass = {
                        completed: styles.activityDayCompleted,
                        missed: styles.activityDayMissed,
                        future: styles.activityDayFuture,
                        excluded: styles.activityDayExcluded,
                      }[status];

                      return (
                        <td key={cellDate}>
                          <button
                            type="button"
                            className={[
                              styles.activityDayCell,
                              statusClass,
                              selectedDate === cellDate
                                ? styles.activityDaySelected
                                : "",
                            ].join(" ")}
                            disabled={isFuture || isExcluded}
                            onClick={() => setSelectedDate(cellDate)}
                            title={`${habit.name} · ${cellDate} · ${status}`}
                            aria-label={`${habit.name}, ${cellDate}: ${status}`}
                            aria-pressed={selectedDate === cellDate}
                          >
                            {isCompleted
                              ? "✓"
                              : status === "missed"
                                ? "×"
                                : status === "excluded"
                                  ? "⊘"
                                  : ""}
                          </button>
                        </td>
                      );
                    })}
                    <td className={styles.activityTotalCell}>
                      {completedDates.size}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className={styles.activityMatrixLegend} aria-label="Activity legend">
        <span>
          <i className={styles.legendCompleted} /> Completed
        </span>
        <span>
          <i className={styles.legendMissed} /> Missed
        </span>
        <span>
          <i className={styles.legendFuture} /> Future
        </span>
        <span>
          <i className={styles.legendExcluded} /> Excluded
        </span>
      </div>

      <div className={styles.heatmapDetail} aria-live="polite">
        <strong>{selectedDate}</strong>
        {selectedHabitNames.length > 0 ? (
          <ul>
            {selectedHabitNames.map((name, index) => (
              <li key={`${name}-${index}`}>{name}</li>
            ))}
          </ul>
        ) : (
          <p>No completed habits recorded on this date.</p>
        )}
      </div>
      <p className={styles.activityMatrixCaption}>
        {selectedMonthLabel} · Green means completed, yellow means no check-in
        recorded, and grey means the habit had not started yet.
      </p>
    </section>
  );
}
