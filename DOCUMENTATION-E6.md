# Documentation E6 — Évolutions du parcours salarié de CyberGarde

> Attestation de fin de parcours et révision des erreurs du QCM.
> Projet : CyberGarde, site de sensibilisation à la cybersécurité pour REP International Industrie.

---

## 1. Contexte professionnel

CyberGarde est un site statique (HTML, CSS, JavaScript sans framework) hébergé sur Cloudflare Pages. Il propose :

- un **parcours salarié** : 12 fiches, 4 simulateurs, un QCM de 26 situations ;
- un **parcours étudiant IT** à 5 niveaux ;
- des **ressources** (contacts, fiche « 10 réflexes », glossaire).

Il n'y a ni serveur applicatif ni base de données. La progression est enregistrée dans le navigateur de l'utilisateur, dans le `localStorage`.

Le responsable informatique a demandé deux évolutions du parcours salarié.

## 2. Reformulation des besoins

| N° | Besoin | Règle importante |
|---|---|---|
| 1 | Le salarié qui a terminé le parcours obtient une **attestation** à son nom, avec la date et son meilleur score au QCM, à imprimer ou à enregistrer en PDF pour les RH. | Elle est inaccessible tant que les 3 conditions du parcours ne sont pas remplies. |
| 2 | À la fin du QCM, le salarié peut **rejouer uniquement les situations ratées**. | Cet entraînement ne modifie **jamais** le score officiel du parcours. |

## 3. Analyse de l'existant

| Élément | Fichier | Constat |
|---|---|---|
| Stockage | `assets/js/storage.js` | Une clé unique `cybertruck:v1` dans le `localStorage`, qui contient un objet JSON. On y accède par chemin : `Store.get('salaries.quiz.best')`. |
| Fiches lues | `assets/js/ui.js` (`trackLessons`) | `salaries.coursLus` = tableau d'identifiants `["l1", …, "l12"]`. |
| Simulateurs | `assets/js/simulators.js` (`saveBest`) | `salaries.sims` = `{ indices, vraifaux, appel, boite }`, avec un score par simulateur terminé. |
| QCM | `assets/js/quiz-engine.js` | `salaries.quiz.last` et `salaries.quiz.best`, écrits dans `renderResult()`. Le moteur mélange une **copie** des questions et garde un tableau `answers` (`{ question, choice, ok }`), d'où il tire `missed` (les réponses fausses). |
| Validation | `assets/js/pages/salaries-index.js` | La règle n'existait qu'à cet endroit : 12 fiches lues, 4 simulateurs terminés, meilleur score ≥ 80 %. |
| Sécurité | `_headers` | CSP stricte : `script-src 'self'`, donc aucun script ni `onclick` dans le HTML. Les styles inline sont autorisés. |
| Impression | `assets/css/style.css` | Il existe déjà un bloc `@media print` (utilisé par la fiche « 10 réflexes »). |

**Particularité observée, non modifiée :** si la toute première tentative au QCM donne 0 %, `best` n'est pas créé. Le moteur compare `0 > 0`, ce qui est faux. Le QCM est alors affiché comme « Pas encore passé ». La consigne demande de ne pas toucher à l'enregistrement du score : cette particularité a donc été conservée.

## 4. Solutions retenues

**Besoin 1 :**
- une carte « Mon attestation » sous « Ma progression », avec deux états (verrouillée ou disponible) ;
- une fenêtre modale native `<dialog>` pour saisir le prénom et le nom ;
- un aperçu plein écran du document au format A4 ;
- l'impression avec `window.print()` et des règles `@media print`.

**Besoin 2 :**
- une option `entrainement: true` ajoutée au moteur de QCM **existant** ;
- le moteur est relancé avec la liste des questions ratées ;
- une seule condition bloque l'enregistrement du score dans ce mode.

## 5. Justification des choix techniques

