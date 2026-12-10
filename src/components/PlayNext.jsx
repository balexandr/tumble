import { nextUnfinished } from '../utils/shareAll';
import './PlayNext.css';

// "Play next" on the result screen: the next game in the NoodleGames roster
// not finished today (read from the shared cross-game cookies), so players
// can chain through the suite. Same file in every game; only `current` differs.
function etKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
}

export default function PlayNext({ current }) {
  const next = nextUnfinished(etKey(), current);
  if (!next) {
    return (
      <a className="play-next play-next--done" href="https://noodlegames.co">
        All done today! Back to NoodleGames
      </a>
    );
  }
  return (
    <a className="play-next" href={next.url}>
      Play next: {next.label} <span aria-hidden="true">→</span>
    </a>
  );
}
