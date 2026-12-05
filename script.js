// ---------- Navigation entre les pages ----------
// L'accueil (#home) est affiché par défaut. Les autres pages sont des
// <section class="page"> cachées, affichées selon l'adresse (#ecole, #cv…).

const home = document.getElementById('home');
const pages = document.querySelectorAll('section.page');
const menuLinks = document.querySelectorAll('.menu > li > a');
const navbar = document.querySelector('.navbar');
const menuButton = document.getElementById('menu-btn');

function showPage() {
  const id = location.hash.slice(1) || 'accueil';
  const page = document.querySelector('section.page#' + CSS.escape(id));

  home.hidden = Boolean(page);
  pages.forEach(p => { p.hidden = p !== page; });

  // Lien actif dans le menu (les pages de projet allument « Projets »)
  let current = page ? id : 'accueil';
  if (id.startsWith('projet')) current = 'projets';
  menuLinks.forEach(link => {
    const isCurrent = link.hash === '#' + current;
    link.classList.toggle('active', isCurrent);
    if (isCurrent) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  setMenuOpen(false);

  // Nouvelle page : on remonte en haut. Ancre de l'accueil : on y descend.
  const anchor = !page && id !== 'accueil' && document.getElementById(id);
  if (anchor) anchor.scrollIntoView();
  else window.scrollTo(0, 0);
}

window.addEventListener('hashchange', showPage);
showPage();


// ---------- Menu sur téléphone et tablette ----------

function setMenuOpen(open) {
  navbar.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', open);
  menuButton.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
}

menuButton.addEventListener('click', () => {
  setMenuOpen(!navbar.classList.contains('open'));
});

// Fermer en touchant ailleurs ou avec Échap
document.addEventListener('click', event => {
  if (!navbar.contains(event.target)) setMenuOpen(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') setMenuOpen(false);
});


// ---------- Fenêtre « Me contacter » ----------

const contact = document.getElementById('contact');
const email = 'valentinvendevillepro51@gmail.com';
const copyLabel = document.getElementById('copy-label');

document.querySelectorAll('.open-contact').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();
    contact.showModal();
  });
});

contact.querySelector('.round-btn').addEventListener('click', () => contact.close());

// Clic sur le fond assombri = fermer
contact.addEventListener('click', event => {
  if (event.target === contact) contact.close();
});

document.getElementById('copy-email').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(email);
    copyLabel.textContent = 'Adresse copiée';
  } catch {
    copyLabel.textContent = "Copie impossible : sélectionnez l'adresse à la main";
  }
  setTimeout(() => { copyLabel.textContent = email; }, 2000);
});