| Choix | Pourquoi |
|---|---|
| Une fonction de validation unique `ParcoursSalarie.etat()` | La progression et l'attestation utilisent la même règle. Il n'y a jamais deux règles différentes à maintenir. |
| Une condition revérifiée à chaque étape | Un bouton désactivé se réactive en 2 clics avec les outils de développement (F12). |
| `textContent` pour l'identité | Le texte saisi est affiché tel quel, jamais interprété comme du HTML : pas d'injection de code (XSS). |
| `<dialog>` natif | La modale est accessible (focus, touche Échap) sans bibliothèque externe. |
| `window.print()` + `@media print` | Fonction native du navigateur : pas de bibliothèque PDF, pas de serveur, aucune donnée envoyée. |
| `@page attestation` (page nommée) | Le format A4 s'applique **uniquement** à l'attestation. La fiche « 10 réflexes » s'imprime comme avant. |
| Réutiliser le moteur de QCM | Le mode entraînement garde automatiquement l'apparence, le mélange, les explications et la barre de progression. Pas de code en double. |
| Couleurs fixes pour la feuille | L'attestation reste blanche et lisible, même en thème sombre. |

## 6. Fichiers modifiés

| Fichier | Type | Rôle de la modification |
|---|---|---|
| `assets/js/parcours-salarie.js` | **Nouveau** | Règles de validation du parcours, en lecture seule. |
| `assets/js/attestation.js` | **Nouveau** | Carte, formulaire, génération, aperçu, impression, effacement des données. |
| `assets/js/pages/salaries-index.js` | Modifié | Utilise `ParcoursSalarie.etat()`. Rafraîchit la carte au retour sur la page et quand un autre onglet modifie la progression. La réinitialisation efface aussi l'attestation. |
| `salaries/index.html` | Modifié | Carte « Mon attestation », modale, modèle HTML de l'attestation, chargement des scripts. |
| `assets/js/quiz-engine.js` | Modifié | Option `entrainement`, boutons de révision, écran « Entraînement terminé », protection du score. |
| `assets/css/style.css` | Modifié | Styles de la carte, de la modale, de la feuille A4, de l'impression et du mode entraînement. Tout utilise les variables existantes. |
| `mentions-legales.html` | Modifié | Signale le formulaire de l'attestation (« pas de formulaire » devenait faux). |
| `README.md` | Modifié | Structure du projet mise à jour. |
| `DOCUMENTATION-E6.md` | **Nouveau** | Ce document. |

Fichiers **non modifiés** : le parcours IT, les données pédagogiques (`data/`), `storage.js`, `salaries/quiz.html`, `salaries-quiz.js`.

## 7. Données

| Donnée | Statut | Où |
|---|---|---|
| `salaries.coursLus`, `salaries.sims`, `salaries.quiz.best`, `salaries.quiz.last` | **Utilisées**, inchangées | `localStorage` (`cybertruck:v1`) |
| Prénom, nom | **Ajoutées, jamais enregistrées** | En mémoire dans la page, le temps de l'aperçu |
| Score d'entraînement | **Ajouté, jamais enregistré** | Variable locale du moteur de QCM |
| Progressions existantes | **Conservées** | Aucune clé renommée ni supprimée |

## 8. Étapes de réalisation

1. Lecture du README, du code, du stockage et de la CSP ; `git status`.
2. Extraction de la règle de validation dans `parcours-salarie.js`, puis branchement de « Ma progression » dessus. Un test vérifie que l'affichage est identique à l'ancien.
3. Création de la carte, de la modale et de l'attestation (HTML + `attestation.js` + CSS).
4. Ajout du mode entraînement dans `quiz-engine.js`.
5. Tests automatisés dans Chromium avec un profil vierge et la CSP de production, puis corrections.
6. Documentation, puis commits.

## 9. Principales fonctions JavaScript ajoutées

| Fonction | Fichier | Rôle |
|---|---|---|
| `ParcoursSalarie.etat()` | `parcours-salarie.js` | Lit le stockage et renvoie `{ fiches, sims, qcm, termine }`. `termine` vaut `true` seulement si les 3 conditions sont vraies. |
| `rafraichir()` | `attestation.js` | Vérification n° 1. Affiche la carte verrouillée (avec le message et la liste des conditions restantes) ou disponible. |
| `conditionsRestantes(e)` | `attestation.js` | Construit la phrase « Il vous reste 2 fiches à lire et 1 simulateur à terminer… ». |
| `verifierChamp(champ, libelle)` | `attestation.js` | Nettoie et valide le prénom ou le nom, puis affiche l'erreur. |
| `remplirAttestation(prenom, nom, e)` | `attestation.js` | Remplit le document avec `textContent`. |
| `fermer()` | `attestation.js` | Ferme la modale et l'aperçu, et **efface** l'identité. |
| `optionsEntrainement(missed)` | `quiz-engine.js` | Crée les options d'un entraînement à partir des questions ratées. |
| `relancer(options)` | `quiz-engine.js` | Relance le moteur, avec des compteurs remis à zéro. |
| `libelleRevoir(n)` | `quiz-engine.js` | Donne « Revoir mon erreur », « Revoir mes 3 erreurs » ou « … restantes ». |
| `rappelScoreOfficiel()` | `quiz-engine.js` | **Lit** le score officiel pour le rappeler, sans jamais l'écrire. |

