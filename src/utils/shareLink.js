// Adds a small link to shared result text so friends can jump straight in.
// Share All text links to the hub; a single game's result links to that
// game. Written as a bare domain with words after it, not a trailing
// https:// URL: iMessage turns a link at the very end of a message into a
// big preview card, but keeps an inline link small. Idempotent, so wrapping
// twice never doubles it. Same file in every NoodleGames repo.
export function withLink(text) {
  if (!text) return text;
  const host = text.startsWith('Noodle Games:') ? 'noodlegames.co' : window.location.host;
  return text.includes(`Play at ${host}`) ? text : `${text}\nPlay at ${host} today`;
}
