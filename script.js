// =========================================================
// Portfolio réseau · Valentin Vendeville-Perlot
// 1. Les étapes de la visite (un poste = une section)
// 2. Navigation (adresse #, molette, clavier, glisser)
// 3. Contact
// 4. Le réseau en 3D (Three.js) : baie de serveurs, postes, câbles
// =========================================================

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BASE_TITLE = document.title;


// ---------- 1. Les étapes de la visite ----------
// L'ordre ici est l'ordre du défilement. Les serveurs de projet ont un « parent ».

const STOPS = [
  { id: 'accueil',           label: 'Accueil',          code: '00' },
  { id: 'a-propos-de-moi',   label: 'À propos',         code: '01' },
  { id: 'ecole',             label: 'ESGI',             code: '02' },
  { id: 'competences',       label: 'Compétences',      code: '03' },
  { id: 'projets',           label: 'Projets',          code: '04' },
  { id: 'projet-proxmox',    label: 'Homelab',          code: '04', parent: 'projets', srv: 1 },
  { id: 'projet-individuel', label: 'Bash Toolbox',     code: '04', parent: 'projets', srv: 2 },
  { id: 'projet-b1',         label: 'Mini Party Games', code: '04', parent: 'projets', srv: 3 },
  { id: 'certifications',    label: 'Certifications',   code: '05' },
  { id: 'entreprise',        label: 'Recherche',        code: '06' },
  { id: 'cv',                label: 'CV',               code: '07' },
  { id: 'contact',           label: 'Contact',          code: '08' },
];

// Système installé sur chaque poste
const POST_OS = {
  'a-propos-de-moi': 'Fedora', ecole: 'Windows 11', competences: 'Arch Linux', projets: 'Debian 13',
  certifications: 'Kali Linux', entreprise: 'macOS', cv: 'Linux Mint', contact: 'Ubuntu',
};


// Plan d'adressage type entreprise : un sous-réseau /24 par VLAN,
// passerelle (routeur) en .254, postes de travail à partir de .101
const ipOf = n => `192.168.${n <= 4 ? 10 : 20}.${100 + ((n - 1) % 4) + 1}`;


// ---------- 2. Navigation ----------

const body = document.body;
const sheets = document.querySelectorAll('.sheet');
const dotLinks = document.querySelectorAll('.dots a');
const counterNum = document.getElementById('counter-num');
const counterLabel = document.getElementById('counter-label');
const panelScroll = document.getElementById('panel-scroll');
const panelCode = document.getElementById('panel-code');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');

let index = 0;
let world = null;

function stopIndex(id) {
  const i = STOPS.findIndex(s => s.id === id);
  return i < 0 ? 0 : i;
}

function render(first = false) {
  index = stopIndex(location.hash.slice(1));
  const stop = STOPS[index];
  const mainId = stop.parent || stop.id;
  const main = STOPS.find(s => s.id === mainId);

  body.classList.toggle('is-home', index === 0);
  let activeSheet = null;
  sheets.forEach(sheet => {
    const on = sheet.dataset.stop === stop.id;
    sheet.hidden = !on;
    if (on) activeSheet = sheet;
  });
  body.classList.toggle('wide-panel', Boolean(activeSheet?.classList.contains('wide')));

  dotLinks.forEach(link => {
    const on = link.dataset.main === mainId;
    link.classList.toggle('active', on);
    if (on) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  counterNum.textContent = main.code;
  counterLabel.textContent = stop.parent ? `${main.label} / ${stop.label}` : stop.label;
  panelCode.textContent = stop.srv
    ? `SRV-0${stop.srv} · baie de serveurs`
    : `PC-${stop.code} · VLAN ${Number(stop.code) <= 4 ? 10 : 20} · ${ipOf(Number(stop.code))}`;
  prevBtn.disabled = index === 0;
  nextBtn.disabled = index === STOPS.length - 1;
  panelScroll.scrollTop = 0;
  document.title = index === 0 ? BASE_TITLE : `${stop.label} · Valentin Vendeville-Perlot`;

  if (!first && activeSheet) activeSheet.querySelector('h2')?.focus({ preventScroll: true });
  world?.focus(stop.id, first);
}

function goTo(i) {
  const next = Math.max(0, Math.min(STOPS.length - 1, i));
  if (next === index) return;
  const id = STOPS[next].id;
  if (id === 'accueil') history.pushState(null, '', location.pathname + location.search);
  else history.pushState(null, '', '#' + id);
  render();
}

// Défilement (molette, flèches, boutons) : on saute les serveurs de projet.
// Ils ne s'ouvrent qu'en cliquant sur un projet ou sur la baie.
function step(dir) {
  let i = index + dir;
  while (STOPS[i]?.parent) i += dir;
  goTo(i);
}

window.addEventListener('hashchange', () => render());
window.addEventListener('popstate', () => render());
prevBtn.addEventListener('click', () => step(-1));
nextBtn.addEventListener('click', () => step(1));

// Molette : un poste par geste (sauf dans le texte du panneau)
let wheelLock = 0;
let wheelSum = 0;
window.addEventListener('wheel', event => {
  if (event.target.closest('#panel')) return;
  const now = performance.now();
  if (now < wheelLock) { wheelLock = Math.max(wheelLock, now + 180); return; }
  wheelSum += event.deltaY + event.deltaX;
  if (Math.abs(wheelSum) > 50) {
    step(wheelSum > 0 ? 1 : -1);
    wheelSum = 0;
    wheelLock = now + 900;
  }
}, { passive: true });

// Clavier : flèches pour voyager, Échap pour revenir à la vue d'ensemble
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const inPanel = document.activeElement?.closest?.('.panel-scroll') && !document.activeElement.matches('h2');
  const key = event.key;
  if (key === 'Escape') { goTo(0); return; }
  if (inPanel) return;
  if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(key)) { event.preventDefault(); step(1); }
  if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(key)) { event.preventDefault(); step(-1); }
});

render(true);


// ---------- 3. Contact ----------

const email = 'valentinvendevillepro51@gmail.com';
const copyLabel = document.getElementById('copy-label');
document.getElementById('copy-email').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(email);
    copyLabel.textContent = 'Copiée ✓';
  } catch {
    copyLabel.textContent = 'Impossible';
  }
  setTimeout(() => { copyLabel.textContent = 'Copier'; }, 2000);
});


// ---------- 4. Le réseau en 3D (Three.js) ----------

const loader = document.getElementById('loader');
const loaderTimeout = setTimeout(() => loader.classList.add('done'), 9000);

initWorld()
  .then(w => {
    world = w;
    world.focus(STOPS[index].id, true);
  })
  .catch(error => {
    console.warn('3D indisponible, affichage simplifié :', error);
    body.classList.add('no-webgl');
  })
  .finally(() => {
    clearTimeout(loaderTimeout);
    requestAnimationFrame(() => loader.classList.add('done'));
  });


