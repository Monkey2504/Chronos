# Audit UX — Cerbère & Chronos
**Revue produit senior · pré-lancement · mode lecture seule**
Date : 20 juin 2026 · Périmètre : web (landing + app), avec contrôle mobile

---

## 1. Résumé exécutif

Le produit est **visuellement abouti et rare** : une direction artistique « instrument horloger » (encre quasi-noire, vert phosphorescent unique, ambre réservé au scellé, Instrument Serif + IBM Plex Mono, filets cheveu) tenue avec une discipline remarquable du landing jusqu'aux modales. La microcopie française est chaleureuse, juste, sans jargon crypto apparent. C'est déjà au-dessus de la moyenne du marché fintech.

Mais l'audit révèle **un écart structurel entre la promesse stratégique et la réalité du code**, et **une dette de confiance** au moment où l'argent réel entre en jeu. Trois tensions dominent :

1. **La promesse « zéro crypto » n'est pas tenue dès qu'on agit.** Le login Privy (Google/email) est exemplaire et réellement invisible — mais derrière, l'utilisateur affronte **deux transactions** (approbation USDC + dépôt), une fenêtre de signature à « approuver », un *faucet*, un *« solde insuffisant »* sans moyen d'alimenter le compte (carte/gaz sponsorisé « à venir »). Le wallet est invisible ; la **friction crypto, elle, ne l'est pas**.
2. **Contradiction « deux univers » vs « un seul monde ».** Le brief impose deux produits qui ne doivent **jamais sembler liés**. Or le code livre l'inverse : un landing **dual-marque unique** (« Cerbère & Chronos »), un **toggle segmenté** Cerbère|Chronos en haut du dashboard, une carte « À découvrir aussi », et un bandeau légal commun. Les deux mondes sont au contraire **explicitement reliés**. C'est un choix de fond à trancher, pas un détail.
3. **Le « non audité · argent réel · non assuré » est correct éthiquement mais sous-dosé en accompagnement.** On prévient bien, mais on ne donne aucun garde-fou produit (plafond de montant, mode test mis en avant) au moment où ça compte.

Le reste relève du raffinement : compréhension en 5 s du landing, lisibilité de quelques labels faibles, états de chargement/erreur, et cohérence de copie.

### Tableau de gravité

| Gravité | Nombre | Nature |
|---|---|---|
| 🔴 Critique | 4 | Écart promesse/réalité crypto, 2 tx non abstraites, dead-end « solde insuffisant », contradiction stratégique deux-univers |
| 🟠 Majeur | 7 | Compréhension landing 5 s, dosage du risque, états d'erreur de connexion, faucet exposé, jargon résiduel, accessibilité contraste/cibles, demo↔réel ambigu |
| 🟡 Mineur | 8 | Microcopie, filigrane, compteurs placeholder, séparateur countdown, redondances, dates, focus web, tonalité |

> ⚠️ **Réserve méthodologique** : revue en lecture seule, sans rebuild. Certains constats (états `connectError`, écran « mauvaise chaîne », solde 0 €) sont déduits du code et des captures `demo`, non observés en parcours réel connecté.

---

## 2. Méthode

**Code lu** (intégralement) :
`frontend/app/index.tsx` (dashboard, gating setup/erreur/menu, onglets Cerbère/Chronos), `src/components/LandingCadran.tsx`, `BoxCard.tsx`, `StreamCard.tsx` (parcouru via index + StreamFlowChart en capture), `CreateBoxModal.tsx`, `CreateStreamModal.tsx`, `UnlockOverlay.tsx`, `ManageBoxModal.tsx`, `RiskBanner.tsx`, `ProductSwitch.tsx`, `TrustBand.tsx`, `wallet.web.tsx`, `src/lib/product.ts`, `src/lib/format.ts`, `src/lib/theme.ts`.

