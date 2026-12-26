# 🤖 Mon General Bot

[![Node.js](https://img.shields.io/badge/Node.js-%3E=20.0.0-green?logo=node.js&logoColor=white)](https://nodejs.org/)
[![WhatsApp](https://img.shields.io/badge/WhatsApp-Bot-25D366?logo=whatsapp&logoColor=white)]()
[![License](https://img.shields.io/badge/License-MIT-blue)]()

**Mon General Bot** est un bot WhatsApp généraliste, modulaire et personnalisable basé sur [Baileys](https://github.com/WhiskeySockets/Baileys).  
Il inclut un pairing web (QR / code), des commandes modulaires, de l’IA (Groq), des outils médias, des fonctions d’administration de groupe et un système de persistance.

## ✨ Fonctionnalités

- **Connexion WhatsApp** : QR code + pairing code via interface web
- **Commandes modulaires** : chargement automatique depuis `commands/`
- **IA** : chat IA, résumé, traduction, transcription, génération d’images, TTS IA (selon commandes/config)
- **Médias & téléchargements** : YouTube (`play`/`video`), TikTok/Instagram/Facebook (`dl`, `tiktok`, `ig`, `fb`), stickers, conversion média, extraction view-once
- **Groupe/Admin** : welcome/goodbye, antilink, antibad, antidelete, warn/ban, promote/demote/kick/add/tagall/hidetag, paramètres de groupe
- **Utilitaires** : AFK, runtime, ping, infos, gestion de session, mode public/privé
- **Owner / gestion bot** : stats, broadcast, enable/disable de commandes, premium, logout, paramètres
- **Sécurité** : commandes sensibles désactivées par défaut, cooldown/anti-spam, vérification owner
- **Déploiement flexible** : local, VPS, PM2, Docker, Docker Compose, Render
- **Persistance** : session WhatsApp (`session/` / `SESSION_DATA`), base SQLite (`bot.db`), paramètres (`settings.json`)

## ✅ Prérequis

- **Node.js** >= 20
- **FFmpeg** (audio/vidéo/stickers)
- **Python 3** + **yt-dlp** (pour certaines commandes média comme `!play` / `!video`)
- Une clé **Groq** (optionnelle, seulement pour les fonctions IA)

## 🚀 Installation (local)

```bash
git clone <your-repo-url> mon-general-bot
cd mon-general-bot
npm install
```

Créer le fichier `.env` (à partir de `.env.example`) :

```env
BOT_NAME=Mon General Bot
BOT_PREFIX=!
BOT_MODE=public

# IA (optionnel)
GROQ_API_KEY=

# Propriétaire (recommandé pour les commandes admin/owner)
OWNER_NUMBER=237XXXXXXXXX
OWNER_IDS=

# Sécurité
ENABLE_DANGEROUS_COMMANDS=false
COMMAND_COOLDOWN_MS=2500
RATE_LIMIT_WINDOW_MS=10000
RATE_LIMIT_MAX=8

# Serveur
PORT=10000
```

Lancer le bot :

```bash
npm start
# ou en développement
npm run dev
```

Puis ouvrir :
- `http://localhost:10000/` (accueil)
- `http://localhost:10000/qr` (QR code)
- `http://localhost:10000/pair` (pairing code)
- `http://localhost:10000/health` (healthcheck)

## ⚙️ Configuration

### Variables d’environnement principales

| Variable | Description |
|---|---|
| `BOT_NAME` | Nom affiché du bot |
| `BOT_PREFIX` | Préfixe des commandes (ex: `!`) |
| `BOT_MODE` | Mode du bot (`public` ou `private`) |
| `GROQ_API_KEY` | Clé API Groq (IA) |
| `OWNER_NUMBER` | Numéro owner (format international sans `+`) |
| `OWNER_IDS` | IDs/LIDs owner supplémentaires (optionnel, séparés par virgules) |
| `ENABLE_DANGEROUS_COMMANDS` | Active les commandes système (`!c`, `!py`, `!git`, `!push`) si `true` |
| `COMMAND_COOLDOWN_MS` | Délai minimum entre commandes (anti-spam) |
| `RATE_LIMIT_WINDOW_MS` | Fenêtre de rate-limit |
| `RATE_LIMIT_MAX` | Nombre max de commandes par fenêtre |
| `PORT` | Port du serveur web |
| `RENDER_URL` | URL publique (keep-alive/ping) |
| `RENDER_API_KEY` | Clé API Render (persistance session) |
| `RENDER_SERVICE_ID` | ID du service Render (généralement fourni par Render) |
| `SESSION_DATA` | Session WhatsApp encodée en base64 (cloud) |

### Sécurité (important)

- **Ne mets jamais tes infos sensibles dans le code** (`.env` uniquement).
- Les commandes sensibles sont désactivées par défaut :
  - `!c`, `!py`, `!git`, `!push`
  - Active-les seulement si nécessaire avec `ENABLE_DANGEROUS_COMMANDS=true`
- Les commandes `adminOnly` / owner sont réservées au propriétaire configuré via `.env`.
- Le bot applique un **cooldown** et un **rate-limit** pour limiter le spam.

## 🧭 Commandes (aperçu)

> Le préfixe par défaut est `!` (modifiable via `BOT_PREFIX`)

### Général
- `!help` / `!menu` — afficher le menu
- `!about` / `!info` — infos du bot
- `!ping` — latence / uptime / RAM
- `!runtime` — temps d’exécution
- `!owner` — contact owner

### IA / Utilitaires
- `!ai` / `!llama` — discuter avec l’IA
- `!aichat` — activer/désactiver le chat IA automatique (DM/groupe)
- `!aisay` — réponse IA en vocal
- `!translate`, `!transcript`, `!transcribe`, `!resume`, `!imagine`
- `!say` — texte en audio

### Médias / Téléchargements
- `!play` / `!video` — télécharger depuis YouTube
- `!dl` — téléchargement auto (TikTok / Instagram / Facebook)
- `!tiktok`, `!ig`, `!fb`, `!spotify` — téléchargeurs dédiés (selon disponibilité)
- `!sticker` / `!toimg` / `!tomp3` — conversion média
- `!pp` — photo de profil
- `!audio`, `!chipmunks` — effets audio
- `!vv` / `!extract` — extraction média view-once
- `!statusdown` / `!statusall` — outils statuts

### Groupe / Modération
- `!welcome` — config message de bienvenue/au revoir
- `!antilink`, `!antibad`, `!antidelete` — protections de groupe
- `!warn`, `!resetwarn` — avertissements
- `!ban`, `!unban` — bannissement (commandes)
- `!group` — ouvrir/fermer le groupe
- `!add`, `!kick`, `!promote`, `!demote` — gestion membres
- `!tagall`, `!hidetag` — mentions de groupe
- `!delete` — suppression de message
- `!afk` — statut AFK

### Owner / Bot
- `!admin` — menu admin
- `!mode` — public/privé
- `!settings` — paramètres du bot
- `!enable` / `!disable` — activer/désactiver une commande
- `!addprem` / `!delprem` / `!listprem` — gestion premium
- `!broadcast` — diffusion de message
- `!stats` — statistiques (SQLite)
- `!session` — infos session
- `!logout` — déconnexion

> La liste exacte peut évoluer selon les fichiers présents dans `commands/`.

## 📂 Structure du projet

```text
mon-general-bot/
├── index.js              # Point d'entrée principal (Express + WhatsApp + routing)
├── pair.js               # Pairing code (web)
├── bot.js                # Entrée legacy/simple (alternative)
├── commands/             # Commandes modulaires (auto-load)
├── src/
│   ├── handlers/         # Handlers legacy
│   ├── services/         # Services
│   └── lib/              # Utilitaires
├── database.js           # SQLite (users, stats, paramètres groupe)
├── logger.js             # Logs
├── settings.json         # Paramètres persistants du bot
├── index.html            # Page d'accueil
├── qr.html               # Page QR
├── pair.html             # Page pairing
├── Dockerfile            # Image Docker
├── docker-compose.yml    # Déploiement Docker Compose
├── .github/workflows/    # CI (syntax check)
├── DEPLOY.md             # Guide de déploiement
├── render.yaml           # Config Render
└── package.json
```

## 🌐 Déploiement

Voir le guide détaillé : **[DEPLOY.md](DEPLOY.md)**

### Démarrage rapide (VPS)
```bash
npm install
npm start
```

### PM2 (VPS)
```bash
npm run start:pm2
npm run stop:pm2
npm run restart:pm2
```

### Docker
```bash
docker build -t mon-general-bot .
docker run -d --name mon-general-bot -p 10000:10000 --env-file .env \
  -v $(pwd)/session:/app/session \
  -v $(pwd)/bot.db:/app/bot.db \
  -v $(pwd)/settings.json:/app/settings.json \
  mon-general-bot
```

### Docker Compose
```bash
npm run docker:up
# arrêt
npm run docker:down
```

### Render
- `render.yaml` est inclus
- Start command : `node index.js`
- Ajouter les variables d’environnement dans le dashboard Render
- Pour la persistance session : configurer `RENDER_URL` + `RENDER_API_KEY` (et laisser le bot synchroniser `SESSION_DATA`)

## 🛠️ Développement

- Ajouter une commande : créer un fichier dans `commands/`
- Vérification syntaxique :

```bash
npm run check
```

- Exemple minimal de commande :

```js
module.exports = {
  name: 'hello',
  description: 'Répond hello',
  run: async ({ sock, msg }) => {
    await sock.sendMessage(msg.key.remoteJid, { text: 'Hello 👋' });
  }
};
```

## ❗ Dépannage

- **Le bot ne se connecte pas** : supprimer `session/` puis refaire le pairing
- **QR ne s’affiche pas** : vérifier les logs et ouvrir `/qr`
- **Commandes IA KO** : vérifier `GROQ_API_KEY`
- **`!play` / `!video` KO** : vérifier `ffmpeg` + `python3` + `yt-dlp`
- **Commandes owner refusées** : vérifier `OWNER_NUMBER` dans `.env` (format international sans `+`)
- **Port déjà utilisé** : changer `PORT` dans `.env`

## 📜 Licence

MIT

## 🙏 Crédits

- [Baileys](https://github.com/WhiskeySockets/Baileys)
- Les auteurs des commandes et contributions du projet
