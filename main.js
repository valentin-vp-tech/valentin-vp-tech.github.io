import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isSmall = () => matchMedia("(max-width: 820px)").matches;   // même seuil que le CSS

/* =========================================================
   Interface : menu, barre, navigation active, copie, chatbot
   ========================================================= */
const topbar = document.querySelector(".topbar");
const menuBtn = document.querySelector(".menu-btn");
const nav = document.getElementById("nav");

const setMenu = (open) => {
  nav.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", open);
  menuBtn.textContent = open ? "Fermer" : "Menu";
};
menuBtn.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
nav.addEventListener("click", (e) => e.target.closest("a") && setMenu(false));
document.addEventListener("keydown", (e) => e.key === "Escape" && nav.classList.contains("open") && (setMenu(false), menuBtn.focus()));

addEventListener("scroll", () => topbar.classList.toggle("scrolled", scrollY > 8), { passive: true });

const navLinks = [...nav.querySelectorAll("a[href^='#']")];
const secObs = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) navLinks.forEach((a) =>
    a.getAttribute("href") === "#" + e.target.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
}, { rootMargin: "-45% 0px -50% 0px" });
document.querySelectorAll("main > section[id]").forEach((sec) => secObs.observe(sec));

// un lien vers un projet (sommaire, « Voir le … ») ouvre son volet avant le défilement
const openProject = (hash) => { const d = hash && document.querySelector(hash)?.closest("details.pcard"); if (d) d.open = true; };
document.addEventListener("click", (e) => { const a = e.target.closest('a[href^="#projet-"]'); if (a) openProject(a.getAttribute("href")); });
addEventListener("hashchange", () => openProject(location.hash));
openProject(location.hash);

const status = document.querySelector(".copied");
document.querySelectorAll(".copy").forEach((b) => b.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); status.textContent = "Adresse e-mail copiée."; }
  catch { status.textContent = "Copie impossible : sélectionnez l'adresse à la main."; }
}));

const chatToggle = document.getElementById("chat-toggle");
const chatFrame = document.getElementById("chat-frame");
const setChat = (open) => {
  if (open && !chatFrame.src) chatFrame.src = "https://chatbot-ia-omega-two.vercel.app";
  chatFrame.hidden = !open;
  chatToggle.setAttribute("aria-expanded", open);
  chatToggle.textContent = open ? "Fermer le chat" : "Poser une question";
};
chatToggle.addEventListener("click", () => setChat(chatFrame.hidden));
document.addEventListener("keydown", (e) => e.key === "Escape" && !chatFrame.hidden && (setChat(false), chatToggle.focus()));

/* =========================================================
   3D : moteur commun (rendu seulement si visible)
   ========================================================= */
function hasWebGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
  catch { return false; }
}

function createStage(canvas, { fov = 30, shadowSize = 1024 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, isSmall() ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d5cc, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  const stage = { renderer, scene, camera, sun, frame: () => {}, resize: () => {}, w: 1, h: 1 };
  let visible = false, raf = 0;
  const clock = new THREE.Clock();
  const draw = () => { stage.frame(clock.getDelta(), clock.elapsedTime); renderer.render(scene, camera); };
  const loop = () => { if (!visible) { raf = 0; return; } draw(); raf = requestAnimationFrame(loop); };
  stage.invalidate = () => { if (reduceMotion || !visible) draw(); };

  new ResizeObserver(() => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    stage.w = w; stage.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    stage.resize(w, h);
    camera.updateProjectionMatrix();
    draw();
  }).observe(canvas);

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !reduceMotion && !raf) { clock.getDelta(); loop(); }
  }).observe(canvas);

  return stage;
}

const damp = (dt, speed) => 1 - Math.exp(-dt * speed);
const matte = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra });

/* =========================================================
   Scène 1 : cœur réseau en verre (hero)
   ========================================================= */
