"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface UserProfile {
  id: string;
  full_name: string;
  phone: string;
  date_of_birth: string;
  gender: string;
  location: string;
  bio: string;
  avatar_url: string;
}

const PROFILE_FIELDS =
  "id, full_name, phone, date_of_birth, gender, location, bio, avatar_url";

function emptyProfile(user: {
  id: string;
  email?: string;
  user_metadata: Record<string, unknown>;
}): UserProfile {
  const metadataName = user.user_metadata.full_name;
  return {
    id: user.id,
    full_name:
      typeof metadataName === "string"
        ? metadataName
        : (user.email?.split("@")[0] ?? ""),
    phone: "",
    date_of_birth: "",
    gender: "",
    location: "",
    bio: "",
    avatar_url: "",
  };
}

function getProfileValue(
  value: unknown,
  fallback: string,
): string {
  return typeof value === "string" ? value : fallback;
}

function formatProfile(
  data: Record<string, unknown> | null,
  fallback: UserProfile,
): UserProfile {
  if (!data) return fallback;

  return {
    id: getProfileValue(data.id, fallback.id),
    full_name: getProfileValue(data.full_name, fallback.full_name),
    phone: getProfileValue(data.phone, ""),
    date_of_birth: getProfileValue(data.date_of_birth, ""),
    gender: getProfileValue(data.gender, ""),
    location: getProfileValue(data.location, ""),
    bio: getProfileValue(data.bio, ""),
    avatar_url: getProfileValue(data.avatar_url, ""),
  };
}

async function getAuthenticatedUser() {
  const { data, error } =
    await createSupabaseBrowserClient().auth.getUser();
  if (error) throw error;
  if (!data.user) {
    throw new Error("Sign in to manage your profile.");
  }
  return data.user;
}

export async function getProfile(): Promise<UserProfile> {
  const user = await getAuthenticatedUser();
  const fallback = emptyProfile(user);
  const { data, error } = await createSupabaseBrowserClient()
    .from("profiles")
    .select(PROFILE_FIELDS)
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw error;
  return formatProfile(data, fallback);
}

export async function updateProfile(
  updates: Partial<Omit<UserProfile, "id">>,
): Promise<UserProfile> {
  const user = await getAuthenticatedUser();
  const currentProfile = await getProfile();
  const profile: UserProfile = {
    ...currentProfile,
    ...updates,
    id: user.id,
  };

  const { data, error } = await createSupabaseBrowserClient()
    .from("profiles")
    .upsert(
      {
        ...profile,
        date_of_birth: profile.date_of_birth || null,
      },
      { onConflict: "id" },
    )
    .select(PROFILE_FIELDS)
    .single();

  if (error) throw error;
  return formatProfile(data, profile);
}

export async function uploadProfileAvatar(file: File): Promise<UserProfile> {
  const user = await getAuthenticatedUser();
  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const filePath = `${user.id}/avatar-${Date.now()}.${extension}`;
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.storage
    .from("avatars")
    .upload(filePath, file, { upsert: true, contentType: file.type });

  if (error) throw error;

  const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
  return updateProfile({ avatar_url: data.publicUrl });
}
