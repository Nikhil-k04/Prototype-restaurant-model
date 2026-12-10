# Ember & Oak — Restaurant Website & Reservation Platform

A wood-fired restaurant web application with an interactive 42-dish menu, mood-based concierge, photo gallery, optional guest accounts, and a Java Spring Boot reservation API.

## Project Structure

```text
Prototype-restaurant-model-main/
├── frontend/          # Static website (HTML, CSS, JS, menu data, dish & gallery photos)
├── backend/           # Java 25 + Spring Boot REST API (JPA, H2 local / MySQL prod)
├── scripts/
│   ├── start.mjs      # Runs frontend + backend together for local dev (`npm start`)
│   └── build.mjs      # Assembles deployable `dist/` bundle (`npm run build`)
├── dist/              # Generated deployable artifacts (S3 frontend + backend JAR)
└── package.json
```

## Run Locally (Frontend + Backend Together)

Requires **Node.js 18+** and **Java 25**.

```powershell
npm start
```

- **Frontend:** `http://localhost:3000`
- **Backend API:** `http://localhost:8080/api`
- **H2 Console:** `http://localhost:8080/h2-console`

Other scripts:
- `npm run frontend` — start only the static frontend server (`http://localhost:3000`)
- `npm run backend` — start only the Spring Boot API (`http://localhost:8080`)

## Build & Assemble for Production (`dist/`)

```powershell
npm run build
```

This creates:
- `dist/frontend/` — clean S3/CloudFront-ready static site (all active HTML, CSS, JS, and `images/`)
- `dist/backend/restaurant-booking-api.jar` — runnable Spring Boot JAR

To bake your production API URL into `dist/frontend/config.js` at build time:

```powershell
npm run build -- --api=https://api.yourdomain.com/api
```

### Deploy Frontend to AWS S3

```powershell
aws s3 sync dist/frontend s3://YOUR-BUCKET-NAME --delete
```

### Run Packaged Backend JAR (with MySQL / AWS RDS)

```powershell
java -jar dist/backend/restaurant-booking-api.jar --spring.profiles.active=mysql
```
