"use client";

import { Bookmark } from "lucide-react";
import { useSyncExternalStore } from "react";

const key = "portfolio-gallery:saved";
const changeEvent = "gallery-bookmarks-changed";
let sessionBookmarks: string | undefined;

function snapshot() {
  if (sessionBookmarks !== undefined) return sessionBookmarks;
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(changeEvent, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(changeEvent, update);
  };
}

function toggle(slug: string) {
  const saved = new Set(snapshot().split(",").filter(Boolean));
  if (saved.has(slug)) saved.delete(slug);
  else saved.add(slug);
  const next = [...saved].join(",");
  try {
    localStorage.setItem(key, next);
  } catch {
    sessionBookmarks = next;
  }
  window.dispatchEvent(new Event(changeEvent));
}

export function useBookmarks() {
  const saved = useSyncExternalStore(subscribe, snapshot, () => "");
  return new Set(saved.split(",").filter(Boolean));
}

export function BookmarkButton({ slug, title }: Readonly<{ slug: string; title: string }>) {
  const saved = useBookmarks().has(slug);
  return (
    <button className="icon-button bookmark" type="button" aria-pressed={saved}
      aria-label={title + " merken"} title={saved ? "Aus Merkliste entfernen" : "Merken"} onClick={() => toggle(slug)}>
      <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
