import { useState, useEffect } from 'react'
import { Smartphone, Laptop, Lock, LockOpen, Play, RotateCcw } from 'lucide-react'

// Each frame: what the phone and laptop are doing, and the balances of [Maya, Ravi, Asha].
// Mirrors transactionService.transfer: read the balance, check it, write the new one.
const START = { phone: ['Ready to pay Ravi $80'], laptop: ['Ready to pay Asha $80'], money: [100, 0, 0] }
const FRAMES = {
  locked: [
    START,
    { phone: ['Locks Maya’s account', 'busy'], laptop: ['Waits for the lock', 'wait'], money: [100, 0, 0] },
    { phone: ['Sees $100, sends $80', 'busy'], laptop: ['Still waiting', 'wait'], money: [20, 80, 0] },
    { phone: ['Paid Ravi $80', 'ok'], laptop: ['Gets the lock, sees $20', 'busy'], money: [20, 80, 0] },
    { phone: ['Paid Ravi $80', 'ok'], laptop: ['Refused: only $20 left', 'bad'], money: [20, 80, 0] },
  ],
  unlocked: [
    START,
    { phone: ['Sees $100', 'busy'], laptop: ['Also sees $100', 'busy'], money: [100, 0, 0] },
    { phone: ['Paid Ravi $80', 'ok'], laptop: ['Still thinks there is $100', 'busy'], money: [20, 80, 0] },
    { phone: ['Paid Ravi $80', 'ok'], laptop: ['Paid Asha $80', 'ok'], money: [20, 80, 80] },
  ],
}
const NAMES = ['Maya', 'Ravi', 'Asha']

export default function RaceDemo() {
  const [mode, setMode] = useState('locked')
  const [step, setStep] = useState(0)

  const frames  = FRAMES[mode]
  const frame   = frames[step]
  const done    = step === frames.length - 1
  const running = step > 0 && !done

  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => setStep(s => s + 1), 1300)
    return () => clearTimeout(timer)
  }, [running, step])

  const choose = (next) => { setMode(next); setStep(0) }
  const total  = frame.money.reduce((a, b) => a + b, 0)

  return (
    <section className="race" aria-labelledby="race-title">
      <div className="race-head">
        <h2 id="race-title">Maya has $100. Two payments of $80 arrive together.</h2>
        <div className="race-switch" role="group" aria-label="Database lock">
          <button type="button" aria-pressed={mode === 'locked'} onClick={() => choose('locked')}>
            <Lock size={14} /> Lock on
          </button>
          <button type="button" aria-pressed={mode === 'unlocked'} onClick={() => choose('unlocked')}>
            <LockOpen size={14} /> Lock off
          </button>
        </div>
      </div>

      <ul className="race-lanes">
        {[['Phone', Smartphone, frame.phone], ['Laptop', Laptop, frame.laptop]].map(([name, Icon, [text, tone]]) => (
          <li key={name} className={`race-lane ${tone ?? ''}`}>
            <Icon size={20} aria-hidden="true" />
            <span className="race-device">{name}</span>
            <span className="race-status">{text}</span>
          </li>
        ))}
      </ul>

      <dl className="race-money">
        {NAMES.map((name, i) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>${frame.money[i]}</dd>
          </div>
        ))}
        <div className={`race-total${total === 100 ? '' : ' wrong'}`}>
          <dt>Total</dt>
          <dd>${total}</dd>
        </div>
      </dl>

      <div className="race-foot">
        <p aria-live="polite">
          {!done && 'The total should still be $100 at the end.'}
          {done && mode === 'locked' && 'Correct. The second payment waited, then was refused.'}
          {done && mode === 'unlocked' && 'Wrong. The bank just created $80 that never existed.'}
        </p>
        <button type="button" className="btn btn-primary" disabled={running} onClick={() => setStep(1)}>
          {done ? <><RotateCcw size={16} /> Send again</> : <><Play size={16} /> Send both</>}
        </button>
      </div>
    </section>
  )
}
