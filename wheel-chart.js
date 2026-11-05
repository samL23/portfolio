/* Stress–strain chart. Dependency-free SVG. Data comes from assets/tensile_data.js */
(function () {
  const root = document.getElementById('tensile-chart');
  if (!root || !window.TENSILE) return;

  const series = window.TENSILE.series.filter(s => s.data.length > 1);
  if (!series.length) return;

  const NS = 'http://www.w3.org/2000/svg';
  const W = 800, H = 440, M = { l: 58, r: 24, t: 24, b: 56 };
  const iw = W - M.l - M.r, ih = H - M.t - M.b;

  const niceStep = (range, n) => {
    const raw = range / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  };
  const all = series.flatMap(s => s.data);
  const xStep = niceStep(Math.max(...all.map(d => d[0])), 6);
  const yStep = niceStep(Math.max(...all.map(d => d[1])), 5);
  const xMax = Math.ceil(Math.max(...all.map(d => d[0])) / xStep) * xStep;
  const yMax = Math.ceil(Math.max(...all.map(d => d[1])) / yStep) * yStep;
  const sx = x => M.l + (x / xMax) * iw;
  const sy = y => M.t + ih - (y / yMax) * ih;

  const el = (name, attrs = {}, parent) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  // Legend
  const legend = document.createElement('div');
  legend.className = 'tc-legend';
  series.forEach(s => {
    legend.insertAdjacentHTML('beforeend',
      `<span><i style="background:${s.color}"></i>${s.name}</span>`);
  });
  root.appendChild(legend);

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img',
    'aria-label': 'Average stress–strain curves from tensile tests' }, root);

  // Grid + ticks
  const g = el('g', {}, svg);
  for (let y = 0; y <= yMax + 1e-9; y += yStep) {
    el('line', { x1: M.l, x2: W - M.r, y1: sy(y), y2: sy(y), class: 'tc-grid' }, g);
    const t = el('text', { x: M.l - 10, y: sy(y) + 4, class: 'tc-tick', 'text-anchor': 'end' }, g);
    t.textContent = +y.toFixed(2);
  }
  for (let x = 0; x <= xMax + 1e-9; x += xStep) {
    const t = el('text', { x: sx(x), y: H - M.b + 22, class: 'tc-tick', 'text-anchor': 'middle' }, g);
    t.textContent = +x.toFixed(2);
  }
  el('line', { x1: M.l, x2: W - M.r, y1: sy(0), y2: sy(0), class: 'tc-axis' }, g);
  const xl = el('text', { x: M.l + iw / 2, y: H - 10, class: 'tc-label', 'text-anchor': 'middle' }, g);
  xl.textContent = 'Strain (mm/mm)';
  const yl = el('text', { transform: `translate(14 ${M.t + ih / 2}) rotate(-90)`, class: 'tc-label', 'text-anchor': 'middle' }, g);
  yl.textContent = 'Stress (MPa)';

  // Curves
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paths = series.map(s => {
    const d = s.data.map((p, i) => (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1)).join('');
    const area = el('path', { d: d + `L${sx(s.data.at(-1)[0])} ${sy(0)}L${sx(0)} ${sy(0)}Z`,
      fill: s.color, 'fill-opacity': 0.07 }, svg);
    const p = el('path', { d, class: 'tc-line', stroke: s.color }, svg);
    return { p, area };
  });

  if (!reduce) {
    const run = () => paths.forEach(({ p, area }) => {
      const len = p.getTotalLength();
      p.style.strokeDasharray = len;
      p.style.strokeDashoffset = len;
      area.style.opacity = 0;
      p.getBoundingClientRect();
      p.style.transition = 'stroke-dashoffset 1.4s cubic-bezier(.22,1,.36,1)';
      area.style.transition = 'opacity 1.2s ease 0.4s';
      p.style.strokeDashoffset = 0;
      area.style.opacity = 1;
    });
    new IntersectionObserver((es, o) => {
      if (es[0].isIntersecting) { run(); o.disconnect(); }
    }, { threshold: 0.3 }).observe(root);
  }

  // Hover
  const cross = el('line', { y1: M.t, y2: M.t + ih, class: 'tc-cross', opacity: 0 }, svg);
  const dots = series.map(s => el('circle', { r: 5, fill: s.color, class: 'tc-dot', opacity: 0 }, svg));
  const tip = document.createElement('div');
  tip.className = 'tc-tip';
  root.appendChild(tip);

  const nearest = (data, x) => {
    let lo = 0, hi = data.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; data[m][0] < x ? lo = m : hi = m; }
    return Math.abs(data[lo][0] - x) < Math.abs(data[hi][0] - x) ? data[lo] : data[hi];
  };

  const move = e => {
    const r = svg.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * W;
    if (vx < M.l || vx > W - M.r) return leave();
    const x = ((vx - M.l) / iw) * xMax;
    let html = '';
    series.forEach((s, i) => {
      const [px, py] = nearest(s.data, x);
      dots[i].setAttribute('cx', sx(px)); dots[i].setAttribute('cy', sy(py));
      dots[i].setAttribute('opacity', 1);
      html += `<div><i style="background:${s.color}"></i>${s.name}: <b>${py.toFixed(2)} MPa</b></div>`;
    });
    const first = nearest(series[0].data, x);
    cross.setAttribute('x1', sx(first[0])); cross.setAttribute('x2', sx(first[0]));
    cross.setAttribute('opacity', 1);
    tip.innerHTML = `<small>Strain ${first[0].toFixed(2)}</small>${html}`;
    tip.style.opacity = 1;
    const left = (sx(first[0]) / W) * r.width;
    tip.style.left = Math.min(Math.max(left + 14, 0), r.width - tip.offsetWidth) + 'px';
  };
  const leave = () => {
    cross.setAttribute('opacity', 0);
    dots.forEach(d => d.setAttribute('opacity', 0));
    tip.style.opacity = 0;
  };
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerleave', leave);
})();