## 10. Génération de l'attestation

1. Au chargement, `rafraichir()` appelle `ParcoursSalarie.etat()`. Si le parcours n'est pas terminé, le bouton est désactivé et les conditions restantes sont listées.
2. Au clic, la condition est **revérifiée** (n° 2), puis la modale s'ouvre.
3. À l'envoi du formulaire :
   - `preventDefault()` empêche tout envoi réseau ;
   - la condition est **revérifiée** (n° 3) ;
   - les champs sont validés : non vides, pas uniquement des espaces, 50 caractères maximum, uniquement des lettres (accents compris), espaces, apostrophes et traits d'union.
4. Le modèle HTML de l'attestation (dans `salaries/index.html`) contient des zones `data-champ="…"`. JavaScript les remplit avec `textContent` : identité « Prénom NOM », nombres, score, date en français (« 14 décembre 2026 », « 1er mars 2027 »).
5. Au clic sur « Imprimer / Enregistrer en PDF », la condition est **revérifiée** (n° 4), puis `window.print()` est appelé. L'évènement `beforeprint` refait le contrôle si l'utilisateur utilise Ctrl+P.
6. Pendant l'impression, la classe `attest-ouverte` est posée sur `<body>`. La règle CSS `body.attest-ouverte > :not(.attest-viewer) { display: none }` masque tout le site, et la feuille est imprimée sur une page `@page attestation { size: A4 portrait }`.

```mermaid
flowchart TD
    A[Chargement de la page du parcours] --> B{"ParcoursSalarie.etat().termine ?<br/>12 fiches ET 4 simulateurs ET meilleur score ≥ 80 %"}
    B -- Non --> C[Carte verrouillée : cadenas,<br/>conditions restantes, bouton désactivé]
    B -- Oui --> D[Carte disponible : bouton actif]
    D --> E[Clic « Obtenir mon attestation »]
    E --> F{Vérification n° 2}
    F -- Non --> C
    F -- Oui --> G[Modale : prénom + nom]
    G -- Annuler / Échap --> H[Saisie effacée]
    G -- Générer --> I{"Vérification n° 3<br/>+ validation des champs"}
    I -- Champs invalides --> G
    I -- Parcours non terminé --> C
    I -- OK --> J[Remplissage avec textContent<br/>puis aperçu A4]
    J --> K[Imprimer / PDF]
    K --> L{Vérification n° 4}
    L -- Non --> M[Aperçu fermé, identité effacée]
    L -- Oui --> N["window.print() : seule l'attestation est imprimée"]
    J -- Fermer / Échap --> M
```

## 11. Mode entraînement

