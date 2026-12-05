// Best-effort haptics, shared across NoodleGames (noodle_games/APP_FEEL.md).
// Android: Vibration API. iOS 18+ Safari has no Vibration API, but toggling a
// native <input type="checkbox" switch> plays the system haptic, so we click a
// hidden one. That only fires inside a user gesture; elsewhere it's a no-op.
const PATTERNS = { light: 10, success: [14, 70, 22], error: [36, 60, 36] };

let iosSwitch = null;

function iosTick() {
  if (!iosSwitch) {
    iosSwitch = document.createElement('label');
    iosSwitch.setAttribute('aria-hidden', 'true');
    iosSwitch.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    iosSwitch.appendChild(input);
    document.body.appendChild(iosSwitch);
  }
  iosSwitch.click();
}

export function haptic(kind = 'light') {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(PATTERNS[kind] ?? PATTERNS.light);
      return;
    }
    // Clicking the switch would steal focus and close the on-screen keyboard.
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
    iosTick();
  } catch {
    // Haptics are a nicety; never let them break the game.
  }
}
