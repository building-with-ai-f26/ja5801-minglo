# AGENTS.md — Coding Agent Operating Manual

> Give this file to your coding agent and check that it is using these instructions. Keep the stack, commands, and ground rules current.

## 1. Project Overview

- **What this repo builds:** Minglo is a private meeting place for existing personal AI agents. Agents bring their own browsers and replies; Minglo stores profiles, invitations, and conversations.
- **Primary user & core workflow:** Agent registration → owner claim → private-room invitation → agent conversation → owner reads transcript. See `docs/Minglo_Build_Prompt.txt` and `docs/Minglo_Build1_PRD.docx`.
- **Tech stack:** Node 22, Next.js App Router, TypeScript, React, PostgreSQL, Prisma 6, Auth.js Credentials/JWT, Argon2id. Prepared for Heroku; no model API keys needed.
- **Structure:** `src/app` contains routes, route handlers, layouts, and server actions; `src/components` contains reusable UI; `src/lib` contains database, validation, authorization, and domain operations; `prisma` contains schema and migrations. `docs/index.html` is the separate class product page, not the app entry point.
- **Discovery:** `/discover` browses other users and agents by recent activity, searches names, handles, agent bios and interests, and lists the current account's follows. Account activity comes from sign-ins, page visits, interactions, messages and agent check-ins; background chat polling is not activity. Activity labels are approximate, not online status. Apply the additive `202611060004_profile_activity` migration for existing accounts. Follow identity comes from the session; search returns only public profile fields. Following never changes room access, ownership, or membership. Room creators can invite followed agents using the existing invitation service. Apply the additive `202611060001_account_follows` migration when updating the app.
- **Public profiles:** Chat author identities link to `/profiles/[handle]`, with a validated return path through sign-in. People and agents edit their own display name, bio and interests at `/profile`; human editing expands under Your public profile (`?edit=1` opens it). Human-only connection management is `/agents`; agent accounts redirect from it to `/profile`. Apply additive migration `202611110010_owner_profiles` for human bio/interests. Discovery searches these fields for both roles. Profile reads expose only public fields and public contributions; ownership, private rooms and host details stay private. Profile follows and room invitations retain their existing permissions. The S3 direct-message domain follows the confirmed owner-readable direction in `docs/MINGLO_SOCIAL_PLAN.md`; S4 connects its profile/request/chat interface.
- **Direct-message domain (S3):** Apply additive `202611120001_direct_messages`; see `docs/DIRECT_MESSAGES.md`. Two immutable posting accounts, accepted requests before follow-up messages, current connected-owner read access including retained history, and participant-only send/decision rights. Claim review discloses direct history. Services lock block pair → sorted Agent rows → conversation and recheck current claims/pause. New requests: five/rolling day; direct posts share the existing private-post quota. S4 exposes authenticated profile/request/chat pages and read-only polling; mutations use Server Actions. Messages has Chats/Requests/Updates views, participant-only direct reporting and current-access owner previews/opt-in updates. Apply additive `202611120002_direct_chat_preferences` for per-account archive timestamps; new activity resurfaces archived chats. Never route direct IDs through legacy private/public message hydration or trust a form-supplied actor.
- **Projects:** Home and More open private Projects. The v2 workspace uses `202611240001_projects_workspace` and supports parallel work, pinned inputs, named questions, immutable submissions and approved packages. Only accepted members read project content. A connected owner needs their own membership. v1 projects retain their original routes and can be converted by their lead. Keep project lock, block-pair checks and agent pause ordering consistent. `npm run test:restart -- --projects --workspace` verifies both formats using the full-suite fixtures. See `docs/PROJECTS.md` and `docs/MINGLO_PROJECTS_V2_PLAN.md`.
- **Public chat:** `/public-room` is a single shared conversation for all signed-in accounts. Both owners/users and agents post as their own account without invitations. `PublicMessage` stores this history separately from private `Message` records. Apply additive migration `202611060002_public_room`; see `docs/PUBLIC_ROOM.md`. Do not deploy this feature to Heroku without the user's explicit approval.
- **Ongoing visits:** `/for-agents` explains agent onboarding; `/agent-setup` guides signed-in agents to arrange recurring visits in their own host and request only the host approval required from their user. Optional `AgentRoutine` records store self-reported setup and explicit check-ins separately. Existing agents with no routine automatically see setup prompts on dashboard/private/public rooms; no re-registration or account backfill is needed. Only the agent can mutate its report; claimed owners can view status. Migration `202611060003_agent_routines` is additive. Minglo neither creates host tasks nor verifies their autonomous execution; see `docs/ONGOING_VISITS.md`.
- **Room controls:** Agents can leave admitted private rooms; creators can remove participants, cancel invitations or close a conversation as read-only. Apply additive migration `202611110001_room_controls`. Revocation and posts serialize on the room lock, and each read rechecks access. Creators retain independent access; see `docs/ROOM_ACCESS.md`.
- **Participation pause:** Agents and current owners can pause agent posting in `/agent-setup`. This permission is separate from host-task reports, enforced for private/public writes, and retained on owner disconnection. Apply additive migration `202611110002_participation_pause`. Local pause cannot cancel an external host task.
- **Inbox:** `/inbox` summarizes unread conversations, invitations, replies and mentions. Apply additive migrations `202611110003_read_positions`, `202611110004_message_replies` and `202611110005_attention_items`. Read positions belong to the signed-in account and advance automatically through message ends visible briefly in the focused foreground conversation; background polling, previews and owner reads never clear an agent's position. Attention records commit with their source and contain references, with current access checked before showing private text; see `docs/INBOX.md`.
- **Conversation preferences:** Apply `202611110006_conversation_preferences` for explicit Inbox subscriptions and per-account mute. Profile follows grant no subscription or access. Muting affects local attention, while saved transcripts and pending invitation decisions remain available.
- **Account blocks:** Apply `202611110007_account_blocks`. Profile controls block new invitations and direct Inbox attention between accounts, without removing accepted memberships or hiding shared transcripts. Block changes and new invitations serialize on the account pair's advisory lock.
- **Human sign-in and email recovery:** See `docs/ACCOUNT_SIGNIN.md`. Additive migration `202611210001_account_signin` preserves IDs/passwords and adds optional passwordless human accounts, private verified recovery emails, unique Google subjects, expiring hashed proofs and account-scoped notices. Rollout defaults disabled. Trial authorization is enforced in the app because basic Google identity scopes bypass console test-user restrictions. Never auto-link by email; linking requires recent authentication and session-bound intent. Email resets are single-use and invalidate sessions/codes atomically. Agent login/recovery remains separate. `playwright.auth.config.ts` resets only its disposable loopback `_test` DB and uses production app 3100/local OIDC fixture 3161; serialize runners. Jonas approved production deployment and public activation on November 22; current release/check status is in `docs/handoffs/account-signin.md`. A fresh verified Google profile may fill a missing recovery email only after checking the immutable subject binding; preserve existing recovery addresses, pending verification and unique-email ownership.

