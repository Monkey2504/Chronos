# Cahier des charges — Cerbère & Chronos

> Source de vérité du produit. Mis à jour le 2026-06-17.
>
> **Architecture : façade 100 % euro, contrats crypto CACHÉS derrière.**
> L'utilisateur ne voit jamais « crypto / wallet / réseau / gaz » — il voit une app
> en euros, connexion Google. Le blocage incassable est assuré par les contrats ;
> l'expérience est celle d'une app bancaire normale.

## 1. Décisions verrouillées

| # | Sujet | Décision |
|---|---|---|
| 1 | Connexion | **Email + Google** (compte créé automatiquement) |
| 2 | Plateformes | **Web + Mobile** (iOS/Android) |
| 3 | Périmètre | **UE large** |
| 4 | Structure | **Deux apps séparées** : Cerbère (coffre) et Chronos (versement étalé) |
| 5 | Cerbère — retrait anticipé | **Interdit** : aucune sortie avant la date (anti-dépense strict) |
| 6 | Cerbère — durée | **Libre**, avec **plafond anti-perte** (ex. 10 ans) — borne de sécurité, pas une sortie |
| 7 | Cerbère — coffre scellé | **Ajout autorisé** ; **aucune annulation, aucune sortie** après scellement |
| 8 | Chronos — cadence | **Choisie par l'utilisateur** (jour / semaine / mois + durée) |
| 9 | Chronos — sortie anticipée | **Interdite** : seule la tranche échue est disponible (engagement réel) |
| 10 | Chronos — à l'échéance | **Virement automatique** vers l'IBAN de l'utilisateur |
| 11 | Entrée d'argent | **Virement SEPA + carte bancaire** |
| 12 | Cerbère — à l'ouverture | **Virement automatique** vers l'IBAN de l'utilisateur |
| 13 | Montants | **Min 10 €, pas de plafond** |
| 14 | Modèle économique | **Cost-plus ×3** : chaque coût réel d'une opération (virement, carte, KYC…) est facturé **3×** au client. (Intérêts sur l'encours = piste secondaire, à valider.) |
| 15 | Société | **Pas encore créée** |

## 2. Principes produit (inviolables)

1. **Crypto invisible.** Aucun mot ni écran crypto. Montants en €, login Google,
   **signatures automatiques** (pas de pop-up de transaction), **gaz sponsorisé**
   (paymaster → l'utilisateur n'a jamais besoin d'ETH), entrée/sortie d'argent avec
   conversion €↔stablecoin **cachée**.
2. **Anti-impulsion = aucune porte de sortie.** La moindre faille (rétractation,
   annulation, sortie anticipée) rend l'app inutile. Donc : **toute la friction est
   AVANT le verrou, jamais après.**
   - Avant de sceller : confirmation forte et lente (récap en toutes lettres,
     « je m'engage »), pour tuer l'erreur à la création.
   - Après : rien. Aucune annulation, aucune sortie. C'est le cœur du produit.
   - « J'ai mis trop » → neutralisé par « tu pourras toujours ajouter plus tard »
     (on encourage à commencer petit).
3. **Le plafond de durée n'est pas une faille** : il ne donne aucun accès anticipé,
   il évite seulement « bloqué 50 ans / fonds perdus ». Sécurité anti-perte.
4. **Modèle ×3 conservé** (validé). Frais affichés avant confirmation (DSP2).

## 3. Points d'attention honnêtes (à ne pas ignorer)

- **#15 — Pas de société = la production est bloquée.** Aucun vrai euro ne bouge tant
  qu'il n'y a pas (a) une société et (b) un contrat signé avec Swan (qui exige une
  vérification d'entreprise/KYB). C'est la seule vraie dépendance bloquante, et elle
  n'est **pas** un problème de code. → On construit **en bac à sable** (euros simulés)
  en attendant ; le jour où la société + Swan sont prêts, on bascule les clés.

- **#14 — Modèle cost-plus ×3.** Chaque opération a un coût réel (frais Swan par virement,
  acquisition carte ≈ 1,5–2 %, coût KYC, etc.) ; on facture 3× ce coût. Simple et lisible.
  Deux points à garder en tête :
  - **Transparence des frais obligatoire** (PSD2/DSP2) : l'utilisateur doit voir le montant
    des frais **avant** de confirmer. Facile à intégrer — chaque écran de confirmation
    affichera « coût × 3 ».
  - **La carte ×3 peut piquer** (≈ 4,5–6 % côté client). À surveiller : pousser plutôt le
    virement (quasi gratuit) comme moyen par défaut, la carte en option.
  - Le moteur de tarification sera **paramétrable** (multiplicateur central = 3, modifiable)
    pour ajuster sans réécrire.

- **#3 + #11 — UE large + carte** : combinés, ils élèvent la barre réglementaire et KYC.
  Recommandation pragmatique : **concevoir pour l'UE, mais lancer France d'abord** pour
  simplifier le go-live. (Décision finale = toi, plus tard.)

## 4. Architecture cible (crypto cachée)

```
App Web + Mobile  ── façade 100 % € ──┐  login Google (wallet embarqué caché, Privy)
                                       ▼
                 Contrats crypto Cerbère/Chronos  ← LE blocage incassable vit ici
                                       ▲  gaz sponsorisé (paymaster) → 0 ETH pour l'user
        ┌──────────────────────────────┴───────────────────────────┐
   On-ramp €→stablecoin (carte/virement)          Off-ramp stablecoin→€ (virement sortant)
        │  conversion cachée à l'entrée                 │  à l'échéance / ouverture
        └──────────────── Backend léger : orchestration, webhooks ramp, affichage €, suivi
```

- **Frontend** : on garde les écrans (déjà finis), on **masque tout le vocabulaire crypto**
  et on affiche des €.
- **Le coffre = les contrats** : le blocage strict est garanti on-chain (incassable), pas
  par un prestataire. C'est ce qui rend la promesse anti-impulsion crédible.
- **Backend léger** : orchestre on-ramp/off-ramp, sponsorise le gaz (paymaster), tient les
  webhooks de conversion, mappe montants→€, et journalise. Il **ne détient pas** le blocage.
- **Off-ramp €** (#10/#12 « virement vers la banque ») = la brique régulée à brancher
  (prestataire de paiement) ; jusque-là, sortie = solde € dans l'app.

## 5. Feuille de route

| Phase | Contenu | Dépend de |
|---|---|---|
| **0. Spec** | Ce document | ✅ fait |
| **1. Règles métier** | blocage Cerbère + calendrier Chronos + tarif ×3, testés | ✅ fait (`server/`) |
| **1b. Login Google (web)** | « Continuer avec Google », wallet embarqué caché | ⏳ App ID Privy (toi) |
| **2. App de bout en bout (réseau test)** | contrats déployés + coffres en € + gaz sponsorisé, crypto invisible | déploiement + paymaster |
| **3. Argent réel caché** | on-ramp €→ (carte/virement) + solde € ; conversion cachée | compte prestataire ramp |
| **4. Sortie € vers banque** | off-ramp / virement sortant (#10/#12) | **société + prestataire régulé (toi)** |

## 6. Ce que chacun fournit

- **Moi (code)** : tout le backend, l'intégration provider, l'app branchée, les tests.
- **Toi (hors code)** : créer une société, signer avec Swan, fournir les clés, valider
  le cadre juridique (#14), financer les frais éventuels du partenaire.
