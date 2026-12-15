import { useEffect, useRef } from 'react';
import { shareAllTiles, buildShareAllText } from './shareAll';
import { withLink } from './shareLink';

// "Share all completed" as a picture (hub SHARE_CARD_DESIGN.md). Same file in
// every game repo. The image is drawn ahead of time because iOS only opens
// the share sheet straight from a tap. share() resolves true when the image
// was shared (or the sheet was dismissed); false means fall back to text.
function dateLabel(dateKey) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${dateKey}T12:00:00Z`));
}

export function useShareAllCard(dateKey, count) {
  const fileRef = useRef(null);

  useEffect(() => {
    fileRef.current = null;
    if (!count || typeof navigator === 'undefined' || !navigator.canShare) return undefined;
    // Picture only for a full day (every game done); anything less shares as text.
    const tiles = shareAllTiles(dateKey);
    if (!tiles.every((t) => t.text)) return undefined;
    let live = true;
    import('./shareCard')
      .then(({ drawShareCard }) => drawShareCard({ tiles, dateLabel: dateLabel(dateKey) }))
      .then((blob) => {
        if (!live || !blob) return;
        const file = new File([blob], `noodlegames-${dateKey}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) fileRef.current = file;
      })
      .catch(() => {});
    return () => { live = false; };
  }, [dateKey, count]);

  return {
    async share() {
      const file = fileRef.current;
      const header = buildShareAllText(dateKey).split('\n')[0];
      if (!file || !header) return false;
      try {
        await navigator.share({ files: [file], text: withLink(header) });
        return true;
      } catch (err) {
        return !!(err && err.name === 'AbortError');
      }
    },
  };
}
