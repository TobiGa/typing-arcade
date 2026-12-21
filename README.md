# Typing Arcade

A typing game for schools. Students learn touch typing through short arcade-style stages with score hurdles, roguelike runs and upgrades earned by typing special golden words.

It is planned as a Moodle 5.3 activity plugin (`mod_typingarcade`), with:

- global lessons, plus course and private ones that teachers can create or adapt
- language and keyboard-layout packs
- leaderboards, ghost races and live races between students in a course

## Play the standalone game

Use Node 22.20+ and pnpm 10 from this repository:

```sh
pnpm install
pnpm dev
```

Open the local URL printed by Vite. Select an English or German home-row pack and an age band.
Use a physical keyboard to type a balloon's label, without Enter. Backspace undoes a letter.
Press Escape to pause. Golden balloons unlock a choice of three upgrades when you clear the stage.
Finish four challenges and Boss Blitz before running out of lives.

The browser stores the top five completed runs and per-key practice statistics for each pack and age band.
Words containing keys you often miss appear more frequently. Runs themselves are not resumed on reload.

`pnpm test` runs the engine tests. `pnpm build` type-checks and builds `apps/standalone/dist` for static hosting.
This is Phase 1 in the existing repository, not yet an installable Moodle activity. See [docs/PLAN.md](docs/PLAN.md).

## License

GPL-3.0-or-later. See [LICENSE](LICENSE).
