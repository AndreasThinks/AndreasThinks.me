// The homepage atlas, full screen. A button in the atlas's corner grows the map out of its box
// to fill the screen: the same terminal screen, larger, with topics drawn as dotted contour
// "hills", every post as a ◆, and a list beside it of the posts in view. Brush the years along
// the bottom, pick a topic to fly to its hill, or step through posts with ←/→ and open one with ⏎.
// Esc, the close button or the browser's back button shrinks it back into the rail (#map links to it).
// It needs the full d3 (includes/d3.min.js), which only loads once someone reaches for the button.
// Posts, dates and excerpts come from the Blog Feed listing; topics and links from post-map.json.
(function () {
const plot = document.querySelector('.atlas-plot');
if (!plot) return;
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const K = (t) => `var(--atlas-k${(t % 5) + 1})`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (h) => { let s = (h || '').replace(/^https?:\/\/[^/]+\//, '').replace(/^(\.\/|\/)+/, '').replace(/index\.html$/, ''); try { s = decodeURIComponent(s); } catch (e) {} return s; };
let fmt, DATA = null, loading = null;

// load the full d3 and gather the data, once
function load() {
  if (loading) return loading;
  const lib = window.d3 && d3.contourDensity ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = new URL('includes/d3.min.js', document.baseURI).href; s.onload = ok; s.onerror = no;
    document.head.append(s);
  });
  const map = fetch(new URL('post-map.json', document.baseURI)).then((r) => r.json());
  loading = Promise.all([lib, map]).then(([, m]) => {
    fmt = d3.utcFormat('%d %b %Y');
    const topicOf = new Map(m.posts.map((p) => [norm(p.href), p]));
    const items = [...document.querySelectorAll('#listing-blog-listings .quarto-post')];
    const posts = [];
    items.forEach((el) => {
      const a = el.querySelector('.listing-title a'); if (!a) return;
      const mp = topicOf.get(norm(a.getAttribute('href'))); if (!mp) return;
      const sub = el.querySelector('.listing-subtitle a')?.textContent.trim() || '';
      const desc = el.querySelector('.listing-description a')?.textContent.trim() || '';
      posts.push({ i: posts.length, key: norm(mp.href), title: a.textContent.trim(), url: a.href, topic: mp.topic,
        d: new Date(+el.dataset.listingDateSort), mins: +el.dataset.listingReadingTimeSort || 1, ex: sub || desc });
    });
    const idx = new Map(posts.map((p) => [p.key, p.i]));
    const edges = m.edges.map(([a, b, w]) => [idx.get(norm(m.posts[a].href)), idx.get(norm(m.posts[b].href)), w]).filter(([a, b]) => a != null && b != null);
    const projects = [...document.querySelectorAll('.proj-list li')].map((li) => ({ href: li.querySelector('.proj-name')?.href, name: li.querySelector('.proj-name')?.innerHTML || '', line: li.querySelector('.proj-line')?.textContent || '' }));
    DATA = { topics: m.topics, posts, edges, projects };
  });
  return loading;
}

const holder = document.createElement('div');
holder.innerHTML = `<div class="atlas-full" hidden role="dialog" aria-modal="true" aria-label="The full map of this blog">
  <div class="terrain">
    <div class="map-wrap">
      <svg id="map" role="img" aria-label="A topographic map of every post on this blog. Each hill is a topic, each dot a post. The same posts are listed beside the map."></svg>
      <div class="map-head"><div class="legend" aria-label="Show one topic"></div></div>
      <div class="zoomctl"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">−</button><button type="button" data-z="fit" aria-label="Show the whole map">⤢</button></div>
      <div class="timebar"><span class="tb-cap">when</span><svg id="tb"></svg><span class="tb-sel">all years</span></div>
      <div class="tip" hidden></div>
      <div class="atlas-status" aria-live="polite"></div>
    </div>
    <div class="panel">
      <div class="p-top"><span class="p-k atlas-cap"><span class="t-cmd">$ atlas --full</span><span class="t-cur" aria-hidden="true"></span></span><button type="button" class="af-close" aria-label="Close the map">close <kbd>esc</kbd> ✕</button></div>
      <div class="p-head"><h2>📮 In view</h2><span class="p-count"></span></div>
      <p class="p-hint">The list follows the map. Zoom into a hill to read its posts, or brush the years along the bottom.</p>
      <ol class="p-list"></ol>
      <div class="p-proj"><h5 class="quarto-listing-category-title">Recent projects</h5><ul></ul></div>
    </div>
  </div>
</div>`;
document.body.append(holder.firstElementChild);

function initTerrain(root, DATA) {
const { posts, topics, edges, projects } = DATA;
const svg = d3.select(root.querySelector('#map')), wrap = root.querySelector('.map-wrap');
const WW = 1000, WH = 720;
// --- layout: topics sit on a ring, related posts pull together
const ctr = topics.map((_, t) => { const a = -Math.PI / 2 + t * 2 * Math.PI / topics.length; return [WW / 2 + Math.cos(a) * 250, WH / 2 + Math.sin(a) * 200]; });
posts.forEach((p) => { const c = ctr[p.topic]; p.x = c[0] + (p.i % 5 - 2) * 9; p.y = c[1] + ((p.i * 7) % 5 - 2) * 9; });
const links = edges.map(([a, b, w]) => ({ source: posts[a], target: posts[b], w }));
const sim = d3.forceSimulation(posts)
  .force('link', d3.forceLink(links).distance((l) => l.source.topic === l.target.topic ? 46 : 150).strength((l) => l.source.topic === l.target.topic ? 0.35 : 0.03))
  .force('x', d3.forceX((p) => ctr[p.topic][0]).strength(0.12))
  .force('y', d3.forceY((p) => ctr[p.topic][1]).strength(0.12))
  .force('charge', d3.forceManyBody().strength(-90))
  .force('collide', d3.forceCollide(24)).stop();
for (let i = 0; i < 500; i++) sim.tick();
const r = (p) => 4 + Math.sqrt(p.mins) * 1.3;

// --- drawing
const defs = svg.append('defs');
const world = svg.append('g');
const dens = (pts, bw, n) => d3.contourDensity().x((p) => p.x).y((p) => p.y).weight((p) => 1 + p.mins / 6).size([WW, WH]).cellSize(3).bandwidth(bw).thresholds(n)(pts);
const path = d3.geoPath();
world.append('g').attr('class', 'relief').selectAll('path').data(dens(posts, 60, 18)).join('path').attr('d', path);
const hills = world.append('g').selectAll('g').data(topics.map((name, t) => ({ name, t, ps: posts.filter((p) => p.topic === t) })).filter((h) => h.ps.length))
  .join('g').attr('class', 'hill');
hills.each(function (h) {
  const cs = dens(h.ps, 30, 7);
  d3.select(this).selectAll('path').data(cs).join('path').attr('d', path)
    .style('fill', K(h.t)).style('fill-opacity', (c, i) => 0.012 + i * 0.006)
    .style('stroke', K(h.t)).style('stroke-opacity', (c, i) => 0.4 + i * 0.09).style('stroke-width', 1.6).style('stroke-dasharray', '0.1 5').style('stroke-linecap', 'round');
});
const trails = world.append('g').selectAll('path').data(links).join('path').attr('class', 'trail')
  .attr('d', (l) => { const mx = (l.source.x + l.target.x) / 2, my = (l.source.y + l.target.y) / 2, dx = l.target.x - l.source.x, dy = l.target.y - l.source.y; return `M${l.source.x},${l.source.y}Q${mx - dy * 0.15},${my + dx * 0.15} ${l.target.x},${l.target.y}`; });
const terr = world.append('g').selectAll('text').data(hills.data()).join('text').attr('class', 'terr')
  .attr('x', (h) => d3.mean(h.ps, (p) => p.x)).attr('y', (h) => d3.min(h.ps, (p) => p.y) - 34)
  .style('fill', (h) => K(h.t)).text((h) => `┤ ${h.name.toLowerCase()} ├`);
const latest = new Set(posts.slice(0, 5));
const nodes = world.append('g').selectAll('g').data(posts).join('g').attr('class', 'post').attr('transform', (p) => `translate(${p.x},${p.y})`);
const dia = (s) => `M0,${-s}L${s},0L0,${s}L${-s},0Z`;
nodes.append('path').attr('class', 'halo').attr('d', (p) => dia(r(p) + 7));
nodes.append('path').attr('class', 'dot').attr('d', (p) => dia(r(p) * 1.15)).style('fill', (p) => K(p.topic))
  .attr('tabindex', 0).attr('role', 'link').attr('aria-label', (p) => p.title);
const lbl = nodes.append('text').attr('x', (p) => r(p) * 1.15 + 6).attr('dy', '0.35em').text((p) => p.title.length > 44 ? p.title.slice(0, 42) + '…' : p.title);
const pings = world.append('g');

// --- zoom
let k = 1;
const zoom = d3.zoom().scaleExtent([0.6, 6]).on('zoom', (e) => {
  world.attr('transform', e.transform); k = e.transform.k;
  nodes.select('.dot').attr('d', (p) => dia(r(p) * 1.15 / Math.sqrt(k)));
  nodes.select('.halo').attr('d', (p) => dia((r(p) + 7) / Math.sqrt(k)));
  lbl.attr('x', (p) => (r(p) * 1.15 + 6) / Math.sqrt(k)).style('font-size', `${10.5 / k}px`).style('stroke-width', `${3 / k}px`)
    .style('opacity', (p) => (k > 1.7 || latest.has(p) || p === hot) ? 1 : 0);
  terr.style('font-size', `${11.5 / Math.sqrt(k)}px`).style('stroke-width', `${4 / k}px`);
  schedule();
});
svg.call(zoom).on('dblclick.zoom', null);
function fitT() {
  const W = wrap.clientWidth, H = wrap.clientHeight;
  const [x0, x1] = d3.extent(posts, (p) => p.x), [y0, y1] = d3.extent(posts, (p) => p.y);
  const s = Math.min((W - 160) / (x1 - x0 + 260), (H - 170) / (y1 - y0 + 120));
  return d3.zoomIdentity.translate(W / 2, H / 2 - 8).scale(s).translate(-(x0 + x1) / 2 - 40, -(y0 + y1) / 2 + 10);
}
function fit(dur = 0) { const t = fitT(); (dur ? svg.transition().duration(dur) : svg).call(zoom.transform, t); }
// a transform that squeezes the whole map into a rectangle (x, y, w, h) inside the map pane
function boxT(x, y, w, h) {
  const [x0, x1] = d3.extent(posts, (p) => p.x), [y0, y1] = d3.extent(posts, (p) => p.y);
  const s = Math.min((w - 20) / (x1 - x0 + 60), (h - 30) / (y1 - y0 + 60));
  return d3.zoomIdentity.translate(x + w / 2, y + h / 2).scale(s).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
}
root.querySelector('.zoomctl').addEventListener('click', (e) => {
  const z = e.target.closest('button')?.dataset.z; if (!z) return;
  if (z === 'fit') fit(600); else svg.transition().duration(300).call(zoom.scaleBy, z === 'in' ? 1.6 : 1 / 1.6);
});

// --- filters: topic and years
let topicOn = -1, years = null;
const ok = (p) => (topicOn < 0 || p.topic === topicOn) && (!years || (p.d >= years[0] && p.d <= years[1]));
const legend = d3.select(root.querySelector('.legend')).selectAll('button').data(hills.data()).join('button').attr('type', 'button').attr('aria-pressed', 'false')
  .html((h) => `<i style="background:${K(h.t)}"></i>${esc(h.name.toLowerCase())} <span>${h.ps.length}</span>`)
  .on('click', (e, h) => {
    topicOn = topicOn === h.t ? -1 : h.t;
    legend.attr('aria-pressed', (x) => x.t === topicOn);
    apply();
    if (topicOn >= 0) { // fly to the hill
      const ps = h.ps, W = wrap.clientWidth, H = wrap.clientHeight;
      const [x0, x1] = d3.extent(ps, (p) => p.x), [y0, y1] = d3.extent(ps, (p) => p.y);
      const s = Math.min(3, Math.min((W - 300) / (x1 - x0 + 120), (H - 220) / (y1 - y0 + 80)));
      svg.transition().duration(REDUCE ? 0 : 750).call(zoom.transform, d3.zoomIdentity.translate(W / 2, H / 2).scale(s).translate(-(x0 + x1) / 2 - 30, -(y0 + y1) / 2));
    } else fit(600);
  });
function apply() {
  nodes.classed('off', (p) => !ok(p));
  hills.classed('off', (h) => topicOn >= 0 && h.t !== topicOn);
  trails.style('display', (l) => ok(l.source) && ok(l.target) ? null : 'none');
  schedule();
}

// time bar: posts per half-year, brush to choose a span
const tb = d3.select(root.querySelector('#tb'));
function drawTime() {
  tb.selectAll('*').remove();
  const W = tb.node().clientWidth, H = 44;
  const x = d3.scaleTime().domain([new Date(2020, 0, 1), new Date(2027, 0, 1)]).range([0, W]);
  const bins = d3.bin().value((p) => p.d).domain(x.domain()).thresholds(d3.timeMonth.every(3).range(...x.domain()))(posts);
  const y = d3.scaleLinear().domain([0, d3.max(bins, (b) => b.length)]).range([0, 26]);
  tb.append('g').selectAll('rect').data(bins).join('rect').attr('class', 'bar')
    .attr('x', (b) => x(b.x0) + 1).attr('width', (b) => Math.max(1, x(b.x1) - x(b.x0) - 2)).attr('y', (b) => 28 - y(b.length)).attr('height', (b) => y(b.length)).attr('rx', 1);
  tb.append('g').selectAll('text').data(d3.range(2020, 2027)).join('text').attr('x', (yr) => x(new Date(yr, 6, 1))).attr('y', 42).text((d) => d);
  const brush = d3.brushX().extent([[0, 0], [W, 30]]).on('brush end', (e) => {
    years = e.selection ? e.selection.map(x.invert) : null;
    tb.selectAll('.bar').classed('in', (b) => years && b.x1 > years[0] && b.x0 < years[1]);
    root.querySelector('.tb-sel').textContent = years ? `${d3.timeFormat('%b %Y')(years[0])} – ${d3.timeFormat('%b %Y')(years[1])}` : 'all years';
    apply();
  });
  tb.append('g').call(brush);
}

// --- hover, tooltip, pings
let hot = null;
const tip = root.querySelector('.tip');
const status = root.querySelector('.atlas-status');
function setStatus() {
  const vis = posts.filter(ok).sort((a, b) => b.d - a.d), i = hot ? vis.indexOf(hot) + 1 : 0;
  const where = hot ? topics[hot.topic] : topicOn >= 0 ? topics[topicOn] : 'atlas';
  status.innerHTML = `<b>${hot ? 'VISUAL' : 'NORMAL'}</b><span>${esc(where.toLowerCase())}</span>` +
    `<span class="s-title">${hot ? `"${esc(hot.title)}"` : `${vis.length} posts · ${shownN} in view`}</span>` +
    `<span class="s-keys">${hot ? '⏎ open · ' : ''}←→ browse · esc close</span><span class="s-pos">${i || '-'}/${vis.length}</span>`;
}
let shownN = posts.length;
function setHot(p, from) {
  hot = p; setStatus();
  nodes.classed('on', (q) => q === p);
  trails.classed('on', (l) => p && (l.source === p || l.target === p));
  lbl.style('opacity', (q) => (k > 1.7 || latest.has(q) || q === p) ? 1 : 0);
  root.querySelectorAll('.p-list li').forEach((li) => li.classList.toggle('on', p && +li.dataset.i === p.i));
  if (p && from === 'map') {
    const [sx, sy] = d3.zoomTransform(svg.node()).apply([p.x, p.y]);
    tip.hidden = false;
    tip.innerHTML = `<b>${esc(p.title)}</b><div class="m">${fmt(p.d)} · ${p.mins} min · ${esc(topics[p.topic].toLowerCase())}</div><p>${esc(p.ex)}</p>`;
    const W = wrap.clientWidth;
    tip.style.left = Math.min(W - 316, sx + 16) + 'px'; tip.style.top = Math.max(60, sy - 20) + 'px';
  } else tip.hidden = true;
}
function ping(p) {
  if (REDUCE) return;
  pings.append('path').attr('class', 'ping').attr('transform', `translate(${p.x},${p.y})`).attr('d', dia(r(p) / Math.sqrt(k))).style('stroke-width', 1.5).style('opacity', 1)
    .transition().duration(900).ease(d3.easeCubicOut).attr('d', dia(r(p) / Math.sqrt(k) + 30 / k)).style('opacity', 0).remove();
}
nodes.on('pointerenter', (e, p) => { setHot(p, 'map'); ping(p); }).on('pointerleave', () => setHot(null))
  .on('click', (e, p) => { location.href = p.url; })
  .on('keydown', (e, p) => { if (e.key === 'Enter') location.href = p.url; })
  .on('focus', (e, p) => setHot(p, 'map')).on('blur', () => setHot(null));

// --- the list follows the map
const list = root.querySelector('.p-list'), count = root.querySelector('.p-count');
let pend = 0, shown = '';
function schedule() { cancelAnimationFrame(pend); pend = requestAnimationFrame(syncList); }
function syncList() {
  const t = d3.zoomTransform(svg.node()), W = wrap.clientWidth, H = wrap.clientHeight;
  const vis = posts.filter((p) => { const [sx, sy] = t.apply([p.x, p.y]); return ok(p) && sx > 0 && sx < W && sy > 50 && sy < H - 70; });
  vis.sort((a, b) => b.d - a.d);
  const key = vis.map((p) => p.i).join(',');
  count.textContent = `${vis.length} of ${posts.length} posts`; shownN = vis.length; setStatus();
  if (key === shown) return; shown = key;
  list.innerHTML = vis.length ? vis.map((p) => `<li data-i="${p.i}"><a class="t" href="${p.url}">${esc(p.title)}</a>
    <div class="m"><i style="background:${K(p.topic)}"></i>${fmt(p.d)} · ${p.mins} min<button type="button" data-find="${p.i}" title="Find on the map">⌖ find</button></div>
    <div class="x"><span>${esc(p.ex)}</span></div></li>`).join('') : '<li class="p-empty">Nothing here. Zoom out, or clear the filters.</li>';
}
list.addEventListener('pointerover', (e) => { const li = e.target.closest('li[data-i]'); if (li && hot !== posts[+li.dataset.i]) { setHot(posts[+li.dataset.i], 'list'); ping(posts[+li.dataset.i]); } });
list.addEventListener('pointerleave', () => setHot(null));
list.addEventListener('click', (e) => {
  const b = e.target.closest('[data-find]'); if (!b) return;
  const p = posts[+b.dataset.find], W = wrap.clientWidth, H = wrap.clientHeight, s = Math.max(k, 2.6);
  svg.transition().duration(REDUCE ? 0 : 700).call(zoom.transform, d3.zoomIdentity.translate(W / 2, H / 2).scale(s).translate(-p.x, -p.y)).on('end', () => { setHot(p, 'map'); ping(p); });
});

// projects
root.querySelector('.p-proj ul').innerHTML = projects.map((p) => `<li><a href="${p.href}">${p.name}</a><small>${esc(p.line.split(/[.,]/)[0])}</small></li>`).join('');

root.addEventListener('keydown', (e) => {
  if (e.target.closest('input, select')) return;
  const vis = posts.filter(ok).sort((a, b) => b.d - a.d); if (!vis.length) return;
  const i = vis.indexOf(hot);
  let n = null;
  if (['ArrowRight', 'ArrowDown', 'l', 'j'].includes(e.key)) n = vis[(i + 1) % vis.length];
  else if (['ArrowLeft', 'ArrowUp', 'h', 'k'].includes(e.key)) n = vis[(i - 1 + vis.length) % vis.length];
  else if (e.key === 'Enter' && hot && !e.target.closest('a, button')) { location.href = hot.url; return; }
  if (!n) return;
  e.preventDefault();
  const W = wrap.clientWidth, H = wrap.clientHeight, s = Math.max(k, 2.2);
  svg.transition().duration(REDUCE ? 0 : 450).call(zoom.transform, d3.zoomIdentity.translate(W / 2, H / 2).scale(s).translate(-n.x, -n.y)).on('end', () => { setHot(n, 'map'); ping(n); });
});
drawTime(); fit(); apply(); setStatus();
let rt; addEventListener('resize', () => { if (root.hidden) return; clearTimeout(rt); rt = setTimeout(() => { drawTime(); fit(); }, 150); });
return { svg, zoom, fitT, boxT, wrap, legend, setTopic: (t) => { const b = legend.filter((h) => h.t === t); if (!b.empty()) b.dispatch('click'); }, redraw: () => { drawTime(); } };
}


const full = document.querySelector('.atlas-full');
// the button on the small atlas
const btn = document.createElement('button');
btn.type = 'button'; btn.className = 'atlas-expand'; btn.setAttribute('aria-label', 'Open the full map');
btn.innerHTML = '<span>full map</span><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M7.5 1.5h3v3M4.5 10.5h-3v-3M10.5 1.5 7 5M1.5 10.5 5 7"/></svg>';
plot.append(btn);
let T = null, open = false;
const EASE = 'cubic-bezier(.65,0,.25,1)', DUR = REDUCE ? 0 : 700;
function rectInset() {
  const r = plot.getBoundingClientRect();
  return { r, clip: `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 4px)` };
}
async function show() {
  if (open) return; open = true;
  btn.classList.add('busy');
  try { await load(); } catch (e) { open = false; btn.classList.remove('busy'); return; }
  btn.classList.remove('busy');
  if (!open) return;
  const { r, clip } = rectInset();
  full.hidden = false; full.classList.add('small');
  document.documentElement.classList.add('af-open');
  if (!T) T = initTerrain(full, DATA);
  T.redraw();
  // start with the whole map squeezed into the small atlas, then grow it to fill the screen
  const mr = T.wrap.getBoundingClientRect();
  T.svg.interrupt().call(T.zoom.transform, T.boxT(r.left - mr.left, r.top - mr.top, r.width, r.height - 22));
  full.style.transition = 'none'; full.style.clipPath = clip;
  full.getBoundingClientRect();
  full.style.transition = `clip-path ${DUR}ms ${EASE}`; full.style.clipPath = 'inset(0px 0px 0px 0px round 0px)';
  requestAnimationFrame(() => full.classList.remove('small'));
  T.svg.transition().duration(DUR + 100).ease(d3.easeCubicInOut).call(T.zoom.transform, T.fitT());
  const on = document.querySelector('.atlas-keys button[aria-pressed="true"]');
  if (on) setTimeout(() => T.setTopic(+on.dataset.t), DUR + 150);
  if (location.hash !== '#map') history.pushState({ map: 1 }, '', '#map');
  setTimeout(() => full.querySelector('.af-close').focus({ preventScroll: true }), DUR);
}
function hide(fromPop) {
  if (!open) return; open = false;
  const { r, clip } = rectInset(), mr = T.wrap.getBoundingClientRect();
  full.classList.add('small');
  full.style.clipPath = clip;
  T.svg.transition().duration(DUR).ease(d3.easeCubicInOut).call(T.zoom.transform, T.boxT(r.left - mr.left, r.top - mr.top, r.width, r.height - 22));
  setTimeout(() => { full.hidden = true; full.style.clipPath = ''; document.documentElement.classList.remove('af-open'); btn.focus({ preventScroll: true }); }, DUR);
  if (!fromPop && location.hash === '#map') history.back();
}
btn.addEventListener('click', (e) => { e.stopPropagation(); show(); });
// start fetching as soon as someone reaches for the button
['pointerenter', 'focus', 'touchstart'].forEach((ev) => btn.addEventListener(ev, () => { load().catch(() => {}); }, { passive: true, once: true }));
full.querySelector('.af-close').addEventListener('click', () => hide());
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && open) { e.preventDefault(); hide(); }
  if (!open && e.key.toLowerCase() === 'f' && document.activeElement?.id === 'post-atlas') { e.preventDefault(); show(); }
});
addEventListener('popstate', () => { if (open && location.hash !== '#map') hide(true); else if (!open && location.hash === '#map') show(); });
if (location.hash === '#map') setTimeout(show, 400);

})();
