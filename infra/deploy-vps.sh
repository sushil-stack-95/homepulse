#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/homepulse"
REPO_URL="https://github.com/sushil-stack-95/homepulse.git"
DOMAIN="homepulse.vibears.in"

echo "==> 1. Ensure 2 GB swap (protects 1 GB RAM VPS during Docker builds)"
if ! swapon --show | grep -q '/swapfile'; then
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> 2. Install Docker + Compose plugin if missing"
if ! command -v docker >/dev/null 2>&1; then
  apt-get update
  apt-get install -y ca-certificates curl git
  curl -fsSL https://get.docker.com | sh
fi

echo "==> 3. Clone or update HomePulse repo"
if [ ! -d "$APP_DIR/.git" ]; then
  git clone "$REPO_URL" "$APP_DIR"
else
  git -C "$APP_DIR" pull --ff-only origin main
fi

cd "$APP_DIR"
mkdir -p infra/secrets

echo "==> 4. Generate strong production .env on first boot (keeps existing .env untouched)"
if [ ! -f "$APP_DIR/.env" ]; then
  PG_PW="$(openssl rand -hex 16)"
  C_JWT="$(openssl rand -hex 32)"
  A_JWT="$(openssl rand -hex 32)"
  ENC_KEY="$(openssl rand -hex 32)"
  BOOT_PW="Hp$(openssl rand -base64 12 | tr -dc 'A-Za-z0-9')!9"
  cat > "$APP_DIR/.env" <<EOF
NODE_ENV=production
POSTGRES_DB=homepulse
POSTGRES_USER=homepulse
POSTGRES_PASSWORD=${PG_PW}
CONSUMER_JWT_SECRET=${C_JWT}
ADMIN_JWT_SECRET=${A_JWT}
ENCRYPTION_KEY_HEX=${ENC_KEY}
CORS_ORIGINS=https://${DOMAIN}
NEXT_PUBLIC_API_BASE_URL=https://${DOMAIN}
SECRETS_DIR=./secrets
BOOTSTRAP_ADMIN_EMAIL=admin@homepulse.app
BOOTSTRAP_ADMIN_NAME=Founder Admin
BOOTSTRAP_ADMIN_PASSWORD=${BOOT_PW}
FCM_PROJECT_ID=mytest-4dd1f
FCM_SERVICE_ACCOUNT_JSON_PATH=/app/secrets/firebase-adminsdk.json
EOF
  chmod 600 "$APP_DIR/.env"
  echo "Created $APP_DIR/.env (save BOOTSTRAP_ADMIN_PASSWORD securely!)"
fi

echo "==> 5. Build & start HomePulse containers (bound to 127.0.0.1:4000 & 127.0.0.1:3001)"
docker compose --env-file "$APP_DIR/.env" -f "$APP_DIR/infra/docker-compose.prod.yml" up -d --build

echo "==> 6. Configure isolated Nginx site (leaves existing sites untouched)"
if [ ! -f "/etc/nginx/sites-available/${DOMAIN}" ]; then
  cat > "/etc/nginx/sites-available/${DOMAIN}" <<'NGINXEOF'
server {
    listen 80;
    server_name homepulse.vibears.in;

    location /v1/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /docs {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /downloads/ {
        alias /opt/homepulse/infra/downloads/;
        autoindex off;
        default_type application/vnd.android.package-archive;
        add_header Content-Disposition 'attachment';
    }

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINXEOF
  ln -sf "/etc/nginx/sites-available/${DOMAIN}" "/etc/nginx/sites-enabled/${DOMAIN}"
  nginx -t && systemctl reload nginx
fi

echo "==> 7. Verify local backend health"
sleep 8
curl -sS http://127.0.0.1:4000/v1/health || true
echo ""
echo "Done! Next: certbot --nginx -d ${DOMAIN} (first time only)"
