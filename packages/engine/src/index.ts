/**
 * Keyboard-driven arcade run. All times are monotonic milliseconds.
 *
 * @copyright 2026 ISB Bayern
 * @author Tobias Garske
 * @license GPL-3.0-or-later
 */
import type {Game, Lesson} from '../../content/src/index.ts';
export type Stats = Record<string, {tries: number; errors: number}>;
export type Score = {points: number; stage: number; won: boolean};
export type Progress = {mastered: boolean; bestWpm: number; bestAccuracy: number; adjustment: number};
export const initialProgress: Progress = {mastered: false, bestWpm: 0, bestAccuracy: 0, adjustment: 0};
export interface Platform {
    loadLesson(): Lesson;
    saveProgress(stats: Stats): void;
    submitScore(score: Score): void;
    leaderboard(): Score[];
    // Live racing is optional for offline platforms.
    race?: (progress: number) => void;
}

export const upgrades = ['time', 'shield', 'heart', 'bonus', 'focus'] as const;
export type Upgrade = typeof upgrades[number];
type Phase = 'map' | 'ready' | 'play' | 'paused' | 'result' | 'choose' | 'over' | 'won';
type Target = {word: string; gold: boolean; trap: boolean; id: number};

export function pick(words: string[], stats: Stats, random = Math.random): string {
    const weights = words.map(word => 1 + 4 * Math.max(...[...word].map(key => {
        const stat = stats[key];
        return stat ? stat.errors / stat.tries : 0;
    })));
    let draw = random() * weights.reduce((sum, weight) => sum + weight, 0);
    return words.find((_, index) => (draw -= weights[index]!) < 0)!;
}

export class Run {
    readonly lesson: Lesson;
    readonly stats: Stats;
    phase: Phase = 'map';
    readonly map: Game[];
    readonly completed: Game[] = [];
    private selected: Game;
    stage = 1;
    lives = 3;
    points = 0;
    streak = 0;
    lastAward = 0;
    private perfect = true;
    hits = 0;
    misses = 0;
    correct = 0;
    gold = 0;
    remaining = 0;
    reveal = 0;
    prefix = '';
    targets: Target[] = [];
    choices: Upgrade[] = [];
    boosts = {time: 0, shield: 0, heart: 0, bonus: 0, focus: 0};
    private serial = 0;
    private last = 0;
    private elapsed = 0;
    private letters = 0;
    private attempts = 0;
    private errors = 0;
    private practice: Stats = {};
    readonly caseSensitive: boolean;
    adjustment = 0;