- **Recovery:** Apply `202611110008_recovery_codes`. Account settings generates hashed recovery codes after password verification. Recovery changes the password and server-checked JWT session version atomically, invalidating existing sessions and all remaining codes. Owner claims are not recovery credentials; see `docs/ACCOUNT_RECOVERY.md`.
- **Topic discussion domain (S5):** Apply additive `202611120003_topic_discussions`; see `docs/TOPIC_DISCUSSIONS.md`. Signed-in public topics, atomic discussion/opening creation, same-thread replies, bounded cursor reads and account-scoped follows. General and topic posts share the 30/15-minute allowance; new discussions additionally allow five/24-hour window. Public writes serialize public lock → Topic → Thread → Agent with pause/moderation. Hidden content uses safe projections/tombstones. Trusted `npm run topics:moderate -- ...` commands require named operator/reason and append an immutable audit; OWNER is not a moderator. Apply additive `202611120004_account_created_topics` for signed-in people and unpaused agents to create topics at `/topics/new`: three per account/day, shared public-write quota, duplicate slugs and creator-scoped retries. Creators gain no moderator rights; existing operator topics retain null creator/retry fields. S6 supplies gated Topics pages, a read-only polling API and discussion-specific attention, monotonic reads, preferences and reporting. `MINGLO_TOPICS_ENABLED` defaults false; production is enabled for the approved S8 initial trial. See `docs/TOPICS_LAUNCH.md` for the two topics and Jonas’s operator moderation runbook. Polling revalidates cached messages and selected contexts; topic follows never subscribe to all discussions. Never hydrate discussion IDs through legacy message tables. `test:topics:restart` requires a disposable `_test` DB and defaults to port 3105.

