# Audit de sécurité smart-contracts — Cerbère & Chronos

> **Mode** : audit adversarial, lecture seule. Aucun contrat modifié, aucun build lancé.
> **Auditeur** : revue manuelle ligne à ligne, posture « attaquant motivé ».
> **Date** : 2026-06-20.
> **Cible** : `contracts/contracts/CerbereSafe.sol`, `ChronosStream.sol`, `MockUSDC.sol`.
> **Déployés et IMMUABLES sur Base mainnet** : CerbereSafe `0x5794…0465`,
> ChronosStream `0xEd91…704D`, USDC réel `0x8335…2913`.
>
> **Limite de certitude** : je ne peux **pas compiler ni exécuter** les tests dans ce
> sandbox (pas de solc/réseau). Les constats arithmétiques et de flot de contrôle sont
> issus d'une lecture statique rigoureuse ; ce qui reste à **prouver par exécution**
> (tests/fuzzing/audit pro) est explicitement marqué.

---

## 1. Résumé exécutif

Les deux contrats sont **simples, non-custodial, sans admin, sans backdoor, sans
fonction d'upgrade**. Le motif *checks-effects-interactions* (CEI) est respecté dans les
chemins de retrait, `ReentrancyGuard` est présent sur les fonctions mutatives qui font
des appels externes, et `SafeERC20` est utilisé partout. C'est une base saine.

L'audit **ne remonte aucune faille critique permettant de voler les fonds d'un autre
utilisateur** sur les contrats déployés. Le risque résiduel le plus sérieux est un
**risque de comptabilité partagée par token** (pool commun) combiné à l'acceptation d'un
**`_token` arbitraire** : un attaquant peut empoisonner / appauvrir le solde réel d'un
token au point de bloquer des retraits légitimes d'autres déposants **de ce même token**.
Pour l'USDC standard ce vecteur ne s'arme pas tout seul, mais il existe structurellement
et mérite un 🟠.

Le second axe de risque est **réglementaire/opérationnel** (blocklist USDC, upgrade du
proxy USDC, immuabilité = aucun recours), pas un bug Solidity.

### Tableau de gravité

