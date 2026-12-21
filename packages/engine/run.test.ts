/**
 * Run progression and keyboard rules.
 *
 * @copyright 2026 ISB Bayern
 * @author Tobias Garske
 * @license GPL-3.0-or-later
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {ages, checkPrerequisites, gameIds, lesson, levels, validateLesson} from '../content/src/index.ts';
import {initialProgress, pick, Run} from './src/index.ts';

test('all keyboard levels are playable and later levels require capitals and punctuation', () => {
    for (const language of ['DE', 'EN'] as const) {
        for (const [index] of levels.entries()) {
            const pack = lesson(language, '9–11', index);
            assert.ok(pack.words.every(word => [...word].every(key => pack.keys.includes(key))));
            assert.deepEqual(validateLesson(pack).words, pack.words);
            const run = new Run(pack, {});
            run.select('balloons');
            run.start(0);
            const word = run.targets[0]!.word;
            if (index >= 3) {
                assert.equal(run.type(word.charAt(0).toLowerCase(), 1), 'miss');
            }
            assert.equal(run.hint, '');
            for (const [i, key] of [...word].entries()) {
                run.type(key, i + 2);
                assert.equal(run.hint, word.charAt(i + 1));
            }
            assert.equal(run.hits, 1);
        }
    }
});

test('run report excludes pauses and memory previews, hides hints and identifies missed keys', () => {
    const run = new Run({...lesson('EN', '6–8'), words: ['abcde', 'bravo', 'clown']}, {});
    run.select('memory');
    run.start(0);
    const word = run.targets[0]!.word;
    run.type(word.charAt(0), 3000);
    assert.equal(run.hint, '');
    run.type('x', 3500);
    run.pause(7000);
    run.pause(17000);
    for (const key of word) {
        run.type(key, 18000);
    }
    assert.deepEqual(run.report, {wpm: 20, accuracy: 85, weak: [word.charAt(1)], mastered: false});
});

test('boss wins unlock by default, optional thresholds apply, and adaptive time stays within 20%', () => {
    const run = new Run(lesson('EN', '9–11'), {});
    let progress = initialProgress;
    for (let i = 0; i < 3; i++) {
        run.phase = 'over';
        progress = run.progress(progress, true);
    }
    assert.equal(progress.adjustment, 20);
    run.start(0);
    const word = run.targets[0]!.word;
    for (const key of word) {
        run.type(key, 1000);
    }
    run.phase = 'won';
    assert.equal(run.report.mastered, true);
    assert.equal(run.progress(progress, false).adjustment, 20);
    for (let i = 0; i < 5; i++) {
        progress = run.progress(progress, true);
    }
    assert.equal(progress.adjustment, -20);
    run.lesson.wpm = run.report.wpm + 1;
    assert.equal(run.report.mastered, false);
    assert.equal(run.progress(progress, true).mastered, true);
});

test('custom prerequisites must exist and cannot form cycles', () => {
    const a = {...lesson('EN', '9–11'), name: 'A'};
    const b = {...a, name: 'B', prerequisite: 'A'};
    checkPrerequisites([a, b]);
    assert.throws(() => checkPrerequisites([b]));
    assert.throws(() => checkPrerequisites([{...a, prerequisite: 'B'}, b]));
});

test('all packs can finish four stages and the boss using only home-row keys', () => {
    for (const language of ['DE', 'EN'] as const) {
        for (const age of ages) {
            const pack = lesson(language, age);
            assert.ok(pack.words.every(word => [...word].every(letter => pack.keys.includes(letter))));
            const run = new Run(pack, {});
            let now = 0;
            for (let stage = 1; stage <= 5; stage++) {
                assert.equal(run.stage, stage);
                if (stage < 5) {
                    run.select(gameIds[stage - 1]!);
                }
                run.start(now);
                for (let hit = 0; hit < run.goal; hit++) {
                    assert.equal(new Set(run.targets.map(t => t.word[0])).size, run.targets.length);
                    const target = run.targets.find(t => t.gold) ?? run.targets.find(t => !t.trap)!;
                    now += run.reveal;
                    for (const key of target.word) {
                        run.type(key, ++now);
                    }
                    assert.equal(run.hits, hit + 1);
                }
                if (stage < 5) {
                    assert.equal(run.phase, 'result');
                    run.advance();
                    assert.equal(new Set(run.choices).size, 3);
                    run.choose(run.choices[0]!);
                }
            }
            assert.equal(run.phase, 'won');
        }
    }
});

test('paused time is excluded and expiry costs one life even on a late key', () => {
    const run = new Run(lesson('EN', '6–8'), {});
    run.start(0);
    run.pause(500);
    run.pause(60500);
    run.type('a', 60000 + run.duration);
    run.tick(200000);
    assert.equal(run.lives, 2);
    assert.equal(run.phase, 'result');
    run.advance();
    assert.equal(run.stage, 1);
});

test('perfect hits multiply the award at three and five, but a corrected word breaks the streak', () => {
    const run = new Run(lesson('EN', '12+'), {});
    run.start(0);
    for (const multiplier of [1, 1, 2, 2, 3, 1]) {
        const target = run.targets[0]!;
        const before = run.points;
        if (run.hits === 5) {
            run.type('x', 0);
        }
        for (const key of target.word) {
            run.type(key, 0);
        }
        assert.equal(run.points - before, (target.gold ? 200 : 100) * multiplier);
    }
    assert.equal(run.streak, 0);
});

test('boss protects the core until each arm has taken two hits', () => {
    const run = new Run(lesson('EN', '9–11'), {});
    run.stage = 5;
    run.start(0);
    run.type(run.targets[1]!.word.charAt(0), 0);
    assert.equal(run.lives, 2);
    assert.equal(run.hits, 0);
    for (const slot of [0, 0, 2, 2, 1, 1, 1, 1]) {
        assert.equal(run.targets.findIndex(target => !target.trap), slot);
        for (const key of run.targets[slot]!.word) {
            run.type(key, 0);
        }
    }
    assert.equal(run.activePart, undefined);
    assert.equal(run.phase, 'won');
});

test('memory ignores early keys and reveals the word again after a miss', () => {
    const run = new Run(lesson('EN', '12+'), {});
    run.select('memory');
    run.start(0);
    const first = run.targets[0]!.word.charAt(0);
    run.type(first, 1);
    assert.equal(run.prefix, '');
    run.type('x', run.lesson.reveal);
    assert.equal(run.reveal, run.lesson.reveal);
    assert.equal(run.stats[first]?.errors, 1);
    assert.equal(pick(['x', first], run.stats, () => 0.3), first);
});

test('a shield absorbs one trap and steady hands ends at zero lives', () => {
    const run = new Run(lesson('DE', '9–11'), {});
    run.choose('shield');
    run.select('ducks');
    run.start(0);
    const trap = run.targets.find(t => t.trap)!.word.charAt(0);
    run.type(trap, 1);
    assert.equal(run.lives, 3);
    run.type(trap, 2);
    assert.equal(run.lives, 2);
    run.phase = 'map';
    run.select('steady');
    run.start(3);
    run.type('x', 4);
    run.type('x', 5);
    assert.equal(run.phase, 'over');
});

test('custom lessons round-trip and every map game supports just three different initials', () => {
    const custom = validateLesson({...lesson('DE', '9–11'), words: ['öl', 'ada', 'hallo'], goal: 3});
    assert.deepEqual(validateLesson(JSON.parse(JSON.stringify(custom))), custom);
    for (const invalid of [{version: 0}, {words: ['anna', 'ada', 'hallo']}, {stages: ['ducks']}, {goal: -1}]) {
        assert.throws(() => validateLesson({...custom, ...invalid}));
    }
    for (const id of gameIds) {
        const run = new Run(custom, {});
        run.select(id);
        run.start(0);
        for (let i = 0; i < 3; i++) {
            const target = run.targets.find(t => !t.trap)!;
            if (id === 'alphabet') {
                assert.equal(target.word, 'ada');
            } else if (id === 'shortest') {
                assert.equal(target.word, 'öl');
            } else if (id === 'mirror') {
                assert.ok(custom.words.includes([...target.word].reverse().join('')));
            } else if (id === 'echo') {
                assert.ok(custom.words.some(w => target.word === w.repeat(2)));
            } else if (id === 'relay') {
                assert.equal(run.targets[i], target);
            }
            for (const key of target.word) {
                run.type(key, (i + 1) * custom.reveal);
            }
        }
        if (id === 'rush') {
            assert.equal(run.remaining, 23000 - 3 * custom.reveal + 6000);
        }
        assert.equal(run.phase, 'result');
        run.advance();
        run.choose('time');
        assert.throws(() => run.select(id));
    }
});
