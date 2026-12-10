# Deploying PFU on AWS Lightsail (single instance, IP only)

This guide matches your current server:

- Ubuntu Lightsail instance, 1 GB RAM, static IP `3.105.157.107`
- Nginx on port 80
- The React storefront at `/`
- The React admin at `/admin/`
- The Express API at `/api/`
- MySQL on the same machine

No domain name is required. HTTPS does require a hostname, so see
[Adding HTTPS](#adding-https-later) when you are ready.

---

## 1. What runs where

```
Browser
  |
  v
Nginx :80
  |-- /              -> /var/www/pfu/storefront   (storefront/dist)
  |-- /admin/         -> /var/www/pfu/admin        (frontend/dist)
  |-- /api/           -> http://127.0.0.1:5000     (Express)
  |-- /uploads/       -> http://127.0.0.1:5000     (product/review images)
  |
Node/Express :5000  -> MySQL :3306 (localhost)
```

Only ports **22 (SSH)** and **80 (HTTP)** should be open in the Lightsail
firewall. Keep 5000 and 3306 closed.

URLs after deployment:

| App | URL |
| --- | --- |
| Storefront | `http://3.105.157.107/` |
| Admin | `http://3.105.157.107/admin/login` |
| API health | `http://3.105.157.107/api/health` |
| Database check | `http://3.105.157.107/api/db-test` |

> `http://3.105.157.107/login` is the **storefront customer login**, not the
> staff/admin login. The admin app lives under `/admin/`.

---

## 2. First-time server setup

Connect with the Lightsail browser SSH button, then:

```bash
sudo apt update
sudo apt install -y nginx mysql-server git

# Node 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

sudo systemctl enable --now nginx mysql
node -v      # v22.x
```

A 1 GB machine can run out of memory while Vite builds. Add 2 GB of swap once:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### Database

**If your database already contains your live data, stop here and take a
backup instead of importing anything:**

```bash
mkdir -p ~/backups
mysqldump -u root -p --single-transaction pfu_system > ~/backups/pfu_system-$(date +%F).sql
```

**Only for an empty database**, create it from the schema file in the repo:

```bash
cd ~/PFU_Inventory_Management_System
sudo mysql < "MySQL Workbench Queries/PFUQueries.sql"

sudo mysql <<'SQL'
CREATE USER IF NOT EXISTS 'pfu_app'@'localhost' IDENTIFIED BY 'CHANGE_ME';
GRANT ALL PRIVILEGES ON pfu_system.* TO 'pfu_app'@'localhost';
FLUSH PRIVILEGES;
SQL
```

Put the same password in `backend/.env` as `DB_PASSWORD`.

---

## 3. Put the code on the server

Clone once (or `git pull` if it is already there):

```bash
cd ~
git clone <YOUR_REPOSITORY_URL> PFU_Inventory_Management_System
cd PFU_Inventory_Management_System
```

The API uploads images to `backend/uploads/`. That folder is **not in git**, so
never delete it during a redeploy. Back it up:

```bash
tar czf ~/backups/uploads-$(date +%F).tar.gz -C ~/PFU_Inventory_Management_System/backend uploads
```

### Backend environment file

```bash
cd ~/PFU_Inventory_Management_System/backend
npm ci --omit=dev
cp .env.production.example .env
nano .env
```

Fill in at least:

```dotenv
NODE_ENV=production
DB_USER=pfu_app
DB_PASSWORD=the-password-you-chose
DB_NAME=pfu_system
JWT_SECRET=<openssl rand -hex 32>
CUSTOMER_JWT_SECRET=<a different openssl rand -hex 32>

STORE_ORIGIN=http://3.105.157.107
ADMIN_ORIGIN=http://3.105.157.107
COOKIE_SECURE=false
PUBLIC_API_URL=http://3.105.157.107
```

`COOKIE_SECURE=false` is required while the site is served over **plain HTTP**,
otherwise browsers refuse the customer login cookies. Set it back to `true`
once HTTPS works.

Make sure the `ubuntu` user owns the app so it can write uploads:

```bash
sudo chown -R ubuntu:ubuntu ~/PFU_Inventory_Management_System
mkdir -p uploads/products uploads/reviews
```

---

## 4. Build the two frontends

Both production builds now use `VITE_API_URL=/api` (from `.env.production`), so
the API URL is never baked in as `localhost:5000`.

```bash
# Storefront
cd ~/PFU_Inventory_Management_System/storefront
npm ci
npm run build

# Admin: vite.config.js automatically uses base "/admin/" for production builds
cd ../frontend
npm ci
npm run build
```

Copy the builds into Nginx's web root:

```bash
sudo mkdir -p /var/www/pfu
sudo rm -rf /var/www/pfu/storefront /var/www/pfu/admin
sudo cp -r ~/PFU_Inventory_Management_System/storefront/dist /var/www/pfu/storefront
sudo cp -r ~/PFU_Inventory_Management_System/frontend/dist /var/www/pfu/admin
sudo chown -R www-data:www-data /var/www/pfu
```

---

## 5. Start the API as a service

The repo includes `deploy/systemd/pfu-api.service`. If your paths differ, edit
it first.

```bash
sudo cp ~/PFU_Inventory_Management_System/deploy/systemd/pfu-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now pfu-api
sudo systemctl status pfu-api
```

If an old copy of the backend is already running on port 5000, stop it first:

```bash
sudo lsof -i :5000
# then stop whatever owns the port, for example:
# sudo kill <PID>
```

Logs:

```bash
sudo journalctl -u pfu-api -f
```

---

## 6. Configure Nginx

The repo includes `deploy/nginx/pfu.conf`.

```bash
sudo cp ~/PFU_Inventory_Management_System/deploy/nginx/pfu.conf /etc/nginx/sites-available/pfu
sudo ln -sf /etc/nginx/sites-available/pfu /etc/nginx/sites-enabled/pfu

# Disable the default "Welcome to nginx" site
sudo rm -f /etc/nginx/sites-enabled/default

sudo nginx -t
sudo systemctl reload nginx
```

In the Lightsail console, open **Networking → IPv4 Firewall** and allow:

- SSH 22
- HTTP 80

Do not expose 5000 or 3306.

Check everything:

```bash
curl http://3.105.157.107/api/health
curl http://3.105.157.107/api/db-test
```

Both should return JSON. Then open:

- Storefront: `http://3.105.157.107/`
- Admin: `http://3.105.157.107/admin/login`

---

## 7. Updating the live site

```bash
cd ~/PFU_Inventory_Management_System
git pull

# API
cd backend
npm ci --omit=dev
sudo systemctl restart pfu-api

# Storefront
cd ../storefront
npm ci
npm run build
sudo rm -rf /var/www/pfu/storefront
sudo cp -r dist /var/www/pfu/storefront

# Admin
cd ../frontend
npm ci
npm run build
sudo rm -rf /var/www/pfu/admin
sudo cp -r dist /var/www/pfu/admin

sudo chown -R www-data:www-data /var/www/pfu
sudo nginx -t && sudo systemctl reload nginx
```

Hard-refresh the browser (`Ctrl+F5`) after a deploy so the old HTML/JS is not
kept in cache.

---

## 8. Why the images were broken, and what changed

Two separate problems:

1. **Product images** in the database were stored as
   `http://localhost:5000/uploads/products/...`. A browser on your PC tried to
   reach *its own* localhost, so nothing loaded. Nginx also had no `/uploads/`
   route, so even a corrected URL returned the SPA's `index.html`.
2. **Admin logo and login video** used root paths (`/images/...`,
   `/videos/...`). The admin is served from `/admin/`, so those paths pointed at
   the storefront, not the admin folder.

The code now:

- returns upload links as `/uploads/...` (works on localhost, an IP, or a
  domain without rewriting database rows),
- stores new uploads with the same relative paths,
- builds the admin with base `/admin/` and reads public assets through
  `import.meta.env.BASE_URL`.

**You still need the `/uploads/` Nginx block from `deploy/nginx/pfu.conf` and a
fresh backend + admin build** for the fix to appear on the server.

Verify an image after redeploying:

```bash
curl -I http://3.105.157.107/uploads/products/<some-file>.jpg
```

It must return `Content-Type: image/jpeg` (or `image/png`). If it returns
`text/html`, Nginx is still serving `index.html` instead of proxying uploads.

---

## 9. Backups

At minimum, back up the database and the uploads folder. Example daily cron:

```bash
crontab -e
```

```cron
0 2 * * * mysqldump -u root -p'YOUR_ROOT_PASSWORD' --single-transaction pfu_system > /home/ubuntu/backups/pfu_system-$(date +\%F).sql
15 2 * * * tar czf /home/ubuntu/backups/uploads-$(date +\%F).tar.gz -C /home/ubuntu/PFU_Inventory_Management_System/backend uploads
```

Copy backups off the instance occasionally (Lightsail snapshots or `scp`).

---

## 10. Adding HTTPS later

Let's Encrypt will **not** issue a certificate for a bare IP address. You need a
hostname. Options:

- Free subdomain: create one at DuckDNS, point it to `3.105.157.107`.
- Cheap domain: add an `A` record pointing to `3.105.157.107`.
- Cloudflare Tunnel if you do not want to manage Nginx TLS.

With a hostname pointed at the server:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-name.duckdns.org
```

Then update `backend/.env`:

```dotenv
STORE_ORIGIN=https://your-name.duckdns.org
ADMIN_ORIGIN=https://your-name.duckdns.org
PUBLIC_API_URL=https://your-name.duckdns.org
COOKIE_SECURE=true
```

and restart:

```bash
sudo systemctl restart pfu-api
```

---

## 11. Troubleshooting

| Symptom | Check |
| --- | --- |
| `502 Bad Gateway` | `sudo systemctl status pfu-api` and `sudo journalctl -u pfu-api -n 100` |
| API works, page data does not | Open DevTools → Network; requests should go to `/api/...`, not `localhost:5000` |
| Product images show a broken icon | `curl -I http://3.105.157.107/uploads/...` must return an image content type; check the `/uploads/` Nginx block |
| Admin logo/video missing | Rebuild the admin; `frontend/vite.config.js` must use base `/admin/`. Hard-refresh afterwards |
| Login succeeds but the session drops | Over HTTP, `COOKIE_SECURE` must be `false`; over HTTPS it must be `true` |
| Upload returns 413 | `client_max_body_size 25m;` is already in the Nginx config; reload Nginx |
| Old JS still loads | `Ctrl+F5`; also verify `/var/www/pfu/...` was replaced |
| Database connection failed | `mysql -u pfu_app -p pfu_system -e "SELECT 1"` and check `DB_*` in `backend/.env` |
| Out-of-memory during build | Add the 2 GB swap file from step 2 |
