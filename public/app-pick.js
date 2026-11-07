/* The home's «one place for right now» — a points score instead of a daily lottery.
   window.rrPick.rank(input) → { list: [{ x, score, mins, why }], hero } where x is the caller's
   { p, o } row (p = place from NowScreen PICK_DATA, o = open-now true/false/null).

   Points (higher wins):
     fits the moment (morning coffee, evening bars…)     +3
     distance from where the guest is (or the flat)       +3 at the door → 0 at ~21 min, −2 past 40 min
     the guest's taste («мой батуми» saves)               +1 per saved place with the same tag (max 2),
                                                          +0.5 per saved place of the same category (max 1)
     «выбор rega» (tag "rega-pick" on the place)          +1.5
     open now / hours unknown                             0 / −1.5 (closed places are left out)
     shown as the main pick in the last 3 days            −2.5 (yesterday) … −1 (3 days ago)
     a small daily shuffle so equal places take turns     +0…0.4
   The «why» line names the strongest personal reason (near, taste, our pick), else the moment. */
(function () {
  var REGA_PICK = 'rega-pick';

  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }

  function rank(I) {
    // taste profile from saves: how many saved places carry each tag / category
    var byTag = {}, byCat = {}, savedSlugs = {};
    (I.saved || []).forEach(function (p) {
      savedSlugs[p.s] = true;
      byCat[p.k] = (byCat[p.k] || 0) + 1;
      (p.t || []).forEach(function (t) { byTag[t] = (byTag[t] || 0) + 1; });
    });
    var seen = I.seen || {}; // slug → days ago it was the main pick
    var list = [];
    I.rows.forEach(function (x) {
      if (x.o === false) return;
      var p = x.p, s = 0, why = [];
      var fit = (p.t || []).some(function (t) { return I.moment.tags.indexOf(t) >= 0; });
      if (fit) s += 3;
      if (x.o === null) s -= 1.5;
      var mins = I.minsTo ? I.minsTo(p.la, p.lo) : null;
      if (mins != null) {
        s += mins > 40 ? -2 : Math.max(0, 3 - mins / 7);
        if (mins <= 10) why.push({ w: 2.2 - mins / 10, k: 'near', mins: mins });
      }
      var taste = 0;
      (p.t || []).forEach(function (t) { taste += byTag[t] || 0; });
      taste = Math.min(2, taste) + Math.min(1, (byCat[p.k] || 0) * 0.5);
      if (savedSlugs[p.s]) taste = Math.min(taste, 1); // a saved place is a reminder, not a loop
      s += taste;
      if (taste >= 1 && !savedSlugs[p.s]) why.push({ w: taste, k: 'taste' });
      if (savedSlugs[p.s]) why.push({ w: 0.9, k: 'saved' });
      if ((p.t || []).indexOf(REGA_PICK) >= 0) { s += 1.5; why.push({ w: 1.5, k: 'ours' }); }
      var ago = seen[p.s];
      if (ago != null && ago >= 1 && ago <= 3) s -= 3.5 - ago;
      s += hash(p.s + ':' + I.day + ':' + I.momentIndex) * 0.4;
      why.sort(function (a, b) { return b.w - a.w; });
      list.push({ x: x, score: s, mins: mins, fit: fit, why: why[0] || null });
    });
    list.sort(function (a, b) { return b.score - a.score; });
    return { list: list, hero: list[0] || null };
  }

  // short reason for the pill on the hero photo
  function reason(r, moment, RU, fromFlat) {
    var w = r && r.why;
    if (w && w.k === 'near') return RU ? (fromFlat ? w.mins + ' мин от квартиры' : w.mins + ' мин от тебя') : (fromFlat ? w.mins + ' min from the flat' : w.mins + ' min from you');
    if (w && w.k === 'taste') return RU ? 'похоже на твой «мой батуми»' : 'like your «my batumi»';
    if (w && w.k === 'saved') return RU ? 'из твоего «мой батуми»' : 'from your «my batumi»';
    if (w && w.k === 'ours') return RU ? 'наш выбор' : 'our pick';
    return RU ? moment.ru : moment.en;
  }

  // remember the main pick per day, to rotate it over the next days (local only)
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

  window.rrPick = { rank: rank, reason: reason, remember: remember, seenAgo: seenAgo, TAG: REGA_PICK };
})();
