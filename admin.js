const root = document.getElementById('app');
let content, revision, active = 'dashboard', currentUser = '', notice = '', previewMode = false;

const sections = [
  ['dashboard', 'Dashboard'], ['home', 'Home'], ['works', 'Works'], ['small', 'Small works'], ['filters', 'Filters'],
  ['news', 'Exhibitions'], ['bio', 'Biography'], ['timeline', 'Timeline'],
  ['tv', 'TV interviews'], ['contact', 'Contact'], ['labels', 'Menu labels'], ['colors', 'Colours'], ['admins', 'Administrators'],
];
const artworkFields = [
  ['title', 'Title'], ['meta', 'Details (medium, size, year)'], ['desc', 'Description', 'textarea'],
  ['img', 'Artwork image', 'image'], ['status', 'Availability', 'status'],
];
const schemas = {
  home: [['name', 'Artist name'], ['note', 'Artist note', 'textarea'], ['portrait', 'Artist portrait', 'image']],
  works: [...artworkFields, ['showOnHome', 'Show this work in the home slideshow', 'checkbox'], ['filters', 'Filters', 'filters'], ['exhibitions', 'Exhibitions', 'exhibitions']],
  small: [...artworkFields, ['showOnHome', 'Show this work in the home slideshow', 'checkbox']],
  filters: [['name', 'Filter name']],
  news: [['title', 'Exhibition name'], ['date', 'Date'], ['place', 'Venue / city'], ['text', 'Description', 'textarea'], ['url', 'Details link (https://)']],
  bio: [['text', 'Biography', 'textarea'], ['img', 'Artist photo', 'image']],
  timeline: [['year', 'Year'], ['text', 'Entry', 'textarea']],
  tv: [['title', 'Interview title'], ['channel', 'Channel / programme'], ['date', 'Date'], ['url', 'Video link (YouTube, Vimeo, or another https:// link)']],
  contact: [['text', 'Introduction', 'textarea'], ['email', 'Email'], ['phone', 'WhatsApp number with country code (digits only)'], ['instagram', 'Instagram username'], ['facebook', 'Facebook page or profile URL (https://...)', 'url']],
  labels: [['home', 'Home'], ['works', 'Works'], ['small', 'Small works'], ['news', 'News & exhibitions'], ['bio', 'Biography'], ['tv', 'TV interviews'], ['contact', 'Contact']],
  colors: [['bg', 'Background', 'color'], ['accent', 'Accent', 'color'], ['text', 'Text', 'color'], ['panel', 'Panels', 'color']],
};

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'checked') node.checked = value;
    else if (key === 'value') node.value = value;
    else if (value != null) node.setAttribute(key, value);
  }
  for (const child of children.flat()) if (child != null) node.append(child);
  return node;
}

async function api(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || data.message || `Request failed (${response.status}).`);
  return data;
}

function login(message = '') {
  const username = el('input', { autocomplete: 'username', required: '', placeholder: 'Username' });
  const password = el('input', { type: 'password', autocomplete: 'current-password', required: '', placeholder: 'Password' });
  const feedback = el('p', { class: 'notice', text: message, role: 'status' });
  const submit = el('button', { type: 'submit', text: 'Sign in' });
  const form = el('form', { class: 'panel', onsubmit: async (event) => {
    event.preventDefault(); submit.disabled = true; feedback.textContent = 'Signing in…';
    try {
      await api('/api/auth/sign-in/username', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: username.value.trim(), password: password.value }) });
      await loadDashboard();
    } catch (error) { feedback.textContent = error.message; submit.disabled = false; }
  } },
  el('label', { class: 'field' }, 'Username', username),
  el('label', { class: 'field' }, 'Password', password), submit, feedback);
  root.replaceChildren(el('div', { class: 'shell' }, el('div', { class: 'login' },
    el('p', { class: 'subtle', text: 'ARTIST WEBSITE' }), el('h1', { text: 'Studio admin' }),
    el('p', { class: 'subtle', text: 'Sign in to manage the gallery.' }), form, el('a', { href: '/', text: '← Back to website' }))));
}

