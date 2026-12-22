/* FRAME interface: routing, pages, animations */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HUE = { Action: 22, Crime: 350, 'Sci-Fi': 190, Drama: 42, Thriller: 265, Animation: 140, Horror: 2, Comedy: 58, Romance: 322 };
const hue = m => (HUE[m.genre] ?? (m.genre.length * 47) % 360) + (m.id * 13 % 30) - 15;
const poster = m => `<div class="poster" style="--h:${hue(m)}"><em>${m.year}</em><strong>${esc(m.title)}</strong></div>`;
const scoreHTML = s => s.n ? `<span class="score">★ ${s.avg.toFixed(1)} <small style="color:var(--mute);font-weight:500">(${s.n})</small></span>` : `<span class="score none">Not rated</span>`;
const card = m => `<a class="card" href="#/movie/${m.id}" data-cursor><div class="tilt">${poster(m)}</div><div class="meta"><div>${esc(m.title)}<small>${m.year}, ${esc(m.genre)}</small></div>${scoreHTML(DB.stats(m.id))}</div></a>`;
const emptyBox = (t, p) => `<div class="empty"><b>${t}</b>${p}</div>`;
const view = $('#view');
let toastT;
function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
const topRated = () => DB.movies().map(m => ({ m, ...DB.stats(m.id) })).filter(x => x.n).sort((a, b) => b.avg - a.avg || b.n - a.n);
const fieldMsg = (id, text, ok) => { const e = $('#' + id); if (e) { e.className = 'msg' + (ok ? ' ok' : ''); e.textContent = text; e.hidden = !text; } };
const state = { q: '', genre: 'All', sort: 'top', tab: 'overview', edit: null, pick: 0 };

