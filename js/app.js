/* Renders the homepage and project pages from js/data.js. No build step needed. */
(function () {
  'use strict';

  var SITE = window.SITE;
  var SUTRAS = window.SUTRAS;
  var FAM = window.FAMILIES;
  var PROJECTS = window.PROJECTS.filter(function (p) { return p.show !== false; })
    .sort(function (a, b) { return a.order - b.order; });

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function projectUrl(p) { return 'project.html?p=' + encodeURIComponent(p.slug); }


  /* ---------- two-level colour: family by type, shade by position in the family ---------- */
  var ALL = window.PROJECTS.slice().sort(function (a, b) { return a.order - b.order; });
  function familyOf(p) {
    if (p.family && FAM[p.family]) return p.family;
    var t = String(p.type || '').toLowerCase();
    if (/award|competition/.test(t)) return 'award';
    if (/talk|presentation|publication/.test(t)) return 'talk';
    if (/academic/.test(t)) return 'academic';
    return 'work';
  }
  function accent(p) {
    if (p.accent) return p.accent;   // explicit per-project colour wins
    var f = familyOf(p);
    var mates = ALL.filter(function (q) { return familyOf(q) === f; });
    var i = Math.max(0, mates.indexOf(p));
    return FAM[f].shades[i % FAM[f].shades.length];
  }

  /* ---------- radar chart (small) ---------- */
  function radar(scores) {
    var cx = 120, cy = 115, R = 70, LR = 96;
    function ang(i) { return (-90 + 60 * i) * Math.PI / 180; }
    function pt(i, r) { return [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))]; }
    function poly(pts) { return pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
    function ring(f) { return poly([0, 1, 2, 3, 4, 5].map(function (i) { return pt(i, R * f); })); }
    var axes = [0, 1, 2, 3, 4, 5].map(function (i) {
      var p = pt(i, R);
      return '<line class="axis" x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '"/>';
    }).join('');
    var area = poly(scores.map(function (v, i) { return pt(i, R * (0.12 + 0.88 * v / 4)); }));
    var labels = [0, 1, 2, 3, 4, 5].map(function (i) {
      var p = pt(i, LR);
      return '<text x="' + p[0].toFixed(1) + '" y="' + p[1].toFixed(1) + '" text-anchor="middle" dominant-baseline="central">' + pad(i + 1) + '</text>';
    }).join('');
    var desc = 'Sutra profile, depth from 0 to 4: ' + scores.map(function (v, i) {
      return SUTRAS[i].name + ' ' + v;
    }).join(', ');
    return '<svg class="radar" viewBox="0 0 240 230" role="img" aria-label="' + esc(desc) + '">' +
      '<polygon class="ring" points="' + ring(1 / 3) + '"/>' +
      '<polygon class="ring" points="' + ring(2 / 3) + '"/>' +
      '<polygon class="ring outer" points="' + ring(1) + '"/>' +
      axes +
      '<polygon class="area" points="' + area + '"/>' +
      labels + '</svg>';
  }

  function strongLine(scores) {
    var max = Math.max.apply(null, scores);
    if (scores.every(function (v) { return v === max; })) return 'All six sutras at full depth';
    var t = topTwo(scores);
    return 'Strongest: ' + t[0] + ', ' + t[1];
  }

  function topTwo(scores) {
    var order = scores.map(function (v, i) { return i; }).sort(function (a, b) { return scores[b] - scores[a] || a - b; });
    return order.slice(0, 2).map(function (i) { return pad(i + 1) + ' ' + SUTRAS[i].name; });
  }

  /* ---------- images: real file or labelled placeholder ---------- */
  function media(spec, frameClass) {
    spec = spec || { src: '', alt: 'Image' };
    if (spec.html) {
      // Live HTML graphic (self-contained page, sandboxed: scripts only)
      return '<figure class="media"><div class="frame ' + frameClass + ' live"><iframe src="' + esc(spec.html) + '" title="' + esc(spec.alt) + '" loading="lazy" sandbox="allow-scripts" scrolling="no"></iframe></div>' +
        (spec.caption ? '<figcaption>' + esc(spec.caption) + '</figcaption>' : '') + '</figure>';
    }
    if (spec.src) {
      return '<figure class="media"><div class="frame ' + frameClass + '"><img src="' + esc(spec.src) + '" alt="' + esc(spec.alt) + '" loading="lazy"></div>' +
        (spec.caption ? '<figcaption>' + esc(spec.caption) + '</figcaption>' : '') + '</figure>';
    }
    return '<div class="frame ' + frameClass + ' placeholder" role="img" aria-label="Placeholder: ' + esc(spec.alt) + '"><span>[Image: ' + esc(spec.alt) + ']</span></div>';
  }

  /* escaped text, with **double asterisks** turned into bold */
  function rich(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); }

  /* approach images: full width; two sit side by side (column widths follow each frame's
     ratio so both have the same height), more than two form a 2-column gallery */
  var RATIO = { r43: 4 / 3, r169: 16 / 9 };
  function approachMedia(items) {
    var html = items.map(function (it) { return media(it, it.ratio || 'r43'); }).join('');
    if (items.length > 2) return '<div class="gallery">' + html + '</div>';
    var cols = items.map(function (it) { return (RATIO[it.ratio || 'r43'] || 4 / 3).toFixed(4) + 'fr'; }).join(' ');
    return '<div class="pair" style="grid-template-columns:' + cols + '">' + html + '</div>';
  }

  /* ---------- shared: contact button from SITE.email ---------- */
  function fillSite() {
    var links = document.querySelectorAll('[data-email]');
    for (var i = 0; i < links.length; i++) {
      links[i].href = 'mailto:' + SITE.email;
      if (links[i].hasAttribute('data-email-text')) links[i].textContent = SITE.email;
    }
    var yr = $('#year');
    if (yr) yr.textContent = new Date().getFullYear();
  }

  /* ---------- recognition card (press / video / post) ---------- */
  var RKIND = { video: 'Video', press: 'Press', post: 'Post' };
  function rcHtml(r) {
    if (r.embed) {
      return '<div class="rc rc-embed"><iframe src="' + esc(r.embed) + '" height="' + (r.embedHeight || 399) + '" title="' + esc(r.title || 'Embedded post') + '" loading="lazy" frameborder="0" allowfullscreen></iframe></div>';
    }
    if (!r.url) {
      return '<div class="rc rc-empty"><div class="rc-thumb"><span>Coming soon</span></div>' +
        '<div class="rc-body"><span class="rc-kind">Placeholder</span><p class="rc-title">Next feature goes here</p></div></div>';
    }
    var thumb = r.thumb
      ? '<img src="' + esc(r.thumb) + '" alt="" loading="lazy" onerror="this.parentNode.classList.add(\'nothumb\');this.remove()">'
      : '';
    return '<a class="rc" href="' + esc(r.url) + '" target="_blank" rel="noopener">' +
      '<div class="rc-thumb' + (r.thumb ? '' : ' nothumb') + '" data-kind="' + esc(r.kind) + '">' + thumb +
      '<span class="rc-fallback">' + esc(r.outlet) + '</span>' +
      (r.kind === 'video' ? '<span class="rc-play" aria-hidden="true"></span>' : '') + '</div>' +
      '<div class="rc-body"><span class="rc-kind">' + esc(RKIND[r.kind] || 'Link') + ' &middot; ' + esc(r.outlet) + (r.date ? ' &middot; ' + esc(r.date) : '') + '</span>' +
      '<p class="rc-title">' + esc(r.title) + '</p><span class="rc-go">' + (r.kind === 'video' ? 'Watch' : 'Read') + ' &#8599;</span></div></a>';
  }

  /* ---------- HOME ---------- */
  function initHome() {
    // Recognition cards
    var rl = $('#recognition-list');
    if (rl && SITE.recognition) {
      rl.innerHTML = SITE.recognition.map(function (r) { return '<li>' + rcHtml(r) + '</li>'; }).join('');
    }

    // Sutras
    $('#sutra-list').innerHTML = SUTRAS.map(function (s, i) {
      return '<li><span class="n">' + pad(i + 1) + '</span>' +
        '<p class="myth">' + esc(s.myth) + '</p>' +
        '<p class="rule">' + esc(s.sutra) + '</p>' +
        (s.meaning ? '<p class="meaning">' + esc(s.meaning) + '</p>' : '') + '</li>';
    }).join('');

    // Work list + detail
    var list = $('#work-list');
    var detail = $('#work-detail');
    list.innerHTML = PROJECTS.map(function (p, i) {
      return '<li><button type="button" data-i="' + i + '" aria-pressed="false" style="--accent:' + accent(p) + '">' +
        '<i class="dot" aria-hidden="true"></i>' +
        '<span class="num">' + pad(i + 1) + '</span>' +
        '<span class="ttl">' + esc(p.title) + '</span>' +
        '<span class="kind">' + esc(p.type) + '</span></button></li>';
    }).join('');

    function show(i) {
      var p = PROJECTS[i];
      var btns = list.querySelectorAll('button');
      for (var b = 0; b < btns.length; b++) btns[b].setAttribute('aria-pressed', b === i ? 'true' : 'false');
      var m = p.metrics;
      var strong = topTwo(p.scores);
      detail.style.setProperty('--accent', accent(p));
      detail.innerHTML =
        '<div class="detail-main">' +
          '<p class="label">Project ' + pad(i + 1) + ' &middot; ' + esc(p.type) + '</p>' +
          '<h3>' + esc(p.title) + '</h3>' +
          '<div class="tiles">' +
            '<div class="tile"><strong' + (m[0].value.length > 6 ? ' class="long"' : '') + '>' + esc(m[0].value) + '</strong><span>' + esc(m[0].label) + '</span></div>' +
            '<div class="tile"><strong' + (m[1].value.length > 6 ? ' class="long"' : '') + '>' + esc(m[1].value) + '</strong><span>' + esc(m[1].label) + '</span></div>' +
          '</div>' +
          '<dl class="facts">' +
            '<div><dt>Role</dt><dd>' + esc(p.role) + '</dd></div>' +
            '<div><dt>When</dt><dd>' + esc(p.when) + '</dd></div>' +
            '<div><dt>Where</dt><dd>' + esc(p.where) + '</dd></div>' +
          '</dl>' +
          '<p class="note">' + esc(p.homeNote) + '</p>' +
          '<a class="btn" href="' + projectUrl(p) + '">View project</a>' +
        '</div>' +
        '<div class="detail-radar">' +
          '<p class="label">Sutra profile</p>' + radar(p.scores) +
          '<p class="strong">' + esc(strongLine(p.scores)) + '</p>' +
        '</div>';
    }

    // Legend for the colour families in use
    var legend = $('#fam-legend');
    if (legend) {
      var groups = {}, order = [];
      PROJECTS.forEach(function (p, i) {
        var f = familyOf(p);
        if (!groups[f]) { groups[f] = []; order.push(f); }
        groups[f].push({ i: i, c: accent(p) });
      });
      legend.innerHTML = order.map(function (f) {
        return '<li><span class="swatches">' + groups[f].map(function (g) {
          return '<i style="background:' + g.c + '" title="Project ' + pad(g.i + 1) + '" aria-hidden="true"></i>';
        }).join('') + '</span>' + esc(FAM[f].label) + '</li>';
      }).join('');
    }

    list.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-i]');
      if (btn) show(parseInt(btn.getAttribute('data-i'), 10));
    });
    show(0);
  }

  /* ---------- PROJECT PAGE ---------- */
  function initProject() {
    var slug = new URLSearchParams(window.location.search).get('p');
    var idx = 0;
    for (var i = 0; i < PROJECTS.length; i++) { if (PROJECTS[i].slug === slug) idx = i; }
    var p = PROJECTS[idx];
    document.title = p.title + ' \u2014 ' + SITE.name;
    var color = accent(p);
    ['.p-head', '.hero-media', '.p-kpis', '.p-body', '.beats-block', '.pn'].forEach(function (sel) {
      var el = $(sel); if (el) el.style.setProperty('--accent', color);
    });

    $('#p-head').innerHTML =
      '<a class="crumb" href="index.html#work">&larr; Back to selected work</a>' +
      '<span class="label">Project ' + pad(idx + 1) + ' &middot; ' + esc(p.type) + ' &middot; ' + esc(p.year) + '</span>' +
      '<h1>' + esc(p.title) + '</h1>' +
      '<p class="summary">' + esc(p.summary) + '</p>' +
      (p.org ? '<p class="affil">' + esc(p.position || '') + (p.position ? ', ' : '') + esc(p.org) + '</p>' : '') +
      '<dl class="meta">' +
        '<div><dt>Role</dt><dd>' + esc(p.role) + '</dd></div>' +
        '<div><dt>Timeline</dt><dd>' + esc(p.when) + '</dd></div>' +
        '<div><dt>Where</dt><dd>' + esc(p.where) + '</dd></div>' +
        '<div><dt>Team and partners</dt><dd>' + esc(p.team) + '</dd></div>' +
      '</dl>';

    var h = p.images.hero;
    $('#p-hero').innerHTML = media(h, 'wide') + (!h.src && !h.html ? '<p class="media-cap label" style="margin-top:10px">Fig. 1 &mdash; [Caption]</p>' : '');

    $('#p-kpis').style.setProperty('--n', Math.min(4, Math.max(1, p.metrics.length)));
    $('#p-kpis').innerHTML = p.metrics.map(function (m) {
      return '<li><strong' + (m.value.length > 6 ? ' class="long"' : '') + '>' + esc(m.value) + '</strong><span>' + esc(m.label) + '</span></li>';
    }).join('');

    // approach items: a string is a paragraph; an array is a bullet list
    var approach = p.approach.map(function (t) {
      if (Array.isArray(t)) return '<ul class="copy-list">' + t.map(function (li) { return '<li>' + rich(li) + '</li>'; }).join('') + '</ul>';
      return '<p class="copy">' + rich(t) + '</p>';
    }).join('');
    $('#p-main').innerHTML =
      '<div><h2>The problem</h2><p class="problem">' + esc(p.problem) + '</p>' +
        (p.context ? '<p class="context">' + esc(p.context) + '</p>' : '') + '</div>' +
      (p.scope ? '<div><h2>Scope</h2><ul class="scope">' + p.scope.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' : '') +
      '<div><h2>The approach</h2>' + approach + '</div>';
    // approach graphics run the full content width, under both columns
    $('#p-wide').innerHTML = approachMedia(p.images.approach);
    $('#p-after').innerHTML =
      '<h2>What it left behind</h2><p class="copy">' + esc(p.output) + '</p>' +
        (p.images.output ? '<div class="single">' + media(p.images.output, 'r169') + '</div>' : '');

    var strong = topTwo(p.scores);
    $('#p-side').innerHTML =
      '<p class="label">Sutra profile</p>' + radar(p.scores) +
      '<p class="note">' + esc(strongLine(p.scores)) + '. Numbers refer to the six sutras on the homepage.</p>' +
      (p.tools ? '<div class="side-tools"><p class="label">Tools and methods</p><ul class="chips">' + p.tools.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' : '') +
      (p.press && p.press.length && p.press.length < 3 ? '<div class="side-press"><p class="label">Recognition</p>' + p.press.map(rcHtml).join('') + '</div>' : '');
    if (p.press && p.press.length >= 3) {
      $('#p-after').insertAdjacentHTML('beforeend', '<h2 class="press-h">Recognition</h2><ul class="rcards">' + p.press.map(function (r) { return '<li>' + rcHtml(r) + '</li>'; }).join('') + '</ul>');
    }

    var nb = p.beats.length;
    if (!nb) { var bb = $('.beats-block'); if (bb) bb.style.display = 'none'; }
    $('#beats-title').textContent = (['No', 'One', 'Two', 'Three', 'Four'][nb] || nb) + (nb === 1 ? ' moment' : ' moments') + ' where the method mattered.';
    $('#p-beats').innerHTML = p.beats.map(function (b) {
      var s = SUTRAS[b.sutra - 1];
      return '<li class="beat">' +
        '<div class="from"><p class="label">The myth we faced</p><p class="myth">' + esc(s.myth) + '</p></div>' +
        '<div class="via"><p class="label">Sutra ' + pad(b.sutra) + '</p><p class="rule">' + esc(s.sutra) + '</p></div>' +
        '<div class="to"><p class="label">What changed</p><p class="change">' + esc(b.change) + '</p></div></li>';
    }).join('');

    // Previous / next (wraps around)
    if (PROJECTS.length > 1) {
      var prev = PROJECTS[(idx - 1 + PROJECTS.length) % PROJECTS.length];
      var next = PROJECTS[(idx + 1) % PROJECTS.length];
      var pi = (idx - 1 + PROJECTS.length) % PROJECTS.length;
      var ni = (idx + 1) % PROJECTS.length;
      $('#pn').innerHTML =
        '<div class="pn-grid">' +
          '<a class="prev" style="--accent:' + accent(prev) + '" href="' + projectUrl(prev) + '"><span class="dir">&larr; Previous project</span><span class="idx">' + pad(pi + 1) + '</span><span class="t">' + esc(prev.title) + '</span></a>' +
          '<a class="next" style="--accent:' + accent(next) + '" href="' + projectUrl(next) + '"><span class="dir">Next project &rarr;</span><span class="idx">' + pad(ni + 1) + '</span><span class="t">' + esc(next.title) + '</span></a>' +
        '</div>' +
        '<p class="pn-all"><a href="index.html#work">All selected work</a></p>';
    }
  }

  fillSite();
  var page = document.body.getAttribute('data-page');
  if (page === 'home') initHome();
  if (page === 'project') initProject();
})();
