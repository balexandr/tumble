// Adds a tappable link to shared result text so friends can jump straight
// in. Share All text links to the hub; a single game's result links to that
// game. Idempotent, so wrapping twice never doubles the link. Same file in
// every NoodleGames repo.
export function withLink(text) {
  if (!text) return text;
  const url = text.startsWith('Noodle Games:') ? 'https://noodlegames.co' : window.location.origin;
  return text.includes(url) ? text : `${text}\n${url}`;
}
