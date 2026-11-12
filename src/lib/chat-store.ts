import { useSyncExternalStore } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";

import {
  cleanChatName,
  defaultChatName,
  deleteChat as deleteFromList,
  markInterrupted,
  prepareLocalImport,
  renameChat as renameInList,
  rowToChat,
  sortByRecent,
  type Chat,
  type ChatMessage,
} from "./chats";

// Chats live in the database (one set per signed-in person). This module keeps an
// in-memory copy so screens update instantly; every change is also written to the
// database. All database and browser access happens in functions called from
// effects or event handlers, never during render or module load.

export type ChatsStatus = "idle" | "loading" | "ready" | "error";

interface StoreState {
  userId: string | null;
  status: ChatsStatus;
  chats: Chat[];
}

const INITIAL: StoreState = { userId: null, status: "idle", chats: [] };
const LEGACY_STORAGE_KEY = "sotto-voce.chats.v1";
const CHAT_SELECT = "id, name, created_at, updated_at, messages(id, role, text, status, created_at, seq)";

let state: StoreState = INITIAL;
let loadToken = 0;
const listeners = new Set<() => void>();

function setState(next: Partial<StoreState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function setChats(update: (chats: Chat[]) => Chat[]) {
  setState({ chats: sortByRecent(update(state.chats)) });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useChatStore(): StoreState {
  return useSyncExternalStore(subscribe, () => state, () => INITIAL);
}

export function useChats(): Chat[] {
  return useChatStore().chats;
}

export function useChat(id: string): Chat | undefined {
  return useChats().find((c) => c.id === id);
}

export function getChat(id: string): Chat | undefined {
  return state.chats.find((c) => c.id === id);
}

/** Clears everything in memory, e.g. on sign-out. */
export function resetChats() {
  loadToken++;
  state = INITIAL;
  listeners.forEach((l) => l());
}

const iso = (ms: number) => new Date(ms).toISOString();

/** Copies chats saved in this browser (before accounts existed) into the signed-in account, once. */
async function importLocalChats(): Promise<number> {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
  } catch {
    return 0;
  }
  if (!raw) return 0;
  let local: Chat[] = [];
  try {
    local = prepareLocalImport(JSON.parse(raw));
  } catch {
    local = [];
  }
  if (local.length === 0) {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    return 0;
  }

  const chatRows = local.map((c) => ({ ...c, newId: crypto.randomUUID() }));
  const { error: chatError } = await supabase.from("chats").insert(
    chatRows.map((c) => ({ id: c.newId, name: c.name, created_at: iso(c.createdAt), updated_at: iso(c.updatedAt) })),
  );
  if (chatError) throw chatError;

  const messageRows = chatRows.flatMap((c) =>
    c.messages.map((m) => ({
      chat_id: c.newId,
      role: m.role,
      text: m.text,
      status: m.status ?? null,
      created_at: iso(m.createdAt),
    })),
  );
  if (messageRows.length > 0) {
    const { error: messageError } = await supabase.from("messages").insert(messageRows);
    if (messageError) throw messageError;
  }
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  return local.length;
}

/** Loads the signed-in person's chats. Safe to call repeatedly; only reloads for a new person or after a failure. */
export async function loadChats(userId: string, opts?: { force?: boolean }) {
  if (!opts?.force && state.userId === userId && (state.status === "loading" || state.status === "ready")) return;
  const token = ++loadToken;
  setState({ userId, status: "loading", ...(state.userId === userId ? {} : { chats: [] }) });

  try {
    const imported = await importLocalChats();
    if (imported > 0) {
      toast.success(
        imported === 1 ? "Moved 1 saved chat into your account." : `Moved ${imported} saved chats into your account.`,
      );
    }
  } catch (err) {
    console.error("Couldn't move browser chats into the account", err);
    toast.error("Couldn't move the chats saved in this browser. We'll try again next time.");
  }

  const { data, error } = await supabase.from("chats").select(CHAT_SELECT).order("updated_at", { ascending: false });
  if (token !== loadToken) return; // signed out or switched person meanwhile
  if (error) {
    console.error("Couldn't load chats", error);
    setState({ status: "error" });
    return;
  }
  setState({ status: "ready", chats: sortByRecent(markInterrupted((data ?? []).map(rowToChat), Date.now())) });
}

function makeMessage(role: ChatMessage["role"], text: string, createdAt: number, status?: ChatMessage["status"]): ChatMessage {
  return { id: crypto.randomUUID(), role, text, createdAt, ...(status ? { status } : {}) };
}

function saveFailed(err: unknown, message: string) {
  console.error(message, err);
  toast.error(message);
}

/**
 * Creates the chat with the first message and an empty reply waiting for the AI.
 * `saved` resolves once the database has it (the AI can only be asked after that).
 */
export function createChat(input: { name?: string; firstMessage: string }): {
  chat: Chat;
  replyId: string;
  saved: Promise<void>;
} {
  const now = Date.now();
  const userMessage = makeMessage("user", input.firstMessage.trim(), now);
  const reply = makeMessage("assistant", "", now + 1, "pending");
  const chat: Chat = {
    id: crypto.randomUUID(),
    name: cleanChatName(input.name ?? "") ?? defaultChatName(input.firstMessage),
    createdAt: now,
    updatedAt: now + 1,
    messages: [userMessage, reply],
  };
  setChats((chats) => [chat, ...chats]);

  const saved = (async () => {
    const { error: chatError } = await supabase
      .from("chats")
      .insert({ id: chat.id, name: chat.name, created_at: iso(now), updated_at: iso(now + 1) });
    if (chatError) throw chatError;
    const { error } = await supabase.from("messages").insert(
      [userMessage, reply].map((m) => ({
        id: m.id,
        chat_id: chat.id,
        role: m.role,
        text: m.text,
        status: m.status ?? null,
        created_at: iso(m.createdAt),
      })),
    );
    if (error) throw error;
  })().catch((err) => {
    saveFailed(err, "Couldn't save this chat. Check your connection and try again.");
    setChats((chats) => deleteFromList(chats, chat.id));
    void supabase.from("chats").delete().eq("id", chat.id);
    throw err;
  });

  return { chat, replyId: reply.id, saved };
}

/** Adds the person's message plus a reply waiting for the AI. */
export function addMessage(chatId: string, text: string): { replyId: string; saved: Promise<void> } {
  const now = Date.now();
  const userMessage = makeMessage("user", text.trim(), now);
  const reply = makeMessage("assistant", "", now + 1, "pending");
  setChats((chats) =>
    chats.map((c) => (c.id === chatId ? { ...c, updatedAt: now + 1, messages: [...c.messages, userMessage, reply] } : c)),
  );

  const saved = (async () => {
    const { error } = await supabase.from("messages").insert(
      [userMessage, reply].map((m) => ({
        id: m.id,
        chat_id: chatId,
        role: m.role,
        text: m.text,
        status: m.status ?? null,
        created_at: iso(m.createdAt),
      })),
    );
    if (error) throw error;
  })().catch((err) => {
    saveFailed(err, "Couldn't save your message. Check your connection and try again.");
    setChats((chats) =>
      chats.map((c) =>
        c.id === chatId ? { ...c, messages: c.messages.filter((m) => m.id !== userMessage.id && m.id !== reply.id) } : c,
      ),
    );
    throw err;
  });

  return { replyId: reply.id, saved };
}

function updateMessage(chatId: string, messageId: string, patch: (m: ChatMessage) => ChatMessage) {
  setChats((chats) =>
    chats.map((c) =>
      c.id === chatId ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? patch(m) : m)) } : c,
    ),
  );
}

