import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import type { ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { deleteChat } from "@/lib/chat-store";
import { cn } from "@/lib/utils";

interface DeleteChatButtonProps {
  chatId: string;
  name: string;
  /** Runs before the chat is removed, e.g. to leave its page first. */
  onDeleted?: () => void | Promise<void>;
  className?: string;
  children?: ReactNode;
}

/** Trash button that asks before removing a saved chat. */
export function DeleteChatButton({ chatId, name, onDeleted, className, children }: DeleteChatButtonProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost"
          type="button"
          aria-label={`Delete ${name}`}
          title="Delete chat"
          className={cn(
            "flex h-8 shrink-0 items-center justify-center gap-2 rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive",
            children ? "px-3 text-sm" : "w-8",
            className,
          )}
        >
          <Trash2 className="h-4 w-4" />
          {children}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete "{name}"?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes the whole chat from your account, on every device. It can't be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction
            onClick={async () => {
              if (await deleteChat(chatId)) await onDeleted?.();
            }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
