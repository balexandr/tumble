// @vitest-environment jsdom
// Full-app checks for state that spans reloads and midnight: rollover to the
// new day's puzzle, win side effects firing once, the hint surviving a
// reload, and corrupt saves falling back to a fresh game.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act, fireEvent, cleanup } from '@testing-library/react';
import puzzles from '../src/data/puzzles.json';
import { STORAGE_KEY } from '../src/utils/game';

vi.mock('../src/lib/history', () => ({ recordHistory: vi.fn() }));
vi.mock('../src/utils/leaderboard', async (orig) => ({
  ...(await orig()),
  fetchTodayBoard: vi.fn(() => Promise.resolve({ rows: [], config: null })),
}));
vi.mock('../src/utils/shareAll', async (orig) => ({ ...(await orig()), recordTodayShare: vi.fn() }));

const { default: App } = await import('../src/App');
const { recordHistory } = await import('../src/lib/history');
const { fetchTodayBoard } = await import('../src/utils/leaderboard');
const { recordTodayShare } = await import('../src/utils/shareAll');

const DAY = '2026-12-10';
const NEXT = '2026-12-11';
const statValue = (label) => screen.getByText(label).nextSibling.textContent;
const tileEl = (id) => screen.getAllByRole('button', { name: /^Tile / })[id];
const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY));

