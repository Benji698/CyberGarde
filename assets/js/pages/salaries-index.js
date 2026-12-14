/* Script de la page salaries/index.html (séparé du HTML pour permettre une politique CSP stricte). */
function render() {
  // Les règles de validation sont centralisées dans assets/js/parcours-salarie.js
  var e = ParcoursSalarie.etat();

  var steps = [
    { label: 'Cours lus', value: e.fiches.faites + ' / ' + e.fiches.total, done: e.fiches.ok, part: e.fiches.faites / e.fiches.total },
    { label: 'Simulateurs terminés', value: e.sims.faits + ' / ' + e.sims.total, done: e.sims.ok, part: e.sims.faits / e.sims.total },
    { label: 'QCM (meilleur score)', value: e.qcm.best == null ? 'Pas encore passé' : e.qcm.best + ' %', done: e.qcm.ok, part: e.qcm.best == null ? 0 : Math.min(1, e.qcm.best / e.qcm.seuil) }
  ];
  var overall = steps.reduce(function (s, x) { return s + x.part; }, 0) / steps.length * 100;
  document.getElementById('overall').innerHTML = UI.progressBar(overall, 'Parcours complété');
  document.getElementById('checklist').innerHTML = steps.map(function (s) {
    return '<li>' + (s.done ? '<span class="tag ok">✓ Fait</span>' : '<span class="tag">En cours</span>') +
      '<span>' + s.label + '</span><span class="state muted">' + s.value + '</span></li>';
  }).join('');

  // Carte « Mon attestation » : elle revérifie elle-même les conditions
  Attestation.rafraichir();
}
document.getElementById('reset').addEventListener('click', function () {
  if (confirm('Effacer toute votre progression du parcours salarié ?')) {
    Store.reset('salaries');
    Attestation.fermer(); // efface aussi le prénom et le nom éventuellement saisis
    render();
  }
});
// Actualisation quand on revient sur la page avec le bouton « Retour » du navigateur
// (la page peut être restaurée depuis le cache sans relancer les scripts)...
window.addEventListener('pageshow', function (ev) { if (ev.persisted) render(); });
// ... ou quand la progression change dans un autre onglet
window.addEventListener('storage', render);
render();
