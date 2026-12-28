import { Link } from 'react-router-dom'
import { Landmark } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import RaceDemo from '../components/RaceDemo'
import './home.css'

const REPO = 'https://github.com/RudraPrakash257/secure-banking-system'

const STEPS = [
  ['Lock both accounts', 'Any other payment touching either account has to wait. The lower account ID is always locked first, so two opposite transfers cannot block each other forever.'],
  ['Check the money', 'With the lock held, the balance cannot change underneath. The payment is refused here if there is not enough.'],
  ['Move it', 'One balance goes down, the other goes up, and the transaction is written to the history.'],
  ['Save everything, or nothing', 'All the changes are saved together. If any step fails, both balances go back to where they were.'],
]

// Results of backend/__dbtests__/concurrentTransfers.test.js, on real PostgreSQL
const TESTS = [
  ['100 payments of $10 from an account holding $500', '50 go through, 50 are refused, the balance ends at $0'],
  ['200 transfers in opposite directions', 'All go through, none get stuck'],
  ['1,000 mixed deposits, withdrawals and transfers', 'Every balance matches its history to the cent'],
]

export default function HomePage() {
  const { user } = useAuth()

  return (
    <div className="home">
      <header className="home-nav">
        <Link to="/" className="brand"><span className="brand-mark"><Landmark size={18} /></span> SecureBank</Link>
        <nav aria-label="Main">
          <a href="#how" className="home-nav-link">How it works</a>
          <a href="#tests" className="home-nav-link">Tests</a>
          {user
            ? <Link to="/dashboard" className="btn btn-primary btn-sm">Open dashboard</Link>
            : <Link to="/login" className="btn btn-secondary btn-sm">Sign in</Link>}
        </nav>
      </header>

      <main>
        <div className="home-hero">
          <div className="home-pitch">
            <h1>Try to spend the same money twice.</h1>
            <p>
              SecureBank is a demo banking app that keeps balances right even when
              payments arrive at the same instant. Press the button and watch what the database does.
            </p>
            <div className="home-actions">
              <Link to={user ? '/dashboard' : '/register'} className="btn btn-primary btn-lg">
                {user ? 'Open dashboard' : 'Create a demo account'}
              </Link>
              <a href={REPO} className="btn btn-secondary btn-lg">View the code</a>
            </div>
            <p className="home-note">A student project with pretend money. Not a real bank.</p>
          </div>
          <RaceDemo />
        </div>

        <section id="how" className="home-section home-split">
          <div>
            <h2>What happens when you send money</h2>
            <p>Every transfer in the app follows these four steps, in this order.</p>
          </div>
          <ol className="home-steps">
            {STEPS.map(([title, text]) => (
              <li key={title}><h3>{title}</h3><p>{text}</p></li>
            ))}
          </ol>
        </section>

        <section id="tests" className="home-section">
          <h2>Tested with everyone paying at once</h2>
          <p>These run against a real PostgreSQL database, not a stand-in.</p>
          <dl className="home-tests">
            {TESTS.map(([sent, result]) => (
              <div key={sent}><dt>{sent}</dt><dd>{result}</dd></div>
            ))}
          </dl>
          <p className="home-proof">
            To prove the tests can fail, the lock was removed. All 100 payments were approved:
            $1,000 paid out of an account holding $500.
          </p>
        </section>
      </main>

      <footer className="home-foot">
        <span>Built with React, Node.js and PostgreSQL.</span>
        <a href={REPO}>Source on GitHub</a>
      </footer>
    </div>
  )
}
