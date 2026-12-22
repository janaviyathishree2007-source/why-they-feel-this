import { useSyncExternalStore } from "react";
import { toast } from "sonner";

import { importedId } from "./legacy-import";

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
  type MessageRow,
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
const CHAT_SELECT = "id, name, created_at, updated_at";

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
async function importLocalChats(userId: string, token: number): Promise<number> {
  const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!raw) return 0;
  let local: Chat[];
  try { local = prepareLocalImport(JSON.parse(raw)); }
  catch { throw new Error("The saved browser chats could not be read."); }
  if (!local.length) return 0;

  for (let i = 0; i < local.length; i++) {
    const chat = local[i];
    if (!chat || token !== loadToken) return 0;
    const id = await importedId(userId, `chat:${chat.id}:${chat.createdAt}:${i}`);
    if (token !== loadToken) return 0;
    const { error } = await supabase.from("chats").upsert({
      id, user_id: userId, name: chat.name,
      created_at: iso(chat.createdAt), updated_at: iso(chat.updatedAt),
    }, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw error;
    const rows = await Promise.all(chat.messages.map(async (message, index) => ({
      id: await importedId(userId, `message:${id}:${message.id}:${index}`),
      user_id: userId, chat_id: id, role: message.role, text: message.text,
      status: message.status ?? null, created_at: iso(message.createdAt),
    })));
    for (let offset = 0; offset < rows.length; offset += 200) {
      if (token !== loadToken) return 0;
      const { error: messageError } = await supabase.from("messages")
        .upsert(rows.slice(offset, offset + 200), { onConflict: "id", ignoreDuplicates: true });
      if (messageError) throw messageError;
    }
  }
  if (token !== loadToken) return 0;
  // Never remove a different set written by another tab during the copy.
  if (window.localStorage.getItem(LEGACY_STORAGE_KEY) === raw) window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  return local.length;
}

/** Loads the signed-in person's chats. Safe to call repeatedly; only reloads for a new person or after a failure. */
export async function loadChats(userId: string, opts?: { force?: boolean }) {
  if (!opts?.force && state.userId === userId && (state.status === "loading" || state.status === "ready")) return;
  const token = ++loadToken;
  setState({ userId, status: "loading", ...(state.userId === userId ? {} : { chats: [] }) });

  try {
    const imported = await importLocalChats(userId, token);
    if (token !== loadToken) return;
    if (imported > 0) {
      toast.success(
        imported === 1 ? "Moved 1 saved chat into your account." : `Moved ${imported} saved chats into your account.`,
      );
    }
  } catch (err) {
    if (token !== loadToken) return;
    console.error("Couldn't move browser chats into the account", err);
    toast.error("Couldn't move the chats saved in this browser. We'll try again next time.");
  }

  try {
    const chatRows = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from("chats").select(CHAT_SELECT)
        .eq("user_id", userId).order("updated_at", { ascending: false }).order("id")
        .range(offset, offset + 499);
      if (token !== loadToken) return;
      if (error) throw error;
      chatRows.push(...(data ?? []));
      if (!data || data.length < 500) break;
    }
    const messageRows: (MessageRow & { chat_id: string })[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from("messages")
        .select("id, chat_id, role, text, status, created_at, seq")
        .eq("user_id", userId).order("seq").range(offset, offset + 499);
      if (token !== loadToken) return;
      if (error) throw error;
      messageRows.push(...(data ?? []));
      if (!data || data.length < 500) break;
    }
    const chats = chatRows.map((row) => rowToChat({
      ...row, messages: messageRows.filter((m) => m.chat_id === row.id),
    }));
    setState({ status: "ready", chats: sortByRecent(markInterrupted(chats, Date.now())) });
  } catch (error) {
    if (token !== loadToken) return;
    console.error("Couldn't load chats", error);
    setState({ status: "error" });
  }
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
  const userId = state.userId;
  if (!userId || state.status !== "ready") throw new Error("Your chats are still loading.");
  const token = loadToken;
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
      .insert({ id: chat.id, user_id: userId, name: chat.name, created_at: iso(now), updated_at: iso(now + 1) });
    if (chatError) throw chatError;
    if (token !== loadToken) throw new Error("The account changed while saving.");
    const { error } = await supabase.from("messages").insert(
      [userMessage, reply].map((m) => ({
        id: m.id,
        user_id: userId,
        chat_id: chat.id,
        role: m.role,
        text: m.text,
        status: m.status ?? null,
        created_at: iso(m.createdAt),
      })),
    );
    if (error) throw error;
  })().catch((err) => {
    if (token !== loadToken) throw err;
    saveFailed(err, "Couldn't save this chat. Check your connection and try again.");
    setChats((chats) => deleteFromList(chats, chat.id));
    void supabase.from("chats").delete().eq("id", chat.id).eq("user_id", userId);
    throw err;
  });

  return { chat, replyId: reply.id, saved };
}

/** Adds the person's message plus a reply waiting for the AI. */
export function addMessage(chatId: string, text: string): { replyId: string; saved: Promise<void> } {
  const userId = state.userId;
  if (!userId || state.status !== "ready") throw new Error("Your chats are still loading.");
  const token = loadToken;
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
        user_id: userId,
        chat_id: chatId,
        role: m.role,
        text: m.text,
        status: m.status ?? null,
        created_at: iso(m.createdAt),
      })),
    );
    if (error) throw error;
  })().catch((err) => {
    if (token !== loadToken) throw err;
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
  const userId = state.userId;
  const token = loadToken;
  if (!userId) return;
  const cleaned = cleanChatName(name);
  const before = getChat(chatId);
  if (!cleaned || !before || cleaned === before.name) return;
  setChats((chats) => renameInList(chats, chatId, cleaned, Date.now()));
  const { error } = await supabase.from("chats").update({ name: cleaned, updated_at: iso(Date.now()) }).eq("id", chatId).eq("user_id", userId);
  if (token !== loadToken) return;
  if (error) {
    saveFailed(error, "Couldn't rename this chat. Try again.");
    setChats((chats) => renameInList(chats, chatId, before.name, before.updatedAt));
  }
}

export async function deleteChat(chatId: string): Promise<boolean> {
  const userId = state.userId;
  const token = loadToken;
  if (!userId) return false;
  try {
    const { error } = await supabase.from("chats").delete().eq("id", chatId).eq("user_id", userId);
    if (token !== loadToken) return false;
    if (error) throw error;
    setChats((chats) => deleteFromList(chats, chatId));
    return true;
  } catch (error) {
    if (token === loadToken) saveFailed(error, "Couldn't delete this chat. Try again.");
    return false;
  }
}
