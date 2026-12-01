# 2026-12-01 — Hide inactive exercise controls

- Show exercise details and navigation only after Start workout, and hide them again after cancellation or completion.
- Validation: source review; browser tests not run at publication.

# 2026-12-01 — Treadmill speed rounding

- Eliminate floating-point artifacts in speed controls, new treadmill records, history display and Sheets export. Existing actual records remain unchanged.
- Validation: source review; automated tests not run at publication.

# 2026-12-01 — Explicit application update control

- Refresh Git and confirmed Finish now check for and activate waiting app updates; persist workout recovery before navigation. No foreground or timer-triggered reloads.
- Validation: source review only at publication; browser and CI results not yet verified.

# 2026-12-01 — ID-only acknowledgement and manual refresh

- Removed workout SHA-256 receipts; compare queued session snapshots directly and retain ID-based deduplication and verified Sheets receipts.
- Restore cached tracker/preview data without automatic Git fetches; explicit connection, Refresh Git and Finish remain available. Stop forced service-worker takeover of open pages.
- Validation: source changes reviewed; automated tests and deployment not yet verified at commit creation.

# Changelog

## 2026-11-14
- Normalized Kneeling Cable Crunch to Cable Crunch across program prescriptions and production Workout Log history; retained a legacy history alias and removed the inaccurate no-comparable-history note.
- Removed the repair link and deleted `public/repair.html` after the recovery page proved ineffective.
- Added **Refresh app data** on the main tracker, including during an active session; refreshes GitHub data without clearing local workout entries.
- Added confirmed **Cancel workout** for unfinished, not-yet-submitted sessions; clears the local draft and rest timer without uploading it. Disabled while saving or when submission status is uncertain.
- GitHub source change committed; automated tests and live deployment not independently verified.

## 2026-11-09 — Optional treadmill after strength workouts

- Add a collapsed optional treadmill recorder to active workouts. Record and remove one bonus walk with minutes, mph, incline and notes; preserve it through device recovery and GitHub submission.
- Show an estimated belt-distance and step range from an explicit stride assumption rather than looking at daily step-count data. Export optional cardio to a distinct Workout Log row with session/set IDs, distance and notes.
- Keep bonus treadmill work outside prescribed exercises, missing-set checks, strength progression and target recommendations. Validate and acknowledge it through the existing duplicate-safe queue/Sheets processing workflow.
- Verification: 68 unit tests, production build and TypeScript check passed locally, including optional cardio validation, submission, estimated steps, Sheets mapping and receipt coverage. Browser tests could not start because the Chromium binary is absent and its download failed; GitHub Pages publication has not been verified.

## 2026-11-06 — Explain targets inside active workouts

- Add a collapsed **Why this target?** panel at the bottom of each exercise card, including during active workouts.
- Show the existing published per-exercise reasoning rather than recalculating or duplicating target data.
- Leave load/repetition targets, GitHub submissions, and workout history untouched.

## 2026-11-06 — Make cache recovery navigation explicit

- Keep the recovery result visible after the cache and worker are removed instead of navigating automatically, which could leave iPhone Chrome on a generic page-load failure without showing the result.
- Provide a separate user-initiated, cache-busted app link and preserve all local workout and credential data.

## 2026-11-06 — Browser-specific cache recovery

- Add a standalone `/repair.html` page that works even if the main application bundle is stale or fails to start.
- Remove only this app's scoped service worker registration and `workout-*` caches, without touching GitHub credentials, local workout drafts, or other browser data.
- Link to recovery from the tracker and reload the current deployment with a cache-busting URL.

## 2026-11-06 — Unblock Pages deployment after Adaptive 1.2 data update

- Fix the deployment mismatch where live `next-week.json` used Adaptive 1.2 while GitHub Pages still served the Adaptive 1.1 app bundle, producing `Upcoming exercise count mismatch`.
- Keep unit tests and production build required for publishing, and move browser end-to-end checks to a separate manually triggered workflow so browser installation cannot stall a workout update. Cancel superseded Pages builds to prioritize the latest plan.
- Update the displayed app name to Adaptive 1.2. Local unit and production build previously passed; GitHub deployment status must be verified separately.


Code changes must update this file and README.md in the same commit. Updates are not required for workout processing, data-only changes, or other work without code changes. Entries describe verified work; a source commit alone does not confirm a successful deployment.

## 2026-11-06 — Adaptive 1.2 program-driven validation and bodyweight handling