**Captures examinées** (`frontend/screenshots/`) :
`landing-desktop.png`, `landing-mobile.png`, `landing-footer.png`, `desktop-section-1-complications-garanties.png`, `dash-cerbere-desktop.png`, `dash-chronos-desktop.png`, `dash-chronos-mobile.png`, `dash-create-modal.png`, `switch-top-cerbere.png` — ancrage du rendu réel. (Plus une cinquantaine d'autres listées, dont les séries avant/après mobile 360/390, filigrane, bascule.)

Je n'ai **rien rebuildé ni modifié** (un autre agent travaille sur `LandingCadran.tsx`).

---

## 3. Constats par gravité

### 🔴 Critique

#### C1 — La promesse « zéro crypto » casse au moment de l'action (2 transactions exposées)
**Où** : `CreateBoxModal.tsx` / `CreateStreamModal.tsx` (steps `approving` → `sealing`/`creating`), `UnlockOverlay.tsx` (phase `confirming`).
**Ce que vit l'utilisateur** : après un login Google indolore, il saisit un montant, clique « Sceller ce coffre »… et tombe sur *« 1/2 — Préparation… approuve la fenêtre qui s'ouvre »* puis *« 2/2 — Scellement en cours »*. Sur l'ouverture : *« Confirme l'ouverture dans ta fenêtre… »*.
**Pourquoi c'est un problème** : c'est exactement l'expérience crypto qu'on prétend supprimer. « La fenêtre qui s'ouvre », « approuve », « confirme dans ta fenêtre » = vocabulaire et gestes wallet. Pour quelqu'un venu par Google qui croit utiliser une app d'épargne, **deux pop-ups de signature successifs sont anxiogènes et incompréhensibles** (« pourquoi deux fois ? », « qu'est-ce que j'approuve ? »). La copie tente de masquer le jargon sans masquer le geste.
**Recommandation** : c'est le chantier #1 et il est déjà identifié côté roadmap (gaz sponsorisé + carte « à venir »). En attendant : (a) **fusionner approbation + dépôt** en une seule signature via `approve` infini une fois pour toutes (ou permit/EIP-2612 sur l'USDC si dispo) → l'utilisateur ne signe qu'une fois aux usages suivants ; (b) reformuler en résultat, pas en mécanique : *« On met ton coffre sous clé… »* / *« Encore une confirmation, puis c'est scellé. »* ; (c) ne jamais dire « fenêtre », « approuve » — dire « confirme ». Tant que la signature embedded Privy ne peut pas être totalement silencieuse, **réduire à UNE étape perçue** est le vrai gain.

