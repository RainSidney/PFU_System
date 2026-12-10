# Deploying PFU (Lightsail, single instance, IP only)

This describes the **actual running server** as of 2026-12-10, not a template.

| Thing | Value |
| --- | --- |
| Public URL | `http://3.105.157.107/` |
| Admin | `http://3.105.157.107/admin/login` |
| API | `http://3.105.157.107/api` |
| OS | Ubuntu 24.04 LTS (Lightsail, 1 GB RAM, 2 vCPU) |
| App directory | `/var/www/pfu` (**a git clone of `RainSidney/PFU_System`**) |
| Process manager | **PM2**, app name `pfu-backend`, user `ubuntu` |
| Node | v20.20.2 |
| Nginx site | `/etc/nginx/sites-available/pfu` → `sites-enabled/pfu` |
| Database | MySQL `pfu_system`, user `pfu_user` (password in `backend/.env`) |
| Uploads | `/var/www/pfu/backend/uploads` (**not in git**) |

```
Browser
  |
  v
Nginx :80
  |-- /              -> /var/www/pfu/storefront/dist     (storefront build, served in place)
  |-- /admin/         -> /var/www/pfu/frontend/dist       (alias; admin build, served in place)
  |-- /api/           -> http://127.0.0.1:5000            (Express)
  |-- /uploads/       -> http://127.0.0.1:5000            (product + review images)
  |
Node/Express :5000 (PM2) -> MySQL :3306 (localhost)
```

Only **22** and **80** are open in the Lightsail firewall. 5000 and 3306 stay closed.

> `http://3.105.157.107/login` is the **storefront customer** login.
> Staff log in at `http://3.105.157.107/admin/login`.

---

## 1. Connecting

Lightsail browser SSH works, or from a machine that has the default key:

```bash
ssh -i LightsailDefaultKey-ap-southeast-2.pem ubuntu@3.105.157.107
```

The `ubuntu` user has passwordless sudo.

---

## 2. Backups first

The database and the uploads folder are the only irreplaceable data. Take both
before any deploy that touches the schema or reboots things:

```bash
cd /var/www/pfu/backend
set -a; . ./.env; set +a

mkdir -p ~/backups
mysqldump -u "$DB_USER" -p"$DB_PASSWORD" --single-transaction --no-tablespaces \
  --routines --triggers "$DB_NAME" > ~/backups/pfu_system-$(date +%F).sql

tar czf ~/backups/uploads-$(date +%F).tar.gz -C /var/www/pfu/backend uploads

ls -lh ~/backups/
tail -n 1 ~/backups/pfu_system-$(date +%F).sql   # must say "-- Dump completed"
```

Rules that have bitten us before:

- Put the whole `mysqldump` on **one line**. A wrapped line makes bash treat the
  backup filename as a table name (`Couldn't find table: "/home/ubuntu/..."`).
- Include `--no-tablespaces`, otherwise `pfu_user` fails with
  `Access denied ... PROCESS privilege`.
- A **0-byte** `.sql` file is a failed dump, not a backup.

Restore:

```bash
mysql -u pfu_user -p pfu_system < ~/backups/pfu_system-YYYY-MM-DD.sql
tar xzf ~/backups/uploads-YYYY-MM-DD.tar.gz -C /var/www/pfu/backend
```

---

## 3. Normal deploy (code already pushed to GitHub)

The server is a plain git checkout, so deploys are pull + build + restart.

```bash
cd /var/www/pfu
git pull --ff-only
git log -1 --oneline

# backend dependencies (only needed when backend/package*.json changes)
cd backend
npm ci --omit=dev --no-audit --no-fund

# storefront
cd ../storefront
npm ci --no-audit --no-fund
npm run build          # writes dist/, which nginx serves directly

# admin
cd ../frontend
npm ci --no-audit --no-fund
npm run build          # base "/admin/" comes from vite.config.js

cd ..
pm2 restart pfu-backend --update-env
pm2 save
```

The builds are served **in place**; there is no copy step to `/var/www/pfu/storefront`
or any other web root. `npm run build` is the deploy for the two frontends.

Hard-refresh the browser (`Ctrl+F5`) afterwards.

### Why `--update-env`

PM2 caches the environment at start. After editing `backend/.env` you must
restart with `--update-env` or the old values stay live.

---

## 4. `backend/.env` on this server

```dotenv
NODE_ENV=production
PORT=5000
DB_HOST=127.0.0.1
DB_USER=pfu_user
DB_NAME=pfu_system
DB_PASSWORD=...            # keep secret

STORE_ORIGIN=http://3.105.157.107
ADMIN_ORIGIN=http://3.105.157.107     # NO /admin suffix: CORS matches origins, never paths
PUBLIC_API_URL=http://3.105.157.107

COOKIE_SECURE=false        # REQUIRED while the site is plain HTTP
```

`COOKIE_SECURE=false` is not optional today: with `NODE_ENV=production` the code
otherwise marks auth cookies `Secure`, and browsers silently drop them on
`http://`, so customer login appears to succeed and then immediately logs out.

