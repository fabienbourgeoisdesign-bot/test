/* PrintFlow — menu de gauche repliable (toutes les pages).
   Choix mémorisé sur l'appareil : localStorage 'pf_sidebar' = '1' quand le menu est replié. */
(function () {
  'use strict';
  var KEY = 'pf_sidebar', root = document.documentElement;
  function isCollapsed() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  if (isCollapsed()) root.classList.add('sb-collapsed');

  /* Couleurs des statuts : anciennes couleurs si l'utilisateur l'a choisi dans Paramètres */
  try {
    var who = (JSON.parse(localStorage.getItem('pf_user') || '{}').email) || 'guest';
    if (localStorage.getItem('pf_status_colors_' + who) === 'classic') root.classList.add('st-classic');
  } catch (e) {}   // appliqué avant l'affichage, sans clignotement

  function sync(btn) {
    var c = root.classList.contains('sb-collapsed');
    btn.setAttribute('aria-expanded', c ? 'false' : 'true');
    btn.setAttribute('aria-label', c ? 'Déplier le menu' : 'Replier le menu');
    btn.title = c ? 'Déplier le menu' : 'Replier le menu';
  }

  function init() {
    var logo = document.querySelector('.sidebar .sidebar-logo');
    if (!logo || document.getElementById('sb-toggle')) return;
    var btn = document.createElement('button');
    btn.id = 'sb-toggle';
    btn.className = 'sb-toggle';
    btn.type = 'button';
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
    btn.addEventListener('click', function () {
      var c = root.classList.toggle('sb-collapsed');
      try { localStorage.setItem(KEY, c ? '1' : '0'); } catch (e) {}
      sync(btn);
    });
    logo.appendChild(btn);
    sync(btn);
    /* Menu replié : le nom de chaque entrée reste lisible au survol */
    document.querySelectorAll('.sidebar .nav-item').forEach(function (el) {
      if (!el.title) el.title = el.textContent.trim();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