    constructor(lesson: Lesson, stats: Stats) {
        this.lesson = lesson;
        this.caseSensitive = lesson.words.some(word => word !== word.toLowerCase());
        this.stats = stats;
        this.map = [...lesson.stages];
        this.selected = this.map[0]!;
        for (let i = this.map.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.map[i], this.map[j]] = [this.map[j]!, this.map[i]!];
        }
    }

    get mode() {
        return this.stage === 5 ? 'boss' : this.selected;
    }

    get single() {
        return this.mode === 'memory' || this.mode === 'mirror' || this.mode === 'echo';
    }

    get hint() {
        if (this.phase !== 'play' || !this.prefix || ['memory', 'mirror', 'alphabet', 'shortest'].includes(this.mode)) {
            return '';
        }
        const target = this.targets.find(item => item.word.startsWith(this.prefix))!;
        return target.word.charAt(this.prefix.length);
    }

    get report() {
        const wpm = this.elapsed ? Math.floor(this.letters * 12000 / this.elapsed) : 0;
        const accuracy = this.attempts ? Math.floor(100 * (this.attempts - this.errors) / this.attempts) : 0;
        const weak = Object.entries(this.practice).filter(([, stat]) => stat.errors)
            .sort(([, a], [, b]) => b.errors / b.tries - a.errors / a.tries)
            .slice(0, 3).map(([key]) => key);
        const mastered = this.phase === 'won' && accuracy >= this.lesson.accuracy && wpm >= this.lesson.wpm;
        return {wpm, accuracy, weak, mastered};
    }

    progress(previous: Progress, adaptive: boolean): Progress {
        const {accuracy, wpm, mastered} = this.report;
        const change = !mastered ? 10 : accuracy >= 95 ? -10 : 0;
        return {
            mastered: previous.mastered || mastered,
            bestWpm: Math.max(wpm, previous.bestWpm),
            bestAccuracy: Math.max(accuracy, previous.bestAccuracy),
            adjustment: adaptive ? Math.max(-20, Math.min(20, previous.adjustment + change)) : previous.adjustment,
        };
    }

    select(game: Game) {
        if (this.phase !== 'map' || !this.map.includes(game) || this.completed.includes(game)) {
            throw new Error('This game is not available on the current map.');
        }
        this.selected = game;
        this.phase = 'ready';
    }

    get goal() {
        return this.lesson.goal + (this.stage === 5 ? 2 : 0);
    }

    get multiplier() {
        return this.streak >= 5 ? 3 : this.streak >= 3 ? 2 : 1;
    }

    get bossParts() {
        const arm = Math.floor(this.goal / 3);
        return [
            {slot: 0, name: 'Left arm', size: arm, remaining: Math.max(0, arm - this.hits)},
            {slot: 2, name: 'Right arm', size: arm, remaining: Math.min(arm, Math.max(0, 2 * arm - this.hits))},
            {slot: 1, name: 'Core', size: this.goal - 2 * arm, remaining: this.goal - Math.max(2 * arm, this.hits)},
        ];
    }

    get activePart() {
        return this.bossParts.find(part => part.remaining > 0);
    }

    get duration() {
        const base = this.mode === 'rush' ? Math.ceil(this.lesson.seconds / 2) : this.lesson.seconds;
        return base * (1000 + this.adjustment * 10) + (8 * this.boosts.time + (this.mode === 'memory' ? 15 : 0)) * 1000;
    }

    private spawn(slot: number) {
        const used = this.targets.filter((_, index) => index !== slot).map(target => target.word.charAt(0).toLowerCase());
        const candidates = this.lesson.words.filter(candidate => !used.includes(candidate.charAt(0).toLowerCase()));
        const fresh = candidates.filter(candidate => candidate !== this.targets[slot]?.word);
        const label = pick(fresh.length ? fresh : candidates, this.stats);
        const word = this.mode === 'mirror' ? [...label].reverse().join('') : this.mode === 'echo' ? label.repeat(2) : label;
        const trap = this.mode === 'boss' ? slot !== this.activePart!.slot : this.mode === 'ducks' && slot === this.hits % 3;
        this.targets[slot] = {id: ++this.serial, word, trap, gold: !trap && this.serial % 3 === 1};
        if (this.mode === 'memory') {
            this.reveal = this.lesson.reveal;
        }
    }

    private wave() {
        this.targets = [];
        for (let slot = 0; slot < (this.single ? 1 : 3); slot++) {
            this.spawn(slot);
        }
        if (this.mode === 'shortest' || this.mode === 'alphabet' || this.mode === 'relay') {
            const words = this.targets.map(target => target.word);
            const first = [...words].sort(new Intl.Collator(this.lesson.language).compare)[0];
            const shortest = Math.min(...words.map(word => word.length));
            this.targets.forEach((target, index) => {
                target.trap = this.mode === 'shortest' ? target.word.length !== shortest :
                    this.mode === 'alphabet' ? target.word !== first : index !== this.hits % 3;
                target.gold = !target.trap && (this.mode === 'relay' || this.hits % 3 === 0);
            });
        }
        if (this.hits % 3 === 0) {
            this.targets.find(target => !target.trap)!.gold = true;
        }
    }

    start(now: number) {
        this.phase = 'play';
        this.remaining = this.duration;
        this.last = now;
        this.hits = this.misses = this.correct = this.gold = this.reveal = 0;
        this.streak = this.lastAward = 0;
        this.perfect = true;
        this.prefix = '';
        this.wave();
    }

    tick(now: number) {
        if (this.phase !== 'play') {
            return;
        }
        const elapsed = now - this.last;
        this.last = now;
        this.elapsed += Math.max(0, Math.min(this.remaining, elapsed) - this.reveal);
        this.remaining = Math.max(0, this.remaining - elapsed);
        this.reveal = Math.max(0, this.reveal - elapsed);
        if (!this.remaining) {
            this.lives--;
            this.phase = this.lives ? 'result' : 'over';
        }
    }

    pause(now: number) {
        this.tick(now);
        if (this.phase === 'play') {
            this.phase = 'paused';
        } else if (this.phase === 'paused') {
            this.last = now;
            this.phase = 'play';
        }
    }

    type(key: string, now: number) {
        this.tick(now);
        if (this.phase !== 'play' || this.reveal) {
            return;
        }
        if (key === 'Backspace') {
            this.prefix = this.prefix.slice(0, -1);
            return;
        }
        if (key.length !== 1) {
            return;
        }
        const next = this.prefix + (this.caseSensitive ? key : key.toLowerCase());
        this.attempts++;
        const slot = this.targets.findIndex(target => !target.trap && target.word.startsWith(next));
        const target = this.targets[slot];
        // Before lock-on there is no unambiguous intended letter, except in memory mode.
        const intended = target ?? (this.prefix || this.single
            ? this.targets.find(item => item.word.startsWith(this.prefix)) : undefined);
        if (intended) {
            const expected = intended.word.charAt(this.prefix.length);
            for (const stats of [this.practice, this.stats]) {
                const stat = stats[expected] ??= {tries: 0, errors: 0};
                stat.tries++;
                if (!target) {
                    stat.errors++;
                }
            }
        }
        if (!target) {
            this.misses++;
            this.errors++;
            this.streak = 0;
            this.perfect = false;
            if (this.boosts.shield) {
                this.boosts.shield--;
            } else if (this.mode === 'steady' || this.mode === 'boss' ||
                this.targets.some(item => item.trap && item.word.startsWith(next))) {
                if (!--this.lives) {
                    this.phase = 'over';
                }
            }
            if (this.mode === 'memory') {
                this.reveal = this.lesson.reveal;
                this.prefix = '';
            }
            return 'miss';
        }
        this.correct++;
        this.prefix = next;
        if (target.word !== next) {
            return 'key';
        }
        this.prefix = '';
        this.letters += target.word.length;
        this.gold += Number(target.gold);
        if (this.perfect) {
            this.streak++;
        }
        this.perfect = true;
        this.lastAward = ((target.gold ? 200 : 100) + 50 * this.boosts.bonus) * this.multiplier;
        this.points += this.lastAward;
        if (this.mode === 'rush') {
            this.remaining += 2000;
        }
        this.hits++;
        if (this.hits === this.goal) {
            this.phase = this.stage === 5 ? 'won' : 'result';
        } else if (['ducks', 'boss', 'shortest', 'alphabet', 'relay'].includes(this.mode)) {
            this.wave();
        } else {
            this.spawn(slot);
        }
        return 'hit';
    }

    advance() {
        if (this.hits === this.goal) {
            this.completed.push(this.selected);
            this.stage++;
            if (this.gold) {
                const pool = [...upgrades];
                this.choices = Array.from({length: 3}, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!);
                this.phase = 'choose';
                return;
            }
            this.phase = this.stage === 5 ? 'ready' : 'map';
            return;
        }
        this.phase = 'ready';
    }

    choose(upgrade: Upgrade) {
        this.boosts[upgrade]++;
        if (upgrade === 'heart') {
            this.lives++;
        }
        this.phase = this.stage === 5 ? 'ready' : 'map';
    }
}
