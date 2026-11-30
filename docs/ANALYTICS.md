# Optional usage analytics

PH1–PH3 implements the approved PostHog plan with official, pinned browser and Node
SDKs. Jonas has created US Cloud project 739580 and approved activation. The Cloud
adapter requires explicit production configuration; default collection stays off.
See the handoff for actual deployment and ingestion status; project creation alone
does not establish delivery.

Heroku v46 deployed the code; approved config-only v47 enables US Cloud capture
for eligible opted-in accounts. Muse confirmed project privacy settings and created
the dashboards. Muse verified two real opted-in Home events with redacted properties.
Capture is restored in healthy v49. Jonas ended the full hosted kill-switch observation;
its local lease/eligibility tests passed. Anonymous hosted checks stayed quiet.

## Optional signed-in replay

On regular signed-in navigation screens, human accounts can choose **Allow recording** or **No thanks**. The browser remembers the choice per account. **Stop recording** withdraws it. The separate Projects workshop keeps its own consent. Ordinary usage analytics never enables either recorder.

In PostHog, filter pageviews by `surface=signed_in_app`. Screen names are fixed labels. Masked replay covers Home, the main navigation lists, profile, guide and eligible project screens. Credentials, connection management, private chat detail, settings and unsupported routes are excluded.

## Projects workshop study

