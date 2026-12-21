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

const packs = {
    EN: {
        layout: 'QWERTY',
        keys: 'asdfghjkl;',
        short: 'ash dad hal sal lad fad ask sad has all gal',
        long: 'dash glad flask hall sash fall lash gala salad flag glass flash shall',
    },
    DE: {
        layout: 'QWERTZ',
        keys: 'asdfghjklöä',
        short: 'als das fass ja lag öl aal sah da gas',
        long: 'glas saal kahl falls jagd hals haas kalk fahl glasfass gags',
    },
};

export function lesson(language: Language, age: Age) {
    const pack = packs[language];
    const level = ages.indexOf(age);
    const names = 'ada alf hal jas sal ash gal';
    const words = new Set(`${names} ${pack.short} ${level ? pack.long : ''}`.split(' '));
    if (level) {
        for (const name of ['sasha', 'lala', 'asha', 'kala', 'dahl', 'gala', 'jada']) {
            words.add(name);
        }
    }
    return {
        layout: pack.layout,
        keys: pack.keys,
        words: [...words].filter(word => level !== 2 || word.length >= 4),
        goal: 4 + level * 2,
        seconds: 50 - level * 5,
        reveal: 2500 - level * 500,
    };
}
