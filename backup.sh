#!/usr/bin/env bash
# Sauvegarde / restauration des fichiers privés (ignorés par Git).
# Usage :
#   ./backup.sh                       -> crée backups/backup-YYYYMMDD-HHMMSS.tar.gz
#   ./backup.sh restore <archive>     -> restaure les fichiers dans le dossier du projet
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$ROOT_DIR/backups}"
ITEMS=(.env session bot.db settings.json auth_info_baileys cookies.txt)

cd "$ROOT_DIR"

usage() {
  echo "Usage : $0 [restore <fichier.tar.gz>]" >&2
  exit 1
}

do_backup() {
  local present=()
  for item in "${ITEMS[@]}"; do
    if [[ -e "$item" ]]; then
      present+=("$item")
    fi
  done

  if [[ ${#present[@]} -eq 0 ]]; then
    echo "❌ Aucun fichier privé trouvé à sauvegarder dans $ROOT_DIR" >&2
    exit 1
  fi

  mkdir -p "$BACKUP_DIR"
  local archive="$BACKUP_DIR/backup-$(date +%Y%m%d-%H%M%S).tar.gz"

  tar -czf "$archive" "${present[@]}"
  chmod 600 "$archive"

  echo "✅ Sauvegarde créée : $archive"
  echo "   Contenu : ${present[*]}"
  echo "   Taille  : $(du -h "$archive" | cut -f1)"
  echo ""
  echo "Pour restaurer sur une autre machine :"
  echo "   ./backup.sh restore $archive"
}

do_restore() {
  local archive="${1:-}"
  [[ -n "$archive" ]] || usage
  [[ -f "$archive" ]] || { echo "❌ Archive introuvable : $archive" >&2; exit 1; }

  echo "⚠️  La restauration va écraser les fichiers présents (.env, session/, bot.db, settings.json)."
  read -r -p "Continuer ? [o/N] " answer
  if [[ ! "$answer" =~ ^[oOyY]$ ]]; then
    echo "Annulé."
    exit 0
  fi

  tar -xzf "$archive" -C "$ROOT_DIR"
  chmod 600 .env 2>/dev/null || true
  echo "✅ Restauration terminée dans $ROOT_DIR"
  echo "   Relance le bot avec : npm start"
}

case "${1:-}" in
  "") do_backup ;;
  restore) do_restore "${2:-}" ;;
  *) usage ;;
esac
