// Pure chat helpers (no browser APIs) so they can be unit-tested and reused
// when chats move from browser storage to the database.

export type ChatRole = "user" | "assistant";

/** "pending" = waiting for the AI, "error" = the AI reply failed (text holds the reason). */
export type MessageStatus = "pending" | "error";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  createdAt: number;
  status?: MessageStatus;
}

export interface Chat {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

/** Old stand-in reply from before the AI was connected; never sent back to the AI. */
export const PLACEHOLDER_REPLY =
  "Replies are on their way — once the AI is connected, you'll see a few short, simple reasons here.";

export const INTERRUPTED_REPLY = "This reply was interrupted. Try again.";

export const MAX_NAME_LENGTH = 60;
export const MAX_MESSAGE_LENGTH = 2000;
/** How many earlier messages the AI sees, so long chats stay fast and cheap. */
export const HISTORY_LIMIT = 12;

/** Name used when the person didn't give one: the first few words of what they wrote. */
export function defaultChatName(firstMessage: string): string {
  const words = firstMessage.trim().replace(/\s+/g, " ").split(" ").filter(Boolean);
  if (words.length === 0) return "Untitled chat";
  const short = words.slice(0, 5).join(" ");
  return words.length > 5 ? `${short}…` : short;
}

/** Returns the cleaned name, or null when the new name is empty (keep the old one). */
export function cleanChatName(name: string): string | null {
  const cleaned = name.trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH);
  return cleaned.length > 0 ? cleaned : null;
}

export function renameChat(chats: Chat[], id: string, name: string, now: number): Chat[] {
  const cleaned = cleanChatName(name);
  if (!cleaned) return chats;
  return chats.map((c) => (c.id === id ? { ...c, name: cleaned, updatedAt: now } : c));
}

export function sortByRecent(chats: Chat[]): Chat[] {
  return [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function deleteChat(chats: Chat[], id: string): Chat[] {
  return chats.filter((c) => c.id !== id);
}

/** How long a reply may stay "waiting" before we treat it as interrupted. */
export const PENDING_TIMEOUT_MS = 3 * 60 * 1000;

/**
 * Replies still "pending" long after they were asked for will never finish
 * (the tab closed, the connection dropped); show them as interrupted so they can be retried.
 * Without `now`, every pending reply counts as stale.
 */
export function markInterrupted(chats: Chat[], now?: number): Chat[] {
  const stale = (m: ChatMessage) =>
    m.status === "pending" && (now === undefined || now - m.createdAt > PENDING_TIMEOUT_MS);
  return chats.map((c) =>
    c.messages.some(stale)
      ? {
          ...c,
          messages: c.messages.map((m) =>
            stale(m) ? { ...m, status: "error" as const, text: INTERRUPTED_REPLY } : m,
          ),
        }
      : c,
  );
}

/** Database row shapes, kept loose so this file has no dependency on the database client. */
export interface ChatRow {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  messages?: MessageRow[] | null;
}

export interface MessageRow {
  id: string;
  role: string;
  text: string;
  status: string | null;
  created_at: string;
  seq: number;
}

export function rowToMessage(row: MessageRow): ChatMessage {
  const status = row.status === "pending" || row.status === "error" ? row.status : undefined;
  return {
    id: row.id,
    role: row.role === "assistant" ? "assistant" : "user",
    text: row.text,
    createdAt: Date.parse(row.created_at),
    ...(status ? { status } : {}),
  };
}

/** Turns a chat row (with its messages) into a Chat, messages oldest first. */
export function rowToChat(row: ChatRow): Chat {
  const messages = [...(row.messages ?? [])]
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.seq - b.seq)
    .map(rowToMessage);
  return {
    id: row.id,
    name: row.name,
    createdAt: Date.parse(row.created_at),
    updatedAt: Date.parse(row.updated_at),
    messages,
  };
}

/**
 * Cleans chats saved in the browser before they are copied into an account:
 * drops empty or broken chats, gives names a safe length, and turns replies
 * that were still waiting into "interrupted" ones.
 */
export function prepareLocalImport(raw: unknown): Chat[] {
  if (!Array.isArray(raw)) return [];
  const chats: Chat[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const c = item as Partial<Chat>;
    if (!Array.isArray(c.messages)) continue;
    const messages = c.messages.filter(
      (m): m is ChatMessage =>
        !!m && (m.role === "user" || m.role === "assistant") && typeof m.text === "string",
    );
    if (!messages.some((m) => m.role === "user")) continue;
    const firstUser = messages.find((m) => m.role === "user")?.text ?? "";
    const createdAt = typeof c.createdAt === "number" ? c.createdAt : Date.now();
    chats.push({
      id: String(c.id ?? ""),
      name: cleanChatName(String(c.name ?? "")) ?? defaultChatName(firstUser),
      createdAt,
      updatedAt: typeof c.updatedAt === "number" ? c.updatedAt : createdAt,
      messages: messages.map((m, i) => ({
        ...m,
        text: m.text.slice(0, MAX_STORED_TEXT),
        createdAt: typeof m.createdAt === "number" ? m.createdAt : createdAt + i,
      })),
    });
  }
  return markInterrupted(chats);
}

/** Longest message the database accepts. */
export const MAX_STORED_TEXT = 8000;

export interface HistoryItem {
  role: ChatRole;
  text: string;
}

/**
 * The conversation the AI should see before the given reply: only finished
 * messages (no pending, failed or old placeholder replies), most recent last.
 */
export function historyBefore(chat: Chat, replyId: string): HistoryItem[] {
  const idx = chat.messages.findIndex((m) => m.id === replyId);
  const earlier = idx === -1 ? chat.messages : chat.messages.slice(0, idx);
  return earlier
    .filter((m) => !m.status && !(m.role === "assistant" && m.text === PLACEHOLDER_REPLY))
    .map((m) => ({ role: m.role, text: m.text.slice(0, MAX_MESSAGE_LENGTH) }))
    .slice(-HISTORY_LIMIT);
}

export interface ParsedReply {
  reasons: string[];
  tip: string | null;
  other: string[];
}

/** Splits the AI's reply into bullet reasons and an optional "Try:" tip. */
export function parseReply(text: string): ParsedReply {
  const reasons: string[] = [];
  const other: string[] = [];
  let tip: string | null = null;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\*\*|__/g, "").trim();
    if (!line) continue;
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    const tipMatch = line.match(/^try:\s*(.*)$/i);
    if (tipMatch) tip = tipMatch[1]?.trim() || null;
    else if (bullet) reasons.push(bullet[1]?.trim() ?? "");
    else other.push(line);
  }
  return { reasons: reasons.filter(Boolean), tip, other };
}