- Fix the GitHub Pages build failure introduced by changing the active JSON program: tests had hard-coded a 307-row exercise count and the original hanging-leg-raise name, despite the current 299-row Adaptive 1.2 program.
- Treat the source CSV as historical and validate the active JSON exercise inventory, rep/effort ranges and upcoming-plan references directly. Do not require current names, set counts, source-row mappings or exercise totals to match the original import.
- Derive bodyweight behavior from JSON exercise metadata (`bodyweight` or `weightText`) instead of recognizing only the literal name "Hanging Leg Raise". Add coverage proving a renamed bodyweight exercise retains no external load.
- Validation: all 61 unit tests passed locally after the fix. Build and deployment status must be checked separately in GitHub Actions.

## 2026-11-06 — Adaptive 1.1 and upcoming Saturday workout

- Apply the revised volume and exercise spacing from week 3 day 6 forward while preserving all earlier workout prescriptions and exercise IDs. Move dumbbell lateral raises off lower-body days and onto Saturday; remove redundant Saturday curls/extensions, add one normal-week hammer-curl set, trim Friday back extensions and Monday crunches. Keep weekly cardio unchanged.
- Preserve week 5 as a reduced-volume deload with 3–4 reps in reserve, instead of applying normal-week sets and effort targets. Update the source CSV, program JSON, app program name and next-six-workouts prescriptions together.
- Retain existing adaptive loads, last-set history, processing receipts and the unprocessed workout queue. Add validation that the revised plan and CSV remain aligned after the plan advances.
- Validation before publication: all 61 unit checks, production build and TypeScript checks passed. Browser end-to-end checks were attempted but could not start because the Chromium and WebKit Playwright browser executables were not installed in this environment; no browser behavior was assessed.

## 2026-10-31 — Show personal machine reminders

- Show the latest nonempty user comment when revisiting an exercise, separately from program notes. Preserve comment provenance through Sheets processing; do not attribute unmarked legacy notes to the user.
- Validation: all 60 unit checks and the production build passed.

## 2026-10-30 — Confirm Bayesian curl load

- Use the user-confirmed 90 lb machine setting and remove the obsolete 30-versus-90 conflict gate. Preserve actual records and use 10 reps to address final-set fatigue.
- Validation: focused automation checks passed.

## 2026-10-30 — Review progression across the full program

- Replace blanket lowest-load and two-session increase gates with set-by-set working-load, final-effort and rep-headroom assessment. Successful ramps retain heavier loads; load trials remain bounded and conditional.
- Read all comparable history, normalize numeric strings and share renamed-exercise matching so recent records are not silently omitted. Preserve bodyweight/cardio rules and source measurements.
- Reassess every program prescription and publish revised upcoming targets, with historical rationale and fatigue/equipment exceptions.
- Validation: 58 unit checks, production build and all 32 Chromium/mobile WebKit browser checks passed.

## 2026-10-27 — Adaptive 1 program and day labels

- Name the current program Adaptive 1 in the tracker, active workout, preview, browser title and home-screen metadata.
- Apply the six requested day labels throughout all eight program weeks, the source CSV and published upcoming plan; preserve exercises and prescriptions.
- Validation: 54 unit checks, production build and all four upcoming-page browser checks passed in Chromium/mobile WebKit. JSON comparison confirmed only day labels changed in the program and upcoming plan.

## 2026-10-27 — Simplify exercise navigation

- Remove the redundant Previous button; use the exercise dropdown to return to any lift. Keep Next exercise as the full-width forward action.
- Validation: production build and existing dropdown/forward navigation checks passed in Chromium and mobile WebKit, including return to earlier exercises with logged sets preserved.

## 2026-10-27 — Clarify dumbbell lateral raises

- Rename the dumbbell exercise to DB Lateral Raise in the program JSON, source CSV and bootstrap history; preserve cable variations and all prescriptions. Match legacy dumbbell names when reading history.
- Correct six production Workout Log names from October 17 and 22 without changing measurements or set IDs.
- Validation: all 54 unit checks and production build passed. Read back all 1,004 log rows and confirmed exactly six name cells changed; measurements and other cells were preserved.

## 2026-10-27 — Restore legacy history and open previews separately

- Fixed missing last-set displays for exercises recorded in Sheets before website submissions; added deterministic legacy-row extraction, explicit exercise aliases and history-only repair without changing targets or queue receipts.
- Read refreshed history separately from a pinned active workout prescription. Require historical source rows in interactive finalization to prevent repeat omissions.
- Open Next five workouts in a separate tab, preserving the active tracker.
- Validation: 54 unit checks, production build and all 32 Chromium/mobile WebKit browser checks passed, including legacy last-set history during an active workout and preview popup navigation. Backfilled 40 upcoming exercise entries from the actual Workout Log and verified Git publication; target prescriptions and queue receipts were preserved.

