// Pure chat helpers (no browser APIs) so they can be unit-tested and reused
// when chats move from browser storage to the database.

export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  createdAt: number;
}

export interface Chat {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export const PLACEHOLDER_REPLY =
  "Replies are on their way — once the AI is connected, you'll see a few short, simple reasons here.";

export const MAX_NAME_LENGTH = 60;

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
