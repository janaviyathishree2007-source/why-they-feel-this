import { useSyncExternalStore } from "react";

import {
  cleanChatName,
  defaultChatName,
  deleteChat as deleteFromList,
  markInterrupted,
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
    cache = Array.isArray(parsed) ? sortByRecent(markInterrupted(parsed)) : [];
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

export function getChat(id: string): Chat | undefined {
  return read().find((c) => c.id === id);
}

function makeMessage(role: ChatMessage["role"], text: string, status?: ChatMessage["status"]): ChatMessage {
  return { id: crypto.randomUUID(), role, text, createdAt: Date.now(), ...(status ? { status } : {}) };
}

/** Creates the chat with the first message and an empty reply waiting for the AI. */
export function createChat(input: { name?: string; firstMessage: string }): { chat: Chat; replyId: string } {
  const now = Date.now();
  const reply = makeMessage("assistant", "", "pending");
  const chat: Chat = {
    id: crypto.randomUUID().slice(0, 8),
    name: cleanChatName(input.name ?? "") ?? defaultChatName(input.firstMessage),
    createdAt: now,
    updatedAt: now,
    messages: [makeMessage("user", input.firstMessage.trim()), reply],
  };
  write([chat, ...read()]);
  return { chat, replyId: reply.id };
}

/** Adds the person's message plus an empty reply waiting for the AI; returns the reply's id. */
export function addMessage(chatId: string, text: string): string {
  const now = Date.now();
  const reply = makeMessage("assistant", "", "pending");
  write(
    read().map((c) =>
      c.id === chatId
        ? { ...c, updatedAt: now, messages: [...c.messages, makeMessage("user", text.trim()), reply] }
        : c,
    ),
  );
  return reply.id;
}

function updateMessage(chatId: string, messageId: string, patch: (m: ChatMessage) => ChatMessage) {
  const chats = read();
  if (!chats.some((c) => c.id === chatId)) return; // deleted while waiting
  write(
    chats.map((c) =>
      c.id === chatId ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? patch(m) : m)) } : c,
    ),
  );
}

export function resolveReply(chatId: string, messageId: string, text: string) {
  updateMessage(chatId, messageId, ({ status: _status, ...m }) => ({ ...m, text }));
}

export function failReply(chatId: string, messageId: string, reason: string) {
  updateMessage(chatId, messageId, (m) => ({ ...m, text: reason, status: "error" }));
}

export function markReplyPending(chatId: string, messageId: string) {
  updateMessage(chatId, messageId, (m) => ({ ...m, text: "", status: "pending" }));
}

export function renameChat(chatId: string, name: string) {
  write(renameInList(read(), chatId, name, Date.now()));
}

export function deleteChat(chatId: string) {
  write(deleteFromList(read(), chatId));
}
