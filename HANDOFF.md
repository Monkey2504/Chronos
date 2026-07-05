# 🤝 Carnet de passation — Cerbère & Chronos

> **POUR « MOI DE DEMAIN » (assistant, nouvelle session) : LIS-MOI EN ENTIER AVANT D'AGIR.**
> Ce projet s'étale sur plusieurs sessions. À chaque nouvelle session tu **perds la mémoire**, mais le dépôt, lui, garde tout. **Ne suppose JAMAIS qu'une chose n'est pas faite — vérifie d'abord dans le code** (`package.json`, `git log`, `.env`, `src/lib/`). Aujourd'hui j'ai cru que Privy n'était pas intégré et j'ai failli tout refaire : **c'était déjà fait depuis la veille.** Le propriétaire (francois, non-technique, francophone) l'a remarqué. Ne refais pas cette erreur.

Dernière mise à jour : 2026-06-20.

> **MàJ 2026-06-22 — NOUVELLE DIRECTION PRODUIT : « argent de poche » Chronos parent → enfant (BÉNÉFICIAIRE) :**
> - **Décision proprio (ferme)** : un Chronos doit pouvoir **verser sur un AUTRE compte** que celui qui l'a créé. Cas d'usage roi = **un parent alimente, l'argent tombe chez le gosse** → « argent de poche automatisé », et c'est un **wedge marketing** (les parents qui apprennent à leurs enfants à gérer). Chronos (revenu lissé) est meilleur que Cerbère pour ça (gérer un revenu récurrent, pas juste attendre une date).
> - **Contraintes tranchées avec le proprio** : (1) **le versement tombe TOUT SEUL** chez l'enfant (auto, pas de geste) ; (2) **pas de retour en arrière** — une fois lancé, l'argent est garanti au destinataire, le parent ne reprend pas la main.
> - **Verrou technique** : le **ChronosStream déployé verse à `msg.sender` uniquement** (gravé, immuable) → impossible en l'état. ⇒ il faut un **ChronosStream v2 avec un champ `recipient`**. C'est un **REDÉPLOIEMENT** (et ça donne enfin une vraie raison au « v2 » déjà évoqué).
> - **Archi v2 retenue** : `createStream(…, recipient)` (fonds tirés du parent) + `release(creator, streamId)` **permissionless** qui verse **toujours au `recipient`** (jamais au caller) → un **robot cron serverless** (même pattern que le gaz) appelle `release()` à chaque échéance = « ça tombe tout seul ». Pas de cancel (lock strict). Index côté destinataire pour que le tableau de bord du gosse liste l'argent reçu.
> - **🔧 EN COURS** : brouillon du contrat `contracts/contracts/ChronosStreamV2.sol` + tests **rédigé (PAS déployé)**, à relire à tête reposée. Rien n'est câblé dans l'app. **NE PAS déployer sans relecture + test avec le proprio.**
> - **❓ Question UX encore ouverte (ne bloque PAS le contrat)** : comment le parent **désigne le compte de l'enfant** — invitation par email (le gosse crée son compte, on relie son adresse) vs code/lien vs collage d'adresse. À trancher côté appli (le contrat, lui, prend juste une `address recipient`).
> - **Séquencement** : la **brique carte (onramp)** reste la priorité n°1 pour que le produit MARCHE. Le Chronos v2 bénéficiaire est le **gros chantier suivant** (contrat + redéploiement + robot + UX destinataire).