#### C2 — Cul-de-sac « Solde insuffisant » : aucun chemin pour mettre de l'argent
**Où** : `CreateBoxModal.tsx` l.125-128 + l.207 « Disponible : … € », bouton désactivé via `hasEnough`. Faucet seulement en testnet, dans le menu compte.
**Ce que vit l'utilisateur** : en argent réel, il ouvre « Nouveau coffre », voit *« Disponible : 0 € »*, le bouton « Sceller » est grisé, et **il n'y a aucune issue** : pas de « Ajouter de l'argent », pas de carte, rien. Sur la landing on lui a promis « paiement carte » à terme — ici, mur.
**Pourquoi c'est un problème** : c'est le **point de mortalité d'activation absolu**. Un nouvel utilisateur arrive avec 0 € (le wallet embedded est vide par définition). Sans on-ramp, **100 % des nouveaux utilisateurs réels se heurtent à un bouton grisé sans explication**. Le faucet existe mais (a) est caché dans le menu, (b) testnet only, (c) appelle `mint` (jargon, et n'a aucun sens « épargne »).
**Recommandation** : tant que la carte n'est pas là, **assumer explicitement l'état pré-lancement** : si `solde === 0`, remplacer le bouton grisé par un encart pédagogique (*« Ton espace est prêt. L'approvisionnement par carte arrive très bientôt — tu pourras alors sceller ton premier coffre. »*) + bouton « Me prévenir » (email déjà connu via Privy). Ne **jamais** laisser un bouton grisé muet comme seule sortie. En testnet, exposer le faucet **dans** la modale (« Recevoir 1 000 € de test pour essayer »), pas seulement dans le menu compte.

#### C3 — Contradiction stratégique : « deux univers jamais liés » vs un seul monde affiché comme tel
**Où** : `LandingCadran.tsx` (page dual-marque « Cerbère & Chronos », header `wordmark`, section « Deux complications, un seul mouvement », footer commun) ; `app/index.tsx` `ProductToggle` (segmenté Cerbère|Chronos, l.57-91) ; `ProductSwitch.tsx` (« À découvrir aussi ») ; `product.ts` (`FAMILY_NAME`, `switchProduct`).
**Ce que vit l'utilisateur** : il voit en permanence que Cerbère ET Chronos sont **le même produit, la même marque, la même techno** (« même contrat · même rigueur »). Le toggle en haut du dashboard l'invite littéralement à basculer.
**Pourquoi c'est un problème** : le brief produit pose comme vérité non négociable que *« les deux produits ne doivent jamais se sembler liés… deux univers différents »*. **Le code fait l'exact opposite, de façon assumée et soignée** (cf. commentaires « deux destinations à parité », `FAMILY_NAME`). Ce n'est donc pas un bug mais **une divergence de vision** qui doit être tranchée avant lancement, car elle conditionne toute l'architecture (`EXPO_PUBLIC_PRODUCT` est déjà prévu pour deux sites/domaines séparés — mais le contenu, lui, les fusionne).
**Recommandation** : **décision du propriétaire requise.** Deux voies cohérentes, pas d'entre-deux :
- **Voie A — Deux univers étanches** (fidèle au brief) : un landing par produit, retirer `ProductToggle`, `ProductSwitch`, « Deux complications », le wordmark commun. Chaque site ignore l'existence de l'autre.
- **Voie B — Une maison, deux instruments** (fidèle au code actuel, et honnêtement très réussie) : assumer la marque-ombrelle « Cerbère & Chronos ». Alors **mettre à jour le brief**, pas le code.
La pire option est l'état actuel **non-décidé** : tokens `theme.ts` qui décrivent encore un monde clair crème/marine (`cerbereUI`/`chronosUI`, « lumineux pas caveau ») que **plus aucun écran n'utilise** — la couche `ui` est du code mort qui trahit une intention abandonnée. À nettoyer une fois la voie choisie.

#### C4 — « Mode démo » et argent réel se ressemblent trop ; risque de confusion d'état
**Où** : `app/index.tsx` — pilule `MODE DÉMO` (ambre) vs adresse courte ; toggle `demo` activé par `?demo=1` ou bouton « Lire le contrat »/« Essayer sur testnet » du landing.
**Ce que vit l'utilisateur** : la démo et le dashboard réel sont **graphiquement identiques** à une pilule près. Le bouton landing s'appelle « **Lire le contrat** » mais ouvre un **dashboard de démo interactif** (montants fictifs 1 500 €, coffres « Vacances Lisbonne »), pas le code du contrat. Sur les actions, on intercepte avec *« C'est une démo — connecte-toi… »*.
**Pourquoi c'est un problème** : un utilisateur peut (a) croire manipuler de l'argent réel en démo, ou (b) croire être en démo alors qu'il est en réel — surtout que `RiskBanner` est **masqué en démo** : l'écran le plus rassurant (démo) cache l'avertissement, l'écran à risque (réel) l'affiche. Et « Lire le contrat » qui n'ouvre pas le contrat = **promesse de libellé non tenue**.
**Recommandation** : renommer le CTA secondaire en « **Voir une démo** » (et garder un vrai lien « lire le code » → Basescan, qui existe déjà plus bas). Donner à la démo un **liseré/teinte ambre persistant** sur tout le canvas (pas juste la pilule) pour qu'on ne puisse jamais la confondre avec le réel.

---

### 🟠 Majeur

#### M1 — Compréhension du landing en 5 s : poétique, mais le « quoi » arrive tard
**Où** : `LandingCadran.tsx` héro. Eyebrow « NI REPORTABLE · NI ANNULABLE · NI NÉGOCIABLE », H1 « Ton argent a une *heure exacte.* ».
**Ce que vit l'utilisateur** : un grand compte à rebours superbe, puis une phrase abstraite. Le **bénéfice concret** (« mettre de l'argent de côté, scellé jusqu'à une date que tu choisis ») n'apparaît qu'au paragraphe, et le mot « épargne » jamais. Un visiteur pressé voit une horloge crypto-esthétique sans savoir **ce que ça fait pour lui**.
**Pourquoi c'est un problème** : la règle des 5 s. « Ton argent a une heure exacte » est une *tagline*, pas une *proposition de valeur*. On admire avant de comprendre.
**Recommandation** : garder le H1 poétique mais ajouter un **sous-titre-bénéfice immédiat sous le H1** (pas seulement le paragraphe) : *« Mets une somme de côté, scellée jusqu'au jour que tu choisis. Impossible d'y toucher avant — c'est le but. »* La promesse `PRODUCT_TAGLINE` existe déjà dans `product.ts` et n'est **pas utilisée** sur le landing : l'y brancher.

#### M2 — Dosage du risque : bien prévenir ≠ bien protéger
**Où** : `RiskBanner.tsx` (mainnet), `LandingCadran.tsx` `riskLine`.
**Ce que vit l'utilisateur** : un bandeau sobre *« Contrats non audités. Utilise de petits montants… Tes fonds ne sont pas assurés. »*. Honnête. Mais **aucun garde-fou produit** : rien n'empêche de sceller 10 000 € irrécupérables avant audit.
**Pourquoi c'est un problème** : on déporte 100 % de la responsabilité sur une phrase. Pour un produit *commitment device* (irréversible par design) **non audité**, c'est un risque réputationnel et humain réel.
**Recommandation** : pré-lancement, **plafonner techniquement** le montant par coffre/flux (ex. 200 €) avec message positif (*« Pendant la phase d'essai, les montants sont limités à 200 € — le temps de l'audit. »*). Le plafond rassure **plus** qu'un avertissement : il prouve qu'on protège l'utilisateur, pas qu'on se couvre.

#### M3 — États d'erreur de connexion : silencieux ou cryptiques
**Où** : `wallet.web.tsx` — `connectError` affiché brut (l.113 « Portefeuille indisponible », fallback « La connexion Google sera activée très bientôt »), `LandingCadran.tsx` `styles.err`.
**Ce que vit l'utilisateur** : si Privy n'est pas configuré, clic sur « Régler le cadran »/« Connexion… » → message ambre discret *« La connexion Google sera activée très bientôt »*. Si l'embedded wallet échoue → *« Portefeuille indisponible »* (mot interdit par le brief : « portefeuille » = wallet).
**Pourquoi c'est un problème** : le bouton reste « Connexion… » et l'erreur est une ligne facile à manquer. « Portefeuille indisponible » réintroduit le jargon qu'on bannit ailleurs.
**Recommandation** : remplacer « Portefeuille indisponible » par *« On n'a pas réussi à ouvrir ton espace. Réessaie. »* + bouton « Réessayer » explicite. Pour le fallback no-Privy, désactiver/atténuer le bouton plutôt que laisser cliquer dans le vide.

#### M4 — Le faucet « mint » fuit la mécanique on-chain
**Où** : `app/index.tsx` `requestFaucet` (`functionName: "mint"`), menu compte « Recevoir 1 000 € de test ».
**Ce que vit l'utilisateur** : en testnet, un item *« Recevoir 1 000 € de test »* — copie correcte. Mais l'action `mint` n'a pas de sens « épargne » et, en cas d'échec, le message *« Le faucet a échoué »* sort le mot **faucet** (jargon).
**Recommandation** : copie d'erreur sans « faucet » (*« Impossible de créditer ton compte de test. Réessaie. »*). Garder « € de test » côté UI, c'est bien.

#### M5 — Jargon résiduel dispersé
**Où** : « Portefeuille » (M3), « faucet » (M4), `networkTag`/`shortName` (la pilule compte affiche `network.shortName` — un nom de réseau type « base » / « sepolia »), `shortAddress` (adresse 0x… affichée dans la pilule), `legal` « Contrats immuables. Aucune fonction d'administration ».
**Ce que vit l'utilisateur** : malgré l'effort global, il croise une **adresse 0x1234…abcd** et un **tag réseau** dans le header — purs artefacts crypto, en contradiction avec « wallet invisible ».
**Pourquoi c'est un problème** : ces deux éléments sont la signature visuelle d'une dapp. Un utilisateur Google n'a aucune raison de voir une adresse.
**Recommandation** : dans la pilule compte, afficher **l'email/prénom Privy** (« françois@… » ou initiales), pas l'adresse 0x. Reléguer l'adresse + réseau dans un sous-menu « Détails techniques » pour les curieux. Le tag réseau « sepolia/base » n'a rien à faire en première vue.

#### M6 — Accessibilité : contrastes faibles et cibles tactiles limites
**Où** : `theme.ts` — `textFaint #83858B`, `monoMid #86888E`, `textTertiary #8A8C92` sur ink `#0C0D10` ; nombreux labels mono à 9-11 px (`segDay` 9 px, `kSegDay` 9 px, `cdUnits`/`legal` 10-11 px) ; séparateur countdown, refresh `refreshBtn` 42×42.
**Ce que vit l'utilisateur** : beaucoup de **mono gris très clair en 10 px tout en majuscules espacées** — élégant mais à la limite de la lisibilité, surtout en plein soleil/mobile. Le commentaire du thème prétend `textFaint` « relevé à WCAG AA ≈4.6:1 » : à vérifier, mais les **9 px** (`segDay`, `kSegDay`) et le gris `monoMid` sur les sous-labels passent difficilement.
**Pourquoi c'est un problème** : public grand-public (épargne), pas dev. Lisibilité = confiance.
**Recommandation** : remonter tout label informatif à **≥ 11 px** (les 9 px sont décoratifs, acceptables s'ils ne portent pas d'info critique), viser 4.5:1 sur tout texte porteur de sens, cibles tactiles ≥ 44×44 (le `refreshBtn` 42 et certains chips sont juste en dessous). Vérifier le focus clavier web sur tous les `Pressable` (rôles présents, bien — mais l'anneau de focus n'est pas stylé).

#### M7 — Chronos mobile : le héros est très haut, le sens arrive tard
**Où** : `dash-chronos-mobile.png` — héro « 1 160 € » + bande LUN→DIM + « à venir / à récupérer », puis le `StreamFlowChart` (« La courbe de ce qui coule vers toi »).
**Ce que vit l'utilisateur** : sur mobile, le héros Chronos occupe **tout le premier écran** avec un gros nombre et une frise de jours dont la signification (chaque jour s'allume) n'est pas évidente sans légende. Le vrai « aha » (la courbe qui monte) est sous la ligne de flottaison.
**Pourquoi c'est un problème** : Chronos vend le *rythme* ; or le rythme se comprend par la courbe, reléguée au scroll. La frise LUN→DIM seule est ambiguë (jours de la semaine ? jours du flux ?).
**Recommandation** : sur mobile, **compresser le héros** (réduire la frise ou la fusionner avec la courbe) pour faire remonter le `StreamFlowChart` plus haut, et ajouter sous la frise un micro-label *« aujourd'hui »* pour désambiguïser la pastille active.

