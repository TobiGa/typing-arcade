/**
 * Original pond, reef and space targets.
 *
 * @copyright 2026 ISB Bayern
 * @author Tobias Garske
 * @license GPL-3.0-or-later
 */
export function Character({stage, slot}: {stage: number; slot: number}) {
    return <svg viewBox="0 0 120 132" fill="var(--color)" stroke="currentColor" strokeWidth="4"
        strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        {stage === 2 && <>
            <ellipse cx="60" cy="109" rx="56" ry="8" fill="#bcffff" stroke="none"/>
            <path d="M9 62Q26 78 56 58A30 30 0 1 1 96 71C116 113 10 131 9 62Z"/>
            <path d="M88 53l28 6q-12 16-29 7Z" fill="#ff903d"/>
            <path d="M29 78q29-15 40 5-25 26-40-5Z" fill="#fff" fillOpacity=".55"/>
            <circle cx="78" cy="44" r="4" fill="currentColor"/>
        </>}
        {stage === 3 && <>
            {[28, 49, 70, 91].map(x => <path key={x} d={`M${x} 68q-17 15 0 27t-5 28`}
                fill="none" stroke="var(--color)" strokeWidth="10"/>)}
            <path d="M9 67C9-12 111-12 111 67Q99 90 85 70Q73 90 60 70Q46 90 34 70Q21 90 9 67Z"/>
            <path d="M27 43q2-10 14-16" fill="none" stroke="white" strokeWidth="7"/>
            <path d="M43 49v5m34-5v5M54 56q6 9 12 0" fill="none"/>
        </>}
        {stage === 4 && <>
            <path d="M42 80l-20 50h76L78 80" stroke="none" fill="#abffe3" opacity=".45"/>
            <path d="M23 67C23-8 97-8 97 67Z" fill="#b5f8ff"/>
            <path d="M40 59q0-31 20-31t20 31" fill="#82ef99"/>
            <path d="M52 40v5m16-5v5"/>
            <ellipse cx="60" cy="66" rx="56" ry="23"/>
            {[27, 60, 93].map(x => <circle key={x} cx={x} cy="67" r="7" fill="#fffbd0"/>)}
        </>}
        {stage === 5 && (slot === 1 ? <>
            <path d="M60 26V8"/><circle cx="60" cy="9" r="6"/>
            <rect x="7" y="23" width="106" height="92" rx="22"/>
            <rect x="18" y="40" width="84" height="36" rx="14" fill="currentColor"/>
            <path d="M31 52l13 9m45-9-13 9" stroke="#ff5779" strokeWidth="7"/>
            <path d="M43 94h34" strokeWidth="9"/>
        </> : <g transform={slot === 0 ? undefined : 'translate(120) scale(-1 1)'}>
            <rect x="50" y="29" width="66" height="32" rx="9" fill="#abb6d9"/>
            <path d="M20 55h60l13 39-29 26 7-29-21-9-21 9 7 29L7 94Z"/>
            <circle cx="50" cy="46" r="33"/><circle cx="50" cy="46" r="17" fill="#fff"/>
            <path d="M41 46h18"/>
        </g>)}
    </svg>;
}
