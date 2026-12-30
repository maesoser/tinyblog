// tinyblog 404 page: a flashlight that reveals the latest posts.
// Desktop: the light follows the pointer. Touch: one sweep, then the page stays lit.
(function () {
  var nf = document.getElementById('nf');
  var stage = document.getElementById('nf-stage');
  if (!nf) return;
  var light = nf.querySelector('.nf-light');
  var hint = nf.querySelector('.nf-hint');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (!stage) { nf.classList.add('lit'); return; }

  var R = touch ? 90 : 120;
  var tx = 0, ty = 0, x = 0, y = 0, tr = 0, r = 0, raf = 0, sweeping = false;

  function offsets() {
    var n = nf.getBoundingClientRect(), s = stage.getBoundingClientRect();
    nf.style.setProperty('--sx', (s.left - n.left) + 'px');
    nf.style.setProperty('--sy', (s.top - n.top) + 'px');
  }
  function apply() {
    nf.style.setProperty('--lx', x + 'px');
    nf.style.setProperty('--ly', y + 'px');
    nf.style.setProperty('--lr', r + 'px');
    nf.style.setProperty('--lo', Math.min(r / R, 1).toFixed(3));
  }
  function tick() {
    raf = 0;
    var k = reduce.matches ? 1 : 0.22;
    var kr = reduce.matches ? 1 : (tr > r ? 0.2 : 0.35);
    x += (tx - x) * k; y += (ty - y) * k; r += (tr - r) * kr;
    if (Math.abs(r - tr) < 0.3) r = tr;
    apply();
    if (Math.abs(tx - x) > 0.3 || Math.abs(ty - y) > 0.3 || r !== tr) raf = requestAnimationFrame(tick);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }

  // Mirror hover from the real (unlit) rows onto the lit copy
  var real = stage.querySelectorAll('.nf-real .home-row');
  var copies = stage.querySelectorAll('.nf-copy .home-row');
  real.forEach(function (row, i) {
    row.addEventListener('mouseenter', function () { if (copies[i]) copies[i].classList.add('is-hover'); });
    row.addEventListener('mouseleave', function () { if (copies[i]) copies[i].classList.remove('is-hover'); });
  });

  if (!touch) {
    offsets();
    addEventListener('resize', offsets);
    nf.addEventListener('pointermove', function (e) {
      var b = nf.getBoundingClientRect();
      tx = e.clientX - b.left; ty = e.clientY - b.top;
      offsets();
      if (tr === 0) { x = tx; y = ty; }
      tr = R; kick();
    });
    nf.addEventListener('pointerleave', function () { tr = 0; kick(); });
    return;
  }

  // Touch: sweep once along the stage, then leave the page lit.
  if (hint) hint.textContent = "Here is what's nearby.";
  if (reduce.matches) { nf.classList.add('lit'); return; }
  nf.classList.remove('lit');
  offsets();
  function sweep() {
    if (sweeping) return;
    sweeping = true;
    var n = nf.getBoundingClientRect(), s = stage.getBoundingClientRect();
    var left = s.left - n.left, width = s.width, midY = s.top - n.top + s.height / 2, h = s.height;
    var DUR = 2600, t0 = performance.now();
    (function step(now) {
      var t = Math.min((now - t0) / DUR, 1);
      var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      x = left - R * 0.4 + e * (width + R * 0.8);
      y = midY + Math.sin(e * Math.PI * 3) * h * 0.3;
      r = R * Math.max(Math.min(t / 0.1, (1 - t) / 0.12, 1), 0);
      apply();
      if (t < 1) requestAnimationFrame(step);
      else { r = 0; apply(); nf.classList.add('lit'); sweeping = false; }
    })(t0);
  }
  setTimeout(sweep, 1200);
})();
