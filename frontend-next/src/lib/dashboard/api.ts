"use client";

import { authenticatedApiFetch } from "@/lib/api/authenticated-fetch";

export interface HabitApiRecord {
  id: number;
  user_id: string;
  title: string;
  description: string;
  frequency: string;
  created_at: string;
  updated_at: string;
}

export interface Habit extends HabitApiRecord {
  name: string;
  category: string;
  time: string;
  icon: string;
  color: string;
  completed: boolean;
}

export interface CheckIn {
  id: number;
  habit: number;
  completed: boolean;
  note: string;
  date: string;
  created_at: string;
}

export interface StreakAnalytics {
  habit_id: number | null;
  current_streak: number;
  longest_streak: number;
}

interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export class DashboardApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "DashboardApiError";
  }
}

function getApiBaseUrl(): string {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  if (!apiUrl) {
    throw new Error("Set NEXT_PUBLIC_API_URL to the Django API base URL.");
  }
  return apiUrl;
}

function getErrorMessage(payload: unknown, fallback: string): string {
  if (typeof payload !== "object" || payload === null) return fallback;

  const errors = payload as Record<string, unknown>;
  for (const key of ["detail", "message", "date"]) {
    const value = errors[key];
    if (typeof value === "string" && value.trim()) return value;
    if (Array.isArray(value) && typeof value[0] === "string") {
      return value[0];
    }
  }

  return fallback;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await authenticatedApiFetch(
    `${getApiBaseUrl()}/api/${path}`,
    { ...options, headers },
  );

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    throw new DashboardApiError(
      getErrorMessage(
        payload,
        response.statusText || `Django API request failed (${response.status}).`,
      ),
      response.status,
    );
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

async function getAllPages<T>(path: string): Promise<T[]> {
  const records: T[] = [];
  let page = 1;

  while (true) {
    const response = await apiRequest<PaginatedResponse<T> | T[]>(
      `${path}?page=${page}&page_size=100`,
    );

    if (Array.isArray(response)) {
      records.push(...response);
      return records;
    }

    if (!Array.isArray(response.results)) {
      throw new Error(`The Django API returned an invalid ${path} response.`);
    }

    records.push(...response.results);
    if (!response.next || response.results.length === 0) return records;
    page += 1;
  }
}

function formatHabit(record: HabitApiRecord): Habit {
  return {
    ...record,
    name: record.title,
    category: record.frequency,
    time: "08:00",
    icon: "⭐",
    color: "green",
    completed: false,
  };
}

export async function getHabits(): Promise<Habit[]> {
  const records = await getAllPages<HabitApiRecord>("habits/");
  return records.map(formatHabit);
}

export async function createHabit(input: {
  name: string;
  category: string;
}): Promise<Habit> {
  const record = await apiRequest<HabitApiRecord>("habits/", {
    method: "POST",
    body: JSON.stringify({
      title: input.name.trim(),
      description: "",
      frequency: input.category,
    }),
  });

  return formatHabit(record);
}

export async function updateHabit(
  id: number,
  input: { name: string; category: string },
): Promise<Habit> {
  const record = await apiRequest<HabitApiRecord>(`habits/${id}/`, {
    method: "PATCH",
    body: JSON.stringify({
      title: input.name.trim(),
      frequency: input.category,
    }),
  });

  return formatHabit(record);
}

export async function deleteHabit(id: number): Promise<void> {
  await apiRequest<void>(`habits/${id}/`, { method: "DELETE" });
}

export async function getCheckIns(): Promise<CheckIn[]> {
  return getAllPages<CheckIn>("checkins/");
}

export async function createCheckIn(
  habitId: number,
  date: string,
): Promise<CheckIn> {
  return apiRequest<CheckIn>("checkins/", {
    method: "POST",
    body: JSON.stringify({
      habit: habitId,
      completed: true,
      note: "",
      date,
    }),
  });
}

export async function getStreakAnalytics(
  habitId?: number,
): Promise<StreakAnalytics> {
  const query = habitId === undefined ? "" : `?habit_id=${habitId}`;
  return apiRequest<StreakAnalytics>(
    `checkins/analytics/longest-streak/${query}`,
  );
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
