'use strict';
const D = window.AKARI_DATA;
const C = window.AKARI_CONFIG || {};
const live = !!(C.supabaseUrl && C.supabaseKey);
const sb = live && window.supabase
  ? window.supabase.createClient(C.supabaseUrl.trim(), C.supabaseKey.trim(), { auth: { flowType: 'pkce' } })
  : null;

/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date());
const plusDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const fmt = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const daysLeft = d => Math.round((new Date(d + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5);
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
const options = (values, chosen) => values.map(v => `<option ${v === chosen ? 'selected' : ''}>${esc(v)}</option>`).join('');
const deadlineText = d => !d ? 'No fixed deadline' : `Apply by ${fmt(d)}`;
const deadlinePill = d => {
  if (!d) return '';
  const n = daysLeft(d);
  if (n < 0) return '<span class="pill grey">Closed</span>';
  return n <= 7 ? `<span class="pill soon">${n === 0 ? 'Closes today' : n === 1 ? '1 day left' : n + ' days left'}</span>` : '';
};

/* ---------- State, saved in the browser and (when signed in) in Supabase ---------- */
const STORE = 'akari_v2';
const blank = () => ({ owner: null, dirty: false, profile: null, tracked: [], completed: [] });
let state = (() => { try { return { ...blank(), ...JSON.parse(localStorage.getItem(STORE)) }; } catch { return blank(); } })();
let user = null, cloudReady = false, pushTimer = null;
let opportunities = [], listingsState = 'loading';
let tab = 'active', filters = { q: '', type: '', loc: '', sort: 'match', elig: false };

function saveLocal() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* storage blocked: keep going in memory */ } }
function save() {
  if (user) { state.dirty = true; clearTimeout(pushTimer); pushTimer = setTimeout(push, 600); }
  saveLocal();
}
async function push() {
  clearTimeout(pushTimer);
  if (!user || !cloudReady || !state.dirty) return !state.dirty;
  state.dirty = false;
  const { profile, tracked, completed } = state;
  const { error } = await sb.from('student_data').upsert({ user_id: user.id, profile, tracked, completed, updated_at: new Date().toISOString() });
  if (error) { state.dirty = true; toast("Couldn't save to your account. Your changes are kept on this device."); }
  saveLocal();
  return !error;
}
async function pull() {
  const id = user.id;
  const { data, error } = await sb.from('student_data').select('profile,tracked,completed').eq('user_id', id).maybeSingle();
  if (!user || user.id !== id) return;
  if (error) { cloudReady = false; toast("Couldn't load your saved data. Refresh to try again."); return; }
  cloudReady = true;
  const cloud = data || { profile: null, tracked: [], completed: [] };
  if (state.owner === id && state.dirty) { await push(); return; }
  if (state.owner === null) {                       // used Akari before signing in: combine both
    const keys = new Set(cloud.tracked.map(t => t.key));
    state = { owner: id, dirty: true, profile: cloud.profile || state.profile, tracked: [...cloud.tracked, ...state.tracked.filter(t => !keys.has(t.key))], completed: [...new Set([...cloud.completed, ...state.completed])] };
    await push();
  } else {
    state = { owner: id, dirty: false, ...cloud };
  }
  saveLocal();
}
function wipe() { clearTimeout(pushTimer); user = null; cloudReady = false; state = blank(); saveLocal(); }

/* ---------- Listings ---------- */
const shape = o => ({ ...o, skills: list(o.skills), years: list(o.years) });
async function loadListings() {
  if (!live) {
    opportunities = D.samples.map(([id, title, org, type, location, field, skills, days, description, mode, years]) => shape({ id, title, org, type, location, field, skills, deadline: plusDays(days), description, mode, years }));
    listingsState = 'ready';
    return;
  }
  if (!sb) { listingsState = 'error'; return; }
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('opportunities').select('*').or(`deadline.is.null,deadline.gte.${today()}`).order('id').range(from, from + 999);
    if (error) { console.error(error); listingsState = 'error'; return; }
    all.push(...data);
    if (data.length < 1000) break;
  }
  opportunities = all.map(shape);
  listingsState = 'ready';
}
const find = id => opportunities.find(o => String(o.id) === String(id));
const open = () => opportunities.filter(o => !o.deadline || o.deadline >= today());
const trackedFor = id => state.tracked.find(t => t.key === 'o' + id);