async function loadDashboard() {
  const session = await api('/api/admin/session');
  const data = await api('/api/content');
  if (data.demo) throw new Error('The database has not been configured yet.');
  previewMode = Boolean(session.preview); currentUser = session.username || session.name; content = data.content; revision = data.revision;
  content.works.forEach((work, index) => { if (work.showOnHome === undefined) work.showOnHome = index < 8; });
  notice = ''; draw();
}

function newId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function makeField(item, [key, label, type = 'text']) {
  if (type === 'checkbox') {
    return el('label', { class: 'field' }, el('input', { type: 'checkbox', checked: Boolean(item[key]), onchange: (event) => { item[key] = event.target.checked; } }), ' ' + label);
  }
  const group = type === 'filters' || type === 'exhibitions';
  const wrapper = el(group ? 'div' : 'label', { class: `field${['textarea', 'image', 'filters', 'exhibitions'].includes(type) ? ' wide' : ''}`, ...(group ? { role: 'group', 'aria-label': label } : {}) }, label);
  if (type === 'filters' || type === 'exhibitions') {
    const choices = type === 'filters' ? content.filters : content.news;
    item[key] ||= [];
    const list = el('div', { class: 'checks' });
    if (!choices.length) list.append(el('span', { class: 'subtle', text: `Add ${type} first.` }));
    for (const choice of choices) {
      const check = el('input', { type: 'checkbox', checked: item[key].includes(choice.id), onchange: (event) => {
        item[key] = event.target.checked ? [...new Set([...item[key], choice.id])] : item[key].filter((id) => id !== choice.id);
      } });
      list.append(el('label', {}, check, choice.name || choice.title));
    }
    wrapper.append(list); return wrapper;
  }
  if (type === 'image') {
    const input = el('input', { type: 'url', value: item[key] || '', placeholder: 'Image URL or upload below' });
    const preview = active === 'works' || active === 'small' ? null : el('img', { class: 'preview', alt: 'Current image' });
    const syncPreview = () => { if (!preview) return; const value = input.value.trim(); preview.hidden = !value; if (value) preview.src = /^(https?:)?\/\/|^\//.test(value) ? value : '/images/' + value; };
    input.addEventListener('input', () => { item[key] = input.value; syncPreview(); });
    const upload = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', onchange: async () => {
      const file = upload.files[0]; if (!file) return;
      if (file.size > 4 * 1024 * 1024) { hint.textContent = 'Please choose an image 4 MB or smaller.'; return; }
      upload.disabled = true; hint.textContent = 'Uploading…';
      try {
        const result = await api('/api/admin/upload', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
        input.value = result.url; item[key] = result.url; syncPreview(); hint.textContent = 'Uploaded. Save changes to publish it.';
      } catch (error) { hint.textContent = error.message; } finally { upload.disabled = false; }
    } });
    const hint = el('small', { text: 'Upload PNG, JPEG, or WebP, up to 4 MB.' });
    wrapper.append(input); if (preview) wrapper.append(preview); wrapper.append(upload, hint); syncPreview(); return wrapper;
  }
  let input;
  if (type === 'textarea') input = el('textarea', { value: item[key] || '' });
  else if (type === 'status') {
    input = el('select');
    for (const status of ['Available', 'Reserved', 'Sold']) input.append(el('option', { value: status, text: status }));
    input.value = item[key] || 'Available';
  } else input = el('input', { type, value: item[key] || '' });
  input.addEventListener('input', () => { item[key] = input.value; });
  wrapper.append(input); return wrapper;
}

