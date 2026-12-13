# UrbanNest – Smart Property Management System

UrbanNest is a full-stack real estate platform that connects **Buyers**, **Sellers** and **Administrators**.
Buyers search and filter listings, save favourites, request site visits and report suspicious listings.
Sellers publish and manage their properties and respond to visit requests. Administrators manage users,
moderate listings and review fraud reports.

B.Tech Computer Science internship project.

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript (ES modules), Fetch API |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose 9 |
| Auth | JWT (httpOnly cookie or Bearer header), bcrypt |
| Maps | Leaflet + OpenStreetMap (no API key) |
| Testing | `node:test`, Supertest, mongodb-memory-server; Postman collection |

---

## 1. Prerequisites

- **Node.js 18.18 or newer** (developed and tested on Node 22): `node -v`
- **MongoDB 6 or newer**, using one of these options:
  - **Local install (macOS):** `brew tap mongodb/brew && brew install mongodb-community && brew services start mongodb-community`
  - **Local install (Windows/Linux):** install MongoDB Community Server from <https://www.mongodb.com/try/download/community> and start the service.
  - **Docker:** `docker run -d --name urbannest-mongo -p 27017:27017 mongo:7`
  - **MongoDB Atlas (cloud):** create a free cluster, add a database user, allow your IP, and copy the `mongodb+srv://…` connection string into `MONGODB_URI`.
- Git

## 2. Installation and first run

```bash
git clone <your-repo-url> urbannest
cd urbannest
npm install

cp .env.example .env            # Windows: copy .env.example .env
# Generate a JWT secret and paste it into JWT_SECRET in .env:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

npm run seed                    # loads demo users, 28 listings, bookings, favourites, reports
npm start                       # or: npm run dev  (auto-restart on file changes)
```

Open **http://localhost:3000**.

> On macOS, port 5000 is used by AirPlay Receiver, so UrbanNest defaults to port 3000. Change `PORT` in `.env` if needed.

## 3. Demo accounts (local development only)

Created by `npm run seed`. **Never use these passwords outside local development.**

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@urbannest.local` | `Admin@12345` |
| Seller | `rohan.mehta@example.com` (Delhi/Noida listings) | `Seller@123` |
| Seller | `ananya.iyer@example.com` (Bengaluru) | `Seller@123` |
| Seller | `vikram.rawat@example.com` (Dehradun) | `Seller@123` |
| Seller | `priya.kulkarni@example.com` (Mumbai/Pune) | `Seller@123` |
| Seller | `karan.malhotra@example.com` (owns the reported "suspicious" listing) | `Seller@123` |
| Buyer | `aarav.sharma@example.com` | `Buyer@123` |
| Buyer | `neha.gupta@example.com`, `arjun.nair@example.com`, `ishita.bose@example.com` | `Buyer@123` |
| Buyer (suspended) | `rahul.verma@example.com` | `Buyer@123` (login is refused) |

On `localhost` the login page shows shortcut buttons that fill in these credentials.
All people, phone numbers and listings are fictional. Emails use the reserved `example.com` domain.

### Creating an administrator

Public registration only allows buyer and seller accounts. Administrators are created by a script:

```bash
ADMIN_NAME="Your Name" ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='Str0ngPass!' npm run create-admin
```

(`npm run seed` also creates the demo admin from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.)

## 4. Environment variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `PORT` | no | `3000` | HTTP port |
| `NODE_ENV` | no | `development` | `production` enables secure cookies and hides error details |
| `MONGODB_URI` | yes | `mongodb://127.0.0.1:27017/urbannest` | MongoDB connection string |
| `JWT_SECRET` | **yes** | – | Signing secret, at least 32 characters. The server refuses to start without it |
| `JWT_EXPIRES_IN` | no | `7d` | Token lifetime |
| `BCRYPT_ROUNDS` | no | `10` | bcrypt cost factor |
| `MAX_UPLOAD_MB` | no | `5` | Maximum size per image |
| `UPLOAD_DIR` | no | `./uploads` | Where uploaded images are stored |
| `AUTH_RATE_LIMIT_MAX` | no | `20` | Failed login/register attempts per 15 min per IP (successful ones are not counted) |
| `API_RATE_LIMIT_MAX` | no | `600` | API requests per 15 min per IP |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | no | `admin@urbannest.local` / `Admin@12345` | Demo admin created by the seed script |
| `SEED_SELLER_PASSWORD` / `SEED_BUYER_PASSWORD` | no | `Seller@123` / `Buyer@123` | Demo passwords |

## 5. npm scripts

| Command | What it does |
|---|---|
| `npm start` | Start the server |
| `npm run dev` | Start with `node --watch` (restarts on changes) |
| `npm run seed` | **Deletes** all UrbanNest data in `MONGODB_URI` and inserts demo data (refuses in production without `--force`) |
| `npm run create-admin` | Create or promote an administrator (see above) |
| `npm test` | Run the automated API tests (starts its own temporary MongoDB, does not touch your data) |
| `npm run build:icons` | Regenerate `public/images/icons.svg` from Lucide icons |

