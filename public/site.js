// tinyblog public site: hero ribbon (WebGL), headline lens, scroll drift.
// Runs only on pages that have a .hero element. Values come from DESIGN.md.
(function () {
  var hero = document.querySelector('.hero');
  if (!hero) return;
  var canvas = hero.querySelector('canvas.ribbon');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // ── Gradient: OKLab blend into a lookup texture ───────────────────────────
  var STOPS = ['#07080F', '#1F4BFF', '#FFF0DC', '#FF8F2B', '#E8382C', '#07080F'];
  var srgbToLin = function (v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  var linToSrgb = function (v) { return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
  function hexToLin(h) {
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) { return srgbToLin(v / 255); });
  }
  function toOklab(c) {
    var r = c[0], g = c[1], b = c[2];
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    ];
  }
  function fromOklab(c) {
    var l = Math.pow(c[0] + 0.3963377774 * c[1] + 0.2158037573 * c[2], 3);
    var m = Math.pow(c[0] - 0.1055613458 * c[1] - 0.0638541728 * c[2], 3);
    var s = Math.pow(c[0] - 0.0894841775 * c[1] - 1.2914855480 * c[2], 3);
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    ];
  }
  var LAB = STOPS.map(function (h) { return toOklab(hexToLin(h)); });
  function gradientAt(t) {
    var x = Math.min(Math.max(t, 0), 1) * (LAB.length - 1);
    var i = Math.min(Math.floor(x), LAB.length - 2);
    var f = x - i;
    var lab = [0, 1, 2].map(function (k) { return LAB[i][k] + (LAB[i + 1][k] - LAB[i][k]) * f; });
    return fromOklab(lab).map(function (v) {
      return Math.round(Math.min(Math.max(linToSrgb(Math.max(v, 0)), 0), 1) * 255);
    });
  }
  var LUT_SIZE = 512;
  var LUT = new Uint8Array(LUT_SIZE * 4);
  for (var i = 0; i < LUT_SIZE; i++) {
    var c = gradientAt(i / (LUT_SIZE - 1));
    LUT.set([c[0], c[1], c[2], 255], i * 4);
  }

  // ── Ribbon: one WebGL fragment shader ─────────────────────────────────────
  var VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 u_res; uniform float u_time; uniform float u_dpr;',
    'uniform float u_center; uniform float u_amp; uniform float u_half;',
    'uniform sampler2D u_lut;',
    'float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    'void main(){',
    '  vec2 frag = gl_FragCoord.xy;',
    '  float aspect = u_res.x / u_res.y;',
    '  float x = (frag.x / u_res.x) * clamp(aspect, 1.0, 1.9);',
    '  float y = 1.0 - frag.y / u_res.y;',
    '  float ph = 6.28318530718 * u_time / 9.0;',
    '  float wave = sin(x * 4.4 - ph) * u_amp + sin(x * 9.7 - ph * 1.9 + 1.3) * u_amp * 0.3;',
    '  float half_ = u_half * (1.0 + 0.1 * sin(x * 2.2 - ph * 0.7 + 0.8));',
    '  float t = (y - (u_center + wave - half_)) / (2.0 * half_);',
    '  vec2 cell = floor(frag / u_dpr);',
    '  t += (hash(cell) - 0.5) * 0.085;',
    '  vec3 col = texture2D(u_lut, vec2(clamp(t, 0.0, 1.0), 0.5)).rgb;',
    '  col += (hash(cell + 17.0) - 0.5) / 255.0;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function startRibbon() {
    if (!canvas) return;
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return;
    function compile(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, LUT_SIZE, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, LUT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    var U = function (n) { return gl.getUniformLocation(prog, n); };
    var u = { res: U('u_res'), time: U('u_time'), dpr: U('u_dpr'), center: U('u_center'), amp: U('u_amp'), half: U('u_half'), lut: U('u_lut') };
    var base = {
      center: parseFloat(canvas.dataset.center || '0.73'),
      amp: parseFloat(canvas.dataset.amp || '0.06'),
      half: parseFloat(canvas.dataset.half || '0.25')
    };
    var wide = {
      center: parseFloat(canvas.dataset.centerWide || base.center),
      amp: base.amp,
      half: parseFloat(canvas.dataset.halfWide || base.half)
    };
    var cfg = base;
    var STILL_T = 2.2;
    var visible = true, raf = 0, t0 = performance.now(), dpr = 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      var h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      cfg = canvas.clientWidth >= 900 ? wide : base;
    }
    function draw(time) {
      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.center, cfg.center);
      gl.uniform1f(u.amp, cfg.amp);
      gl.uniform1f(u.half, cfg.half);
      gl.uniform1i(u.lut, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function frame(now) {
      raf = 0;
      if (!visible || reduce.matches) return;
      draw((now - t0) / 1000);
      raf = requestAnimationFrame(frame);
    }
    function start() {
      resize();
      if (reduce.matches) { draw(STILL_T); return; }
      if (!raf && visible) raf = requestAnimationFrame(frame);
    }
    new ResizeObserver(function () {
      resize();
      if (reduce.matches || !raf) draw(reduce.matches ? STILL_T : (performance.now() - t0) / 1000);
    }).observe(canvas);
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start();
    }).observe(canvas);
    reduce.addEventListener('change', start);
    start();
  }
  startRibbon();

  // ── Headline lens ─────────────────────────────────────────────────────────
  // Desktop: the lens follows the pointer while it is near the headline.
  // Touch: no pointer to follow, so the lens sweeps across the headline once
  // after the headline has risen, and again whenever the headline is tapped.
  (function lens() {
    var copy = hero.querySelector('.hero-copy-inner');
    var disc = hero.querySelector('.hero-lens');
    var ring = hero.querySelector('.hero-lens-ring');
    if (!copy || !disc || !ring) return;
    var touch = matchMedia('(hover: none), (pointer: coarse)').matches;
    var R = touch ? 64 : 92;
    var tx = 0, ty = 0, x = 0, y = 0, tr = 0, r = 0, raf = 0, inside = false, sweeping = false;
    function apply() {
      ring.style.opacity = Math.min(r / R, 1).toFixed(3);
      [disc, ring].forEach(function (el) {
        el.style.setProperty('--lx', x + 'px');
        el.style.setProperty('--ly', y + 'px');
        el.style.setProperty('--lr', r + 'px');
      });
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

    // Pointer: only near the headline or lens text.
    // Both the headline and the lens text count, since the lens text can be wider.
    var lines = copy.querySelectorAll('.ln > span');
    function overText(e) {
      var pad = 40;
      for (var n = 0; n < lines.length; n++) {
        var b = lines[n].getBoundingClientRect();
        if (e.clientX > b.left - pad && e.clientX < b.right + pad && e.clientY > b.top - pad && e.clientY < b.bottom + pad) return true;
      }
      return false;
    }
    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || sweeping) return;
      var b = copy.getBoundingClientRect();
      tx = e.clientX - b.left; ty = e.clientY - b.top;
      var over = overText(e);
      if (over && !inside) { x = tx; y = ty; }
      inside = over; tr = over ? R : 0; kick();
    });
    addEventListener('scroll', function () { if (inside) { inside = false; tr = 0; kick(); } }, { passive: true });
    hero.addEventListener('pointerleave', function () { inside = false; tr = 0; kick(); });

    // Touch: one sweep, left to right, along the headline.
    function sweep() {
      if (sweeping) return;
      var spans = copy.querySelectorAll('.hero-lens .ln > span');
      var box = copy.getBoundingClientRect();
      var right = 0;
      spans.forEach(function (s) { right = Math.max(right, s.getBoundingClientRect().right - box.left); });
      var h = box.height;
      sweeping = true; inside = false;
      if (reduce.matches) {
        x = tx = right * 0.5; y = ty = h * 0.5; r = tr = R; apply();
        setTimeout(function () { r = tr = 0; apply(); sweeping = false; }, 2000);
        return;
      }
      var DUR = 2000, t0 = performance.now();
      (function step(now) {
        var t = Math.min((now - t0) / DUR, 1);
        var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        x = tx = -R * 0.4 + e * (right + R * 0.8);
        y = ty = h * 0.5 + Math.sin(e * Math.PI * 2) * h * 0.14;
        var edge = Math.min(t / 0.12, (1 - t) / 0.18, 1);
        r = tr = R * Math.max(edge, 0);
        apply();
        if (t < 1) requestAnimationFrame(step);
        else { r = tr = 0; apply(); sweeping = false; }
      })(t0);
    }
    if (touch) {
      setTimeout(sweep, reduce.matches ? 600 : 1500);
      copy.addEventListener('click', sweep);
    }
  })();

  // ── Scroll: ribbon drifts down and fades ──────────────────────────────────
  (function drift() {
    if (!canvas) return;
    var ticking = false;
    function update() {
      ticking = false;
      if (reduce.matches) { canvas.style.transform = ''; canvas.style.opacity = ''; return; }
      var b = hero.getBoundingClientRect();
      var p = Math.min(Math.max(-b.top / b.height, 0), 1);
      canvas.style.transform = 'translateY(' + (p * 90).toFixed(1) + 'px)';
      canvas.style.opacity = (1 - p * 0.7).toFixed(3);
    }
    addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  })();
})();
