// The digital card, shared by the host's console and the player's phone page.

// Heights of the five letters of QUINA in the logo, as a share of the tallest.
const LOGO_PROFILE = [0.62, 0.88, 1, 0.78, 0.56];

/** Height of a cell in a finished line; stretches the logo's five steps to any width. */
export function rowProfile(col, cols) {
  const at = cols > 1 ? (col / (cols - 1)) * (LOGO_PROFILE.length - 1) : 2;
  const from = Math.floor(at);
  const next = LOGO_PROFILE[from + 1] ?? LOGO_PROFILE[from];
  return LOGO_PROFILE[from] + (next - LOGO_PROFILE[from]) * (at - from);
}

/** Indexes of the rows with every cell marked. */
export function completedRows(marked, total, cols) {
  const rows = Math.ceil(total / cols);
  return Array.from({ length: rows }, (_, r) => r)
    .filter((r) => Array.from({ length: cols }, (_, c) => marked.has(r * cols + c)).every(Boolean));
}

const longestWord = (text) => Math.max(1, ...text.split(/\s+/).map((word) => word.length));

/** Title size, in % of the cell width: the longest word fits on a line, long titles shrink. */
export function titleSize(title) {
  const text = title.trim();
  return Math.round(Math.min(100 / (longestWord(text) * 0.52), 100 * Math.sqrt(1.6 / (text.length || 1))));
}

/** Artist size, in % of the cell width, that keeps the longest word on one line. */
export const artistSize = (artist) => Math.floor(100 / (longestWord(artist.trim()) * 0.62));

/** Fills `grid` with one button per song. Cells are built once and repainted in place,
    so keyboard focus survives every mark. Returns the function that paints the marks. */
export function buildCarto(grid, songs, cols, onToggle) {
  grid.classList.add('carto');
  grid.style.setProperty('--cols', cols);
  const cells = songs.map((song, idx) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cell';
    cell.style.setProperty('--step', rowProfile(idx % cols, cols));
    for (const [name, size, extra] of [['title', titleSize, ' display'], ['artist', artistSize, '']]) {
      const el = document.createElement('span');
      el.className = name + extra;
      el.textContent = song[name];
      cell.style.setProperty(`--${name}`, size(String(song[name] ?? '')));
      cell.append(el);
    }
    cell.addEventListener('click', () => onToggle(idx));
    return cell;
  });
  grid.replaceChildren(...cells);
  return (marked) => {
    const lines = completedRows(marked, songs.length, cols);
    cells.forEach((cell, idx) => {
      cell.classList.toggle('marked', marked.has(idx));
      cell.classList.toggle('in-line', lines.includes(Math.floor(idx / cols)));
      cell.setAttribute('aria-pressed', String(marked.has(idx)));
    });
    return lines.length;
  };
}