/* ---------- Matching ---------- */
const yearCode = y => ({ '1st year': '1', '2nd year': '2', '3rd year': '3', '4th year': '4', 'Graduate': 'G' }[y]);
const yearName = c => ({ 1: '1st', 2: '2nd', 3: '3rd', 4: '4th', G: 'Graduate' }[c] || c);
const eligible = o => !state.profile || !o.years.length || o.years.includes(yearCode(state.profile.year));
function match(o) {
  const p = state.profile;
  if (!p) return null;
  const mine = p.skills.map(s => s.toLowerCase());
  const have = o.skills.filter(s => mine.includes(s.toLowerCase()));
  const missing = o.skills.filter(s => !mine.includes(s.toLowerCase()));
  const type = o.type === p.goal, field = o.field === p.field;
  const place = p.location === 'Anywhere' || o.location === 'Remote' || o.location.toLowerCase().includes(p.location.toLowerCase());
  const share = o.skills.length ? have.length / o.skills.length : 0;
  const score = 40 * type + 25 * field + 25 * share + 10 * place;
  const label = type && (field || share >= 0.5) ? 'Strong match' : score >= 35 ? 'Partial match' : '';
  return { have, missing, type, field, place, score, label };
}
const ranked = () => open().map(o => ({ o, s: (match(o)?.score || 0) + (eligible(o) ? 1000 : 0) })).sort((a, b) => b.s - a.s || (a.o.deadline || '9').localeCompare(b.o.deadline || '9')).map(x => x.o);
const picks = () => ranked().filter(o => eligible(o) && match(o)?.label);
function whyList(o) {
  const m = match(o);
  if (!m) return '';
  const rows = [];
  if (!eligible(o)) rows.push(['no', `Open to: ${o.years.map(yearName).join(', ')}${o.years.some(y => y !== 'G') ? ' year' : ''}`]);
  if (m.type) rows.push(['yes', `${o.type}, as you wanted`]);
  if (m.field) rows.push(['yes', `Your field: ${o.field}`]);
  if (o.skills.length) rows.push([m.have.length ? 'yes' : 'no', `${m.have.length} of ${o.skills.length} skills${m.missing.length ? ` (missing ${m.missing.join(', ')})` : ''}`]);
  return `<ul class="why">${rows.map(([c, t]) => `<li class="${c}">${esc(t)}</li>`).join('')}</ul>`;
}
function gaps() {
  if (!state.profile) return [];
  const saved = open().filter(o => trackedFor(o.id));
  const pool = saved.length ? saved : picks();
  const count = {};
  pool.forEach(o => match(o).missing.forEach(s => { count[s] = (count[s] || 0) + 1; }));
  return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([skill, n]) => ({ skill, n, from: saved.length ? 'you saved' : 'that match you' }));
}

