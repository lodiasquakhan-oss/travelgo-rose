# TravelGo Rose

TravelGo Rose is the full TravelGo experience in this repository: flights, trains, buses, hotels, search, booking references, cancellations, alerts, meetups, maps, and the Rose AI assistant. The browser UI is React/Vite and the production web server is the Node/Express `server.ts` entry point.

## Run locally

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:3000`. The demo runtime creates `data/travelgo.sqlite` locally. Do not commit that database, cookies, or secrets.

## AWS hosting target

The checked-in deployment files target a single Amazon Linux 2023 EC2 instance:

```text
Browser -> Security Group (80/443) -> Nginx -> TravelGo Node/Express (3000)
                                                   |-> SQLite on EBS (demo persistence)
                                                   \-> SNS adapter when configured
```

This is an AWS-hostable demo deployment. The current `server.ts` runtime uses SQLite for the app data path; it does not pretend SQLite is DynamoDB. The repository also contains `flask_aws_backend/` with DynamoDB/SNS booking services for the AWS coursework path. If DynamoDB is mandatory for production, deploy that Flask service separately and point the frontend API at it, or migrate `server/db.ts` to DynamoDB before go-live.

## EC2 deployment

1. Create an Amazon Linux 2023 EC2 instance. Attach an instance profile that can read the GitHub repository through your chosen delivery method and, if used, publish only to the TravelGo SNS topic. Allow SSH 22 only from your IP and HTTP 80/HTTPS 443 from the internet.
2. Connect over SSH and install Node.js 22, Git, and Nginx:

```bash
sudo dnf update -y
sudo dnf install -y git nginx
curl -fsSL https://rpm.nodesource.com/setup_22.x | sudo bash -
sudo dnf install -y nodejs
sudo mkdir -p /opt/travelgo-rose
sudo chown -R ec2-user:ec2-user /opt/travelgo-rose
git clone https://github.com/lodiasquakhan-oss/travelgo-rose.git /opt/travelgo-rose
cd /opt/travelgo-rose
npm ci || npm install
```

3. Create `/etc/travelgo-rose.env` with a real random session secret. Keep this file outside Git:

```text
NODE_ENV=production
PORT=3000
APP_URL=https://YOUR_DOMAIN
SESSION_SECRET=replace-with-at-least-64-random-characters
ADMIN_EMAIL=YOUR_ADMIN_EMAIL
ADMIN_PASSCODE=replace-with-a-long-admin-passcode
VITE_GOOGLE_MAPS_API_KEY=
SNS_TOPIC_ARN=
```

4. Install the service and reverse proxy:

```bash
sudo cp deploy/travelgo-rose.service /etc/systemd/system/travelgo-rose.service
sudo cp deploy/nginx-travelgo.conf /etc/nginx/conf.d/travelgo.conf
sudo nginx -t
sudo systemctl daemon-reload
sudo systemctl enable --now travelgo-rose
sudo systemctl enable --now nginx
curl http://127.0.0.1:3000/api/health
```

5. For HTTPS, point DNS at the instance or load balancer and use ACM with an Application Load Balancer, or use Certbot on the instance. Set `APP_URL` to the final HTTPS URL and restart the service.

## Updates

```bash
cd /opt/travelgo-rose
git pull --ff-only origin main
npm ci || npm install
sudo systemctl restart travelgo-rose
sudo journalctl -u travelgo-rose -n 100 --no-pager
```

## GitHub safety

The repository intentionally ignores `.env*` except `.env.example`, local SQLite files, build output, and logs. Use GitHub sign-in or Git Credential Manager; never place a personal access token in a remote URL.

## Verification

- `GET /api/health` returns `ok: true`.
- The home screen loads at `/` and browser routes still load after refresh through Nginx's SPA fallback.
- Registration, sign-in, search, booking, cancellation, and alerts work with synthetic data.
- `sudo systemctl status travelgo-rose` is active and `sudo nginx -t` passes.
- SNS email endpoints are confirmed before delivery is expected; an accepted publish call is not proof of inbox delivery.