function initCore() {
  const canvas = document.getElementById("core");
  const s = createStage(canvas, { fov: 30, shadowSize: 1024 });
  const { scene, camera, sun, renderer } = s;
  scene.children.find((o) => o.isHemisphereLight).intensity = 0.5;
  sun.intensity = 1.6;
  sun.position.set(3, 8, 5);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  // reflets doux du verre : environnement « studio » généré, sans image externe
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transmission: 1, roughness: 0.16, thickness: 1.4, ior: 1.45,
    clearcoat: 1, clearcoatRoughness: 0.08, attenuationColor: new THREE.Color(0xf6e6e6), attenuationDistance: 2.5,
  });
  const frosted = glass.clone();
  frosted.roughness = 0.38;
  const redMat = new THREE.MeshPhysicalMaterial({ color: 0xcc0000, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.2, emissive: 0x3a0000 });

  const group = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 1), glass.clone());
  shell.material.flatShading = true;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 64, 64), redMat);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.035, 16, 180), new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.35, metalness: 0.3 }));
  ring.rotation.set(1.2, 0.2, 0.3);
  for (const m of [shell, core, ring]) { m.castShadow = true; group.add(m); }

  // nœuds en orbite reliés au cœur, avec des paquets qui circulent
  const count = isSmall() ? 5 : 7;
  const nodeGeo = new RoundedBoxGeometry(0.46, 0.46, 0.46, 4, 0.12);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xa9a59c, transparent: true, opacity: 0.8 });
  const packetGeo = new THREE.SphereGeometry(0.055, 16, 16);
  const nodes = Array.from({ length: count }, (_, i) => {
    const mesh = new THREE.Mesh(nodeGeo, i % 4 === 0 ? redMat : frosted);
    mesh.castShadow = true;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), lineMat);
    const packet = new THREE.Mesh(packetGeo, redMat);
    group.add(mesh, line, packet);
    return {
      mesh, line, packet,
      r: 2.2 + (i % 3) * 0.3, speed: 0.12 + (i % 4) * 0.04, phase: (i / count) * Math.PI * 2,
      tilt: (i % 2 ? 1 : -1) * (0.25 + (i % 3) * 0.22), lift: ((i % 3) - 1) * 0.45, pOff: i * 0.37,
    };
  });

  const holder = new THREE.Group();
  holder.add(group);
  scene.add(holder);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.06 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2.4;
  ground.receiveShadow = true;
  scene.add(ground);

  // lumière qui suit le pointeur
  const spot = new THREE.PointLight(0xffffff, 40, 14, 1.6);
  scene.add(spot);

  camera.position.set(0, 1.6, 11);
  camera.lookAt(0, 0, 0);

  const pointer = new THREE.Vector2(0.3, -0.3), tilt = new THREE.Vector2();
  addEventListener("pointermove", (e) => {
    pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
    s.invalidate();
  }, { passive: true });

  s.resize = (w, h) => {
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 11;
    if (!isSmall()) {
      holder.position.set(halfH * (w / h) * 0.47, 0.3, 0);
      holder.scale.setScalar(Math.min(0.9, 0.45 + (w / h) * 0.2));
    } else {
      holder.position.set(0, 0, 0);
      holder.scale.setScalar(Math.min(0.95, (w / h) * 0.85));
    }
  };

  const a = new THREE.Vector3(), b = new THREE.Vector3();
  s.frame = (dt, t) => {
    const k = reduceMotion ? 1 : damp(dt, 3);
    tilt.x += (pointer.x - tilt.x) * k;
    tilt.y += (pointer.y - tilt.y) * k;
    const time = reduceMotion ? 2 : t;
    group.rotation.y = time * 0.12 + tilt.x * 0.5;
    group.rotation.x = tilt.y * 0.25;
    shell.rotation.set(time * 0.1, time * 0.15, 0);
    ring.rotation.z = 0.3 + time * 0.2;
    core.scale.setScalar(1 + Math.sin(time * 2) * 0.03);
    holder.position.y = (isSmall() ? 0 : 0.3) + Math.min(scrollY, 1200) * 0.002;

    nodes.forEach((n) => {
      const ang = n.phase + time * n.speed;
      n.mesh.position.set(Math.cos(ang) * n.r, n.lift + Math.sin(ang) * n.tilt, Math.sin(ang) * n.r);
      n.mesh.rotation.set(time * 0.4 + n.phase, time * 0.3, 0);
      a.set(0, 0, 0); b.copy(n.mesh.position);
      n.line.geometry.attributes.position.setXYZ(1, b.x, b.y, b.z);
      n.line.geometry.attributes.position.needsUpdate = true;
      const p = (time * 0.5 + n.pOff) % 1;
      n.packet.position.lerpVectors(a, b, 0.25 + p * 0.75);   // part du bord du cœur
      n.packet.visible = !reduceMotion;
    });

    spot.position.set(tilt.x * 6, -tilt.y * 4 + 2, 5);
  };
}

