/* A single clipped, transparent layer above the illustrated weather scene. */
function editorialAtmosphereProfile(scene, windSpeed, windDirection, width) {
  const numericWind = Number(windSpeed);
  const wind = Number.isFinite(numericWind) ? Math.min(20, Math.max(0, numericWind)) : 0;
  const azimuth = Number(windDirection) * Math.PI / 180;
  const signedWind = Number.isFinite(azimuth) ? -Math.sin(azimuth) * wind : wind;
  const type = scene === 'snow' ? 'snow'
    : scene === 'rain' || scene === 'thunder' ? 'rain'
      : wind >= 5.5 && scene !== 'fog' ? 'wind' : '';
  const compact = width < 600;
  const count = type === 'snow' ? (compact ? 30 : 52)
    : type === 'rain' ? (compact ? 28 : 52) + (scene === 'thunder' ? 8 : 0)
      : type === 'wind' ? (compact ? 6 : 12) : 0;
  return { type, count, wind: signedWind, intensity: wind };
}

let editorialAtmosphere = null;

function updateEditorialAtmosphere(scene, speed, direction) {
  if (!editorialAtmosphere) editorialAtmosphere = createEditorialAtmosphere();
  editorialAtmosphere?.setWeather(scene, speed, direction);
}

function createEditorialAtmosphere() {
  const hero = document.querySelector('.weather-hero');
  const canvas = hero?.querySelector('.weather-atmosphere');
  if (!canvas || typeof IntersectionObserver !== 'function' || typeof ResizeObserver !== 'function') return null;
  let context;
  try { context = canvas.getContext('2d'); } catch { return null; }
  if (!context) return null;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, currentFrame = 0, lastDraw = 0, visible = false;
  let weather = ['clear', 0, 0];
  let profile = { type: '', count: 0, wind: 0, intensity: 0 };
  let particles = [];
  let ripples = [];
  let elapsed = 0;

  const canPlay = () => visible && !document.hidden && !motion.matches &&
    width > 0 && height > 0 && profile.count > 0;
  const pr = (min, max) => min + Math.random() * (max - min);
  const wrap = (value, max) => (value + max) % max;
  const makeParticle = (fromTop = false) => {
    const depth = pr(.3, 1);
    return { x: pr(0, width), y: fromTop ? pr(-48, -12) : pr(0, height),
      depth, phase: pr(0, 6.28), age: pr(0, 2), life: pr(1.3, 2.6) };
  };

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === width && h === height) return;
    width = w; height = h;
    // Keep high-DPI phones from paying for four full-size paint buffers.
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (width && height) context.setTransform(dpr, 0, 0, dpr, 0, 0);
    reset();
  }

  function reset() {
    profile = editorialAtmosphereProfile(...weather, width);
    canvas.dataset.mode = profile.type || 'calm';
    particles = width > 0 && height > 0
      ? Array.from({ length: profile.count }, () => makeParticle()) : [];
    ripples = [];
    reconcile();
  }

  function reconcile() {
    const play = canPlay();
    canvas.dataset.active = String(play);
    if (!play) {
      if (currentFrame) cancelAnimationFrame(currentFrame);
      currentFrame = 0;
      lastDraw = 0;
      if (width && height) context.clearRect(0, 0, width, height);
      return;
    }
    if (!currentFrame) currentFrame = requestAnimationFrame(draw);
  }

  function draw(now) {
    currentFrame = 0;
    if (!canPlay()) { reconcile(); return; }
    currentFrame = requestAnimationFrame(draw);
    if (lastDraw && now - lastDraw < 32) return;
    const dt = lastDraw ? Math.min((now - lastDraw) / 1000, .065) : .016;
    lastDraw = now;
    elapsed += dt;
    context.clearRect(0, 0, width, height);
    const gust = Math.sin(elapsed * 1.65) * Math.min(profile.intensity, 8);

    if (profile.type === 'rain') drawRain(dt, gust);
    if (profile.type === 'snow') drawSnow(dt, gust);
    if (profile.type === 'wind') drawWind(dt, gust);
  }

  function drawRain(dt, gust) {
    context.strokeStyle = '#d1e9fa';
    context.lineCap = 'round';
    for (const drop of particles) {
      const wind = (profile.wind * 12 + gust * 4 + 19) * drop.depth;
      const speed = 335 + 510 * drop.depth;
      drop.x = wrap(drop.x + wind * dt, width);
      drop.y += speed * dt;
      const nearWater = height * (.78 + drop.depth * .22);
      if (drop.y > nearWater) {
        if (drop.depth > .66 && ripples.length < 9 && Math.random() < .23) {
          ripples.push({ x: drop.x, y: nearWater, age: 0 });
        }
        Object.assign(drop, makeParticle(true));
      }
      const time = .019 + .014 * drop.depth;
      context.globalAlpha = .15 + drop.depth * .4;
      context.lineWidth = .55 + drop.depth * .58;
      context.beginPath();
      context.moveTo(drop.x - wind * time, drop.y - speed * time);
      context.lineTo(drop.x, drop.y);
      context.stroke();
    }
    ripples = ripples.filter(ring => {
      ring.age += dt;
      if (ring.age > .72) return false;
      const r = 1.2 + ring.age * 20;
      context.globalAlpha = .39 * (1 - ring.age / .72);
      context.lineWidth = .7;
      context.beginPath();
      context.ellipse(ring.x, ring.y, r, r * .27, 0, 0, Math.PI * 2);
      context.stroke();
      return true;
    });
  }

  function drawSnow(dt, gust) {
    context.fillStyle = '#ecf7ff';
    for (const flake of particles) {
      const drift = Math.sin(elapsed * (1.3 + flake.depth) + flake.phase) * (7 + flake.depth * 15);
      flake.x = wrap(flake.x + (drift + profile.wind * 4 + gust * 3) * dt, width);
      flake.y += (14 + flake.depth * 40) * dt;
      if (flake.y > height + 4) Object.assign(flake, makeParticle(true));
      context.globalAlpha = .19 + .56 * flake.depth;
      context.beginPath();
      context.arc(flake.x, flake.y, .35 + 2.15 * flake.depth ** 2, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawWind(dt, gust) {
    context.strokeStyle = '#c9deed';
    context.lineWidth = .75;
    const flow = profile.wind >= 0 ? 1 : -1;
    for (const streak of particles) {
      streak.age += dt;
      if (streak.age > streak.life) Object.assign(streak, makeParticle(), { age: 0 });
      streak.x = wrap(streak.x + flow * (22 + profile.intensity * 4 + gust * 2) * dt, width);
      const span = (14 + streak.depth * 23) * flow;
      context.globalAlpha = .15 * Math.sin(streak.age / streak.life * Math.PI);
      context.beginPath();
      context.moveTo(streak.x, streak.y);
      context.quadraticCurveTo(streak.x + span * .6, streak.y - 7, streak.x + span, streak.y - 3);
      context.stroke();
    }
  }

  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(hero);
  const sceneObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    reconcile();
  }, { threshold: .02 });
  sceneObserver.observe(hero);
  document.addEventListener('visibilitychange', reconcile);
  motion.addEventListener('change', reconcile);
  hero.dataset.atmosphere = 'canvas';
  return { setWeather(scene, speed, direction) {
    if (weather[0] === scene && weather[1] === speed && weather[2] === direction) return;
    weather = [scene, speed, direction];
    reset();
  } };
}
