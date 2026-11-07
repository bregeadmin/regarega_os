/* The home's top cards — what to go to right now. window.rrPick.rank(input) →
   { list: [{ x, score, mins, why }] } where x is the caller's { p, o } row
   (p = place from NowScreen PICK_DATA, o = open-now true/false/null). Closed places are left out.

   Where the guest is (or their flat) is known — NEAREST FIRST, nudged by the moment:
     every 6 min on foot                         −1
     fits the moment (morning coffee, evening bars…)  +1   → beats a place 6 min closer
     like the guest's «мой батуми» saves         +0.5 per match (max +1) → up to 6 min
     matches «мои вкусы» (p.g labels vs likes)   +0.5 per match (max +1.5) → up to 9 min
     hours unknown                               −1
   Nothing known about where they are — BY THE MOMENT, taking turns day to day:
     fits the moment +3 · saves up to +1.5 · «мои вкусы» +1 per match (max +3) · hours unknown −1.5
     was the top card 1–3 days ago −2.5…−1 · small daily shuffle +0…0.4
   The «why» pill names the strongest reason: near you, your taste, else the moment. */
(function () {
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }

  function rank(I) {
    // taste profile from saves: how many saved places carry each tag / category
    var byTag = {}, byCat = {}, savedSlugs = {};
    (I.saved || []).forEach(function (p) {
      savedSlugs[p.s] = true;
      byCat[p.k] = (byCat[p.k] || 0) + 1;
      (p.t || []).forEach(function (t) { byTag[t] = (byTag[t] || 0) + 1; });
    });
    var seen = I.seen || {}; // slug → days ago it was the top card
    var near = !!I.minsTo, likes = I.likes || [];
    var list = [];
    I.rows.forEach(function (x) {
      if (x.o === false) return;
      var p = x.p, s = 0, why = [];
      var fit = (p.t || []).some(function (t) { return I.moment.tags.indexOf(t) >= 0; });
      var match = 0;
      (p.t || []).forEach(function (t) { match += byTag[t] || 0; });
      match += (byCat[p.k] || 0) * 0.5;
      var liked = (p.g || []).filter(function (g) { return likes.indexOf(g) >= 0; });
      var mins = near ? I.minsTo(p.la, p.lo) : null;
      if (near) {
        if (mins == null) return; // no coordinates — can't say it's near
        s = -mins / 6 + (fit ? 1 : 0) + Math.min(1, match * 0.5) + Math.min(1.5, liked.length * 0.5) - (x.o === null ? 1 : 0);
        if (mins <= 15) why.push({ w: 3, k: 'near', mins: mins });
      } else {
        s = (fit ? 3 : 0) + Math.min(1.5, match * 0.5) + Math.min(3, liked.length) - (x.o === null ? 1.5 : 0);
        var ago = seen[p.s];
        if (ago != null && ago >= 1 && ago <= 3) s -= 3.5 - ago;
        s += hash(p.s + ':' + I.day + ':' + I.momentIndex) * 0.4;
      }
      if (liked.length) why.push({ w: 2.5, k: 'likes', g: liked[0] });
      if (savedSlugs[p.s]) why.push({ w: 2, k: 'saved' });
      else if (match >= 1) why.push({ w: 1, k: 'taste' });
      why.sort(function (a, b) { return b.w - a.w; });
      list.push({ x: x, score: s, mins: mins, fit: fit, why: why[0] || null });
    });
    list.sort(function (a, b) { return b.score - a.score; });
    return { list: list };
  }

  // short reason for the pill on a top card
  function reason(r, moment, RU, fromFlat) {
    var w = r && r.why;
    if (w && w.k === 'near') return RU ? (fromFlat ? w.mins + ' мин от квартиры' : w.mins + ' мин от тебя') : (fromFlat ? w.mins + ' min from the flat' : w.mins + ' min from you');
    if (w && w.k === 'likes') { var L = (window.rrTaste && window.rrTaste.LABELS[w.g]) || { ru: w.g, en: w.g }; return RU ? 'ты любишь: ' + L.ru : 'you like ' + L.en; }
    if (w && w.k === 'saved') return RU ? 'из твоего «мой батуми»' : 'from your «my batumi»';
    if (w && w.k === 'taste') return RU ? 'похоже на твой «мой батуми»' : 'like your «my batumi»';
    return RU ? moment.ru : moment.en;
  }

  // remember the top card per day, so without location the top rotates over the next days
  function remember(slug, day) {
    try {
      var m = JSON.parse(localStorage.getItem('rr_seen') || '{}');
      m[slug] = day;
      Object.keys(m).forEach(function (k) { if (day - m[k] > 7) delete m[k]; });
      localStorage.setItem('rr_seen', JSON.stringify(m));
    } catch (e) {}
  }
  function seenAgo(day) {
    var out = {};
    try { var m = JSON.parse(localStorage.getItem('rr_seen') || '{}'); Object.keys(m).forEach(function (k) { out[k] = day - m[k]; }); } catch (e) {}
    return out;
  }

  window.rrPick = { rank: rank, reason: reason, remember: remember, seenAgo: seenAgo };
})();
