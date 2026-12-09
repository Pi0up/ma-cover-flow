#!/bin/sh
set -eu

OPTIONS_FILE="/data/options.json"
HTML_DIR="/usr/share/nginx/html"
NGINX_CONF="/etc/nginx/conf.d/default.conf"

SERVER_URL="${MA_SERVER_URL:-}"
ACCESS_TOKEN="${MA_ACCESS_TOKEN:-}"

# Read Home Assistant Add-on options when running under HA Supervisor
if [ -f "$OPTIONS_FILE" ]; then
  HA_URL="$(jq -r '.music_assistant_url // empty' "$OPTIONS_FILE" 2>/dev/null || true)"
  HA_TOKEN="$(jq -r '.access_token // empty' "$OPTIONS_FILE" 2>/dev/null || true)"
  if [ -n "$HA_URL" ]; then
    SERVER_URL="$HA_URL"
  fi
  if [ -n "$HA_TOKEN" ]; then
    ACCESS_TOKEN="$HA_TOKEN"
  fi
fi

# Strip trailing slashes cleanly
SERVER_URL="$(printf '%s' "$SERVER_URL" | sed 's:/*$::')"

if [ -n "$SERVER_URL" ]; then
  echo "[ma-cover-flow] Configuring same-origin reverse proxy to Music Assistant server."
  PROXY_ENABLED="true"
  HAS_SERVER="true"

  cat > "$NGINX_CONF" <<EOF
map \$http_upgrade \$connection_upgrade {
  default upgrade;
  '' close;
}

server {
  listen 8096;
  server_name _;
  root ${HTML_DIR};
  index index.html;

  gzip on;
  gzip_types text/plain text/css application/javascript application/json image/svg+xml;

  location = /runtime-config.json {
    add_header Cache-Control "no-store";
    try_files \$uri =404;
  }

  location /ws {
    proxy_pass ${SERVER_URL}/ws;
    proxy_http_version 1.1;
    proxy_set_header Upgrade \$http_upgrade;
    proxy_set_header Connection \$connection_upgrade;
    proxy_set_header Host \$proxy_host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;
  }

  location /imageproxy {
    proxy_pass ${SERVER_URL}/imageproxy;
    proxy_http_version 1.1;
    proxy_set_header Host \$proxy_host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_buffering on;
    add_header Access-Control-Allow-Origin "*" always;
  }

  location /api {
    proxy_pass ${SERVER_URL}/api;
    proxy_http_version 1.1;
    proxy_set_header Host \$proxy_host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
  }

  location /assets/ {
    expires 1y;
    add_header Cache-Control "public, immutable";
  }

  location / {
    try_files \$uri \$uri/ /index.html;
  }
}
EOF
else
  echo "[ma-cover-flow] No MA_SERVER_URL configured; starting in standalone/demo mode."
  PROXY_ENABLED="false"
  HAS_SERVER="false"

  cat > "$NGINX_CONF" <<EOF
server {
  listen 8096;
  server_name _;
  root ${HTML_DIR};
  index index.html;

  gzip on;
  gzip_types text/plain text/css application/javascript application/json image/svg+xml;

  location = /runtime-config.json {
    add_header Cache-Control "no-store";
    try_files \$uri =404;
  }

  location /assets/ {
    expires 1y;
    add_header Cache-Control "public, immutable";
  }

  location / {
    try_files \$uri \$uri/ /index.html;
  }
}
EOF
fi

# Generate runtime-config.json safely with jq so special characters are properly escaped
jq -n \
  --argjson proxyEnabled "$PROXY_ENABLED" \
  --argjson hasServerUrl "$HAS_SERVER" \
  --arg defaultToken "$ACCESS_TOKEN" \
  '{proxyEnabled: $proxyEnabled, hasServerUrl: $hasServerUrl, defaultToken: $defaultToken}' \
  > "${HTML_DIR}/runtime-config.json"

exec nginx -g "daemon off;"