---

### 🟡 Mineur

#### m1 — Séparateur du countdown peu lisible
`splitCountdown` rend `5 : 03 : 59 : 59` avec un séparateur `:` faible (`cHeroSep`/`cdSep` en `textFaint`). Sur la capture Cerbère desktop, les quatre champs se lisent presque comme un seul nombre. → Espacer davantage ou utiliser un séparateur plus structurant (point médian, ou colonnes étiquetées).

#### m2 — Compteurs placeholder sur le landing (dette de crédibilité)
`usePlaceholderTarget` / `useVested` (l.239-258) affichent un countdown et un « vested » **fictifs frozen au mount**, marqués `TODO(on-chain)`. Le label dit pourtant *« LES COMPTEURS CI-DESSUS TOURNENT EN DIRECT »* — c'est vrai (ils tickent) mais les **valeurs sont inventées**. Acceptable en vitrine, à brancher avant lancement pour ne pas afficher « 24.12.2026 » en dur partout.

#### m3 — Date cible en dur « 24.12.2026 » répétée
Présente dans le héro (`heroNote`), la carte Cerbère (`specRow`), le panneau app (`chipAccent` « 24 / DÉC 26 »). Cohérent mais **figé** ; si la date passe (on est en juin 2026, Noël 2026 approche), la vitrine vieillira. → Dériver d'un offset relatif comme le countdown.

