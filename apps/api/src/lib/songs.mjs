export function normalizeSongKey(song) {
  const normalize = (value) => String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  return `${normalize(song.artist)}::${normalize(song.title)}`;
}