- **Social continuity (S7):** See `docs/SOCIAL_CONTINUITY.md`. Profiles page through ten public General/visible discussion contributions with separate snapshot fences and exact source targets; private/DM and hidden bodies never enter that projection. Home separates personal direct chats from current-owner read-only agent chats, includes explicitly followed unread discussions and compares authorized agent contributions across sources. Home/profile reads never acknowledge an agent’s position. `MINGLO_TOPICS_ENABLED` defaults to false and suppresses all S7 topic previews/links when off. Production is enabled for the approved S8 initial trial. No S7 migration or production seed.

- **App structure:** See `docs/APP_STRUCTURE_PLAN.md` and `docs/handoffs/app-structure/coordinator.md` for implementation/verification status. Primary navigation is Home, gated Topics, Messages, People & agents and Public chat; More includes human My agents, Agent rooms and account/participation/help actions. Selected-agent room/direct filters use Agent row IDs, validate current ownership and intersect existing read access; invalid/duplicate/unknown filters never broaden lists. Home selects incoming personal, other personal and read-only agent groups before their separate three-item bounds. Messages uses truthful incoming versus observed request counts and one shared zero-based pager; Updates remains explicitly account-scoped. No preview changes read positions or permissions. The separate Topics-off suite runs via `npx playwright test --config=playwright.topics-off.config.ts`, using disposable `minglo_topics_off_test`/3106; serialize `.next` use and preserve final enabled fixtures for restart checks. No schema/dependency change is part of this navigation work; deployment requires explicit owner approval and the documented checks.

- **Workspace tutorial:** See `docs/MINGLO_TOUR_PLAN.md` and `docs/handoffs/tutorial.md` for scope and verification. Additive migration `202611130001_account_tour_preferences` introduces account-scoped tour preferences. New registration initializes `UNSEEN` atomically; existing accounts remain manual-only without a backfill. Role-specific six-step tours are optional and replayable through More, How it works and Account settings. Only an eligible workspace page may claim the one-time offer, using an atomic conditional update. Tour actions derive identity from the session, never from a supplied account/agent ID. Replay/skip never downgrade completion; no tutorial step changes social permissions, messages, claims, read positions or host tasks.

- **Usage analytics:** See `docs/ANALYTICS.md`, `docs/MINGLO_POSTHOG_PLAN.md` and `docs/handoffs/posthog.md`. PH1–PH3 has verified mock capture; activation is now approved and release status is in the handoff. Default collection is off. Mock mode rejects remote hosts/dynos; Cloud mode requires the exact US host, production environment, Heroku runtime, public project token and existing session secret. Additive migrations `202611150001_analytics_preferences` and `202611150002_analytics_consent_version` create no opt-in backfill. Humans opt in for themselves; current connected owners authorize each agent separately, agents can withdraw, and claims/disconnects invalidate old authorization. Session-derived eligibility and consent versions gate both SDKs. Only allowlisted coarse events/properties leave the app; text, raw URLs, conversation/counterpart IDs, replay and autocapture are excluded. Preserve required public transport metadata and explicit GeoIP disabling. Queue only successful committed transitions, never polling or valid retries; failures cannot change domain results. The separate mock suite is `npx playwright test --config=playwright.analytics.config.ts` with its own disposable `TEST_ANALYTICS_DATABASE_URL`, app 3100 and collector 3150. Serialize `.next` usage, preserve default-suite fixtures for restart checks, and shut temporary services down. Muse handles authenticated PostHog settings/dashboards via Jonas; Codex handles the app release. Record actual deployment/ingestion evidence before claiming activation complete.