/* =========================================================
   Démo : simulateur du pare-feu pfSense (CSS 3D)
   ========================================================= */
// Uniquement les règles présentées sur le site ; tout le reste = refus par défaut
const RULES = [
  { src: "dmz", dst: "lan", allow: false, label: "DMZ → LAN bloqué" },
  { src: "dmz", dst: "vlan30", allow: false, label: "DMZ → VLAN 30 bloqué" },
  { src: "dmz", dst: "internet", allow: true, label: "DMZ → Internet autorisé" },
  { src: "lan", dst: "dmz", port: "80", allow: true, label: "LAN → SRV-web : 80 autorisé" },
];
const ZONE_NAMES = { internet: "Internet", lan: "LAN", dmz: "DMZ (SRV-web)", vlan30: "VLAN 30" };

function decide(src, dst, port) {
  if (src === dst) return { same: true };
  const r = RULES.find((x) => x.src === src && x.dst === dst && (!x.port || x.port === port));
  return r ? { allow: r.allow, label: r.label } : { allow: false, label: "refus par défaut : aucune règle n'autorise ce flux" };
}

function initFirewall() {
  const form = document.getElementById("fw-form");
  const plane = document.getElementById("fw-plane");
  const packet = document.getElementById("fw-packet");
  const out = document.getElementById("fw-verdict");
  const zone = (n) => plane.querySelector(`[data-zone="${n}"]`);
  const at = (n) => { const cs = getComputedStyle(zone(n)); return { left: cs.getPropertyValue("--x").trim(), top: cs.getPropertyValue("--y").trim() }; };
  let run = 0, anim;

  const say = (text, cls) => { out.textContent = text; out.className = "fw-verdict " + (cls || ""); };
  const move = (keyframes, duration) => {
    anim?.cancel();
    anim = packet.animate(keyframes, { duration, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
    return anim.finished;
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const src = f.get("src"), dst = f.get("dst"), port = f.get("port");
    const d = decide(src, dst, port);
    const id = ++run;
    plane.querySelectorAll(".zone").forEach((z) => z.classList.remove("hit", "hit-ok", "hit-ko"));
    packet.className = "packet";
    const flow = `${ZONE_NAMES[src]} → ${ZONE_NAMES[dst]}, port ${port}`;
    if (d.same) return say(`${flow} : même zone, le paquet ne traverse pas le pare-feu.`);
    const verdict = () => d.allow ? say(`✓ Autorisé · ${flow}. Règle : ${d.label}.`, "ok") : say(`✕ Bloqué par pfSense · ${flow}. Règle : ${d.label}.`, "ko");
    if (reduceMotion) return verdict();

    say("Le paquet traverse le réseau…");
    try {
      await move([{ ...at(src), opacity: 0 }, { ...at(src), opacity: 1, offset: 0.15 }, { ...at("pfsense"), opacity: 1 }], 900);
      if (id !== run) return;
      zone("pfsense").classList.add("hit");
      packet.classList.add(d.allow ? "ok" : "ko");
      if (d.allow) {
        await move([{ ...at("pfsense"), opacity: 1 }, { ...at(dst), opacity: 1, offset: 0.85 }, { ...at(dst), opacity: 0 }], 900);
        if (id !== run) return;
        zone(dst).classList.add("hit", "hit-ok");
      } else {
        zone("pfsense").classList.add("hit-ko");
        await move([{ ...at("pfsense"), opacity: 1 }, { ...at("pfsense"), opacity: 0 }], 600);
        if (id !== run) return;
      }
      verdict();
    } catch { /* animation annulée par un nouvel envoi */ }
  });

  // la scène s'incline avec le pointeur
  const stage = plane.parentElement;
  if (fine && !reduceMotion) {
    stage.addEventListener("pointermove", (e) => {
      const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      plane.classList.add("tilting");
      plane.style.setProperty("--rx", `${56 - y * 12}deg`);
      plane.style.setProperty("--rz", `${-36 + x * 18}deg`);
    });
    stage.addEventListener("pointerleave", () => { plane.classList.remove("tilting"); plane.style.removeProperty("--rx"); plane.style.removeProperty("--rz"); });
  }
}

/* =========================================================
   Profondeur : inclinaison au survol, parallaxe, apparitions
   ========================================================= */
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

function initDepth() {
  if (fine && !reduceMotion) document.querySelectorAll("[data-tilt]").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.classList.add("tilting");
      el.style.setProperty("--ry", `${(x - 0.5) * 10}deg`);
      el.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
      el.style.setProperty("--mx", `${x * 100}%`);
      el.style.setProperty("--my", `${y * 100}%`);
    });
    el.addEventListener("pointerleave", () => { el.classList.remove("tilting"); el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); });
  });

  if (reduceMotion) return;
  const blobs = [...document.querySelectorAll(".blob")];
  let ticking = false;
  addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      blobs.forEach((b) => (b.style.transform = `translate3d(0, ${-scrollY * b.dataset.depth}px, 0)`));
      ticking = false;
    });
  }, { passive: true });

  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -10% 0px" });
  document.querySelectorAll(
    "main > section:not(.hero) :is(h2, .lead, .bignums li, .why li, .proj-text, .proj-visual, .motives li, .skills > div, .certs li, .rules-line, .split-aside, .fw, .school, .contact-box)"
  ).forEach((el, i) => { el.classList.add("reveal"); el.style.transitionDelay = `${(i % 3) * 80}ms`; io.observe(el); });
}

