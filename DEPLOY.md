# Déploiement (Render / VPS / Docker)

Ce bot peut être hébergé sur un VPS, via Docker / Docker Compose, ou sur Render.

## Variables d'environnement (minimum)

- `BOT_NAME=Mon General Bot`
- `BOT_PREFIX=!`
- `BOT_MODE=public` (`public` ou `private`)
- `OWNER_NUMBER=237XXXXXXXXX` (format international, sans `+`)
- `GROQ_API_KEY=...` (optionnel, seulement pour l'IA)
- `ENABLE_DANGEROUS_COMMANDS=false`
- `PORT=10000` (ou le port fourni par la plateforme)

Variables utiles (optionnelles) :
- `OWNER_IDS=` (IDs/LIDs owner supplémentaires, séparés par virgules)
- `COMMAND_COOLDOWN_MS=2500`
- `RATE_LIMIT_WINDOW_MS=10000`
- `RATE_LIMIT_MAX=8`
- `RENDER_URL=`, `RENDER_API_KEY=`, `RENDER_SERVICE_ID=` (Render/persistance session)
- `SESSION_DATA=` (session base64, généralement gérée automatiquement)

> Base recommandée : copier `.env.example` vers `.env`.

## 1) VPS (Ubuntu/Debian) - simple

```bash
# 1. Installer Node.js 20+ + ffmpeg + python3
sudo apt update
sudo apt install -y ffmpeg python3 python3-pip curl

# (optionnel mais recommandé pour !play/!video)
# installer yt-dlp selon ta distribution

# 2. Installer les dépendances du projet
npm install

# 3. Créer le .env
cp .env.example .env
# puis éditer .env

# 4. Lancer
npm start
```

Pour garder le bot actif en arrière-plan (PM2) :
```bash
npm run start:pm2
npm run stop:pm2
npm run restart:pm2
```

Vérification syntaxique (avant déploiement) :
```bash
npm run check
```

## 2) Docker

```bash
docker build -t mon-general-bot .
docker run -d --name mon-general-bot \
  -p 10000:10000 \
  --env-file .env \
  -v $(pwd)/session:/app/session \
  -v $(pwd)/bot.db:/app/bot.db \
  -v $(pwd)/settings.json:/app/settings.json \
  mon-general-bot
```

Puis ouvre `http://localhost:10000` pour scanner le QR / faire le pairing.

## 3) Docker Compose

```bash
docker compose up -d --build
# ou
npm run docker:up
```

Arrêt :
```bash
docker compose down
# ou
npm run docker:down
```

Le fichier `docker-compose.yml` monte déjà :
- `./session` (session WhatsApp)
- `./bot.db` (SQLite)
- `./settings.json` (paramètres)

## 4) Render

- Le `render.yaml` est déjà inclus.
- Commande de démarrage : `node index.js`
- Ajoute les variables d'environnement dans le dashboard Render.
- Pour la persistance de session sur Render :
  - `RENDER_API_KEY` (clé API Render)
  - `RENDER_URL` (URL publique du service)
  - `SESSION_DATA` sera synchronisé automatiquement par le bot (si configuré)
- `RENDER_SERVICE_ID` est généralement fourni automatiquement par Render.

## Après déploiement

1. Ouvre l'URL du service
2. Va sur `/qr` ou `/pair`
3. Connecte WhatsApp
4. Vérifie `/health` (`OK`) et `/ping`

## Notes

- Ne commite jamais `.env`, `session/`, `bot.db`, ni de fichiers temporaires sensibles.
- Les commandes dangereuses (`!c`, `!py`, `!git`, `!push`) restent désactivées sauf `ENABLE_DANGEROUS_COMMANDS=true`.
- Pour les commandes média (`!play`, `!video`), assure-toi que `ffmpeg`, `python3` et `yt-dlp` sont installés.
