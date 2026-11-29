import type { User } from "@supabase/supabase-js";
import { createContext, useContext } from "react";

export const RECOVERY_KEY = "sotto-voce.password-recovery";
export const AuthUserContext = createContext<{
  user: User | null | undefined;
  recovery: boolean;
  finishRecovery: () => void;
}>({ user: undefined, recovery: false, finishRecovery: () => {} });

/** Display-only identity from the single root auth subscriber. Route access uses getUser(). */
export function useAuthUser() {
  return useContext(AuthUserContext).user;
}

export function usePasswordRecovery() {
  return useContext(AuthUserContext);
}
