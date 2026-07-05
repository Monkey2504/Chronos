# Revue de sécurité — contrats Cerbère & Chronos

> Revue manuelle avant test en **vrai argent** (Base). Portée déclarée : *toi, petits
> montants*. Ce n'est **pas** un audit professionnel — voir « Avant une ouverture publique ».
> Date : 2026-06-18.

## Verdict

**Bon pour un test perso à petits montants sur Base**, une fois la suite de tests
relancée en local (voir ci-dessous). Les deux contrats sont **immuables, non-custodial,
sans admin ni backdoor**, protégés contre la réentrance, avec le motif
*checks-effects-interactions* (l'état est mis à jour **avant** le transfert) et `SafeERC20`.

⚠️ *Immuable = irréversible.* Un bug devient permanent. Acceptable pour toi à petits
montants ; **un audit pro est requis avant d'ouvrir au public.**

## Méthode
- Lecture ligne à ligne de `CerbereSafe.sol` et `ChronosStream.sol`.
- Vérif des invariants : réentrance, ordre effets/transfert, validations d'entrée,
  arithmétique de vesting, fonds bloquables, surface d'admin.
- Renforcement des tests `ChronosStream` (cas limites + « zéro poussière »).
- Note : je n'ai **pas pu exécuter** la suite ici (le sandbox bloque le téléchargement
  du compilateur solc). **À lancer en local : `cd contracts && npx hardhat test`.**

## Constats

### ✅ F1 — « Vraiment bloqué » : verrou strict appliqué (résolu)
La landing et l'app annoncent *« impossible d'y toucher avant le jour J. Même toi »* et
*« 🔒 Vraiment bloqué »*. `CerbereSafe.cancel()` (exposé en UI via « Annuler et
récupérer ») permettait de **tout retirer avant la date** — une **promesse non tenue**.
**Décision : verrou strict (a).** `cancel()` a été **retiré du contrat** (plus aucune
sortie anticipée ; seul `reschedule` reste, et il ne peut que *repousser* la date). L'ABI,
l'écran « Gérer le coffre » et les copies sont alignés ; un test vérifie l'absence de
`cancel` dans l'interface. Cerbère est désormais réellement inviolable avant l'échéance —
conforme à la spec serveur (`canCancel() === false`, décisions #5/#7).

> Cohérent avec *Chronos*, qui n'a, lui non plus, **aucune** sortie anticipée (vrai engagement).

### 🟡 F2 — Couverture de tests Chronos légère → renforcée
Ajout de : rejets (montant/token zéro, label >64, périodes >1000), claim avant `startTime`,
démarrage dans le passé, isolation entre utilisateurs/ids, et surtout **« zéro poussière »**
(montant non divisible par les périodes → la dernière tranche balaie le reste, rien ne
reste coincé, `withdrawnAmount == totalAmount`).

### ⚪ F3 — Tokens fee-on-transfer / rebasing non supportés
Documenté dans les contrats. **Sans impact pour l'USDC** (token standard). Ne pas utiliser
d'autres tokens exotiques.

### ⚪ F4 — Lectures non bornées (vues)
`getDeposits` / `getStreams` / `getBalances` bouclent sur tous les dépôts d'un utilisateur.
Appels en *view* (hors-chaîne) → pas de risque de fonds ; coût négligeable aux volumes
visés. À garder en tête à très grand nombre de coffres.

## Avant une ouverture publique
- [ ] **Audit professionnel** des deux contrats.
- [x] Décision F1 figée : **verrou strict** (`cancel()` retiré) + copie alignée.
- [ ] **Sponsoring du gaz** (paymaster) pour que les utilisateurs n'aient que de l'USDC.
- [ ] Considérer les aspects **réglementaires** (garde des fonds, France/UE) — l'aspect
      non-custodial aide, mais à valider.

## Checklist test perso (Base)
- [ ] `cd contracts && npx hardhat test` → tout vert.
- [ ] Déployer sur Base (`--network base`) avec une clé financée (~1-3 € d'ETH).
- [ ] Variables Vercel : `EXPO_PUBLIC_CERBERE_ADDRESS_MAINNET`,
      `EXPO_PUBLIC_CHRONOS_ADDRESS_MAINNET`, `EXPO_PUBLIC_DEFAULT_CHAIN_ID=8453`.
- [ ] Commencer avec **1-5 € d'USDC** réels + quelques centimes d'ETH pour le gaz.
