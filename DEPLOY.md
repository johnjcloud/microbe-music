# Deploying Microbe Music to `microbemusic.coyne.cloud` (GCP VM + Nginx)

Microbe Music compiles its ClojureScript JI & generative engine into a self-contained ES module (`src/engine/generated/index.js`, committed to git) and exports a pure static Next.js bundle to `out/`. No Node or Java server needs to run in production—Nginx serves `out/` directly, matching `coyne.cloud`.

## Prerequisites
1. **DNS:** Add an `A` record for `microbemusic.coyne.cloud` pointing to your GCP VM's external IP (same IP as `coyne.cloud`).
2. **Permissions:** Ensure the `www-data` user can traverse `/home/jcoyne_home/microbe-music/out` (just like `/home/jcoyne_home/coyne-cloud/public`).

## On the GCP VM (`instance-20260307-170046`)

### 1. Clone & Build Static Export (Node only — Java not required)
```bash
cd /home/jcoyne_home
git clone git@github.com:JohnJCoyne/microbe-music.git
cd microbe-music
npm ci
npm run build:web
```
*(If you modify ClojureScript files under `cljs/` on the VM and have Java 17 installed, run `npm run build` instead of `npm run build:web`.)*

### 2. Enable Nginx Virtual Host
```bash
sudo cp deploy/nginx-microbemusic.coyne.cloud.conf /etc/nginx/sites-available/microbemusic.coyne.cloud
sudo ln -sf /etc/nginx/sites-available/microbemusic.coyne.cloud /etc/nginx/sites-enabled/microbemusic.coyne.cloud
sudo nginx -t && sudo systemctl reload nginx
```

### 3. Provision Let's Encrypt TLS via Certbot
```bash
sudo certbot --nginx -d microbemusic.coyne.cloud --redirect
```

### 4. Future Updates
```bash
cd /home/jcoyne_home/microbe-music
git pull
npm ci
npm run build:web
```
Because Nginx serves `/home/jcoyne_home/microbe-music/out` directly, no service reload is needed for content updates.
