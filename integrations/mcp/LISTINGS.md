# JoobEscrow MCP : fiches annuaires (prêtes, NON soumises)

Endpoint : `https://api.joobescrow.com/mcp` (streamable HTTP, sans état, lecture seule, sans clé).
Code : `workers/joob-api/src/mcp.js`. Testé en local le 20/12/2026 avec le SDK officiel `@modelcontextprotocol/sdk` 1.32.3.
Prérequis à toute soumission : le Worker est déployé et `https://api.joobescrow.com/mcp` répond en ligne (les annuaires appellent l'URL).

---

## 1. Registre MCP officiel (registry.modelcontextprotocol.io)

Fichier : `integrations/mcp/server.json` (nom `com.joobescrow/escrow`, description = 100 caractères, la limite).

Le nom `com.joobescrow/...` prouve le domaine joobescrow.com. Deux façons, au choix :

- **DNS (recommandé)** : enregistrement TXT à la racine `joobescrow.com` dans Cloudflare : `v=MCPv1; k=ed25519; p=<clé publique base64>`.
- HTTP : écarté, car `https://joobescrow.com/...` répond 308 vers www (vérifié le 20/12) et le registre refuse toute redirection.

Commandes (l'utilisateur garde la clé privée, Claude ne la lit pas) :
```
openssl genpkey -algorithm Ed25519 -out key.pem
mcp-publisher login dns --domain joobescrow.com --private-key-file key.hex
mcp-publisher publish
```

---

## 2. Smithery (smithery.ai)

Ajout par le formulaire « Publish / Add server » en mode URL distante (pas de build, pas de smithery.yaml).

- Server URL : `https://api.joobescrow.com/mcp`
- Name : JoobEscrow
- Qualified name : `joobescrow/escrow`
- Authentication : none
- Homepage : https://www.joobescrow.com
- Repository : https://github.com/Joobescrow/Joobescrow-dapp (dossier workers/joob-api)
- Tags : escrow, bnb-chain, usdt, payments, web3, freelance
- Short description :
  Read-only tools for the JoobEscrow non-custodial escrow on BNB Chain.
- Long description :
  JoobEscrow is a non-custodial escrow on BNB Chain for USDT and USDC. Funds sit in an audited smart contract, never in a team wallet.
  This server lets an AI assistant check the fee grid, read the live status of any escrow, read the on-chain track record of a wallet, and build a pre-filled payment request link for a provider.
  All tools are read-only and need no key and no wallet. The assistant never signs anything: the user locks, accepts, releases and withdraws funds in their own wallet on joobescrow.com.
- Tools :
  - get_fees : fee grid (0% for the client; 5%, 3% or 2% for the provider by deal size), tokens, amount range.
  - get_deal : status, amount, parties and deadline of one escrow, read live from the contract.
  - get_reputation : completed deals, volume, disputes and counterparties of a wallet (paid contracts only).
  - build_payment_link : validated joobescrow.com payment request link (provider, amount, token, category, ref).

---

## 3. Glama (glama.ai/mcp/servers)

Glama indexe à partir du dépôt GitHub public, puis propose l'URL distante.

- Bouton « Add server » : https://github.com/Joobescrow/Joobescrow-dapp
- Remote endpoint : `https://api.joobescrow.com/mcp` (Streamable HTTP, no auth)
- Name : JoobEscrow
- Category : Finance / Blockchain
- Description : même texte que la long description Smithery ci-dessus.
- Fichier optionnel pour revendiquer la fiche ensuite : `glama.json` à la racine du dépôt :
  ```json
  { "$schema": "https://glama.ai/mcp/schemas/server.json", "maintainers": ["Joobescrow"] }
  ```

---

## 4. Section à ajouter dans `frontend/public/agents.md`

À placer juste après « ## Public API (read-only, no key) » :

```
## MCP server (read-only, no key)
AI assistants that support the Model Context Protocol (Claude, ChatGPT, Cursor and others) can connect to JoobEscrow directly.
- URL: https://api.joobescrow.com/mcp (Streamable HTTP, no authentication)
- Tools: get_fees, get_deal, get_reputation, build_payment_link. They return the same data as the public API.
- All tools are read-only. They never move funds and never need a wallet, a seed phrase or a private key.
- Add it as a custom connector or remote MCP server in your assistant with the URL above.
```

## 5. Section à ajouter dans `frontend/public/llms.txt`

À placer juste après « ## Public API (read-only, no key) » :

```
## MCP server (read-only, no key)
- URL: https://api.joobescrow.com/mcp (Streamable HTTP, no authentication)
- Tools: get_fees, get_deal, get_reputation, build_payment_link
- Same data as the public API. Read-only: it never moves funds and never asks for a wallet.
```
