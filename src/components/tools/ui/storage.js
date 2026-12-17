/** localStorage erişimi — gizli sekme / kapalı depolamada sessizce düşer. */
export function readStored(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStored(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* depolama kapalı: oyun yine çalışır, yalnızca kalıcı olmaz */
  }
}
