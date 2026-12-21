/**
 * Standalone carnival and browser storage adapter.
 *
 * @copyright 2026 ISB Bayern
 * @author Tobias Garske
 * @license GPL-3.0-or-later
 */
import {useEffect, useReducer, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Run, type Platform, type Score, type Stats} from '@typingarcade/engine';
import {ages, lesson, type Age, type Language} from '@typingarcade/content';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import './style.css';

const stages = [
    ['Pop the Balloons', 'Type the name above any balloon to pop it.'],
    ['Don’t Type That!', 'Avoid the striped balloon marked ×. Its first letter costs a life!'],
    ['Flash Memory', 'Remember the name. Type it once it disappears.'],
    ['Steady Hands', 'Every wrong key costs a life. Take your time!'],
    ['Boss Blitz', 'Avoid × balloons and type perfectly. Every mistake costs a life!'],
];
const perks = {
    heart: ['♥ Extra life', 'Gain one life'],
    time: ['◷ Overtime', '+8 seconds per stage'],
    bonus: ['★ Jackpot', '+50 points per pop'],
    focus: ['◎ Focus', 'Slow balloon motion'],
    shield: ['♦ Shield', 'Block one penalty'],
};

function localPlatform(language: Language, age: Age) {
    const key = `typingarcade:v1:${language}:${age}`;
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
    const pack = lesson(language, age);
    const platform: Platform = {
        loadLesson: () => pack,
        leaderboard: () => scores,
        submitScore: score => {
            scores = [...scores, score].sort((a, b) => b.points - a.points).slice(0, 5);
            localStorage.setItem(key, JSON.stringify(scores));
        },
        saveProgress: stats => localStorage.setItem(`${key}:stats`, JSON.stringify(stats)),
    };
    return {platform, run: new Run(platform.loadLesson(), stats), age, language, storageError, layout: pack.layout};
}

function Balloon({word, prefix = '', gold = false, trap = false, hidden = false, slot}: {
    word: string; prefix?: string; gold?: boolean; trap?: boolean; hidden?: boolean; slot: number;
}) {
    const active = prefix.length > 0 && word.startsWith(prefix);
    return <div className={`balloon lane${slot} ${gold ? 'gold' : ''} ${trap ? 'trap' : ''} ${active ? 'active' : ''}`}>
        <b>{trap ? '× ' : gold ? '★ ' : ''}
            {active && <mark>{prefix}</mark>}
            {hidden ? '•'.repeat(word.length - prefix.length) : word.slice(active ? prefix.length : 0)}
        </b>
        <svg viewBox="0 0 120 175" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true">
            <path d="M60 116q-17 16 0 30t-4 29" strokeWidth="2"/>
            <path fill="var(--color)" d="M60 106l-9 15h18z"/>
            <path fill="var(--color)" d="M60 4C-22 4 8 112 60 112S142 4 60 4Z"/>
            <path fill="#321461" opacity=".16" stroke="none" d="M98 22Q95 90 33 96C75 145 133 62 98 22"/>
            <path stroke="white" strokeWidth="9" strokeLinecap="round" d="M29 42q2-12 14-17"/>
            {trap ? <path strokeWidth="12" d="M22 75l80-35M38 95l61-28"/> : <>
                <path strokeWidth="7" strokeLinecap="round" d="M44 60v5m32-5v5"/>
                <path d="M53 70q7 10 14 0"/>
            </>}
        </svg>
    </div>;
}