/* =========================================================
   Scène 2 : console de poche ; son écran affiche l'étape du homelab.
   On change d'étape en défilant, en cliquant la croix / OK / retour, ou au clavier (← →)
   ========================================================= */
// Un écran par étape (data-node du HTML) : icône, titre, 3 lignes courtes
const SCREENS = [
  { icon: "box", title: "INTERNET", lines: ["Box opérateur", "Réseau domestique", "Suite : le pare-feu"] },
  { icon: "server", title: "PROXMOX VE", lines: ["i7 2e gen · 16 Go", "VM Debian, Windows", "LXC · vmbr1 trunk"] },
  { icon: "router", title: "PFSENSE", lines: ["Routeur, pare-feu", "Serveur DHCP", "Bloqué par défaut"] },
  { icon: "switch", title: "LAN", lines: ["10.0.0.0/24", "Uptime Kuma", "AdGuard · client"] },
  { icon: "web", title: "DMZ · VLAN 20", lines: ["10.0.20.0/24", "SRV-web Nginx", "2 sites, isolés"] },
  { icon: "switchOff", title: "VLAN 30", lines: ["10.0.30.0/24", "Réservé", "Proxy HTTPS, AD..."] },
  { icon: "admin", title: "ADMIN", lines: ["PC Fedora", "Tailscale, SSH clé", "0 port ouvert"] },
];
const LCD_W = 320, LCD_H = 160;
const INK = [204, 0, 0], LIT = [250, 249, 246];   // pixels rouges sur écran blanc, couleurs du site
const RED = 0xcc0000;

