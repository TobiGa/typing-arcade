/**
 * Standalone carnival and browser storage adapter.
 *
 * @copyright 2026 ISB Bayern
 * @author Tobias Garske
 * @license GPL-3.0-or-later
 */
import {useEffect, useReducer, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {initialProgress, Run, type Platform, type Progress, type Score, type Stats} from '@typingarcade/engine';
import {ages, boss, games, lesson, levels, type Game, type Lesson} from '@typingarcade/content';
import {Editor, readLibrary} from './editor.tsx';
import {Keyboard} from './keyboard.tsx';
import {Character} from './characters.tsx';
import {cue, sound} from './sound.ts';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import './style.css';

const perks = {
    heart: ['♥ Extra life', 'Gain one life'],
    time: ['◷ Overtime', '+8 seconds per stage'],
    bonus: ['★ Jackpot', '+50 points per hit'],
    focus: ['◎ Focus', 'Slow target motion'],
    shield: ['♦ Shield', 'Block one penalty'],
};

const progressKey = 'typingarcade:progress:v1';
type Records = Record<string, Progress>;

function readRecords(): Records {
    try {
        return JSON.parse(localStorage.getItem(progressKey) ?? '{}');
    } catch (cause) {
        if (!(cause instanceof DOMException)) {
            throw cause;
        }
        return {};
    }
}

function customKey(name: string) {
    return `typingarcade:custom:${JSON.stringify(name)}`;
}

function courseKey(pack: Lesson, step: number) {
    const home = `typingarcade:v1:${pack.language}:${pack.age}`;
    return step === 0 ? home : `${home}:level:${step}`;
}

function localPlatform(pack: Lesson, step = 0) {
    const {language, age} = pack;
    const custom = step === -1;
    const key = custom ? customKey(pack.name) : courseKey(pack, step);
    let scores: Score[] = [];
    let stats: Stats = {};
    let storageError = false;
    try {
        scores = JSON.parse(localStorage.getItem(key) ?? '[]');
        stats = JSON.parse(localStorage.getItem(`${key}:stats`) ?? '{}');
    } catch (cause) {
        if (!(cause instanceof DOMException)) {
            throw cause;
        }
        storageError = true;
    }
    const platform: Platform = {
        loadLesson: () => pack,
        leaderboard: () => scores,
        submitScore: score => {
            scores = [...scores, score].sort((a, b) => b.points - a.points).slice(0, 5);
            localStorage.setItem(key, JSON.stringify(scores));
        },
        saveProgress: stats => localStorage.setItem(`${key}:stats`, JSON.stringify(stats)),
    };
    return {platform, run: new Run(platform.loadLesson(), stats), age, language, storageError, pack, custom, step, key};
}

function StageMap({run, select}: {run: Run; select: (game: Game) => void}) {
    return <div className="map">
        <h2>Choose your challenge</h2>
        <div className="route">
            {Array.from({length: 4}, (_, i) => <span key={i} className={i < run.completed.length ? 'cleared' : ''}>
                {i < run.completed.length ? '✓' : i + 1}
            </span>)}
            <b>Boss Blitz</b>
        </div>
        <div className="tiles">
            {run.map.map(id => <button key={id} className={`tile biome${games[id][2]}`}
                disabled={run.completed.includes(id)} onClick={() => select(id)} title={games[id][1]}>
                <span aria-hidden="true">{run.completed.includes(id) ? '✓' : {
                    balloons: <Balloon/>, ducks: <Character stage={2} slot={0}/>, memory: <Character stage={3} slot={0}/>,
                    steady: <Character stage={4} slot={0}/>, mirror: '←', echo: '×2',
                    shortest: 'Aa', alphabet: 'ABC', rush: '+2s', relay: '★',
                }[id]}</span>
                {games[id][0]}
            </button>)}
        </div>
        <p>Clear four different challenges to unlock the boss.</p>
    </div>;
}

function Target({stage, word, prefix = '', gold = false, trap = false, hidden = false, slot, reverse = false}: {
    stage: number;
    reverse?: boolean;
    word: string; prefix?: string; gold?: boolean; trap?: boolean; hidden?: boolean; slot: number;
}) {
    const active = prefix.length > 0 && (reverse || word.startsWith(prefix));
    return <div className={`balloon lane${slot} ${gold ? 'gold' : ''} ${trap ? 'trap' : ''} ${active ? 'active' : ''}`}>
        <b className={word.length > 7 ? 'long' : ''}>{trap ? '× ' : gold ? '★ ' : ''}
            {active && !reverse && <mark>{prefix}</mark>}
            {hidden ? '•'.repeat(word.length - prefix.length) : reverse ? word.slice(0, word.length - prefix.length) :
                word.slice(active ? prefix.length : 0)}
            {active && reverse && <mark>{word.slice(-prefix.length)}</mark>}
        </b>
        {stage !== 1 ? <Character stage={stage} slot={slot}/> : <Balloon/>}
    </div>;
}

function Balloon() {
    return <svg viewBox="0 0 120 175" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true">
            <path d="M60 116q-17 16 0 30t-4 29" strokeWidth="2"/>
            <path fill="var(--color)" d="M60 106l-9 15h18z"/>
            <path fill="var(--color)" d="M60 4C-22 4 8 112 60 112S142 4 60 4Z"/>
            <path fill="#321461" opacity=".16" stroke="none" d="M98 22Q95 90 33 96C75 145 133 62 98 22"/>
            <path stroke="white" strokeWidth="9" strokeLinecap="round" d="M29 42q2-12 14-17"/>
            <path strokeWidth="7" strokeLinecap="round" d="M44 60v5m32-5v5"/>
            <path d="M53 70q7 10 14 0"/>
    </svg>;
}

function App() {
    const [library, setLibrary] = useState(readLibrary);
    const [records, setRecords] = useState(readRecords);
    const [adaptive, setAdaptive] = useState(true);
    const [pressed, setPressed] = useState('');
    const [editing, setEditing] = useState(false);
    const [game, setGame] = useState(() => localPlatform(lesson('EN', '9–11')));
    const {run, platform, language, age} = game;
    const record = records[game.key] ?? initialProgress;
    const locked = game.pack.prerequisite && !records[customKey(game.pack.prerequisite)]?.mastered;
    const [, draw] = useReducer(n => n + 1, 0);
    const [feedback, setFeedback] = useState('');
    const [audio, setAudio] = useState(false);
    const [lane, setLane] = useState(0);
    const [error, setError] = useState(false);
    const phase = run.phase;
    const ready = phase === 'ready';
    const setup = phase === 'map' && run.stage === 1 && run.lives === 3;
    const timing = adaptive ? record.adjustment : 0;
    const playing = phase === 'play';
    const finished = phase === 'won' || phase === 'over';
    const passed = run.hits === run.goal;
    const mode = run.mode;
    const [title, instructions, scene] = mode === 'boss' ? boss : games[mode];
    const best = platform.leaderboard()[0]?.points ?? 0;
    const part = run.stage === 5 && playing ? run.activePart : undefined;

    useEffect(() => {
        if (phase !== 'result' && !finished) {
            return;
        }
        cue(phase === 'won' ? 'won' : passed ? 'clear' : 'timeout');
        try {
            platform.saveProgress(run.stats);
            if (finished) {
                platform.submitScore({points: run.points, stage: run.stage, won: phase === 'won'});
                const updated = {...records, [game.key]: run.progress(record, adaptive)};
                setRecords(updated);
                localStorage.setItem(progressKey, JSON.stringify(updated));
            }
        } catch (cause) {
            if (!(cause instanceof DOMException)) {
                throw cause;
            }
            setError(true);
        }
    }, [phase, finished, game]);

    useEffect(() => {
        if (!playing) {
            return;
        }
        let clear: number;
        function pause() {
            if (run.phase === 'play') {
                run.pause(performance.now());
                draw();
            }
        }
        function input(event: KeyboardEvent) {
            if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.repeat) {
                return;
            }
            if (event.key === 'Escape') {
                pause();
            } else if (event.key.length === 1 || event.key === 'Backspace') {
                event.preventDefault();
                const key = run.caseSensitive ? event.key : event.key.toLowerCase();
                const slot = run.targets.findIndex(target => target.word === run.prefix + key);
                setPressed(event.key);
                const result = run.type(event.key, performance.now());
                if (result === 'miss' || result === 'hit') {
                    if (run.phase === 'play') {
                        cue(result);
                    }
                    setLane(run.single ? 1 : slot);
                    setFeedback(result);
                    window.clearTimeout(clear);
                    clear = window.setTimeout(() => setFeedback(''), 300);
                }
                draw();
            }
        }
        function release() {
            setPressed('');
        }
        const timer = window.setInterval(() => {
            run.tick(performance.now());
            draw();
        }, 80);
        window.addEventListener('keydown', input);
        window.addEventListener('keyup', release);
        window.addEventListener('blur', pause);
        return () => {
            window.clearInterval(timer);
            window.clearTimeout(clear);
            window.removeEventListener('keydown', input);
            window.removeEventListener('keyup', release);
            release();
            window.removeEventListener('blur', pause);
        };
    }, [playing, game]);

    function action() {
        if (finished) {
            setGame(localPlatform(game.pack, game.step));
        } else if (ready) {
            run.start(performance.now());
        } else if (phase === 'result') {
            run.advance();
        } else {
            run.pause(performance.now());
        }
        setFeedback('');
        draw();
    }

    return <main>
        <header>
            <h1><span>⌨</span> Typing <em>Arcade</em></h1>
            <div className="settings">
                <button aria-pressed={audio} disabled={!window.AudioContext} onClick={() => {
                    sound(!audio);
                    setAudio(!audio);
                }}>Sound {audio ? 'on' : 'off'}</button>
                {!editing && <>
                <select aria-label="Lesson" disabled={!setup}
                    value={game.custom ? `custom:${game.pack.name}` : game.step}
                    onChange={e => {
                        const index = e.target.selectedIndex;
                        setGame(index < levels.length ? localPlatform(lesson(language, age, index), index) :
                            localPlatform(library.items[index - levels.length]!, -1));
                    }}>
                    {levels.map((name, index) => {
                        const unlocked = !index || records[courseKey(game.pack, index - 1)]?.mastered;
                        return <option key={name} value={index} disabled={!unlocked}>
                            {name}{unlocked ? '' : ' · locked'}
                        </option>;
                    })}
                    {library.items.map(item => <option key={item.name} value={`custom:${item.name}`}>{item.name}</option>)}
                </select>
                <select aria-label="Lesson and keyboard" disabled={!setup || game.custom} value={language}
                    onChange={e => setGame(localPlatform(lesson(e.target.value === 'EN' ? 'EN' : 'DE', age)))}>
                    <option value="EN">EN · QWERTY</option><option value="DE">DE · QWERTZ</option>
                </select>
                <select aria-label="Age group" disabled={!setup || game.custom} value={age}
                    onChange={e => setGame(localPlatform(lesson(language, ages[e.target.selectedIndex]!)))}>
                    {ages.map(band => <option key={band} value={band}>Age {band}</option>)}
                </select>
                {setup && <button disabled={library.error} onClick={() => setEditing(true)}>Lesson editor</button>}
                </>}
            </div>
        </header>
        {library.error && <p role="alert">Cannot read saved lessons. The editor is disabled to protect your library.</p>}
        {editing ? <Editor source={game.pack} items={library.items} cancel={() => setEditing(false)} saved={(items, item) => {
            setLibrary({items, error: false});
            setGame(localPlatform(item, -1));
            setEditing(false);
        }}/> : <>
        {setup && <div className="training">
            <strong>{record.mastered ? '✓ Mastered' : game.custom ? 'Custom lesson' : `Level ${game.step + 1} of ${levels.length}`}</strong>
            <span>Best: {record.bestWpm} WPM · {record.bestAccuracy}% accuracy</span>
            <label><input type="checkbox" checked={adaptive} onChange={e => setAdaptive(e.target.checked)}/>
                Adaptive time ({timing > 0 ? '+' : ''}{timing}%)</label>
            {Boolean(game.pack.accuracy || game.pack.wpm) &&
                <span>Boss win + {game.pack.accuracy}% accuracy · {game.pack.wpm} WPM</span>}
        </div>}
        <section className={`cabinet ${playing ? 'inplay' : ''}`}>
            <div className="hud">
                <strong aria-label={`${run.lives} lives`}>{'♥'.repeat(run.lives)}{'♡'.repeat(Math.max(0, 3 - run.lives))}</strong>
                <span>Stage <b>{run.stage}/5</b></span>
                <span>Score <b>{String(run.points).padStart(5, '0')}</b></span>
                <span>Best <b>{best}</b></span>
                {playing && <button onClick={action} aria-label="Pause">Ⅱ</button>}
            </div>
            {locked ? <div className="map"><h2>Lesson locked</h2><p>Master “{game.pack.prerequisite}” first.</p></div> :
            phase === 'map' ? <StageMap run={run} select={id => {
                run.adjustment = timing;
                run.select(id);
                draw();
            }}/> :
            <div className={`sky scene${scene} ${playing ? feedback : ''}`}
                style={{animationDuration: `${3 + run.boosts.focus * 4}s`}}>
                {scene === 1 && <div className="flags" aria-hidden="true">
                    {Array.from({length: 21}, (_, i) => <i key={i}/>)}
                </div>}
                {playing ? <>
                    <div className="status">
                        <span>{part ? `${part.name} · ${part.remaining}/${part.size} HP` :
                            run.reveal ? 'Memorize…' : mode === 'memory' ? 'Type now!' : title}</span>
                        <span>{run.hits}/{run.goal} · {Math.ceil(run.remaining / 1000)}s</span>
                    </div>
                    {run.targets.map((target, i) => {
                        if (part && run.bossParts.some(p => p.slot === i && !p.remaining)) {
                            return null;
                        }
                        const puzzle = mode === 'alphabet' || mode === 'shortest';
                        const label = mode === 'mirror' ? [...target.word].reverse().join('') :
                            mode === 'echo' ? target.word.slice(0, target.word.length / 2) : target.word;
                        return <Target key={target.id} stage={scene} word={label} trap={!puzzle && target.trap}
                            gold={puzzle ? run.hits % 3 === 0 : target.gold} reverse={mode === 'mirror'}
                            prefix={run.prefix.length > label.length ? run.prefix.slice(label.length) : run.prefix}
                            hidden={mode === 'memory' && !run.reveal} slot={run.single ? 1 : i}/>;
                    })}
                    {feedback === 'hit' && <div className={`burst lane${lane}`} aria-hidden="true">✹</div>}
                    <div className="hint">
                        <strong>{run.streak} streak · ×{run.multiplier}</strong>
                        {feedback === 'miss' ? 'Oops!' : feedback === 'hit' ? `+${run.lastAward}` :
                            mode === 'mirror' ? `← ${run.prefix || 'Type backwards'}` :
                            mode === 'echo' ? `${run.prefix || 'Type twice'} · ${run.prefix.length}/${run.targets[0]!.word.length}` :
                            `★ ${run.gold}  ·  ${run.boosts.shield} shields  ·  Esc to pause`}
                    </div>
                </> : <>
                    {ready && <div className="demo" aria-hidden="true">
                        <Target stage={scene} slot={0} word={game.pack.words[0]!}/>
                        <Target stage={scene} slot={2} word={game.pack.words[1]!} gold/>
                    </div>}
                    <article className={finished ? 'report' : ''}>
                        <small>{run.stage === 5 ? '★ BOSS STAGE ★' : `★ STAGE 0${run.stage} ★`}</small>
                        <h2>{ready ? title : phase === 'paused' ? 'Paused' : phase === 'choose' ? 'Pick a power-up' :
                            phase === 'won' ? 'Arcade champion!' : phase === 'over' ? 'Game over' :
                                passed ? 'Stage clear!' : 'Time’s up!'}</h2>
                        {ready ? <>
                            <p>{instructions}{run.caseSensitive && ' Match capitals exactly.'}</p>
                            <div className="goal">{run.goal} hits <span>•</span> {run.duration / 1000} seconds</div>
                        </> : phase === 'choose' ? run.choices.map(choice =>
                            <button className="choice" key={choice} onClick={() => { run.choose(choice); draw(); }}>
                                {perks[choice][0]} <span>{perks[choice][1]}</span>
                            </button>) : phase === 'paused' ? <p>{instructions}</p> : finished ? <>
                            <p>{run.points} points · {run.report.wpm} WPM · {run.report.accuracy}% accuracy</p>
                            <p>Personal bests: {best} points · {record.bestWpm} WPM · {record.bestAccuracy}%</p>
                            <p>Keys to practise: {run.report.weak.join(' · ') || 'No key-specific misses'}</p>
                            {phase === 'won' && <strong>{!run.report.mastered ? 'Win again with the lesson minimums to master it.' :
                                !game.custom && game.step < levels.length - 1 ? `${levels[game.step + 1]} unlocked!` :
                                    'Lesson mastered!'}</strong>}
                        </> : <>
                            <p>{run.hits} hits · {run.misses} errors · {Math.round(100 * run.correct /
                                Math.max(1, run.correct + run.misses))}% accuracy</p>
                            <p>{passed ?
                                run.gold ? '★ Power-up unlocked!' : 'No golden target this time.' : 'You lost one life.'}</p>
                        </>}
                        {phase !== 'choose' && <button className="primary" onClick={action} autoFocus>
                            {ready ? '▶ Start stage' : finished ? 'Play again' : phase === 'paused' ? 'Resume' :
                                passed ? 'Continue →' : 'Retry stage'}
                        </button>}
                        {ready && mode !== 'boss' && <button className="quit"
                            onClick={() => { run.phase = 'map'; draw(); }}>Back to map</button>}
                        {phase === 'paused' && <button className="quit"
                            onClick={() => setGame(localPlatform(game.pack, game.step))}>Quit run</button>}
                    </article>
                </>}
            </div>}
        </section>
        <footer>
            <Keyboard lesson={game.pack} hint={run.hint} pressed={pressed}/>
            <span>{game.pack.name} · {game.pack.layout}</span>
            <span>★ Hit a golden target for a power-up. Type 3 perfect words for ×2 points, 5 for ×3.</span>
        </footer>
        </>}
        {(error || game.storageError) && <p role="alert">Browser storage full or unavailable. Progress cannot be saved.</p>}
    </main>;
}

createRoot(document.getElementById('root')!).render(<App/>);
