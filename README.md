# Cerbère & Chronos

Coffres temporels inviolables sur Base. Deux usages d'une même brique de
verrouillage temporel, sans admin, sans backdoor, sans mise à jour possible :

- **Cerbère** — un coffre à somme unique : tu déposes des USDC avec une date
  d'ouverture, et personne (pas même nous) ne peut les sortir avant l'échéance.
- **Chronos** — la même techno en **flux programmé** : tu déposes une somme
  (ex. ton salaire) qui se redébloque progressivement, par jour ou par semaine,
  pour la lisser dans le temps.

## Architecture

```
contracts/   Solidity (Hardhat) — CerbereSafe.sol, ChronosStream.sol, MockUSDC.sol
frontend/    Expo / React Native Web (viem + WalletConnect) — déployé sur Vercel
```

Le frontend est une app web statique : pas de backend. Toute la logique vit
on-chain ; l'app lit la blockchain et signe les transactions via le wallet.

### Contrats

| Contrat | Rôle | Garanties |
|---|---|---|
| `CerbereSafe` | Verrou à somme unique multi-token | Retrait impossible avant `unlockTimestamp`, par le seul déposant ; **verrou strict, aucune annulation ni sortie anticipée** ; `reschedule` ne peut QUE repousser la date (jamais l'avancer) ; retrait par lot |
| `ChronosStream` | Versement linéaire par tranches (jour/semaine) | `claim()` de la part acquise ; **aucune sortie anticipée** (engagement réel) |
| `MockUSDC` | USDC de test (6 décimales) + faucet | Testnet uniquement |

Les deux contrats utilisent `SafeERC20`, des `ReentrancyGuard`, et un stockage
en mapping (résistant au DoS par gonflement de tableau). Les jetons à
prélèvement (fee-on-transfer) ne sont pas supportés.

## Réseaux supportés (V1)

L'app détecte automatiquement le réseau du wallet et bascule sa configuration :

- **Base** (`8453`) — vrai USDC `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`, pas de faucet.
- **Ethereum Sepolia** (`11155111`) — MockUSDC + faucet de test.

Contrats déployés sur Base (mainnet) :

- `CerbereSafe` : `0x5794681dfd470A0aF63f5975A6EdBeE322C90465`
- `ChronosStream` : `0xEd91880E286E70177BFa143eb4ed57628cc1704D`

## Déploiement des contrats

```bash
cd contracts
npm install
cp .env.example .env   # PRIVATE_KEY, BASE_RPC, SEPOLIA_RPC, BASESCAN_API_KEY, ETHERSCAN_API_KEY…

# Testnet (déploie MockUSDC + les deux contrats)
npm run deploy:sepolia

# Mainnet (utilise le vrai USDC, déploie les deux contrats)
npm run deploy:mainnet
```

Le script affiche les variables d'environnement à reporter dans le frontend et
sauvegarde les adresses dans `contracts/deployments/<network>.json`.

Tests : `npm test` · couverture : `npm run coverage` · gas : `npm run test:gas`.

## Déploiement du frontend sur Vercel

1. **New Project** → importer ce dépôt.
2. **Root Directory** : laisser la **racine du dépôt** (par défaut). Le
   `vercel.json` racine s'occupe de builder le sous-dossier `frontend/`
   (`cd frontend && yarn install` → `expo export --platform web` → sortie
   `frontend/dist/`). *(Alternative : régler Root Directory sur `frontend`, le
   `frontend/vercel.json` prendra alors le relais.)*
3. Renseigner les variables d'environnement (voir `frontend/.env.example`) :

   ```
   EXPO_PUBLIC_WC_PROJECT_ID=…
   EXPO_PUBLIC_DEFAULT_CHAIN_ID=11155111    # ou 8453 pour viser le mainnet Base par défaut
   EXPO_PUBLIC_CERBERE_ADDRESS_MAINNET=…
   EXPO_PUBLIC_CHRONOS_ADDRESS_MAINNET=…
   EXPO_PUBLIC_CERBERE_ADDRESS_TESTNET=…
   EXPO_PUBLIC_CHRONOS_ADDRESS_TESTNET=…
   EXPO_PUBLIC_USDC_ADDRESS_TESTNET=…
   ```

5. Deploy. (Les variables `EXPO_PUBLIC_*` sont injectées au build : un changement
   nécessite un redeploy.)

### Dev local

```bash
cd frontend
yarn install
cp .env.example .env   # remplir les adresses
yarn web
```

## ⚠️ Avant le mainnet

Les contrats gèrent de vrais fonds et sont **immuables** : un bug est définitif.
Avant d'exposer le mainnet à des utilisateurs réels :

- [ ] Audit de sécurité externe (les contrats n'ont pas été audités).
- [ ] Couverture de tests > 90 % et revue du modèle de menace.
- [ ] Vérification des contrats sur Basescan (`npm run verify:mainnet`).

## Licence

MIT © 2026 Cerbère & Chronos