/* ---------- navigation ---------- */
function drawNav() {
  const u = DB.me(), h = location.hash || '#/', on = p => h.startsWith(p) ? ' class="on"' : '';
  $('#links').innerHTML = `<a href="#/"${h === '#/' ? ' class="on"' : ''}>Home</a><a href="#/browse"${on('#/browse')}>Browse</a>` +
    (u ? `<a href="#/foryou"${on('#/foryou')}>For you</a><a href="#/profile"${on("#/profile")}>Profile</a>` : '') +
    (u?.role === 'admin' ? `<a href="#/admin"${on('#/admin')}>Admin</a>` : '') +
    (u ? `<a href="#/" class="btn ghost sm" id="out"><span>Sign out</span></a>` : `<a href="#/login"${on('#/login')}>Sign in</a><a href="#/signup" class="btn sm"><span>Join free</span></a>`);
  $('#out')?.addEventListener('click', () => { DB.logout(); toast('Signed out.'); setTimeout(() => { drawNav(); render(); }, 0); });
}
function setMenuOpen(open) {
  $('#links').classList.toggle('open', open);
  $('#burger').textContent = open ? '×' : '+';
  $('#burger').setAttribute('aria-expanded', String(open));
  $('#burger').setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
$('#burger').onclick = () => setMenuOpen(!$('#links').classList.contains('open'));
$('#links').addEventListener('click', e => { if (e.target.closest('a')) setMenuOpen(false); });
addEventListener('keydown', e => { if (e.key === 'Escape') setMenuOpen(false); });
addEventListener('scroll', () => $('#nav').classList.toggle('solid', scrollY > 40), { passive: true });

let busy = false;
function transition() {
  if (busy) return; busy = true;
  const w = $('#wipe'); w.className = 'wipe in';
  setTimeout(() => { render(); scrollTo(0, 0); w.className = 'wipe out'; setTimeout(() => { w.className = 'wipe'; busy = false; }, 560); }, 460);
}
addEventListener('hashchange', () => {
  setMenuOpen(false);
  matchMedia('(prefers-reduced-motion:reduce)').matches ? (render(), scrollTo(0, 0)) : transition();
});

/* ---------- pages ---------- */
function pageHome() {
  const ms = DB.movies(), rs = DB.ratings(), top = topRated(), u = DB.me();
  const avg = rs.length ? rs.reduce((a, r) => a + r.s, 0) / rs.length : 0;
  const names = (top.length ? top : ms.map(m => ({ m }))).slice(0, 10).map(x => esc(x.m.title));
  const strip = names.map(n => `<span>${n}</span><span>★</span>`).join('');
  return `<section class="hero"><div class="wrap">
  <h1><span class="ln"><span>Rate</span></span><span class="ln o"><span>what you</span></span><span class="ln v"><span>watch.</span></span></h1>
  <div class="hero-row"><p>Score every film from 1 to 5, see how everyone else rated it, and get picks built from your own taste.</p>
  <div class="hero-cta"><a class="btn" href="#/browse" data-cursor><span>Browse movies</span></a>${u ? `<a class="btn ghost" href="#/foryou" data-cursor><span>See my picks</span></a>` : `<a class="btn ghost" href="#/signup" data-cursor><span>Create account</span></a>`}</div></div></div>
  <div class="marq"><div>${strip}${strip}${strip}${strip}</div></div></section>
  <section class="wrap"><div class="stats">
   <div class="stat"><b class="count" data-to="${ms.length}">0</b><span>Movies in the catalogue</span></div>
   <div class="stat"><b class="count" data-to="${rs.length}">0</b><span>Ratings saved</span></div>
   <div class="stat"><b class="count" data-to="${DB.users().length}">0</b><span>Members</span></div>
   <div class="stat"><b class="count" data-to="${avg.toFixed(1)}" data-dec="1">0</b><span>Average score out of 5</span></div></div></section>
  <section class="sec"><div class="wrap"><div class="sec-head"><h2><span class="rv"><span>Top rated</span></span></h2><p>The highest averages right now, calculated live from every saved rating.</p></div>
  <div class="rail">${top.slice(0, 10).map(x => card(x.m)).join('') || emptyBox('No ratings yet', 'Be the first to rate a movie.')}</div></div></section>
  <section class="sec" style="padding-top:0"><div class="wrap"><div class="sec-head"><h2><span class="rv"><span>Genre leaders</span></span></h2><p>The best-averaged movie in each genre. Genres with no ratings stay empty instead of showing a zero.</p></div>
  ${DB.genreLeaders().map(g => g.best ? `<a class="leader" href="#/movie/${g.best.movie.id}" data-cursor><b>${esc(g.genre)}</b><div>${esc(g.best.movie.title)}<small>${g.best.movie.year}, ${g.best.n} rating${g.best.n > 1 ? 's' : ''}</small></div><span class="score">★ ${g.best.avg.toFixed(1)}</span></a>` : `<div class="leader"><b>${esc(g.genre)}</b><div>No rated movies yet</div><span class="score none">n/a</span></div>`).join('')}</div></section>
  <div class="marq rev"><div>${'<span>Sign up</span><span>Rate</span><span>Discover</span><span>Repeat</span>'.repeat(10)}</div></div>`;
}

function browseGrid() {
  let l = DB.movies().filter(m => (state.genre === 'All' || m.genre === state.genre) && m.title.toLowerCase().includes(state.q.trim().toLowerCase()));
  const st = Object.fromEntries(l.map(m => [m.id, DB.stats(m.id)]));
  l.sort({ top: (a, b) => (st[b.id].avg ?? -1) - (st[a.id].avg ?? -1), new: (a, b) => b.year - a.year, az: (a, b) => a.title.localeCompare(b.title), most: (a, b) => st[b.id].n - st[a.id].n }[state.sort]);
  $('#count').textContent = `${l.length} movie${l.length === 1 ? '' : 's'}`;
  $('#grid').innerHTML = l.length ? l.map(card).join('') : (DB.movies().length ? emptyBox('No matches', 'Try another title or choose a different genre.') : emptyBox('Catalogue is empty', 'An admin needs to add movies first.'));
  bindCards();
}
function pageBrowse() {
  setTimeout(() => {
    $('#q').oninput = e => { state.q = e.target.value; browseGrid(); };
    $('#sort').onchange = e => { state.sort = e.target.value; browseGrid(); };
    $('#chips').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; state.genre = c.dataset.g; $$('.chip').forEach(x => x.classList.toggle('on', x === c)); browseGrid(); };
    browseGrid();
  });
  return `<section class="page"><div class="wrap"><h1>Browse</h1>
  <div class="bar"><input class="field" id="q" type="search" placeholder="Search by title" aria-label="Search by title" value="${esc(state.q)}">
  <select class="field" id="sort" aria-label="Sort"><option value="top">Top rated</option><option value="new">Newest</option><option value="most">Most rated</option><option value="az">A to Z</option></select><span id="count" style="color:var(--mute)"></span></div>
  <div class="chips" id="chips">${['All', ...DB.genres()].map(g => `<button class="chip${g === state.genre ? ' on' : ''}" data-g="${esc(g)}">${esc(g)}</button>`).join('')}</div>
  <div class="grid" id="grid"></div></div></section>`;
}

