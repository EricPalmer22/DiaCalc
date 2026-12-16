# Deploying to Lightsail

DiaCalc runs on the same server as KandiMaker, set up the same way:

```
http://54.204.1.248  ->  nginx  ->  127.0.0.1:8091  (server.mjs, kept running by pm2)
```

`npm run deploy` runs the tests, builds, pushes `main` to GitHub, then has the server pull, rebuild
and restart. The server only gets what is committed.

## One-time setup

### 1. Put the code on GitHub (laptop)

Create an empty **public** repo named `DiaCalc` at <https://github.com/new>, with no README. Then:

```bash
cd ~/Repos/DiaCalc
git init
git checkout -b main
git config user.email "$(git -C ../KandiMaker config user.email)"
git add .
git commit -m "Initial commit"
git remote add origin git@github-personal:EricPalmer22/DiaCalc.git
git push -u origin main
```

### 2. Start the app (server)

```bash
ssh -i ~/.ssh/setback.pem ubuntu@54.204.1.248
```

Check the server first:

```bash
node -v                      # needs 20.19 or later in the 20 line, or 22.12 or later
sudo ss -tlnp | grep 8091    # should print nothing
```

If 8091 is taken, change it in `ecosystem.config.cjs` and `deploy/nginx-diacalc.conf`, then commit and
push.

```bash
git clone https://github.com/EricPalmer22/DiaCalc.git ~/DiaCalc
~/DiaCalc/scripts/server-update.sh
```

It should end with `DiaCalc is serving on port 8091`.

### 3. Add the nginx site (server)

```bash
sudo cp ~/DiaCalc/deploy/nginx-diacalc.conf /etc/nginx/sites-available/diacalc
sudo ln -s /etc/nginx/sites-available/diacalc /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

Open <http://54.204.1.248>. Type the `http://`, because `https://` on the bare IP shows KandiMaker.

### 4. Check it restarts after a reboot (server)

```bash
systemctl is-enabled pm2-ubuntu
```

If that doesn't print `enabled`, run `pm2 startup systemd`, run the `sudo` command it prints, then run
`pm2 save`.

### 5. Set up deploys (laptop)

`scripts/deploy.env` holds the server address and key path, and is not committed. On a new laptop, copy
`scripts/deploy.env.example` to `scripts/deploy.env` and fill it in.

## Every deploy after that

Commit to `main`, then:

```bash
npm run deploy
```

## Adding a domain and HTTPS later

This can be a new domain or a free subdomain of one you own, such as `diacalc.kandimaker.com`.

1. In the domain's DNS, create an **A** record for the hostname with the value `54.204.1.248`. Check it
   with `dig +short YOUR.DOMAIN`.
2. On the server:

```bash
sudo sed -i 's/server_name .*/server_name YOUR.DOMAIN;/' /etc/nginx/sites-available/diacalc
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d YOUR.DOMAIN
```

Certbot edits `/etc/nginx/sites-available/diacalc`. Make later changes there, because copying the repo
file over it would remove HTTPS.

## When something goes wrong (server)

```bash
pm2 status
pm2 logs diacalc
sudo tail /var/log/nginx/diacalc.error.log
```

To undo a bad release, run `git revert <sha>` on your laptop and deploy again.
