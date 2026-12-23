/* Resource library: renders everything from /resources.json. No build step. */
(function () {
  'use strict';

  var CFG = window.AISF || {};
  var TYPE_NAMES = { guide: 'Guides', sop: 'SOPs', checklist: 'Checklists', cheatsheet: 'Cheat Sheets' };
  var LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'All levels'];
  var SORTS = { newest: 'Newest', popular: 'Popular', az: 'A to Z' };
  var TYPE_ICON = { guide: 'book-open', sop: 'list-numbers', checklist: 'check-square', cheatsheet: 'lightning' };
  var ARROW = '<svg class="ic" aria-hidden="true"><use href="#ph-arrow-right"/></svg>';

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    count: $('resultCount'), grid: $('grid'), search: $('searchInput'), heroLine: $('heroLine'),
    latest: $('latest'), collection: $('collection'), latestGrid: $('latestGrid'), topicGrid: $('topicGrid'),
    allTitle: $('allTitle'), sort: $('sortSelect'), types: $('typeChips'), levels: $('levelSelect'), sideTopics: $('sideTopics'), sideTypes: $('sideTypes'), sideLevels: $('sideLevels'),
    active: $('activeFilters'), empty: $('emptyState'), error: $('errorState'), all: $('all')
  };

  var state = { q: '', category: '', collection: '', type: '', difficulty: '', sort: 'newest' };
  var collBySlug = {};
  var data = null, list = [], catByslug = {}, popularity = null, popularOk = false, wantPopular = false;
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
  var lastVisit = null, firstName = '';

  /* ---------- helpers ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dayNum(s) { return Math.floor(Date.parse(s + 'T00:00:00Z') / 86400000); }
  function monthLabel(s) { return new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }); }
  function shortDate(s) {
    var d = new Date(s + 'T00:00:00Z');
    var t = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return s.slice(0, 4) === today.slice(0, 4) ? t : t + ', ' + s.slice(0, 4);
  }
  function dateLabel(s) {
    var n = dayNum(today) - dayNum(s);
    if (n <= 0) return 'Added today';
    if (n === 1) return 'Added yesterday';
    if (n < 7) return 'Added ' + n + ' days ago';
    return 'Added ' + shortDate(s);
  }
  function href(r) { return r.url ? r.url : '/' + encodeURI(r.slug); }
  function ago(s) { return dayNum(today) - dayNum(s); }

  /* ---------- visitor memory ---------- */
  // Visitor memory (welcome back line, new-since-last-visit) only exists while the popup is on.
  var gateOn = CFG.LEAD_GATE_ENABLED === true;
  if (gateOn) try {
    lastVisit = localStorage.getItem('aisf_last_visit');
    var reg = localStorage.getItem('aisf_reg_v1');
    if (reg) { var o = JSON.parse(reg); firstName = (o && o.firstName) || ''; }
  } catch (e) {}
  if (gateOn) window.addEventListener('pagehide', function () { try { localStorage.setItem('aisf_last_visit', today); } catch (e) {} });

  function isNew(r) {
    if (ago(r.date_added) >= 0 && ago(r.date_added) <= 7) return true;
    return !!(lastVisit && firstName && r.date_added > lastVisit && ago(r.date_added) <= 14);
  }
  function isUpdated(r) { return !!(r.date_updated && ago(r.date_updated) >= 0 && ago(r.date_updated) <= 7); }
  var popularTop = {};

  /* ---------- URL state ---------- */
  function readUrl() {
    var p = new URLSearchParams(location.search);
    state.q = p.get('q') || '';
    state.category = catByslug[p.get('category')] ? p.get('category') : '';
    state.collection = collBySlug[p.get('collection')] ? p.get('collection') : '';
    state.type = TYPE_NAMES[p.get('type')] ? p.get('type') : '';
    state.difficulty = LEVELS.indexOf(p.get('difficulty')) > -1 ? p.get('difficulty') : '';
    state.sort = SORTS[p.get('sort')] ? p.get('sort') : 'newest';
    // A shared ?sort=popular link waits for the view data. If it never arrives, Newest is used.
    wantPopular = state.sort === 'popular';
    if (wantPopular && !popularOk) state.sort = 'newest';
  }
  function writeUrl() {
    var p = new URLSearchParams(location.search);
    ['q', 'category', 'collection', 'type', 'difficulty', 'sort'].forEach(function (k) {
      var v = state[k];
      if (!v || (k === 'sort' && v === 'newest')) p.delete(k); else p.set(k, v);
    });
    var qs = p.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
  }

  /* ---------- search ---------- */
  function words(s) { return s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); }
  function startsMatch(text, w) {
    var t = words(text);
    for (var i = 0; i < t.length; i++) if (t[i].indexOf(w) === 0) return true;
    return false;
  }
  function score(r, qWords) {
    var total = 0;
    for (var i = 0; i < qWords.length; i++) {
      var w = qWords[i], s = 0;
      if (startsMatch(r.title, w)) s += 3;
      if (r.tags.some(function (t) { return startsMatch(t, w); })) s += 2;
      if (startsMatch(r.description, w)) s += 1;
      if (startsMatch((catByslug[r.category] || {}).name || '', w) || startsMatch(r.label, w)) s += 1;
      if (!s) return 0;
      total += s;
    }
    return total;
  }
  function highlight(title, qWords) {
    if (!qWords.length) return esc(title);
    return title.split(/([A-Za-z0-9]+)/).map(function (part, i) {
      if (i % 2 === 0) return esc(part);
      var low = part.toLowerCase();
      for (var k = 0; k < qWords.length; k++) if (low.indexOf(qWords[k]) === 0) {
        var n = qWords[k].length;
        return '<mark>' + esc(part.slice(0, n)) + '</mark>' + esc(part.slice(n));
      }
      return esc(part);
    }).join('');
  }

  /* ---------- data selection ---------- */
  function eligible(r) { return (r.status || 'live') !== 'hidden' && r.date_added <= today; }
  function visible(r) { return eligible(r) && (r.status || 'live') !== 'coming-soon'; }
  function newestFirst(a, b) { return a.date_added < b.date_added ? 1 : a.date_added > b.date_added ? -1 : b._i - a._i; }

  function filtered() {
    var qWords = words(state.q), out = [];
    list.forEach(function (r) {
      if (!eligible(r)) return;
      if (state.category && r.category !== state.category) return;
      if (state.collection && collBySlug[state.collection].resources.indexOf(r.slug) < 0) return;
      if (state.type && r.type !== state.type) return;
      if (state.difficulty && r.difficulty !== state.difficulty) return;
      var s = 0;
      if (qWords.length) { s = score(r, qWords); if (!s) return; }
      out.push({ r: r, s: s });
    });
    out.sort(function (a, b) {
      var ca = (a.r.status === 'coming-soon') - (b.r.status === 'coming-soon');
      if (ca) return ca;
      if (qWords.length && a.s !== b.s) return b.s - a.s;
      if (state.sort === 'az') return a.r.title.toLowerCase().localeCompare(b.r.title.toLowerCase());
      if (state.sort === 'popular' && popularOk) {
        var pa = popularity[a.r.slug] || {}, pb = popularity[b.r.slug] || {};
        return (pb.d30 || 0) - (pa.d30 || 0) || (pb.total || 0) - (pa.total || 0) || newestFirst(a.r, b.r);
      }
      return newestFirst(a.r, b.r);
    });
    return out.map(function (x) { return x.r; });
  }

  /* ---------- rendering ---------- */
  function badges(r) {
    var b = [];
    if (isNew(r)) b.push('<span class="badge">New</span>');
    if (isUpdated(r)) b.push('<span class="badge">Updated</span>');
    if (popularOk && popularTop[r.slug]) b.push('<span class="badge">Popular</span>');
    return b.length ? '<span class="badges">' + b.join('') + '</span>' : '';
  }
  function labelRow(r) {
    return '<div class="card-type"><span class="type-tile t-' + esc(r.type) + '" aria-hidden="true"><svg class="ic"><use href="#ph-' + (TYPE_ICON[r.type] || 'book-open') + '"/></svg></span>' + esc(r.label) + badges(r) + '</div>';
  }
  // Alternate tint like a checkerboard: two per row on desktop (alt-d), every other card in one column (alt-m).
  function altClass(i) { return (i % 4 === 0 || i % 4 === 3 ? ' alt-d' : '') + (i % 2 === 0 ? ' alt-m' : ''); }
  function cardHtml(r, qWords, i) {
    var inner = labelRow(r) +
      '<h3 class="card-title">' + highlight(r.title, qWords) + '</h3>' +
      '<p class="card-description">' + esc(r.description) + '</p>' +
      '<div class="card-footer"><div class="card-meta"><span>' + esc(r.meta) + '</span><span>' + esc(r.difficulty) + '</span></div>' +
      '<span class="card-arrow">' + ARROW + '</span></div>';
    if (r.status === 'coming-soon') {
      return '<div class="resource-card t-' + esc(r.type) + altClass(i) + ' coming-soon">' + inner.replace('<span class="card-arrow">' + ARROW + '</span>', '<span class="coming-soon-badge">Coming soon</span>') + '</div>';
    }
    return '<a class="resource-card t-' + esc(r.type) + altClass(i) + '" href="' + esc(href(r)) + '">' + inner + '</a>';
  }
  function latestHtml(r, i) {
    var cls = ['feature', 'small-a', 'small-b'][i];
    return '<a class="latest-card ' + cls + '" style="--i:' + i + '" href="' + esc(href(r)) + '">' +
      '<div class="latest-top"><span class="card-type">' + esc(r.label) + '</span><span class="added">' + esc(dateLabel(r.date_added)) + '</span></div>' +
      '<h3 class="latest-title">' + esc(r.title) + '</h3>' +
      (i === 0 ? '<p class="latest-desc">' + esc(r.description) + '</p>' : '') +
      '<div class="latest-foot"><span class="latest-meta">' + esc(r.meta) + ' &middot; ' + esc(r.difficulty) + '</span>' +
      (i === 0 ? '<span class="latest-btn">Open resource ' + ARROW + '</span>' : '<span class="latest-arrow">' + ARROW + '</span>') + '</div></a>';
  }

  function renderLatest() {
    var top = list.filter(visible).sort(newestFirst).slice(0, 3);
    els.latestGrid.innerHTML = top.map(latestHtml).join('');
  }

  /* A seasonal collection shows as a banner while today is inside its dates and it has 2 or more visible resources.
     A shared ?collection= link keeps working after the dates end. */
  function collectionItems(c) { return list.filter(function (r) { return visible(r) && c.resources.indexOf(r.slug) > -1; }); }
  function activeCollection() {
    var found = null;
    (data.collections || []).forEach(function (c) {
      if (!found && today >= c.start && today <= c.end && collectionItems(c).length >= 2) found = c;
    });
    return found;
  }
  function renderCollection(anyFilter) {
    var c = activeCollection();
    els.collection.hidden = !c || anyFilter;
    if (!c || anyFilter) return;
    els.collection.innerHTML = '<div class="collection"><span class="eyebrow">Collection</span><h2>' + esc(c.title) + '</h2><p>' + esc(c.blurb) +
      '</p><button type="button" class="collection-go" data-collection="' + esc(c.slug) + '">See all ' + collectionItems(c).length + ' ' + ARROW + '</button></div>';
  }

  function pillHtml(attr, value, label, on) {
    return '<button type="button" class="pill' + (on ? ' on' : '') + '" ' + attr + '="' + esc(value) + '" aria-pressed="' + on + '">' + esc(label) + '</button>';
  }
  function renderTopics() {
    var h = pillHtml('data-cat', '', 'All', !state.category);
    data.categories.slice().sort(function (a, b) { return a.order - b.order; }).forEach(function (c) {
      h += pillHtml('data-cat', c.slug, c.name, state.category === c.slug);
    });
    els.topicGrid.innerHTML = h;

    // Sidebar list with counts
    var live = list.filter(visible);
    var tiles = [{ slug: '', name: 'All resources', blurb: 'Everything in the library', n: live.length }];
    data.categories.slice().sort(function (a, b) { return a.order - b.order; }).forEach(function (c) {
      tiles.push({ slug: c.slug, name: c.name, blurb: c.blurb, n: live.filter(function (r) { return r.category === c.slug; }).length });
    });
    els.sideTopics.innerHTML = tiles.map(function (t) {
      var on = state.category === t.slug;
      return '<button type="button" class="topic' + (on ? ' on' : '') + '" data-cat="' + esc(t.slug) + '" aria-pressed="' + on + '" title="' + esc(t.blurb) + '">' +
        '<span class="topic-name">' + esc(t.name) + '</span><span class="topic-count">' + t.n + '</span></button>';
    }).join('');
  }

  function renderControls() {
    var order = ['newest'].concat(popularOk ? ['popular'] : [], ['az']);
    els.sort.innerHTML = order.map(function (k) { return '<option value="' + k + '">' + SORTS[k] + '</option>'; }).join('');
    els.sort.value = state.sort;
    els.types.innerHTML = ['', 'guide', 'sop', 'checklist', 'cheatsheet'].map(function (t) {
      return pillHtml('data-type', t, t ? TYPE_NAMES[t] : 'All', state.type === t);
    }).join('');
    els.levels.innerHTML = [''].concat(LEVELS).map(function (l) { return '<option value="' + esc(l) + '">' + (l || 'Any level') + '</option>'; }).join('');
    els.levels.value = state.difficulty;
    els.sideTypes.innerHTML = ['', 'guide', 'sop', 'checklist', 'cheatsheet'].map(function (t) {
      var on = state.type === t;
      return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-type="' + t + '" aria-pressed="' + on + '"><span class="chip-ic">' + (t ? '<svg class="ic" aria-hidden="true"><use href="#ph-' + TYPE_ICON[t] + '"/></svg>' : '') + (t ? TYPE_NAMES[t] : 'All types') + '</span></button>';
    }).join('');
    els.sideLevels.innerHTML = [''].concat(LEVELS).map(function (l) {
      var on = state.difficulty === l;
      return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-level="' + esc(l) + '" aria-pressed="' + on + '">' + (l || 'Any') + '</button>';
    }).join('');
    els.search.value = state.q;

    els.active.hidden = !state.collection;
    els.active.innerHTML = state.collection
      ? '<button type="button" class="active-chip" data-clear="collection">' + esc(collBySlug[state.collection].title) + ' <svg class="ic" aria-hidden="true"><use href="#ph-x"/></svg><span class="sr">Remove filter</span></button>'
      : '';
  }

  function render(animate) {
    var res = filtered(), qWords = words(state.q);
    var anyFilter = !!(state.q || state.category || state.collection || state.type || state.difficulty);
    els.latest.hidden = anyFilter;
    document.querySelector('.side-dot').classList.toggle('on', anyFilter);
    renderCollection(anyFilter);
    renderTopics();
    renderControls();

    var nLive = res.filter(visible).length;
    els.count.innerHTML = 'Showing <strong>' + nLive + '</strong> ' + (nLive === 1 ? 'resource' : 'resources') +
      (anyFilter ? ' <button type="button" class="clear-all" data-clear="all">Clear all</button>' : '');

    var html = '', lastMonth = '', months = state.sort === 'newest' && !anyFilter, idx = 0;
    res.forEach(function (r) {
      if (months && r.status !== 'coming-soon') {
        var m = monthLabel(r.date_added);
        if (m !== lastMonth) { html += '<h3 class="month-row">' + m + '</h3>'; lastMonth = m; idx = 0; }
      }
      html += cardHtml(r, qWords, idx++);
    });
    els.grid.innerHTML = html;
    els.grid.hidden = !res.length;
    els.empty.hidden = !!res.length;
    if (!res.length) {
      if (state.q && !state.category && !state.type && !state.difficulty) {
        els.empty.innerHTML = '<p>Nothing matches "' + esc(state.q) + '". Try one word, or browse a topic.</p>';
      } else {
        els.empty.innerHTML = '<p>No resources in this combination yet.</p><button type="button" class="clear-all solid" data-clear="all">Clear all</button>';
      }
    }
    if (animate) { els.grid.classList.remove('swap'); void els.grid.offsetWidth; els.grid.classList.add('swap'); }
    writeUrl();
  }

  function setState(patch, scroll) {
    Object.keys(patch).forEach(function (k) { state[k] = patch[k]; });
    render(true);
    if (scroll) {
      var y = els.all.getBoundingClientRect().top + window.pageYOffset - 76;
      window.scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }

  /* ---------- events ---------- */
  var timer;
  els.search.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () { setState({ q: els.search.value.trim() }); }, 120);
  });
  els.search.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { els.search.value = ''; setState({ q: '' }); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName) && !e.metaKey && !e.ctrlKey) {
      e.preventDefault(); els.search.focus();
    }
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-cat],[data-collection],[data-type],[data-level],[data-clear]');
    if (!t) return;
    if (t.hasAttribute('data-cat')) setState({ category: t.getAttribute('data-cat') });
    else if (t.hasAttribute('data-collection')) setState({ collection: t.getAttribute('data-collection') }, true);
    else if (t.hasAttribute('data-level')) setState({ difficulty: t.getAttribute('data-level') });
    else if (t.hasAttribute('data-type')) setState({ type: t.getAttribute('data-type') });
    else if (t.hasAttribute('data-clear')) {
      var k = t.getAttribute('data-clear');
      if (k === 'all') { els.search.value = ''; setState({ q: '', category: '', collection: '', type: '', difficulty: '' }); }
      else { var patch = {}; patch[k] = ''; setState(patch); }
    }
  });

  els.sort.addEventListener('change', function () { setState({ sort: els.sort.value }); });
  els.levels.addEventListener('change', function () { setState({ difficulty: els.levels.value }); });

  /* ---------- collapsible sidebar (closed by default) ---------- */
  var sideBtn = $('sideToggle'), rootEl = document.documentElement;
  function syncSide() {
    var c = rootEl.classList.contains('side-collapsed');
    sideBtn.setAttribute('aria-expanded', String(!c));
    sideBtn.title = c ? 'Show filters' : 'Hide filters';
    sideBtn.querySelector('.side-toggle-label').textContent = c ? 'Filters' : 'Hide filters';
  }
  sideBtn.addEventListener('click', function () {
    var c = rootEl.classList.toggle('side-collapsed');
    try { localStorage.setItem('aisf_side', c ? '1' : '0'); } catch (e) {}
    syncSide();
  });
  syncSide();

  /* ---------- start ---------- */
  function heroLine() {
    var n = list.filter(function (r) { return visible(r) && lastVisit && r.date_added > lastVisit; }).length;
    if (firstName) {
      els.heroLine.textContent = 'Welcome back, ' + firstName + '.' + (n > 0 && lastVisit ? ' ' + n + ' new since your last visit.' : '');
    }
  }

  function start(json) {
    data = json;
    data.categories.forEach(function (c) { catByslug[c.slug] = c; });
    (data.collections || []).forEach(function (c) { collBySlug[c.slug] = c; });
    list = data.resources.map(function (r, i) { r._i = i; return r; });
    var total = list.filter(visible).length;
    els.search.placeholder = 'Search ' + total + ' resources';
    els.search.setAttribute('aria-label', 'Search ' + total + ' resources');
    heroLine();
    readUrl();
    renderLatest();
    render(false);
    document.body.classList.remove('loading');
    loadPopularity();
  }

  function loadPopularity() {
    var ctl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 2000);
    fetch('/api/popularity', ctl ? { signal: ctl.signal } : {}).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (p) {
      clearTimeout(to);
      if (!p || typeof p !== 'object') return;
      popularity = p; popularOk = true;
      if (wantPopular) state.sort = 'popular';
      var ranked = list.filter(visible).filter(function (r) { return p[r.slug] && p[r.slug].total >= 10; })
        .sort(function (a, b) { return (p[b.slug].d30 || 0) - (p[a.slug].d30 || 0); }).slice(0, 5);
      ranked.forEach(function (r) { popularTop[r.slug] = true; });
      render(false);
    }).catch(function () { clearTimeout(to); });
  }

  fetch('/resources.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(start).catch(function () {
    document.body.classList.remove('loading');
    document.body.classList.add('failed');
  });
})();