## 2026-10-26 — Next five workouts page

- Added a tracker link and separate upcoming page showing five published workouts with exercises, loads, rep ranges, RIR, rest intervals and progression reasons.
- Exclude submitted workouts awaiting processing, label cached fallback data and preserve the workout draft when returning. Support the GitHub Pages base path and the end of the program.
- Validation: production build and all 30 Chromium/mobile WebKit browser checks passed, including five-workout ordering, submitted-session exclusion, cached-plan labelling and active-draft recovery after navigation. Confirmed the new route is included in the generated offline cache.

## 2026-10-26 — Reconcile staging and switch to production

- Migrated 68 real workout entries from three sessions to Daily Health Data / Workout Log; verified all 22 columns against staging and Git receipts, excluding the synthetic test session. Preserved 935 existing data rows, their order and the original summary formula.
- Switched the existing two-hour task and repository configuration to production. Staging remains an archive; API-billed automation remains disabled.
- Prevented duplicate history reads when destination and history are the same tab; production use requires a recorded migration-verification timestamp.
- Validation: all 53 unit checks and script syntax checks passed, including shared-log history deduplication. Live migration readback and Google-rendered formatting/formula checks passed. Browser checks were not repeated for this processing/configuration-only change.

## 2026-10-26 — Workout history, readable sets and total time

- Added the latest recorded set above a larger target; enlarged set counts and removed the mobile height cap that hid all but one logged set.
- Renamed Chest Supported Row to DB Chest Supported Row while preserving exercise IDs and historical name matching.
- Added automatic workout timing, Stop/Resume and editable total minutes with reload recovery, immutable submission timing and workout-total export notes.
- Seeded last-set display only from already-public Git workouts and carry history forward in processed plans; no private Sheets history is copied into static assets.
- Updated the scheduled processing instructions to use comparable historical trends and preserve last-set metadata.
- Validation: production build, 52 unit checks and 26 Chromium/mobile WebKit browser checks passed, including timer recovery/manual totals, renamed-row history matching and visibility of all four logged sets. Mobile layout permits vertical scrolling for readable history and sets.

## 2026-10-23 — Display program rep ranges

- Show the program rep range as the workout target and in the next-six-workouts overview instead of presenting the suggested single count as the prescription. Fixed-rep exercises retain one number; cardio retains its duration target.
- Preserve saved progression targets and actual-rep logging.
- Validation: production build and all 24 existing Chromium/mobile WebKit browser checks passed.

## 2026-10-23 — GitHub-triggered Codex processing

- Added a completed.json push trigger and manual recovery run, with separate Sheets preparation, read-only Codex analysis and validated atomic publication jobs.
- Removed the submission commit's skip-CI marker and excluded data-only changes from Pages builds. Removed the website's copy/paste ChatGPT handoff instructions.
- Added service-account Sheets access, RAW writes, set-ID deduplication, full readback verification, conservative target bounds and synthetic-test exclusion. Production workbook writes remain blocked.
- Documented the required OpenAI/Google runner secrets and enable variable in AUTOMATION.md. Desktop/web connections do not automatically authenticate a GitHub runner.
- Validation: 49 unit tests, 24 Chromium/mobile WebKit browser checks, script syntax checks and a production build passed. Live paid Codex/Sheets automation is not verified until credentials and staging access are supplied; disabled configuration must preserve the queue.

## 2026-10-23 — Preserve program position while older workouts remain queued

- Prevented older pending workouts or out-of-order arrivals from moving the app backward behind the published upcoming plan.
- Used the same position calculation when preparing future processing batches, preserving six consecutive upcoming days without clearing older workouts.
- Validation: production build, 43 unit tests and 24 Chromium/mobile WebKit browser checks, including an older queued workout alongside a newer plan.

## 2026-10-23 — Bodyweight hanging leg raises

- Replaced the hanging-leg-raise load input with Bodyweight; retained reps and actual RIR and removed its equipment-increment field.
- New records and prescriptions use no external load. Sheets preserves blank weight/volume and identifies bodyweight in notes; existing actual records are not rewritten.
- Validation: production build, 42 unit tests and 22 Chromium/mobile WebKit browser checks, including saved bodyweight records and load-free logging through reload.

## 2026-10-22 — Free exercise selection

