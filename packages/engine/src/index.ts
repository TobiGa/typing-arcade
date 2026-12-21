/**
 * Keyboard-driven arcade run. All times are monotonic milliseconds.
 *
 * @copyright 2026 ISB Bayern
 * @author Tobias Garske
 * @license GPL-3.0-or-later
 */
export type Lesson = {words: string[]; keys: string; seconds: number; goal: number; reveal: number};
export type Stats = Record<string, {tries: number; errors: number}>;
export type Score = {points: number; stage: number; won: boolean};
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
type Phase = 'ready' | 'play' | 'paused' | 'result' | 'choose' | 'over' | 'won';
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
    phase: Phase = 'ready';
    stage = 1;
    lives = 3;
    points = 0;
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

    constructor(lesson: Lesson, stats: Stats) {
        this.lesson = lesson;
        this.stats = stats;
    }

    get goal() {
        return this.lesson.goal + (this.stage === 5 ? 2 : 0);
    }

    get duration() {
        return (this.lesson.seconds + 8 * this.boosts.time + (this.stage === 3 ? 15 : 0)) * 1000;
    }

    private spawn(slot: number) {
        const used = this.targets.map(target => target.word[0]);
        const word = pick(this.lesson.words.filter(candidate => !used.includes(candidate[0])), this.stats);
        const trap = (this.stage === 2 || this.stage === 5) && slot === this.hits % 3;
        this.targets[slot] = {id: ++this.serial, word, trap, gold: !trap && this.serial % 3 === 1};
        if (this.stage === 3) {
            this.reveal = this.lesson.reveal;
        }
    }

    private wave() {
        this.targets = [];
        for (let slot = 0; slot < (this.stage === 3 ? 1 : 3); slot++) {
            this.spawn(slot);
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
        this.prefix = '';
        this.wave();
    }

    tick(now: number) {
        if (this.phase !== 'play') {
            return;
        }
        const elapsed = now - this.last;
        this.last = now;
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
        const next = this.prefix + key.toLowerCase();
        const slot = this.targets.findIndex(target => !target.trap && target.word.startsWith(next));
        const target = this.targets[slot];
        // Before lock-on there is no unambiguous intended letter, except in memory mode.
        const intended = target ?? (this.prefix || this.stage === 3
            ? this.targets.find(item => item.word.startsWith(this.prefix)) : undefined);
        if (intended) {
            const expected = intended.word.charAt(this.prefix.length);
            const stat = this.stats[expected] ??= {tries: 0, errors: 0};
            stat.tries++;
            if (!target) {
                stat.errors++;
            }
        }
        if (!target) {
            this.misses++;
            if (this.boosts.shield) {
                this.boosts.shield--;
            } else if (this.stage >= 4 || this.targets.some(item => item.trap && item.word.startsWith(next))) {
                if (!--this.lives) {
                    this.phase = 'over';
                }
            }
            if (this.stage === 3) {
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
        this.gold += Number(target.gold);
        this.points += (target.gold ? 200 : 100) + 50 * this.boosts.bonus;
        this.hits++;
        if (this.hits === this.goal) {
            this.phase = this.stage === 5 ? 'won' : 'result';
        } else if (this.stage === 2 || this.stage === 5) {
            this.wave();
        } else {
            this.spawn(slot);
        }
        return 'hit';
    }

    advance() {
        if (this.hits === this.goal) {
            this.stage++;
            if (this.gold) {
                const pool = [...upgrades];
                this.choices = Array.from({length: 3}, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!);
                this.phase = 'choose';
                return;
            }
        }
        this.phase = 'ready';
    }

    choose(upgrade: Upgrade) {
        this.boosts[upgrade]++;
        if (upgrade === 'heart') {
            this.lives++;
        }
        this.phase = 'ready';
    }
}
