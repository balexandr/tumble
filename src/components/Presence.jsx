import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Keeps a modal mounted long enough to animate out, and can hold its entry
// back (`delay` ms) so a board celebration plays first. Children is a render
// function so App never builds a modal's props while it is hidden (they may
// read data that only exists while it is shown). Animations live in
// index.css under `.presence`; every modal is `overlay > sheet`.
// Also owns modal accessibility for every modal in the game: dialog role and
// label, focus moves in and is trapped, Escape closes the topmost one, focus
// returns to whatever opened it.
// Shared across NoodleGames, see noodle_games/MOTION_DESIGN.md and
// noodle_games/ACCESSIBILITY.md.
const EXIT_MS = 200;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
let dialogIds = 0;

export default function Presence({ show: showProp, delay = 0, children }) {
  const show = Boolean(showProp);
  const [state, setState] = useState(show && !delay ? 'open' : 'hidden');
  const last = useRef(null);
  const wrap = useRef(null);
  const opener = useRef(null);

  useEffect(() => {
    if (show) {
      if (!delay) { setState('open'); return undefined; }
      const t = setTimeout(() => setState('open'), delay);
      return () => clearTimeout(t);
    }
    setState((s) => (s === 'hidden' ? s : 'closing'));
    return undefined;
  }, [show, delay]);

  useEffect(() => {
    if (state !== 'closing') return undefined;
    const t = setTimeout(() => setState('hidden'), EXIT_MS);
    return () => clearTimeout(t);
  }, [state]);

  const isOpen = state === 'open';

  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    const overlay = wrap.current?.firstElementChild;
    const modal = overlay?.firstElementChild;
    if (!modal) return undefined;

    if (!opener.current) opener.current = document.activeElement;
    if (!modal.hasAttribute('role')) modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    if (!modal.hasAttribute('aria-label') && !modal.hasAttribute('aria-labelledby')) {
      const heading = modal.querySelector('h1, h2, h3');
      if (heading) {
        if (!heading.id) heading.id = `noodle-dialog-${++dialogIds}`;
        modal.setAttribute('aria-labelledby', heading.id);
      }
    }
    if (!modal.hasAttribute('tabindex')) modal.setAttribute('tabindex', '-1');
    if (!modal.contains(document.activeElement)) modal.focus({ preventScroll: true });

    const onKey = (e) => {
      const open = document.querySelectorAll('.presence[data-state="open"]');
      if (open[open.length - 1] !== wrap.current) return; // only the topmost modal
      if (e.key === 'Escape') {
        const close = modal.querySelector('button[aria-label="Close"]');
        if (close) close.click();
        else overlay.click();
      } else if (e.key === 'Tab') {
        const items = [...modal.querySelectorAll(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
        if (items.length === 0) { e.preventDefault(); return; }
        const first = items[0];
        const lastItem = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === modal)) {
          e.preventDefault();
          lastItem.focus();
        } else if (!e.shiftKey && document.activeElement === lastItem) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen]);

  useEffect(() => {
    if (state !== 'hidden' || !opener.current) return;
    const el = opener.current;
    opener.current = null;
    if (el instanceof HTMLElement && document.contains(el)) el.focus({ preventScroll: true });
  }, [state]);

  if (state === 'hidden') return null;
  if (show && state === 'open') last.current = children();
  return <div ref={wrap} className="presence" data-state={state}>{last.current}</div>;
}
