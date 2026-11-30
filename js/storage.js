// Progress kept on the device: selected difficulty and current level per difficulty.
const KEY = 'arrows';

export function loadProgress() {
  const p = { diff: 0, levels: [1, 1, 1, 1, 1] };
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s) {
      if (Number.isInteger(s.diff) && s.diff >= 0 && s.diff < 5) p.diff = s.diff;
      if (Array.isArray(s.levels)) s.levels.forEach((v, i) => { if (i < 5 && Number.isInteger(v) && v > 0) p.levels[i] = v; });
    }
  } catch (e) { /* storage unavailable: start fresh */ }
  return p;
}

export function saveProgress(p) {
  try { localStorage.setItem(KEY, JSON.stringify({ diff: p.diff, levels: p.levels })); } catch (e) { /* ignore */ }
}
