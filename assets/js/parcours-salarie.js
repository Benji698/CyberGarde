/* Règles de validation du parcours salarié : UNE SEULE source de vérité.
   Utilisé par la page d'accueil du parcours (« Ma progression ») et par l'attestation de fin de parcours,
   pour ne jamais avoir deux systèmes de validation différents.
   Ce fichier ne fait que LIRE le stockage : il n'écrit jamais rien.
   Dépend de : storage.js (Store) et data/salaries-sims.js (liste des simulateurs). */
(function () {
  // Identifiants des 12 fiches : attribut data-lesson des boutons « Marquer comme lu » de salaries/cours.html
  var FICHES = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9', 'l10', 'l11', 'l12'];
  // Meilleur score minimal à obtenir au QCM, en pourcentage
  var SEUIL_QCM = 80;

  // Un score valide est un nombre (protège contre une valeur absente ou modifiée à la main)
  function estUnScore(valeur) {
    return typeof valeur === 'number' && isFinite(valeur);
  }

  // Renvoie l'état détaillé des 3 conditions et indique si le parcours est terminé.
  function etat() {
    // Condition 1 : fiches lues. On ne compte que les identifiants connus, une seule fois chacun.
    var lues = Store.get('salaries.coursLus', []);
    if (!Array.isArray(lues)) lues = [];
    var nbFiches = FICHES.filter(function (id) { return lues.indexOf(id) !== -1; }).length;

    // Condition 2 : simulateurs terminés. Un simulateur est terminé dès qu'un score a été enregistré.
    var scores = Store.get('salaries.sims', {});
    if (!scores || typeof scores !== 'object') scores = {};
    var simDefs = window.DATA_SALARIES_SIMS.liste;
    var nbSims = simDefs.filter(function (s) { return estUnScore(scores[s.id]); }).length;

    // Condition 3 : meilleur score au QCM (null si aucun questionnaire complet n'a été enregistré)
    var best = Store.get('salaries.quiz.best', null);
    if (!estUnScore(best)) best = null;

    var fiches = { faites: nbFiches, total: FICHES.length, ok: nbFiches === FICHES.length };
    var sims = { faits: nbSims, total: simDefs.length, ok: nbSims === simDefs.length };
    var qcm = { best: best, seuil: SEUIL_QCM, ok: best !== null && best >= SEUIL_QCM };

    return {
      fiches: fiches,
      sims: sims,
      qcm: qcm,
      // Le parcours n'est terminé que si les TROIS conditions sont remplies en même temps
      termine: fiches.ok && sims.ok && qcm.ok
    };
  }

  window.ParcoursSalarie = { etat: etat, SEUIL_QCM: SEUIL_QCM };
})();