function pageMovie(id) {
  const m = DB.movie(id);
  if (!m) return `<section class="page"><div class="wrap">${emptyBox('Movie not found', 'No movie has that ID. <a href="#/browse" style="color:var(--volt)">Back to browse</a>')}</div></section>`;
  const s = DB.stats(m.id), u = DB.me(), mine = u && DB.rating(u.id, m.id), max = Math.max(1, ...s.dist);
  state.pick = mine ? mine.s : 0;
  const revs = DB.ratings().filter(r => r.m === m.id).sort((a, b) => b.d.localeCompare(a.d));
  const form = u ? `<div class="panel"><h3>${mine ? 'Update your rating' : 'Rate this movie'}</h3><div class="stars" id="stars">${[1, 2, 3, 4, 5].map(n => `<button data-s="${n}" class="${n <= state.pick ? 'fill' : ''}" aria-label="${n} out of 5">${n}</button>`).join('')}</div>
    <textarea class="field" id="rev" maxlength="255" placeholder="Add a short review (optional)">${esc(mine?.r || '')}</textarea><div id="rmsg" class="msg" hidden></div>
    <div class="row"><button class="btn" id="save"><span>${mine ? 'Update rating' : 'Save rating'}</span></button>${mine ? '<button class="btn ghost" id="del"><span>Remove rating</span></button>' : ''}</div></div>`
    : `<div class="panel"><h3>Rate this movie</h3><p style="color:var(--mute);margin-bottom:16px">Sign in to score this movie from 1 to 5.</p><a class="btn" href="#/login"><span>Sign in</span></a></div>`;
  setTimeout(() => {
    $$('.dist u').forEach(e => e.style.width = e.dataset.w + '%');
    $$('#stars button').forEach(b => { b.onclick = () => { state.pick = +b.dataset.s; $$('#stars button').forEach(x => { x.classList.toggle('fill', +x.dataset.s <= state.pick); x.classList.remove('pop'); }); b.classList.add('pop'); }; });
    $('#save') && ($('#save').onclick = () => {
      const r = DB.rate(u.id, m.id, state.pick || NaN, $('#rev').value);
      if (!r.ok) return fieldMsg('rmsg', r.error);
      toast(r.updated ? 'Rating updated.' : 'Rating saved.'); render(true);
    });
    $('#del') && ($('#del').onclick = () => { DB.removeRating(u.id, m.id); toast('Rating removed.'); render(true); });
  });
  return `<section class="page"><div class="wrap"><div class="detail"><div>${poster(m)}</div><div>
  <span class="badge">${esc(m.genre)}</span> <span class="badge">${m.year}</span><h1>${esc(m.title)}</h1><p style="font-size:19px;color:#d6d6dc;max-width:560px">${esc(m.desc)}</p>
  <div class="big"><b>${s.n ? s.avg.toFixed(1) : '--'}</b><span>${s.n ? `average from ${s.n} rating${s.n > 1 ? 's' : ''}` : 'Not rated yet'}</span></div>
  <div class="dist">${s.dist.map((c, i) => `<div><span>${i + 1}</span><i><u data-w="${c / max * 100}"></u></i><span>${c}</span></div>`).join('')}</div>
  ${form}<div class="panel"><h3>Ratings</h3>${revs.length ? revs.map(r => { const w = DB.user(r.u); return `<div class="review"><div class="avatar">${esc((w?.name || '?')[0])}</div><div><b>${esc(w?.name || 'Deleted user')}</b><p>${r.r ? esc(r.r) : '<span style="color:var(--mute)">No written review.</span>'}</p></div><span class="score">★ ${r.s}</span></div>`; }).join('') : '<p style="color:var(--mute)">No ratings yet.</p>'}</div>
  </div></div></div></section>`;
}

