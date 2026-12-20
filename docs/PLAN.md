# Plan: typing arcade for schools (Moodle 5.3 activity plugin)

Name: **Typing Arcade**, plugin `mod_typingarcade`. Confirm it is free in the Moodle plugins directory before submitting.

## Setup (once you say start)
- Create `~/Work/typing-arcade/` as a monorepo with pnpm workspaces, TypeScript and Vite.
- Create a public GitHub repo `tobiga/typing-arcade`, licensed GPL-3.0-or-later (the Moodle plugins directory requires a GPL license).
- Layout: `packages/engine`, `packages/content` (language and layout packs), `apps/standalone`, `moodle/mod_typingarcade`.
- Later, publish the plugin from its own `moodle-mod_typingarcade` repo, which is the directory's convention; CI copies it out of the monorepo.

## Phase 1: engine slice (standalone)
- Platform interface: loadLesson, saveProgress, submitScore, leaderboard, race. Standalone uses localStorage.
- Run loop: stage card → play → result → pick 1 of 3 → boss every 5–6 stages, with 3 lives.
- 4 stages to start: Pop the Balloons, Don't Type That!, Flash Memory, Steady Hands.
- Golden words → 5 run upgrades. Per-key stats → adaptive picking of weak-key words.
- Home-row curriculum: DE on QWERTZ and EN on QWERTY. Age bands 6–8, 9–11, 12+.

## Phase 2: lesson format + editor
- Versioned JSON schema: language, layout, key set, words, categories, stages, hurdles, age band.
- Editor works standalone too: paste words, pick an age band, then advanced options. Import and export.

## Phase 3: Moodle plugin core (5.3)
- Check the Moodle 5.x layout (`public/` directory, AMD/ES module build) against the dev docs before writing code.
- Lesson scopes via contexts (global/site, category, course, private), with fork-to-adapt.
- Gradebook, activity completion, capabilities, privacy provider, backup/restore.
- Engine bundled as a prebuilt module with no external CDN, and Mustache templates.
- Score submissions carry a keystroke log that the server checks for plausibility.
- CI: moodle-plugin-ci (phpcs, phpdoc, PHPUnit, Behat). Local dev runs on moodle-docker.

## Phase 4: async competition
- Leaderboards per stage, level and course, with teacher visibility modes (full, top 5, own rank, nicknames).
- Ghost races that replay recorded keystroke timings.

## Phase 5: live racing (WebRTC first, light polling as fallback)
- One race protocol (join, countdown, progress, finish), behind a transport interface, so the engine doesn't care how messages travel.
- Primary transport, WebRTC data channels: star layout with the teacher's browser as host.
  - Handshake through a few Moodle calls at join only; no public third-party STUN servers by default.
  - Optional admin setting for a TURN server URL, for schools that run one.
- Fallback transport, light polling: a kid whose WebRTC link fails within about 5 seconds switches automatically.
  - One request every 2 seconds sends the kid's progress and returns everyone's.
  - Race state lives in Moodle's cache (MUC), not the database, and the payload is a few numbers per racer.
  - A class of 30 makes about 15 requests per second, only for the race's 1–3 minutes.
- Mixed races work: the host browser also polls, so it bridges kids on polling and kids on WebRTC into one race.
- Smooth display: progress bars extrapolate from each racer's speed between updates, so 2-second updates still look fluid.
- Final results plus keystroke logs go to Moodle for grades; both the host and Moodle check them for plausibility.

## Phase 6: content and polish
- More stages, incremental workshop stages, more language and layout packs, accessibility options, and submission to the plugins directory.