function App() {
    const [game, setGame] = useState(() => localPlatform('EN', '9–11'));
    const {run, platform, language, age} = game;
    const [, draw] = useReducer(n => n + 1, 0);
    const [feedback, setFeedback] = useState('');
    const [lane, setLane] = useState(0);
    const [error, setError] = useState(false);
    const phase = run.phase;
    const ready = phase === 'ready';
    const setup = ready && run.stage === 1 && run.lives === 3;
    const playing = phase === 'play';
    const finished = phase === 'won' || phase === 'over';
    const passed = run.hits === run.goal;
    const [title, instructions] = stages[run.stage - 1]!;
    const best = platform.leaderboard()[0]?.points ?? 0;

    useEffect(() => {
        if (phase !== 'result' && !finished) {
            return;
        }
        try {
            platform.saveProgress(run.stats);
            if (finished) {
                platform.submitScore({points: run.points, stage: run.stage, won: phase === 'won'});
                draw();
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
                const slot = run.targets.findIndex(target => target.word === run.prefix + event.key.toLowerCase());
                const result = run.type(event.key, performance.now());
                if (result === 'miss' || result === 'hit') {
                    setLane(run.stage === 3 ? 1 : slot);
                    setFeedback(result);
                    window.clearTimeout(clear);
                    clear = window.setTimeout(() => setFeedback(''), 300);
                }
                draw();
            }
        }
        const timer = window.setInterval(() => {
            run.tick(performance.now());
            draw();
        }, 80);
        window.addEventListener('keydown', input);
        window.addEventListener('blur', pause);
        return () => {
            window.clearInterval(timer);
            window.clearTimeout(clear);
            window.removeEventListener('keydown', input);
            window.removeEventListener('blur', pause);
        };
    }, [playing, game]);

    function action() {
        if (finished) {
            setGame(localPlatform(language, age));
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
                <select aria-label="Lesson and keyboard" disabled={!setup} value={language}
                    onChange={e => setGame(localPlatform(e.target.value === 'EN' ? 'EN' : 'DE', age))}>
                    <option value="EN">EN · QWERTY</option><option value="DE">DE · QWERTZ</option>
                </select>
                <select aria-label="Age group" disabled={!setup} value={age}
                    onChange={e => setGame(localPlatform(language, ages[e.target.selectedIndex]!))}>
                    {ages.map(band => <option key={band} value={band}>Age {band}</option>)}
                </select>
            </div>
        </header>
        <section className="cabinet">
            <div className="hud">
                <strong aria-label={`${run.lives} lives`}>{'♥'.repeat(run.lives)}{'♡'.repeat(Math.max(0, 3 - run.lives))}</strong>
                <span>Stage <b>{run.stage}/5</b></span>
                <span>Score <b>{String(run.points).padStart(5, '0')}</b></span>
                <span>Best <b>{best}</b></span>
                {playing && <button onClick={action} aria-label="Pause">Ⅱ</button>}
            </div>
            <div className={`sky ${playing ? feedback : ''}`} style={{animationDuration: `${3 + run.boosts.focus * 4}s`}}>
                <div className="flags" aria-hidden="true">{Array.from({length: 21}, (_, i) => <i key={i}/>)}</div>
                {playing ? <>
                    <div className="status">
                        <span>{run.reveal ? 'Memorize…' : run.stage === 3 ? 'Type now!' : title}</span>
                        <span>{run.hits}/{run.goal} · {Math.ceil(run.remaining / 1000)}s</span>
                    </div>
                    {run.targets.map((target, i) => <Balloon key={target.id} {...target} prefix={run.prefix}
                        hidden={run.stage === 3 && !run.reveal} slot={run.stage === 3 ? 1 : i}/>)}
                    {feedback === 'hit' && <div className={`burst lane${lane}`} aria-hidden="true">✹</div>}
                    <div className="hint">{feedback === 'miss' ? 'Oops!' : feedback === 'hit' ? 'Pop!' :
                        `★ ${run.gold}  ·  ${run.boosts.shield} shields  ·  Esc to pause`}</div>
                </> : <>
                    {ready && <div className="demo" aria-hidden="true">
                        <Balloon slot={0} word="ada"/><Balloon slot={2} word="sal" gold/>
                    </div>}
                    <article>
                        <small>{run.stage === 5 ? '★ BOSS STAGE ★' : `★ STAGE 0${run.stage} ★`}</small>
                        <h2>{ready ? title : phase === 'paused' ? 'Paused' : phase === 'choose' ? 'Pick a power-up' :
                            phase === 'won' ? 'Arcade champion!' : phase === 'over' ? 'Game over' :
                                passed ? 'Stage clear!' : 'Time’s up!'}</h2>
                        {ready ? <>
                            <p>{instructions}</p>
                            <div className="goal">{run.goal} pops <span>•</span> {run.duration / 1000} seconds</div>
                        </> : phase === 'choose' ? run.choices.map(choice =>
                            <button className="choice" key={choice} onClick={() => { run.choose(choice); draw(); }}>
                                {perks[choice][0]} <span>{perks[choice][1]}</span>
                            </button>) : phase === 'paused' ? <p>{instructions}</p> : <>
                            <p>{run.hits} pops · {run.misses} errors · {Math.round(100 * run.correct /
                                Math.max(1, run.correct + run.misses))}% accuracy</p>
                            <p>{finished ? `${run.points} points · Best ${best}` : passed ?
                                run.gold ? '★ Power-up unlocked!' : 'No golden balloon this time.' : 'You lost one life.'}</p>
                        </>}
                        {phase !== 'choose' && <button className="primary" onClick={action} autoFocus>
                            {ready ? '▶ Start stage' : finished ? 'Play again' : phase === 'paused' ? 'Resume' :
                                passed ? 'Continue →' : 'Retry stage'}
                        </button>}
                        {phase === 'paused' && <button className="quit"
                            onClick={() => setGame(localPlatform(language, age))}>Quit run</button>}
                    </article>
                </>}
            </div>
        </section>
        <footer>
            <div className="keys">{[...run.lesson.keys].map(key =>
                <kbd key={key} className={run.prefix.endsWith(key) && playing ? 'pressed' : ''}>{key}</kbd>)}</div>
            <span>Home row · {game.layout}</span>
            <span>★ Pop a golden balloon to unlock a power-up after clearing a stage.</span>
        </footer>
        {(error || game.storageError) && <p role="alert">Browser storage full or unavailable. Progress cannot be saved.</p>}
    </main>;
}

createRoot(document.getElementById('root')!).render(<App/>);
