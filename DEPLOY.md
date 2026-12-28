# Déploiement (Render / VPS / Docker)

Ce bot peut être hébergé sur un VPS, via Docker / Docker Compose, ou sur Render.

## Variables d'environnement (minimum)

- `BOT_NAME=Mon General Bot`
- `BOT_PREFIX=!`
- `BOT_MODE=private` (`private` = toi seul, `public` = ouvert)
- `OWNER_NUMBER=237XXXXXXXXX` (format international, sans `+`)
- `WEB_PASSWORD=<mot de passe fort, >= 12 caractères>` (**obligatoire**, protège le web + le pairing)
- `GROQ_API_KEY=...` (optionnel, seulement pour l'IA)
- `ENABLE_DANGEROUS_COMMANDS=false`
- `PORT=10000` (ou le port fourni par la plateforme)

Générer `WEB_PASSWORD` :
```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

Variables utiles (optionnelles) :
- `WEB_SESSION_SECRET=` (secret de signature du cookie, défaut `WEB_PASSWORD`)
- `ALLOWED_IPS=` (ex: `82.64.1.2,192.168.1.0/24` — limite les IP autorisées à `/login`, `/qr`, `/pair`)
- `TRUST_PROXY=true` (si derrière Render/reverse proxy, pour `ALLOWED_IPS`)
- `FORCE_SECURE_COOKIES=true` (cookie `Secure` forcé)
- `ALLOWED_CHATS=` (ex: `237XXXXXXXXX@s.whatsapp.net` — ignore tout autre chat WhatsApp)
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

Puis ouvre `http://localhost:10000`, entre `WEB_PASSWORD` (défini dans `.env`), et scanne le QR / fais le pairing.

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

1. Ouvre l'URL du service → page `/login`
2. Entre `WEB_PASSWORD`
3. Va sur `/qr` ou `/pair` et connecte **ton** WhatsApp uniquement
4. Vérifie `/health` (`OK`)

> ⚠️ Sans `WEB_PASSWORD`, l'interface web et le pairing sont bloqués par sécurité : personne ne peut prendre le contrôle du bot via une URL publique.

## Sauvegarde avant redéploiement

Les fichiers privés sont ignorés par Git : avant de déplacer ou réinstaller le bot, fais une sauvegarde :

```bash
./backup.sh
# -> backups/backup-YYYYMMDD-HHMMSS.tar.gz (.env, session/, bot.db, settings.json si présents)
```

Sur la nouvelle machine, après avoir copié l'archive et le code :

```bash
./backup.sh restore backups/backup-YYYYMMDD-HHMMSS.tar.gz
npm start
```

Le dossier `backups/` est lui-même ignoré par Git et Docker.

## Notes

- Ne commite jamais `.env`, `session/`, `bot.db`, ni de fichiers temporaires sensibles.
- Les commandes dangereuses (`!c`, `!py`, `!git`, `!push`) restent désactivées sauf `ENABLE_DANGEROUS_COMMANDS=true`.
- Pour les commandes média (`!play`, `!video`), assure-toi que `ffmpeg`, `python3` et `yt-dlp` sont installés.