function renderEditor() {
  const label = sections.find(([key]) => key === active)?.[1] || '';
  const heading = el('div', { class: 'heading' }, el('h2', { text: label }));
  if (active === 'dashboard') {
    const counts = [
      ['works', 'Works', 'Artworks in Works'],
      ['small', 'Small works', 'Artworks in Small Works'],
      ['tv', 'TV interviews', 'Interviews added'],
      ['news', 'Exhibitions', 'Exhibitions added'],
    ];
    return [heading,
      el('p', { class: 'dashboard-intro', text: 'An overview of your gallery. Counts include unsaved changes in this editor.' }),
      el('div', { class: 'dashboard-grid' }, counts.map(([key, title, description]) =>
        el('button', { type: 'button', class: 'dashboard-card', onclick: () => { active = key; notice = ''; draw(); } },
          el('span', { class: 'dashboard-card-label', text: title }),
          el('strong', { class: 'dashboard-card-count', text: String(content[key].length) }),
          el('span', { class: 'dashboard-card-description', text: description }),
          el('span', { class: 'dashboard-card-action', text: 'Manage →' }))))];
  }
  if (active === 'admins') {
    if (previewMode) return [heading, el('p', { class: 'panel', text: 'Administrator accounts are available after the database is configured. This local preview does not require a password.' })];
    const user = el('input', { autocomplete: 'off', required: '', minlength: '3', maxlength: '30' });
    const pass = el('input', { type: 'password', autocomplete: 'new-password', required: '', minlength: '12', maxlength: '128' });
    const feedback = el('p', { class: 'notice', role: 'status' });
    const oldPassword = el('input', { type: 'password', autocomplete: 'current-password', required: '' });
    const newPassword = el('input', { type: 'password', autocomplete: 'new-password', required: '', minlength: '12', maxlength: '128' });
    const passwordFeedback = el('p', { class: 'notice', role: 'status' });
    const newUsername = el('input', { autocomplete: 'username', required: '', minlength: '3', maxlength: '30', pattern: '[A-Za-z0-9_.-]+' });
    const usernameFeedback = el('p', { class: 'notice', role: 'status' });
    return [heading, el('form', { class: 'panel', onsubmit: async (event) => {
      event.preventDefault(); feedback.textContent = 'Creating…';
      try { await api('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: user.value.trim(), password: pass.value }) }); user.value = ''; pass.value = ''; feedback.textContent = 'Administrator created.'; }
      catch (error) { feedback.textContent = error.message; }
    } }, el('h3', { text: 'Add an administrator' }), el('p', { class: 'subtle', text: 'Each administrator has their own username and password.' }),
    el('label', { class: 'field' }, 'Username', user), el('label', { class: 'field' }, 'Password (at least 12 characters)', pass),
    el('div', { class: 'actions' }, el('button', { type: 'submit', text: 'Create administrator' })), feedback),
    el('form', { class: 'panel', onsubmit: async (event) => {
      event.preventDefault(); usernameFeedback.textContent = 'Updating…';
      try {
        const name = newUsername.value.trim();
        await api('/api/auth/update-user', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: name }) });
        currentUser = name.toLowerCase(); newUsername.value = '';
        root.querySelector('header p').textContent = `Signed in as ${currentUser}`;
        usernameFeedback.textContent = 'Username updated. Use the new username the next time you sign in.';
      } catch (error) { usernameFeedback.textContent = error.message; }
    } }, el('h3', { text: 'Change your username' }), el('p', { class: 'subtle', text: 'Use 3–30 letters, numbers, dots, underscores or hyphens.' }), el('label', { class: 'field' }, 'New username', newUsername), el('div', { class: 'actions' }, el('button', { type: 'submit', text: 'Update username' })), usernameFeedback),
    el('form', { class: 'panel', onsubmit: async (event) => {
      event.preventDefault(); passwordFeedback.textContent = 'Updating…';
      try {
        await api('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: oldPassword.value, newPassword: newPassword.value, revokeOtherSessions: true }) });
        oldPassword.value = ''; newPassword.value = ''; passwordFeedback.textContent = 'Password updated.';
      } catch (error) { passwordFeedback.textContent = error.message; }
    } }, el('h3', { text: 'Change your password' }), el('label', { class: 'field' }, 'Current password', oldPassword), el('label', { class: 'field' }, 'New password', newPassword), el('div', { class: 'actions' }, el('button', { type: 'submit', text: 'Update password' })), passwordFeedback)];
  }
  const value = content[active];
  const list = Array.isArray(value);
  if (list) heading.append(el('button', { type: 'button', text: '+ Add ' + label.replace(/s$/, ''), onclick: () => {
    const item = { id: newId() };
    if (active === 'works') { item.filters = []; item.exhibitions = []; item.status = 'Available'; item.showOnHome = false; }
    if (active === 'small') { item.status = 'Available'; item.showOnHome = false; }
    value.push(item); draw();
  } }));
  const items = list ? value : [value];
  const panels = items.map((item, index) => {
    const panel = el('section', { class: 'panel' },
      list ? el('h3', { text: item.title || item.name || item.year || `New entry ${index + 1}` }) : null,
      el('div', { class: 'fields' }, schemas[active].map((field) => makeField(item, field))));
    if (list) panel.append(el('div', { class: 'actions' }, el('button', { type: 'button', class: 'secondary danger', text: 'Remove', onclick: () => {
      if (!confirm('Remove this entry? Save changes to publish the removal.')) return;
      value.splice(index, 1);
      if (active === 'filters') content.works.forEach((work) => { work.filters = (work.filters || []).filter((id) => id !== item.id); });
      if (active === 'news') content.works.forEach((work) => { work.exhibitions = (work.exhibitions || []).filter((id) => id !== item.id); });
      draw();
    } })));
    return panel;
  });
  return [heading, ...(panels.length ? panels : [el('p', { class: 'empty', text: 'No entries yet. Add one to get started.' })])];
}

