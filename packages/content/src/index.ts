/**
 * Home-row practice packs.
 *
 * @copyright 2026 ISB Bayern
 * @author Tobias Garske
 * @license GPL-3.0-or-later
 */
export const ages = ['6–8', '9–11', '12+'] as const;
export type Age = typeof ages[number];
export type Language = 'EN' | 'DE';
export const levels = ['Home row', 'Upper row', 'Lower row', 'Capitals', 'Punctuation'] as const;
export const rows = {
    EN: ['qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'],
    DE: ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnm,.-'],
};
export const games = {
    balloons: ['Pop the Balloons', 'Type the name above any balloon to pop it.', 1],
    ducks: ['Don’t Type That!', 'Avoid the duck marked ×. Its first letter costs a life!', 2],
    memory: ['Flash Memory', 'Remember the jellyfish’s name. Type it once it disappears.', 3],
    steady: ['Steady Hands', 'Type the saucer names. Every wrong key costs a life!', 4],
    mirror: ['Mirror Reef', 'Type the label backwards, starting from the right.', 3],
    echo: ['Echo Pond', 'Type each duck’s name twice in a row to score a hit.', 2],
    shortest: ['Tiny Targets', 'Type the shortest label. Ties count. A longer choice costs a life!', 1],
    alphabet: ['ABC Orbit', 'Type the first name in alphabetical order. Other names cost a life!', 4],
    rush: ['Time Bank', 'Start with half the time. Each hit adds 2 seconds to your clock.', 1],
    relay: ['Star Relay', 'Follow the star from left to right. A wrong target costs a life!', 4],
} as const;
export type Game = keyof typeof games;
export const gameIds = Object.keys(games) as Game[];
export const boss = ['Boss Blitz', 'Disable both arms, then the core. Avoid × targets. Every mistake costs a life!', 5] as const;

export type Lesson = {
    version: 1;
    name: string;
    language: Language;
    age: Age;
    layout: string;
    keys: string;
    words: string[];
    goal: number;
    seconds: number;
    reveal: number;
    stages: Game[];
    prerequisite: string;
    accuracy: number;
    wpm: number;
};

const packs = {
    EN: {
        layout: 'QWERTY',
        keys: 'asdfghjkl;',
        short: 'ash dad hal sal lad fad ask sad has all gal',
        long: 'dash glad flask hall sash fall lash gala salad flag glass flash shall',
        upper: 'quiet toy red kite tree water roof play puppy yellow',
        lower: 'zebra box van music candy bike fox moon bird cloud',
    },
    DE: {
        layout: 'QWERTZ',
        keys: 'asdfghjklöä',
        short: 'als das fass ja lag öl aal sah da gas',
        long: 'glas saal kahl falls jagd hals haas kalk fahl glasfass gags',
        upper: 'quer tor uhr igel rot tee tür haus pilot wolf zug',
        lower: 'box vampir mond buch wolke baum vogel fuchs yacht taxi',
    },
};

export function lesson(language: Language, age: Age, step = 0): Lesson {
    const pack = packs[language];
    const level = ages.indexOf(age);
    const names = 'ada alf hal jas sal ash gal';
    const words = new Set(`${names} ${pack.short} ${level ? pack.long : ''}`.split(' '));
    if (level) {
        for (const name of ['sasha', 'lala', 'asha', 'kala', 'dahl', 'gala', 'jada']) {
            words.add(name);
        }
    }
    let targets = [...words].filter(word => level !== 2 || word.length >= 4);
    if (step > 0) {
        targets = (step === 1 ? pack.upper : pack.lower).split(' ');
    }
    if (step >= 3) {
        targets = [...pack.upper.split(' '), ...targets].map(word => word.charAt(0).toUpperCase() + word.slice(1));
    }
    if (step === 4) {
        targets = targets.map((word, i) => word + '.,!?'.charAt(i % 4));
    }
    return {
        version: 1,
        name: `${levels[step]} · ${language} · ${age}`,
        prerequisite: '',
        accuracy: 0,
        wpm: 0,
        language,
        age,
        stages: [...gameIds],
        layout: pack.layout,
        keys: pack.keys + (step >= 1 ? rows[language][0] : '') + (step >= 2 ? rows[language][2]!.slice(0, 7) : '') +
            (step >= 3 ? targets.map(word => word[0]).join('') : '') + (step >= 4 ? '.,!?' : ''),
        words: targets,
        goal: 4 + level * 2,
        seconds: 50 - level * 5,
        reveal: 2500 - level * 500,
    };
}