async function initWorld() {
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('WebGL non disponible');

  const THREE = await import('three');
  // la police des écrans doit être chargée avant de les dessiner
  await Promise.race([
    Promise.all(['500 13px "JetBrains Mono"', '800 38px "JetBrains Mono"'].map(f => document.fonts?.load(f))).catch(() => {}),
    new Promise(resolve => setTimeout(resolve, 1500)),
  ]);

  const small = () => innerWidth < 760;
  const canvas = document.getElementById('space');
  const labelLayer = document.getElementById('labels');
  const hoverLabel = document.getElementById('hover-label');
  const FONT = '"JetBrains Mono", ui-monospace, monospace';

  // --- Moteur de rendu, scène, caméra ---
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small() ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const BG = '#eef1f4';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 55, 110);

  const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 400);

  // --- Lumières : un grand ciel blanc et un « soleil » qui projette les ombres ---
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9c3ce', 1.9));
  const sunLight = new THREE.DirectionalLight('#ffffff', 2.1);
  sunLight.position.set(-12, 26, 16);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(small() ? 1024 : 2048, small() ? 1024 : 2048);
  Object.assign(sunLight.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  // --- Sol : blanc, avec un quadrillage discret façon plan réseau ---
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(300, 300),
    new THREE.MeshStandardMaterial({ color: '#f3f5f7', roughness: 1 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const grid = new THREE.GridHelper(120, 120, '#d3d9e0', '#e0e5ea');
  grid.position.y = 0.003;
  grid.material.transparent = true;
  grid.material.opacity = 0.8;
  scene.add(grid);

  // --- Petits outils ---
  function canvasTexture(width, height, draw) {
    const cv = document.createElement('canvas');
    cv.width = width; cv.height = height;
    const ctx = cv.getContext('2d');
    draw(ctx, width, height);
    const texture = new THREE.CanvasTexture(cv);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    // pour redessiner plus tard (quand un logo a fini de charger)
    texture.userData.redraw = () => { ctx.clearRect(0, 0, width, height); draw(ctx, width, height); texture.needsUpdate = true; };
    return texture;
  }
  const mat = (color, roughness = 0.55, metalness = 0.15) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  function box(w, h, d, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  const pickables = [];
  const targets = new Map();   // id -> { look(), dir(), size: {w, h} }
  const labels = [];
  function makeLabel(id, html, kind, anchor) {
    const el = document.createElement('div');
    el.className = `body-label ${kind}`;
    el.innerHTML = html;
    labelLayer.appendChild(el);
    labels.push({ id, el, kind, anchor });
  }

  // =========================================================
  //  La baie de serveurs (accueil + les trois projets)
  // =========================================================
  const CAB_W = 1.2, CAB_H = 4.4, CAB_D = 1.6, CAB_GAP = 0.06;
  const CABINETS = [
    { id: 'projet-proxmox',    name: 'SRV-01', role: 'PROXMOX',  led: '#4aa8ff' },
    { id: 'projet-individuel', name: 'SRV-02', role: 'TOOLBOX',  led: '#4ade80' },
    { id: 'projet-b1',         name: 'SRV-03', role: 'GAME SRV', led: '#ffb020' },
    { id: 'accueil',           name: 'CORE',   role: 'SWITCH',   led: '#4aa8ff' },
  ];
  const RACK_W = CABINETS.length * CAB_W + (CABINETS.length - 1) * CAB_GAP;
  const RACK_FRONT = CAB_D / 2;
  const rack = new THREE.Group();
  scene.add(rack);

  function doorTexture(cab) {
    return canvasTexture(256, 940, (ctx, W, H) => {
      ctx.fillStyle = '#1d2128'; ctx.fillRect(0, 0, W, H);
      // plaque du haut
      ctx.fillStyle = '#2b3039'; ctx.fillRect(10, 10, W - 20, 70);
      ctx.fillStyle = '#e8edf2';
      ctx.font = `700 30px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(cab.name, W / 2, 34);
      ctx.fillStyle = cab.id === 'accueil' ? '#9aa5b1' : '#ff5a61';
      ctx.font = `600 17px ${FONT}`;
      ctx.fillText(cab.role, W / 2, 62);
      // serveurs empilés (1U, 2U…)
      let y = 96;
      const sizes = [2, 1, 1, 2, 1, 3, 1, 1, 2, 1, 2];
      for (const u of sizes) {
        const h = u * 38 - 6;
        if (y + h > H - 20) break;
        const grad = ctx.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, '#3a414c'); grad.addColorStop(1, '#2a3038');
        ctx.fillStyle = grad; ctx.fillRect(14, y, W - 28, h);
        ctx.fillStyle = '#20252c';
        for (let vx = 60; vx < W - 70; vx += 9) ctx.fillRect(vx, y + 6, 4, h - 12);   // aérations
        ctx.fillStyle = '#5b6573'; ctx.fillRect(20, y + h / 2 - 3, 22, 6);             // poignée
        y += h + 6;
      }
      // portes vitrées : léger reflet
      const shine = ctx.createLinearGradient(0, 0, W, H);
      shine.addColorStop(0, 'rgba(255,255,255,.08)'); shine.addColorStop(.5, 'rgba(255,255,255,0)'); shine.addColorStop(1, 'rgba(255,255,255,.05)');
      ctx.fillStyle = shine; ctx.fillRect(0, 0, W, H);
    });
  }

  const ledDummy = new THREE.Object3D();
  const ledColors = [];
  const LEDS_PER_CAB = 18;
  const leds = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.045, 0.045, 0.02),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    CABINETS.length * LEDS_PER_CAB
  );
  rack.add(leds);

  CABINETS.forEach((cab, i) => {
    const x = -RACK_W / 2 + CAB_W / 2 + i * (CAB_W + CAB_GAP);
    const shell = box(CAB_W, CAB_H, CAB_D, mat('#16191e', 0.45, 0.5), x, CAB_H / 2 + 0.06, 0);
    shell.userData.stop = cab.id;
    rack.add(shell);
    pickables.push(shell);
    // pieds
    rack.add(box(CAB_W - 0.1, 0.06, CAB_D - 0.1, mat('#0d0f12'), x, 0.03, 0));
    // porte
    const door = new THREE.Mesh(
      new THREE.PlaneGeometry(CAB_W - 0.1, CAB_H - 0.12),
      new THREE.MeshStandardMaterial({ map: doorTexture(cab), roughness: 0.35, metalness: 0.2 })
    );
    door.position.set(x, CAB_H / 2 + 0.06, RACK_FRONT + 0.004);
    door.userData.stop = cab.id;
    rack.add(door);
    pickables.push(door);

    // diodes clignotantes sur la façade
    for (let k = 0; k < LEDS_PER_CAB; k++) {
      ledDummy.position.set(x + CAB_W / 2 - 0.16 - (k % 3) * 0.07, 0.5 + (k / LEDS_PER_CAB) * (CAB_H - 1.3), RACK_FRONT + 0.012);
      ledDummy.updateMatrix();
      const n = i * LEDS_PER_CAB + k;
      leds.setMatrixAt(n, ledDummy.matrix);
      const color = new THREE.Color(k % 5 === 0 ? '#ffb020' : cab.led);
      ledColors[n] = { on: color, off: new THREE.Color('#1b2430'), lit: Math.random() > 0.3 };
      leds.setColorAt(n, ledColors[n].lit ? color : ledColors[n].off);
    }

    const center = new THREE.Vector3(x, CAB_H / 2, RACK_FRONT);
    if (cab.id !== 'accueil') {
      targets.set(cab.id, {
        look: v => v.copy(center),
        dir: v => v.set(0.18, 0.22, 1).normalize(),
        size: { w: CAB_W * 2.2, h: CAB_H * 1.12 },
      });
      const stop = STOPS.find(s => s.id === cab.id);
      makeLabel(cab.id, `<b>${cab.name}</b>${stop.label}`, 'server', new THREE.Vector3(x, CAB_H + 0.45, RACK_FRONT));
    }
  });
  leds.instanceColor.needsUpdate = true;

  // Cadre rouge de sélection devant chaque serveur (visible quand on le consulte)
  const frames = CABINETS.filter(c => c.id !== 'accueil').map((cab, i) => {
    const x = -RACK_W / 2 + CAB_W / 2 + i * (CAB_W + CAB_GAP);
    const group = new THREE.Group();
    const material = () => new THREE.MeshBasicMaterial({ color: '#e3262e', transparent: true, opacity: 0, toneMapped: false });
    const t = 0.05, w = CAB_W + 0.08, h = CAB_H + 0.08, cy = CAB_H / 2 + 0.06, z = RACK_FRONT + 0.03;
    [[w, t, 0, h / 2], [w, t, 0, -h / 2], [t, h, -w / 2, 0], [t, h, w / 2, 0]].forEach(([bw, bh, bx, by]) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.03), material());
      bar.position.set(x + bx, cy + by, z);
      group.add(bar);
    });
    group.visible = false;
    rack.add(group);
    return { id: cab.id, group, opacity: 0 };
  });

  // =========================================================
  //  Les postes de travail (une section par PC)
  // =========================================================
  const POSTS = [
    { id: 'a-propos-de-moi', angle: -112 },
    { id: 'ecole',           angle: -80 },
    { id: 'competences',     angle: -48 },
    { id: 'projets',         angle: -16 },
    { id: 'certifications',  angle: 16 },
    { id: 'entreprise',      angle: 48 },
    { id: 'cv',              angle: 80 },
    { id: 'contact',         angle: 112 },
  ];

  // ---------------------------------------------------------
  //  Écrans : un système d'exploitation différent par poste
  //  (bureaux dessinés « dans l'esprit » de chaque OS, sans logos)
  // ---------------------------------------------------------
  const MONO = '"JetBrains Mono", ui-monospace, monospace';
  const FILES = {
    'a-propos-de-moi': 'apropos', ecole: 'esgi', competences: 'competences', projets: 'projets',
    certifications: 'certifications', entreprise: 'recherche', cv: 'cv', contact: 'contact',
  };
  const LIGHT_WIN = { bg: '#f6f6f6', bar: '#ffffff', fg: '#1b1b1b', muted: '#5f6368', radius: 10 };
  const DARK_WIN = { bg: '#242428', bar: '#303036', fg: '#f1f1f1', muted: '#a0a0a8', radius: 10 };

  const OS_LIST = {
    fedora: {
      name: 'Fedora', host: 'fedora', accent: '#3c6eb4', win: LIGHT_WIN,
      term: { bg: '#1d1d20', prompt: [['#ffffff', '[valentin@fedora ~]$ ']] },
      desktop(ctx, W, H) {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#0b1f3a'); g.addColorStop(0.55, '#2f5f9e'); g.addColorStop(1, '#7fbbe6');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        waves(ctx, W, H, 'rgba(255,255,255,.10)', 5, 0.55);
        return gnomeBar(ctx, W, H);
      },
    },
    windows: {
      name: 'Windows 11', host: 'DESKTOP-PC02', accent: '#0067c0', win: { ...LIGHT_WIN, radius: 8 },
      term: { bg: '#012456', prompt: [['#ffffff', 'PS C:\\Users\\valentin> ']], cmd: 'Get-Content' },
      desktop(ctx, W, H) {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#0a4fb3'); g.addColorStop(1, '#8cc6f7');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        for (let k = 0; k < 6; k++) {                                         // pétales abstraits
          ctx.save(); ctx.translate(W * 0.52, H * 0.62); ctx.rotate(-0.9 + k * 0.33);
          ctx.fillStyle = `rgba(${170 + k * 12},${215 + k * 6},255,.16)`;
          ctx.beginPath(); ctx.ellipse(70, 0, 150, 46, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        // barre des tâches centrée
        ctx.fillStyle = 'rgba(238,243,250,.88)'; ctx.fillRect(0, H - 34, W, 34);
        const icons = ['#1f6fd6', '#f2b636', '#2b88d8', '#e74c3c', '#1aa260', '#6b5bd6'];
        icons.forEach((c, k) => {
          const x = W / 2 - icons.length * 17 + k * 34;
          roundRect(ctx, x + 6, H - 28, 22, 22, 5); ctx.fillStyle = c; ctx.fill();
        });
        drawClock(ctx, W - 14, H - 17, '#1b1b1b', 'right');
        return { x: 0, y: 0, w: W, h: H - 34 };
      },
    },
    hyprland: {
      name: 'Arch Linux', host: 'archlinux', accent: '#cba6f7', tiling: true,
      win: { bg: 'rgba(30,30,46,.92)', bar: 'rgba(30,30,46,.92)', fg: '#cdd6f4', muted: '#a6adc8', radius: 12 },
      term: { bg: 'rgba(17,17,27,.94)', prompt: [['#89b4fa', 'valentin@archlinux '], ['#a6e3a1', '~ '], ['#cba6f7', '❯ ']] },
      desktop(ctx, W, H) {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#1e1e2e'); g.addColorStop(1, '#313244');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        [['#cba6f7', 0.2, 0.3, 160], ['#89b4fa', 0.8, 0.7, 180], ['#f5c2e7', 0.6, 0.15, 110]].forEach(([c, x, y, r]) => {
          const b = ctx.createRadialGradient(W * x, H * y, 0, W * x, H * y, r);
          b.addColorStop(0, c + '66'); b.addColorStop(1, c + '00');
          ctx.fillStyle = b; ctx.fillRect(0, 0, W, H);
        });
        // waybar flottante
        roundRect(ctx, 8, 6, W - 16, 24, 8); ctx.fillStyle = 'rgba(17,17,27,.88)'; ctx.fill();
        for (let k = 1; k <= 5; k++) {
          const on = k === 3;
          roundRect(ctx, 14 + (k - 1) * 26, 10, 22, 16, 6);
          ctx.fillStyle = on ? '#cba6f7' : 'rgba(205,214,244,.12)'; ctx.fill();
          ctx.fillStyle = on ? '#1e1e2e' : '#cdd6f4'; ctx.font = `700 11px ${MONO}`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(k, 25 + (k - 1) * 26, 18.5);
        }
        drawClock(ctx, W / 2, 18, '#cdd6f4', 'center');
        ctx.fillStyle = '#a6e3a1'; ctx.font = `600 11px ${MONO}`; ctx.textAlign = 'right';
        ctx.fillText('CPU 7%  RAM 3.1G', W - 18, 18.5);
        return { x: 0, y: 30, w: W, h: H - 30 };
      },
    },
    debian: {
      name: 'Debian 13', host: 'debian', accent: '#d70751', win: DARK_WIN,
      term: { bg: '#141416', prompt: [['#8ae234', 'valentin@debian'], ['#ffffff', ':'], ['#729fcf', '~'], ['#ffffff', '$ ']] },
      desktop(ctx, W, H) {
        ctx.fillStyle = '#17171b'; ctx.fillRect(0, 0, W, H);
        ctx.lineCap = 'round';
        for (let k = 0; k < 9; k++) {                                         // arcs rouges abstraits
          ctx.strokeStyle = `rgba(215,7,81,${0.12 + k * 0.05})`; ctx.lineWidth = 2 + k * 0.6;
          ctx.beginPath(); ctx.arc(W * 0.78, H * 0.55, 40 + k * 22, Math.PI * (0.7 + k * 0.08), Math.PI * (1.9 + k * 0.05)); ctx.stroke();
        }
        return gnomeBar(ctx, W, H);
      },
    },
    kali: {
      name: 'Kali Linux', host: 'kali', accent: '#367bf0', win: DARK_WIN,
      term: { bg: '#0d1117', prompt: [['#367bf0', '┌──('], ['#ff5c5c', 'valentin㉿kali'], ['#367bf0', ')-['], ['#ffffff', '~'], ['#367bf0', ']\n└─'], ['#ff5c5c', '$ ']] },
      desktop(ctx, W, H) {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#070b14'); g.addColorStop(1, '#10233d');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(54,123,240,.35)'; ctx.lineWidth = 1.2;     // lignes façon circuit
        const rand = mulberry(42);
        for (let k = 0; k < 22; k++) {
          let x = rand() * W, y = H * 0.3 + rand() * H * 0.7;
          ctx.beginPath(); ctx.moveTo(x, y);
          for (let s = 0; s < 4; s++) { if (s % 2) y -= 20 + rand() * 40; else x += 30 + rand() * 70; ctx.lineTo(x, y); }
          ctx.stroke();
          ctx.fillStyle = 'rgba(54,123,240,.7)'; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill();
        }
        // panneau Xfce en haut
        ctx.fillStyle = '#1b1f27'; ctx.fillRect(0, 0, W, 24);
        ['#367bf0', '#5a6270', '#5a6270', '#ff5c5c'].forEach((c, k) => { roundRect(ctx, 8 + k * 24, 4, 16, 16, 3); ctx.fillStyle = c; ctx.fill(); });
        drawClock(ctx, W - 12, 12, '#d0d6e0', 'right');
        return { x: 0, y: 24, w: W, h: H - 24 };
      },
    },
    macos: {
      name: 'macOS', host: 'MacBook', accent: '#0a84ff', mac: true,
      win: { bg: '#f5f5f7', bar: '#ececee', fg: '#1d1d1f', muted: '#6e6e73', radius: 12 },
      term: { bg: '#1e1e1e', prompt: [['#ffffff', 'valentin@MacBook ~ % ']] },
      desktop(ctx, W, H) {
        // fond dégradé doux, vagues colorées
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#2b1b5a'); g.addColorStop(0.45, '#6a3fb5'); g.addColorStop(0.75, '#e0739a'); g.addColorStop(1, '#f6b26b');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        [['rgba(255,255,255,.14)', 0.35], ['rgba(255,200,230,.16)', 0.55], ['rgba(120,90,220,.18)', 0.75]].forEach(([c, b], k) => {
          ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 10) ctx.lineTo(x, H * b + Math.sin(x / 110 + k * 1.7) * 34);
          ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
        });
        // barre de menus en haut
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(0, 0, W, 22);
        ctx.fillStyle = '#1d1d1f'; ctx.font = `700 11px ${MONO}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('Finder', 14, 11.5);
        ctx.font = `500 11px ${MONO}`;
        ['Fichier', 'Édition', 'Présentation', 'Aller', 'Fenêtre'].reduce((x, m) => { ctx.fillText(m, x, 11.5); return x + ctx.measureText(m).width + 14; }, 70);
        drawClock(ctx, W - 12, 11.5, '#1d1d1f', 'right');
        // Dock centré en bas
        const icons = ['#1e90ff', '#34c759', '#ff9f0a', '#ff375f', '#5e5ce6', '#8e8e93', '#30b0c7'];
        const dw = icons.length * 34 + 12, dx = (W - dw) / 2;
        roundRect(ctx, dx, H - 46, dw, 40, 12); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
        icons.forEach((c, k) => { roundRect(ctx, dx + 10 + k * 34, H - 40, 28, 28, 7); ctx.fillStyle = c; ctx.fill(); });
        return { x: 0, y: 22, w: W, h: H - 22 - 50 };
      },
    },
    mint: {
      name: 'Linux Mint', host: 'mint', accent: '#5a9e2a', win: { ...LIGHT_WIN, bar: '#ececec' },
      term: { bg: '#1f1f1f', prompt: [['#8ae234', 'valentin@mint'], ['#729fcf', ' ~ $ ']] },
      desktop(ctx, W, H) {
        const g = ctx.createLinearGradient(0, H, W, 0);
        g.addColorStop(0, '#16210f'); g.addColorStop(0.6, '#3f6b25'); g.addColorStop(1, '#9fd469');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        waves(ctx, W, H, 'rgba(255,255,255,.08)', 4, 0.45);
        // panneau Cinnamon en bas
        ctx.fillStyle = '#2b2b2b'; ctx.fillRect(0, H - 32, W, 32);
        roundRect(ctx, 8, H - 26, 20, 20, 4); ctx.fillStyle = '#87cf3e'; ctx.fill();
        ['#3a96dd', '#e0a030', '#9a9a9a'].forEach((c, k) => { roundRect(ctx, 40 + k * 28, H - 25, 18, 18, 4); ctx.fillStyle = c; ctx.fill(); });
        drawClock(ctx, W - 12, H - 16, '#e8e8e8', 'right');
        return { x: 0, y: 0, w: W, h: H - 32 };
      },
    },
    ubuntu: {
      name: 'Ubuntu', host: 'ubuntu', accent: '#e95420', win: LIGHT_WIN,
      term: { bg: '#300a24', prompt: [['#8ae234', 'valentin@ubuntu'], ['#ffffff', ':'], ['#729fcf', '~'], ['#ffffff', '$ ']] },
      desktop(ctx, W, H) {
        const g = ctx.createRadialGradient(W * 0.75, H * 0.2, 10, W * 0.6, H * 0.5, W * 0.8);
        g.addColorStop(0, '#f37a3c'); g.addColorStop(0.35, '#c7324a'); g.addColorStop(0.7, '#77216f'); g.addColorStop(1, '#2c001e');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        const area = gnomeBar(ctx, W, H);
        // dock à gauche
        ctx.fillStyle = 'rgba(20,20,20,.82)'; ctx.fillRect(0, area.y, 44, area.h);
        ['#e95420', '#3a96dd', '#f2b636', '#8e8e8e', '#5aa02c'].forEach((c, k) => {
          roundRect(ctx, 9, area.y + 12 + k * 36, 26, 26, 6); ctx.fillStyle = c; ctx.fill();
        });
        return { x: 44, y: area.y, w: W - 44, h: area.h };
      },
    },
  };
  const OS_BY_POST = {
    'a-propos-de-moi': 'fedora', ecole: 'windows', competences: 'hyprland', projets: 'debian',
    certifications: 'kali', entreprise: 'macos', cv: 'mint', contact: 'ubuntu',
  };

  function waves(ctx, W, H, color, count, base) {
    ctx.strokeStyle = color; ctx.lineWidth = 18;
    for (let k = 0; k < count; k++) {
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 10) {
        const y = H * (base + k * 0.08) + Math.sin(x / 90 + k) * 26;
        if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  function gnomeBar(ctx, W, H) {
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, 22);
    ctx.fillStyle = '#ffffff'; ctx.font = `600 11px ${MONO}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText('Activités', 10, 11.5);
    drawClock(ctx, W / 2, 11.5, '#ffffff', 'center');
    ctx.fillStyle = '#ffffff';
    [W - 46, W - 32, W - 18].forEach(x => { ctx.beginPath(); ctx.arc(x, 11, 3.5, 0, 7); ctx.fill(); });
    return { x: 0, y: 22, w: W, h: H - 22 };
  }
  function drawClock(ctx, x, y, color, align) {
    ctx.fillStyle = color; ctx.font = `600 11px ${MONO}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.fillText('ven. 13:37', x, y);
  }

  // une fenêtre « système », avec la barre de titre du thème
  function osWindow(ctx, os, r, title) {
    const w = os.win;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    roundRect(ctx, r.x, r.y, r.w, r.h, w.radius); ctx.fillStyle = w.bg; ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, r.x, r.y, r.w, r.h, w.radius); ctx.clip();
    ctx.fillStyle = w.bar; ctx.fillRect(r.x, r.y, r.w, 26);
    ctx.fillStyle = w.muted; ctx.font = `600 11px ${MONO}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    let text = title;                                                    // titre raccourci s'il déborde
    while (ctx.measureText(text).width > r.w - 84 && text.length > 4) text = text.slice(0, -2);
    if (text !== title) text = text.trimEnd() + '…';
    if (os.mac) { ctx.textAlign = 'center'; ctx.fillText(text, r.x + r.w / 2, r.y + 13.5); ctx.textAlign = 'left'; }
    else ctx.fillText(text, r.x + 12, r.y + 13.5);
    if (os.mac) {
      // boutons rouge, jaune, vert à gauche, titre centré
      ['#ff5f57', '#febc2e', '#28c840'].forEach((c, k) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(r.x + 14 + k * 16, r.y + 13, 5, 0, 7); ctx.fill(); });
    } else {
      ctx.textAlign = 'right'; ctx.fillText('—  ☐  ✕', r.x + r.w - 10, r.y + 13.5);
    }
    ctx.restore();
    if (os.tiling) {                                                     // bordure dégradée de Hyprland
      const b = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
      b.addColorStop(0, '#89dceb'); b.addColorStop(1, '#cba6f7');
      ctx.strokeStyle = b; ctx.lineWidth = 2.5;
      roundRect(ctx, r.x, r.y, r.w, r.h, w.radius); ctx.stroke();
    }
    return { x: r.x, y: r.y + 26, w: r.w, h: r.h - 26 };
  }

  function sectionWindow(ctx, os, r, stop, n) {
    const inner = osWindow(ctx, os, r, os.title || `${FILES[stop.id]}.txt · ${os.name}`);
    const cx = inner.x + inner.w / 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = os.accent; ctx.font = `700 15px ${MONO}`;
    ctx.fillText(`PC-0${n} · ${ipOf(n)}`, cx, inner.y + inner.h * 0.3);
    const label = stop.label.toUpperCase();
    let size = 38;
    ctx.font = `800 ${size}px ${MONO}`;
    while (ctx.measureText(label).width > inner.w - 36 && size > 16) { size -= 2; ctx.font = `800 ${size}px ${MONO}`; }
    ctx.fillStyle = os.win.fg;
    ctx.fillText(label, cx, inner.y + inner.h * 0.58);
    ctx.fillStyle = os.win.muted; ctx.font = `500 12px ${MONO}`;
    ctx.fillText(os.name, cx, inner.y + inner.h * 0.82);
  }

  function terminalWindow(ctx, os, r, stop, info = false) {
    const t = os.term;
    const saved = os.win;
    os.win = { ...saved, bg: t.bg, bar: os.tiling ? t.bg : '#2b2b30', muted: '#c8c8d0' };
    const inner = osWindow(ctx, os, r, os.tiling ? 'kitty' : `valentin@${os.host}: ~`);
    os.win = saved;
    ctx.save();
    ctx.beginPath(); ctx.rect(inner.x, inner.y, inner.w, inner.h); ctx.clip();
    ctx.font = `500 ${os.tiling ? 11.5 : 13}px ${MONO}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    let x = inner.x + 12, y = inner.y + 10;
    const line = os.tiling ? 17 : 19;
    const write = (color, text) => {
      text.split('\n').forEach((part, k) => {
        if (k > 0) { x = inner.x + 12; y += line; }
        ctx.fillStyle = color; ctx.fillText(part, x, y); x += ctx.measureText(part).width;
      });
    };
    const newline = () => { x = inner.x + 12; y += line; };
    const prompt = () => t.prompt.forEach(([c, s]) => write(c, s));
    if (info) {
      // fiche système façon fastfetch (sans logo)
      [['OS', 'Arch Linux x86_64'], ['WM', 'Hyprland'], ['Shell', 'zsh'], ['Terminal', 'kitty'], ['Police', 'JetBrains Mono']]
        .forEach(([k, v]) => { write('#cba6f7', k.padEnd(9)); write('#cdd6f4', v); newline(); });
      newline();
      ['#f38ba8', '#fab387', '#f9e2af', '#a6e3a1', '#89b4fa', '#cba6f7'].forEach((c, k) => {
        ctx.fillStyle = c; ctx.fillRect(inner.x + 12 + k * 22, y, 18, 12);
      });
    } else {
      prompt(); write('#ffffff', `${t.cmd || 'cat'} ${FILES[stop.id]}.txt`); newline();
      write('#8ae234', `> ${stop.label}`); newline();
      write('#c8c8d0', '> affiché dans le panneau'); newline();
      prompt();
      ctx.fillStyle = '#e8e8e8'; ctx.fillRect(x + 1, y + 1, 8, 15);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------
  //  Logos en fond d'écran : fichiers à déposer dans le dossier logos/
  //  (logos officiels, à télécharger toi-même sur le site de chaque projet).
  //  S'il manque un fichier, l'écran garde son fond sans logo.
  // ---------------------------------------------------------
  const LOGO_FILES = { fedora: 'fedora', windows: 'windows', kali: 'kali', ubuntu: 'ubuntu', mint: 'linux-mint', macos: 'macos' };
  const logoImages = {};
  function loadLogo(key, onReady) {
    const tryExt = exts => {
      if (!exts.length) return;                                         // aucun fichier : on ne fait rien
      const img = new Image();
      img.onload = () => { logoImages[key] = img; onReady(); };
      img.onerror = () => tryExt(exts.slice(1));
      img.src = `logos/${LOGO_FILES[key]}.${exts[0]}`;
    };
    tryExt(['svg', 'png', 'webp']);
  }
  function drawLogo(ctx, img, cx, cy, maxW, maxH, alpha = 1) {
    const ratio = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1;
    let w = maxW, h = w / ratio;
    if (h > maxH) { h = maxH; w = h * ratio; }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 16;
    ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
    ctx.restore();
  }

  function osScreen(stop, n, active) {
    const osKey = OS_BY_POST[stop.id];
    const os = OS_LIST[osKey];
    return canvasTexture(640, 400, (ctx, W, H) => {
      const a = os.desktop(ctx, W, H);
      const logo = logoImages[osKey];
      if (logo && !os.tiling) {
        if (active) {
          // logo en haut à droite, dans l'espace laissé libre par les fenêtres
          drawLogo(ctx, logo, a.x + a.w * 0.83, a.y + a.h * 0.24, a.w * 0.26, a.h * 0.36);
        } else {
          // logo à gauche, fenêtre de la section à droite
          drawLogo(ctx, logo, a.x + a.w * 0.27, a.y + a.h / 2, a.w * 0.36, a.h * 0.6);
          const cw = a.w * 0.46;
          sectionWindow(ctx, os, { x: a.x + a.w * 0.51, y: a.y + (a.h - 170) / 2, w: cw, h: 170 }, stop, n);
          return;
        }
      }
      if (os.tiling) {
        // Hyprland : fenêtres en mosaïque, avec des marges
        const gap = 10, half = (a.w - gap * 3) / 2;
        sectionWindow(ctx, os, { x: a.x + gap, y: a.y + gap, w: half, h: a.h - gap * 2 }, stop, n);
        terminalWindow(ctx, os, { x: a.x + gap * 2 + half, y: a.y + gap, w: half, h: a.h - gap * 2 }, stop, !active);
        return;
      }
      const card = { w: Math.min(a.w * 0.66, 400), h: 170 };
      if (active) {
        sectionWindow(ctx, os, { x: a.x + 22, y: a.y + 18, w: card.w, h: card.h }, stop, n);
        terminalWindow(ctx, os, { x: a.x + a.w - a.w * 0.62 - 18, y: a.y + a.h - a.h * 0.56 - 14, w: a.w * 0.62, h: a.h * 0.56 }, stop);
      } else {
        sectionWindow(ctx, os, { x: a.x + (a.w - card.w) / 2, y: a.y + (a.h - card.h) / 2, w: card.w, h: card.h }, stop, n);
      }
    });
  }

  function mulberry(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const towerTexture = canvasTexture(128, 300, (ctx, W, H) => {
    ctx.fillStyle = '#262b33'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#1b1f25';
    for (let k = 0; k < 2; k++) ctx.fillRect(16, 24 + k * 30, W - 32, 18);           // baies 5,25"
    ctx.fillStyle = '#20252c';
    for (let y = 110; y < H - 20; y += 10) ctx.fillRect(20, y, W - 40, 5);          // grille
    ctx.fillStyle = '#4b5563'; ctx.beginPath(); ctx.arc(W - 26, 92, 7, 0, 7); ctx.fill();
  });
  const keyboardTexture = canvasTexture(256, 90, (ctx, W, H) => {
    ctx.fillStyle = '#2a2f37'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#3c434d';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 18; c++) {
      if (r === 4 && c > 4 && c < 13) continue;
      ctx.fillRect(6 + c * 13.6, 6 + r * 16, 11, 13);
    }
    ctx.fillRect(6 + 5 * 13.6, 6 + 4 * 16, 8 * 13.6 - 3, 13);                       // espace
  });

  const black = mat('#1d2127', 0.5, 0.25);
  const dark = mat('#2a2f37', 0.55, 0.2);
  const posts = [];

  POSTS.forEach((post, i) => {
    const n = i + 1;
    const stop = STOPS.find(s => s.id === post.id);
    const a = THREE.MathUtils.degToRad(post.angle);
    const pos = new THREE.Vector3(Math.sin(a) * 11.5, 0, Math.cos(a) * 9.2 + 0.6);
    const pc = new THREE.Group();
    pc.position.copy(pos);
    pc.rotation.y = a * 0.3;    // tourné vers l'avant, légèrement vers le centre
    scene.add(pc);

    // écran
    const bezel = box(2.0, 1.32, 0.1, black, 0, 1.3, 0);
    const skyTex = osScreen(stop, n, false);
    const termTex = osScreen(stop, n, true);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 1.16), new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false }));
    screen.position.set(0, 1.3, 0.052);
    pc.add(bezel, screen,
      box(0.14, 0.62, 0.08, dark, 0, 0.36, -0.08),
      box(0.76, 0.04, 0.48, dark, 0, 0.02, -0.06));

    // unité centrale
    const tower = box(0.66, 1.5, 1.4, black, 1.6, 0.75, -0.2);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 1.48), new THREE.MeshStandardMaterial({ map: towerTexture, roughness: 0.5 }));
    front.position.set(1.6, 0.75, -0.2 + 0.701);
    const power = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshBasicMaterial({ color: '#4aa8ff', toneMapped: false }));
    power.position.set(1.6 + 0.19, 1.04, 0.506);
    pc.add(tower, front, power);

    // clavier et souris
    const keyboard = box(1.4, 0.05, 0.46, dark, -0.05, 0.025, 0.85);
    const keys = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.42), new THREE.MeshStandardMaterial({ map: keyboardTexture, roughness: 0.7 }));
    keys.rotation.x = -Math.PI / 2;
    keys.position.set(-0.05, 0.052, 0.85);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), dark);
    mouse.scale.set(0.75, 0.45, 1.15);
    mouse.position.set(0.95, 0.045, 0.88);
    mouse.castShadow = true;
    pc.add(keyboard, keys, mouse);

    [bezel, screen, tower, front, keyboard].forEach(m => { m.userData.stop = post.id; pickables.push(m); });

    // points utiles en coordonnées du monde
    pc.updateMatrixWorld(true);
    const lookAt = pc.localToWorld(new THREE.Vector3(0.45, 0.95, 0));
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(pc.quaternion);
    const port = pc.localToWorld(new THREE.Vector3(1.6, 0, -0.95));     // arrière de la tour
    targets.set(post.id, {
      look: v => v.copy(lookAt),
      dir: v => v.copy(forward).multiplyScalar(1).add(new THREE.Vector3(0, 0.42, 0)).normalize(),
      size: { w: 4.6, h: 2.9 },
    });
    makeLabel(post.id, `<b>${stop.code}</b>${stop.label}`, 'pc', pc.localToWorld(new THREE.Vector3(0.45, 2.15, 0)));   // au-dessus de l'écran
    posts.push({ id: post.id, screen, skyTex, termTex, power, port, pos });
    const osKey = OS_BY_POST[post.id];
    if (LOGO_FILES[osKey]) loadLogo(osKey, () => { skyTex.userData.redraw(); termTex.userData.redraw(); });
  });

  // =========================================================
  //  Les câbles rouge et vert, et les paquets qui y circulent
  // =========================================================
  const CABLE_Y = 0.05;
  // chemin à angles droits, avec des coins arrondis
  function cablePath(points, radius = 0.35) {
    const path = new THREE.CurvePath();
    let from = points[0].clone();
    for (let k = 1; k < points.length - 1; k++) {
      const corner = points[k];
      const inDir = corner.clone().sub(points[k - 1]).normalize();
      const outDir = points[k + 1].clone().sub(corner).normalize();
      const r = Math.min(radius, corner.distanceTo(points[k - 1]) / 2, corner.distanceTo(points[k + 1]) / 2);
      const p1 = corner.clone().addScaledVector(inDir, -r);
      const p2 = corner.clone().addScaledVector(outDir, r);
      if (from.distanceTo(p1) > 1e-4) path.add(new THREE.LineCurve3(from, p1));
      path.add(new THREE.QuadraticBezierCurve3(p1, corner.clone(), p2));
      from = p2;
    }
    path.add(new THREE.LineCurve3(from, points[points.length - 1].clone()));
    return path;
  }

  const cableMat = {
    red: new THREE.MeshStandardMaterial({ color: '#e3262e', roughness: 0.45, emissive: '#e3262e', emissiveIntensity: 0.15 }),
    green: new THREE.MeshStandardMaterial({ color: '#16b34f', roughness: 0.45, emissive: '#16b34f', emissiveIntensity: 0.15 }),
  };
  const packetGeo = new THREE.SphereGeometry(0.085, 14, 10);
  const packetMat = {
    red: new THREE.MeshBasicMaterial({ color: '#ff4d55', toneMapped: false }),
    green: new THREE.MeshBasicMaterial({ color: '#3cff86', toneMapped: false }),
  };
  const packetHalo = canvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  });
  // =========================================================
  //  Équipements réseau : 1 routeur, 2 switchs, 2 VLAN
  //  baie de serveurs -> routeur -> switch VLAN 10 / switch VLAN 20 -> postes
  // =========================================================
  const NET_Y = 0.62;          // hauteur du petit meuble sous chaque équipement
  const DEV_D = 0.95;
  function deviceFace({ name, sub, ports, color }) {
    return canvasTexture(512, 72, (ctx, W, H) => {
      ctx.fillStyle = '#1c2027'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = color; ctx.fillRect(0, 0, 6, H);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#e8edf2'; ctx.font = `700 20px ${FONT}`; ctx.fillText(name, 18, 26);
      ctx.fillStyle = color; ctx.font = `600 13px ${FONT}`; ctx.fillText(sub, 18, 50);
      const cols = Math.ceil(ports / 2), x0 = W - 18 - cols * 22;
      for (let k = 0; k < ports; k++) {
        const px = x0 + Math.floor(k / 2) * 22, py = 12 + (k % 2) * 26;
        ctx.fillStyle = '#0b0d10'; ctx.fillRect(px, py, 18, 16);
        ctx.fillStyle = '#3a414c'; ctx.fillRect(px + 3, py + 3, 12, 8);
        ctx.fillStyle = k % 3 === 2 ? '#2b3039' : (k % 5 === 0 ? '#ffb020' : '#3cff86');
        ctx.fillRect(px + 2, py + 13, 4, 2);
      }
    });
  }
  const netLeds = [];
  function netDevice({ x, z, w, name, sub, ports, color, antennas = false, label }) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    scene.add(g);
    g.add(box(w + 0.2, NET_Y, DEV_D + 0.1, mat('#cfd5dc', 0.8, 0.05), 0, NET_Y / 2, 0));       // meuble
    const shell = box(w, 0.26, DEV_D, mat('#1d2127', 0.45, 0.35), 0, NET_Y + 0.13, 0);       // boîtier
    shell.userData.hover = `${name} · ${sub}`;                                               // nom au survol
    g.add(shell);
    pickables.push(shell);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, 0.24), new THREE.MeshStandardMaterial({ map: deviceFace({ name, sub, ports, color }), roughness: 0.5 }));
    face.position.set(0, NET_Y + 0.13, DEV_D / 2 + 0.003);
    g.add(face);
    if (antennas) {
      [-w / 2 + 0.15, w / 2 - 0.15].forEach(ax => {
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.7, 10), mat('#1d2127', 0.5, 0.2));
        ant.position.set(ax, NET_Y + 0.26 + 0.35, -DEV_D / 2 + 0.12);
        ant.rotation.z = ax < 0 ? 0.18 : -0.18;
        ant.castShadow = true;
        g.add(ant);
      });
    }
    // voyant d'activité sur le dessus
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.05), new THREE.MeshBasicMaterial({ color: '#3cff86', toneMapped: false }));
    led.position.set(w / 2 - 0.2, NET_Y + 0.265, DEV_D / 2 - 0.08);
    g.add(led);
    netLeds.push(led);
    makeLabel(name, label, 'net', new THREE.Vector3(x, 0, z + DEV_D / 2 + 0.35));   // sous l'équipement
    return { x, z, w, back: z - DEV_D / 2, front: z + DEV_D / 2, top: NET_Y + 0.13 };
  }

  const router = netDevice({ x: 0, z: 3.5, w: 1.7, name: 'RT-01', sub: 'passerelle .254', ports: 8, color: '#e3262e', antennas: true,
    label: '<b>RT-01</b>Routeur' });
  const VLANS = [
    { id: 10, name: 'Profil',   color: '#0b6b66', posts: ['a-propos-de-moi', 'ecole', 'competences', 'projets'], side: -1 },
    { id: 20, name: 'Carrière', color: '#d97706', posts: ['certifications', 'entreprise', 'cv', 'contact'], side: 1 },
  ];
  VLANS.forEach(v => {
    v.sw = netDevice({ x: v.side * 5.6, z: 3.5, w: 1.9, name: `SW-0${v.id / 10}`, sub: `switch · VLAN ${v.id}`, ports: 24, color: v.color,
      label: `<b>SW-0${v.id / 10}</b>VLAN ${v.id}` });
  });

  // Zones des VLAN au sol : un cadre coloré autour de chaque groupe de postes
  VLANS.forEach(v => {
    const pts = posts.filter(p => v.posts.includes(p.id)).map(p => p.pos).concat([new THREE.Vector3(v.sw.x, 0, v.sw.z)]);
    const minX = Math.min(...pts.map(p => p.x)) - 1.6, maxX = Math.max(...pts.map(p => p.x)) + 2.6;
    const minZ = Math.min(...pts.map(p => p.z)) - 1.4, maxZ = Math.max(...pts.map(p => p.z)) + 3.4;   // bande à l'avant pour le nom
    const w = maxX - minX, d = maxZ - minZ;
    const tex = canvasTexture(1024, Math.round(1024 * d / w), (ctx, W, H) => {
      roundRect(ctx, 6, 6, W - 12, H - 12, 40);
      ctx.fillStyle = v.color + '14'; ctx.fill();
      ctx.setLineDash([26, 18]); ctx.lineWidth = 6; ctx.strokeStyle = v.color + 'aa'; ctx.stroke();
      // nom du VLAN peint au sol, à l'avant, du côté du routeur
      ctx.setLineDash([]);
      ctx.font = `800 50px ${FONT}`; ctx.textBaseline = 'bottom';
      ctx.textAlign = v.side < 0 ? 'right' : 'left';
      const tx = v.side < 0 ? W - 50 : 50;
      ctx.fillStyle = v.color; ctx.fillText(`VLAN ${v.id} · ${v.name.toUpperCase()}`, tx, H - 84);
      ctx.font = `600 36px ${FONT}`; ctx.fillStyle = v.color + 'cc';
      ctx.fillText(`192.168.${v.id}.0/24 · passerelle .254`, tx, H - 36);
    });
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    zone.rotation.x = -Math.PI / 2;
    zone.position.set(minX + w / 2, 0.006, minZ + d / 2);
    scene.add(zone);
  });

  // --- Câbles ---
  const cables = [];
  function addCable(base, ids) {
    // retire les points en double (sinon les coins arrondis se calculent mal)
    const clean = base.filter((p, k) => k === 0 || p.distanceTo(base[k - 1]) > 1e-3);
    ['green', 'red'].forEach((color, k) => {
      const d = k === 0 ? -0.07 : 0.07;
      const path = cablePath(clean.map(p => p.clone().add(new THREE.Vector3(d, 0, d))));
      const length = path.getLength();
      const tube = new THREE.Mesh(new THREE.TubeGeometry(path, Math.ceil(length * 10), 0.04, 8, false), cableMat[color]);
      tube.castShadow = true;
      scene.add(tube);
      const packets = [0, 0.5].map(offset => {
        const m = new THREE.Mesh(packetGeo, packetMat[color]);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: packetHalo, color: packetMat[color].color, transparent: true, opacity: 0.55, depthWrite: false,
        }));
        halo.scale.setScalar(0.45);
        m.add(halo);
        scene.add(m);
        return { mesh: m, t: offset + Math.random() * 0.2 };
      });
      // vert : vers les postes ; rouge : retour vers la baie
      cables.push({ ids, path, length, packets, reverse: color === 'red' });
    });
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const allPosts = posts.map(p => p.id);
  const portY = router.top;

  // baie -> routeur
  addCable([V(0, 0.55, RACK_FRONT + 0.02), V(0, CABLE_Y, RACK_FRONT + 0.02), V(0, CABLE_Y, router.back - 0.01), V(0, portY, router.back - 0.01)], allPosts);

  VLANS.forEach(v => {
    // routeur -> switch (lien « trunk » qui transporte le VLAN)
    const rx = v.side * 0.45, sx = v.sw.x - v.side * 0.5, zb = router.back - 0.01, zr = zb - 0.45;
    addCable([V(rx, portY, zb), V(rx, CABLE_Y, zb), V(rx, CABLE_Y, zr), V(sx, CABLE_Y, zr), V(sx, CABLE_Y, zb), V(sx, portY, zb)], v.posts);

    // switch -> chacun de ses postes
    v.posts.forEach((id, k) => {
      const post = posts.find(p => p.id === id);
      const end = post.port;
      const fromBack = end.z < v.sw.z;
      const x0 = v.sw.x + (k - 1.5) * 0.4;
      const z0 = fromBack ? v.sw.back - 0.01 : v.sw.front + 0.01;
      const out = fromBack ? z0 - 0.4 : z0 + 0.4;
      const pts = [V(x0, portY, z0), V(x0, CABLE_Y, z0), V(x0, CABLE_Y, out)];
      if (Math.abs(end.x - x0) > Math.abs(end.z - out)) pts.push(V(end.x, CABLE_Y, out));   // d'abord en x
      else pts.push(V(x0, CABLE_Y, end.z));                                                   // d'abord en z
      pts.push(V(end.x, CABLE_Y, end.z), V(end.x, 0.3, end.z));
      addCable(pts, [id]);
    });
  });

  // =========================================================
  //  Caméra, interaction et animation
  // =========================================================
  let target = 'accueil';
  let snap = reduceMotion;
  let az = 0, el = 0.72;   // vue assez plongeante : les postes se chevauchent moins
  const OVERVIEW_LOOK = new THREE.Vector3(0, 0.8, 2.2);
  const camPos = new THREE.Vector3(0, 40, 70);
  const camLook = OVERVIEW_LOOK.clone();
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  const dirTmp = new THREE.Vector3();
  let shiftX = 0, shiftY = 0;

  function halfFov() {
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return { halfH, halfW: halfH * camera.aspect };
  }

  // Vue d'ensemble : le réseau occupe tout l'espace libre à droite du texte d'accueil
  function homeFrame() {
    const left = (heroRect ? heroRect.right : innerWidth * 0.45) + 30;
    const right = innerWidth - 110;                                       // place des pastilles
    return { usable: Math.max(0.36, (right - left) / innerWidth), shift: (left + right) / 2 - innerWidth / 2 };
  }

  function computeWanted() {
    const { halfH, halfW } = halfFov();
    if (target === 'accueil') {
      // toute la scène tient dans la partie libre de l'écran
      // sur téléphone, on accepte que les postes des côtés sortent un peu de l'écran
      const d = small()
        ? THREE.MathUtils.clamp(15 / (halfW * 1.75), 32, 80)
        : Math.max(15.5 / (halfW * homeFrame().usable), 9 / (halfH * 0.9));
      wantLook.copy(OVERVIEW_LOOK);
      wantPos.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(d).add(OVERVIEW_LOOK);
      return;
    }
    const t = targets.get(target);
    t.look(wantLook);
    t.dir(dirTmp);
    // distance pour que l'objet occupe la zone visible à côté du panneau
    const kw = small() ? 0.85 : 0.5, kh = small() ? 0.34 : 0.75;
    const dist = Math.max(t.size.w / 2 / (halfW * kw), t.size.h / 2 / (halfH * kh));
    wantPos.copy(wantLook).addScaledVector(dirTmp, dist);
  }

  // --- Survol, clic, glisser ---
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerInside = false, pointerMoved = false;
  let lastPointer = { x: 0, y: 0 };
  let hovered = null;
  let drag = null;
  const pickData = () => {
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    return hit ? hit.object.userData : null;
  };
  const pick = () => pickData()?.stop || null;            // seuls les postes et serveurs sont cliquables
  const setPointer = e => pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);

  canvas.addEventListener('pointermove', event => {
    setPointer(event);
    lastPointer = { x: event.clientX, y: event.clientY };
    pointerInside = true; pointerMoved = true;
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
    if (target === 'accueil') {
      az = THREE.MathUtils.clamp(drag.az - dx * 0.003, -0.75, 0.75);
      if (drag.type === 'mouse') el = THREE.MathUtils.clamp(drag.el + dy * 0.0025, 0.3, 1.2);
    }
  });
  canvas.addEventListener('pointerleave', () => { pointerInside = false; });
  canvas.addEventListener('pointerdown', event => {
    drag = { x: event.clientX, y: event.clientY, az, el, type: event.pointerType, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', event => {
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved) {
      setPointer(event);
      const id = pick();
      if (id && id !== target) goTo(stopIndex(id));
    } else if (drag.type === 'touch' && Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx) * 1.2) {
      step(dy < 0 ? 1 : -1);
    }
    drag = null;
  });

  // Zone du texte d'accueil, pour ne pas y superposer d'étiquettes
  const hero = document.querySelector('.hero');
  let heroRect = null;
  function measureHero() {
    const r = hero.getBoundingClientRect();
    if (body.classList.contains('is-home') || !heroRect) heroRect = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
  }
  measureHero();
  document.fonts?.ready.then(measureHero);

  window.addEventListener('resize', () => {
    measureHero();
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  // --- Boucle d'animation ---
  const clock = new THREE.Clock();
  const projected = new THREE.Vector3();
  let lastScreen = null;
  let elapsed = 0;

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    const home = target === 'accueil';
    const ease = rate => (snap ? 1 : 1 - Math.exp(-dt * rate));
    const activeMain = STOPS.find(s => s.id === target)?.parent || target;

    // Paquets : ils accélèrent sur les câbles du poste visité
    if (!reduceMotion) {
      cables.forEach(cable => {
        const boost = cable.ids.includes(activeMain) ? 2.4 : 1;
        cable.packets.forEach(p => {
          p.t = (p.t + dt * boost * 2.6 / cable.length) % 1;
          cable.path.getPointAt(cable.reverse ? 1 - p.t : p.t, p.mesh.position);
        });
      });
    } else if (snap) {
      cables.forEach(cable => cable.packets.forEach(p => cable.path.getPointAt(p.t, p.mesh.position)));
    }

    // Diodes de la baie qui clignotent
    if (!reduceMotion) {
      let changed = false;
      for (let n = 0; n < ledColors.length; n++) {
        if (Math.random() < dt * 1.8) {
          const led = ledColors[n];
          led.lit = !led.lit;
          leds.setColorAt(n, led.lit ? led.on : led.off);
          changed = true;
        }
      }
      if (changed) leds.instanceColor.needsUpdate = true;
    }

    // Voyants d'activité du routeur et des switchs
    netLeds.forEach((led, k) => { led.visible = reduceMotion || Math.sin(elapsed * (9 + k * 3) + k) > -0.3; });

    // Écran du poste visité : passe en terminal
    if (lastScreen !== activeMain) {
      posts.forEach(p => {
        p.screen.material.map = p.id === activeMain ? p.termTex : p.skyTex;
        p.screen.material.needsUpdate = true;
      });
      lastScreen = activeMain;
    }
    posts.forEach(p => {
      p.power.material.color.set(p.id === activeMain && Math.sin(elapsed * 6) > 0 ? '#4ade80' : '#4aa8ff');
    });

    // Vue d'ensemble : léger balancement
    if (home && !drag && !reduceMotion) az += (Math.sin(elapsed * 0.12) * 0.18 - az) * dt * 0.3;

    // Caméra : glisse vers la position voulue, en passant au-dessus de la baie
    computeWanted();
    const remaining = camPos.distanceTo(wantPos);
    if (!snap) wantPos.y += Math.min(remaining * 0.25, 9);
    camPos.lerp(wantPos, ease(2.4));
    camLook.lerp(wantLook, ease(3.4));

    const wantShiftX = small() ? 0 : (home ? homeFrame().shift : innerWidth * 0.22);
    const wantShiftY = small() ? innerHeight * (home ? 0.17 : 0.31) : 0;
    shiftX += (wantShiftX - shiftX) * ease(3);
    shiftY += (wantShiftY - shiftY) * ease(3);

    camera.position.copy(camPos);
    camera.lookAt(camLook);
    // le brouillard suit la distance : le sol se fond dans le fond sans cacher la scène
    const viewDist = camPos.distanceTo(camLook);
    scene.fog.near = viewDist + 12;
    scene.fog.far = viewDist + 65;

    // cadre rouge autour du serveur sélectionné
    frames.forEach(f => {
      const want = f.id === target ? 1 : 0;
      f.opacity += (want - f.opacity) * ease(4);
      f.group.visible = f.opacity > 0.01;
      f.group.children.forEach(bar => { bar.material.opacity = f.opacity; });
    });
    camera.setViewOffset(innerWidth, innerHeight, -shiftX, shiftY, innerWidth, innerHeight);

    // Étiquettes HTML
    labels.forEach(label => {
      const visible = label.kind === 'server' ? target === 'projets' : home;
      projected.copy(label.anchor).project(camera);
      const x = (projected.x + 1) / 2 * innerWidth;
      const y = (1 - projected.y) / 2 * innerHeight;
      const behindHero = home && heroRect && x > heroRect.left - 60 && x < heroRect.right + 20
        && y > heroRect.top - 30 && y < heroRect.bottom + 20;
      const onScreen = projected.z < 1 && x > 40 && x < innerWidth - (small() ? 40 : 120)
        && y > 60 && y < innerHeight - 30 && !behindHero;
      label.el.classList.toggle('show', visible && onScreen);
      if (onScreen) label.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, ${label.kind === 'pc' ? '-100%' : '0'})`;
    });

    // Survol
    if (pointerInside && pointerMoved && !drag) {
      pointerMoved = false;
      const data = pickData();
      const id = data?.stop || data?.hover || null;
      if (id !== hovered) {
        hovered = id;
        canvas.style.cursor = data?.stop && id !== target ? 'pointer' : (home ? 'grab' : 'default');
        if (data?.hover) hoverLabel.textContent = data.hover;    // routeur ou switch : simple info
        else if (id && id !== target) {
          const stop = STOPS.find(s => s.id === id);
          hoverLabel.textContent = id === 'accueil' ? 'Vue d\'ensemble' : stop.label;
        }
      }
    }
    if (!pointerInside) hovered = null;
    const showHover = Boolean(hovered && hovered !== target && pointerInside);
    hoverLabel.classList.toggle('show', showHover);
    if (showHover) hoverLabel.style.transform = `translate(${lastPointer.x + 16}px, ${lastPointer.y + 14}px)`;

    renderer.render(scene, camera);
    snap = false;
  }

  renderer.setAnimationLoop(frame);

  return {
    focus(id) {
      target = targets.has(id) ? id : 'accueil';
      hovered = null;
    },
  };
}
