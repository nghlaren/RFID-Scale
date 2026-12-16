// Read before loading CSS so the saved theme is applied on first paint.
try {
  const root = document.documentElement;
  root.dataset.theme = localStorage.getItem('rfid-theme') === 'dark' ? 'dark' : 'light';
  root.lang = localStorage.getItem('rfid-language') === 'en' ? 'en' : 'vi';
} catch { /* Preferences are session-only when storage is blocked. */ }