function recList(list, withScore) { return list.length ? `<div class="grid">${list.map(x => card(x.movie)).join('')}</div>` : ''; }
function pageForYou() {
  const u = DB.me();
  if (!u) return authGate('Sign in to see picks built from your own ratings.');
  if (!DB.userRatings(u.id).length) return `<section class="page"><div class="wrap"><h1>For you</h1>${emptyBox('Rate a few movies first', 'Picks need your ratings to work. <a href="#/browse" style="color:var(--volt)">Browse the catalogue</a>')}</div></section>`;
  const g = DB.recommendByGenre(u.id), s = DB.recommendBySimilar(u.id);
  return `<section class="page"><div class="wrap"><h1>For you</h1>
  <div class="reco"><h2>More ${esc(g.fav.genre)}</h2><p>${esc(g.fav.genre)} is your highest-scoring genre: you average ${g.fav.avg.toFixed(1)} across ${g.fav.n} rating${g.fav.n > 1 ? 's' : ''}. These are the best-averaged movies in it that you have not rated, up to five.</p>
  ${g.list.length ? `<div class="grid">${g.list.map(x => card(x.movie)).join('')}</div>` : emptyBox('Nothing left to suggest', `You have rated every ${esc(g.fav.genre)} movie that has ratings from others.`)}</div>
  <div class="reco"><h2>${s.sim ? `Because of ${esc(s.sim.user.name)}` : 'Taste match'}</h2>
  ${s.sim ? `<p>${esc(s.sim.user.name)} is your closest match: across ${s.sim.shared} movie${s.sim.shared > 1 ? 's' : ''} you both rated, your scores differ by ${s.sim.total} in total. Here is what they gave 4 or 5 that you have not seen rated.</p>${s.list.length ? `<div class="grid">${s.list.map(x => card(x.movie)).join('')}</div>` : emptyBox('No new picks', `${esc(s.sim.user.name)} has no 4 or 5 star movies you have not rated.`)}`
  : `<p></p>${emptyBox('Not enough information', 'No other member has rated a movie you have rated, so there is no one to compare you with yet.')}`}</div></div></section>`;
}

function pageProfile() {
  const u = DB.me(); if (!u) return authGate('Sign in to view your profile.');
  const rs = DB.userRatings(u.id).sort((a, b) => b.d.localeCompare(a.d)), fav = DB.favouriteGenre(u.id);
  return `<section class="page"><div class="wrap"><h1>${esc(u.name)}</h1><div class="cards4"><div class="kpi"><b>${rs.length}</b><span>Movies rated</span></div>
  <div class="kpi"><b>${rs.length ? (rs.reduce((a, r) => a + r.s, 0) / rs.length).toFixed(1) : '--'}</b><span>Your average score</span></div><div class="kpi"><b style="font-size:46px;padding-top:12px">${fav ? esc(fav.genre) : '--'}</b><span>Favourite genre</span></div>
  <div class="kpi"><b style="font-size:46px;padding-top:12px">${esc(u.role)}</b><span>Account type, joined ${esc(u.joined)}</span></div></div>
  ${rs.length ? `<div class="grid">${rs.map(r => `<div>${card(DB.movie(r.m))}<div class="score" style="margin-top:6px">Your score ★ ${r.s}</div></div>`).join('')}</div>` : emptyBox('No ratings yet', '<a href="#/browse" style="color:var(--volt)">Find something to rate</a>')}</div></section>`;
}