// Icônes 1 bit dessinées en noir dans un carré de 64 px (seuillées ensuite)
function lcdIcon(g, kind, t) {
  const blink = Math.floor(t * 3) % 2, line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  g.lineWidth = 3;
  switch (kind) {
    case "box":
      g.strokeRect(6, 28, 52, 24); line(16, 28, 10, 8); line(48, 28, 54, 8);
      [0, 1, 2].forEach((i) => (i !== 2 || blink) && g.fillRect(14 + i * 10, 38, 5, 5));
      break;
    case "server":
      g.strokeRect(18, 2, 28, 60); line(22, 14, 42, 14); line(22, 22, 42, 22);
      if (blink) g.fillRect(29, 46, 6, 6);
      break;
    case "router":
      g.strokeRect(4, 34, 56, 20); line(14, 34, 8, 8); line(50, 34, 56, 8); line(32, 34, 32, 12);
      [0, 1, 2, 3].forEach((i) => i !== Math.floor(t * 4) % 4 && g.fillRect(12 + i * 11, 42, 5, 5));
      break;
    case "switch":
    case "switchOff":
      if (kind === "switchOff") g.setLineDash([5, 4]);
      g.strokeRect(2, 22, 60, 22);
      g.setLineDash([]);
      for (let i = 0; i < 6; i++) {
        if (kind === "switch") g.fillRect(7 + i * 9, 29, 6, 8);
        else { g.lineWidth = 1.5; g.strokeRect(7.5 + i * 9, 29.5, 5, 7); g.lineWidth = 3; }
      }
      if (kind === "switch" && blink) g.fillRect(52, 48, 6, 4);
      break;
    case "web":
      g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(32, 32, Math.max(1, 26 * Math.abs(Math.cos(t * 1.5))), 26, 0, 0, Math.PI * 2); g.stroke();
      line(6, 32, 58, 32);
      break;
    case "admin":
      g.strokeRect(10, 8, 44, 32); line(2, 50, 62, 50); line(10, 40, 2, 50); line(54, 40, 62, 50);
      g.font = '700 14px "Red Hat Mono", monospace';
      g.fillText(blink ? ">_" : ">", 16, 25);
      break;
  }
}

