/* PrintFlow — notifications partagées (toutes les pages)
   Stockage : localStorage 'pf_notifs_<email>' (même clé sur toutes les pages). */
(function () {
  'use strict';
  var raw = sessionStorage.getItem('pf_user');
  if (!raw || typeof firebase === 'undefined') return;
  var ME = JSON.parse(raw || '{}');
  var KEY = 'pf_notifs_' + (ME.email || 'guest');

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(list) { localStorage.setItem(KEY, JSON.stringify(list)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ── Cloche : injectée si la page n'en a pas ── */
  function ensureBell() {
    if (document.getElementById('btn-notif')) return;
    var host = document.querySelector('.topbar-right');
    var html =
      '<button class="btn-notif" id="btn-notif" onclick="toggleNotifs()" title="Notifications">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/></svg>' +
        '<span class="notif-badge" id="notif-badge" style="display:none;">0</span>' +
      '</button>' +
      '<div class="notif-panel" id="notif-panel" style="display:none;">' +
        '<div class="notif-header"><span>Notifications</span><button onclick="clearNotifs()">Tout effacer</button></div>' +
        '<div class="notif-list" id="notif-list"><div class="notif-empty">Aucune notification</div></div>' +
      '</div>';
    var wrap = document.createElement('div');
    wrap.style.display = 'contents';
    wrap.innerHTML = html;
    if (host) {
      var fb = host.querySelector('.fb-status');
      if (fb && fb.nextSibling) host.insertBefore(wrap, fb.nextSibling); else host.appendChild(wrap);
    } else {
      var fb2 = document.querySelector('.topbar .fb-status');
      if (fb2) fb2.parentNode.insertBefore(wrap, fb2.nextSibling);
      else { var tb = document.querySelector('.topbar'); if (tb) tb.appendChild(wrap); }
    }
  }

  /* ── Rendu ── */
  function renderBadge() {
    var badge = document.getElementById('notif-badge'), btn = document.getElementById('btn-notif');
    if (!badge || !btn) return;
    var unread = load().filter(function (n) { return !n.read; }).length;
    badge.textContent = unread > 9 ? '9+' : String(unread);
    badge.style.display = unread > 0 ? '' : 'none';
    btn.classList.toggle('has-notif', unread > 0);
  }

  function renderList() {
    var list = document.getElementById('notif-list');
    if (!list) return;
    var N = load();
    if (!N.length) { list.innerHTML = '<div class="notif-empty">Aucune notification</div>'; return; }
    list.innerHTML = N.map(function (n) {
      var time = new Date(n.time).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      var click = n.demandeId ? 'onclick="openFromNotifShared(\'' + esc(n.demandeId) + '\')" style="cursor:pointer;"' : '';
      return '<div class="notif-item ' + (n.read ? 'read' : 'unread') + '" ' + click + '>' +
        '<span class="notif-icon">' + n.icon + '</span><div class="notif-content">' +
        '<div class="notif-text">' + esc(n.text) + '</div><div class="notif-sub">' + esc(n.sub) + '</div>' +
        '<div class="notif-time">' + time + '</div></div></div>';
    }).join('');
  }

  function addNotif(n) {
    var N = load();
    if (N.some(function (x) { return x.id === n.id; })) return;   // déjà créée par un autre onglet
    N.unshift(n);
    save(N.slice(0, 50));
    renderBadge(); renderList();
  }

  /* ── Actions (globales, appelées par le HTML) ── */
  window.toggleNotifs = function () {
    var panel = document.getElementById('notif-panel');
    var open = panel.style.display === 'none';
    panel.style.display = open ? '' : 'none';
    if (open) {
      var N = load(); N.forEach(function (n) { n.read = true; }); save(N);
      renderBadge(); renderList();
    }
  };
  window.clearNotifs = function () { save([]); renderBadge(); renderList(); };

  /* Clic sur une notification : ouvre la demande (page Demandes si on est ailleurs) */
  window.openFromNotifShared = function (id) {
    var panel = document.getElementById('notif-panel');
    if (panel) panel.style.display = 'none';
    if (typeof window.openFromNotif === 'function') window.openFromNotif(id);
    else location.href = 'dashboard.html?open=' + encodeURIComponent(id);
  };

  document.addEventListener('click', function (e) {
    var panel = document.getElementById('notif-panel'), btn = document.getElementById('btn-notif');
    if (panel && btn && !panel.contains(e.target) && !btn.contains(e.target)) panel.style.display = 'none';
  });
  window.addEventListener('storage', function (e) { if (e.key === KEY) { renderBadge(); renderList(); } });

  /* ── Détection des changements (temps réel) ── */
  var prev = {}, first = true;
  function check(docs) {
    var now = new Date().toISOString(), bucket = Math.floor(Date.now() / 60000);
    docs.forEach(function (d) {
      var p = prev[d.id];
      if (!first && !p) return;
      if (p) {
        if (p.statut !== 'en_cours' && d.statut === 'en_cours') {
          addNotif({ id: 'status_' + d.id + '_' + bucket, type: 'status', icon: '🔄', text: (d.commande || '') + ' passée En cours',
                     sub: d.client || '', time: now, read: false, demandeId: d.id });
        }
        var pm = (p.messages || []).length, nm = (d.messages || []).length;
        if (nm > pm) {
          var last = d.messages[nm - 1];
          if (last && last.email !== ME.email) {
            var t = String(last.text || '');
            addNotif({ id: 'msg_' + d.id + '_' + nm, type: 'message', icon: '💬', text: 'Nouveau message sur ' + (d.commande || ''),
                       sub: (last.author || '') + ' : ' + t.slice(0, 40) + (t.length > 40 ? '…' : ''), time: now, read: false, demandeId: d.id });
          }
        }
      }
    });
    docs.forEach(function (d) { prev[d.id] = { statut: d.statut, messages: d.messages || [] }; });
    first = false;
  }

  function init() {
    ensureBell(); renderBadge(); renderList();
    try {
      firebase.firestore().collection('demandes').onSnapshot(function (snap) {
        check(snap.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }));
      }, function () {});
    } catch (e) { /* Firebase pas encore prêt */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
