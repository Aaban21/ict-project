/* FRAME data layer. Mirrors the Access tables: Movies, Users, Ratings.
   A browser cannot open an .accdb file directly, so records live in localStorage
   with the same columns; the admin panel exports them as CSV for Access import. */
const DB = (() => {
  const KEY = 'frame_db_v1', SES = 'frame_session_v1';
  let d;
  const clone = o => JSON.parse(JSON.stringify(o));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} };
  const hash = s => { let x = 5381; for (const c of 'frame:' + s + ':salt') x = (Math.imul(x, 33) ^ c.charCodeAt(0)) >>> 0; return x.toString(16).padStart(8, '0'); };
  const today = () => new Date().toISOString().slice(0, 10);
  const err = error => ({ ok: false, error });
  const nextId = a => a.reduce((m, x) => Math.max(m, x.id), 0) + 1;

  (function load() {
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!d || !d.movies) { d = clone(SEED); save(); }
  })();

  const movies = () => d.movies;
  const movie = id => d.movies.find(m => m.id === Number(id));
  const users = () => d.users;
  const user = id => d.users.find(u => u.id === Number(id));
  const ratings = () => d.ratings;
  const genres = () => [...new Set(d.movies.map(m => m.genre))].sort();
  const rating = (u, m) => d.ratings.find(r => r.u === u && r.m === m);
  const userRatings = u => d.ratings.filter(r => r.u === u);

  function stats(mid) {
    const rs = d.ratings.filter(r => r.m === mid), dist = [0, 0, 0, 0, 0];
    rs.forEach(r => dist[r.s - 1]++);
    const n = rs.length;
    return { n, avg: n ? rs.reduce((a, r) => a + r.s, 0) / n : null, dist };   // null = unrated, never 0
  }

  /* ---- sessions ---- */
  const me = () => { try { return user(Number(sessionStorage.getItem(SES))) || null; } catch (e) { return null; } };
  function signup(name, email, pw) {
    name = (name || '').trim(); email = (email || '').trim().toLowerCase();
    if (name.length < 2 || name.length > 30) return err('Display name must be 2 to 30 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err('Enter a valid email address.');
    if ((pw || '').length < 6) return err('Password must be at least 6 characters.');
    if (d.users.some(u => u.email === email)) return err('That email is already registered. Sign in instead.');
    const u = { id: nextId(d.users), name, email, pw: hash(pw), role: 'user', joined: today() };
    d.users.push(u); save(); sessionStorage.setItem(SES, u.id);
    return { ok: true, user: u };
  }
  function login(email, pw) {
    email = (email || '').trim().toLowerCase();
    if (!email || !pw) return err('Enter your email and password.');
    const u = d.users.find(x => x.email === email && x.pw === hash(pw));
    if (!u) return err('Email or password is incorrect.');
    sessionStorage.setItem(SES, u.id); return { ok: true, user: u };
  }
  const logout = () => sessionStorage.removeItem(SES);

  /* ---- ratings ---- */
  function rate(uid, mid, score, review) {
    score = Number(score); review = (review || '').trim();
    if (!user(uid)) return err('Unknown user.');
    if (!movie(mid)) return err('Unknown movie ID.');
    if (!Number.isInteger(score) || score < 1 || score > 5) return err('Rating must be a whole number from 1 to 5.');
    if (review.length > 255) return err('Review must be 255 characters or fewer.');
    const r = rating(uid, mid);
    if (r) { r.s = score; r.r = review; r.d = today(); }
    else d.ratings.push({ u: uid, m: mid, s: score, r: review, d: today() });
    save(); return { ok: true, updated: !!r };
  }
  function removeRating(uid, mid) { d.ratings = d.ratings.filter(r => !(r.u === uid && r.m === mid)); save(); }

  /* ---- movie operations (admin) ---- */
  function checkMovie(f, skipId) {
    const title = (f.title || '').trim(), genre = (f.genre || '').trim(), year = Number(f.year), desc = (f.desc || '').trim();
    if (!title) return err('Title is required.');
    if (!genre) return err('Genre is required.');
    if (!Number.isInteger(year) || year < 1888 || year > new Date().getFullYear() + 2) return err('Enter a valid release year.');
    if (desc.length > 255) return err('Description must be 255 characters or fewer.');
    if (d.movies.some(m => m.id !== skipId && m.title.toLowerCase() === title.toLowerCase() && m.year === year)) return err('That movie is already in the catalogue.');
    return { ok: true, v: { title, genre, year, desc } };
  }
  function addMovie(f) { const c = checkMovie(f); if (!c.ok) return c; const m = { id: nextId(d.movies), ...c.v }; d.movies.push(m); save(); return { ok: true, movie: m }; }
  function updateMovie(id, f) { const m = movie(id); if (!m) return err('Unknown movie ID.'); const c = checkMovie(f, m.id); if (!c.ok) return c; Object.assign(m, c.v); save(); return { ok: true }; }
  function deleteMovie(id) { d.movies = d.movies.filter(m => m.id !== id); d.ratings = d.ratings.filter(r => r.m !== id); save(); }

  /* ---- user operations (admin) ---- */
  function setRole(id, role) { const u = user(id); if (u) { u.role = role; save(); } }
  function deleteUser(id) { d.users = d.users.filter(u => u.id !== id); d.ratings = d.ratings.filter(r => r.u !== id); save(); }

  /* ---- recommendations (rules from the proposal) ---- */
  function genreLeaders() {
    return genres().map(g => {
      let best = null;
      d.movies.filter(m => m.genre === g).forEach(m => { const s = stats(m.id); if (s.n && (!best || s.avg > best.avg)) best = { movie: m, avg: s.avg, n: s.n }; });
      return { genre: g, best };
    });
  }
  function favouriteGenre(uid) {
    const acc = {};
    userRatings(uid).forEach(r => { const g = movie(r.m)?.genre; if (g) (acc[g] ||= []).push(r.s); });
    let best = null;
    Object.entries(acc).sort((a, b) => a[0].localeCompare(b[0])).forEach(([g, a]) => {
      const avg = a.reduce((x, y) => x + y, 0) / a.length;
      if (!best || avg > best.avg || (avg === best.avg && a.length > best.n)) best = { genre: g, avg, n: a.length };
    });
    return best;
  }
  function recommendByGenre(uid) {
    const fav = favouriteGenre(uid);
    if (!fav) return { fav: null, list: [] };
    const seen = new Set(userRatings(uid).map(r => r.m));
    let pool = d.movies.filter(m => m.genre === fav.genre && !seen.has(m.id)).map(m => ({ movie: m, ...stats(m.id) })).filter(x => x.n);
    const list = [];
    while (list.length < 5 && pool.length) {            // repeatedly pick best remaining candidate
      let bi = 0; pool.forEach((x, i) => { if (x.avg > pool[bi].avg) bi = i; });
      list.push(pool.splice(bi, 1)[0]);
    }
    return { fav, list };
  }
  function similarUser(uid) {
    const mine = userRatings(uid); let best = null;
    d.users.forEach(u => {
      if (u.id === uid) return;
      let total = 0, shared = 0;
      mine.forEach(r => { const o = rating(u.id, r.m); if (o) { total += Math.abs(o.s - r.s); shared++; } });
      if (shared && (!best || total < best.total)) best = { user: u, total, shared };   // tie -> first record kept
    });
    return best;
  }
  function recommendBySimilar(uid) {
    const sim = similarUser(uid);
    if (!sim) return { sim: null, list: [] };
    const seen = new Set(userRatings(uid).map(r => r.m));
    const list = userRatings(sim.user.id).filter(r => r.s >= 4 && !seen.has(r.m)).map(r => ({ movie: movie(r.m), score: r.s, ...stats(r.m) })).filter(x => x.movie);
    return { sim, list };
  }

  /* ---- export / reset ---- */
  function csv(table) {
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const rows = { Movies: [['MovieID', 'Title', 'Genre', 'ReleaseYear', 'Description'], ...d.movies.map(m => [m.id, m.title, m.genre, m.year, m.desc])],
      Users: [['UserID', 'DisplayName', 'Email', 'PasswordHash', 'Role', 'JoinedOn'], ...d.users.map(u => [u.id, u.name, u.email, u.pw, u.role, u.joined])],
      Ratings: [['UserID', 'MovieID', 'Score', 'Review', 'RatedOn'], ...d.ratings.map(r => [r.u, r.m, r.s, r.r, r.d])] }[table];
    return rows.map(r => r.map(q).join(',')).join('\r\n');
  }
  function reset() { d = clone(SEED); save(); logout(); }

  return { movies, movie, users, user, ratings, genres, rating, userRatings, stats, me, signup, login, logout, rate, removeRating,
    addMovie, updateMovie, deleteMovie, setRole, deleteUser, genreLeaders, favouriteGenre, recommendByGenre, similarUser, recommendBySimilar, csv, reset };
})();
