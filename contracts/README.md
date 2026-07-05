# Cerbère — Smart Contracts

Coffre temporel inviolable. Aucun admin. Aucun retrait anticipé. Aucune upgrade.

## Stack
- Solidity 0.8.19
- Hardhat 2.22 + hardhat-toolbox 5
- OpenZeppelin 4.9 (SafeERC20 + ReentrancyGuard)
- Mainnet cible : Base (chainId `8453`)
- Testnet : Ethereum Sepolia (chainId `11155111`)

## Contrats
- **CerbereSafe.sol** : le coffre à somme unique, multi-token. Stockage en mapping `user => depositId => Deposit`. Méthodes : `deposit`, `withdraw`, `withdrawBatch`, `reschedule`, `getDeposits`, `getActiveDeposits`, `getDeposit`, `getBalances`, `getUpcomingUnlocks`, `getDepositCount`. **Aucune fonction privilégiée, aucune annulation.** Un dépôt scellé ne peut sortir qu'au plus tôt à `unlockTimestamp`, par le seul déposant. `reschedule` ne peut QUE repousser la date (jamais l'avancer).
- **ChronosStream.sol** : versement linéaire par tranches (jour/semaine). Méthodes : `createStream`, `claim`, `vestedAmount`, `claimable`, `getStreams`, `getStream`, `getStreamBalances`, `getStreamCount`. **Aucune sortie anticipée** : les fonds ne sortent que via l'échéancier.
- **MockUSDC.sol** : token ERC-20 6 décimales avec faucet public (`mint`) pour les tests. **Testnet uniquement** — jamais déployé sur un mainnet.

Les deux contrats utilisent `SafeERC20` et `ReentrancyGuard`, et un stockage en
mapping (résistant au DoS par gonflement de tableau). Les jetons à prélèvement
(fee-on-transfer) / rebasants **ne sont pas supportés** : le contrat suppose que
le montant reçu est égal au montant envoyé.

## Adresses déployées (Base mainnet, chainId 8453)
- `CerbereSafe` : `0x5794681dfd470A0aF63f5975A6EdBeE322C90465`
- `ChronosStream` : `0xEd91880E286E70177BFa143eb4ed57628cc1704D`
- USDC canonique : `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`

Voir `deployments/base.json`.

## Tests
```bash
cd contracts
npm install
npm test
```
Couvrent : déploiement, dépôt et pull réel des fonds, retrait avant/après
échéance, double retrait, retrait par lot (avec vérification du transfert),
reschedule (extension uniquement), absence de fonction `cancel`, isolation
inter-utilisateurs, bornes (`MAX_LABEL_LENGTH`, `MAX_UNLOCK_DURATION`, montant
max `uint128`), jeton fee-on-transfer rejeté, et tentative de réentrance.

Couverture : `npm run coverage` · gas : `npm run test:gas` · lint : `npm run lint`.

## Configuration de déploiement

1. Copier `.env.example` → `.env` et renseigner :

```
PRIVATE_KEY=0x<clé privée du wallet de déploiement>
# Testnet (Ethereum Sepolia)
SEPOLIA_RPC=https://ethereum-sepolia-rpc.publicnode.com
ETHERSCAN_API_KEY=<clé Etherscan>
# Mainnet (Base)
BASE_RPC=https://mainnet.base.org
BASESCAN_API_KEY=<clé Basescan>
```

Aucun secret n'est hardcodé : les RPC et clés API sont lus depuis
l'environnement (voir `hardhat.config.js`).

2. Approvisionner le wallet de déploiement en ETH Sepolia (testnet) ou en ETH
   sur Base (mainnet, frais ~quelques centimes).

## Déploiement

```bash
# Testnet — déploie MockUSDC (faucet public) + CerbereSafe + ChronosStream
npm run deploy:testnet      # hardhat run scripts/deploy.js --network sepolia

# Mainnet — utilise le vrai USDC, déploie CerbereSafe + ChronosStream
npm run deploy:mainnet      # hardhat run scripts/deploy.js --network base
```

Le script :
1. Sur **testnet uniquement**, déploie **MockUSDC** (faucet public, pas de mint au déploiement).
2. Refuse de déployer sur une chaîne mainnet sans USDC canonique connu (garde-fou anti-MockUSDC).
3. Déploie **CerbereSafe** et **ChronosStream** (multi-token, le token est précisé par dépôt/stream).
4. Écrit `deployments/<network>.json` avec les adresses et affiche les variables d'environnement à reporter dans le frontend.

## Vérification

```bash
# Testnet (Etherscan / Ethereum Sepolia)
npm run verify:sepolia <ADRESSE_CONTRAT>

# Mainnet (Basescan / Base)
npm run verify:mainnet <ADRESSE_CONTRAT>
```

`CerbereSafe` et `ChronosStream` ont un constructeur sans argument (pas
d'arguments de vérification à passer).

## Modèle de menace

| Vecteur | Conséquence | Protection |
|---|---|---|
| Compromission backend / frontend | ⚠️ phishing UI possible | clés privées restent chez l'utilisateur, contrat immuable |
| Compromission RPC | lecture corrompue | l'utilisateur peut vérifier sur Basescan |
| Compromission clé déployeur | impacte uniquement le déploiement initial | en mainnet le token est l'USDC canonique (non mintable) ; le garde-fou du script empêche tout déploiement de MockUSDC sur mainnet |
| Bug Solidity | gel des fonds | tests unitaires + audit externe avant mainnet |
| Compromission wallet utilisateur | perte de cet utilisateur uniquement | hors scope (responsabilité de l'utilisateur) |

**Aucun acteur — ni l'opérateur du frontend, ni le déployeur, ni un attaquant
root sur le serveur — ne peut débloquer des fonds avant `unlockTimestamp`
(Cerbère) ou hors échéancier (Chronos). Il n'existe aucune fonction
d'annulation : le seul ajustement possible est de repousser la date de
déblocage.**