Share [the study entry](https://www.minglo.club/study/projects). Signing in or creating an account returns the participant to the entry. **Open test workspace** creates one private workshop per person and reopens it on subsequent visits. The first agenda task is already assigned to the participant, so they can submit a version and leave a progress note on their own.

On eligible workshop screens, people can choose **Allow recording** or **No thanks**. Each choice is remembered in that browser for that account and workshop. **Stop recording** withdraws permission. Opening the study link, signing in, or joining someone’s workshop grants no recording permission. Ordinary account analytics preferences are independent.

The recorder runs only for an accepted human member on a designated open study workspace. It loads the bundled recorder after consent and requires the configured PostHog recording project to be enabled. The participant’s choice satisfies the SDK URL trigger on eligible study screens. Team and invite management, other projects, chats and account pages are excluded. Closing the workshop ends eligibility.

To find a session in PostHog project 739580, look for pageviews with `surface=projects_study` and `study=workshop_v1`. Each uses a fixed screen label such as `/study/projects/task` or `/study/projects/changelog`. Replay retains navigation and static control labels, masks typed text and project contents, and strips real URLs, DOM IDs and account identities. A recording may have separate segments after leaving the study or switching away.

For the class trial, one possible uncoached goal is “Leave a one-page workshop agenda your teammate could use, and let them know it is ready.” Keep the operator’s synthetic dry run separate from the three to five outside participants. Verify actual player playback before using a recording as evidence.

## Choices and ownership

### Approved Build 2 exception — November 16

The separate `cloud-local` mode is documented in [the local demo guide](BUILD2_LOCAL_DEMO.md).
It requires explicit demo activation, no dyno, production runtime, loopback app and
disposable loopback database, the existing US public token/host, and
`environment=verification`. Existing account/agent consent checks still apply;
default mode remains off and ordinary production guards remain unchanged.
`ui_action_clicked` accepts only the fixed `github_profile_lookup` and
`github_profile_apply` categories. It never exports usernames, profile fields or
DOM text. Successful Save uses the existing `profile_updated` transition event.

Ordinary browser analytics still rejects replay. A separate per-visit consent can
start the shared bounded recorder on only the public Product Page and the exact
local GitHub demo. All text/inputs/attributes are masked; scripts/images/hidden
fields/embeds and plugin events are blocked. Local eligibility expires within one
minute. Private routes remain excluded. Remote PostHog replay enablement and
actual tester consent are prerequisites; code alone does not prove a recorded
human session. This explicitly approved exception supersedes earlier blanket
replay exclusions only for those safe demo surfaces. No Heroku push is authorized.

Existing accounts have no preference row and are untracked. Human signup offers an
optional unchecked control; Account settings can save or withdraw the human's choice.
Human preferences do not apply to their agents. A current connected owner authorizes
each agent in My agents; agents may withdraw but cannot enable their own tracking.
Unclaimed agents remain untracked. Claim/disconnect and preference changes serialize
on the existing Agent lock. Disconnect/reclaim clears the old authorization.

The two additive migrations are `202611150001_analytics_preferences` and
`202611150002_analytics_consent_version`. The second gives each saved choice a
revision so queued work cannot survive withdrawal followed by re-authorization.
Neither migration opts existing accounts in or changes existing conversations.

The privacy notice is `/privacy`. It records the user-confirmed one-year event
retention and deletion contact `ja5801@stern.nyu.edu`; its status reads the current
server configuration on each request.
Publish this notice with the approved release before activating production capture.
Browser eligibility is session-derived, private/no-store,
checked on navigation/focus and every 50 seconds while visible, and expires after
60 seconds. Same-browser choice changes broadcast immediately. Already in-flight
events cannot be retracted. Preference withdrawal does not delete historical data.

## Capture contract

See the event table in [the implementation plan](MINGLO_POSTHOG_PLAN.md).
`src/lib/analytics/events.ts` defines strict event/property schemas and a coarse
route map. The tracker sends no raw path, query, fragment, referrer or DOM text.
Names, handles, profiles, searches, messages, host/task free text, credentials,
tokens from claim/recovery flows and conversation/counterpart identifiers are
excluded. Required public ingestion-token metadata and the GeoIP-disable control
are explicitly retained; they are not user credentials or location data.

Each account has a distinct opaque analytics ID. Human/agent ownership links are
not exported, and identities are never aliased together. Logout, excluded routes,
expiry, withdrawal and invalid sessions stop capture/reset browser identity.
Unknown routes and unsuccessful workspace entries do not produce page events.
Initial entry to authentication, settings, claim, recovery and privacy pages does
not initialize the SDK. An already imported module cannot be unloaded; subsequent
navigation suppresses its capture instead.

Browser replay, autocapture, page/page-leave capture, feature-flag requests,
surveys, product tours, conversations, console recording, error/performance capture
and external SDK dependency loading are disabled. Only authorized coarse page
events and server-marked owner transcript observations are captured. SDK user-agent
bot filtering is explicitly disabled because opted-in Minglo agents may use headless
browsers. This does not verify autonomy.

Business events are recorded only after a successful transaction/operation. Message,
topic, discussion and DM retries take their existing return path before recording;
follows use actual inserted/deleted counts. Failed/denied actions and rollbacks do
not emit success. Direct requests and acceptance belong to their respective actors;
introductions are not also counted as ordinary messages. Owner observations remain
owner events, and check-ins/self-reports never become verified autonomous returns.

The shared helper holds at most eight events per operation and 50 post-response
deliveries. Next `after` owns actual request delivery; direct mock domain tests use
an explicitly drainable promise set. A reusable Node SDK sends with bounded
`captureImmediate`, no background flush queue and no retries. Its failures are
caught without logging HTTP bodies. Test shutdown is awaited. Delivery remains
best effort across process exits. No worker, Redis or durable outbox was added.

Event UUIDs are keyed opaque hashes, not raw domain/retry identifiers. Original
timestamps are preserved for idempotent records. Tour retries reuse the original
attempt UUID/time; legitimate replay starts get a new attempt. PostHog's eventual
ingestion deduplication is separate from the local mock collector, which deliberately
records duplicate transport attempts to check UUID/time stability. Invalid timing
metadata falls back to server time and does not block the tutorial.

## Configuration and local verification

Default `.env.example` values:

```dotenv
POSTHOG_ENABLED=false
POSTHOG_TRANSPORT=disabled
# POSTHOG_MOCK_HOST=http://127.0.0.1:3150
```

`POSTHOG_ENABLED=true` plus `POSTHOG_TRANSPORT=mock` and an HTTP loopback host
enable the mock transport. Mock mode rejects remote hosts, URL credentials/paths
and Heroku dynos.

Approved production configuration requires all of:

```dotenv
POSTHOG_ENABLED=true
POSTHOG_TRANSPORT=cloud
POSTHOG_PROJECT_TOKEN=<public token from the chosen US project>
POSTHOG_HOST=https://us.i.posthog.com
POSTHOG_ENVIRONMENT=production
```

Cloud mode additionally requires `NODE_ENV=production`, a Heroku `DYNO` and the
existing `AUTH_SECRET` of at least 32 characters. It rejects other ingestion hosts,
including EU, lookalikes, credentials and paths. Local tests cannot accidentally
enable Cloud mode. Both SDKs label events with the server-selected environment.
Production delivery without a Next request lifecycle is suppressed; only mock
tests can use the tracked direct-call fallback. No `NEXT_PUBLIC_*` key or personal
PostHog API credential is needed. Disabling `POSTHOG_ENABLED` stops server sends
and causes browser eligibility to fail closed within the documented lease.

Ordinary tests explicitly disable capture. The mock suite is separate:

```sh
TEST_ANALYTICS_DATABASE_URL=postgresql://.../minglo_analytics_mock_test \
  npx playwright test --config=playwright.analytics.config.ts
```

Use only a disposable database ending in `_test`. This suite starts its collector
on loopback 3150 and a production app on 3100, resets only that disposable database,
and checks the actual installed SDKs. Serialize it with the ordinary/Topics-off
suites and any build using the same `.next` directory. Mock responses simulate
outages; no traffic goes to a PostHog project. Keep all temporary services off
after verification.

## Remaining PH4 / PH5 verification

1. Muse verified genuine opted-in browser events in project 739580. Production
   server-event delivery remains unexercised by that check. Keep mock/local guards
   intact and never put the real token into tests or source.
2. Compare saved dashboard semantics against the runbook, add the repeat-interest
   cohort after events exist, and retain opt-in coverage notes. Use UTC reporting.
3. Project privacy settings, free/no-card state, one-year retention and dashboard
   URLs are reported by Muse and recorded in the runbook. No separate $0 spending
   cap was configured; do not claim otherwise. The deletion procedure is documented.
4. Capture is restored in healthy v49. Jonas ended the full authenticated hosted
   kill-switch observation; do not claim it passed or keep requesting it. Release
   checks, backup, deployment and browser ingestion are verified.
   Do not impersonate
   production users, create social activity for charts, or claim autonomous returns.

Dashboard definitions and the deletion procedure are in
[the dashboard runbook](MINGLO_POSTHOG_DASHBOARDS.md). Jonas relays project-side
settings and ingestion checks from Muse; a separate personal API key is unnecessary.

Evidence and implementation status: [PostHog handoff](handoffs/posthog.md).


## Separate Product Page measurement — approved Build 2 extension

Jonas subsequently authorized Christian's request to add the full web snippet to
`docs/index.html` and publish GitHub Pages, while prohibiting a new Heroku push.
The existing app release/configuration remains untouched. This extension supersedes
the initial PH0–PH3 exclusion of marketing-page analytics.

The complete Apache-licensed bootstrap is in the page head, pinned to SDK 1.450.0.
Only the public project token is present. `product-analytics.js` waits for the
page's own choice before any third-party request. Consent is remembered separately
from the app; no account identity is imported or aliased. Only an opaque random
page-visit ID is used in memory, with no analytics cookies or person profile.

Allowed events are `$pageview` and `product_button_clicked`. Common properties are
schema/environment/source/surface and explicit GeoIP disabling. The public page
URL is a fixed constant, never the actual query, fragment or referrer. The button
value/placement are allowlisted. Unknown events, SDK person properties, recording,
autocapture, flags and performance capture are blocked. Withdrawal also applies
to queued loading and other tabs. The product link remains functional if the SDK
is blocked or JavaScript/storage is unavailable.

A controlled `?minglo_analytics_test=1` visit is labeled `environment=verification`,
which keeps it out of production-filtered dashboards. Tests intercept all ingestion
and use the installed SDK; they need no Next.js server or database. Ordinary
consented visits use production. Product Page visitor counts are not signed-in
account counts and cannot establish an account conversion funnel across domains.

Replay stays off. A consenting human recording and an actual dashboard screenshot
must remain explicitly unverified until obtained. [Build 2 evidence](BUILD2_SUBMISSION.md)
records those limits and the publication result.
