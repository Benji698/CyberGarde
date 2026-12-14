/* Attestation de fin de parcours (page salaries/index.html).
   1. Affiche la carte « Mon attestation » : verrouillée ou disponible selon la progression réelle.
   2. Demande le prénom et le nom dans une fenêtre modale.
   3. Affiche l'attestation dans un aperçu imprimable (window.print : imprimante ou « Enregistrer au format PDF »).

   Sécurité :
   - les conditions sont revérifiées à CHAQUE étape (affichage, ouverture du formulaire, génération,
     impression) : désactiver le bouton ne suffit pas, on peut le réactiver avec les outils du navigateur ;
   - l'identité saisie est insérée avec textContent (jamais innerHTML) : elle est affichée comme du texte,
     sans jamais être interprétée comme du HTML ;
   - l'identité n'est jamais enregistrée (ni localStorage, ni cookie) ni envoyée : elle n'existe que dans la page,
     le temps de l'aperçu, et elle est effacée à la fermeture, à l'annulation et à la réinitialisation.
   Dépend de : storage.js, ui.js, parcours-salarie.js, data/salaries-quiz.js. */
(function () {
  var LONGUEUR_MAX = 50;
  // Une ou plusieurs suites de lettres (accents compris), séparées par UN espace, une apostrophe ou un trait d'union.
  // Exemples acceptés : « Éloïse », « Jean-Pierre », « N'Diaye », « Le Goff ». Chiffres et symboles refusés.
  var FORMAT_NOM = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u;

  var carte = document.getElementById('attestation');
  var icone = document.getElementById('attest-icon');
  var message = document.getElementById('attest-message');
  var restant = document.getElementById('attest-restant');
  var bouton = document.getElementById('attest-btn');
  var dialog = document.getElementById('attest-dialog');
  var form = document.getElementById('attest-form');
  var champPrenom = document.getElementById('attest-prenom');
  var champNom = document.getElementById('attest-nom');
  var apercu = document.getElementById('attest-viewer');
  // Éléments de la page à rendre inactifs (inert) pendant l'aperçu
  var reste = [document.getElementById('site-header'), document.querySelector('main'), document.getElementById('site-footer')];

  /* ---------- 1. Carte « Mon attestation » ---------- */

  function pluriel(n, singulier, plurielForme) {
    return n + ' ' + (n > 1 ? plurielForme : singulier);
  }

  // « a », « a et b », « a, b et c »
  function enumerer(liste) {
    if (liste.length <= 1) return liste.join('');
    return liste.slice(0, -1).join(', ') + ' et ' + liste[liste.length - 1];
  }

  // Construit la phrase d'explication et la liste des conditions restantes à partir de l'état réel
  function conditionsRestantes(e) {
    var phrase = [];
    var lignes = [];
    var fiches = e.fiches.total - e.fiches.faites;
    var sims = e.sims.total - e.sims.faits;

    if (fiches > 0) {
      phrase.push(pluriel(fiches, 'fiche à lire', 'fiches à lire'));
      lignes.push({ texte: 'Lire ' + pluriel(fiches, 'fiche de cours', 'fiches de cours'), etat: e.fiches.faites + ' / ' + e.fiches.total });
    }
    if (sims > 0) {
      phrase.push(pluriel(sims, 'simulateur à terminer', 'simulateurs à terminer'));
      lignes.push({ texte: 'Terminer ' + pluriel(sims, 'simulateur', 'simulateurs'), etat: e.sims.faits + ' / ' + e.sims.total });
    }
    if (!e.qcm.ok) {
      if (e.qcm.best === null) {
        phrase.push('le QCM à réussir avec au moins ' + e.qcm.seuil + ' %');
        lignes.push({ texte: 'Obtenir au moins ' + e.qcm.seuil + ' % au QCM', etat: 'Pas encore passé' });
      } else {
        phrase.push('le QCM à réussir avec au moins ' + e.qcm.seuil + ' % (meilleur score actuel : ' + e.qcm.best + ' %)');
        lignes.push({ texte: 'Obtenir au moins ' + e.qcm.seuil + ' % au QCM', etat: 'Meilleur score : ' + e.qcm.best + ' %' });
      }
    }
    return {
      phrase: 'Il vous reste ' + enumerer(phrase) + ' pour débloquer votre attestation.',
      lignes: lignes
    };
  }

  // VÉRIFICATION N° 1 : à l'affichage de la carte
  function rafraichir() {
    var e = ParcoursSalarie.etat();
    carte.classList.toggle('locked', !e.termine);
    carte.classList.toggle('unlocked', e.termine);
    icone.innerHTML = UI.icons[e.termine ? 'check' : 'lock']; // icônes SVG du site (contenu fixe)
    bouton.disabled = !e.termine;

    if (e.termine) {
      message.textContent = 'Félicitations ! Vous avez terminé votre parcours de sensibilisation à la cybersécurité. Votre attestation est disponible.';
      restant.innerHTML = '';
    } else {
      var r = conditionsRestantes(e);
      message.textContent = r.phrase;
      // innerHTML possible ici : uniquement des nombres et des textes écrits dans ce fichier (aucune saisie utilisateur)
      restant.innerHTML = r.lignes.map(function (l) {
        return '<li><span class="tag">À faire</span><span>' + l.texte + '</span><span class="state muted">' + l.etat + '</span></li>';
      }).join('');
      // Si la progression a été perdue entre-temps (réinitialisation, autre onglet), on ferme tout
      fermer();
    }
  }

  /* ---------- 2. Formulaire d'identité ---------- */

  // VÉRIFICATION N° 2 : à l'ouverture du formulaire
  bouton.addEventListener('click', function () {
    if (!ParcoursSalarie.etat().termine) { rafraichir(); return; }
    effacerFormulaire();
    dialog.showModal();
    champPrenom.focus();
  });

  // Remplace les espaces multiples par un seul et retire ceux du début et de la fin
  function nettoyer(valeur) {
    return valeur.normalize('NFC').replace(/\s+/g, ' ').trim();
  }

  // Renvoie la valeur nettoyée si elle est valide, sinon affiche l'erreur et renvoie null
  function verifierChamp(champ, libelle) {
    var valeur = nettoyer(champ.value);
    var erreur = '';
    if (champ.value.length > 0 && valeur === '') erreur = 'Votre ' + libelle + ' ne peut pas contenir uniquement des espaces.';
    else if (valeur === '') erreur = 'Veuillez saisir votre ' + libelle + '.';
    else if (valeur.length > LONGUEUR_MAX) erreur = 'Votre ' + libelle + ' ne doit pas dépasser ' + LONGUEUR_MAX + ' caractères.';
    else if (!FORMAT_NOM.test(valeur)) erreur = 'Votre ' + libelle + ' ne peut contenir que des lettres, des espaces, des apostrophes et des traits d\'union.';

    document.getElementById(champ.id + '-erreur').textContent = erreur;
    champ.setAttribute('aria-invalid', erreur ? 'true' : 'false');
    return erreur ? null : valeur;
  }

  function effacerFormulaire() {
    form.reset();
    [champPrenom, champNom].forEach(function (champ) {
      champ.removeAttribute('aria-invalid');
      document.getElementById(champ.id + '-erreur').textContent = '';
    });
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault(); // rien n'est envoyé : tout se passe dans le navigateur

    // VÉRIFICATION N° 3 : au moment de générer le document
    var e = ParcoursSalarie.etat();
    if (!e.termine) { fermerFormulaire(); rafraichir(); return; }

    var prenom = verifierChamp(champPrenom, 'prénom');
    var nom = verifierChamp(champNom, 'nom');
    if (prenom === null) { champPrenom.focus(); return; }
    if (nom === null) { champNom.focus(); return; }

    remplirAttestation(prenom, nom, e);
    fermerFormulaire(); // la saisie est effacée : l'identité n'existe plus que dans l'aperçu
    ouvrirApercu();
  });

  // Ferme la modale et efface IMMÉDIATEMENT la saisie
  function fermerFormulaire() {
    if (dialog.open) dialog.close();
    effacerFormulaire();
  }

  document.getElementById('attest-annuler').addEventListener('click', fermerFormulaire);
  // Fermeture par la touche Échap : on efface aussi la saisie
  dialog.addEventListener('close', effacerFormulaire);

  /* ---------- 3. Génération, aperçu et impression ---------- */

  // Date du jour au format français : « 1er mars 2027 », « 14 décembre 2026 »
  function dateDuJour() {
    var d = new Date();
    var texte = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    return d.getDate() === 1 ? texte.replace(/^1 /, '1er ') : texte;
  }

  // Remplit toutes les zones [data-champ="..."] de l'aperçu, UNIQUEMENT avec textContent
  function ecrire(champ, valeur) {
    apercu.querySelectorAll('[data-champ="' + champ + '"]').forEach(function (el) { el.textContent = valeur; });
  }

  function remplirAttestation(prenom, nom, e) {
    ecrire('identite', prenom + ' ' + nom.toLocaleUpperCase('fr-FR')); // « Prénom NOM »
    ecrire('total-fiches', e.fiches.total);
    ecrire('total-sims', e.sims.total);
    ecrire('total-qcm', window.DATA_SALARIES_QUIZ.length);
    ecrire('fiches', e.fiches.faites + ' / ' + e.fiches.total);
    ecrire('sims', e.sims.faits + ' / ' + e.sims.total);
    ecrire('score', e.qcm.best + ' %');
    ecrire('date', dateDuJour());
  }

  function apercuOuvert() { return !apercu.hidden; }

  function ouvrirApercu() {
    apercu.hidden = false;
    document.body.classList.add('attest-ouverte');
    reste.forEach(function (el) { if (el) el.inert = true; }); // le reste de la page n'est plus utilisable
    apercu.scrollTop = 0;
    document.getElementById('attest-imprimer').focus();
  }

  // Ferme le formulaire et l'aperçu, et EFFACE toutes les données personnelles de la page
  function fermer() {
    fermerFormulaire();
    apercu.querySelectorAll('[data-champ]').forEach(function (el) { el.textContent = ''; });
    if (!apercuOuvert()) return;
    apercu.hidden = true;
    document.body.classList.remove('attest-ouverte');
    reste.forEach(function (el) { if (el) el.inert = false; });
    bouton.focus();
  }

  // VÉRIFICATION N° 4 : juste avant l'impression
  document.getElementById('attest-imprimer').addEventListener('click', function () {
    if (!ParcoursSalarie.etat().termine) { fermer(); rafraichir(); return; }
    window.print();
  });
  // Même contrôle si l'utilisateur lance l'impression avec Ctrl+P pendant l'aperçu
  window.addEventListener('beforeprint', function () {
    if (apercuOuvert() && !ParcoursSalarie.etat().termine) fermer();
  });

  document.getElementById('attest-fermer').addEventListener('click', fermer);
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && apercuOuvert()) fermer();
  });
  // En quittant la page, on efface aussi l'identité (la page peut rester en mémoire dans le cache du navigateur)
  window.addEventListener('pagehide', fermer);

  window.Attestation = { rafraichir: rafraichir, fermer: fermer };
})();