#### m4 — Redondance Cerbère : `eyebrowAccent` « LE COFFRE · SCELLÉ » + tag « X € SOUS CLÉ » + `cReassure` « Sous clé. Toi seul… » + bloc « scellé » dans la spec-table
Quatre rappels « scellé/sous clé » dans le seul héro Cerbère (`app/index.tsx` l.417-459). Renforce l'idée mais frôle la sur-insistance. → En retirer un (le `cReassure` ou le tag).

#### m5 — `formatCountdown` vs séparateur héro : deux grammaires de temps
`BoxCard` montre « 5 j 03 h 59 min » (lettres), le héros « 5 : 03 : 59 : 59 » (deux-points). Cohérent par registre mais l'œil saute. → OK si intentionnel ; sinon harmoniser dans la carte.

#### m6 — Filigrane des coffres : joli, mais coupe le label réel sur cartes étroites
`BoxCard.watermark` (76 px, `right:-120`) — sur `switch-top-cerbere.png` le filigrane « Vacances Lisbonne »/« anniversaire » reste sous le contenu (bien géré via `contentLayer`), mais sur mobile très étroit le chevauchement visuel avec le countdown ambre est dense. À vérifier en 360 px.

#### m7 — `ProductSwitch` « L'AUTRE FAÇON » : formulation qui ne tranche pas
Si voie B retenue (C3), « L'autre façon · LE COFFRE » est correct ; si voie A, à supprimer. Mineur tant que C3 n'est pas tranché.

