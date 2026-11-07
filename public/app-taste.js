/* «мои вкусы» — what the guest likes (picked on «что тебе по душе?», editable in the profile).
   Local first: localStorage rr_taste = { likes: ['wine', 'view', …], t: iso }. Signed-in guests are
   synced with the account (window.rrAuth.taste, migration 092): on sign-in an empty account takes
   the phone's choice, otherwise the account wins. Until 092 is in the database → phone only.
   window.rrTaste: likes(), set(ids), has(id), LABELS, onChange(fn). */
(function () {
  var KEY = 'rr_taste';
  // ids = the place labels in src/data/placeTaste.json
  var LABELS = {
    coffee: { ru: 'кофе', en: 'coffee' },
    breakfast: { ru: 'завтраки', en: 'breakfast' },
    sweet: { ru: 'десерты и выпечка', en: 'desserts & pastry' },
    georgian: { ru: 'грузинская кухня', en: 'georgian food' },
    seafood: { ru: 'рыба и море', en: 'fish & seafood' },
    asian: { ru: 'азиатская кухня', en: 'asian food' },
    european: { ru: 'европейская кухня', en: 'european food' },
    wine: { ru: 'вино', en: 'wine' },
    cocktails: { ru: 'коктейли', en: 'cocktails' },
    night: { ru: 'ночь и музыка', en: 'late nights' },
    view: { ru: 'с видом', en: 'a view' },
    sea: { ru: 'у моря', en: 'by the sea' },
    spa: { ru: 'спа и отдых', en: 'spa days' },
    work: { ru: 'работать из кафе', en: 'working from cafés' },
    kids: { ru: 'с детьми', en: 'with kids' },
    budget: { ru: 'недорого', en: 'good value' },
    fancy: { ru: 'красиво и дорого', en: 'something special' },
    quiet: { ru: 'тихо и спокойно', en: 'quiet places' },
  };
  var subs = [];
  function read() { try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && Array.isArray(v.likes) ? v : null; } catch (e) { return null; } }
  function write(likes) { try { localStorage.setItem(KEY, JSON.stringify({ likes: likes, t: new Date().toISOString() })); } catch (e) {} }
  function clean(ids) { var out = []; (ids || []).forEach(function (id) { if (LABELS[id] && out.indexOf(id) < 0) out.push(id); }); return out; }
  // the guest client mirrors the signed-in user id into rr_uid
  function signedIn() { try { return !!localStorage.getItem('rr_uid'); } catch (e) { return false; } }
  function notify() { subs.forEach(function (fn) { try { fn(api.likes()); } catch (e) {} }); }

  var api = {
    LABELS: LABELS,
    likes: function () { var v = read(); return v ? clean(v.likes) : []; },
    chosen: function () { return !!read(); }, // the guest went through the picker (even if skipped with none)
    has: function (id) { return api.likes().indexOf(id) >= 0; },
    set: function (ids) {
      var likes = clean(ids);
      write(likes); notify();
      var A = window.rrAuth;
      if (A && A.taste && signedIn()) A.taste.set(likes).catch(function () {});
    },
    onChange: function (fn) { subs.push(fn); },
  };
  window.rrTaste = api;

  // account sync once the guest client is ready
  function sync() {
    var A = window.rrAuth;
    if (!A || !A.taste || !signedIn()) return;
    A.taste.get().then(function (r) {
      if (!r || !r.ok || !r.data) return; // missing (092 not run) or offline → stay local
      var acct = clean(r.data.likes), local = read();
      if (!acct.length && local && local.likes.length) { A.taste.set(clean(local.likes)); return; }
      if (acct.length && JSON.stringify(acct) !== JSON.stringify(api.likes())) { write(acct); notify(); }
    }).catch(function () {});
  }
  if (window.rrAuth) sync(); else addEventListener('rr-auth-ready', sync, { once: true });
})();