async function initBoard() {
  // la police doit être chargée avant de dessiner l'écran et l'inscription
  await Promise.race([
    Promise.all([document.fonts.load('500 13px "Red Hat Mono"'), document.fonts.load('900 64px "Red Hat Display"')]),
    new Promise((r) => setTimeout(r, 1500)),
  ]);

  const canvas = document.getElementById("board");
  const s = createStage(canvas, { fov: 30, shadowSize: 1024 });
  const { scene, camera, sun } = s;
  sun.position.set(4, 10, 8);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  sun.shadow.camera.updateProjectionMatrix();

  const dev = new THREE.Group();
  scene.add(dev);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; dev.add(m); return m; };

  // ---- Coque : profil plat, bout gauche à pans coupés, arêtes arrondies par le biseau ----
  const W = 10.4, H = 4.4, r = 0.7, c = 1.2;
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2 + c, H / 2);
  shape.lineTo(W / 2 - r, H / 2);
  shape.quadraticCurveTo(W / 2, H / 2, W / 2, H / 2 - r);
  shape.lineTo(W / 2, -H / 2 + r);
  shape.quadraticCurveTo(W / 2, -H / 2, W / 2 - r, -H / 2);
  shape.lineTo(-W / 2 + c, -H / 2);
  shape.lineTo(-W / 2, -H / 2 + c);
  shape.lineTo(-W / 2, H / 2 - c);
  shape.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.1, bevelEnabled: true, bevelThickness: 0.32, bevelSize: 0.3, bevelSegments: 6, curveSegments: 16 });
  bodyGeo.center();
  bodyGeo.computeBoundingBox();
  const FZ = bodyGeo.boundingBox.max.z;   // face avant
  add(bodyGeo, new THREE.MeshStandardMaterial({ color: 0xf3f2ee, roughness: 0.55 }), 0, 0, 0).receiveShadow = true;

  // ---- Écran LCD : canvas 1 bit, rétroéclairé (non éclairé par la scène) ----
  const SX = -1.3, SY = 0.3;
  add(new RoundedBoxGeometry(5.0, 2.75, 0.12, 4, 0.16), matte(0x2f2d2b, { roughness: 0.4 }), SX, SY, FZ);
  const lcd = document.createElement("canvas");
  lcd.width = LCD_W; lcd.height = LCD_H;
  const g = lcd.getContext("2d", { willReadFrequently: true });
  const lcdTex = new THREE.CanvasTexture(lcd);
  lcdTex.colorSpace = THREE.SRGBColorSpace;
  lcdTex.magFilter = THREE.NearestFilter;   // pixels nets, effet écran rétro
  lcdTex.generateMipmaps = false;
  lcdTex.minFilter = THREE.LinearFilter;
  add(new THREE.PlaneGeometry(4.6, 2.3), new THREE.MeshBasicMaterial({ map: lcdTex, toneMapped: false }), SX, SY, FZ + 0.065).castShadow = false;

  // ---- Inscription sous l'écran ----
  const lab = document.createElement("canvas");
  lab.width = 512; lab.height = 96;
  const lg = lab.getContext("2d");
  lg.font = 'italic 900 70px "Red Hat Display", system-ui, sans-serif';
  lg.fillStyle = "#cc0000";
  lg.textBaseline = "middle";
  lg.fillText("HOMELAB", 8, 52);
  const labTex = new THREE.CanvasTexture(lab);
  labTex.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.PlaneGeometry(3.4, 0.64), new THREE.MeshStandardMaterial({ map: labTex, transparent: true, roughness: 0.5 }), SX - 0.6, -1.5, FZ + 0.005).castShadow = false;

  // ---- Boutons : croix directionnelle, OK, retour ----
  const btnMat = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.45 });
  const markMat = matte(0x7a0000);
  const DX = 2.75, DY = 0.3;
  const dpad = add(new THREE.CylinderGeometry(1.2, 1.2, 0.22, 48), btnMat, DX, DY, FZ + 0.1);
  dpad.rotation.x = Math.PI / 2;
  const tri = new THREE.Shape([new THREE.Vector2(0, 0.17), new THREE.Vector2(-0.16, -0.1), new THREE.Vector2(0.16, -0.1)]);
  [0, 1, 2, 3].forEach((i) => {
    const a = (i * Math.PI) / 2;
    const m = new THREE.Mesh(new THREE.ShapeGeometry(tri), markMat);
    dpad.add(m);
    // repère du disque tourné : son axe y pointe vers la caméra
    m.position.set(Math.sin(a) * 0.85, 0.112, -Math.cos(a) * 0.85);
    m.rotation.set(-Math.PI / 2, 0, -a);
  });
  add(new THREE.TorusGeometry(0.47, 0.035, 8, 40), markMat, DX, DY, FZ + 0.215);
  const ok = add(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 32), btnMat, DX, DY, FZ + 0.15);
  ok.rotation.x = Math.PI / 2;
  const back = add(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 32), btnMat, 4.45, -0.95, FZ + 0.12);
  back.rotation.x = Math.PI / 2;
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 20, Math.PI * 1.4), markMat);
  arc.rotation.set(-Math.PI / 2, 0.6, 0);
  arc.position.y = 0.125;
  back.add(arc);
  [dpad, ok, back].forEach((b) => { b.userData.z0 = b.position.z; b.userData.t0 = -9; });

  // ---- Détails : voyant, fente carte SD ----
  const led = new THREE.MeshStandardMaterial({ color: 0x2bd46a, emissive: 0x2bd46a, emissiveIntensity: 0.6 });
  add(new THREE.SphereGeometry(0.07, 12, 8), led, 1.25, -0.95, FZ + 0.02);
  add(new RoundedBoxGeometry(1.3, 0.14, 0.06, 2, 0.03), matte(0x3a3836), 3.1, -1.85, FZ);
  add(new RoundedBoxGeometry(0.16, 0.14, 0.06, 2, 0.03), matte(0x3a3836), 2.15, -1.85, FZ);

  // ombre douce au sol
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.08 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.4;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- Écran : dessin, transition latérale, seuillage 1 bit ----
  let step = 0, slideDir = 1, slideT0 = -9, lastDraw = -9;
  const now = () => performance.now() / 1000;
  const drawLCD = (t) => {
    const p = reduceMotion ? 1 : Math.min(1, (t - slideT0) / 0.28), e = 1 - (1 - p) ** 3;
    const sc = SCREENS[step];
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillStyle = "#fff";
    g.fillRect(0, 0, LCD_W, LCD_H);
    // barre de titre inversée
    g.fillStyle = "#000";
    g.fillRect(0, 0, LCD_W, 22);
    g.fillStyle = g.strokeStyle = "#fff";
    g.font = '500 13px "Red Hat Mono", monospace';
    g.fillText("HOMELAB.SYS", 10, 12);
    g.textAlign = "right";
    g.fillText(`${String(step + 1).padStart(2, "0")}/${String(SCREENS.length).padStart(2, "0")}`, 274, 12);
    g.textAlign = "left";
    g.lineWidth = 2;
    g.strokeRect(284, 6, 24, 11);
    g.fillRect(308, 9, 3, 5);
    g.fillRect(287, 9, 15, 5);
    // contenu, qui glisse depuis la droite (suivant) ou la gauche (précédent)
    g.save();
    g.beginPath(); g.rect(0, 24, LCD_W, LCD_H - 24); g.clip();
    g.translate(slideDir * (1 - e) * LCD_W, 0);
    g.fillStyle = g.strokeStyle = "#000";
    g.save(); g.translate(14, 42); lcdIcon(g, sc.icon, t); g.restore();
    g.font = '700 22px "Red Hat Mono", monospace';
    g.fillText(sc.title, 100, 47);
    g.font = '500 15px "Red Hat Mono", monospace';
    sc.lines.forEach((l, i) => g.fillText(l, 100, 76 + i * 20));
    g.restore();
    // pied : progression et touches
    g.fillStyle = g.strokeStyle = "#000";
    g.lineWidth = 2;
    for (let i = 0; i < SCREENS.length; i++) i <= step ? g.fillRect(14 + i * 14, 138, 10, 10) : g.strokeRect(15 + i * 14, 139, 8, 8);
    const arrow = (x, d) => { g.beginPath(); g.moveTo(x + d * 6, 143); g.lineTo(x - d * 4, 136); g.lineTo(x - d * 4, 150); g.fill(); };
    if (step > 0) arrow(262, -1);
    if (step < SCREENS.length - 1) arrow(300, 1);
    g.font = '500 11px "Red Hat Mono", monospace';
    g.fillText("OK", 274, 144);
    // 1 bit : chaque pixel est soit allumé, soit éteint
    const img = g.getImageData(0, 0, LCD_W, LCD_H), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const c = d[i] < 150 ? INK : LIT;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    lcdTex.needsUpdate = true;
  };

  // ---- État piloté par les étapes ----
  const steps = [...document.querySelectorAll(".step")];
  const applyStep = (n) => {
    if (n === step && slideT0 > 0) return;
    slideDir = n >= step ? 1 : -1;
    step = n;
    slideT0 = now();
    drawLCD(slideT0);
    s.invalidate();
  };
  const stepObs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      steps.forEach((el) => el.classList.toggle("active", el === e.target));
      applyStep(+e.target.dataset.node);
    }
  }, { rootMargin: "-50% 0px -50% 0px" });
  steps.forEach((el) => stepObs.observe(el));
  steps[0].classList.add("active");
  applyStep(0);

  // ---- Interaction : les boutons font défiler la page jusqu'à l'étape voulue ----
  const go = (d, btn) => {
    btn.userData.t0 = now();
    const n = Math.max(0, Math.min(SCREENS.length - 1, step + d));
    if (n !== step) steps[n].scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), pointer = new THREE.Vector2(), tilt = new THREE.Vector2();
  const hitAt = (e) => {
    const rc = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects([ok, dpad, back], false)[0];
  };
  canvas.addEventListener("pointermove", (e) => {
    pointer.set((e.offsetX / canvas.clientWidth) * 2 - 1, 1 - (e.offsetY / canvas.clientHeight) * 2);
    canvas.style.cursor = hitAt(e) ? "pointer" : "";
  });
  canvas.addEventListener("pointerleave", () => pointer.set(0, 0));
  canvas.addEventListener("click", (e) => {
    const hit = hitAt(e);
    if (!hit) return;
    if (hit.object === ok) return go(1, ok);
    if (hit.object === back) return go(-1, back);
    // croix : droite / bas = suivant, gauche / haut = précédent
    const p = dev.worldToLocal(hit.point.clone()), dx = p.x - DX, dy = p.y - DY;
    go(Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : -Math.sign(dy), dpad);
  });
  let inView = false;
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; }).observe(canvas);
  addEventListener("keydown", (e) => {
    if (!inView || e.target.closest?.("input, textarea, select, [contenteditable]")) return;
    if (e.key === "ArrowRight") go(1, dpad);
    else if (e.key === "ArrowLeft") go(-1, dpad);
  });

  // ---- Cadrage : l'appareil occupe une part fixe de la largeur ----
  s.resize = (w, h) => {
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), small = isSmall();
    const dist = Math.max(5.7 / (tanV * (w / h) * (small ? 0.84 : 0.42)), 2.7 / (tanV * 0.5));
    camera.position.set(0, dist * 0.1, dist);
    camera.lookAt(0, 0, 0);
    // décale le cadre pour laisser la place aux cartes de texte
    if (small) camera.setViewOffset(w, h, 0, h * 0.24, w, h);
    else camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
  };

  dev.rotation.set(-0.12, -0.2, 0.02);
  s.frame = (dt, t) => {
    const tn = now();
    if (!reduceMotion) {
      tilt.lerp(pointer, damp(dt, 4));
      dev.rotation.set(-0.12 - tilt.y * 0.15, -0.2 + Math.sin(t * 0.5) * 0.06 + tilt.x * 0.25, 0.02);
      dev.position.y = Math.sin(t * 0.9) * 0.08;
      led.emissiveIntensity = 0.3 + 0.5 * Math.abs(Math.sin(t * 2));
    }
    // bouton enfoncé un instant
    [dpad, ok, back].forEach((b) => { b.position.z = b.userData.z0 - 0.08 * Math.max(0, 1 - (tn - b.userData.t0) / 0.18); });
    if (tn - lastDraw > 0.12 || tn - slideT0 < 0.3) { drawLCD(tn); lastDraw = tn; }
  };
}