function draw() {
  const message = el('p', { class: 'notice', role: 'status', text: notice });
  const save = el('button', { type: 'button', text: 'Save changes', onclick: async () => {
    const facebook = (content.contact.facebook || '').trim();
    if (facebook) {
      try {
        const url = new URL(facebook);
        if (url.protocol !== 'https:' || !(url.hostname === 'facebook.com' || url.hostname.endsWith('.facebook.com'))) throw new Error();
      } catch {
        message.textContent = 'Enter a valid Facebook URL starting with https://facebook.com/ or leave it blank.';
        return;
      }
      content.contact.facebook = facebook;
    }
    save.disabled = true; message.textContent = 'Saving…';
    try {
      const result = await api('/api/admin/content', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content, revision }) });
      revision = result.revision; notice = previewMode ? 'Changes saved to the local preview.' : 'Changes saved and published.'; message.textContent = notice;
    } catch (error) { notice = error.message; message.textContent = notice; } finally { save.disabled = false; }
  } });
  root.replaceChildren(el('div', { class: 'shell' },
    el('header', {}, el('div', {}, el('h1', { text: 'Studio admin' }), el('p', { text: previewMode ? 'Local preview · No password required' : `Signed in as ${currentUser}` })),
      el('div', { class: 'top-actions' }, el('a', { href: '/', target: '_blank', rel: 'noopener', text: 'View website ↗' }), save,
        previewMode ? null : el('button', { class: 'secondary', text: 'Sign out', onclick: async () => { try { await api('/api/auth/sign-out', { method: 'POST' }); } finally { login(); } } }))),
    message,
    el('div', { class: 'layout' }, el('nav', { class: 'nav', 'aria-label': 'Admin sections' }, sections.map(([key, label]) => el('button', { type: 'button', class: key === active ? 'active' : '', text: label, onclick: () => { active = key; notice = ''; draw(); } }))),
      el('main', {}, renderEditor()))));
}

loadDashboard().catch((error) => login(error.message.includes('administrator') ? '' : error.message));
