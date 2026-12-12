// Theme and text size as class names on the page element. The same fixed tables as
// js/boot.js (which runs before the first paint and cannot import this file);
// scripts/test-boot.mjs checks that the two agree. Only the table's own class
// names are ever used, never a stored value.
export const THEME_CLASS = Object.freeze({ __proto__: null, light: 'theme-light', dark: 'theme-dark' });
export const SIZE_CLASS = Object.freeze({ __proto__: null, normal: 'text-normal', large: 'text-large' });

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// { theme, size } class names for a settings object; anything else is light and normal.
export function classesFor(settings) {
  const s = settings !== null && typeof settings === 'object' ? settings : {};
  const theme = typeof s.theme === 'string' && has(THEME_CLASS, s.theme) ? THEME_CLASS[s.theme] : THEME_CLASS.light;
  const size = typeof s.textSize === 'string' && has(SIZE_CLASS, s.textSize) ? SIZE_CLASS[s.textSize] : SIZE_CLASS.normal;
  return { theme, size };
}

export function applyAppearance(root, settings) {
  const c = classesFor(settings);
  root.classList.remove(...Object.values(THEME_CLASS), ...Object.values(SIZE_CLASS));
  root.classList.add(c.theme, c.size);
}

// Startup: apply the saved settings only after a good read. When the read is not
// good (a bad or unknown field, a newer format, storage blocked, nothing saved)
// the classes js/boot.js already set stay as they are, so a page that painted dark
// does not flip to light. The returned settings start from what the page shows, so
// a later change of one setting does not undo the other.
export function startAppearance(root, readResult, defaults) {
  if (readResult && readResult.status === 'ok') {
    applyAppearance(root, readResult.value);
    return readResult.value;
  }
  const list = root.classList;
  return {
    ...defaults,
    theme: list.contains(THEME_CLASS.dark) ? 'dark' : 'light',
    textSize: list.contains(SIZE_CLASS.large) ? 'large' : 'normal',
  };
}