#### m8 — Bandeau d'erreur d'action : zone de tap ambiguë
`actionError` est un `Pressable` qui se ferme au tap n'importe où dessus (`app/index.tsx` l.327). L'icône « x » suggère que seule la croix ferme. → Ajouter `accessibilityHint` ou restreindre la fermeture à la croix.

---

## 4. Parcours pas-à-pas

### 1. Première impression / Landing — **fort, légèrement abstrait**
**+** DA exceptionnelle, cadran animé, hiérarchie typographique impeccable, garanties §01/02/03 claires et humaines, lien Basescan honnête.
**−** Bénéfice concret tardif (M1), mot « épargne » absent, compteurs fictifs (m2), date en dur (m3), CTA « Lire le contrat » trompeur (C4).

### 2. Connexion — **le meilleur du produit, presque**
**+** Privy Google/email réellement invisible : pas de seed, pas de MetaMask, pas de « réseau ». Switch de chaîne silencieux (`ensureChain` en effet). Écran « On prépare ton espace… » calme et sans jargon. **C'est le modèle à suivre pour le reste.**
**−** Erreurs brutes/jargon (« Portefeuille indisponible ») (M3) ; fallback no-Privy laisse cliquer dans le vide.

### 3. Onboarding / premier usage — **le maillon faible**
**+** Modales superbes : confirmation en langage humain (« Tu scelles 1 200 € jusqu'au… personne ne peut y toucher »), choix de durée avec *hints* émotionnels (« Pour résister à une envie »), médaille de scellement animée + confetti.
**−** **Solde 0 € sans on-ramp = mur** (C2) ; **deux signatures** « approuve la fenêtre » (C1) ; faucet caché/jargon (M4). Le premier usage réel **échoue** aujourd'hui pour un nouvel utilisateur.

### 4. Dashboard quotidien — **lisible et différencié**
**+** Cerbère (dense, mineral, un countdown gravé) vs Chronos (aéré, cadence LUN→DIM, courbe) : la divergence de registre est **réussie** et tient le brief « deux ambiances ». États scellé/prêt/ouvert clairs (ambre/vert/gris), filigrane élégant, tabular-nums partout.
**−** Adresse 0x + tag réseau en header (M5) ; toggle qui relie les deux mondes (C3) ; héro Chronos mobile envahissant (M7) ; séparateur countdown (m1).

### 5. Moments émotionnels & confiance — **très soigné**
**+** `UnlockOverlay` « Ton toi du passé t'a laissé… » + confetti = vrai moment de joie. `ManageBoxModal` qui n'autorise QUE le report de date (jamais l'avance/annulation) **incarne** le commitment device — excellent. `TrustBand` « Pourquoi tu peux nous confier ton argent » en langage humain.
**−** Le scellement à 2 tx casse l'émotion (C1) ; `RiskBanner` masqué en démo, visible en réel = signal inversé (C4) ; dosage du risque sans plafond (M2).

### 6. Transversal — **cohérence forte, dette crypto réelle**
**+** Système de design unifié landing→app, reduce-motion géré partout (RiseIn, segGlow, seal, unlock), FR chaleureux et précis, `accessibilityRole`/`Label` largement présents.
**−** Écart promesse « zéro crypto » à l'action (C1/C2), code mort `ui`/`luxe` dans `theme.ts` (C3), jargon résiduel (M5), contrastes/tailles (M6).

---

## 5. Ce qui est déjà excellent (à conserver absolument)

1. **La direction artistique « instrument »** — une des identités fintech les plus distinctives que je connaisse. Le cadran, l'ambre réservé au scellé, le vert phosphorescent unique : ne pas y toucher.
2. **Le login Privy invisible** — exactement la promesse, parfaitement exécuté. C'est l'étalon de ce que doit devenir le reste du parcours.
3. **La microcopie émotionnelle** — « Ton toi du passé t'a laissé », « Ton premier coffre est un cadeau que tu te fais », « la paie du 1ᵉʳ ne meurt plus le 12 ». Chaleureux, jamais niais, zéro jargon.
4. **Le commitment device incarné dans l'UI** — `ManageBoxModal` qui interdit l'annulation et n'autorise que le report : le produit **est** sa promesse, pas seulement un slogan.
5. **La divergence de registre Cerbère/Chronos** (densité/lumière/motif) — réussie techniquement, indépendamment de la question stratégique C3.
6. **La rigueur d'exécution** — tabular-nums, reduce-motion, hairlines, états vides soignés, `accessibilityLabel` riches. Niveau pro.

---

## 6. Plan d'action priorisé

### Quick wins (faible effort, fort/moyen impact) — avant tout lancement
1. **C2** — Remplacer le bouton « Sceller » grisé (solde 0 €) par un encart « approvisionnement carte à venir » + « Me prévenir ». *(empêche 100 % d'échec d'activation)*
2. **C4 / M3** — Renommer « Lire le contrat » → « Voir une démo » ; donner un liseré ambre persistant à la démo ; afficher le `RiskBanner` aussi en démo. Reformuler erreurs « Portefeuille indisponible » / « faucet ».
3. **M1** — Brancher `PRODUCT_TAGLINE` en sous-titre-bénéfice sous le H1 du landing.
4. **M5** — Header : email/initiales Privy au lieu de l'adresse 0x + tag réseau.
5. **m1/m4** — Aérer le séparateur du countdown ; dégraisser un des quatre rappels « scellé » du héro Cerbère.
6. **M6 (partie facile)** — Remonter labels porteurs d'info à ≥ 11 px, styler l'anneau de focus web.

### Chantiers de fond (effort élevé, impact décisif)
7. **C1 (le plus important)** — Réduire le scellement/ouverture à **UNE signature perçue** : approbation USDC infinie une seule fois (ou permit), copie « confirme » jamais « approuve la fenêtre ». Objectif aligné avec la roadmap gaz-sponsorisé + carte.
8. **C3** — **Décision propriétaire** : Voie A (deux univers étanches, fidèle au brief) ou Voie B (marque-ombrelle assumée, fidèle au code). Puis nettoyer le code mort (`ui`, `luxe`, branche perdante du toggle/switch).
9. **C2 (vrai)** — On-ramp carte (Privy/MoonPay/Coinbase Onramp) : la condition sine qua non d'un produit « zéro crypto » réellement utilisable.
10. **M2** — Plafond de montant pendant la phase non-auditée, présenté comme une protection.
11. **M7** — Refonte du héros Chronos mobile pour faire remonter la courbe (le vrai « aha »).
12. **M6 (audit complet)** — Passe contraste/cibles tactiles systématique (WCAG AA).

---

### Verdict
Un produit **rare par son exécution visuelle et émotionnelle**, porté par un login réellement invisible. Il n'est **pas prêt pour l'argent réel grand-public** tant que (a) l'approvisionnement et la signature unique ne sont pas réglés (C1/C2), et (b) la question « un monde ou deux » n'est pas tranchée (C3). Réglés ces trois points, c'est un lancement très au-dessus du marché.
