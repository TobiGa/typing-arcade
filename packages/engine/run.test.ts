/**
 * Run progression and keyboard rules.
 *
 * @copyright 2026 ISB Bayern
 * @author Tobias Garske
 * @license GPL-3.0-or-later
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {ages, lesson} from '../content/src/index.ts';
import {pick, Run} from './src/index.ts';

test('all packs can finish four stages and the boss using only home-row keys', () => {
    for (const language of ['DE', 'EN'] as const) {
        for (const age of ages) {
            const pack = lesson(language, age);
            assert.ok(pack.words.every(word => [...word].every(letter => pack.keys.includes(letter))));
            const run = new Run(pack, {});
            let now = 0;
            for (let stage = 1; stage <= 5; stage++) {
                assert.equal(run.stage, stage);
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

test('memory ignores early keys and reveals the word again after a miss', () => {
    const run = new Run(lesson('EN', '12+'), {});
    run.stage = 3;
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
    run.stage = 2;
    run.choose('shield');
    run.start(0);
    const trap = run.targets.find(t => t.trap)!.word.charAt(0);
    run.type(trap, 1);
    assert.equal(run.lives, 3);
    run.type(trap, 2);
    assert.equal(run.lives, 2);
    run.stage = 4;
    run.start(3);
    run.type('x', 4);
    run.type('x', 5);
    assert.equal(run.phase, 'over');
});
