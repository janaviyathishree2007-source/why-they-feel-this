<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

# Project rules

- Dashboard lives under `/app` (`src/routes/app.tsx` layout with left nav; `/app` = new chat, `/app/library`, `/app/chat/$chatId`). Why: one shared shell for signed-in screens; move under `_authenticated` when sign-in is added.
- Chats are stored in browser localStorage via `src/lib/chat-store.ts`; pure chat logic lives in `src/lib/chats.ts`. Why: no backend yet — swap the store for the database later without touching the screens.
- AI replies come from OpenRouter through the Lovable connector gateway (custom connector `udc_openrouter`) in `src/lib/decode.functions.ts`; prompt and model live in `src/lib/decode-prompt.ts`. Why: the user chose OpenRouter; keeps keys server-side and the prompt in one place.
- Replies are stored as an assistant message with `status: "pending" | "error"` until the server answers. Why: the screen shows waiting/retry states and stale pending replies are marked interrupted on load.