function authGate(text) { return `<section class="page"><div class="wrap">${emptyBox('Members only', text + ' <a href="#/login" style="color:var(--volt)">Sign in</a>')}</div></section>`; }
function pageLogin() {
  setTimeout(() => { $('#f').onsubmit = e => { e.preventDefault(); const r = DB.login($('#em').value, $('#pw').value); if (!r.ok) return fieldMsg('fm', r.error); toast('Welcome back, ' + r.user.name + '.'); drawNav(); location.hash = r.user.role === 'admin' ? '#/admin' : '#/foryou'; }; });
  return `<section class="auth"><aside><b>Welcome back</b></aside><main><h1>Sign in</h1><form id="f" novalidate><div id="fm" class="msg" hidden></div>
  <div class="fg"><label for="em">Email</label><input class="field" id="em" type="email" autocomplete="email"></div>
  <div class="fg"><label for="pw">Password</label><input class="field" id="pw" type="password" autocomplete="current-password"></div>
  <button class="btn" type="submit"><span>Sign in</span></button></form>
  <p class="hint">New here? <a href="#/signup">Create an account</a>.<br>Demo accounts: admin@frame.local / admin123 (admin), sara@frame.local / demo123 (member).</p></main></section>`;
}
function pageSignup() {
  setTimeout(() => { $('#f').onsubmit = e => { e.preventDefault(); if ($('#pw').value !== $('#pw2').value) return fieldMsg('fm', 'Passwords do not match.'); const r = DB.signup($('#nm').value, $('#em').value, $('#pw').value); if (!r.ok) return fieldMsg('fm', r.error); toast('Account created. Welcome, ' + r.user.name + '.'); drawNav(); location.hash = '#/browse'; }; });
  return `<section class="auth"><aside><b>Join the ratings</b></aside><main><h1>Create account</h1><form id="f" novalidate><div id="fm" class="msg" hidden></div>
  <div class="fg"><label for="nm">Display name</label><input class="field" id="nm" maxlength="30" autocomplete="nickname"></div>
  <div class="fg"><label for="em">Email</label><input class="field" id="em" type="email" autocomplete="email"></div>
  <div class="fg"><label for="pw">Password (6+ characters)</label><input class="field" id="pw" type="password" autocomplete="new-password"></div>
  <div class="fg"><label for="pw2">Confirm password</label><input class="field" id="pw2" type="password" autocomplete="new-password"></div>
  <button class="btn" type="submit"><span>Create account</span></button></form><p class="hint">Already a member? <a href="#/login">Sign in</a>.</p></main></section>`;
}

