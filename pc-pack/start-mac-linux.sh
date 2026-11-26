#!/bin/sh
# Запуск: ./start-mac-linux.sh            — демо с примером данных
#         ./start-mac-linux.sh --clean    — чистый старт (своя компания)
#         ./start-mac-linux.sh --lan      — открыть для телефонов в вашей Wi-Fi сети
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Не найден Node.js (бесплатно): https://nodejs.org/ru/download"
  exit 1
fi
exec node server.js "$@"
