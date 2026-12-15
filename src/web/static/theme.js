// Loaded synchronously in <head>: applies the stored theme before the first paint, so it never flashes.
const STORAGE_KEY = 'theme';

const readTheme = () => {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : 'auto';
  } catch {
    return 'auto';
  }
};

const saveTheme = (theme) => {
  try {
    if (theme === 'auto') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked (e.g. private mode): the theme still applies to the open page.
  }
};

const applyTheme = (theme) => {
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;

  // Pico styles aria-current like :hover, which is barely visible; a filled vs outlined button is not.
  for (const option of document.querySelectorAll('[data-theme-option]')) {
    const active = option.dataset.themeOption === theme;
    option.classList.toggle('secondary', !active);
    option.classList.toggle('outline', !active);
    option.setAttribute('aria-pressed', String(active));
  }
};

applyTheme(readTheme());
document.addEventListener('DOMContentLoaded', () => applyTheme(readTheme()));

document.addEventListener('click', (event) => {
  const option = event.target.closest?.('[data-theme-option]');
  if (!option) return;
  const theme = option.dataset.themeOption;
  saveTheme(theme);
  applyTheme(theme);
});
