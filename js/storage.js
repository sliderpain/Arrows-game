// Progress kept on the device: selected difficulty, current level per difficulty,
// and for each difficulty the arrows already cleared on the unfinished board.
const KEY = 'arrows';
const N = 6;   // difficulties

export function loadProgress() {
  const p = { diff: 0, levels: Array(N).fill(1), boards: Array(N).fill(null) };
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s) {
      if (Number.isInteger(s.diff) && s.diff >= 0 && s.diff < N) p.diff = s.diff;
      if (Array.isArray(s.levels)) s.levels.forEach((v, i) => { if (i < N && Number.isInteger(v) && v > 0) p.levels[i] = v; });
      if (Array.isArray(s.boards)) s.boards.forEach((b, i) => {
        if (i < N && b && Number.isInteger(b.level) && Array.isArray(b.gone))
          p.boards[i] = { level: b.level, gone: b.gone.filter(Number.isInteger) };
      });
    }
  } catch (e) { /* storage unavailable: start fresh */ }
  return p;
}

export function saveProgress(p) {
  try { localStorage.setItem(KEY, JSON.stringify({ diff: p.diff, levels: p.levels, boards: p.boards })); } catch (e) { /* ignore */ }
}
