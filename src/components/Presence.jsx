import { useEffect, useRef, useState } from 'react';

// Keeps a modal mounted long enough to animate out, and can hold its entry
// back (`delay` ms) so a board celebration plays first. Children is a render
// function so App never builds a modal's props while it is hidden (they may
// read data that only exists while it is shown). Animations live in
// index.css under `.presence`; every modal is `overlay > sheet`.
// Shared across NoodleGames, see noodle_games/MOTION_DESIGN.md.
const EXIT_MS = 200;

export default function Presence({ show: showProp, delay = 0, children }) {
  const show = Boolean(showProp);
  const [state, setState] = useState(show && !delay ? 'open' : 'hidden');
  const last = useRef(null);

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

  if (state === 'hidden') return null;
  if (show && state === 'open') last.current = children();
  return <div className="presence" data-state={state}>{last.current}</div>;
}