// The server writes AI replies to the database itself; these only update the screen.
export function resolveReply(chatId: string, messageId: string, text: string) {
  updateMessage(chatId, messageId, ({ status: _status, ...m }) => ({ ...m, text }));
}

export function failReply(chatId: string, messageId: string, reason: string) {
  updateMessage(chatId, messageId, (m) => ({ ...m, text: reason, status: "error" }));
}

export function markReplyPending(chatId: string, messageId: string) {
  updateMessage(chatId, messageId, (m) => ({ ...m, text: "", status: "pending" }));
}

export async function renameChat(chatId: string, name: string) {
  const cleaned = cleanChatName(name);
  const before = getChat(chatId);
  if (!cleaned || !before || cleaned === before.name) return;
  setChats((chats) => renameInList(chats, chatId, cleaned, Date.now()));
  const { error } = await supabase.from("chats").update({ name: cleaned }).eq("id", chatId);
  if (error) {
    saveFailed(error, "Couldn't rename this chat. Try again.");
    setChats((chats) => renameInList(chats, chatId, before.name, before.updatedAt));
  }
}

export async function deleteChat(chatId: string) {
  const before = getChat(chatId);
  setChats((chats) => deleteFromList(chats, chatId));
  const { error } = await supabase.from("chats").delete().eq("id", chatId);
  if (error) {
    saveFailed(error, "Couldn't delete this chat. Try again.");
    if (before) setChats((chats) => [before, ...chats]);
  }
}
