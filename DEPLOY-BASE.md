# Tester avec du vrai argent sur Base — runbook

> Objectif : déployer les contrats sur **Base** (L2 de Coinbase, gaz à quelques
> centimes) et brancher le site dessus, pour tester avec **1-5 € réels**.
> Portée : toi, petits montants. Garde ce fichier sous la main, fais-le dans l'ordre.

## ⚠️ Avant de commencer
- Les contrats sont **immuables** : une fois déployés, on ne peut plus les corriger.
- **Décision F1** (voir `SECURITY-REVIEW.md`) : Cerbère a un bouton « Annuler et
  récupérer » qui contredit « vraiment bloqué ». À trancher **avant** ce déploiement
  (verrou strict, ou texte honnête). Dis-le moi et je l'applique en 2 min.
- Ne partage **jamais** ta clé privée. Elle ne va que dans `contracts/.env` (gitignoré).

## Étape 0 — Te procurer des fonds sur Base
1. Sur **Coinbase**, achète un peu d'**USDC** (ex. 10 €) et garde ~3-5 € d'**ETH**.
2. Retire-les **sur le réseau Base** (Coinbase propose Base directement) vers l'adresse
   de ton wallet déployeur.
   - L'**ETH** sert à payer le gaz (déploiement + transactions).
   - L'**USDC** sert à tester les coffres/flux.

## Étape 1 — Configurer la clé du déployeur
```bash
cd contracts
cp .env.example .env
# Édite .env :
#   PRIVATE_KEY=0x...            # la clé du wallet financé ci-dessus
#   BASESCAN_API_KEY=...         # https://basescan.org/myapikey (gratuit, pour la vérif)
```

## Étape 2 — Tests verts (sécurité)
```bash
npm ci
npx hardhat test          # doit afficher "24 passing" (déjà vert en CI)
```

## Étape 3 — Déployer sur Base
```bash
npm run deploy:mainnet    # = hardhat run scripts/deploy.js --network base
```
Le script utilise le **vrai USDC** de Base, déploie `CerbereSafe` + `ChronosStream`,
sauvegarde `deployments/base.json`, puis **imprime** les adresses, les variables
frontend et les commandes de vérification. Coût : ~1-3 € de gaz, une fois.

## Étape 4 — Vérifier sur Basescan (optionnel mais recommandé)
Copie-colle les commandes imprimées par le script, ex. :
```bash
npx hardhat verify --network base 0xADRESSE_CERBERE
npx hardhat verify --network base 0xADRESSE_CHRONOS
```

## Étape 5 — Brancher le site (Vercel)
Dans le projet Vercel du frontend → **Settings → Environment Variables**, ajoute :

| Variable | Valeur |
|---|---|
| `EXPO_PUBLIC_CERBERE_ADDRESS_MAINNET` | adresse `CerbereSafe` déployée |
| `EXPO_PUBLIC_CHRONOS_ADDRESS_MAINNET` | adresse `ChronosStream` déployée |
| `EXPO_PUBLIC_DEFAULT_CHAIN_ID` | `8453` |

Puis **redeploy** le projet. (Optionnel : `EXPO_PUBLIC_RPC_URL_MAINNET` avec un RPC
dédié type Alchemy/Coinbase si le RPC public rame.)

## Étape 6 — Tester en vrai
1. Ouvre le site → connecte-toi (Google/email, wallet Privy).
2. Tu es maintenant sur **Base** (plus de mode test). Le faucet « 1 000 € de test »
   disparaît — normal, c'est du vrai.
3. Assure-toi d'avoir **quelques centimes d'ETH sur Base** dans ton wallet (pour le gaz).
4. Scelle un coffre de **1-5 € d'USDC**. Vérifie le scellement, l'attente, l'ouverture.

## Revenir au mode test
Repasse `EXPO_PUBLIC_DEFAULT_CHAIN_ID=11155111` (ou retire les vars MAINNET) et redeploy.

---
**Ce que je ne peux pas faire pour toi** : exécuter le déploiement (il faut ta clé
privée financée — je n'y touche pas) ni cliquer dans Vercel. Mais tout est prêt :
le script imprime tout, et je peux t'aider à chaque étape si ça coince.