1. Sur l'écran de résultat, le moteur dispose déjà de `missed = answers.filter(a => !a.ok)`.
2. Chaque copie de question garde une référence vers sa question d'origine : `originale: q`. On récupère donc les **questions d'origine** des réponses fausses : `missed.map(a => a.question.originale)`.
3. `optionsEntrainement()` copie les options du QCM et y place cette liste, avec `entrainement: true` et `questionnaireComplet` (les options d'origine).
4. `mount()` est rappelé avec ces options. Le compteur `index` et le tableau `answers` sont recréés, donc remis à zéro. La progression affiche « Situation 1 / 4 », etc.
5. Un bandeau « Mode entraînement » (composant `callout`) et une couleur d'accent (barre de progression et anneau de score) restent visibles pendant toute la session.
6. À la fin, l'écran « Entraînement terminé » affiche :
   - le nombre de bonnes réponses et le pourcentage ;
   - les erreurs restantes avec leurs explications ;
   - le rappel du score officiel ;
   - les boutons « Revoir mes N erreurs restantes », « Refaire cet entraînement », « Recommencer le questionnaire complet » et « Retour au parcours ».

Le tableau d'origine des 26 questions n'est jamais modifié : `UI.shuffle()` travaille sur une copie (`slice()`), et `map()` crée de nouveaux objets.

```mermaid
flowchart TD
    A[QCM normal : 26 situations] --> B[renderResult : calcul du score]
    B --> C{entrainement ?}
    C -- Non --> D[Enregistrement de last et best<br/>dans le localStorage]
    D --> E{Erreurs ?}
    E -- Non --> F[Pas de bouton de révision]
    E -- Oui --> G[Bouton « Revoir mes N erreurs »]
    G --> H["optionsEntrainement(missed)<br/>questions = questions d'origine ratées<br/>entrainement = true"]
    H --> I["mount() : Situation 1 / N, bandeau Mode entraînement"]
    I --> J[renderResult]
    J --> C
    C -- Oui --> K[AUCUNE écriture<br/>« Entraînement terminé » + rappel du score officiel]
    K --> L{Choix de l'utilisateur}
    L -- Revoir les erreurs restantes --> H
    L -- Refaire cet entraînement --> I
    L -- Recommencer le questionnaire complet --> A
```

## 12. Protection du score initial

Le cœur de la protection tient en une condition, dans `renderResult()` :

```js
if (options.storeKey && !entrainement) {
  var best = Store.get(options.storeKey + '.best', 0);
  Store.set(options.storeKey + '.last', pct);
  if (pct > best) Store.set(options.storeKey + '.best', pct);
}
```

- En mode entraînement, `!entrainement` est faux : les trois lignes d'écriture ne s'exécutent pas.
- `entrainement` est calculé une seule fois au début de `mount()`, avec `options.entrainement === true`.
- `onFinish` (qui pourrait enregistrer indirectement des résultats) n'est jamais appelé en entraînement.
- Le rappel du score officiel ne fait que **lire** le stockage (`Store.get`).
- L'attestation lit `salaries.quiz.best`, qui n'est écrit que par un QCM normal. Un entraînement ne peut donc **pas** débloquer l'attestation (test T24).

## 13. Tests et résultats

**Méthode.** Les tests ont été exécutés réellement dans le navigateur **Chromium**, piloté par **Playwright**, sur le site servi en local avec `python3 -m http.server 8000` (méthode alternative prévue par le README ; le serveur Perl nécessite le module `HTTP::Daemon`, absent de l'environnement de test).

- Chaque test démarre avec un **profil de navigateur vierge** : la progression personnelle de l'utilisateur n'est jamais lue ni modifiée.
- La **politique CSP de production** (`_headers`) est ajoutée à chaque page, pour détecter toute violation.
- Les états de progression sont préparés en écrivant directement dans le `localStorage` du profil de test.
- Les QCM sont réellement joués, clic par clic.
- L'export PDF est produit par le moteur d'impression de Chromium (styles `@media print`), puis contrôlé avec `pdfinfo` et `pdftotext`.

**Résultat final : 41 / 41 tests réussis.** Lors du premier passage, deux tests étaient en échec :
- **T07-bis (vrai défaut, corrigé)** : à l'annulation, les champs n'étaient vidés qu'après l'évènement `close` du `<dialog>`, qui arrive en différé. Ils sont désormais vidés immédiatement (`fermerFormulaire()`).
- **T11 (erreur dans le test lui-même, corrigée)** : la vérification du format A4 était trop stricte. pdfinfo indiquait bien « 594.96 x 841.92 pts (A4) ».

Les tests T01 à T32 sont ceux du cahier des charges. Les tests « bis », S1 à S4 et NR1 sont des contrôles supplémentaires.

| Id | Action réalisée | Résultat attendu | Résultat obtenu | Statut |
|---|---|---|---|---|
| T01 | Profil vierge (aucune progression) puis tentative d'ouverture en réactivant le bouton par script | Bouton désactivé, cadenas, 3 conditions restantes, formulaire impossible à ouvrir | bouton désactivé=true, icône=cadenas, conditions=3, message="Il vous reste 12 fiches à lire, 4 simulateurs à terminer et le QCM à réussir avec au moins 80 % pour débloquer votre attestation.", formulaire ouvert après forçage=false | ✅ Réussi |
| T02 | 11 fiches sur 12, 4 simulateurs, meilleur score 90 % | Attestation inaccessible, il reste 1 fiche | bouton désactivé=true, message="Il vous reste 1 fiche à lire pour débloquer votre attestation.", forçage=false | ✅ Réussi |
| T03 | 12 fiches, 3 simulateurs sur 4, meilleur score 90 % | Attestation inaccessible, il reste 1 simulateur | bouton désactivé=true, message="Il vous reste 1 simulateur à terminer pour débloquer votre attestation.", forçage=false | ✅ Réussi |
| T04 | 12 fiches, 4 simulateurs, QCM jamais terminé | Attestation inaccessible, QCM à réussir | bouton désactivé=true, message="Il vous reste le QCM à réussir avec au moins 80 % pour débloquer votre attestation.", conditions=["À faireObtenir au moins 80 % au QCMPas encore passé"], forçage=false | ✅ Réussi |
| T05 | 12 fiches, 4 simulateurs, meilleur score 79 % | Attestation inaccessible, score minimal 80 % indiqué | bouton désactivé=true, message="Il vous reste le QCM à réussir avec au moins 80 % (meilleur score actuel : 79 %) pour débloquer votre attestation.", forçage=false | ✅ Réussi |
| T06 | Toutes les conditions réunies (12/12, 4/4, 85 %) ; contrôle de la limite exacte 80 % | Bouton actif, icône de validation, message de félicitations | bouton actif=true, icône=coche, message="Félicitations ! Vous avez terminé votre parcours de sensibilisation à la cybersécurité. Votre attestation est disponible.", limite 80 % accessible=true | ✅ Réussi |
| T07 | Clic sur « Générer mon attestation » avec prénom et nom vides | Génération impossible et messages d'erreur | modale ouverte=true, erreurs=["Veuillez saisir votre prénom.","Veuillez saisir votre nom."], aperçu ouvert=false | ✅ Réussi |
| T07-bis | Bouton « Annuler » de la modale | Modale fermée, champs et erreurs effacés | {"open":false,"p":"","n":"","e":""} | ✅ Réussi |
| T08 | Prénom « Jean », nom composé de 5 espaces | Génération impossible | erreur nom="Votre nom ne peut pas contenir uniquement des espaces.", aperçu ouvert=false | ✅ Réussi |
| T08-bis | Saisies invalides : balise HTML, chiffre, double trait d'union, apostrophe initiale ; 60 caractères (clavier puis injectés par script) | Génération impossible, message adapté ; saisie limitée à 50 caractères | ["Votre prénom ne peut contenir que des lettres, des espaces, des apostrophes et des traits d'union.","Votre prénom ne peut contenir que des lettres, des espaces, des apostrophes et des traits d'union.","Votre prénom ne peut contenir que des lettres, des espaces, des apostrophes et des traits d'union.","Votre prénom ne peut contenir que des lettres, des espaces, des apostrophes et des traits d'union."], saisie clavier coupée à 50 caractères, valeur injectée de 60 caractères : "Votre prénom ne doit pas dépasser 50 caractères.", aperçu ouvert=false | ✅ Réussi |
| T09 | Prénom « Éloïse-Marie » (espaces autour), nom « N'Diaye-Le   Goff » | Accents, apostrophe et traits d'union affichés correctement, espaces nettoyés | identité affichée="Éloïse-Marie N'DIAYE-LE GOFF" | ✅ Réussi |
| T10 | Génération de l'attestation (meilleur score 85 %) | Identité, date du jour, 12/12, 4/4, 85 % | fiches=12 / 12, simulateurs=4 / 4, score=85 %, date=14 décembre 2026 (attendue 14 décembre 2026), totaux=12/4/26 | ✅ Réussi |
| T10-bis | Horloge du navigateur simulée au 1er mars 2027, meilleur score 92 % | Date « 1er mars 2027 », score 92 % | date=1er mars 2027, score=92 % | ✅ Réussi |
| T11 | Export PDF via le moteur d'impression de Chromium (page.pdf, styles @media print) | 1 seule page A4, uniquement l'attestation | pages=1, format=594.96 x 841.92 pts (A4), nom présent=true, éléments du site présents=[] | ✅ Réussi |
| T11-bis | Même export PDF avec le thème sombre activé | 1 page A4, fond blanc et texte foncé | pages=1, fond de la feuille=rgb(255, 255, 255), texte=rgb(23, 32, 46) | ✅ Réussi |
| T12 | Génération puis fermeture (Échap) puis « Réinitialiser ma progression » | Attestation de nouveau inaccessible | bouton désactivé=true, message="Il vous reste 12 fiches à lire, 4 simulateurs à terminer et le QCM à réussir avec au moins 80 % pour débloquer votre attestation.", section salaries du stockage=undefined | ✅ Réussi |
| T13 | Lecture de localStorage, sessionStorage et cookies pendant l'aperçu, puis fermeture de l'aperçu | Aucun nom ni prénom enregistré ; identité effacée de la page à la fermeture | nom trouvé dans le stockage=false, contenu localStorage=179 caractères sans identité, nom encore dans la page après fermeture=false, champs="", bouton Imprimer → window.print appelé 1 fois | ✅ Réussi |
| T14 | QCM complet avec 26 bonnes réponses | Aucun bouton de révision | score=100%, bouton de révision=null, boutons=["Recommencer","Retour au parcours"], enregistré={"last":100,"best":100} | ✅ Réussi |
| T15 | QCM avec 1 erreur (8e situation) puis clic sur le bouton de révision | « Revoir mon erreur », 1 seule question rejouée | bouton="Revoir mon erreur", entraînement=["Situation 1 / 1"], question rejouée = question ratée : true, résultat="Entraînement terminé" 100% | ✅ Réussi |
| T16 | QCM avec 4 erreurs (22/26) puis « Revoir mes 4 erreurs » | Exactement les 4 questions ratées, « Situation 1 / 4 » à « 4 / 4 », bandeau visible | bouton="Revoir mes 4 erreurs", liste « À revoir »=4, questions rejouées = ratées : true, en-têtes=["Situation 1 / 4","Situation 2 / 4","Situation 3 / 4","Situation 4 / 4"], bandeau sur chaque question=true, barre accent=true | ✅ Réussi |
| T17 | QCM avec 26 mauvaises réponses (meilleur score préalable 62 %) puis révision | Les 26 questions sont proposées ; seul le dernier score officiel passe à 0 % | bouton="Revoir mes 26 erreurs", questions rejouées=26 (= les 26 ratées : true), 1er en-tête=Situation 1 / 26, entraînement=50%, stockage après QCM={"best":62,"last":0}, après entraînement={"best":62,"last":0} | ✅ Réussi |
| T18 | Entraînement terminé à 100 % (4/4) | Dernier et meilleur scores inchangés (85 %) | résultat="Entraînement terminé" 100%, rappel affiché=true, stockage identique=true ({"salaries":{"quiz":{"last":85,"best":85}}}) | ✅ Réussi |
| T19 | « Refaire cet entraînement » puis 0 bonne réponse | Mêmes 4 questions ; scores officiels inchangés | mêmes questions=true, résultat=0%, erreurs restantes=4, boutons=["Revoir mes 4 erreurs restantes","Refaire cet entraînement","Recommencer le questionnaire complet","Retour au parcours"], stockage identique=true | ✅ Réussi |
| T20 | Entraînements successifs : erreurs restantes 4 → 2 → 1 → 0 | Chaque révision ne propose que les erreurs restantes ; aucune modification du stockage | boutons successifs="Revoir mes 2 erreurs restantes" / "Revoir mon erreur restante" / null, questions de la 2e révision = ratées de la 1re : true, 3e = ratées de la 2e : true, stockage identique=true | ✅ Réussi |
| T21 | Actualisation de la page après les entraînements, puis ouverture de l'accueil du parcours | Scores officiels conservés (85 %) | stockage identique=true, quiz après actualisation : Situation 1 / 26 / bandeau=false, progression affichée contient « 85 % » : true | ✅ Réussi |
| T22 | Depuis la fin d'un entraînement : « Recommencer le questionnaire complet » | Mode normal, 26 questions | en-tête=Situation 1 / 26, bandeau=false, barre accent=false, questions jouées=26 (toutes différentes : true) | ✅ Réussi |
| T23 | « Recommencer » puis QCM normal à 26/26 | Sauvegarde toujours fonctionnelle : meilleur et dernier score à 100 % | enregistré={"last":100,"best":100} | ✅ Réussi |
| T24 | 12 fiches + 4 simulateurs, QCM à 77 % (20/26), puis entraînement réussi à 100 % | Attestation toujours inaccessible | entraînement=100%, bouton désactivé=true, message="Il vous reste le QCM à réussir avec au moins 80 % (meilleur score actuel : 77 %) pour débloquer votre attestation.", forçage=false | ✅ Réussi |
| T25 | 12 fiches + 4 simulateurs, QCM à 85 % (22/26), entraînement à 100 %, puis génération | Attestation accessible et affichant 85 % | aperçu ouvert=true, score affiché=85 % | ✅ Réussi |
| T26 | Score officiel 85 %, puis nouvelle tentative normale à 20/26 | Meilleur score 85 %, dernier score 77 % | résultat=77%, enregistré={"last":77,"best":85} | ✅ Réussi |
| T27 | Thème clair : page du parcours (capture) puis bascule | Couleurs du thème clair, bascule vers le sombre | fond de page=rgb(245, 247, 251), après bascule=dark | ✅ Réussi |
| T28 | Thème sombre : carte, modale, aperçu (captures) puis double clic sur la bascule de thème | Couleurs du thème sombre ; feuille d'attestation blanche ; bascule fonctionnelle | thème initial=dark, fond de page=rgb(13, 19, 31), après bascule=light, après 2e bascule=dark | ✅ Réussi |
| T29 | Carte, formulaire, aperçu, résultat et entraînement en 375×812, 768×1024 et 1366×768 (captures) | Aucun débordement horizontal, mise en page adaptée | Aucun débordement horizontal sur les 3 formats (captures enregistrées) | ✅ Réussi |
| T30 | Parcours IT : accueil, cours du niveau 1, lancement du scénario 1 et première décision | Fonctionnement inchangé, aucune erreur | niveaux affichés=5, cours=4901 caractères, scénario lancé=true, erreurs=0 | ✅ Réussi |
| T31 | Simulateurs : affichage des 4 onglets ; cours : « Marquer comme lu » sur 2 fiches puis accueil du parcours | Simulateurs et fiches fonctionnels, progression et attestation à jour | onglets affichés=[true,true,true,true], fiche 1 marquée=true, progression « Cours lus2 / 12 »=true, message attestation="Il vous reste 10 fiches à lire, 4 simulateurs à terminer et le QCM à réussir avec au moins 80 % pour débloquer votre attestation." | ✅ Réussi |
| T32 | Collecte des erreurs de la console et des exceptions JavaScript sur toutes les pages visitées (CSP de production appliquée) | Aucune erreur | Aucune erreur ni violation CSP | ✅ Réussi |
| S1 | Sécurité : score passé à 70 % pendant que le formulaire est ouvert, puis génération | Génération refusée, carte reverrouillée | aperçu ouvert=false, bouton désactivé=true | ✅ Réussi |
| S2 | Sécurité : progression réduite à 3 fiches pendant l'aperçu, puis clic sur « Imprimer » | Impression refusée, aperçu fermé et identité effacée | {"imp":0,"ouvert":false,"nom":false} | ✅ Réussi |
| S3 | Réinitialisation dans un 2e onglet pendant que le 1er affiche l'attestation disponible | Le 1er onglet se met à jour (verrouillé) | bouton désactivé dans l'onglet 1=true | ✅ Réussi |
| S4 | Il manque la fiche 12 : ouverture du cours, « Marquer comme lu », bouton Retour du navigateur | Attestation débloquée au retour | avant=verrouillée, après retour=disponible | ✅ Réussi |
| NR1 | « Ma progression » affichée par l'ancien et le nouveau script pour 7 progressions différentes | Affichage strictement identique (règles inchangées) | identiques=true | ✅ Réussi |

**Vérifications manuelles à refaire sur votre poste** (impression réelle, non automatisable ici) :

1. Ouvrez la console (F12 → Console) et collez la commande ci-dessous, puis actualisez la page du parcours salarié :
   ```js
   localStorage.setItem('cybertruck:v1', JSON.stringify({salaries:{coursLus:['l1','l2','l3','l4','l5','l6','l7','l8','l9','l10','l11','l12'],sims:{indices:100,vraifaux:100,appel:100,boite:100},quiz:{best:85,last:85}}}))
   ```
   ⚠ Cette commande **remplace** la progression du navigateur. Faites-le dans une fenêtre de navigation privée, ou notez d'abord votre progression avec `localStorage.getItem('cybertruck:v1')`.
2. Cliquez sur « Obtenir mon attestation », saisissez une identité, puis cliquez sur « Imprimer / Enregistrer en PDF ».
3. Dans la fenêtre d'impression, l'aperçu doit indiquer **1 page**, sans menu ni bouton. Choisissez « Enregistrer au format PDF ».
4. Refaites l'opération en thème sombre : la feuille doit rester blanche.
5. Sous Firefox et Safari, vérifiez aussi qu'il n'y a qu'une page. Si le format n'est pas A4, choisissez A4 dans les options d'impression : la règle `@page` nommée n'est pas gérée par tous les navigateurs anciens.


## 14. Risques : sécurité et données personnelles

| Risque | Mesure prise | Risque restant |
|---|---|---|
| Injection de code (XSS) par le nom saisi | `textContent` uniquement, et validation qui refuse `<`, `>`, chiffres et symboles. | Faible |
| Contournement du bouton désactivé | 4 vérifications côté JavaScript (affichage, ouverture, génération, impression). | Voir les limites ci-dessous |
| Conservation de l'identité | Rien dans le `localStorage`, `sessionStorage` ou les cookies. `autocomplete="off"`. Effacement à la fermeture, à l'annulation, à la réinitialisation et en quittant la page (`pagehide`). | Le PDF enregistré par l'utilisateur contient évidemment son nom. |
| Transmission à un tiers | Aucune requête réseau. `preventDefault()` sur le formulaire. CSP `connect-src 'self'` et `form-action 'self'`. | Aucun |
| Valeurs modifiées dans le `localStorage` | `etat()` ne retient que des nombres et des identifiants de fiches connus. | Voir les limites ci-dessous |

## 15. Limites de l'architecture actuelle

**L'attestation n'est pas une preuve infalsifiable.** Tout le contrôle se fait dans le navigateur de l'utilisateur :

- **Les scores ne sont pas authentiques.** N'importe qui peut ouvrir la console (F12) et écrire :
  `localStorage.setItem('cybertruck:v1', '{"salaries":{"coursLus":["l1",…],"quiz":{"best":100}}}')`.
  L'attestation sera alors débloquée sans avoir suivi le parcours.
- **L'identité n'est pas vérifiée.** Le salarié saisit le nom qu'il veut, il n'y a pas de compte.
- **Le PDF est modifiable** avec un éditeur de PDF. Il n'a ni signature électronique ni numéro de vérification.
- **La progression est liée au navigateur.** Changer de poste ou vider les données du navigateur fait tout perdre.

L'attestation est donc un **justificatif déclaratif** de suivi d'une sensibilisation, pas une certification. C'est d'ailleurs indiqué en bas du document.

## 16. Retour à la version précédente (Git)

Voir les commits :
```bash
git log --oneline
```

Revenir sur la branche principale, qui ne contient pas les évolutions :
```bash
git checkout main
```

Annuler un commit précis en créant un commit inverse (l'historique est conservé) :
```bash
git revert <identifiant-du-commit>
```

Restaurer un seul fichier dans son état d'avant les évolutions :
```bash
git checkout main -- assets/js/quiz-engine.js
```

## 17. Améliorations pour un usage professionnel

1. **Authentification** par le compte Microsoft 365 de l'entreprise : l'identité vient de l'annuaire, et n'est plus saisie à la main.
2. **Enregistrement des résultats côté serveur** (API + base de données) : les scores sont calculés et stockés par le serveur, et ne peuvent plus être modifiés dans le navigateur.
3. **Attestation signée** : génération du PDF côté serveur, avec un numéro unique et un QR code de vérification que les RH peuvent contrôler.
4. **Tableau de bord RH** : liste des salariés ayant terminé le parcours, sans échange de PDF.
5. **Tests automatisés intégrés au dépôt** (Playwright), lancés à chaque modification.
