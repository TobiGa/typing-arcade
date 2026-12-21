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
Press Escape to pause. Sound effects are optional; use the Sound button to enable them.
Golden targets unlock a choice of three upgrades when you clear the stage.

Choose four different challenges from the shuffled map. The ten games include balloon popping,
decoy ducks, flash memory, precision typing, reverse spelling, double typing, shortest-word
selection, alphabetical order, time bonuses and a star relay.
In Boss Blitz, disable the left arm, right arm and core
in order. Each part takes several hits. Avoid targets marked ×.

Three consecutive perfect words double your points; five triple them. A wrong key breaks the
streak, even with a shield. Each stage starts a new streak. Targets stop moving when you start
typing their label, and the game respects your system's reduced-motion preference.

The browser stores the top five completed runs and per-key practice statistics for each pack and age band.
Words containing keys you often miss appear more frequently. Runs themselves are not resumed on reload.

## Typing progression

Win Boss Blitz to unlock the next level in the lesson dropdown: Home row → Upper row →
Lower row → Capitals → Punctuation. Unlocks are separate for each language and age band.
The keyboard shows finger positions and highlights the next key after you select a target.
Flash Memory, Mirror Reef, ABC Orbit and Tiny Targets hide next-key hints.

The final report covers the entire run, including retries. WPM counts five characters from
completed labels as one word and excludes pauses and memory previews. Accuracy counts correct
letter and punctuation attempts. The report shows up to three weak keys where the intended
key could be identified. Best speed, accuracy and points are tracked separately.

Adaptive time is on by default. A mastered run with at least 95% accuracy reduces the next
run's base time by 10 percentage points. Missing mastery adds 10 points. The total adjustment
stays within ±20% for each lesson. Turn it off on the opening map to use fixed timing.

## Lesson editor

On the opening map, select **Lesson editor** to adapt the current pack, or **New lesson** to start blank.
Paste names separated by spaces or newlines. A trailing comma is part of a label. Use at least
three distinct initials so each target can be selected unambiguously. Labels can include
`. , ! ?` and are case-sensitive if any label contains capitals. Choose an age band to set
defaults, then adjust the time, hit goal, memory preview and available games.

Optionally require mastery of another saved lesson before play. A boss win is enough for
mastery unless you set minimum accuracy or WPM. Both thresholds apply to the same winning run.
Save to play immediately. To edit later, select the saved lesson and reopen the editor.
Custom lesson records are stored by name. When sharing a sequence, import prerequisites first.

Lessons are local to this browser and site. Use **Export JSON** to keep a backup or share one.
**Import JSON** loads a version 1 draft; give it a unique name and save to add it to the library.
Layout and practice keys are derived from the language and word list on import.
There is no Moodle backend yet. See [docs/PLAN.md](docs/PLAN.md).

`pnpm test` runs the engine tests. `pnpm build` type-checks and builds `apps/standalone/dist` for static hosting.

## License

GPL-3.0-or-later. See [LICENSE](LICENSE).
