/**
 * Physical key positions and touch-typing guidance.
 *
 * @copyright 2026 ISB Bayern
 * @author Tobias Garske
 * @license GPL-3.0-or-later
 */
import {rows, type Lesson} from '@typingarcade/content';

const fingers = ['little', 'ring', 'middle', 'index', 'index', 'index', 'index', 'middle', 'ring', 'little', 'little'];

export function Keyboard({lesson, hint, pressed}: {lesson: Lesson; hint: string; pressed: string}) {
    const german = lesson.language === 'DE';
    const layout = rows[lesson.language];
    const question = german ? 'ß' : '/';
    const shifted = hint === '!' || hint === '?' || hint !== hint.toLowerCase();
    const physical = (key: string) => key === '!' ? '1' : key === '?' ? question : key.toLowerCase();
    const allowed = new Set([...lesson.keys].map(physical));
    const next = physical(hint);
    const right = next !== '1' && layout.every(row => !row.slice(0, 5).includes(next));
    const shift = right ? 'Left Shift' : 'Right Shift';
    const extra = ['1', ...(german ? ['ß'] : [])].filter(key => allowed.has(key));
    let finger = '';
    return <div className="keyboard" aria-label={lesson.layout}>
        {[extra.join(''), ...layout].map((row, i) => row && <div className="keys" key={i}>
            {[...row].map((key, column) => {
                const digitRow = i === 0;
                const name = digitRow ? 'little' : fingers[column]!;
                if (key === next) {
                    finger = `${right ? 'Right' : 'Left'} ${name} finger`;
                }
                const caption = key === '1' ? '1 !' : key === question && allowed.has(question) ? `${key} ?` : key;
                return <kbd key={key} data-finger={name} className={[
                    allowed.has(key) ? '' : 'inactive', key === next ? 'next' : '', key === physical(pressed) ? 'pressed' : '',
                ].join(' ')}>{caption}</kbd>;
            })}
        </div>)}
        <div className="guide">{hint ? <strong>{shifted ? `${shift} + ${next} → ` : ''}{hint} · {finger}</strong> :
            <>Rest your index fingers on F and J. <span>Little</span> <span>Ring</span> <span>Middle</span> <span>Index</span></>}
        </div>
    </div>;
}
