"use client";

/* eslint-disable @next/next/no-img-element */

/**
 * Story Picker
 *
 * The account's live stories (Instagram only returns a story for the 24 hours
 * it is up), selectable. Fetches from /api/instagram/stories, never cached:
 * a story posted a minute ago has to show up on refresh.
 */

import { useI18n } from "@/lib/i18n/provider";
import { useCallback, useEffect, useState } from "react";

export const STORY_LIFETIME_MS = 24 * 60 * 60 * 1000;

export interface InstagramStory {
  id: string;
  media_type: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp: string;
}

interface StoryPickerProps {
  selectedStoryId: string | null;
  instagramAccountId?: string | null;
  /** Current time, owned by the caller so every countdown ticks together. */
  now: number | null;
  onSelect: (story: InstagramStory) => void;
}

export function storyThumb(story: InstagramStory): string | undefined {
  return story.thumbnail_url ?? story.media_url;
}

export function hoursLeft(timestamp: string, now: number): number {
  const posted = Date.parse(timestamp);
  if (Number.isNaN(posted)) return 0;
  return Math.max(0, Math.ceil((posted + STORY_LIFETIME_MS - now) / 3_600_000));
}

export default function StoryPicker({
  selectedStoryId,
  instagramAccountId,
  now,
  onSelect,
}: StoryPickerProps) {
  const { t } = useI18n();
  const [stories, setStories] = useState<InstagramStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; detail?: string } | null>(
    null
  );

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (instagramAccountId) params.set("instagramAccountId", instagramAccountId);
    setLoading(true);
    setError(null);
    return fetch(`/api/instagram/stories${params.size ? `?${params}` : ""}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setStories(data.data ?? []);
        else
          setError({
            message: data.error ?? "Failed to fetch Instagram stories",
            detail: data.detail,
          });
      })
      .catch(() => setError({ message: "Failed to fetch Instagram stories" }))
      .finally(() => setLoading(false));
  }, [instagramAccountId]);

  useEffect(() => {
    // Loading on mount (and on account change) is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const refresh = (
    <button
      type="button"
      onClick={() => void load()}
      disabled={loading}
      className="text-xs font-medium text-accent hover:underline disabled:opacity-50"
    >
      {t("Refresh stories")}
    </button>
  );

  if (loading) {
    return (
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="aspect-[9/16] rounded bg-surface" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-1 py-4 text-center">
        <p className="text-sm text-muted">
          {error.message === "Failed to fetch Instagram stories"
            ? t("Couldn't load your stories.")
            : error.message}
        </p>
        {error.detail && (
          <p className="break-words text-[11px] text-zinc-500">{error.detail}</p>
        )}
        <p className="text-xs text-zinc-500">
          {t("You can still trigger on replies to any story.")}
        </p>
        {refresh}
      </div>
    );
  }

  if (stories.length === 0) {
    return (
      <div className="space-y-1 py-4 text-center">
        <p className="text-sm text-muted">{t("No live stories right now.")}</p>
        <p className="text-xs text-zinc-500">
          {t("Post the story on Instagram first, then pick it here.")}
        </p>
        {refresh}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs text-muted">
          {t("{count} live stories", { count: stories.length })}
        </span>
        {refresh}
      </div>
      <div className="grid max-h-80 auto-rows-min grid-cols-3 content-start gap-2 overflow-y-auto p-1 sm:grid-cols-4">
        {stories.map((story) => {
          const isSelected = selectedStoryId === story.id;
          const thumb = storyThumb(story);
          const posted = new Date(story.timestamp);
          return (
            <button
              key={story.id}
              type="button"
              onClick={() => onSelect(story)}
              aria-pressed={isSelected}
              className={`relative aspect-[9/16] overflow-hidden rounded border-2 ${
                isSelected
                  ? "border-accent"
                  : "border-border hover:border-border-hover"
              }`}
            >
              {thumb ? (
                <img
                  src={thumb}
                  alt={t("Instagram story")}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-surface">
                  <span className="text-xs text-muted">{t("No image")}</span>
                </div>
              )}
              <span className="absolute inset-x-0 top-0 bg-black/55 px-1 py-0.5 text-[10px] leading-tight text-white">
                {!Number.isNaN(posted.getTime()) && (
                  <span className="block">
                    {posted.toLocaleTimeString(undefined, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                )}
                {now !== null && (
                  <span className="block opacity-80">
                    {t("{hours}h left", { hours: hoursLeft(story.timestamp, now) })}
                  </span>
                )}
              </span>
              {isSelected && (
                <span className="absolute inset-x-0 bottom-0 bg-accent py-1 text-xs text-white">
                  {t("Selected")}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
