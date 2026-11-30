// Progress kept on the device: selected difficulty, current level per difficulty,
// and for each difficulty the arrows already cleared on the unfinished board.
const KEY = 'arrows';

export function loadProgress() {
  const p = { diff: 0, levels: [1, 1, 1, 1, 1], boards: [null, null, null, null, null] };
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s) {
      if (Number.isInteger(s.diff) && s.diff >= 0 && s.diff < 5) p.diff = s.diff;
      if (Array.isArray(s.levels)) s.levels.forEach((v, i) => { if (i < 5 && Number.isInteger(v) && v > 0) p.levels[i] = v; });
      if (Array.isArray(s.boards)) s.boards.forEach((b, i) => {
        if (i < 5 && b && Number.isInteger(b.level) && Array.isArray(b.gone))
          p.boards[i] = { level: b.level, gone: b.gone.filter(Number.isInteger) };
      });
    }
  } catch (e) { /* storage unavailable: start fresh */ }
  return p;
}

export function saveProgress(p) {
  try { localStorage.setItem(KEY, JSON.stringify({ diff: p.diff, levels: p.levels, boards: p.boards })); } catch (e) { /* ignore */ }
}