/* =========================================================
   « Ce que j'apporte » : enveloppes → lettre en fenêtre modale
   ========================================================= */
function initLetters() {
  const dlg = document.getElementById("letter");
  const paper = dlg.querySelector(".paper");
  const body = dlg.querySelector(".paper-body");
  const count = document.getElementById("mail-read");
  const read = new Set();
  let current = null, busy = false;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? 0 : ms));

  // animation FLIP : la feuille part de (ou revient vers) l'enveloppe
  const fly = (env, back) => {
    if (reduceMotion) return Promise.resolve();
    const a = env.getBoundingClientRect(), b = paper.getBoundingClientRect();
    const from = `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${a.width / b.width})`;
    const frames = [{ transform: from, opacity: 0.4 }, { transform: "none", opacity: 1 }];
    return paper.animate(back ? frames.reverse() : frames, { duration: back ? 380 : 520, easing: "cubic-bezier(.2,.7,.2,1)", fill: back ? "forwards" : "none" }).finished;
  };

  const open = async (env) => {
    if (busy) return;
    busy = true; current = env;
    env.classList.add("opening");
    env.querySelector(".usb-status").textContent = "montage…";
    await wait(800);
    body.innerHTML = env.parentElement.querySelector(".letter-src").innerHTML;
    read.add(env);
    count.textContent = read.size;   // compteur affiché dans la lettre ouverte
    dlg.showModal();
    paper.scrollTop = 0;
    paper.focus();
    await fly(env);
    busy = false;
  };

  const close = async (instant) => {
    if (busy || !current) return;
    busy = true;
    const env = current;
    if (!instant) await fly(env, true);
    dlg.close();
    paper.getAnimations().forEach((a) => a.cancel());
    env.classList.remove("opening");
    env.classList.add("read");
    env.querySelector(".usb-status").textContent = "lue ✓";
    env.setAttribute("aria-label", env.textContent.replace(/\s+/g, " ").trim());
    if (!instant) env.focus();
    current = null; busy = false;
  };

  document.querySelectorAll(".usb").forEach((env) => env.addEventListener("click", () => open(env)));
  dlg.querySelector(".paper-close").addEventListener("click", () => close());
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });      // Échap
  dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });    // clic sur le fond
  body.addEventListener("click", (e) => { if (e.target.closest("a")) close(true); }); // lien vers un projet
}

initFirewall();
initDepth();
initLetters();
if (hasWebGL()) {
  document.documentElement.classList.add("has-3d");
  initCore();
  initBoard();
}
