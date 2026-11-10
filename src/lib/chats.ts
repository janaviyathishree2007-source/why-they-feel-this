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

/** Replies left "pending" from an earlier visit will never finish; show them as interrupted. */
export function markInterrupted(chats: Chat[]): Chat[] {
  return chats.map((c) =>
    c.messages.some((m) => m.status === "pending")
      ? {
          ...c,
          messages: c.messages.map((m) =>
            m.status === "pending" ? { ...m, status: "error" as const, text: INTERRUPTED_REPLY } : m,
          ),
        }
      : c,
  );
}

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