The first `npm test` downloads a MongoDB binary (about 100 MB) through `mongodb-memory-server`. Later runs reuse it.

## 6. Project structure

```
urbannest/
├── server.js               # entry: validates config, connects MongoDB, starts HTTP server
├── app.js                  # Express app: security middleware, API routes, static frontend
├── config/                 # env.js (configuration), db.js (Mongoose connection)
├── models/                 # User, Property, Booking, Favourite, FraudReport
├── controllers/            # request handlers (business logic)
├── routes/                 # REST route definitions per resource
├── middleware/             # auth (JWT + roles), upload, sanitize, rate limits, errors
├── utils/                  # validation, ApiError, responses, JWT/cookies, dates
├── public/                 # frontend served by Express
│   ├── index.html          # homepage
│   ├── pages/              # properties, property, login, register, dashboards, 404
│   ├── css/                # base.css (design system), site.css, dashboard.css
│   ├── js/                 # api.js, auth.js, utils.js, components.js, listing.js, map.js, dashboard.js
│   │   └── pages/          # one script per page
│   └── images/             # property photos (Unsplash), icon sprite, CREDITS.md
├── uploads/                # seller-uploaded images (git-ignored)
├── scripts/                # seed.js, seedData.js, create-admin.js, build-icons.js, dev/build-postman.js
├── tests/                  # automated API tests
└── documentation/          # API, database, architecture, testing, audit, Postman collection, viva/ guides
```

## 7. Pages

| URL | Page |
|---|---|
| `/` | Homepage: hero search, featured listings, browse by type and city, how it works, about |
| `/properties` | Search with filters, sorting and pagination (query string is shareable) |
| `/property?id=…` | Property details: gallery, facts, amenities, map, seller, booking, favourite, report |
| `/login`, `/register` | Authentication |
| `/buyer` | Buyer dashboard: overview, browse, saved, bookings, reports, profile |
| `/seller` | Seller dashboard: overview, my properties, add/edit, booking requests, profile |
| `/admin` | Admin dashboard: overview, users, properties, fraud reports, bookings, profile |

## 8. Documentation

- [API reference](documentation/API.md)
- [Database schema](documentation/DATABASE.md)
- [Architecture and security](documentation/ARCHITECTURE.md)
- [Manual testing checklist](documentation/TESTING_CHECKLIST.md)
- Viva preparation: [technical guide](documentation/viva/TECHNICAL_GUIDE.md) (architecture, database, JWT, RBAC, workflows, security, with Mermaid diagrams), [40 viva questions](documentation/viva/VIVA_QUESTIONS.md) and a [5-minute demo script](documentation/viva/DEMO_SCRIPT.md)
- [Postman collection](documentation/UrbanNest.postman_collection.json): 66 requests with test assertions. Import it into Postman; each login request stores the JWT in the `token` variable. Against freshly seeded data the whole collection runs top to bottom in the Collection Runner (or `npx newman run documentation/UrbanNest.postman_collection.json`). Regenerate it with `node scripts/dev/build-postman.js`.
- [Image credits](public/images/CREDITS.md)

## 9. Testing

```bash
npm test
```

50 tests cover:
- Accounts: registration and login, duplicate emails, validation, cookie sessions, suspension, profile and
  password changes (including signing out other sessions).
- Access control: a route-by-role matrix over every protected endpoint (401 without a token, 403 for the wrong
  role), and seller ownership on every write endpoint.
- Listings: image upload validation, search, filters, sorting and pagination.
- Workflows: favourites, the booking lifecycle (accept, reject, complete, cancel), fraud reports, admin
  moderation and statistics.
- Data integrity: duplicate prevention under concurrent requests.
- Security: seller contact privacy, NoSQL-injection attempts, token tampering and forged role claims, security
  headers, and the seed script.

The results of the full technical audit, including the browser and restart checks that are not part of
`npm test`, are in [documentation/AUDIT_REPORT.md](documentation/AUDIT_REPORT.md).

## 10. Known limitations

- Image files are stored on the local disk (`uploads/`). A production deployment would use object storage.
- Map tiles come from the public OpenStreetMap tile server, which is meant for light use only. Heavy traffic needs a tile provider.
- There are no email notifications. Buyers and sellers see status changes in their dashboards.
- A seller can delete a listing that has pending fraud reports; the reports stay in the admin queue as "Deleted listing".
- The login page source contains the local demo credentials (the box is shown only on `localhost`). Remove it before any public deployment.
- The seed images are illustrative stock photos and do not show the fictional listings.

## 11. Third-party assets

- Property photos: [Unsplash License](https://unsplash.com/license); see `public/images/CREDITS.md`
- Icons: [Lucide](https://lucide.dev) (ISC License)
- Fonts: Inter and Source Serif 4 (SIL Open Font License), self-hosted via Fontsource
- Maps: [Leaflet](https://leafletjs.com) (BSD-2) and © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