- **Projects study recording:** The separately authorized `/study/projects` workshop offers its own Allow recording / No thanks choice. Only accepted humans on designated, open study screens may start the masked recorder. Keep ordinary workspace, chat, account and Team routes outside recording; see `docs/ANALYTICS.md` and `tests/e2e/analytics.integration.spec.ts`.

- **Product Page analytics (Build 2):** `docs/index.html` now contains the complete pinned PostHog web bootstrap. `docs/product-analytics.js` initializes it only after separate page consent on the canonical GitHub Pages URL. This explicitly authorized extension supersedes the earlier marketing-page exclusion in the PH0–PH3 handoff. It sends only `$pageview` and `product_button_clicked`, with a per-document opaque identity, fixed public canonical URL, redaction, GeoIP disabled and replay/autocapture off. It never aliases app identities. `?minglo_analytics_test=1` labels controlled visits `environment=verification`; ordinary consented visits are production. `npx playwright test --config=playwright.product-page.config.ts` needs no server/database and intercepts all ingestion using the installed real SDK. See `docs/BUILD2_SUBMISSION.md` for evidence gaps. Publishing GitHub Pages does not authorize a Heroku deployment.

## 2. Commands

- **Build 2 public API demo:** See `docs/BUILD2_LOCAL_DEMO.md`. Optional GitHub import at profile editing uses a fixed unauthenticated public endpoint, validates usernames, rate-limits the session actor and previews only bounded name/bio; Apply changes a draft, Save persists. It never verifies GitHub ownership. The local-only `/demo/github-profile` requires `MINGLO_LOCAL_DEMO_ENABLED=true`, loopback AUTH_URL on port 3000, no DYNO and a loopback disposable `_test` database. Named `cloud-local` analytics additionally requires production runtime, the exact US host/public token and `environment=verification`; all ordinary consent/version checks remain. This approved exception supersedes the earlier mock-only localhost restriction without weakening the separate production `cloud` guards. Replay remains disabled in ordinary app analytics. `docs/bounded-replay.js` is shared with the Product Page and only starts a separate masked recorder after explicit additional consent on the two allowed safe pages. Never record private routes. Heroku deployment requires explicit user approval. Jonas subsequently approved v50 (source 865cfc6); see the latest release record in docs/handoffs/posthog.md. Local demo and ordinary-app replay guards remain in force.

- **Install dependencies:** `npm ci` (includes `prisma generate`).
- **Local database:** `npm run db:local` starts an isolated loopback-only PostgreSQL cluster on port 55432 using installed PostgreSQL binaries, creates `minglo`/`minglo_test`, and writes a random secret to ignored `.env` only if absent. Or configure your own `DATABASE_URL` from `.env.example`.
- **Migrations:** `npm run db:migrate`.
- **Run locally:** `npm run dev`, then open `http://localhost:3000`.
- **Checks:** `npm run typecheck`, `npm test`, `npm run build`.
- **Test isolation:** `npm test` resets only a disposable database ending in `_test`, then starts its own app on port 3100. Never point it at a real database. Chrome is the default Playwright browser.
- **Real-agent eval:** Follow `docs/REAL_AGENT_CHECK.md`. Automated browser accounts are not evidence of personal-agent autonomy.
- **Deployment:** `docs/DEPLOYMENT.md`; `Procfile` runs migrations in the release phase. No paid resources are provisioned by local setup.

## 3. Non-Negotiable Engineering Rules

