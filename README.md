# 🤖 Mon General Bot

[![Node.js](https://img.shields.io/badge/Node.js-%3E=20.0.0-green?logo=node.js&logoColor=white)](https://nodejs.org/)
[![WhatsApp](https://img.shields.io/badge/WhatsApp-Bot-25D366?logo=whatsapp&logoColor=white)]()
[![License](https://img.shields.io/badge/License-MIT-blue)]()

**Mon General Bot** est un bot WhatsApp généraliste, modulaire et personnalisable basé sur [Baileys](https://github.com/WhiskeySockets/Baileys).  
Il inclut un pairing web (QR / code), des commandes modulaires, de l’IA (Groq), des outils médias, des jeux, et des fonctions d’administration.

## ✨ Fonctionnalités

- **Connexion WhatsApp** : QR code + pairing code via interface web
- **Commandes modulaires** : chargement automatique depuis `commands/`
- **IA** : réponses IA, transcription/traduction/résumé (selon commandes/config)
- **Médias** : stickers, audio, téléchargement YouTube/médias, extraction view-once
- **Groupe/Admin** : promote/demote/kick/tagall/antilink/antidelete, etc.
- **Jeux** : devinette, mot, pile/face, action/vérité
- **Déploiement flexible** : local, VPS, Docker, Render
- **Persistance session** : support `SESSION_DATA` (utile sur Render)

## ✅ Prérequis

- **Node.js** >= 20
- **FFmpeg** (audio/vidéo/stickers)
- **Python 3** + **yt-dlp** (pour certaines commandes média comme `!play`)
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

# IA (optionnel)
GROQ_API_KEY=

# Propriétaire (recommandé pour les commandes admin)
OWNER_NUMBER=237XXXXXXXXX
OWNER_IDS=

# Sécurité (recommandé)
ENABLE_DANGEROUS_COMMANDS=false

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

## ⚙️ Configuration

### Variables d’environnement principales

| Variable | Description |
|---|---|
| `BOT_NAME` | Nom affiché du bot |
| `BOT_PREFIX` | Préfixe des commandes (ex: `!`) |
| `GROQ_API_KEY` | Clé API Groq (IA) |
| `OWNER_NUMBER` | Numéro owner (format international sans `+`) |
| `OWNER_IDS` | IDs/LIDs owner supplémentaires (optionnel, séparés par virgules) |
| `ENABLE_DANGEROUS_COMMANDS` | Active les commandes système (`!c`, `!py`, `!git`, `!push`) si `true` |
| `PORT` | Port du serveur web |
| `RENDER_URL` | URL publique (keep-alive/ping) |
| `RENDER_API_KEY` | Clé API Render (persistance session) |
| `SESSION_DATA` | Session WhatsApp encodée en base64 (cloud) |

### Sécurité (important)

- **Ne mets jamais tes infos sensibles dans le code** (`.env` uniquement).
- Les commandes sensibles sont désactivées par défaut :
  - `!c`, `!py`, `!git`, `!push`
  - Active-les seulement si nécessaire avec `ENABLE_DANGEROUS_COMMANDS=true`
- Les commandes `adminOnly` sont réservées à l’owner (configuré via `.env`).

## 🧭 Commandes (principales)

> Le préfixe par défaut est `!` (modifiable via `BOT_PREFIX`)

### Général
- `!help` / `!menu` — afficher le menu
- `!about` / `!info` — infos du bot
- `!ping` — latence + uptime + RAM

### IA / Utilitaires
- `!ai` — discuter avec l’IA
- `!translate`, `!transcript`, `!resume`, `!imagine` (selon dispo)

### Médias / Téléchargements
- `!play` — télécharger une musique YouTube
- `!sticker` — image/vidéo en sticker
- `!pp` — photo de profil
- `!audio`, `!chipmunks` — effets audio
- `!statusdown` / `!statusall` — outils statuts

### Groupe / Admin
- `!tagall`, `!add`, `!kick`, `!promote`, `!demote`, `!group`, `!delete`
- `!antilink`, `!antidelete`
- `!admin` — menu admin
- `!stats` — statistiques (owner)
- `!readreceipts` — activer/désactiver les accusés de lecture (owner)

### Jeux
- `!coinflip`, `!guess`, `!motgame`, `!listgame`, `!av`

## 📂 Structure du projet

```text
mon-general-bot/
├── index.js              # Point d'entrée principal (Express + WhatsApp + routing)
├── pair.js               # Pairing code (web)
├── bot.js                # Entrée legacy/simple (alternative)
├── commands/             # Commandes modulaires (auto-load)
├── src/
│   ├── handlers/         # Handlers legacy (bot.js)
│   ├── services/         # Services
│   └── lib/              # Utilitaires
├── database.js           # SQLite (stats utilisateurs/commandes)
├── logger.js             # Logs
├── index.html            # Page d'accueil
├── qr.html               # Page QR
├── pair.html             # Page pairing
├── Dockerfile            # Déploiement Docker
├── DEPLOY.md             # Guide de déploiement (VPS/Docker/Render)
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
```

### Docker
```bash
docker build -t mon-general-bot .
docker run -d --name mon-general-bot -p 10000:10000 --env-file .env -v $(pwd)/session:/app/session mon-general-bot
```

### Render
- `render.yaml` est inclus
- Start command : `node index.js`
- Ajouter les variables d’environnement dans le dashboard Render
- Pour la persistance session : configurer `RENDER_URL` + `RENDER_API_KEY` (et laisser le bot synchroniser `SESSION_DATA`)

## 🛠️ Développement

- Ajouter une commande : créer un fichier dans `commands/`
- Exemple minimal :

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
- **`!play` KO** : vérifier `ffmpeg` + `python3` + `yt-dlp`
- **Commandes owner refusées** : vérifier `OWNER_NUMBER` dans `.env` (format international sans `+`)

## 📜 Licence

MIT

## 🙏 Crédits

- [Baileys](https://github.com/WhiskeySockets/Baileys)
- Les auteurs des commandes et contributions du projet
