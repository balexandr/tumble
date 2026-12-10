import { withLink } from './shareLink'
// Native share sheet (text message etc.) when available, else clipboard.
// Resolves true when the text was copied, so the caller can show "Copied".
export async function shareOrCopy(text) {
  if (navigator.share) {
    try { await navigator.share({ text: withLink(text) }); return false; } catch {}
  }
  try { await navigator.clipboard.writeText(withLink(text)); }
  catch {
    const ta = document.createElement('textarea');
    ta.value = withLink(text);
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
  return true;
}