/* ---------- Shared pieces ---------- */
const intro = (t, d) => `<div class="pageintro"><h1>${t}</h1><p>${d}</p></div>`;
const empty = t => `<div class="empty">${t}</div>`;
const saveButton = o => { const t = trackedFor(o.id); return `<button class="bookmark" data-do="toggleSave" data-id="${o.id}" aria-pressed="${!!t}" aria-label="${t ? 'Remove from tracker' : 'Save to tracker'}: ${esc(o.title)}">${t ? '★' : '☆'}</button>`; };
function card(o) {
  const m = match(o), t = trackedFor(o.id);
  return `<article class="card"><div class="cardtop"><span class="logo" aria-hidden="true">${esc(o.org.slice(0, 2).toUpperCase())}</span>${m && m.label && eligible(o) ? `<span class="pill match">${m.label}</span>` : ''}${saveButton(o)}</div>
    <div><h3>${esc(o.title)}</h3><p>${esc(o.org)} · ${esc(o.location)}</p></div>
    <div class="chips"><span class="pill">${esc(o.type)}</span>${o.mode ? `<span class="pill">${esc(o.mode)}</span>` : ''}${deadlinePill(o.deadline)}${t && t.stage !== 'Saved' ? `<span class="pill grey">${esc(t.stage)}</span>` : ''}</div>
    ${whyList(o)}<p>${esc(o.description)}</p><small>${deadlineText(o.deadline)}</small>
    <div class="cardactions"><button data-do="details" data-id="${o.id}">View details</button></div></article>`;
}
const cards = (arr, none) => arr.length ? `<div class="grid">${arr.map(card).join('')}</div>` : empty(none);
const guideCard = g => `<article class="card"><span class="guideicon" aria-hidden="true">${g.icon}</span><span><span class="pill">${g.category}</span></span><h3>${g.title}</h3><p>${g.desc}</p><div class="cardactions"><button class="secondary" data-do="guide" data-id="${g.id}">${state.completed.includes(g.id) ? 'Review guide ✓' : 'Read guide'}</button></div></article>`;
function sortedGuides() {
  const p = state.profile;
  if (!p) return D.guides;
  const stage = ['1st year', '2nd year'].includes(p.year) ? 'early' : 'late';
  const rank = g => (g.fields.includes(p.field) ? 2 : 0) + (g.stage === stage ? 1 : 0) - (g.fields.length && !g.fields.includes(p.field) ? 2 : 0);
  return [...D.guides].sort((a, b) => rank(b) - rank(a));
}
function gapPanel() {
  const g = gaps();
  return !g.length ? '' : `<section class="section"><div class="sectionhead"><h2>Skills to build next</h2></div><div class="panel">${g.map(x => `<div class="listrow"><div class="grow"><b>${esc(x.skill)}</b><p>Asked for by ${x.n} ${x.n === 1 ? 'role' : 'roles'} ${x.from}. ${esc(D.skills[x.skill] || '')}</p></div><button class="outline small" data-do="addSkill" data-id="${esc(x.skill)}">I have this</button></div>`).join('')}</div></section>`;
}
function profileForm(first) {
  const p = state.profile || { name: '', year: '3rd year', goal: 'Internship', field: 'Business', location: 'Anywhere', skills: [] };
  const sel = (label, name, opts) => `<div class="field"><label for="${name}">${label}</label><select id="${name}" name="${name}">${options(opts, p[name])}</select></div>`;
  return `<div class="panel"><form id="profileForm" class="formgrid">
    ${sel('Year of study', 'year', D.years)}${sel('I am looking for', 'goal', D.types)}${sel('Field', 'field', D.fields)}${sel('Location', 'location', D.locations)}
    <fieldset class="full"><legend>Skills you could talk about in an interview</legend><div class="picks">${Object.keys(D.skills).map(s => `<label><input type="checkbox" name="skills" value="${esc(s)}" ${p.skills.includes(s) ? 'checked' : ''}><span>${esc(s)}</span></label>`).join('')}</div></fieldset>
    <div class="field full"><label for="name">First name (optional)</label><input id="name" name="name" maxlength="60" autocomplete="given-name" value="${esc(p.name)}"></div>
    <div class="full"><button type="submit">${first ? 'Show my matches →' : 'Save profile'}</button></div></form></div>`;
}

