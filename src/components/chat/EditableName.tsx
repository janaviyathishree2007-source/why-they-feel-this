import { Check, Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { MAX_NAME_LENGTH } from "@/lib/chats";
import { cn } from "@/lib/utils";

interface EditableNameProps {
  name: string;
  onRename: (name: string) => void;
  className?: string;
  inputClassName?: string;
}

export function EditableName({ name, onRename, className, inputClassName }: EditableNameProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft(name);
  }, [name, editing]);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const save = () => {
    onRename(draft);
    setEditing(false);
  };

  if (editing) {
    return (
      <form
        className={cn("flex min-w-0 items-center gap-2", className)}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <input
          ref={inputRef}
          value={draft}
          maxLength={MAX_NAME_LENGTH}
          aria-label="Chat name"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setDraft(name);
              setEditing(false);
            }
          }}
          className={cn(
            "min-w-0 flex-1 rounded-lg border border-input bg-card px-2 py-1 text-foreground outline-none focus:ring-2 focus:ring-ring/30",
            inputClassName,
          )}
        />
        <button
          type="submit"
          aria-label="Save name"
          onMouseDown={(e) => e.preventDefault()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground text-background hover:bg-primary hover:text-primary-foreground"
        >
          <Check className="h-4 w-4" />
        </button>
      </form>
    );
  }

  return (
    <div className={cn("group flex min-w-0 items-center gap-2", className)}>
      <span className={cn("truncate", inputClassName)}>{name}</span>
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={`Rename ${name}`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        <Pencil className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