Précédemment : 2026-06-20.
> - **Objectif marketing du proprio** : faire grossir SON **Instagram** (compte *founder / build-in-public*) en **racontant ce qu'il construit** (Cerbère & Chronos) + en **commentant** ; **multi-plateforme** (IG, Facebook, TikTok, X) ; but = « faire exploser » son Insta.
> - **Brief de marque/voix** : `MARKETING-BRIEF.md` (positionnement, ton COURT/sans jargon, interdits de conformité — ⚠️ JAMAIS promettre de rendement : le produit aide à **NE PAS dépenser**, pas à gagner ; honnêteté « non audité / petits montants » ; **validation humaine avant publication**).
> - **« Lier Claude à Facebook/Instagram »** (ce qu'on a établi) : via **Meta** (Page Facebook + compte IG **Business**) + **connecteur MCP** (ex. **Composio**) branché sur **Claude Cowork** ou l'**Agent SDK** → Claude **poste/commente via l'API officielle**, le proprio **valide**. Caveats : **Page** (pas profil perso) ; **App Review Meta** (semaines) ; limites (**200 msg/h**, fenêtre DM **24 h**) ; **Computer Use** = alternative sans API mais **risque de ban** ; **pas d'autonomie propre 24/7** → Claude rédige/propose, humain valide.
> - **🎯 PRIORITÉS DEMAIN (2)** :
>   1. **La brique CARTE / onramp sur l'app** = paiement € → USDC dans le wallet invisible. Débloquée par la **carte d'identité** du proprio (lundi) + KYC chez le prestataire d'onramp. C'est LA condition « zéro crypto » et ce qui rend le dépôt complet possible (le gaz est déjà fait).
>   2. **Lier Claude à Facebook** (+ Instagram) pour la com (voir ci-dessus).
> - **Autres chantiers** :
>   - ✅ **SEO / lisibilité par les IA (pages publiques)** — fait : balises meta + OG + `twitter:image` + canonical + robots + **JSON-LD schema.org** (Organization/WebSite/WebApplication) dans `frontend/app/+html.tsx` ; + `frontend/public/robots.txt`, `sitemap.xml`, `llms.txt`, `og.png`. ⚠️ L'app reste une **SPA mono-route** (rewrite `/(.*)→/`) et le dashboard reste **privé** (login) — pour un vrai SEO multi-pages il faudrait du SSR/pré-rendu par route + URLs distinctes (chantier plus lourd, non fait).
>   - 🔜 **À VENIR : multi-langue (i18n)** — rendre le projet multilingue, **lié à la langue de l'utilisateur** (locale du navigateur / du compte) : la landing ET l'app. Aujourd'hui tout est en français en dur.

> **MàJ 2026-06-20 (suite) — gros avancement + VISION LONG TERME :**
> - **Déployés en ligne** : gaz sponsorisé (robot serverless `/api/gas-drip` + clé `FUNDER_PRIVATE_KEY` du proprio ACTIVE dans Vercel + compteur discret `GasMeter` en pied de page ; adresse financeur = le déployeur `0x7a93…7EB9`, surchargeable via `EXPO_PUBLIC_FUNDER_ADDRESS`) ; **C1 signature unique** (approve infini `MAX_UINT256` + copie « On met ton coffre sous clé… ») ; bouton **« ← Accueil »** (retour landing sans déconnexion, état `showLanding`) ; **saisie du montant premium** (formatage fr-FR live + puces +10/+50/+100) ; et **la TIRELIRE À OBJECTIF** : `groupObjectifs` (clé `label|unlockTimestamp`) → un coffre qui GROSSIT, composant `ObjectifCard`, bouton « + Ajouter » (préfill verrouillé nom+date), **calendrier date exacte** (`dateInputToUnlock`, fin de journée locale), cible optionnelle localStorage (`objectif-target.ts`). Contrats immuables intacts (deposit + withdrawBatch).
> - **Login Privy email/Google = OPÉRATIONNEL en prod** (le proprio s'est connecté ; header affiche « Francois »).
> - **Bloqueur restant pour un dépôt complet = l'USDC.** La **carte (onramp)** attend la **carte d'identité du proprio (lundi)**. Le gaz est fait. Plan proprio : lundi, tester un coffre à 1 €, puis 15 €/jour (MANUEL via « + Ajouter » — l'auto-versement récurrent n'existe pas encore).
> - **🌟 VISION LONG TERME (north star — NE PAS perdre)** : (1) nudge **« Épargner ? »** quand de l'argent arrive ; (2) à terme, une **CARTE DE PAIEMENT émise** avec laquelle on dépense, et le **montant non dépensé chaque jour part automatiquement en épargne** → c'est bâtir une **néo-banque** (émission de carte type Stripe Issuing/Marqeta, réglementé, partenaires/agrément, plusieurs mois). ⚠️ NE PAS confondre les DEUX cartes : **#1 = onramp** (alimenter — en cours) vs **#2 = carte de paiement émise** (dépenser + auto-épargner — vision lointaine).
> - **2 mini-décisions en attente proprio** : plafond en pastille épurée vs phrase « c'est une protection » ; publier les **vrais chiffres du proprio** sur l'accueil (besoin de l'adresse de son wallet Privy invisible).

Précédemment : 2026-06-19.

> **MàJ 2026-06-20 — audit UX senior traité (`UX-REVIEW.md`) :**
> - Décision propriétaire C3 : **UN SEUL MONDE** (marque commune « Cerbère & Chronos »), MAIS les 2 produits doivent rester **clairement différents, même techno** → on GARDE la bascule + le dual-brand + les 2 ambiances. Ne pas les supprimer.
> - **Déployés (en ligne)** : passe mobile landing, correctif débordement grand écran (max-width 1180 centré), filigrane coffres ×2, + l'ensemble des quick-wins de l'audit : C2 (fin du cul-de-sac 0€ → encart « carte bientôt » + faucet en modale sur testnet), C4 (démo distincte : liseré ambre + RiskBanner « argent fictif » ; « Lire le contrat »→« Voir une démo »), M5 (header = email Privy, plus de 0x ; détails techniques en sous-menu), M3/M4 (erreurs humaines, plus de « portefeuille »/« faucet »), M1 (sous-titre bénéfice « épargne » sous le H1), **M2 (plafond `PRE_AUDIT_MAX_EUR=200` en mainnet)**, m1/m4/M6/M7 (lisibilité, focus, contraste, héros Chronos mobile).
> - **RESTE (gros chantiers, NON faits)** : **C1** = réduire le scellement à UNE signature perçue (approve infini/permit USDC) ; **brique carte (onramp)** = la vraie condition « zéro crypto » ; **brique gaz sponsorisé** (auto-recharge depuis le wallet 5€ du proprio, clé en secret Vercel) ; nettoyage code mort `theme.ts` (`ui`/`luxe`/`colors` — ATTENTION encore utilisés par `Icon.tsx`/`Logo.tsx`) ; question d'un éventuel REDÉPLOIEMENT de contrats (USDC-allowlist/pagination) avant ouverture publique ; audit pro avant public.

> **MàJ 2026-06-19 (soir) — revue senior traitée + décisions du propriétaire :**
> - **Chaîne définitive = Base** (doc README/contracts alignée ; plus aucune mention Arbitrum).
> - **Argent réel gardé par défaut** (choix du propriétaire) MAIS avec une **bannière « non audité — petits montants, à tes risques »** (`frontend/src/components/RiskBanner.tsx`, affichée sur le dashboard + rappel discret en pied de landing en mode mainnet).
> - Corrigé : fausse promesse doc « annulation » (verrou strict réel), garde-fou anti-déploiement mainnet sans USDC canonique (`deploy.js`), scripts `verify` + testnet unique (Ethereum Sepolia), nettoyage design-system (suppr. `Landing.tsx` mort, fond clair parasite `ui.bg→dash.bg`, polices mortes retirées, exports thème morts élagués), contraste AA des petits textes. Tests de sécurité contrats ajoutés (à lancer en local : solc bloqué dans le sandbox).
> - ⚠️ **Contrats déjà déployés/immuables sur Base** → les correctifs CONTRAT de la revue (M-1 token-allowlist, Q-1 pagination, Q-3 dust) NE peuvent PAS s'appliquer aux contrats en ligne ; ils nécessiteraient un REDÉPLOIEMENT (décidé : on ne redéploie pas pour l'instant, l'appli n'utilise que l'USDC donc risque pratique ~nul). Audit pro toujours requis avant ouverture publique.
> - Reste après ça : passe mobile « épurée » de la landing + les 2 briques zéro-crypto (paiement carte, gaz sponsorisé).

---

## 🎯 LA MISSION (le cœur du projet)

> **⭐️ LE VRAI NORD (dit par le proprio le 2026-06-22) — À NE JAMAIS PERDRE :**
> **Le vrai projet, c'est CHRONOS.** Le besoin réel du proprio (et de ses utilisateurs) : **ne plus jamais avoir de problème de fin de mois.** Le salaire arrive en bloc, et le 25 il n'y a plus rien.
> **Chronos = anti-fin-de-mois** : ton revenu arrive → Chronos te le **rend lissé, un peu chaque jour** → tu ne tombes plus à zéro avant la fin du mois. Ce n'est PAS un cousin de coffre, c'est un **lisseur de revenu / de trésorerie**.
> - **Cerbère passe au second plan.** Chronos est LE produit. (Le code historique met Cerbère en avant par défaut — c'est un artefact de mes choix de dev, PAS la priorité du proprio.)
> - Tout se relit à travers ça : la **sortie IBAN** = récupérer le lissé pour le **dépenser** ; la **carte d'entrée** = y mettre le salaire ; la **vision carte de paiement** = dépenser le lissé sans friction.
> - Le contrat Chronos **déjà déployé reverse déjà au créateur en lissé** → le cœur du besoin (lisser SON propre revenu) est presque là. Manque : l'**entrée** (mettre l'argent) + la **sortie** (récupérer pour dépenser).
>
> **💳 LA SORTIE, EN SIMPLE (les mots EXACTS du proprio — ne PLUS compliquer) :**
> *« Je me connecte avec une carte, j'enregistre mes identifiants, et c'est sur cette carte que reviennent mes sous. »*
> - **UNE seule carte.** Tu l'enregistres une fois → l'argent **entre** dessus (onramp) ET **revient** dessus, lissé, un peu chaque jour.
> - Techniquement, faire revenir l'argent sur une carte = un **« virement vers carte »** (techno *Visa Direct / push-to-card*) — l'**inverse de l'entrée**, via le **même type de prestataire**. Ce n'est PAS l'IBAN, PAS une carte qu'on émet, PAS un email.
> - **Option** : pouvoir choisir que l'argent revienne sur **un autre compte/carte** (pas le sien) = **même mécanisme**, juste une **destination différente**. ⚠️ MAIS la recherche (ci-dessous) dit que **payer un TIERS = transmission d'argent = réglementaire lourd** → **à mettre de côté** ; commencer par le retour sur SA propre carte.
> - **Vocabulaire** : ne pas s'embrouiller avec « email/code » (mauvaise idée, enterrée). Le « retour sur carte » se fait techniquement par **off-ramp via un prestataire** (Transak…), payout **Visa Direct** vers la carte OU **SEPA** vers le compte. L'IBAN n'est donc PAS un détour : c'est le **filet de sécurité** quand la carte ne supporte pas Visa Direct.

> **🔎 MàJ 2026-06-22 — RECHERCHE WEB PRO « entrée+sortie sur carte » (5 agents, sourcée) — CONCLUSIONS :**
> > ⚠️⚠️ **CADRAGE PROPRIO (important) : toute cette brique sortie/carte/néo-banque = la VISION « quand on aura ~1000 clients », PAS MAINTENANT.** C'est **parké** — ne PAS la coder/brancher tout de suite. On l'a documentée juste pour SAVOIR que c'est faisable + légal. **Le « maintenant » = petit et simple : entrée carte (usage perso/proches) + marketing (Insta/Facebook).**
> - **FAISABLE.** Entrée par carte **et** retour **sur la carte** (USDC sur Base, Belgique, 2026) = réel et en production. **L'app n'a PAS besoin de licence** tant qu'elle reste **non-custodial** (user garde les clés via Privy, l'app ne peut pas bouger les fonds) → c'est le **prestataire** qui porte CASP/PSD2/KYC.
> - **SORTIE — meilleur prestataire = TRANSAK** (seul avec les 3 critères confirmés : payout carte Visa+Mastercard, Belgique, USDC-sur-Base en VENTE). Secours : **Ramp** (carte Visa Direct <30 min, Base+USDC confirmé), **Mercuryo** (le plus carte-natif, vérifier Base-vente), **Banxa** (MiCA NL). **MoonPay & Coinbase = SEPA only en UE** (pas de carte) → MoonPay reste pour l'ENTRÉE (via Privy), pas la sortie.
> - **Privy = entrée seulement** (`useFundWallet` = on-ramp ; pas d'off-ramp natif). La sortie = SDK du prestataire, Privy signe juste le transfert (recipe officielle).
> - **NUANCE CARTE** : en UE le **SEPA reste le rail par défaut** (plus fiable/moins cher) ; la carte marche mais **dépend de la carte du client** (doit supporter Visa Direct, la banque peut bloquer) et coûte plus (~2–4,5 % vs ~1 % SEPA). → proposer **carte + SEPA en filet**.
> - **3 RÈGLES POUR RESTER HORS LICENCE** : (1) jamais détenir les clés ni toucher au fiat ; le contrat de lissage doit rester gouverné par l'USER, pas par nous ; (2) **pub crypto Belgique = règles FSMA** (avertissements de risque + **notifier FSMA ≥10 j avant** toute campagne grand public — vaut aussi pour l'Insta du proprio) ; (3) **ne pas payer une autre carte que la sienne** (tiers = transmission d'argent, lourd).
> - **CARTE ÉMISE (vision néo-banque)** = étape d'APRÈS via un BaaS ; **Swan** = meilleur pour la Belgique (IBAN belges, startup-friendly, semaines→mois), mais fonctionne en **€** (off-ramp USDC d'abord). Pas pour maintenant.
> - **SÉQUENCE** : (1) maintenant = entrée carte (prête) + **Transak** sortie sur SA carte/SEPA = boucle Chronos complète ; (2) plus tard = notre carte (Swan) ; (3) éviter = payer un tiers.
> - **À CONFIRMER avec Transak avant de coder** : USDC-sur-Base en vente pour la Belgique + éligibilité carte des cartes belges (via leur API de couverture).

> **🧲 LE PRINCIPE FONDATEUR (le proprio l'a re-martelé le 2026-06-22) :**
> *« Je mets 100 €, il faut que ça revienne sur ma carte. Depuis le début c'est l'idée du projet. Ça doit être MEGA SIMPLE pour les gens, même si c'est compliqué pour nous. »*
> → **Toute la complexité (USDC, Base, prestataire, lissage, KYC) est absorbée par NOUS et reste INVISIBLE.** L'utilisateur ne voit que : l'argent entre → il revient sur sa carte, un peu chaque jour. **Distinguer : « revenir sur TA carte (banque) via un prestataire » = le cœur, faisable maintenant ; « notre PROPRE carte émise » = la vision ~1000 clients.** Friction incompressible (imposée par le prestataire) : 1 vérification d'identité + petits frais. Le reste = caché.

**Les utilisateurs ne doivent JAMAIS voir de « crypto ».** Pas de MetaMask, pas de phrase secrète, pas de « réseau », pas de gaz visible, pas d'achat manuel d'USDC. L'expérience doit ressembler à une appli grand public normale (banque/épargne). Tout découle de ça.

### ⚠️ LA DIFFÉRENCE ENTRE LES DEUX PRODUITS (ne JAMAIS les confondre)
Mêmes contrats de garde, mais deux mécaniques **opposées** :

| | **Cerbère** | **Chronos** |
|---|---|---|
| Idée | Tirelire à objectif | Revenu lissé |
| Mécanique | Une somme **BLOQUÉE** jusqu'à **UNE date gravée** | Une somme **LIBÉRÉE par tranches**, un peu chaque jour/semaine |
| Sens de l'argent | **Tu mets de côté** et ça grossit vers un but | **Tu reçois** petit à petit |
| Sortie | Tout d'un coup, **le jour J** (rien avant) | En continu, **au fil de l'eau** |
| Image | Le coffre qu'on n'ouvre pas avant la date | Le robinet réglé goutte-à-goutte |

**Règle pour moi-même :** quand on parle d'une **sortie d'argent vers un IBAN (off-ramp)**, c'est une idée **CHRONOS** (le revenu lissé qui ressort vers un compte en banque). NE PAS ramener Cerbère dans cette discussion.

> **🚨 RÈGLE PERMANENTE — ÉQUILIBRE CERBÈRE / CHRONOS (le proprio me l'a reproché, à juste titre) :**
> Depuis le début, j'ai traité **Cerbère comme le produit principal et Chronos comme la variante**. C'est un BIAIS, et il est visible : le nom met Cerbère d'abord, le build par défaut est `PRODUCT=cerbere`, et tout le travail récent (tirelire à objectif, calendrier, objectif qui grossit) est allé à **Cerbère uniquement**. **Le proprio l'a ressenti et me l'a dit.**
> - **Les deux produits sont à ÉGALITÉ.** Aucun n'est « la variante ».
> - Si quelque chose, **Chronos porte les idées les plus fortes du proprio** : revenu lissé, **sortie IBAN (off-ramp)**, argent de poche, vision néo-banque (« ce qu'on ne dépense pas part tout seul »). Le prendre au sérieux comme produit phare, pas comme reflet de Cerbère.
> - **À chaque nouvelle feature / réflexion : penser Chronos AUTANT que Cerbère.** Vérifier la parité (UX, copie, polish, briques carte/IBAN). Quand j'ai un doute sur lequel privilégier, **rééquilibrer vers Chronos**, qui est en retard.

---

## ✅ CE QUI EST FAIT (et EN LIGNE)
1. **Landing publique « Le Cadran »** — `frontend/src/components/LandingCadran.tsx`. Reproduction fidèle du design du propriétaire. NE PAS la refaire / NE PAS y toucher sans demande explicite. Les 2 cartes (Cerbère/Chronos) sont cliquables → lancent la connexion.
2. **Intérieur (dashboard) refait au style « Cadran »** — `frontend/app/index.tsx` + composants. Les deux produits sont **volontairement distincts** : Cerbère = sombre/dense (échéance unique), Chronos = clair/aéré (cadence jour/semaine). Tokens dans `frontend/src/lib/theme.ts` (blocs `cadran` pour la landing, `dash`/`DashTheme` pour le dashboard, résolus via `IS_CHRONOS`).
3. **Brique 1 — Connexion Email/Google + wallet invisible (Privy)** ✅ — `frontend/src/lib/wallet.web.tsx`, `wallet.native.tsx`, `wallet.ts`. `loginMethods: ["google","email"]`, embedded wallet créé au login (`createOnLogin`), viem WalletClient bâti sur le provider du wallet embarqué → les `writeContract` des modales marchent sans changement. MetaMask reste dispo sur desktop comme surface de test. **App ID Privy public déjà en place** (voir Faits clés).
4. **Contrats déployés sur Base mainnet** (vrai USDC) — voir `contracts/deployments/base.json`. Revue de sécu manuelle OK pour petits montants (`SECURITY-REVIEW.md`), F1 résolu (verrou strict, plus de `cancel()`).
5. **Bascule « vrai argent »** — `frontend/src/lib/contracts.ts` : `DEFAULT_CHAIN_ID` par défaut = **8453** (Base mainnet). Le site tourne sur de l'argent réel par défaut.

---

## ⏳ CE QUI RESTE (pour tenir la promesse « zéro crypto »)

### Brique 2 — Gaz sponsorisé (pas d'ETH pour l'utilisateur)
**Problème** : aujourd'hui le wallet invisible Privy est un EOA normal → c'est lui qui paie le gaz → il lui faut un peu d'ETH. Aucun paymaster n'est câblé (vérifié : 0 occurrence de paymaster/sponsor/smart-account dans le code).

**Décision prise avec le propriétaire** : **Option A — auto-recharge (gas drip).** Il possède un **wallet MetaMask avec ~5 € d'ETH sur Base, dont il contrôle la clé** (probablement le déployeur `0x7a93…7EB9`). Comme une tx Base coûte quelques centimes, 5 € = des centaines de tx.
- **Mécanisme à construire** : un endpoint serveur qui, au premier login (wallet embarqué créé), envoie **quelques centimes d'ETH** depuis le wallet du propriétaire vers l'adresse de l'utilisateur, **seulement si son solde est ~0**, montant **plafonné**, **1 fois par adresse**.
- **Où l'héberger** : le frontend est un **export Expo STATIC** (`app.json` → `web.output: "static"`, build `expo export --platform web`, `outputDirectory: frontend/dist`). Donc PAS de route serveur dans l'export. Il faut une **fonction serverless Vercel** dans un dossier `/api` à la **racine du dépôt** (Vercel détecte `/api/*` même avec `framework: null`).
  - ⚠️ Pièges à régler/vérifier au 1er déploiement :
    - La règle `rewrites` de `vercel.json` (`/(.*) → /`) ne doit PAS avaler `/api/*` (les fonctions passent normalement AVANT les rewrites ; à confirmer, sinon exclure `/api`).
    - **Dépendances** : `installCommand` fait `cd frontend && yarn install`. Une fonction `/api` à la racine n'aura pas accès à `viem`. Prévoir un `package.json` à la racine (ou dans `/api`) déclarant la lib de signature, ou ajuster l'install.
- **Secret requis (À FAIRE PAR LE PROPRIÉTAIRE, dans Vercel, en variable SERVEUR — surtout PAS `EXPO_PUBLIC_*`)** : `FUNDER_PRIVATE_KEY` (la clé du wallet 5 €) + un RPC Base serveur. **Ne JAMAIS committer cette clé. Ne JAMAIS l'exposer côté client.**
- **Garde-fous code** : valider l'adresse, montant fixe minuscule (ex. de quoi ~5–10 tx), n'envoyer que si solde destinataire < seuil, plafonner. Durcir le rate-limiting avant ouverture publique.
- **Alternative (Option B, plus propre, plus tard)** : paymaster Coinbase (CDP) + smart wallets Privy → l'utilisateur a zéro ETH, jamais. Plus de mise en place (compte CDP). On a choisi A pour démarrer vite avec les 5 €.

### Brique 3 — Paiement par carte (€ → USDC, « onramp »)
**But** : l'utilisateur paie en € par carte/Apple Pay, l'USDC arrive dans son wallet invisible. Il n'achète jamais de crypto lui-même. L'identification (KYC) est portée par le prestataire de carte (accepté par le propriétaire : « ça se fera là »), pas par notre appli.
- **Voie recommandée** : **fonction de financement intégrée à Privy** (`useFundWallet` côté web / équivalent natif) qui ouvre un onramp (MoonPay/Coinbase) — **se branche sur le Privy déjà en place**, peu de nouveau code.

> **✅ MàJ 2026-06-22 — la brique est CÂBLÉE (mais INERTE derrière un flag).** Code en place, `tsc`+export verts, **PAS encore déployé sur `main`** (en attente de la config Privy + d'un test ensemble) :
> - `wallet.web.tsx` : `useFundWallet` branché → expose `fund(amountEur?)` (ouvre l'UI Privy, USDC sur Base, montant pré-rempli) + `canFund` (vrai seulement si flag ON **et** compte présent **et** Base mainnet).
> - `CreateBoxModal` + `CreateStreamModal` : à solde 0 €, le bouton **« Ajouter de l'argent par carte »** s'affiche **quand `canFund`** ; sinon on garde l'encart honnête « carte bientôt » d'aujourd'hui (zéro bouton mort).
> - **Garde-fou** : tant que le flag est OFF, **rien ne change à l'écran** — déployable sans risque.
>
> **🔧 POUR ACTIVER (2 gestes côté proprio, à faire ENSEMBLE après la carte d'identité) :**
> 1. **Dashboard Privy** → section **Funding / On-ramp** → activer un provider (**MoonPay** ou **Coinbase**), choisir **USDC** sur **Base**, devise **EUR**, méthode **carte / Apple Pay / Google Pay**. (Le provider porte le **KYC** — c'est là que la carte d'identité du proprio/des users sert.)
> 2. **Vercel** (projet de prod) → variable d'env **`EXPO_PUBLIC_ONRAMP_ENABLED=1`** (publique, pas un secret) → redéployer (`main`). Le bouton carte apparaît alors à solde 0 €.
> - ⚠️ **Note prestataire/Belgique-EU** : MoonPay & Coinbase couvrent l'UE ; pour un cadre **MiCAR** strict, **Transak**/**Ramp** sont des alternatives (mais ne se branchent pas en 1 clic via Privy — provider externe). On démarre avec ce que Privy propose, on durcit plus tard.
> - **Test à l'activation** : se connecter, ouvrir un coffre à solde 0 → « Ajouter de l'argent par carte » → payer ~1 € → vérifier que l'USDC arrive (le solde « Disponible » se met à jour) → sceller le coffre.

**Ordre conseillé** : Brique 3 (carte) d'abord = c'est ce qui supprime vraiment le « crypto » côté utilisateur. (Le propriétaire avait dit vouloir commencer par la carte ; à reconfirmer à son retour — il a mis l'échange en pause juste avant de trancher.)

---

## 🔑 FAITS CLÉS (ne pas redemander au propriétaire)
- **Dépôt / branche** : développer sur `claude/optimistic-maxwell-azx44a`. **Déploiement** = pousser AUSSI sur `main` (`git push origin claude/optimistic-maxwell-azx44a:main`) → Vercel redéploie le site de prod depuis `main`.
- **Privy App ID** (public, déjà dans `frontend/.env` et `.env.example`) : `cmqatyqpq02tl0ci97e8r5tqj`.
- **WalletConnect/Reown ID** (public, gravé dans `contracts.ts`) : `7a43430f1f5d673d42d80ce9350b35a6`. Deviendra **obsolète** une fois MetaMask/WC totalement remplacés par Privy — ne pas s'y attarder.
- **Contrats Base mainnet (8453)** — `contracts/deployments/base.json` :
  - CerbereSafe : `0x5794681dfd470A0aF63f5975A6EdBeE322C90465`
  - ChronosStream : `0xEd91880E286E70177BFa143eb4ed57628cc1704D`
  - USDC (réel) : `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`
  - Déployeur : `0x7a9321B97506c4BAf932900A2013738B0c7f7EB9` (= probablement le wallet 5 € à confirmer)
- **Vérif obligatoire avant tout push** : `cd frontend && npx tsc --noEmit` (exit 0) + `yarn expo export --platform web` (réussit). Screenshots via `frontend/tools/screenshot.mjs` ; mode démo = `?demo=1` (dashboard rempli sans wallet).
- **Langue** : tout en français côté UI et côté échanges avec le propriétaire.
- **Réseau** : **Base uniquement**, jamais Arbitrum.

---

## 📋 ACTIONS EN ATTENTE CÔTÉ PROPRIÉTAIRE
1. (À son retour) Reconfirmer l'ordre : carte (brique 3) puis gaz (brique 2), ou l'inverse.
2. Pour la brique 2 : ajouter `FUNDER_PRIVATE_KEY` (clé du wallet 5 €) dans **Vercel en variable serveur secrète** — quand on sera prêts à l'activer + tester ensemble.
3. Pour la brique 3 : activer les providers d'onramp dans le **dashboard Privy** si besoin.

> Rien de tout ça n'est bloquant tant qu'on ne lance pas la brique concernée. **Ne pas pousser de code manipulant la clé privée / l'argent sans pouvoir le tester avec le propriétaire.**

---

## 🧭 RÈGLE D'OR POUR DEMAIN
1. Lis ce fichier.
2. `git log --oneline -15` + regarde `package.json`, `.env`, `src/lib/wallet*.tsx` AVANT de conclure que quoi que ce soit « manque ».
3. Avance par **petites briques vérifiées**, en gardant tout l'existant. **On ne recommence jamais de zéro.**
