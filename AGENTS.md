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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Signed-in screens live under `src/routes/_authenticated/` (client-rendered, `ssr: false`); the session is in the browser, so access is enforced by database row-level security, not by the route gate. Why: SSR cannot see the session.
- Profile completion is one post-sign-in step (`/boas-vindas`) shared by every sign-in method; a user without a `profiles` row is sent there. Why: OAuth sign-ups cannot carry rules acceptance at account creation.
- Home-screen install is manifest-only (`public/manifest.webmanifest`); no service worker. Why: offline use was not requested and workers break previews.
- Build UI with the tokens in `src/styles.css` (the owner-approved LoungeJobs identity); do not change them unless asked. Why: workspace rule.
- Signed-in screens wrap their content in `AppShell` (top bar, bottom navigation, suspended-account notice) and call `requireProfile` in the loader. Why: no shared layout route may exist (`/boas-vindas` has no navigation).
- Moderation rules live in the database (report threshold trigger, `moderate_item`, `add_comment`); the app never writes moderation status, notifications or account standing directly. Why: these rules must hold whatever the client sends.
- Private Match conversations use `start_match_conversation` to verify the job author and existing Match; messages have participant-only RLS and recipient derivation in a trigger. Why: neither client input nor administrator status may grant access to other people's conversations.
- Candidate AI scoring stays server-side, checks the job author and candidate consent before reading materials, and persists a claim/result keyed by input hash. Why: private materials must not leak and duplicate clicks must not trigger duplicate inference.
- Candidate AI scoring reads only an attached resume PDF; a LinkedIn link alone is never analysed. Why: owner's rule.
- Blocks are enforced in the database (`blocked_with` in restrictive policies, `add_comment`, message trigger), not by hiding things in the UI. Why: a block must hold whatever the client sends.
- Time-based upkeep (job expiry, retention of application materials, erasing queued storage files) runs in `run_daily_maintenance` plus the cron route `/api/public/jobs/daily-maintenance`; deleted or expired resume files go through `storage_cleanup_queue`. Why: storage files cannot be removed from SQL, and retention must not depend on anyone opening the app.
- Account erasure is a server function that takes the user id only from the verified session and deletes the sign-in record so the database cascades. Why: it needs the admin client and must never act on a client-supplied id.
- Per-minute send limits are database triggers (`enforce_send_limit`) raising SQLSTATE `LJ429`; blocks raise `LJ403`; the UI maps both with `friendlyError`. Why: the platform has no rate-limiting primitive and the owner accepted an ad-hoc limit.
- Profile reads require membership and honor blocks from the profile owner; direct avatar storage reads allow only own files; getAvatarUrl authorizes the exact current photo with the caller’s RLS client before privileged short-lived signing, and mentions follow readable comments or the mentioned user. Membership/block helpers use fixed-search-path functions to avoid recursive profile policies. Why: account creation alone must not expose profile and file history, and social photos must still work.
