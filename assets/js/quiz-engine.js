/* Moteur de QCM générique.
   Question : { situation, contexte?, choix: [{ t, ok }], explication }
   QuizEngine.mount(element, { questions, storeKey?, backHref?, backLabel?, onFinish?, entrainement? })

   Deux modes :
   - mode normal (par défaut) : le dernier et le meilleur score sont enregistrés dans storeKey ;
   - mode entraînement (entrainement: true) : révision des seules questions ratées. Le score est calculé
     et affiché, mais il n'est JAMAIS enregistré et onFinish n'est pas appelé. */
(function () {
  var LETTERS = 'ABCDEFGH';

  function mount(host, options) {
    // Mode choisi pour toute la session : seul « true » active l'entraînement
    var entrainement = options.entrainement === true;
    // Copie mélangée des questions : le tableau d'origine (data/...) n'est jamais modifié.
    // « originale » garde la référence de la question d'origine, pour pouvoir la rejouer en entraînement.
    var questions = UI.shuffle(options.questions).map(function (q) {
      return Object.assign({}, q, { choix: UI.shuffle(q.choix), originale: q });
    });
    var index = 0;
    var answers = []; // { question, choice, ok }

    // Bandeau visible pendant tout l'entraînement (questions et résultat)
    var bandeau = entrainement ?
      '<div class="callout entrainement" role="note">' +
        '<div class="callout-title">Mode entraînement</div>' +
        '<p>Vous révisez uniquement vos erreurs. Cet entraînement ne modifie pas votre score de parcours.</p>' +
      '</div>' : '';

    function renderQuestion() {
      var q = questions[index];
      var html =
        '<div class="quiz card">' + bandeau +
          '<div class="quiz-head"><span>Situation ' + (index + 1) + ' / ' + questions.length + '</span>' +
          '<span>Score : ' + countOk() + '</span></div>' +
          UI.progressBar((index / questions.length) * 100, null, entrainement ? 'accent' : '') +
          '<div style="height:20px"></div>' +
          (q.contexte ? '<div class="quiz-context">' + q.contexte + '</div>' : '') +
          '<p class="quiz-situation">' + q.situation + '</p>' +
          '<div class="choices" role="group" aria-label="Choix de réponse">' +
          q.choix.map(function (c, i) {
            return '<button type="button" class="choice" data-i="' + i + '"><span class="letter">' + LETTERS[i] + '</span><span>' + c.t + '</span></button>';
          }).join('') +
          '</div>' +
          '<div class="feedback-slot" aria-live="polite"></div>' +
        '</div>';
      host.innerHTML = html;
      host.querySelectorAll('.choice').forEach(function (btn) {
        btn.addEventListener('click', function () { answer(parseInt(btn.getAttribute('data-i'), 10)); });
      });
      var first = host.querySelector('.choice');
      if (first && index > 0) first.focus({ preventScroll: true });
    }

    function countOk() {
      return answers.filter(function (a) { return a.ok; }).length;
    }

    function answer(i) {
      var q = questions[index];
      var picked = q.choix[i];
      answers.push({ question: q, choice: picked, ok: !!picked.ok });

      host.querySelectorAll('.choice').forEach(function (btn, j) {
        btn.disabled = true;
        var c = q.choix[j];
        if (c.ok) {
          btn.classList.add('correct');
          btn.insertAdjacentHTML('beforeend', '<span class="verdict">✓ Bon réflexe</span>');
        } else if (j === i) {
          btn.classList.add('wrong');
          btn.insertAdjacentHTML('beforeend', '<span class="verdict">✗ Votre choix</span>');
        } else {
          btn.classList.add('dim');
        }
      });

      var last = index === questions.length - 1;
      host.querySelector('.feedback-slot').innerHTML =
        '<div class="feedback ' + (picked.ok ? 'ok' : 'ko') + '">' +
          '<strong class="verdict">' + (picked.ok ? '✓ Bonne réponse !' : '✗ Ce n\'est pas le bon réflexe.') + '</strong>' +
          '<p>' + q.explication + '</p>' +
        '</div>' +
        '<div class="quiz-actions"><button type="button" class="btn btn-primary next-btn">' +
          (last ? 'Voir mon résultat' : 'Situation suivante →') + '</button></div>';
      var next = host.querySelector('.next-btn');
      next.focus({ preventScroll: true });
      next.addEventListener('click', function () {
        index++;
        if (index < questions.length) renderQuestion(); else renderResult();
        host.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    // Options d'un entraînement limité aux questions ratées de la tentative qui vient de se terminer
    function optionsEntrainement(missed) {
      return Object.assign({}, options, {
        questions: missed.map(function (a) { return a.question.originale; }),
        entrainement: true,
        // Options du questionnaire complet (mode normal), pour pouvoir y revenir depuis l'entraînement
        questionnaireComplet: options.questionnaireComplet || options
      });
    }

    // Relance le moteur (nouvelle session : compteurs remis à zéro) et remonte en haut du questionnaire
    function relancer(nouvellesOptions) {
      mount(host, nouvellesOptions);
      host.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // « Revoir mon erreur », « Revoir mes 3 erreurs », « Revoir mes 2 erreurs restantes »...
    function libelleRevoir(n) {
      var suffixe = entrainement ? (n > 1 ? ' restantes' : ' restante') : '';
      return (n > 1 ? 'Revoir mes ' + n + ' erreurs' : 'Revoir mon erreur') + suffixe;
    }

    function listeErreurs(missed) {
      if (!missed.length) return '';
      return '<h3>' + (entrainement ? 'Erreurs restantes' : 'À revoir') + '</h3><ul class="review-list">' +
        missed.map(function (a) {
          var good = a.question.choix.filter(function (c) { return c.ok; })[0];
          return '<li><strong>' + a.question.situation + '</strong>' +
            '<span class="tag ko">Votre réponse</span> ' + a.choice.t + '<br>' +
            '<span class="tag ok">Bon réflexe</span> ' + (good ? good.t : '') +
            '<p class="muted mb-0" style="margin-top:6px">' + a.question.explication + '</p></li>';
        }).join('') + '</ul>';
    }

    // Rappel du score officiel en fin d'entraînement (simple LECTURE du stockage)
    function rappelScoreOfficiel() {
      if (!options.storeKey) return '';
      function pourcent(v) { return typeof v === 'number' ? v + ' %' : '—'; }
      return '<p class="muted mb-0">Votre score officiel reste inchangé : meilleur score <strong>' +
        pourcent(Store.get(options.storeKey + '.best', null)) + '</strong>, dernier score <strong>' +
        pourcent(Store.get(options.storeKey + '.last', null)) + '</strong>.</p>';
    }

    function renderResult() {
      var ok = countOk();
      var pct = Math.round((ok / questions.length) * 100);
      var missed = answers.filter(function (a) { return !a.ok; });
      var message;
      if (entrainement) {
        message = missed.length ? 'Relisez les explications des situations encore ratées, puis réessayez.' : 'Toutes les situations révisées sont maintenant maîtrisées.';
      } else if (pct === 100) message = 'Sans faute ! Vous avez tous les bons réflexes.';
      else if (pct >= 80) message = 'Très bien ! Quelques points à revoir ci-dessous.';
      else if (pct >= 50) message = 'Pas mal, mais certaines situations restent piégeuses. Relisez les explications.';
      else message = 'Les cybercriminels comptent sur ces erreurs. Reprenez le cours puis retentez votre chance !';

      // PROTECTION DU SCORE : seule une tentative en mode normal est enregistrée.
      // En mode entraînement, cette condition est fausse : aucune écriture dans le localStorage.
      if (options.storeKey && !entrainement) {
        var best = Store.get(options.storeKey + '.best', 0);
        Store.set(options.storeKey + '.last', pct);
        if (pct > best) Store.set(options.storeKey + '.best', pct);
      }

      var boutons = entrainement ?
        (missed.length ? '<button type="button" class="btn btn-secondary review-btn">' + libelleRevoir(missed.length) + '</button>' : '') +
        '<button type="button" class="btn btn-primary retry-btn">Refaire cet entraînement</button>' +
        (options.questionnaireComplet ? '<button type="button" class="btn btn-secondary full-btn">Recommencer le questionnaire complet</button>' : '')
        :
        '<button type="button" class="btn btn-primary retry-btn">Recommencer</button>' +
        (missed.length ? '<button type="button" class="btn btn-secondary review-btn">' + libelleRevoir(missed.length) + '</button>' : '');

      host.innerHTML =
        '<div class="quiz card">' + bandeau +
          '<div class="result-hero">' +
            '<div class="score-ring' + (entrainement ? ' accent' : '') + '" style="--p:' + pct + '"><span>' + pct + '%</span></div>' +
            (entrainement ?
              '<h2>Entraînement terminé</h2><p><strong>' + ok + ' / ' + questions.length + ' bonne' + (ok > 1 ? 's' : '') + ' réponse' + (ok > 1 ? 's' : '') + '</strong></p>' :
              '<h2>' + ok + ' / ' + questions.length + ' bons réflexes</h2>') +
            '<p class="muted">' + message + '</p>' +
            (entrainement ? rappelScoreOfficiel() : '') +
          '</div>' +
          listeErreurs(missed) +
          '<div class="btn-row" style="margin-top:20px;justify-content:center">' + boutons +
            (options.backHref ? '<a class="btn btn-secondary" href="' + options.backHref + '">' + (options.backLabel || 'Retour') + '</a>' : '') +
          '</div>' +
        '</div>';

      // Recommencer / Refaire cet entraînement : mêmes options, donc même mode et mêmes questions
      host.querySelector('.retry-btn').addEventListener('click', function () { relancer(options); });
      // Revoir les erreurs : nouvel entraînement avec les seules questions ratées de cette tentative
      var revoir = host.querySelector('.review-btn');
      if (revoir) revoir.addEventListener('click', function () { relancer(optionsEntrainement(missed)); });
      // Retour au questionnaire complet : mode normal et questions d'origine
      var complet = host.querySelector('.full-btn');
      if (complet) complet.addEventListener('click', function () { relancer(options.questionnaireComplet); });

      // onFinish pourrait enregistrer des résultats : il n'est jamais appelé en entraînement
      if (options.onFinish && !entrainement) options.onFinish({ score: ok, total: questions.length, percent: pct });
    }

    renderQuestion();
  }

  window.QuizEngine = { mount: mount };
})();
