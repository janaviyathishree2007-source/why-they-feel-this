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

- Dashboard lives under `/app`, gated by `src/routes/_authenticated/route.tsx` (client-only `getUser()` check, redirects to `/auth?redirect=`); layout `_authenticated/app.tsx` has the left nav and account panel. Why: one shared signed-in shell; the session lives in browser storage so the gate can't run on the server.
- Chats/messages live in Lovable Cloud tables `chats` and `messages` (RLS: owner only); `src/lib/chat-store.ts` keeps an in-memory copy with optimistic writes, pure mapping/logic stays in `src/lib/chats.ts`. Old localStorage chats are imported once on first load after sign-in. Why: screens stay synchronous while data persists across devices.
- Display names live in `profiles`, created by an `auth.users` trigger from signup metadata. Why: works for both email and Google sign-ups.
- AI replies come from OpenRouter through the Lovable connector gateway (custom connector `udc_openrouter`) in `src/lib/decode.functions.ts`, which requires sign-in, reads the chat history from the database itself and saves the reply there; prompt and model live in `src/lib/decode-prompt.ts`. Why: keys stay server-side, only signed-in people spend credits, and replies persist even if the tab closes.
- Replies are stored as an assistant message with `status: "pending" | "error"` until the server answers. Why: the screen shows waiting/retry states; replies pending longer than `PENDING_TIMEOUT_MS` are shown as interrupted on load.