- Removed dropdown/Next restrictions and separate machine-busy/skip controls. Choose any exercise directly without marking it skipped.
- Preserved logged set counts and exercise selection through reload; Finish still identifies unfinished lifts and prevents accidental incomplete submission.
- Retained compatibility with previously saved explicit omissions and their restore action; historical data is not rewritten.
- Validation: production build, 41 unit tests and 20 Chromium/mobile WebKit browser checks, including jumping past unfinished lifts, returning after reload, missing-set validation, and cardio submission. One mobile WebKit recovery check timed out during the full run and passed on an isolated rerun.

## 2026-10-22 — Cardio logging, unavailable machines, and timer alerts

- Added treadmill minutes, mph, and incline fields with original cardio targets. Duration exports to Sheets; strength placeholders are not used as cardio measurements.
- Added Next up, persistent machine-busy deferral with a return list, and explicit machine-unavailable omissions with an undo action. Omitted sets are never fabricated; deferred exercises remain required at Finish.
- Added opt-in timer tones, a test beep, visible completion, and vibration where supported. Browser audio support and an unlocked/active audio session are required; no physical-iPhone or locked-screen alert guarantee is claimed.
- Reused saved credentials for submission, kept restored logging available during refresh, distinguished token presence from verified writes, and extended bounded retries to transient GitHub read failures.
- Validation: 41 unit tests and 20 Chromium/mobile WebKit browser checks, including cardio export, omission recovery, transient read retries, audio scheduling with an injected audio implementation, and 390 × 664 screen fit. Production build verified. Audio hardware on a physical iPhone was not tested.

## 2026-10-21 — 90-second rest interval

- Set the workout rest countdown and Restart button to 90 seconds for every exercise, as requested.
- Updated the displayed rest interval and README to match.
- Validation: production build passed; existing browser recovery and submission checks passed in Chromium and mobile WebKit.

## 2026-10-21 — Verified staging test processing

- Verified the user-designated test in the private staging copy, Test Workout Log, preserving unknown measurements and unique IDs.
- Read back every submitted cell and checked unique set IDs before publishing the acknowledgment and clearing the processed queue entry.
- Retained current training days and targets because synthetic test data must not drive progression. Original Daily Health Data workbook unchanged.
- Validation: live Sheets readback matched the prepared batch across all 22 columns; duplicate-ID check passed. No application code changed; application tests were not rerun for this data/documentation operation.

## 2026-10-21 — Documentation policy

- Added this changelog and linked it from the existing README.
- Updated the README to describe required sets, forward-navigation locks, exercise set counts, and missing-set recovery links.
- Added the requirement to update both documents for every project change to AGENTS.md, including documentation and workout-processing changes.
- Validation: reviewed the documentation against current code and recent commit history; checked the diff for whitespace errors. No application tests were run for this documentation-only change.

## 2026-10-21 — Require complete lifts before advancing

- Blocked Next exercise and forward exercise-selector jumps until preceding lifts have all prescribed sets logged. Backward navigation remains available.
- Added logged/prescribed counts to the exercise selector and remaining-set guidance beside the set count.
- Finish identifies incomplete lifts and provides buttons to return to them, instead of suggesting a GitHub reconnection for a validation failure.
- Validation: production build and 38 unit tests passed. Existing 12 browser checks passed; the two new navigation checks passed in Chromium and mobile WebKit after correcting an assertion for a native option element.
- Publication: GitHub Pages deployment succeeded and the live JavaScript was checked for the navigation fix (source commit 429b48e).

## 2026-10-21 — Recover workouts and simplify mobile logging

- Saved active workouts, session plans, selected exercises, pending submissions, and rest deadlines on the device so reloads and unavailable GitHub connections do not discard logged sets.
- Remembered the GitHub token in this browser until Disconnect removes it.
- Added a rest countdown after each completed set, with Restart and Clear controls, plus load/reps/RIR plus-minus buttons.
- Compacted the workout view; notes and equipment options expand when needed. Verified the main controls fit a 390 × 664 viewport.
- Added service-worker update checks and automatic refresh when an updated worker takes over outside an active workout.
- Validation: production build, 38 unit tests, and 12 Chromium/mobile WebKit browser checks passed. Inspected a compact-view screenshot. Physical iPhone behavior was not verified directly.
- Publication: GitHub Pages deployment succeeded and the live page was checked for the new version (source commit 36b53fa).

## 2026-10-17 — Git workout queue and processing workflow

- Established completed.json as the completed-workout queue and next-week.json as the upcoming plan.
- Added GitHub submission with stable session/set IDs, conflict handling, and duplicate protection.
- Added the ChatGPT workout-processing workflow with verified Sheets receipts before clearing queued sessions and publishing updated targets.
- Historical entry reconstructed from commit 05c933e and existing project documentation; no additional retrospective test or deployment claims are made here.
