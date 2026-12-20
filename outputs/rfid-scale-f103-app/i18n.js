import english from './translations.js';

export const isEnglish = () => globalThis.document?.documentElement?.lang === 'en';
export const locale = () => isEnglish() ? 'en-GB' : 'vi-VN';

export function tr(source) {
  if (!isEnglish() || !source) return source;
  const key = source.trim();
  if (Object.hasOwn(english, key)) return source.replace(key, english[key]);
  // Device diagnostics include field names and error codes after the message.
  for (const prefix of ['Bản tin hiệu chuẩn thiếu', 'Reader trả lỗi', 'Reader kết thúc lượt đọc, mã',
                        'Bắt đầu quét anten', 'Không gửi được lệnh trừ bì:']) {
    if (source.startsWith(prefix + ' ')) return english[prefix] + ' ' + tr(source.slice(prefix.length + 1));
  }
  return source;
}

export function itemCount(n,containers=false) {
  if(containers)return n.toLocaleString(locale())+(isEnglish()?(n===1?' container':' containers'):' hộp');
  return n.toLocaleString(locale()) + (isEnglish() ? (n === 1 ? ' item' : ' items') : ' vật');
}

export function expiryLabel(state) {
  if (isEnglish() && state.className === 'soon' && state.days > 0)
    return state.days === 1 ? 'Expires tomorrow' : 'Expires in ' + state.days + ' days';
  return tr(state.text);
}

function remember(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Still usable in this tab. */ }
}

// Capture only the original HTML, before rendering any stock or device data.
// Preserve form controls, event handlers and SVG icons on each language change.
export function initPreferences(refresh) {
  const root = document.documentElement;
  const bindings = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, source = node.data;
    if (Object.hasOwn(english, source.trim())) bindings.push(() => { node.data = tr(source); });
  }
  for (const key of ['aria-label','placeholder','title','data-title']) {
    for (const element of document.querySelectorAll('[' + key + ']')) {
      const source = element.getAttribute(key);
      if (Object.hasOwn(english, source)) bindings.push(() => element.setAttribute(key, tr(source)));
    }
  }
  const languages = document.querySelectorAll('[data-language]');
  const theme = document.getElementById('themeSwitch');
  function applyLanguage() {
    document.title = tr('Trạm cân RFID');
    for (const bind of bindings) bind();
    for (const button of languages) button.setAttribute('aria-pressed', String(root.lang === button.dataset.language));
    theme.title = root.dataset.theme === 'dark' ? (isEnglish() ? 'Light mode' : 'Chế độ sáng') : tr('Chế độ tối');
  }
  for (const button of languages) button.onclick = () => {
    if (root.lang === button.dataset.language) return;
    root.lang = button.dataset.language;
    remember('rfid-language', root.lang);
    applyLanguage();
    refresh();
  };
  theme.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
  theme.onclick = () => {
    const dark = root.dataset.theme !== 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    theme.setAttribute('aria-pressed', String(dark));
    theme.title = dark ? (isEnglish() ? 'Light mode' : 'Chế độ sáng') : tr('Chế độ tối');
    remember('rfid-theme', root.dataset.theme);
  };
  const compact = matchMedia('(max-width: 650px)');
  const controls = document.querySelector('.preferences');
  function positionControls() {
    if (compact.matches) document.getElementById('menuToggle').before(controls);
    else document.querySelector('.header-actions').prepend(controls);
  }
  compact.addEventListener('change', positionControls);
  positionControls();
  applyLanguage();
}