Never commit `.env`. When you edit it, back it up **outside** the repo:
`cp .env ~/backups/pfu.env-$(date +%F-%H%M)`.

---

## 5. Nginx

Live config (`/etc/nginx/sites-available/pfu`), matching the repo copy in
`deploy/nginx/pfu.conf`:

```nginx
server {
    listen 80;
    server_name _;

    client_max_body_size 25m;

    location / {
        root /var/www/pfu/storefront/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    location ^~ /admin/ {
        alias /var/www/pfu/frontend/dist/;
        index index.html;
        try_files $uri $uri/ /admin/index.html;
    }

    location = /admin {
        return 301 /admin/;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /uploads/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        expires 7d;
        add_header Cache-Control "public";
    }
}
```

Apply changes with:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

Backups of previous configs are kept as `/etc/nginx/sites-available/pfu.bak-*`.

---

## 6. Uploads (product images)

Uploads live in `/var/www/pfu/backend/uploads/` and are **gitignored**, so
`git pull` never brings them and `git clean` would destroy them.

- New images are stored by the API and referenced as `/uploads/products/<file>`.
- The API rewrites old absolute values (`http://localhost:5000/uploads/...`,
  another IP, an old domain) to `/uploads/...` when reading, so one database
  works on localhost, this IP, or a future domain with no row updates.
- `/uploads/` is proxied to Express by the nginx block above. Without it, image
  requests fall through to the storefront SPA and return `text/html`.

Copy images from a development machine:

```bash
# on Windows / macOS, from the repo root
tar czf uploads.tgz -C backend uploads
scp -i LightsailDefaultKey-ap-southeast-2.pem uploads.tgz ubuntu@3.105.157.107:/tmp/
```

```bash
# on the server
tar xzf /tmp/uploads.tgz -C /var/www/pfu/backend && rm /tmp/uploads.tgz
ls /var/www/pfu/backend/uploads/products | wc -l
```

Verify one file through nginx:

```bash
curl -sI http://3.105.157.107/uploads/products/<file>.jpg | head -3
```

`Content-Type: image/jpeg` (or `image/png`) is correct. `text/html` means the
`/uploads/` nginx block is missing.

> Never run `git clean -fdx` inside `/var/www/pfu`. It deletes `.env`,
> `node_modules`, and `uploads/`.

---

## 7. PM2

```bash
pm2 ls                        # pfu-backend should be "online"
pm2 logs pfu-backend          # live logs
pm2 logs pfu-backend --lines 50 --nostream
pm2 restart pfu-backend --update-env
pm2 save                      # persist across reboot
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu   # once, if pm2 is not already enabled
```

There is **no systemd unit** for the API on this server. `deploy/systemd/pfu-api.service`
is unused; do not install it alongside PM2 (both would fight for port 5000).

---

## 8. Verification checklist after a deploy

```bash
curl -s http://127.0.0.1/api/health; echo
curl -sI http://127.0.0.1/admin/ | head -3
curl -sI http://127.0.0.1/uploads/products/<file>.jpg | head -3
curl -s "http://127.0.0.1/api/store/products?limit=1"
```

Expected:

- `{"status":"ok"}`
- admin returns `text/html`, and `/admin/assets/*.js` returns `application/javascript`
- uploads return an image content type
- product `image_url` is `/uploads/...`, **not** `http://localhost:5000/...`

Then open the site and the admin, hard-refresh, and confirm the logo and login
video render.

---

## 9. Adding HTTPS later

Let's Encrypt will not issue for a bare IP. Use a free hostname (DuckDNS, or a
cheap domain with an `A` record to `3.105.157.107`), then:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-name.duckdns.org
```

Update `backend/.env`:

```dotenv
STORE_ORIGIN=https://your-name.duckdns.org
ADMIN_ORIGIN=https://your-name.duckdns.org
PUBLIC_API_URL=https://your-name.duckdns.org
COOKIE_SECURE=true
```

```bash
cd /var/www/pfu && pm2 restart pfu-backend --update-env
```

---

## 10. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `502 Bad Gateway` on `/api` | `pm2 ls`; if stopped, `pm2 restart pfu-backend` and read `pm2 logs` |
| Product images broken | Check `/uploads/` nginx block, then `curl -sI .../uploads/products/<file>` |
| Image URL still shows `localhost:5000` | Backend was not restarted: `pm2 restart pfu-backend --update-env` |
| Admin logo/video missing | Admin must be built with base `/admin/` (`vite.config.js`), then hard-refresh |
| Login works, session drops | Over HTTP `COOKIE_SECURE` must be `false`; over HTTPS `true` |
| Customer order 401/403 | `ADMIN_ORIGIN`/`STORE_ORIGIN` must be bare origins with no path |
| Upload returns 413 | `client_max_body_size 25m;` in the nginx site, then reload nginx |
| Out-of-memory during build | 2 GB swap is configured; check `free -m`, stop other builds |
| Old JS still served | `Ctrl+F5`; confirm `dist/` timestamps changed |

Useful one-liners:

```bash
sudo nginx -T | sed -n '/server {/,/^}/p'
pm2 describe pfu-backend
sudo lsof -i :5000
df -h /; free -m
```
