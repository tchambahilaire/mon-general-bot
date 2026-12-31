# 🤖 Mon General Bot

[![Node.js](https://img.shields.io/badge/Node.js-%3E=20.0.0-green?logo=node.js&logoColor=white)](https://nodejs.org/)
[![WhatsApp](https://img.shields.io/badge/WhatsApp-Baileys-25D366?logo=whatsapp&logoColor=white)](https://github.com/WhiskeySockets/Baileys)
[![License](https://img.shields.io/badge/License-MIT-blue)]()

Bot WhatsApp généraliste construit avec **Baileys** et **Node.js** : connexion par QR code ou code d'appairage via une interface web protégée, commandes modulaires, assistant IA (Groq), outils médias, extraction des messages **à vue unique**, modération de groupe et persistance locale ou cloud.

## Sommaire

- [Fonctionnalités](#-fonctionnalités)
- [Prérequis](#-prérequis)
- [Installation et premier démarrage](#-installation-et-premier-démarrage)
- [Configuration](#-configuration)
- [Sécurité](#-sécurité)
- [Commandes](#-commandes)
- [Extraction des messages à vue unique](#-extraction-des-messages-à-vue-unique)
- [Structure du projet](#-structure-du-projet)
- [Déploiement](#-déploiement)
- [Développement et tests](#-développement-et-tests)
- [Dépannage](#-dépannage)
- [Documentation complémentaire](#-documentation-complémentaire)

## ✨ Fonctionnalités

- **Connexion WhatsApp** : QR code et pairing code depuis l'interface web, session persistante (`session/`, `SESSION_DATA` pour Render)
- **Interface web verrouillée** : `/login`, cookie signé `HttpOnly`, anti-brute-force, filtrage IP optionnel et WebSocket protégé
- **Commandes modulaires** : chargement automatique de chaque fichier dans `commands/` (alias supportés)
- **IA (Groq)** : chat avec mémoire, réponses automatiques en DM/groupe, résumé, traduction, transcription vocale, génération d'images, messages vocaux TTS, réponse vocale aux appels manqués
- **Médias** : YouTube, TikTok, Instagram, Facebook, Spotify, photo de profil, stickers, conversions image/audio, effets audio, statuts
- **Messages à vue unique** : extraction via `!vv` / `!extract` ou incognito par réaction/réponse du propriétaire, avec fallback sur le cache du message complet et re-upload média si le lien expire
- **Modération de groupe** : bienvenue/au revoir, antilink, antibad, antidelete, avertissements, gestion des membres, mentions
- **Automatismes** : consultation et réaction aux statuts, répondant IA aux appels manqués, anti-spam (cooldown + rate-limit)
- **Administration** : mode public/privé, activation/désactivation de commandes, utilisateurs premium, statistiques SQLite, diffusion, gestion de session
- **Hébergement flexible** : local, VPS avec PM2, Docker / Docker Compose, Render

## ✅ Prérequis

- **Node.js >= 20**
- **FFmpeg** (conversion audio/vidéo/stickers ; fourni par `ffmpeg-static` mais `ffmpeg` système recommandé)
- **Python 3 + yt-dlp** (téléchargements YouTube via `!play` / `!video`)
- Une clé API **Groq** : [console.groq.com](https://console.groq.com/) (uniquement pour les fonctions IA)

## 🚀 Installation et premier démarrage

```bash
git clone <url-du-depot> mon-general-bot
cd mon-general-bot
npm install
cp .env.example .env
```

Édite `.env` et renseigne au minimum :

```env
BOT_NAME=Mon General Bot
BOT_PREFIX=!
BOT_MODE=private

# Propriétaire WhatsApp (format international, sans +)
OWNER_NUMBER=237XXXXXXXXX
OWNER_IDS=

# Obligatoire (>= 12 caractères) pour déverrouiller l'interface web
WEB_PASSWORD=un-mot-de-passe-long-et-unique

# IA (optionnel)
GROQ_API_KEY=

# Sécurité
ENABLE_DANGEROUS_COMMANDS=false
COMMAND_COOLDOWN_MS=2500
RATE_LIMIT_WINDOW_MS=10000
RATE_LIMIT_MAX=8

PORT=10000
```

Générer un mot de passe solide :

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

Démarrer le bot :

```bash
npm start          # production
npm run dev        # développement (nodemon)
```

Ouvre ensuite `http://localhost:10000/` : tu es redirigé vers `/login`. Après authentification :

| Route | Rôle |
|---|---|
| `/` | Accueil |
| `/qr` | QR code à scanner depuis WhatsApp |
| `/pair` | Appairage par code |
| `/code` | API de pairing utilisée par l'interface |
| `/dashboard` | État du bot |
| `/health` | Healthcheck public (aucune donnée sensible) |
| `/logout` | Déconnexion de l'interface web |

## ⚙️ Configuration

Toutes les variables se trouvent dans `.env` (modèle complet : `.env.example`).

### Identité et comportement

| Variable | Défaut | Description |
|---|---|---|
| `BOT_NAME` | `Mon General Bot` | Nom affiché du bot |
| `BOT_PREFIX` | `!` | Préfixe des commandes |
| `BOT_MODE` | `public` | Mode affiché (`public` / `private`, modifiable via `!mode`) ; les deux modes autorisent l'usage des commandes |
| `GROQ_API_KEY` | — | Clé API Groq pour l'IA |
| `OWNER_NUMBER` | — | Numéro du propriétaire (international, sans `+`) |
| `OWNER_IDS` | — | JIDs/LIDs owner supplémentaires (séparés par virgules) |
| `ALLOWED_CHATS` | — | Restreint WhatsApp à certains chats (ex. `237XXXXXXXXX@s.whatsapp.net`) |

### Sécurité web

| Variable | Défaut | Description |
|---|---|---|
| `WEB_PASSWORD` | — | **Obligatoire**, >= 12 caractères : protège `/`, `/qr`, `/pair`, `/code`, `/dashboard` et le WebSocket. Sans lui, l'interface est bloquée (fail-closed) |
| `WEB_SESSION_SECRET` | `WEB_PASSWORD` | Secret de signature du cookie |
| `ALLOWED_IPS` | — | IPs ou CIDR IPv4 autorisés à accéder à l'interface web (ex. `82.64.1.2,192.168.1.0/24`) |
| `TRUST_PROXY` | `false` | `true` derrière un reverse proxy / Render pour lire `X-Forwarded-For` |
| `FORCE_SECURE_COOKIES` | `false` | Force l'attribut `Secure` sur le cookie |
| `ENABLE_DANGEROUS_COMMANDS` | `false` | Active `!c`, `!py`, `!git`, `!push` (commandes système) |

### Anti-spam et déploiement

| Variable | Défaut | Description |
|---|---|---|
| `COMMAND_COOLDOWN_MS` | `2500` | Délai minimum entre deux commandes d'un même utilisateur |
| `RATE_LIMIT_WINDOW_MS` | `10000` | Fenêtre du rate-limit |
| `RATE_LIMIT_MAX` | `8` | Nombre maximal de commandes par fenêtre |
| `PORT` | `10000` | Port du serveur Express |
| `RENDER_URL` | — | URL publique utilisée par le keep-alive (self-ping toutes les 5 min) |
| `RENDER_API_KEY` / `RENDER_SERVICE_ID` | — | Sauvegarde automatique de `SESSION_DATA` sur Render |
| `SESSION_DATA` | — | Session WhatsApp encodée en base64 (persistance cloud) |

## 🔐 Sécurité

- **Ne place jamais de secret dans le code** : tout passe par `.env` (fichier ignoré par Git).
- **Interface web fail-closed** : `/`, `/qr`, `/pair`, `/code`, `/dashboard` et le WebSocket exigent un cookie authentifié via `/login` avec `WEB_PASSWORD` (`HttpOnly`, `SameSite=Strict`, signature HMAC, 12 h de validité, 5 échecs max / 15 min). Sans `WEB_PASSWORD` valide, personne ne peut appairer un autre WhatsApp.
- **Accès WhatsApp** : les commandes sont utilisables dans tous les modes (`public` comme `private`) ; `ALLOWED_CHATS` permet d'ignorer complètement tous les autres chats, et les commandes `adminOnly` restent réservées au propriétaire.
- **Commandes système désactivées par défaut** : `!c`, `!py`, `!git`, `!push` ne s'activent qu'avec `ENABLE_DANGEROUS_COMMANDS=true`.
- **Anti-spam** : cooldown par commande et rate-limit par utilisateur (non appliqués au propriétaire).
- Seul `/health` reste public pour les healthchecks Render/Docker ; il n'expose aucune donnée sensible.

## 🧭 Commandes

> Préfixe par défaut : `!` (modifiable via `BOT_PREFIX`). La liste complète est disponible avec `!help` / `!menu`.

### Général

| Commande | Description |
|---|---|
| `!help`, `!menu` | Menu des commandes |
| `!about`, `!info` | Informations sur le bot |
| `!ping` | Latence, uptime et RAM |
| `!runtime` (`!uptime`) | Temps de fonctionnement |
| `!owner` | Contact du propriétaire |
| `!afk` | Marquer son statut AFK |

### IA et utilitaires

| Commande | Description |
|---|---|
| `!ai`, `!llama` | Discuter avec l'IA (avec mémoire) |
| `!aichat` | Activer/désactiver le chat IA automatique |
| `!aisay` | Réponse de l'IA en message vocal |
| `!resume` (`!summary`, `!summarize`) | Résumer un texte |
| `!translate <lang>` | Traduire un texte ou un message cité |
| `!transcript`, `!transcribe` | Transcrire une note vocale en texte |
| `!imagine` | Générer une image par IA |
| `!say` | Convertir du texte en message vocal |

### Médias et téléchargements

| Commande | Description |
|---|---|
| `!play` | Musique YouTube |
| `!video` | Vidéo YouTube |
| `!dl` | Téléchargement auto TikTok / Instagram / Facebook |
| `!tiktok`, `!ig`, `!fb` | Téléchargeurs dédiés (alias de `!dl`) |
| `!spotify` (`!sp`, `!spdl`) | Musique Spotify |
| `!statusdown`, `!statusall` | Téléchargement / infos des statuts |
| `!pp` | Photo de profil en haute résolution |
| `!sticker`, `!toimg`, `!tomp3` | Création de sticker et conversions |
| `!audio`, `!chipmunks` | Effets audio |
| `!vv`, `!extract` | **Extraction d'un média à vue unique** (voir section dédiée) |

### Groupe et modération

| Commande | Description |
|---|---|
| `!welcome` | Messages de bienvenue / au revoir |
| `!antilink` | Suppression automatique des liens de groupes |
| `!antibad` | Filtre de gros mots |
| `!antidelete` | Récupération des messages supprimés |
| `!warn`, `!resetwarn` | Avertissements (3 warns = exclusion) |
| `!ban`, `!unban` | Bannissement des commandes |
| `!group` | Ouvrir / fermer le groupe |
| `!add`, `!kick`, `!promote`, `!demote` | Gestion des membres |
| `!tagall`, `!hidetag` | Mentionner tous les membres |
| `!delete` | Supprimer un message |

### Mini-jeux

`!coinflip`, `!guess`, `!motgame`, `!av`, `!listgame`

### Propriétaire / administration

| Commande | Description |
|---|---|
| `!admin` | Menu admin |
| `!mode` | Basculer `public` / `private` |
| `!settings` | Paramètres courants du bot |
| `!enable`, `!disable` | Activer / désactiver une commande |
| `!addprem`, `!delprem`, `!listprem` | Gestion des utilisateurs premium |
| `!broadcast` (`!bc`) | Diffuser un message |
| `!stats` | Statistiques d'utilisation (SQLite) |
| `!session` | Afficher la session encodée (Render) |
| `!logout` | Effacer la session et redémarrer |

> Les commandes `!c`, `!py`, `!git`, `!push` sont réservées au propriétaire et désactivées par défaut.

## 🔓 Extraction des messages à vue unique

Le bot prend en charge les photos, vidéos, notes vocales et documents WhatsApp « à vue unique » (`viewOnceMessage`, `viewOnceMessageV2`, `viewOnceMessageV2Extension`, messages éphémères et flag `viewOnce`).

**Méthodes disponibles :**

1. **Commande** : réponds au message à vue unique avec `!vv` ou `!extract` → le média est renvoyé dans le chat.
2. **Incognito (propriétaire uniquement)** : réagis au message ou réponds-lui avec `.` ou un emoji → le média est envoyé dans la conversation privée du bot, avec un 🔓 en retour discret dans le chat d'origine.

**Fiabilité :** la logique est centralisée dans `src/lib/viewOnce.js`. Le message complet est mis en cache dès réception (`messageCache`, `antideletePool`), car WhatsApp remplace souvent le message cité par un stub sans `mediaKey`. Si le lien média a expiré, un re-upload est tenté via `sock.updateMediaMessage`.

> ⚠️ **Limite WhatsApp** : le média ne peut être déchiffré que si le bot était connecté au moment de la réception. Un message arrivé pendant que le bot était hors ligne ne contient pas la clé de déchiffrement.

## 📂 Structure du projet

```text
mon-general-bot/
├── index.js                 # Point d'entrée principal : Express + Baileys + traitement des messages
├── auth.js                  # Authentification web (/login, cookie signé, filtrage IP)
├── pair.js                  # API de pairing code
├── bot.js                   # Entrée alternative simplifiée (legacy)
├── backup.sh                # Sauvegarde / restauration des fichiers privés
├── commands/                # Commandes modulaires (chargement automatique)
├── src/
│   ├── handlers/            # Handlers (onceView, autoReaction, autoResponse)
│   ├── lib/                 # Utilitaires (viewOnce, audioHelper, redis)
│   └── services/            # Services (ai)
├── database.js              # SQLite (utilisateurs, compteurs de commandes)
├── logger.js                # Journalisation
├── index.html / qr.html / pair.html  # Pages web
├── settings.json            # Paramètres persistants du bot (généré)
├── Dockerfile               # Image Docker
├── docker-compose.yml       # Déploiement Docker Compose
├── render.yaml              # Configuration Render
├── test-viewonce.js         # Tests hors ligne de l'extraction view-once
├── .github/workflows/ci.yml # Vérification syntaxique en CI
└── package.json
```

## 🌐 Déploiement

Guide détaillé : **[DEPLOY.md](DEPLOY.md)**

### VPS / local

```bash
npm install && npm start
```

### PM2

```bash
npm run start:pm2
npm run restart:pm2
npm run stop:pm2
```

### Docker

```bash
docker build -t mon-general-bot .
docker run -d --name mon-general-bot -p 10000:10000 --env-file .env \
  -v "$(pwd)/session:/app/session" \
  -v "$(pwd)/bot.db:/app/bot.db" \
  -v "$(pwd)/settings.json:/app/settings.json" \
  mon-general-bot
```

### Docker Compose

```bash
npm run docker:up     # démarrer
npm run docker:down   # arrêter
```

### Render

- `render.yaml` est fourni (start command : `node index.js`).
- Configure les variables d'environnement dans le dashboard Render (dont `WEB_PASSWORD`, `OWNER_NUMBER`, `RENDER_URL`).
- Pour la persistance de la session : `RENDER_API_KEY` permet au bot de synchroniser `SESSION_DATA` automatiquement.

### Sauvegarde des données privées

```bash
./backup.sh                                              # crée backups/backup-YYYYMMDD-HHMMSS.tar.gz
./backup.sh restore backups/backup-YYYYMMDD-HHMMSS.tar.gz
```

Archive `.env`, `session/`, `bot.db`, `settings.json` et les fichiers d'authentification (ignorés par Git).

## 🛠️ Développement et tests

Ajouter une commande : déposer un fichier `commands/<nom>.js` exportant `name`, `description` et `run`.

```js
module.exports = {
    name: 'hello',
    description: 'Répond hello',
    run: async ({ sock, msg }) => {
        await sock.sendMessage(msg.key.remoteJid, { text: 'Hello 👋' });
    },
};
```

Le handler `run` reçoit : `sock`, `msg`, `args`, `commands`, `replyWithTag`, les ensembles d'état (`antilinkGroups`, `antideleteGroups`, `bannedUsers`, `premiumUsers`, …), `saveSettings`, `messageCache` et `antideletePool`.

Vérifications :

```bash
npm run check         # contrôle syntaxique des fichiers principaux et des commandes
node test-viewonce.js # tests hors ligne de l'extraction view-once
```

## ❗ Dépannage

| Symptôme | Solution |
|---|---|
| Interface web bloquée / `/qr` inaccessible | Vérifier `WEB_PASSWORD` (>= 12 caractères) et `ALLOWED_IPS` dans `.env` |
| `Connexion fermée: 405` (`client_too_old`) | Version WhatsApp Web trop vieille : le bot bascule sur `2.3000.1060740457` ; forcer si besoin `WA_WEB_VERSION=2,3000,1060740457` dans `.env` |
| Le bot ne se connecte pas | Supprimer `session/`, redémarrer et refaire le pairing |
| QR code invisible | Consulter les logs et ouvrir `/qr` après `/login` |
| Commandes owner refusées | Vérifier `OWNER_NUMBER` (format international sans `+`) et `OWNER_IDS` |
| Extraction view-once : « clé manquante » | Le bot devait être en ligne à la réception ; sinon relancer avec `!logout` puis rescanner le QR |
| Commandes IA inopérantes | Vérifier `GROQ_API_KEY` |
| `!play` / `!video` inopérants | Vérifier `ffmpeg`, `python3` et `yt-dlp` |
| Port déjà utilisé | Modifier `PORT` dans `.env` |

## 📜 Licence

MIT

## 🙏 Crédits

- [Baileys](https://github.com/WhiskeySockets/Baileys) — protocole WhatsApp Web multi-device
- [Groq](https://groq.com/) — inférence IA
- Contributeurs et auteurs des commandes du projet

## 📚 Documentation complémentaire

- [DEPLOY.md](DEPLOY.md) — déploiement détaillé (VPS, Docker, Render)
- [QUICKSTART.md](QUICKSTART.md) — démarrage rapide
- [KEEP_ALIVE.md](KEEP_ALIVE.md) — maintien en ligne sur Render
# Telegram-bot