// Plays stored solution steps with the keyboard: focus the tile, then arrow
// it to the target (same-direction steps merge into one move).
function playSteps(dateKey, count) {
  const p = puzzles[dateKey];
  const pos = p.tiles.map(([, r, c]) => [r, c]);
  for (const [id, r, c] of p.solution.slice(0, count)) {
    const [r0, c0] = pos[id];
    const dir = r > r0 ? 'ArrowDown' : r < r0 ? 'ArrowUp' : c > c0 ? 'ArrowRight' : 'ArrowLeft';
    act(() => { fireEvent.focus(tileEl(id)); });
    for (let i = 0; i < Math.abs(r - r0) + Math.abs(c - c0); i++) {
      act(() => { fireEvent.keyDown(window, { key: dir }); });
    }
    pos[id] = [r, c];
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(`${DAY}T15:00:00Z`)); // 10am ET
  localStorage.clear();
  localStorage.setItem('tumble-how-to-play-seen', '1');
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('App', () => {
  it('starts the timer on page open, before any move', () => {
    render(<App />);
    expect(statValue('Moves')).toBe('0');
    act(() => { vi.advanceTimersByTime(3000); });
    expect(statValue('Time')).toBe('00:03');
  });

  it('rolls over to the new puzzle at midnight ET with the tab open', () => {
    render(<App />);
    expect(screen.getByText('#8')).toBeTruthy();
    playSteps(DAY, 1);
    expect(statValue('Moves')).toBe('1');
    act(() => { vi.advanceTimersByTime(5000); });
    expect(statValue('Time')).toBe('00:05');

    vi.setSystemTime(new Date(`${NEXT}T05:00:10Z`)); // 12:00:10am ET
    act(() => { vi.advanceTimersByTime(30000); });

    expect(screen.getByText('#9')).toBeTruthy();
    expect(statValue('Moves')).toBe('0');
    expect(statValue('Time')).toBe('00:00');
    expect(statValue('Par')).toBe(String(puzzles[NEXT].par));
    expect(saved()).toMatchObject({ dateKey: NEXT, moves: 0, elapsedSeconds: 0, gameStatus: 'playing' });
  });

  it('runs win side effects once, not again on reload', async () => {
    const view = render(<App />);
    playSteps(DAY, puzzles[DAY].par);
    expect(saved()).toMatchObject({ gameStatus: 'won', winHandled: true, moves: puzzles[DAY].par });
    expect(recordHistory).toHaveBeenCalledTimes(1);
    expect(recordTodayShare).toHaveBeenCalledTimes(1);
    await act(async () => { vi.advanceTimersByTime(3500); });
    expect(fetchTodayBoard).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem('tumble-stats')).gamesPlayed).toBe(1);

    view.unmount();
    render(<App />);
    await act(async () => { vi.advanceTimersByTime(5000); });
    expect(screen.getByText('Share your result')).toBeTruthy();
    expect(recordHistory).toHaveBeenCalledTimes(1);
    expect(recordTodayShare).toHaveBeenCalledTimes(1);
    expect(fetchTodayBoard).toHaveBeenCalledTimes(1);
  });

  it('keeps a requested hint across a reload', () => {
    const view = render(<App />);
    act(() => { fireEvent.keyDown(window, { key: 'h' }); });
    const [id, r, c] = puzzles[DAY].solution[0];
    expect(saved().hint).toEqual({ id, r, c });
    expect(statValue('Moves')).toBe('1');

    view.unmount();
    render(<App />);
    expect(screen.getByText(/^Hint: move the glowing letter/)).toBeTruthy();
    expect(statValue('Moves')).toBe('1');
    expect(tileEl(id).getAttribute('aria-label')).toMatch(/selected$/);
  });

  it('starts a fresh game when the save is corrupt', () => {
    render(<App />);
    const good = saved();
    cleanup();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...good, tiles: 'garbage', moves: 4 }));
    render(<App />);
    expect(statValue('Moves')).toBe('0');
    expect(screen.getAllByRole('button', { name: /^Tile / })).toHaveLength(puzzles[DAY].tiles.length);
  });

  it('shows a stale streak as 0 on load', () => {
    localStorage.setItem('tumble-stats', JSON.stringify({ gamesPlayed: 5, currentStreak: 5, maxStreak: 5, lastCompletedDate: '2026-12-07' }));
    render(<App />);
    expect(JSON.parse(localStorage.getItem('tumble-stats'))).toMatchObject({ currentStreak: 0, maxStreak: 5 });
  });

  it('replays the par solution after an over-par win', async () => {
    const p = puzzles[DAY];
    render(<App />);
    playSteps(DAY, 1);
    act(() => { fireEvent.keyDown(window, { key: 'z' }); });
    playSteps(DAY, p.par);
    expect(saved()).toMatchObject({ gameStatus: 'won', moves: p.par + 1 });
    await act(async () => { vi.advanceTimersByTime(1500); });

    const watch = screen.getByText(`Watch the ${p.par}-move par solution`);
    act(() => { fireEvent.click(watch); });
    // The result card plays its exit animation before it unmounts.
    act(() => { vi.advanceTimersByTime(300); });
    expect(screen.queryByText('Share your result')).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(`move 0 of ${p.par}`);

    // Board starts from the puzzle's opening position.
    const pos = () => screen.getAllByRole('button', { name: /^Tile / }).map((el) => el.getAttribute('aria-label').match(/row (\d+), column (\d+)/).slice(1).join(','));
    expect(pos()).toEqual(p.tiles.map(([, r, c]) => `${r + 1},${c + 1}`));

    for (let i = 0; i < 2 * p.par + 2; i++) await act(async () => { vi.advanceTimersByTime(700); });
    expect(screen.getByRole('status').textContent).toMatch(`Par solution: ${p.par} moves`);
    // Replay never touches the saved game.
    expect(saved()).toMatchObject({ gameStatus: 'won', moves: p.par + 1 });

    act(() => { fireEvent.click(screen.getByText('Done')); });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText(`Watch the ${p.par}-move par solution`)).toBeTruthy();
  });

  it('offers no par replay when the win is at par', async () => {
    render(<App />);
    playSteps(DAY, puzzles[DAY].par);
    await act(async () => { vi.advanceTimersByTime(1500); });
    expect(screen.getByText('Share your result')).toBeTruthy();
    expect(screen.queryByText(/par solution/)).toBeNull();
  });
});
