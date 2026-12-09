import { useEffect, useRef, useState } from 'react';
import { BUG_REPORT_ENDPOINT, BUG_REPORT_KEY } from './bugReportEndpoint';
import './BugReport.css';

// Shared NoodleGames "Report a bug" footer form. Same file in the hub and
// every game: keep them identical (only the `game` prop differs).
// Sends through Web3Forms, which emails the report.
const MAX_LEN = 2000;

function etDate() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
}

export default function BugReport({ game, theme = 'dark' }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [honey, setHoney] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const textRef = useRef(null);
  const panelRef = useRef(null);

  // Set via the DOM: React 18 and 19 treat the inert prop differently.
  useEffect(() => {
    if (panelRef.current) panelRef.current.inert = !open;
  }, [open]);

  useEffect(() => {
    if (open && status !== 'sent') textRef.current?.focus({ preventScroll: true });
  }, [open, status]);

  const toggle = () => {
    setOpen((o) => !o);
    if (status === 'sent' || status === 'error') setStatus('idle');
  };

  const submit = async (e) => {
    e.preventDefault();
    const text = message.trim();
    if (!text || status === 'sending') return;
    if (honey) { setStatus('sent'); return; } // a bot filled the hidden field
    setStatus('sending');
    const body = {
      access_key: BUG_REPORT_KEY,
      subject: `Bug report: ${game}`,
      from_name: `NoodleGames ${game}`,
      game,
      puzzle_date: etDate(),
      message: text,
      page: window.location.href,
      browser: navigator.userAgent,
      screen: `${window.innerWidth}x${window.innerHeight}`,
    };
    if (replyTo.trim()) body.email = replyTo.trim(); // Web3Forms uses this as reply-to
    try {
      const res = await fetch(BUG_REPORT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success !== true) throw new Error(data.message || String(res.status));
      setStatus('sent');
      setMessage('');
      setReplyTo('');
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className={`nbug nbug--${theme}`}>
      {/* Once sent, only the thanks message shows: no Close link. */}
      {status !== 'sent' && (
        <button type="button" className="nbug__toggle" onClick={toggle} aria-expanded={open} aria-controls="nbug-panel">
          {open ? 'Close' : 'Report a bug'}
        </button>
      )}
      <div id="nbug-panel" className={`nbug__panel ${open ? 'nbug__panel--open' : ''}`} ref={panelRef}>
        <div className="nbug__inner">
          {status === 'sent' ? (
            <p className="nbug__thanks" role="status">Thanks! Got it. We&apos;ll take a look.</p>
          ) : (
            <form className="nbug__form" onSubmit={submit}>
              <label className="nbug__label" htmlFor="nbug-msg">What went wrong?</label>
              <textarea
                id="nbug-msg"
                ref={textRef}
                className="nbug__field nbug__text"
                rows={3}
                maxLength={MAX_LEN}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="What happened, and what did you expect?"
                required
              />
              <input
                type="email"
                className="nbug__field"
                value={replyTo}
                onChange={(e) => setReplyTo(e.target.value)}
                placeholder="Your email (optional, for a reply)"
                aria-label="Your email, optional"
                autoComplete="email"
              />
              <input
                type="text"
                name="botcheck"
                className="nbug__honey"
                tabIndex={-1}
                autoComplete="off"
                value={honey}
                onChange={(e) => setHoney(e.target.value)}
                aria-hidden="true"
              />
              <button type="submit" className="nbug__send" disabled={!message.trim() || status === 'sending'}>
                {status === 'sending' ? 'Sending...' : 'Send report'}
              </button>
              {status === 'error' && (
                <p className="nbug__error" role="alert">Couldn&apos;t send. Check your connection and try again.</p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