/* ---------- admin ---------- */
function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 500); }
function pageAdmin() {
  const u = DB.me();
  if (!u) return authGate('Admins sign in to manage the catalogue.');
  if (u.role !== 'admin') return `<section class="page"><div class="wrap">${emptyBox('Admins only', 'Your account does not have access to this area.')}</div></section>`;
  const tabs = ['overview', 'movies', 'users', 'ratings', 'data'];
  const body = { overview: adminOverview, movies: adminMovies, users: adminUsers, ratings: adminRatings, data: adminData }[state.tab](u);
  setTimeout(() => {
    $$('.tab').forEach(t => t.onclick = () => { state.tab = t.dataset.t; state.edit = null; render(true); });
    adminBind(u);
  });
  return `<section class="page"><div class="wrap"><h1>Admin</h1><div class="tabs">${tabs.map(t => `<button class="tab${t === state.tab ? ' on' : ''}" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>${body}</div></section>`;
}
function adminOverview() {
  const rs = DB.ratings(), ms = DB.movies(), avg = rs.length ? (rs.reduce((a, r) => a + r.s, 0) / rs.length).toFixed(1) : '--';
  const byG = DB.genres().map(g => [g, rs.filter(r => DB.movie(r.m)?.genre === g).length]), mx = Math.max(1, ...byG.map(x => x[1]));
  const unrated = ms.filter(m => !DB.stats(m.id).n).length;
  return `<div class="cards4"><div class="kpi"><b>${ms.length}</b><span>Movies</span></div><div class="kpi"><b>${DB.users().length}</b><span>Users</span></div><div class="kpi"><b>${rs.length}</b><span>Ratings</span></div><div class="kpi"><b>${avg}</b><span>Average score</span></div><div class="kpi"><b>${unrated}</b><span>Movies with no ratings</span></div></div>
  <div class="panel"><h3>Ratings by genre</h3><div class="bars">${byG.map(([g, c]) => `<div><span>${esc(g)}</span><i><u style="width:${c / mx * 100}%"></u></i><span>${c}</span></div>`).join('')}</div></div>`;
}
function adminMovies() {
  const e = state.edit ? DB.movie(state.edit) : null;
  return `<div class="panel"><h3>${e ? 'Edit movie #' + e.id : 'Add a movie'}</h3><div id="mm" class="msg" hidden></div><div class="frm">
  <div class="fg"><label for="mt">Title</label><input class="field" id="mt" value="${esc(e?.title)}"></div>
  <div class="fg"><label for="mg">Genre</label><input class="field" id="mg" list="gl" value="${esc(e?.genre)}"><datalist id="gl">${DB.genres().map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>
  <div class="fg"><label for="my">Release year</label><input class="field" id="my" type="number" value="${esc(e?.year)}"></div>
  <div class="fg full"><label for="md">Description (255 characters max)</label><textarea class="field" id="md" maxlength="255" style="margin:0">${esc(e?.desc)}</textarea></div></div>
  <div class="row"><button class="btn" id="msave"><span>${e ? 'Save changes' : 'Add movie'}</span></button>${e ? '<button class="btn ghost" id="mcancel"><span>Cancel</span></button>' : ''}</div></div>
  <div class="scroll-x"><table class="tbl"><tr><th>ID</th><th>Title</th><th>Genre</th><th>Year</th><th>Average</th><th>Votes</th><th></th></tr>
  ${DB.movies().map(m => { const s = DB.stats(m.id); return `<tr><td>${m.id}</td><td>${esc(m.title)}</td><td>${esc(m.genre)}</td><td>${m.year}</td><td>${s.n ? s.avg.toFixed(2) : 'Not rated'}</td><td>${s.n}</td><td><div class="row"><button class="btn ghost sm" data-edit="${m.id}"><span>Edit</span></button><button class="btn danger sm" data-delm="${m.id}"><span>Delete</span></button></div></td></tr>`; }).join('')}</table></div>`;
}
function adminUsers(me) {
  return `<div class="scroll-x"><table class="tbl"><tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th><th>Ratings</th><th>Joined</th><th></th></tr>
  ${DB.users().map(u => `<tr><td>${u.id}</td><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td><span class="badge">${u.role}</span></td><td>${DB.userRatings(u.id).length}</td><td>${esc(u.joined)}</td><td>${u.id === me.id ? '<span style="color:var(--mute)">You</span>' : `<div class="row"><button class="btn ghost sm" data-role="${u.id}"><span>${u.role === 'admin' ? 'Make user' : 'Make admin'}</span></button><button class="btn danger sm" data-delu="${u.id}"><span>Delete</span></button></div>`}</td></tr>`).join('')}</table></div>`;
}
function adminRatings() {
  const rs = [...DB.ratings()].sort((a, b) => b.d.localeCompare(a.d));
  return rs.length ? `<div class="scroll-x"><table class="tbl"><tr><th>User</th><th>Movie</th><th>Score</th><th>Review</th><th>Date</th><th></th></tr>${rs.map(r => `<tr><td>${esc(DB.user(r.u)?.name)}</td><td>${esc(DB.movie(r.m)?.title)}</td><td>${r.s}</td><td>${esc(r.r)}</td><td>${esc(r.d)}</td><td><button class="btn danger sm" data-delr="${r.u}-${r.m}"><span>Remove</span></button></td></tr>`).join('')}</table></div>` : emptyBox('No ratings', 'Nothing to moderate yet.');
}
function adminData() {
  return `<div class="panel"><h3>Export for Microsoft Access</h3><p style="color:var(--mute);margin-bottom:16px;max-width:620px">The site keeps its records in this browser. Download each table as CSV, then use Access: External Data, New Data Source, From File, Text File, and import into the matching table. The database folder also holds a script that builds the .accdb with sample data.</p>
  <div class="row"><button class="btn" data-exp="Movies"><span>Movies.csv</span></button><button class="btn" data-exp="Users"><span>Users.csv</span></button><button class="btn" data-exp="Ratings"><span>Ratings.csv</span></button></div></div>
  <div class="panel"><h3>Reset demo data</h3><p style="color:var(--mute);margin-bottom:16px">Restores the original sample movies, users and ratings and signs you out.</p><button class="btn danger" id="reset"><span>Reset data</span></button></div>`;
}
function adminBind() {
  const ok = (r, msg) => { if (!r.ok) return fieldMsg('mm', r.error); toast(msg); state.edit = null; render(true); };
  $('#msave') && ($('#msave').onclick = () => { const f = { title: $('#mt').value, genre: $('#mg').value, year: $('#my').value, desc: $('#md').value }; state.edit ? ok(DB.updateMovie(state.edit, f), 'Movie updated.') : ok(DB.addMovie(f), 'Movie added.'); });
  $('#mcancel') && ($('#mcancel').onclick = () => { state.edit = null; render(true); });
  $$('[data-edit]').forEach(b => b.onclick = () => { state.edit = +b.dataset.edit; render(true); scrollTo({ top: 0 }); });
  $$('[data-delm]').forEach(b => b.onclick = () => { const m = DB.movie(+b.dataset.delm); if (confirm(`Delete "${m.title}" and all its ratings?`)) { DB.deleteMovie(m.id); toast('Movie deleted.'); render(true); } });
  $$('[data-role]').forEach(b => b.onclick = () => { const u = DB.user(+b.dataset.role); DB.setRole(u.id, u.role === 'admin' ? 'user' : 'admin'); toast('Role updated.'); render(true); });
  $$('[data-delu]').forEach(b => b.onclick = () => { const u = DB.user(+b.dataset.delu); if (confirm(`Delete ${u.name} and their ratings?`)) { DB.deleteUser(u.id); toast('User deleted.'); render(true); } });
  $$('[data-delr]').forEach(b => b.onclick = () => { const [a, c] = b.dataset.delr.split('-').map(Number); DB.removeRating(a, c); toast('Rating removed.'); render(true); });
  $$('[data-exp]').forEach(b => b.onclick = () => download(b.dataset.exp + '.csv', DB.csv(b.dataset.exp)));
  $('#reset') && ($('#reset').onclick = () => { if (confirm('Reset all data to the sample set?')) { DB.reset(); toast('Data reset.'); drawNav(); location.hash = '#/'; render(); } });
}

/* ---------- render + effects ---------- */
let loaded = false;
function render(keepScroll) {
  const y = scrollY, [, p, a] = (location.hash || '#/').split('/');
  const pages = { '': pageHome, browse: pageBrowse, movie: () => pageMovie(a), foryou: pageForYou, profile: pageProfile, login: pageLogin, signup: pageSignup, admin: pageAdmin };
  drawNav();
  view.innerHTML = (pages[p] || (() => `<section class="page"><div class="wrap">${emptyBox('Page not found', '<a href="#/" style="color:var(--volt)">Go home</a>')}</div></section>`))();
  view.className = '';
  bindCards(); reveal();
  if (loaded && !p) { document.body.classList.remove('ready'); requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready'))); }
  if (keepScroll === true) scrollTo(0, y);
}
function bindCards() {
  $$('[data-cursor]').forEach(e => { e.onpointerenter = () => $('#cursor').classList.add('big'); e.onpointerleave = () => $('#cursor').classList.remove('big'); });
  $$('.card .tilt').forEach(t => {
    t.onpointermove = e => { const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; t.style.transform = `rotateY(${x * 12}deg) rotateX(${-y * 12}deg) scale(1.03)`; };
    t.onpointerleave = () => t.style.transform = '';
  });
}
function reveal() {
  const io = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return; const e = en.target; io.unobserve(e);
    if (e.classList.contains('rv')) e.classList.add('in');
    if (e.classList.contains('count')) { const to = +e.dataset.to, dec = +e.dataset.dec || 0, t0 = performance.now(); const tick = t => { const k = Math.min(1, (t - t0) / 1400), v = to * (1 - Math.pow(1 - k, 4)); e.textContent = v.toFixed(dec); if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  }), { threshold: .3 });
  $$('.rv,.count', view).forEach(e => io.observe(e));
}
(function cursor() {
  const c = $('#cursor'); let x = 0, y = 0, cx = 0, cy = 0;
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  document.body.classList.add('has-cursor');
  addEventListener('pointermove', e => { x = cx = e.clientX; y = cy = e.clientY; c.classList.add('on'); }, { once: true });
  addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; });
  (function loop() { cx += (x - cx) * .2; cy += (y - cy) * .2; c.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); })();
})();
function boot() {
  render();
  const L = $('#loader'), first = !sessionStorage.getItem('frame_seen'), P = $('#pct');
  const finish = () => { loaded = true; L.classList.add('done'); document.body.classList.add('ready'); sessionStorage.setItem('frame_seen', 1); };
  if (!first) { loaded = true; L.style.display = 'none'; document.body.classList.add('ready'); return; }
  let n = 0; const t = setInterval(() => { n += Math.ceil(Math.random() * 9); if (n >= 100) { n = 100; clearInterval(t); setTimeout(finish, 250); } P.textContent = n; }, 60);
}
boot();