export function checkPrerequisites(items: Lesson[]) {
    for (const item of items) {
        const seen = new Set<string>();
        let current = item;
        while (current.prerequisite) {
            if (seen.has(current.name)) {
                throw new Error('Lessons cannot depend on each other in a loop.');
            }
            seen.add(current.name);
            const previous = items.find(candidate => candidate.name === current.prerequisite);
            if (!previous) {
                throw new Error(`Save prerequisite “${current.prerequisite}” first or select another one.`);
            }
            current = previous;
        }
    }
}

export function validateLesson(data: unknown): Lesson {
    if (!data || typeof data !== 'object' || !('version' in data) || data.version !== 1) {
        throw new Error('Expected a Typing Arcade lesson, version 1.');
    }
    const value = data as Record<string, unknown>;
    const {language, age, name, words, seconds, goal, reveal, stages} = value;
    if ((language !== 'EN' && language !== 'DE') || !ages.some(band => band === age)) {
        throw new Error('Choose an English or German lesson and a supported age group.');
    }
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 48) {
        throw new Error('Enter a lesson name of 1 to 48 characters.');
    }
    const allowed = language === 'EN' ? /^[a-zA-Z][a-zA-Z.,!?]{0,9}$/ : /^[a-zA-ZäöüÄÖÜß][a-zA-ZäöüÄÖÜß.,!?]{0,9}$/;
    if (!Array.isArray(words) || words.length > 500 || words.some(w => typeof w !== 'string' || !allowed.test(w))) {
        throw new Error('Use up to 500 labels of 1–10 characters. Start with a letter; punctuation allowed: . , ! ?');
    }
    if (new Set(words.map(w => w[0].toLowerCase())).size < 3) {
        throw new Error('Include at least three different starting letters for simultaneous targets.');
    }
    if (!Array.isArray(stages) || new Set(stages).size < 4 || stages.some(id => !gameIds.includes(id))) {
        throw new Error('Select at least four different games from the map.');
    }
    if (typeof seconds !== 'number' || !Number.isInteger(seconds) || seconds < 10 || seconds > 180 ||
        typeof goal !== 'number' || !Number.isInteger(goal) || goal < 2 || goal > 30 ||
        typeof reveal !== 'number' || !Number.isInteger(reveal) || reveal < 500 || reveal > 5000) {
        throw new Error('Use 10–180 seconds, 2–30 hits and a memory preview of 500–5000 milliseconds.');
    }
    const {prerequisite = '', accuracy = 0, wpm = 0} = value;
    if (typeof prerequisite !== 'string' || prerequisite.length > 48 || prerequisite === name.trim() ||
        typeof accuracy !== 'number' || !Number.isInteger(accuracy) || accuracy < 0 || accuracy > 100 ||
        typeof wpm !== 'number' || !Number.isInteger(wpm) || wpm < 0 || wpm > 200) {
        throw new Error('Choose a different prerequisite and set accuracy to 0–100 and WPM to 0–200.');
    }
    const pack = packs[language];
    const letters = new Set(words.join(''));
    const keys = [...new Set(pack.keys + [...letters].sort().join(''))].filter(key => letters.has(key)).join('');
    return {
        version: 1, name: name.trim(), language, age: age as Age, layout: pack.layout, keys,
        words: [...new Set<string>(words)], goal, seconds, reveal, stages: [...new Set<Game>(stages)],
        prerequisite, accuracy, wpm,
    };
}
