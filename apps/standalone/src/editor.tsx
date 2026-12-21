/**
 * Browser lesson library and portable lesson editor.
 *
 * @copyright 2026 ISB Bayern
 * @author Tobias Garske
 * @license GPL-3.0-or-later
 */
import {useState} from 'react';
import {ages, checkPrerequisites, gameIds, games, lesson, validateLesson, type Lesson} from '@typingarcade/content';

const libraryKey = 'typingarcade:lessons:v1';

export function readLibrary() {
    try {
        const data: unknown = JSON.parse(localStorage.getItem(libraryKey) ?? '[]');
        if (!Array.isArray(data)) {
            throw new Error('Invalid lesson library.');
        }
        return {items: data.map(item => validateLesson(item)), error: false};
    } catch (cause) {
        if (!(cause instanceof Error)) {
            throw cause;
        }
        return {items: [], error: true};
    }
}

export function Editor({source, items, cancel, saved}: {
    source: Lesson; items: Lesson[]; cancel: () => void; saved: (items: Lesson[], selected: Lesson) => void;
}) {
    const [editing, setEditing] = useState(items.indexOf(source));
    const [draft, setDraft] = useState(source);
    const [text, setText] = useState(source.words.join(' '));
    const [error, setError] = useState('');

    function replace(next: Lesson) {
        setEditing(-1);
        setDraft(next);
        setText(next.words.join(' '));
        setError('');
    }

    async function load(file: File) {
        try {
            replace(validateLesson(JSON.parse(await file.text())));
        } catch (cause) {
            if (!(cause instanceof Error)) {
                throw cause;
            }
            setError(`Import failed: ${cause.message}`);
        }
    }

    function finish(download: boolean) {
        try {
            const words = text.trim().split(/[\s;]+/).flatMap(token => token.split(/,(?=[a-zäöüß])/i));
            const item = validateLesson({...draft, words});
            if (download) {
                const link = document.createElement('a');
                link.href = URL.createObjectURL(new Blob([JSON.stringify(item, null, 2)], {type: 'application/json'}));
                link.download = `${item.name}.json`;
                link.click();
                window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
                setError('');
                return;
            }
            if (items.some((other, i) => i !== editing && other.name.toLowerCase() === item.name.toLowerCase())) {
                setError('A lesson with this name already exists. Choose a different name or edit the saved lesson.');
                return;
            }
            const next = items.map(other => editing >= 0 && other.prerequisite === source.name ?
                {...other, prerequisite: item.name} : other);
            next[editing === -1 ? next.length : editing] = item;
            checkPrerequisites(next);
            localStorage.setItem(libraryKey, JSON.stringify(next));
            saved(next, item);
        } catch (cause) {
            if (!(cause instanceof Error)) {
                throw cause;
            }
            setError(cause.message);
        }
    }

    return <section className="editor">
        <div className="tools">
            <h2>Lesson editor</h2>
            <button onClick={() => replace({...lesson(draft.language, draft.age), name: '', words: []})}>New lesson</button>
            <label className="import">Import JSON
                <input type="file" accept=".json,application/json" onChange={event => {
                    const file = event.target.files?.[0];
                    if (file) {
                        void load(file);
                        event.target.value = '';
                    }
                }}/>
            </label>
        </div>
        <div className="fields">
            <label>Lesson name<input value={draft.name} maxLength={48}
                onChange={e => setDraft({...draft, name: e.target.value})}/></label>
            <label>Language<select value={draft.language}
                onChange={e => setDraft({...draft, language: e.target.value === 'DE' ? 'DE' : 'EN'})}>
                <option value="EN">English · QWERTY</option><option value="DE">German · QWERTZ</option>
            </select></label>
            <label>Age group<select value={draft.age} onChange={e => {
                const age = ages[e.target.selectedIndex]!;
                const {seconds, goal, reveal} = lesson(draft.language, age);
                setDraft({...draft, age, seconds, goal, reveal});
            }}>{ages.map(age => <option key={age}>{age}</option>)}</select></label>
        </div>
        <label>Labels · three different initials minimum, 1–10 characters each. Capitals and punctuation count.
            <textarea rows={3} placeholder="Ada Sasha Hal!" value={text} onChange={e => setText(e.target.value)}/>
        </label>
        <div className="fields">
            {(['goal', 'seconds', 'reveal'] as const).map((field, i) => <label key={field}>
                {['Hits per stage', 'Seconds per stage', 'Memory preview (ms)'][i]}
                <input type="number" value={draft[field] || ''}
                    onChange={e => setDraft({...draft, [field]: Number(e.target.value)})}/>
            </label>)}
        </div>
        <div className="fields">
            <label>Prerequisite<select value={draft.prerequisite}
                onChange={e => setDraft({...draft, prerequisite: e.target.value})}>
                <option value="">None</option>
                {draft.prerequisite && !items.some(item => item.name === draft.prerequisite) &&
                    <option value={draft.prerequisite}>Missing: {draft.prerequisite}</option>}
                {items.map((item, i) => i !== editing && <option key={item.name}>{item.name}</option>)}
            </select></label>
            <label>Min. accuracy (%)<input type="number" min="0" max="100" value={draft.accuracy}
                onChange={e => setDraft({...draft, accuracy: Number(e.target.value)})}/></label>
            <label>Min. WPM<input type="number" min="0" max="200" value={draft.wpm}
                onChange={e => setDraft({...draft, wpm: Number(e.target.value)})}/></label>
        </div>
        <p>Mastery requires a boss win. Leave both minimums at zero for a win alone.</p>
        <fieldset><legend>Stage map · choose at least four</legend>
            {gameIds.map(id => <label key={id}>
                <input type="checkbox" checked={draft.stages.includes(id)} onChange={e => setDraft({...draft,
                    stages: e.target.checked ? [...draft.stages, id] : draft.stages.filter(game => game !== id),
                })}/> {games[id][0]}
            </label>)}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <div className="tools">
            <button className="primary" onClick={() => finish(false)}>{editing < 0 ? 'Save new lesson' : 'Save changes'}</button>
            <button onClick={() => finish(true)}>Export JSON</button>
            <button onClick={cancel}>Cancel</button>
        </div>
    </section>;
}