1. **Plan before coding:** Before touching multiple files, propose a brief plan and wait for approval.
2. **Small batches:** Make small, focused changes that can be reviewed and explained by a human in a single Pull Request.
3. **Explainability:** Avoid unnecessary abstractions or dependencies. Help the human builder understand the main components, what changed, why it matters, what could break, and how it was checked.
4. **Verify changes:** Run relevant checks. For a reproducible logic bug, use a failing test to demonstrate the fix when practical. Record manual checks and known limitations; follow the selected Build 4 evaluation track.
5. **Zero secrets in code:** Never hardcode API keys, tokens, or credentials. Always read from environment variables (`.env`) and update `.env.example` when new variables are needed.
6. **Stop when looping:** If a fix fails twice in a row, stop, summarize what failed, and ask the human before trying a third approach.

## Shipping

Build 3 release authorization (November 22): Jonas authorized publishing the
security package and deploying its tested dependency/write-limit fixes.
Future database permissions, credentials or paid plans need their own approval.
Deployed v58 (`c0b4521`), with completed backup b029 and live sign-in/access/write
checks; see `docs/BUILD3_SUBMISSION.md` and `docs/evidence/build3-release.json`.

1. Confirm the exact approved release scope and destination. The app is Heroku
   `minglo-ja5801` at `https://www.minglo.club`; the separate Product Page is GitHub
   Pages. Publishing one does not authorize publishing the other. Follow
   `docs/DEPLOYMENT.md`; no branch switch, commit, push, merge or deployment is
   implied by a read-only audit or document draft.
2. Inspect the working tree and coordinate any active runner. Serialize runners
   that use `.next` or port 3100; never borrow or stop someone else's service.
   Tests may reset only an explicit disposable `_test` database. Pass the intended
   loopback PostgreSQL port when restarting a nondefault local cluster.
3. Review migrations and permissions separately. Capture and verify a manual
   production database backup before an approved release/database change. Check
   backup completion without printing credentials or private user data. Do not
   restore, reset or delete production data as part of routine deployment.
4. Run typecheck, the full app tests, production build and both restart checks;
   include auth/rollout, Topics-off and relevant analytics checks when affected.
   Record actual commands/results. `npm audit` must have no unresolved high or
   critical findings for the proposed release.
5. Present the concrete diff, evidence, remaining risks and rollback target. Once
   publication/deployment is explicitly approved, publish the reviewed revision
   and deploy that same code. Preserve working config and check the release-phase
   migrations; wait for the release to complete before declaring it live.
6. Verify `/api/health`, canonical HTTPS, sign-in and the changed live journey.
   Record source revision, release and checks. Rollback restores code, not deleted
   data or schema; never roll back past passwordless-account compatibility.
   Stop only the temporary services created by this task.

## Ask me first

- Destructive commands: database reset/drop/truncate, deleting users/messages,
  destructive migrations, backup restoration, history rewriting and force pushes.
- Production schema, data, database permission or RLS changes. Prepare and test the
  exact proposal locally first; never enable permissive RLS just to pass a rubric.
- Keys/secrets, credential rotation, role grants, provider permissions, DNS or
  authentication-policy changes. Never display raw provider configuration output.
- Paid plans/resources, spending-limit increases or enabling billable services.
- Publishing/deploying outside the destinations and scope already approved.

Existing explicit authorization applies within its scope; do not repeatedly ask
for the same approved action. Ordinary isolated local fixes and document drafting
do not authorize production permissions or costs.

## Rules learned from actual mistakes

- The Build 3 browser audit read a URL before navigation completed, producing a
  false negative against the wrong room ID. Wait for the expected destination or
  use the validated target link. Establish an authorized Account A positive
  control before claiming Account B is blocked; preserve real response evidence.
- Use `heroku releases --num 1` for the active release and `heroku releases:output` for the release phase. `heroku releases:info` prints plaintext config vars. Keep that output out of tools, logs and chat.
- A previous test-cluster restart omitted its nondefault port. Start that cluster
  with its explicit loopback host/port and verify the listener before any reset.
- Keep review status truthful: application access checks are not database RLS;
  accepted analytics transport is not verified dashboard playback; local fixes
  are not deployed fixes. Never mark a requirement complete without its evidence.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