/* ---------- Pages ---------- */
function home() {
  const p = state.profile;
  if (!p) return intro('Find your next step.', 'Four quick choices and your skills. Akari then shows internships, jobs and scholarships you can actually apply for.') + profileForm(true);
  const active = state.tracked.filter(t => !['Offer', 'Closed'].includes(t.stage));
  const dates = active.flatMap(t => [t.stage === 'Saved' && t.deadline ? { t, date: t.deadline, what: 'Deadline' } : null, t.nextDate ? { t, date: t.nextDate, what: t.next || 'Next step' } : null]).filter(x => x && x.date >= today()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  const early = ['1st year', '2nd year'].includes(p.year);
  return `<section class="hero"><div><span class="eyebrow">A BRIGHTER FUTURE STARTS HERE</span><h1>Good to see you${p.name ? ', ' + esc(p.name) : ''}.</h1><p>${early ? 'You have time. Try different fields, build one or two skills, and look for short internships open to your year.' : 'Keep a short list of roles, apply before the deadlines, and note your next step for each one.'}</p><button class="orange" data-do="go" data-id="explore">Explore opportunities →</button></div><div class="heroArt" aria-hidden="true">✳</div></section>
  <div class="stats"><div class="stat"><small>Matches for you</small><b>${picks().length}</b></div><div class="stat"><small>Saved</small><b>${state.tracked.filter(t => t.stage === 'Saved').length}</b></div><div class="stat"><small>In progress</small><b>${state.tracked.filter(t => ['Applied', 'Interview'].includes(t.stage)).length}</b></div></div>
  <section class="section"><div class="sectionhead"><h2>Coming up</h2><a href="#tracker">My tracker →</a></div><div class="panel">${dates.map(x => `<div class="listrow"><div class="grow"><b>${esc(x.what)}: ${esc(x.t.title)}</b><p>${esc(x.t.org)} · ${fmt(x.date)}</p></div>${deadlinePill(x.date).replace('Closes today', 'Today')}<button class="outline small" data-do="editItem" data-id="${esc(x.t.key)}">Open</button></div>`).join('') || '<p>Save a role to see its deadline here.</p>'}</div></section>
  <section class="section"><div class="sectionhead"><h2>Picked for you</h2><a href="#explore">See everything →</a></div>${cards(picks().slice(0, 3), 'No close matches right now. <a href="#explore">Browse everything</a> or <a href="#profile">adjust your profile</a>.')}</section>
  ${gapPanel()}
  <section class="section"><div class="sectionhead"><h2>Guides for you</h2><a href="#guidance">All guides →</a></div><div class="grid">${sortedGuides().slice(0, 3).map(guideCard).join('')}</div></section>`;
}
function explore() {
  const locs = [...new Set(open().flatMap(o => list(o.location)))].sort();
  return intro('Explore opportunities', 'Best matches come first. Roles past their deadline are hidden.') +
    `<div class="filters"><input id="q" type="search" placeholder="Search roles or skills" aria-label="Search opportunities" value="${esc(filters.q)}"><select id="type" aria-label="Type"><option value="">All types</option>${options(D.types, filters.type)}</select><select id="loc" aria-label="Location"><option value="">All locations</option>${options(locs, filters.loc)}</select><select id="sort" aria-label="Sort"><option value="match">Best match</option><option value="deadline" ${filters.sort === 'deadline' ? 'selected' : ''}>Deadline</option></select></div>
    ${state.profile ? `<label class="checkline"><input type="checkbox" id="elig" ${filters.elig ? 'checked' : ''}> Only show roles open to my year (${esc(state.profile.year)})</label>` : '<p><a href="#home"><b>Set up your profile</b></a> to see how well each role fits you.</p>'}
    <small id="count" role="status"></small><div id="results" style="margin-top:12px"></div>`;
}
function showResults() {
  const words = filters.q.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const arr = ranked().filter(o => {
    const text = [o.title, o.org, o.type, o.field, o.location, o.mode, o.description, ...o.skills].join(' ').toLowerCase();
    return (!filters.type || o.type === filters.type) && (!filters.loc || list(o.location).includes(filters.loc)) && (!filters.elig || eligible(o)) && words.every(w => text.includes(w));
  });
  if (filters.sort === 'deadline') arr.sort((a, b) => (a.deadline || '9').localeCompare(b.deadline || '9'));
  $('#count').textContent = `${arr.length} ${arr.length === 1 ? 'opportunity' : 'opportunities'}`;
  $('#results').innerHTML = cards(arr, 'Nothing matches. Try fewer words or filters.');
}
const STAGES = ['Saved', 'Applied', 'Interview', 'Offer', 'Closed'];
function tracker() {
  const closed = t => t.stage === 'Closed';
  const items = state.tracked.filter(t => tab === 'closed' ? closed(t) : !closed(t)).sort((a, b) => (a.nextDate || a.deadline || '9').localeCompare(b.nextDate || b.deadline || '9'));
  const n = state.tracked.filter(closed).length;
  return intro('My tracker', 'Every role you are considering, including ones you found somewhere else.') +
    `<div class="tabs"><button class="secondary ${tab === 'active' ? 'active' : ''}" data-do="tab" data-id="active">Active (${state.tracked.length - n})</button><button class="secondary ${tab === 'closed' ? 'active' : ''}" data-do="tab" data-id="closed">Closed (${n})</button><button class="outline" data-do="editItem" data-id="">+ Add a role</button></div>` +
    (items.length ? `<div class="panel">${items.map(t => `<div class="listrow"><div class="grow"><b>${esc(t.title)}</b><p>${esc(t.org)}${t.deadline ? ' · Deadline ' + fmt(t.deadline) : ''}${t.next || t.nextDate ? `<br>Next: ${esc(t.next || 'follow up')}${t.nextDate ? ', ' + fmt(t.nextDate) : ''}` : ''}</p></div>${t.stage === 'Saved' ? deadlinePill(t.deadline) : ''}<div class="rowacts"><select data-stage="${esc(t.key)}" aria-label="Stage for ${esc(t.title)}">${options(STAGES, t.stage)}</select><button class="outline small" data-do="editItem" data-id="${esc(t.key)}">Notes and dates</button></div></div>`).join('')}</div>`
      : empty(tab === 'closed' ? 'Nothing closed yet.' : 'Nothing here yet. <a href="#explore">Explore opportunities</a> or add a role you found elsewhere.'));
}
const guidance = () => intro('Career guidance', 'Short, practical steps for where you are now.') + gapPanel() +
  `<section class="section"><div class="panel"><h3>Your progress</h3><p>${state.completed.length} of ${D.guides.length} guides completed</p><div class="progress"><span style="width:${state.completed.length / D.guides.length * 100}%"></span></div></div><div class="grid">${sortedGuides().map(guideCard).join('')}</div></section>`;
const profilePage = () => intro('My profile', 'Akari uses only these answers to rank opportunities.') + profileForm(false) +
  `<div class="panel"><h3>Your data</h3><p>${user ? `Signed in as ${esc(user.email)}. Your profile, tracker and guide progress are saved to your account.` : 'Your data is saved only in this browser.' + (sb ? ' Sign in to use it on your other devices.' : '')}</p><div class="rowacts">${user ? '<button class="outline small" data-do="signOut">Sign out</button><button class="danger small" data-do="deleteAsk">Delete my account</button>' : `${sb ? '<button class="small" data-do="signIn">Sign in with Google</button>' : ''}<button class="danger small" data-do="deleteAsk">Erase my data</button>`}</div></div>`;
function privacy() {
  const who = C.operatorName ? esc(C.operatorName) : 'the Akari team', mail = C.contactEmail ? `<a href="mailto:${esc(C.contactEmail)}">${esc(C.contactEmail)}</a>` : 'the Akari team';
  return `<div class="prose">${intro('Privacy', `Akari is run by ${who}.`)}
  <h2>What we store</h2><ul><li>Your profile answers: year, goal, field, location, skills and, if you give it, your first name.</li><li>The roles you track, with your notes and dates, and the guides you finish.</li><li>If you sign in with Google: your email address and the basic account details Google sends, such as your name and picture link.</li></ul>
  <h2>Why</h2><p>To rank opportunities for you, keep your tracker, and let you use it on more than one device. Akari does not collect CVs or send your details to employers. When you apply, you do it on the employer's own site, under their privacy terms.</p>
  <h2>Where it is kept</h2><p>If you don't sign in, your profile and tracker stay in your browser. If you sign in, they are stored in our database at Supabase, where the people who run Akari can access them to maintain the service. The site is hosted by Vercel, and also loads files from Google Fonts and jsDelivr. These services receive technical data such as your IP address, and may process data outside your country.</p>
  <h2>Your choices</h2><p>You can change your answers at any time, and delete your account and its data from <a href="#profile">My profile</a>. To ask for a copy or raise a concern, contact ${mail}.</p></div>`;
}

/* ---------- Dialogs ---------- */
function modal(title, html) {
  $('#modal').innerHTML = `<div class="modalhead"><h2 id="modalTitle">${esc(title)}</h2><button class="close" aria-label="Close" data-do="close">×</button></div>${html}`;
  if (!$('#modal').open) $('#modal').showModal();
}
function details(id) {
  const o = find(id);
  if (!o) return;
  const t = trackedFor(id), url = safeUrl(o.apply_url);
  const facts = [['Type', [o.type, o.mode].filter(Boolean).join(', ')], ['Deadline', o.deadline ? fmt(o.deadline) : 'No fixed deadline'], ['Open to', o.years.length ? o.years.map(yearName).join(', ') : 'All years'], ['Pay', o.pay], ['Duration', o.duration], ['Language', o.language], ['Visa', o.visa], ['Skills', o.skills.join(', ')], ['Last checked', o.checked_on ? fmt(o.checked_on) : '']].filter(f => f[1]);
  modal(o.title, `<p>${esc(o.org)} · ${esc(o.location)}</p>${whyList(o)}<p>${esc(o.description)}</p><dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl><div class="cardactions"><button class="outline" data-do="toggleSaveModal" data-id="${o.id}">${t ? 'Remove from tracker' : 'Save to tracker'}</button>${url ? `<a class="button" href="${esc(url)}" target="_blank" rel="noopener" data-do="applied" data-id="${o.id}">Apply on their site ↗</a>` : ''}</div>${live ? '' : '<p><small>Sample listing. There is nothing to apply to.</small></p>'}`);
}
function editItem(key) {
  const t = state.tracked.find(x => x.key === key) || { key: '', title: '', org: '', url: '', deadline: '', stage: 'Saved', next: '', nextDate: '', notes: '' };
  const f = (label, name, type = 'text', extra = '') => `<div class="field"><label for="i_${name}">${label}</label><input id="i_${name}" name="${name}" type="${type}" value="${esc(t[name])}" ${extra}></div>`;
  modal(key ? t.title : 'Add a role', `<form id="itemForm" class="formgrid" data-key="${esc(t.key)}" style="margin-top:16px">${f('Role', 'title', 'text', 'required maxlength="150"')}${f('Organisation', 'org', 'text', 'required maxlength="150"')}${f('Deadline', 'deadline', 'date')}<div class="field"><label for="i_stage">Stage</label><select id="i_stage" name="stage">${options(STAGES, t.stage)}</select></div>${f('Next step', 'next', 'text', 'maxlength="150" placeholder="e.g. Send CV"')}${f('Next step date', 'nextDate', 'date')}<div class="full">${f('Link', 'url', 'url', 'placeholder="https://"')}</div><div class="field full"><label for="i_notes">Notes</label><textarea id="i_notes" name="notes" rows="4" maxlength="4000">${esc(t.notes)}</textarea></div><div class="full rowacts"><button type="submit">Save</button>${key ? `${t.deadline || t.nextDate ? `<button type="button" class="outline" data-do="calendar" data-id="${esc(key)}">Add dates to calendar</button>` : ''}${safeUrl(t.url) ? `<a class="linkbtn" href="${esc(t.url)}" target="_blank" rel="noopener">Open link ↗</a>` : ''}<button type="button" class="danger" data-do="removeItem" data-id="${esc(key)}">Remove</button>` : ''}</div></form>`);
}
function calendar(key) {
  const t = state.tracked.find(x => x.key === key);
  const text = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
  const event = (date, title, id) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + 1); return ['BEGIN:VEVENT', `UID:${key}-${id}@akari`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${iso(d).replace(/-/g, '')}`, `SUMMARY:${text(title)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(title)}`, 'TRIGGER:-P2D', 'END:VALARM', 'END:VEVENT']; };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Akari//EN', ...(t.deadline ? event(t.deadline, `Deadline: ${t.title}, ${t.org}`, 'deadline') : []), ...(t.nextDate ? event(t.nextDate, `${t.next || 'Next step'}: ${t.title}, ${t.org}`, 'next') : []), 'END:VCALENDAR'];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' }));
  a.download = 'akari.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function track(o, stage) {
  const t = trackedFor(o.id);
  if (t) t.stage = stage;
  else state.tracked.push({ key: 'o' + o.id, title: o.title, org: o.org, url: o.apply_url || '', deadline: o.deadline || '', stage, next: '', nextDate: '', notes: '' });
  save();
}
function toggleSave(id) {
  const t = trackedFor(id), o = find(id);
  if (t && (t.stage !== 'Saved' || t.notes || t.next || t.nextDate)) { toast('This role has progress or notes. Remove it from My tracker instead.'); return; }
  if (t) { state.tracked = state.tracked.filter(x => x !== t); save(); } else track(o, 'Saved');
  refresh();
  toast(t ? 'Removed from your tracker.' : 'Saved to your tracker.');
}

/* ---------- Actions: every button names one of these in data-do ---------- */
const actions = {
  go: id => { location.hash = id; },
  close: () => $('#modal').close(),
  details,
  toggleSave,
  toggleSaveModal: id => { toggleSave(id); details(id); },
  applied: id => setTimeout(() => modal('Did you apply?', `<p>${esc(find(id).title)} opened in a new tab. Record it here so you can follow it up.</p><div class="cardactions"><button class="outline" data-do="markSaved" data-id="${id}">Not yet, save it</button><button data-do="markApplied" data-id="${id}">Yes, I applied</button></div>`), 0),
  markApplied: id => { track(find(id), 'Applied'); $('#modal').close(); refresh(); toast('Marked as applied.'); },
  markSaved: id => { if (!trackedFor(id)) track(find(id), 'Saved'); $('#modal').close(); refresh(); toast('Saved to your tracker.'); },
  tab: id => { tab = id; render(); },
  editItem,
  calendar,
  removeItem: key => { state.tracked = state.tracked.filter(t => t.key !== key); save(); $('#modal').close(); refresh(); toast('Removed.'); },
  addSkill: s => { state.profile.skills.push(s); save(); refresh(); toast(`${s} added to your profile.`); },
  guide: id => { const g = D.guides.find(x => x.id === id); modal(g.title, `<p>${g.desc}</p><ol>${g.steps.map(s => `<li style="margin:12px 0;line-height:1.6">${s}</li>`).join('')}</ol><button data-do="finishGuide" data-id="${id}">${state.completed.includes(id) ? 'Done ✓' : 'Mark as completed'}</button>`); },
  finishGuide: id => { if (!state.completed.includes(id)) state.completed.push(id); save(); $('#modal').close(); refresh(); },
  retry: async () => { listingsState = 'loading'; render(); await loadListings(); render(); },
  signIn: async () => {
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
    if (error) toast('Sign-in failed: ' + error.message);
  },
  signOut: async () => {
    if (state.dirty && !(await push())) return;
    await sb.auth.signOut({ scope: 'local' });
    wipe(); render(); toast('Signed out.');
  },
  deleteAsk: () => modal(user ? 'Delete your account?' : 'Erase your data?', `<p>This permanently removes your profile, tracker and notes${user ? ' from every device' : ' from this browser'}. It cannot be undone.</p><div class="cardactions"><button class="outline" data-do="close">Keep it</button><button class="danger" data-do="deleteYes">${user ? 'Delete my account' : 'Erase my data'}</button></div>`),
  deleteYes: async () => {
    if (user) {
      clearTimeout(pushTimer);
      const { error } = await sb.rpc('delete_me');
      if (error) { toast("Couldn't delete your account. Please try again or contact us."); return; }
      await sb.auth.signOut({ scope: 'local' });
    }
    wipe(); $('#modal').close(); location.hash = 'home'; render(); toast('Your data has been deleted.');
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) actions[b.dataset.do](b.dataset.id); });
document.addEventListener('change', e => {
  const key = e.target.dataset.stage;
  if (key) { state.tracked.find(t => t.key === key).stage = e.target.value; save(); render(); toast('Stage updated.'); }
});
document.addEventListener('submit', e => {
  const data = new FormData(e.target);
  if (e.target.id === 'profileForm') {
    e.preventDefault();
    const first = !state.profile;
    state.profile = { ...Object.fromEntries(data), name: data.get('name').trim(), skills: data.getAll('skills') };
    save(); render(); window.scrollTo(0, 0); toast(first ? 'Here are your matches.' : 'Profile saved.');
  }
  if (e.target.id === 'itemForm') {
    e.preventDefault();
    const key = e.target.dataset.key, v = Object.fromEntries(data);
    v.title = v.title.trim(); v.org = v.org.trim();
    if (!v.title || !v.org) { toast('Add a role and an organisation.'); return; }
    const t = state.tracked.find(x => x.key === key);
    if (t) Object.assign(t, v); else state.tracked.push({ key: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ...v });
    save(); $('#modal').close(); refresh(); toast('Saved.');
  }
});

/* ---------- Drawing the page ---------- */
const NAV = [['home', '⌂', 'Home', home], ['explore', '⌕', 'Explore', explore], ['tracker', '▣', 'My tracker', tracker], ['guidance', '♧', 'Career guidance', guidance], ['profile', '○', 'My profile', profilePage]];
const pageId = () => { const p = location.hash.slice(1); return p === 'privacy' || NAV.some(n => n[0] === p) ? p : 'home'; };
function render() {
  const page = pageId(), item = NAV.find(n => n[0] === page), name = state.profile?.name || '';
  $('#nav').innerHTML = NAV.map(([k, i, t]) => `<a href="#${k}" ${k === page ? 'class="active" aria-current="page"' : ''}><span class="navicon" aria-hidden="true">${i}</span>${t}</a>`).join('');
  $('#crumb').textContent = item ? item[2] : 'Privacy';
  const initials = (name || user?.email || '✳').slice(0, 1).toUpperCase();
  $('#avatar').textContent = initials;
  $('#account').innerHTML = `<span class="avatar">${esc(initials)}</span><div><b>${esc(name || 'Welcome')}</b><small>${user ? 'Signed in' : 'Saved on this device'}</small></div>`;
  $('#headerAuth').innerHTML = sb && !user ? '<button class="outline small" data-do="signIn">Sign in</button>' : '';
  $('#notice').innerHTML = live ? '' : '<div class="notice">Preview: these listings are invented examples.</div>';
  $('#footlinks').innerHTML = `<a href="#privacy">Privacy</a>${C.contactEmail ? `<a href="mailto:${esc(C.contactEmail)}?subject=Akari%20feedback">Send feedback</a>` : ''}`;
  const needsListings = ['home', 'explore'].includes(page) && !(page === 'home' && !state.profile);
  if (needsListings && listingsState !== 'ready') $('#app').innerHTML = listingsState === 'loading' ? '<p>Loading opportunities…</p>' : empty("Couldn't load opportunities. <button class=\"small\" data-do=\"retry\">Try again</button>");
  else { $('#app').innerHTML = item ? item[3]() : privacy(); if (page === 'explore') wireExplore(); }
}
function wireExplore() {
  ['q', 'type', 'loc', 'sort'].forEach(k => $('#' + k).addEventListener(k === 'q' ? 'input' : 'change', e => { filters[k] = e.target.value; showResults(); }));
  $('#elig')?.addEventListener('change', e => { filters.elig = e.target.checked; showResults(); });
  if (filters.loc && $('#loc').value !== filters.loc) filters.loc = '';
  showResults();
}
const refresh = () => pageId() === 'explore' && $('#results') ? showResults() : render();
let toastTimer;
function toast(t) { $('#toast').textContent = t; $('#toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3500); }
function menu(openIt) { $('#sidebar').classList.toggle('open', openIt); $('#scrim').hidden = !openIt; $('#menu').setAttribute('aria-expanded', openIt); }
$('#menu').onclick = () => menu(true);
$('#scrim').onclick = () => menu(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
window.addEventListener('hashchange', () => { menu(false); if ($('#modal').open) $('#modal').close(); render(); window.scrollTo(0, 0); });

/* ---------- Start ---------- */
async function start() {
  const params = new URLSearchParams(location.search);
  const problem = params.get('error_description');
  render();
  if (sb) {
    sb.auth.onAuthStateChange((event, session) => {
      const next = session?.user || null;
      if (next?.id === user?.id) return;
      // Supabase asks that no other Supabase call is made directly inside this callback.
      setTimeout(async () => {
        if (!next) { if (event === 'SIGNED_OUT') { wipe(); render(); } return; }
        user = next; cloudReady = false; render();
        await pull(); render();
      }, 0);
    });
  }
  await loadListings();
  render();
  if (problem) { history.replaceState(null, '', location.pathname); toast('Sign-in failed: ' + problem); }
}
// Pick up changes made on another device when the student returns to this tab.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'hidden') { if (user) push(); return; }
  if (!user || !cloudReady || state.dirty) return;
  const before = JSON.stringify(state);
  await pull();
  if (JSON.stringify(state) !== before && pageId() !== 'profile' && !$('#modal').open) render();
});
start();
