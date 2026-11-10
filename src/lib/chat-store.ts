import { useSyncExternalStore } from "react";

import {
  PLACEHOLDER_REPLY,
  cleanChatName,
  defaultChatName,
  renameChat as renameInList,
  sortByRecent,
  type Chat,
  type ChatMessage,
} from "./chats";

// Browser-only store for now. Every browser access happens inside functions
// that run after hydration or in event handlers.
const STORAGE_KEY = "sotto-voce.chats.v1";
const EMPTY: Chat[] = [];

let cache: Chat[] | null = null;
const listeners = new Set<() => void>();

function read(): Chat[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Chat[]) : [];
    cache = Array.isArray(parsed) ? sortByRecent(parsed) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: Chat[]) {
  cache = sortByRecent(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Storage full or blocked — keep the in-memory copy so the session still works.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useChats(): Chat[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function useChat(id: string): Chat | undefined {
  const chats = useChats();
  return chats.find((c) => c.id === id);
}

function makeMessage(role: ChatMessage["role"], text: string): ChatMessage {
  return { id: crypto.randomUUID(), role, text, createdAt: Date.now() };
}

export function createChat(input: { name?: string; firstMessage: string }): Chat {
  const now = Date.now();
  const chat: Chat = {
    id: crypto.randomUUID().slice(0, 8),
    name: cleanChatName(input.name ?? "") ?? defaultChatName(input.firstMessage),
    createdAt: now,
    updatedAt: now,
    messages: [makeMessage("user", input.firstMessage.trim()), makeMessage("assistant", PLACEHOLDER_REPLY)],
  };
  write([chat, ...read()]);
  return chat;
}

export function addMessage(chatId: string, text: string) {
  const now = Date.now();
  write(
    read().map((c) =>
      c.id === chatId
        ? {
            ...c,
            updatedAt: now,
            messages: [...c.messages, makeMessage("user", text.trim()), makeMessage("assistant", PLACEHOLDER_REPLY)],
          }
        : c,
    ),
  );
}

export function renameChat(chatId: string, name: string) {
  write(renameInList(read(), chatId, name, Date.now()));
}

export function deleteChat(chatId: string) {
  write(read().filter((c) => c.id !== chatId));
}