| Gravité | Nb | Constats |
|---|---|---|
| 🔴 Critique | 0 | — |
| 🟠 Élevé | 2 | H-1 (pool partagé + token arbitraire → blocage croisé), H-2 (approbation USDC infinie : surface d'attaque amplifiée) |
| 🟡 Moyen | 4 | M-1 (blocklist USDC / contrat blocklistable), M-2 (`reschedule` sans `nonReentrant`), M-3 (`_startTime` passé non borné → vesting instantané partiel/total), M-4 (DoS gas des vues non bornées) |
| 🔵 Faible | 5 | L-1 (dust d'arrondi conceptuel), L-2 (`withdrawBatch` atomicité), L-3 (front-run unlock), L-4 (label/`createdAt` non utilisés en sécurité), L-5 (upgrade proxy USDC) |
| ⚪ Informatif | 5 | I-1..I-5 |

---

## 2. Verdict

**(a) Sûr pour de PETITS montants perso aujourd'hui ?**
**Oui, avec réserves.** Pour ton propre usage, avec de l'USDC standard sur Base et des
montants de quelques euros, les contrats font ce qu'ils annoncent : verrou réel, pas de
sortie anticipée, pas d'admin. Les risques élevés identifiés (H-1, H-2) supposent soit un
token hostile (que tu n'utiliseras pas), soit une faille `transferFrom` arbitraire **qui
n'existe pas dans ce code** — H-2 décrit l'amplification *si jamais* une telle faille
existait. Le danger pratique pour toi est surtout l'**immuabilité** : une erreur de date
(unlock dans 100 ans) est définitive et irrécupérable.

**(b) Ce qui DOIT être corrigé (via REDÉPLOIEMENT) avant ouverture publique / gros montants :**
1. **Restreindre le token à une allowlist** (USDC uniquement) ou à un token figé au
   constructeur — supprime H-1 et la quasi-totalité de la surface « token arbitraire/hostile ».
2. **Suivre le montant réellement reçu** (mesurer `balanceBefore/After` au dépôt) **ou**
   refuser explicitement les tokens à transfert non conforme — défense en profondeur contre
   fee-on-transfer/rebasing au-delà du simple commentaire.
3. **Borner `_startTime` dans Chronos** (interdire un démarrage arbitrairement loin dans le
   passé, ou au moins le documenter en UI) — voir M-3.
4. **Paginer les vues** (`getDeposits`/`getStreams`/`getActiveDeposits`/`getBalances`) — M-4.
5. Ajouter `nonReentrant` à `reschedule` par cohérence défensive — M-2.

**(c) Audit pro externe nécessaire ?**
**Oui, impératif avant toute ouverture publique ou montant non trivial.** Les contrats
gèrent des fonds réels et sont immuables. Une revue par un cabinet + campagne de **fuzzing
(Echidna/Foundry invariant testing)** sur l'invariant « solde réel du contrat par token ≥
somme des montants dus par token » est indispensable. Ce rapport est un audit manuel, pas
un substitut.

---

## 3. Méthode + checklist d'attaque

Lecture intégrale des 3 contrats, du `deploy.js`, des 3 suites de tests et de la revue
existante `SECURITY-REVIEW.md`. Posture attaquant. Pour chaque item :

| # | Thème | Verdict |
|---|---|---|
| 1 | Réentrance (mono/cross-fonction, read-only, hooks/tokens) | **Constat** (M-2 sur `reschedule`, sinon OK : `nonReentrant`+CEI sur withdraw/claim/batch/deposit) |
| 2 | Contrôle d'accès & isolation inter-utilisateurs | **OK** — id-space par `msg.sender`, impossible de toucher les dépôts d'autrui, pas d'admin (voir Invariants) |
| 3 | Arithmétique (overflow, précision, division, dust, bornes) | **Constat mineur** (L-1 dust conceptuel ; 0.8.19 protège l'overflow ; bornes `uint128`/`MAX_*` saines) |
| 4 | Comptabilité & fonds partagés / reçu vs crédité | **Constat ÉLEVÉ** (H-1) |
| 5 | Temps (timestamp, bornes unlock, reschedule, start passé) | **Constat** (M-3 ; reschedule ne peut que repousser : OK) |
| 6 | DoS (boucles non bornées, batch, blocage, griefing) | **Constat** (M-4, L-2) |
| 7 | ERC20 edge cases (retours, blocklist, upgrade proxy) | **Constat** (M-1, L-5) |
| 8 | Front-running / MEV | **Constat mineur** (L-3 — pas d'avantage économique exploitable) |
| 9 | Init / constructeur / immutables | **OK** — constructeurs no-op, constantes correctes |
| 10 | Checks-Effects-Interactions | **OK** — état modifié avant transfert partout |
| 11 | Cas limites métier (double retrait, post-reschedule, etc.) | **OK** — couverts (voir Invariants) |
| 12 | Invariants cachés | **Constat** — l'invariant de solvabilité par token n'est **pas garanti on-chain** (H-1) |

---

## 4. Constats par gravité

### 🟠 H-1 — Pool de fonds partagé par token + `_token` arbitraire → blocage croisé entre déposants

- **Fichiers** : `CerbereSafe.sol:42,98-132,165-179` ; `ChronosStream.sol:43,85-130,138-155`.
- **Description** : les deux contrats **mélangent tous les fonds d'un même token dans un
  unique solde** (`balanceOf(address(this))`). La comptabilité est purement *logique*
  (structs `Deposit.amount` / `Stream.totalAmount`) : aucun lien on-chain ne garantit que
  `balanceRéelle(token) ≥ Σ montants dus pour ce token`. Or `_token` est **totalement
  arbitraire** (`deposit`/`createStream` acceptent n'importe quelle adresse non nulle,
  `CerbereSafe.sol:105`, `ChronosStream.sol:93`).
- **Scénario d'exploitation concret** :
  1. Le contrat ne sépare pas les soldes par token au niveau du transfert : chaque retrait
     transfère `d.token` exact, donc le vol *direct* d'un token X par un déposant de token Y
     n'est **pas** possible (chaque struct référence son propre token). **C'est la borne
     haute du risque : pas de vol cross-token.**
  2. **Mais** un token **non conforme/hostile** déposé par un attaquant peut casser le pool
     du même token. Exemple le plus net : un **token fee-on-transfer** (la suite de tests
     `CerbereSafe.security.test.js:30-60` le démontre) — le contrat **crédite `amount`** mais
     **détient `amount - fee`**. Si plusieurs utilisateurs déposent ce token, les premiers à
     retirer vident le solde réel et **les derniers ne peuvent plus retirer** (`safeTransfer`
     revert pour solde insuffisant). Drainage croisé entre déposants **du même token**.
  3. Variante hostile : un token dont `transfer`/`transferFrom` ment, peut être re-déployé,
     ou se comporte différemment selon l'appelant → un attaquant peut artificiellement
     bloquer les retraits des autres déposants de ce token (griefing), ou s'auto-favoriser.
- **Impact** : blocage **permanent** (immuable) de fonds pour les déposants d'un token
  pathologique. Pas de vol direct USDC↔autre token.
- **Exploitable sur le déployé ?** **Partiellement.** Pour l'**USDC standard** sur Base,
  le vecteur **ne s'arme pas** (transfert conforme, pas de fee, pas de rebase). Il devient
  exploitable **uniquement si un utilisateur dépose un token hostile/non conforme** — ce que
  l'UI restreint à l'USDC mais que le **contrat n'empêche pas** : n'importe qui peut appeler
  `deposit`/`createStream` directement avec un token arbitraire. Le risque est donc réel
  pour quiconque interagit en dehors de l'UI, et **structurel** pour un usage public.
- **Recommandation (redéploiement)** : (i) **allowlist de tokens** ou token figé au
  constructeur ; (ii) **mesurer le montant réellement reçu** (`balanceAfter - balanceBefore`)
  et stocker celui-ci, plutôt que `_amount` ; (iii) idéalement, comptabilité ségrégée /
  invariant testé par fuzzing. **À prouver** : campagne invariant « solvabilité par token ».

---

### 🟠 H-2 — Approbation USDC infinie (MAX_UINT256) : amplification de toute faille `transferFrom`

- **Fichiers** : côté contrat, `CerbereSafe.sol:116` et `ChronosStream.sol:104`
  (`safeTransferFrom(msg.sender, address(this), _amount)`). Côté frontend : approbation
  passée à `MAX_UINT256`.
- **Description** : le frontend approuve désormais un montant **infini** d'USDC vers les
  deux contrats. Conséquence d'attaque : **toute** primitive permettant de déclencher un
  `transferFrom(victime, …)` à un montant ou un bénéficiaire contrôlé exposerait **tout le
  solde USDC** de l'utilisateur, pas seulement le dépôt en cours.
- **Analyse du code déployé** : dans les deux contrats, `safeTransferFrom` est appelé
  **uniquement** avec `from = msg.sender`, `to = address(this)`, `amount = _amount`
  (validé `> 0` et `≤ uint128.max`). **Il n'existe aucun chemin où un tiers peut faire
  tirer l'allowance d'une victime** : `from` est toujours l'appelant. Donc **sur le déployé,
  l'approbation infinie n'est PAS directement exploitable** via ces contrats.
- **Scénario résiduel** : le danger se reporte sur (a) un **upgrade du proxy USDC**
  (l'émetteur peut, en théorie, modifier la logique de `transferFrom` — voir L-5), et (b) la
  **confiance totale** accordée aux deux adresses : si l'une était compromise par un autre
  biais (elle ne l'est pas ici, code immuable et sans admin), l'allowance infinie
  maximiserait les pertes. C'est un **principe de moindre privilège violé**.
- **Impact** : amplification (pas de faille active aujourd'hui). Théorique mais sérieux pour
  un produit grand public.
- **Exploitable sur le déployé ?** **Non** via le code des contrats (aucun `transferFrom`
  arbitraire). **Risque conditionnel** à un upgrade USDC ou à une compromission hors-scope.
- **Recommandation** : préférer une **approbation au montant exact** par opération (UX
  légèrement plus lourde : une approbation par dépôt). Si l'approbation infinie est conservée
  pour l'UX, **le documenter** comme acceptation explicite du risque, et exposer une action
  « révoquer l'allowance » dans l'UI. **À noter honnêtement** : c'est un compromis UX/sécurité,
  pas un bug contrat.

---

### 🟡 M-1 — Blocklist USDC : fonds gelables (déposant blocklisté) et gel global (contrat blocklisté)

- **Fichier** : USDC réel (proxy, blocklist gérée par l'émetteur) ; impacte
  `CerbereSafe.sol:176` et `ChronosStream.sol:152` (`safeTransfer` vers l'utilisateur).
- **Description** : l'USDC sur Base est upgradeable et possède une **blocklist**.
  1. Si **l'utilisateur** est blocklisté, `safeTransfer(user, amount)` revert → **ses
     propres fonds restent bloqués** dans le contrat jusqu'à un éventuel déblocage. Pas
     d'impact sur les autres (chaque retrait est isolé par `msg.sender`). Pas de vol.
  2. Si **le contrat lui-même** était blocklisté par l'émetteur, **tous les retraits USDC
     de tous les utilisateurs seraient gelés simultanément** — gel global, sans recours
     (contrat immuable, aucune fonction de secours).
- **Impact** : indisponibilité de fonds (pas de vol). Cas (2) = risque systémique mais
  dépend d'une action de l'émetteur USDC, peu probable pour un petit projet.
- **Exploitable sur le déployé ?** **Oui en théorie** (propriété intrinsèque de l'USDC),
  **non par un attaquant tiers** — seul Circle/l'émetteur peut blocklister.
- **Recommandation** : risque **non corrigeable** sur du vrai USDC ; à **divulguer
  clairement** aux utilisateurs (« vos fonds dépendent de la solvabilité et des règles de
  l'émetteur USDC »). Pour gros montants, considérer la diversification ou un disclaimer
  réglementaire. Souligner le **coût support/UX** : un utilisateur blocklisté n'a aucun
  recours côté Cerbère.

---

### 🟡 M-2 — `reschedule` ne porte pas `nonReentrant`

- **Fichier** : `CerbereSafe.sol:190`.
- **Description** : `reschedule` est la seule fonction mutative **sans** `nonReentrant`.
  Elle ne fait **aucun appel externe** (pure manipulation de storage), donc **pas de
  réentrance exploitable aujourd'hui**. Le constat est **défensif** : incohérence avec le
  reste du contrat, et fragilité si le code était jamais réutilisé/étendu.
- **Impact** : nul en l'état.
- **Exploitable sur le déployé ?** **Non.**
- **Recommandation (redéploiement)** : ajouter `nonReentrant` par cohérence. Vérifier aussi
  l'invariant « reschedule ne peut que **repousser** » : `CerbereSafe.sol:195` impose
  `_newUnlockTimestamp > d.unlockTimestamp` → **on ne peut jamais avancer ni raccourcir**.
  **OK, conforme à la promesse produit.**

---

### 🟡 M-3 — Chronos : `_startTime` arbitrairement dans le passé → vesting instantané (partiel ou total) à la création

- **Fichier** : `ChronosStream.sol:85-101,159-168`.
- **Description** : `createStream` n'impose **aucune borne inférieure** sur `_startTime`
  (seul le futur lointain est borné, `ChronosStream.sol:98-101`). Un `_startTime` très
  ancien fait que `_vested` (`ChronosStream.sol:163-167`) calcule immédiatement un grand
  nombre de périodes écoulées. Si `(now - startTime)/period >= totalPeriods`, **la totalité
  est vestée dès la création** et `claim` peut tout retirer dans le même bloc.
- **Scénario** : l'utilisateur (ou l'UI buggée) crée un « stream » avec `startTime` dans le
  passé lointain → le « commitment device » est **vide de sens** : pas de blocage réel, les
  fonds sont immédiatement claimables. Ce n'est pas un vol (l'utilisateur ne lèse que
  lui-même), mais **la propriété de blocage promise n'est pas garantie par le contrat**.
- **Impact** : promesse produit (engagement/blocage) contournable par paramétrage. Pas de
  perte de fonds d'autrui.
- **Exploitable sur le déployé ?** **Oui** (n'importe qui peut passer un `startTime` passé),
  mais **auto-infligé** uniquement. Le commentaire `ChronosStream.sol:78-80` assume ce
  comportement (« a past start simply means the first tranches vest sooner ») — **mais ne
  borne pas le cas « tout vesté immédiatement »**.
- **Recommandation (redéploiement)** : borner `_startTime >= block.timestamp - period`
  (tolérance de dérive de minage) **ou** exiger `_startTime` futur. Côté UI actuelle :
  **valider et empêcher** un start passé profond. **À prouver par test** : `createStream`
  avec `startTime = now - period*totalPeriods` puis `claim` immédiat draine tout.

---

### 🟡 M-4 — DoS gas sur les vues non bornées (croissance illimitée de l'historique)

- **Fichiers** : `CerbereSafe.sol:223-340` (`getDeposits`, `getBalances`,
  `getUpcomingUnlocks`, `getActiveDeposits`) ; `ChronosStream.sol:207-257`
  (`getStreams`, `getStreamBalances`).
- **Description** : ces vues bouclent sur **tous** les dépôts/streams d'un utilisateur, sans
  pagination. `_depositCounts`/`_streamCounts` n'ont **aucune borne supérieure** : un
  utilisateur peut créer indéfiniment des dépôts (montant min = 1 unité). À grand volume, un
  `eth_call` peut dépasser la limite de gas du nœud → la vue **revert**, cassant l'affichage
  du frontend pour cet utilisateur.
- **Impact** : DoS d'**affichage** uniquement (vues `view`, hors-chaîne). **Les fonds
  restent retirables** : `withdraw(_depositId)` et `claim(_streamId)` ciblent un id précis,
  **O(1)**, donc **jamais bloqués** par le volume. C'est la bonne nouvelle.
- **Exploitable sur le déployé ?** **Oui** (un utilisateur peut s'auto-DoS son dashboard ;
  un attaquant ne peut pas DoS *les autres* car les vues sont par `_user`). Coût : gas de
  création de milliers de dépôts. Faible probabilité, impact limité.
- **Recommandation (redéploiement)** : versions paginées `(offset, limit)`. Côté frontend
  actuel : prévoir un fallback si une vue revert (itérer via `getDepositCount` +
  `getDeposit(i)` par lots).

---

### 🔵 L-1 — Dust d'arrondi Chronos (conceptuel, correctement géré)

- **Fichier** : `ChronosStream.sol:163-167`.
- Le vesting utilise `(totalAmount * elapsedPeriods) / totalPeriods` (division entière, donc
  arrondi vers le bas par tranche), **mais** dès `elapsedPeriods >= totalPeriods` la fonction
  retourne `totalAmount` **exactement** (`ChronosStream.sol:164-165`). La dernière tranche
  **balaie** donc tout le reste d'arrondi → `withdrawnAmount == totalAmount`, **rien ne reste
  coincé**. Confirmé par le test « no dust » (`ChronosStream.test.js:150-171`). **Bien fait.**
- **Note de précision** : pendant le vesting, `totalAmount * elapsedPeriods` peut être grand
  (`uint128.max * 1000`) mais reste **< uint256.max** → pas d'overflow (0.8.19 reverterait
  sinon). OK.

---

### 🔵 L-2 — `withdrawBatch` atomique : un seul id invalide annule tout le lot

- **Fichier** : `CerbereSafe.sol:149-159`.
- `withdrawBatch` boucle et appelle `_withdrawInternal`, qui **revert** sur tout id invalide,
  déjà retiré ou encore verrouillé (`CerbereSafe.sol:166-170`). Comme la transaction est
  atomique, **un seul élément fautif annule tout le lot**. Ce n'est pas une faille (pas de
  perte), mais un **piège UX** : doublon d'id dans le tableau (`[0,0]`) → le 2ᵉ passage voit
  `withdrawn == true` → revert global. **À documenter côté UI** (dédupliquer, ne soumettre
  que des id éligibles). `MAX_BATCH_SIZE = 50` borne le gas — OK.
- **Exploitable ?** Non, auto-infligé.

---

### 🔵 L-3 — Front-running / MEV au moment de l'unlock

- Aucune fonction n'offre d'avantage économique à un attaquant qui devancerait une autre tx
  (pas de prix, pas de prorata, pas de premier-arrivé-premier-servi sur un pool partagé hors
  H-1). Le seul retrait possible est celui de son **propre** dépôt par son **propre** owner.
  **Pas de vecteur MEV pertinent.** ⚪
- Réserve : dans le scénario H-1 (token pathologique partagé), une course au retrait
  existerait — mais c'est une conséquence de H-1, pas un vecteur MEV indépendant.

### 🔵 L-4 — `label` / `createdAt` non utilisés dans la logique de sécurité

- `label` (≤64) et `createdAt` sont purement informatifs ; aucun contrôle d'accès ni calcul
  n'en dépend. Pas de risque d'injection on-chain (string brute en storage/event). ⚪

### 🔵 L-5 — Upgrade du proxy USDC (risque hors contrat)

- L'USDC Base est un **proxy upgradeable** contrôlé par l'émetteur. Un upgrade malveillant ou
  buggé de l'implémentation USDC pourrait, en théorie, altérer `transfer`/`transferFrom` et
  donc le comportement de **tous** les contrats qui en dépendent (y compris ceux-ci), et —
  combiné à H-2 — toucher l'allowance infinie. **Hors du contrôle de Cerbère**, non
  corrigeable. À **divulguer** dans les conditions d'utilisation.

---

### ⚪ Informatifs

- **I-1 — MockUSDC : mint public illimité** (`MockUSDC.sol:32-36`). **Catastrophique en
  mainnet**, mais le `deploy.js` (`deploy.js:35-39`) **interdit** de déployer MockUSDC sur
  une mainnet et utilise l'USDC canonique (`deploy.js:6-8`). Garde-fou correct. Vérifier que
  le **vrai** USDC `0x8335…2913` est bien câblé côté frontend mainnet (hors scope contrat).
- **I-2 — Pas d'événement sur `withdrawBatch` détaillant les montants** : `BatchWithdrawn`
  n'émet que les ids (`CerbereSafe.sol:64-67,158`) ; les montants sont dans les `Withdrawn`
  individuels émis par `_withdrawInternal`. OK pour le suivi off-chain.
- **I-3 — `getActiveDeposits`/`getUpcomingUnlocks` font 2 passes** (comptage puis
  remplissage) — coûteux mais en `view`. Voir M-4.
- **I-4 — Solidity `^0.8.19`** : pas de flottant, overflow checké par défaut. Vérifier que
  la **version figée** au déploiement est bien ≥0.8.19 (à confirmer via l'explorer Base —
  **non vérifiable ici**).
- **I-5 — Aucune fonction `receive`/`fallback`** : les contrats ne peuvent pas recevoir d'ETH
  natif accidentellement (les transferts ETH simples reverteront), pas d'ETH piégé. Bien.

---

## 5. Invariants critiques — vérification

| Invariant | Tient ? | Justification |
|---|---|---|
| Un dépôt/stream n'appartient qu'à `msg.sender` ; A ne peut pas toucher B | **Oui** | id-space indexé par `msg.sender` (`_deposits[msg.sender][id]`, `_streams[msg.sender][id]`). Pas de moyen de cibler l'espace d'un autre. Tests `*.security.test.js:91-146`, `ChronosStream.test.js:173-182`. |
| Un dépôt retiré ne peut pas l'être 2 fois | **Oui** | `d.withdrawn` mis à `true` **avant** transfert (`CerbereSafe.sol:172-176`), check `!d.withdrawn` (`:169`). CEI + `nonReentrant`. |
| Un stream ne peut jamais distribuer plus que `totalAmount` | **Oui** | `_vested` plafonné à `totalAmount` (`ChronosStream.sol:164-165`), `withdrawnAmount += amount` monotone, `closed` à saturation (`:147-150`). |
| `reschedule` ne peut que **repousser** l'unlock | **Oui** | `_newUnlockTimestamp > d.unlockTimestamp` (`CerbereSafe.sol:195`). Jamais d'avancement. |
| Aucune sortie anticipée (pas de cancel) | **Oui** | Aucune fonction de cancel/early-exit dans les deux contrats. Tests le vérifient. |
| Pas d'admin / backdoor / upgrade | **Oui** | Constructeurs no-op, aucun `owner`/`onlyOwner`/`selfdestruct`/`delegatecall`/proxy. |
| **`balanceRéelle(token) ≥ Σ montants dus pour ce token`** | **NON garanti on-chain** | Comptabilité logique seulement ; cassable par token non conforme. **C'est H-1.** À prouver/réfuter par fuzzing invariant. |

---

## 6. Ce qui est bien fait (juste et bref)

- **CEI strict** sur tous les chemins de retrait (état avant transfert).
- `ReentrancyGuard` sur `deposit`/`withdraw`/`withdrawBatch`/`createStream`/`claim`.
- `SafeERC20` partout (gère les tokens à retour non standard type USDT).
- **Aucun admin, aucun upgrade, aucun `selfdestruct`/`delegatecall`** → surface de
  gouvernance nulle, conforme à la promesse non-custodial.
- Bornes saines : `uint128.max` sur les montants, `MAX_UNLOCK_DURATION`, `MAX_PERIODS`,
  `MAX_BATCH_SIZE`, `MAX_LABEL_LENGTH`.
- **Dust de vesting correctement balayé** par la dernière tranche.
- Retraits/claims en **O(1)** par id → jamais bloqués par le volume (les vues, elles, le sont).
- `deploy.js` empêche le MockUSDC public-mint d'atteindre une mainnet.

---

## 7. Plan d'action priorisé

**Avant ouverture publique / montants non triviaux (REDÉPLOIEMENT requis — immuable) :**
1. **[H-1]** Restreindre `_token` (allowlist/figé) **et** créditer le montant réellement reçu.
2. **[H-2]** Repenser l'approbation USDC (montant exact, ou révocation exposée + disclaimer).
3. **[M-3]** Borner `_startTime` (pas de passé profond) dans Chronos.
4. **[M-4]** Paginer les vues.
5. **[M-2]** `nonReentrant` sur `reschedule`.
6. **Audit professionnel externe + fuzzing invariant** sur la solvabilité par token.

**Mesures hors-contrat (immédiat, sans redéploiement) :**
7. **[M-1/L-5]** Divulguer aux utilisateurs les risques blocklist/upgrade USDC (custody de
   l'émetteur), et le coût support associé (utilisateur blocklisté = aucun recours).
8. **[L-2]** Côté UI : dédupliquer les ids et ne soumettre que des dépôts éligibles à
   `withdrawBatch` ; valider fortement les dates (éviter unlock à 100 ans par erreur).
9. **[I-1]** Confirmer sur l'explorer Base que les adresses déployées pointent bien sur le
   vrai USDC et que le code vérifié correspond.

**Pour mon usage perso à petits montants aujourd'hui :** acceptable, en n'utilisant **que de
l'USDC standard via l'UI**, en **vérifiant deux fois la date d'unlock** (irréversible), et en
gardant à l'esprit que l'immuabilité ne laisse **aucun recours** en cas d'erreur.

---

### Réserves de certitude (honnêteté)

- Je n'ai **ni compilé ni exécuté** les tests (sandbox sans solc) : H-1 (drainage croisé via
  fee-on-transfer) est confirmé par lecture **et** par le test existant
  `CerbereSafe.security.test.js:30-60`, mais l'invariant de solvabilité reste à valider par
  **fuzzing**. M-3 (vesting instantané sur start passé) est déduit du code et **resterait à
  prouver par un test ciblé**. La version exacte du compilateur figée au déploiement et le
  câblage frontend mainnet **ne sont pas vérifiables depuis ce dépôt** et doivent être
  confirmés sur l'explorer Base.
