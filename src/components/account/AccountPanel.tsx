import { Button } from "@/components/ui/button";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { toast } from "sonner";

import { EditableName } from "@/components/chat/EditableName";
import { supabase } from "@/integrations/supabase/client";
import { resetChats } from "@/lib/chat-store";
import { cleanChatName } from "@/lib/chats";
import { cn } from "@/lib/utils";

interface AccountUser {
  id: string;
  email?: string | null;
}

const profileKey = (userId: string) => ["profile", userId] as const;

export function useProfile(user: AccountUser) {
  return useQuery({
    queryKey: profileKey(user.id),
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function displayNameFor(user: AccountUser, profileName?: string | null) {
  return profileName?.trim() || user.email?.split("@")[0] || "You";
}

/** Signs out and clears everything that belonged to the account. */
export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    resetChats();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
}

/** Who is signed in, with an editable display name and a sign-out button. */
export function AccountPanel({ user, className }: { user: AccountUser; className?: string }) {
  const queryClient = useQueryClient();
  const { data: profile } = useProfile(user);
  const signOut = useSignOut();
  const name = displayNameFor(user, profile?.display_name);

  const rename = async (next: string) => {
    const cleaned = cleanChatName(next);
    if (!cleaned || cleaned === profile?.display_name) return;
    queryClient.setQueryData(profileKey(user.id), { display_name: cleaned });
    const { error } = await supabase.from("profiles").upsert({ id: user.id, display_name: cleaned });
    if (error) {
      console.error("Couldn't save display name", error);
      toast.error("Couldn't save your name. Try again.");
    }
    void queryClient.invalidateQueries({ queryKey: profileKey(user.id) });
  };

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent font-display text-lg text-accent-foreground">
        {name[0]?.toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <EditableName name={name} onRename={(n) => void rename(n)} inputClassName="text-sm font-medium text-sidebar-foreground" />
        {user.email && <p className="truncate text-xs text-muted-foreground">{user.email}</p>}
      </div>
      <Button variant="ghost"
        type="button"
        onClick={() => void signOut()}
        aria-label="Sign out"
        title="Sign out"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      >
        <LogOut className="h-4 w-4" />
      </Button>
    </div>
  );
}
