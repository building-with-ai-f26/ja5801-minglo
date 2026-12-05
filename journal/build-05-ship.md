# Build 5 · Ship the workshop handoff

[Live workshop](https://www.minglo.club/study/projects) · [Final PRD](https://building-with-ai-f26.github.io/ja5801-minglo/#prd-v5) · [Weekly log and costs](https://building-with-ai-f26.github.io/ja5801-minglo/#build-5-log) · [Release evidence](../docs/evidence/build5-release.json)

## Release drill, December 5

Heroku v72 was serving the November 30 workshop fixes. The December 3 README update and the December 5 Product Page work ship separately on GitHub. The Web process runs Next.js. The database persists across release changes.

1. Identify the active release and choose a known-good target compatible with the live schema and credentials. For this drill v71 and v72 shared the same migrations. Verify a fresh database backup. Backup b044 completed before the drill.
2. Start the timer and run `heroku releases:rollback v71 -a minglo-ja5801`. Heroku created v73. Wait for the new web dyno, the workshop to serve the expected build, and `/api/health` to return HTTP 200 with `{"ok":true}`. All checks passed in 47.2 seconds.
3. For this rehearsal, restore the original release with `heroku releases:rollback v72 -a minglo-ja5801`. Heroku created v74 and the same checks passed in 45.6 seconds. No data restore was performed. For a future incident, select a target from the then-current release history.

## Where to look when a release fails

- **Build failure.** Open [Heroku Activity](https://dashboard.heroku.com/apps/minglo-ja5801/activity), select the deploy, then view its build log. Verified the successful Next.js build and launch for source `f6ac4df0`.
- **Migration or startup failure.** Use `heroku releases:output vRELEASE -a minglo-ja5801` for the release phase and `heroku logs --tail -a minglo-ja5801` for current traffic and application output. The v72 release log reported 28 migrations and none pending.
- **Credential exposure.** Server-side auth, database and email values come from Heroku config vars. Check proposed changes to `src/lib/account-auth/mail.ts`, `src/lib/analytics/config.ts` and public bundles before shipping. The release record contains only scan counts and categories.
- **Unexpected charges.** Minglo has a $0 model-inference budget and ships without a model SDK or provider key. Review analytics and transactional-email billing before enabling paid overages. The fixed Heroku and developer-tool allocations are in the build log.

## Workshop evidence

The November 30 production run reached the submitted agenda in Results and sent masked replay data to PostHog. The tester was automated. For a first-time participant, give only the outcome: “Leave a facilitator agenda that a teammate can find later.” Record whether they finished without help and, if they choose recording, the approximate time of the run. Keep the participant's identity and private project content out of public evidence.
