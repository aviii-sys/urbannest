# UrbanNest: Technical Guide for the Demonstration and Viva

This guide explains how UrbanNest works, using the code that is actually in this repository. Every section
names the files to open. Links of the form `file.js#L29` point to the line where the code starts. Line numbers
were checked on 13 December 2026 and may move slightly if the code changes.

**Companion documents:**
- [VIVA_QUESTIONS.md](VIVA_QUESTIONS.md): 40 likely viva questions with answers.
- [DEMO_SCRIPT.md](DEMO_SCRIPT.md): a timed 5-minute live demonstration.
- [../API.md](../API.md), [../DATABASE.md](../DATABASE.md) and [../AUDIT_REPORT.md](../AUDIT_REPORT.md): reference material.

> **How to use this guide.** Read a section, open the linked file, and try to explain the code aloud in your own
> words. Examiners often ask you to open a file and walk through it. Knowing *where* the code is and *why* it is
> written that way matters more than memorising answers.

---

## Contents

1. [Objective and problem statement](#1-objective-and-problem-statement)
2. [Why UrbanNest was developed](#2-why-urbannest-was-developed)
3. [System architecture](#3-system-architecture)
4. [Frontend architecture](#4-frontend-architecture)
5. [Backend architecture](#5-backend-architecture)
6. [MongoDB database design](#6-mongodb-database-design)
7. [Relationships between the five collections](#7-relationships-between-the-five-collections)
8. [RESTful API implementation](#8-restful-api-implementation)
9. [JWT authentication workflow](#9-jwt-authentication-workflow)
10. [Role-based access control](#10-role-based-access-control)
11. [CRUD operations](#11-crud-operations)
12. [Property searching and filtering](#12-property-searching-and-filtering)
13. [Map integration](#13-map-integration)
14. [Booking workflow](#14-booking-workflow)
15. [Favourite properties](#15-favourite-properties)
16. [Fraud reporting](#16-fraud-reporting)
17. [Security measures](#17-security-measures)
18. [Testing with Postman (and automated tests)](#18-testing-with-postman-and-automated-tests)
19. [Challenges and solutions](#19-challenges-and-solutions)
20. [Limitations and future scope](#20-limitations-and-future-scope)

---

## 1. Objective and problem statement

**Problem.** People looking for a flat, house, plot or office in Indian cities usually face three problems:

1. Listings are scattered, and many lack a clear price, area or exact location.
2. Arranging a site visit means phone calls and messages, with no record of who agreed to what.
3. Fake listings (for example a "sea-view flat in Bandra for ₹85 lakh") are common, and there is often no way to
   report them.

**Objective.** Build a web application where:

- **sellers** (owners) publish listings with photos, amenities and a map location, and manage visit requests;
- **buyers and tenants** search and filter listings, save favourites, request site visits and report suspicious
  listings;
- **administrators** moderate the platform: review reports, remove listings and suspend accounts;
- all data is stored in MongoDB, and every permission is enforced by the server, not just hidden in the page.

**Scope.** Six cities in the demo data (Dehradun, Delhi, Bengaluru, Mumbai, Pune and Noida); property types
apartment, independent house, villa, plot, commercial and studio; for sale or for rent. Prices are in Indian
rupees and shown in lakh and crore.

## 2. Why UrbanNest was developed

- **Learning goal:** to build a complete full-stack application *without* a frontend framework. This shows
  understanding of the fundamentals: the DOM, `fetch`, HTTP, REST, sessions, database modelling and security.
- **Realistic workflow:** property search, booking and moderation together exercise everything an internship
  project should show:
  - relations between collections;
  - authentication and authorisation;
  - file uploads and maps;
  - validation and error handling;
  - testing.
- **Mandated stack:** HTML5, CSS3, vanilla JavaScript, Node.js, Express.js, MongoDB with Mongoose, JWT, bcrypt
  and REST. No React, Vue, Angular, TypeScript or Tailwind.

## 3. System architecture

UrbanNest is a **three-tier** application: a browser client, an Express server, and a MongoDB database. The same
Express server delivers both the static frontend files and the JSON REST API, so everything runs on one origin
(`http://localhost:3000`).

```mermaid
flowchart LR
  subgraph Client["Browser: HTML5, CSS3, vanilla JavaScript ES modules"]
    P["Pages<br/>home, properties, property,<br/>login, register, 3 dashboards"]
    A["js/api.js<br/>fetch wrapper"]
    L["Leaflet map"]
  end

  subgraph Server["Node.js + Express 5 (app.js)"]
    S["Static files<br/>public/, /vendor, /uploads"]
    M["Middleware<br/>helmet, JSON parser, cookies,<br/>sanitize, rate limit"]
    R["Routers<br/>/api/auth, users, properties,<br/>bookings, favourites, reports, admin"]
    AU["auth.js<br/>protect + authorize"]
    C["Controllers"]
    MO["Mongoose models"]
    E["errorHandler"]
  end

  DB[("MongoDB<br/>users, properties, bookings,<br/>favourites, fraudreports")]
  OSM["OpenStreetMap<br/>tile server"]
  FS[("uploads/ folder<br/>property photos")]

  P --> A
  A -- "HTTP JSON + httpOnly JWT cookie" --> M
  P -- "GET pages, CSS, JS" --> S
  M --> R --> AU --> C --> MO --> DB
  C -. "errors" .-> E
  C -- "multer saves files" --> FS
  L -- "map tiles" --> OSM
```

**Request life cycle (example: a buyer saves a favourite):**

1. The browser calls `api.post('/api/favourites', { propertyId })` ([public/js/api.js](../../public/js/api.js#L14)).
   The JWT cookie is sent automatically.
2. Express runs the global middleware in order ([app.js](../../app.js#L43)):
   - JSON body parser;
   - cookie parser;
   - NoSQL-injection sanitiser;
   - API rate limiter.
3. The favourites router runs `protect` (who are you?) then `authorize('buyer')` (are you allowed?)
   ([routes/favouriteRoutes.js](../../routes/favouriteRoutes.js)).
4. The controller validates the body, writes to MongoDB through the `Favourite` model and replies with
   `{ success: true, data, message }`.
5. If anything throws, Express 5 forwards the error to the central `errorHandler`
   ([middleware/errorHandler.js](../../middleware/errorHandler.js#L16)), which replies with a consistent JSON
   error.

**Folder structure:**

| Folder / file | Responsibility |
|---|---|
| [server.js](../../server.js) | Entry point: validates config, connects to MongoDB, starts listening |
| [app.js](../../app.js) | Builds the Express app: middleware, routes, static files, page routes, error handler |
| [config/](../../config) | `env.js` (all settings from `.env`) and `db.js` (Mongoose connection) |
| [routes/](../../routes) | One router per resource: maps URL + method to middleware and controller |
| [controllers/](../../controllers) | Business logic for each resource |
| [models/](../../models) | Mongoose schemas for the five collections |
| [middleware/](../../middleware) | Auth, sanitising, uploads, rate limiting, errors |
| [utils/](../../utils) | Validation, tokens, dates, response helpers, `ApiError` |
| [public/](../../public) | Frontend: `index.html`, `pages/*.html`, `css/`, `js/`, `images/` |
| [scripts/](../../scripts) | `seed.js` (demo data), `create-admin.js`, `build-icons.js` |
| [tests/](../../tests) | 50 automated API tests |
| [documentation/](..) | API, database, architecture, audit, Postman collection and this guide |

`app.js` only *builds* the app and `server.js` *starts* it. This split lets the tests import `app.js` and send
requests to it without opening a network port.

## 4. Frontend architecture

**Technologies:** HTML5 pages, three CSS files and native **ES modules** (`<script type="module">`). There is no
build step, no bundler and no framework.

| Part | File | What it does |
|---|---|---|
| Pages | [public/index.html](../../public/index.html), [public/pages/](../../public/pages) | Static HTML shells. Express serves clean URLs such as `/properties` and `/buyer` ([app.js](../../app.js#L67)) |
| Page scripts | [public/js/pages/](../../public/js/pages) | One module per page (`home.js`, `property.js`, `seller.js` …) |
| API client | [public/js/api.js](../../public/js/api.js#L14) | Wraps `fetch`, sends cookies, turns error responses into an `ApiError` with field errors |
| Safe templating | [public/js/utils.js](../../public/js/utils.js#L33) | `html` tagged template that HTML-escapes every value (XSS protection) |
| Shared components | [public/js/components.js](../../public/js/components.js) | Header, footer, property card, loading skeletons, empty states, pagination, favourite button |
| Listing component | [public/js/listing.js](../../public/js/listing.js#L35) | Filters, sorting, chips, results grid, pagination; reused by the public page and the buyer dashboard |
| Dashboard shell | [public/js/dashboard.js](../../public/js/dashboard.js#L10) | Sidebar and a small hash router (`/seller#/bookings/pending`) |
| Maps | [public/js/map.js](../../public/js/map.js) | Leaflet view map and location picker |
| Session helper | [public/js/auth.js](../../public/js/auth.js) | `getCurrentUser()`, `requireRole()`, safe redirects |
| Styles | [public/css/base.css](../../public/css/base.css), `site.css`, `dashboard.css` | Design tokens and components, public pages, dashboards |

**How a page renders data (example: the homepage).** [home.js](../../public/js/pages/home.js#L33) calls
`GET /api/properties/summary` and fills the counts, type tiles and city tiles. No number on the page is typed into
the HTML; the HTML only has a `–` placeholder.

**The `html` template and XSS.** Without a framework, the main risk is inserting user text with `innerHTML`.
UrbanNest uses a tagged template that escapes every interpolated value:

```js
// public/js/utils.js (lines 17–37)
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const renderValue = (v) => {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof SafeHtml) return v.value;
  if (Array.isArray(v)) return v.map(renderValue).join('');
  return escapeHtml(v);
};

export function html(strings, ...values) {
  let out = '';
  strings.forEach((s, i) => { out += s + (i < values.length ? renderValue(values[i]) : ''); });
  return new SafeHtml(out);
}
```

So `` html`<h3>${p.title}</h3>` `` is always safe, even if a seller types `<script>` into the title. Only
values that were themselves built with `html` (a `SafeHtml` object), or that are wrapped in `raw()` for fixed,
trusted markup such as icons, are inserted without escaping. The test
"HTML in user content is stored as plain text" in [security.test.js](../../tests/security.test.js#L31) covers the
server side; the escaping itself happens in the browser.

**Dashboards and the hash router.** Each dashboard is one HTML page. [dashboard.js](../../public/js/dashboard.js#L61)
reads `location.hash` (for example `#/bookings/pending`), highlights the sidebar link and calls the matching view
function. Each route gets a *fresh* view element ([line 67](../../public/js/dashboard.js#L67)), so event
listeners from the previous view never pile up (see challenge 6).

**Frontend role checks are only for convenience.** `requireRole('seller')` ([auth.js](../../public/js/auth.js#L25))
redirects a buyer away from `/seller`, but security comes from the server (section 10). Even if someone changed
the JavaScript, the API would still answer 403.

## 5. Backend architecture

The backend follows a **route → middleware → controller → model** structure (similar to MVC, where the "view" is
the JSON response and the separate frontend).

```js
// app.js (lines 43–57)
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(sanitizeRequest);

// ---- REST API ----
app.use('/api', apiLimiter);
app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/properties', require('./routes/propertyRoutes'));
app.use('/api/bookings', require('./routes/bookingRoutes'));
app.use('/api/favourites', require('./routes/favouriteRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api', apiNotFound);
```

**Important building blocks:**

- **Validation** ([utils/validation.js](../../utils/validation.js#L13)): a small `Validator` class with chainable
  rules (`.string()`, `.email()`, `.number()`, `.oneOf()`, `.objectId()` …). It collects every error as
  `{ field, message }`, so the form can show each message next to the right input. `result()` throws a 422 error
  if anything failed.
- **Errors** ([utils/ApiError.js](../../utils/ApiError.js)): controllers simply `throw ApiError.notFound(...)` or
  `ApiError.forbidden(...)`. Express 5 catches errors thrown in `async` functions automatically and passes them to
  [errorHandler](../../middleware/errorHandler.js#L16). The handler also converts Mongoose errors (validation,
  invalid id, duplicate key `11000`), multer upload errors and malformed JSON into clean messages, and hides
  internal details in production.
- **Consistent responses** ([utils/respond.js](../../utils/respond.js)): success is always
  `{ success: true, data, message?, pagination? }`; failure is `{ success: false, message, errors? }`.
- **Configuration** ([config/env.js](../../config/env.js)): every secret and limit comes from `.env`. The server
  refuses to start if `JWT_SECRET` is missing or shorter than 32 characters.

## 6. MongoDB database design

MongoDB stores **documents** (JSON-like objects) in **collections**. Mongoose adds schemas, validation, defaults
and indexes on top. There are five collections, one per model in [models/](../../models):

| Collection | Model file | Key fields |
|---|---|---|
| `users` | [User.js](../../models/User.js) | `name`, `email` (unique, lowercase), `password` (bcrypt hash, `select: false`), `phone`, `role` (buyer/seller/admin), `status` (active/suspended), `lastLoginAt`, `passwordChangedAt` |
| `properties` | [Property.js](../../models/Property.js) | `title`, `description`, `seller` → User, `propertyType`, `listingType` (sale/rent), `price` (₹; monthly rent for rentals), `address`, `city`, `state`, `latitude`, `longitude`, `area` (sq ft), `bedrooms`, `bathrooms`, `amenities[]`, `images[]`, `status` (active/inactive/removed), `featured` |
| `bookings` | [Booking.js](../../models/Booking.js) | `buyer` → User, `property` → Property, `seller` → User, `visitDate`, `visitTime` (HH:MM), `message`, `status` (pending/accepted/rejected/cancelled/completed), `sellerNote` |
| `favourites` | [Favourite.js](../../models/Favourite.js) | `buyer` → User, `property` → Property |
| `fraudreports` | [FraudReport.js](../../models/FraudReport.js) | `reporter` → User, `property` → Property, `reason`, `description`, `status` (pending/resolved/dismissed), `adminNotes`, `reviewedBy` → User, `reviewedAt` |

Every schema uses `{ timestamps: true }`, so MongoDB documents get `createdAt` and `updatedAt` automatically.

**Design decisions to explain:**

- **References, not embedding.** A booking stores the *id* of the property instead of a copy, because property
  details change (price, title). `populate()` fills in the details when reading.
- **`seller` is stored on bookings** even though it could be found through the property. This small duplication
  lets the seller query their bookings directly, without a join (`Booking.find({ seller: req.user._id })`).
- **Soft delete for moderation.** An admin "remove" sets `status: 'removed'` instead of deleting, so reports keep
  their context. A seller's own delete is a real delete, because the seller owns that data.
- **Indexes** speed up the common queries and enforce rules:

```js
// models/Favourite.js (line 12): a buyer can save a property only once
favouriteSchema.index({ buyer: 1, property: 1 }, { unique: true });

// models/Booking.js (lines 23–26): only one *pending* request per buyer per property
bookingSchema.index(
  { buyer: 1, property: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' }, name: 'one_pending_per_buyer_property' }
);
```

A **partial unique index** applies the uniqueness rule only to documents that match the filter. Old cancelled or
completed bookings do not stop a buyer from booking the same property again later.
[Property.js](../../models/Property.js#L47) has compound indexes on `status` plus `createdAt`, `price`, `city`
and type, which match the search and sort options.

**Password hashing in the model:**

```js
// models/User.js (lines 33–38)
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, config.bcryptRounds);
  // Back-dated by one second so the token issued right after the change (iat is in whole seconds) stays valid.
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
});
```

The hash is never sent to the browser, for two reasons: `select: false` keeps it out of queries, and the
`toJSON` transform deletes it ([line 45](../../models/User.js#L45)).

## 7. Relationships between the five collections

```mermaid
erDiagram
  USER ||--o{ PROPERTY : "lists (seller)"
  USER ||--o{ BOOKING : "requests (buyer)"
  USER ||--o{ BOOKING : "receives (seller)"
  PROPERTY ||--o{ BOOKING : "is visited in"
  USER ||--o{ FAVOURITE : "saves (buyer)"
  PROPERTY ||--o{ FAVOURITE : "is saved in"
  USER ||--o{ FRAUDREPORT : "files (reporter)"
  USER |o--o{ FRAUDREPORT : "reviews (admin)"
  PROPERTY ||--o{ FRAUDREPORT : "is reported in"

  USER {
    ObjectId _id
    string name
    string email "unique"
    string password "bcrypt hash"
    string role "buyer | seller | admin"
    string status "active | suspended"
  }
  PROPERTY {
    ObjectId _id
    ObjectId seller "ref User"
    string title
    number price
    string city
    number latitude
    number longitude
    string status "active | inactive | removed"
  }
  BOOKING {
    ObjectId _id
    ObjectId buyer "ref User"
    ObjectId seller "ref User"
    ObjectId property "ref Property"
    date visitDate
    string visitTime
    string status
  }
  FAVOURITE {
    ObjectId buyer "ref User"
    ObjectId property "ref Property"
  }
  FRAUDREPORT {
    ObjectId reporter "ref User"
    ObjectId property "ref Property"
    string reason
    string status "pending | resolved | dismissed"
    ObjectId reviewedBy "ref User"
  }
```

In plain words:

- One **seller** has many **properties** (one-to-many: `Property.seller`).
- **Bookings** connect a buyer, a property and that property's seller. Many buyers can book the same property,
  and one buyer can book many properties.
- **Favourites** are a *many-to-many* link between buyers and properties. The `favourites` collection is the
  "join table", with a unique index on the pair.
- **Fraud reports** link a reporting buyer to a property, and record which admin reviewed it.

**What happens to related data when a property changes:**

| Event | Effect | Code |
|---|---|---|
| Seller deletes a property | Its favourites are deleted; open bookings become `cancelled` with a note; uploaded photos are deleted from disk | [deleteProperty](../../controllers/propertyController.js#L274) |
| Admin removes a property | `status: 'removed'`; open bookings cancelled | [adminController](../../controllers/adminController.js#L129) |
| Admin suspends a seller | Their listings disappear from public search (filtered by `suspendedSellerIds()`); they cannot log in | [propertyController](../../controllers/propertyController.js#L28) |

## 8. RESTful API implementation

REST means that URLs name **resources** (properties, bookings) and HTTP **methods** say what to do with them:
`GET` reads, `POST` creates, `PATCH` updates part of a resource, `DELETE` deletes. The server keeps no session
state in memory; each request carries its own JWT.

| Resource | Base path | Router |
|---|---|---|
| Authentication | `/api/auth` | [authRoutes.js](../../routes/authRoutes.js) |
| Profile and dashboard stats | `/api/users` | [userRoutes.js](../../routes/userRoutes.js) |
| Properties | `/api/properties` | [propertyRoutes.js](../../routes/propertyRoutes.js) |
| Bookings | `/api/bookings` | [bookingRoutes.js](../../routes/bookingRoutes.js) |
| Favourites | `/api/favourites` | [favouriteRoutes.js](../../routes/favouriteRoutes.js) |
| Fraud reports | `/api/reports` | [reportRoutes.js](../../routes/reportRoutes.js) |
| Administration | `/api/admin` | [adminRoutes.js](../../routes/adminRoutes.js) |

The complete endpoint list with request bodies is in [../API.md](../API.md).

**Status codes used consistently:**

| Code | Meaning |
|---|---|
| 200 / 201 | OK / Created |
| 400 | Bad request (for example, an impossible status change) |
| 401 | Not logged in, or invalid token |
| 403 | Logged in but not allowed (wrong role, not the owner, suspended) |
| 404 | Not found |
| 409 | Duplicate (email, booking, report) |
| 413 | File too large |
| 422 | Validation failed (with field errors) |
| 429 | Rate limit exceeded |

**Route order matters.** In [propertyRoutes.js](../../routes/propertyRoutes.js), `/mine`, `/summary` and `/meta`
are declared *before* `/:id`. Otherwise Express would treat the word "mine" as a property id.

## 9. JWT authentication workflow

A **JWT (JSON Web Token)** is a signed string with three parts: header, payload and signature. UrbanNest puts the
user id (`sub`) and role in the payload and signs it with the secret from `.env` using HMAC-SHA256. Anyone can
*read* a JWT, but nobody can *change* it without the secret, because the signature would no longer match.

```mermaid
sequenceDiagram
  autonumber
  actor U as User (browser)
  participant F as login.js
  participant E as Express /api/auth/login
  participant DB as MongoDB (users)

  U->>F: Enter email and password, submit
  F->>E: POST /api/auth/login {email, password}
  E->>E: authLimiter (max 20 failed attempts / 15 min) and validation
  E->>DB: User.findOne({ email }).select('+password')
  DB-->>E: user document with bcrypt hash
  E->>E: bcrypt.compare(password, hash)
  alt wrong email or password
    E-->>F: 401 "Invalid email or password."
  else account suspended
    E-->>F: 403 "Your account has been suspended."
  else valid
    E->>E: signToken(user): JWT {sub, role}, HS256, expires in 7 days
    E-->>F: 200 + Set-Cookie un_token (httpOnly, SameSite=Strict) + {user, token, redirect}
    F->>U: Redirect to /buyer, /seller or /admin
  end

  Note over U,E: Every later request
  U->>E: GET /api/bookings/mine (cookie sent automatically)
  E->>E: protect: verify signature and expiry
  E->>DB: User.findById(payload.sub)
  E->>E: Reject if missing, suspended, or token older than passwordChangedAt
  E->>E: authorize('buyer'): check the role from the database
  E-->>U: 200 data, or 401 / 403
```

**The code:**

```js
// utils/token.js (lines 6–28; the verifyToken function in between is skipped)
function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
    algorithm: 'HS256'
  });
}
// …
/**
 * The browser keeps the JWT in an httpOnly cookie, so page scripts (and any
 * injected script) can never read it. SameSite=Strict blocks cross-site
 * requests from carrying the cookie (CSRF protection).
 */
const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: config.isProduction,
  maxAge: SEVEN_DAYS_MS,
  path: '/'
});
```

`secure: config.isProduction` means the cookie is sent only over HTTPS when the app runs in production.

```js
// middleware/auth.js (lines 13–43)
async function loadUser(token) {
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return null;
  }
  // The role and status are always read from the database, never trusted from the token,
  // so suspensions and role changes take effect immediately.
  const user = await User.findById(payload.sub);
  // A token issued before the last password change is no longer valid.
  if (user && user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime()) return null;
  return user;
}

/** Require a valid, active user. Sets req.user. */
async function protect(req, res, next) {
  const token = extractToken(req);
  if (!token) throw ApiError.unauthorized();
  const user = await loadUser(token);
  if (!user) {
    clearAuthCookie(res);
    throw ApiError.unauthorized('Your session has expired. Please log in again.');
  }
  if (user.status !== 'active') {
    clearAuthCookie(res);
    throw ApiError.forbidden('Your account has been suspended. Please contact support.');
  }
  req.user = user;
  next();
}
```

**Points worth explaining:**

- **Two ways to send the token.** The browser uses the httpOnly cookie. Postman and scripts can use the
  `Authorization: Bearer` header, because login also returns the token in the response body
  ([extractToken](../../middleware/auth.js#L7)).
- **The database is the source of truth.** The role and status are re-read from MongoDB on every request. A
  suspension therefore takes effect immediately, and a token with a forged role claim gains nothing (an automated
  test checks this).
- **Logout** clears the cookie ([authController.js](../../controllers/authController.js#L59)).
- **Changing the password** signs out other devices: older tokens are rejected because of `passwordChangedAt`.
- **Login timing.** [login](../../controllers/authController.js#L39) compares against a dummy hash when the email
  does not exist, so the response time does not reveal which emails are registered.
- **Admins cannot register through the website.** `register` accepts only `buyer` or `seller`
  ([line 18](../../controllers/authController.js#L18)). Admin accounts are created by `npm run seed` or
  `npm run create-admin`.

## 10. Role-based access control

There are three roles: **buyer**, **seller** and **admin**. Access is checked in two layers on the server.

**Layer 1: role, at the router.**

```js
// middleware/auth.js (lines 56–63)
function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw ApiError.forbidden(`This action is only available to ${roles.join(' or ')} accounts.`);
    }
    next();
  };
}

// routes/bookingRoutes.js
router.use(protect);
router.post('/', authorize('buyer'), c.createBooking);
router.get('/mine', authorize('buyer'), c.getMyBookings);
router.patch('/:id/cancel', authorize('buyer'), c.cancelBooking);
router.get('/received', authorize('seller'), c.getReceivedBookings);
router.patch('/:id/status', authorize('seller'), c.updateBookingStatus);

// routes/adminRoutes.js: one line protects every admin route
router.use(protect, authorize('admin'));
```

**Layer 2: ownership, in the controller.** Being a seller is not enough to edit *any* property. The seller must
own it:

```js
// controllers/propertyController.js (lines 223–229)
async function loadOwnedProperty(id, user) {
  assertId(id, 'Property');
  const property = await Property.findById(id);
  if (!property) throw ApiError.notFound('Property not found.');
  if (!property.seller.equals(user._id)) throw ApiError.forbidden('You can only manage your own properties.');
  return property;
}
```

The same idea appears for bookings: only the booking's buyer can cancel it
([cancelBooking](../../controllers/bookingController.js#L91)), and only the property's seller can accept or reject
it ([updateBookingStatus](../../controllers/bookingController.js#L108)).

**Permission summary:**

| Action | Guest | Buyer | Seller | Admin |
|---|---|---|---|---|
| Browse and search listings | ✓ | ✓ | ✓ | ✓ |
| Save favourites, request visits, report listings | | ✓ | | |
| Create, edit, unpublish and delete *own* listings; accept or reject visits | | | ✓ | |
| See seller phone and email | | after an accepted visit | own listings | ✓ |
| Moderate reports, remove listings, suspend users, view statistics | | | | ✓ |

[tests/audit.test.js](../../tests/audit.test.js) checks this table automatically. It calls all 30 protected routes
without a token (expects 401) and with every wrong role (expects 403).

## 11. CRUD operations

CRUD means Create, Read, Update, Delete. Properties are the main example:

| Operation | HTTP | Controller | Notes |
|---|---|---|---|
| **Create** | `POST /api/properties` (multipart form) | [createProperty](../../controllers/propertyController.js#L211) | Validates all fields; photos are saved by multer; `seller` is set from `req.user`, never from the form |
| **Read** (list) | `GET /api/properties?...` | [listProperties](../../controllers/propertyController.js#L72) | Public search with filters, sort and pagination |
| **Read** (one) | `GET /api/properties/:id` | [getProperty](../../controllers/propertyController.js#L128) | Also returns viewer context (saved? booked? reported?) and similar listings |
| **Read** (mine) | `GET /api/properties/mine` | [getMyProperties](../../controllers/propertyController.js#L289) | All of the seller's listings with booking counts |
| **Update** | `PATCH /api/properties/:id` | [updateProperty](../../controllers/propertyController.js#L232) | Partial update; keeps chosen photos, adds new ones, deletes removed files |
| **Update status** | `PATCH /api/properties/:id/status` | [updatePropertyStatus](../../controllers/propertyController.js#L264) | Publish or unpublish |
| **Delete** | `DELETE /api/properties/:id` | [deleteProperty](../../controllers/propertyController.js#L274) | Cleans up favourites, bookings and photo files |

```js
// controllers/propertyController.js (lines 211–220)
async function createProperty(req, res) {
  const data = validateProperty(req.body);
  const property = await Property.create({
    ...data,
    seller: req.user._id,
    images: imageUrls(req.files),
    status: data.status || 'active'
  });
  return created(res, property, { message: 'Property listed successfully.' });
}
```

The seller form ([seller.js](../../public/js/pages/seller.js#L155)) sends a `FormData` object with
`api.postForm()` / `api.patchForm()`, because it contains files. **Other CRUD in the project:**
- Users: register, profile update, password change, admin status change.
- Bookings: create, list, cancel, status update.
- Favourites: add, list, remove.
- Reports: create, list, review.

## 12. Property searching and filtering

All filtering happens **on the server**, so it works on the whole database, not only on the page that is loaded.

**Frontend** ([listing.js](../../public/js/listing.js#L35)):
- The filter form updates a `state` object. Typing in the search box is debounced by 350 ms
  ([line 204](../../public/js/listing.js#L204)), so a request is sent only when the user pauses.
- `load()` ([line 132](../../public/js/listing.js#L132)) calls `GET /api/properties` with the state, and on the
  public page also writes it into the URL with `history.replaceState`. A filtered search can therefore be
  bookmarked or shared.
- A `requestId` counter ignores slow responses that arrive after a newer request.

**Backend** ([buildPublicFilter](../../controllers/propertyController.js#L36)) turns query parameters into a
MongoDB filter:

```js
// controllers/propertyController.js (lines 36–50; the rest of the function is summarised in the table below)
async function buildPublicFilter(query) {
  const filter = { status: 'active' };
  const hidden = await suspendedSellerIds();
  if (hidden.length) filter.seller = { $nin: hidden };

  const text = q(query, 'q');
  if (text) {
    const rx = new RegExp(escapeRegex(text.slice(0, 80)), 'i');
    filter.$or = [{ title: rx }, { city: rx }, { address: rx }, { state: rx }];
  }
  const city = q(query, 'city');
  if (city) filter.city = new RegExp(`^${escapeRegex(city.slice(0, 60))}$`, 'i');

  const type = q(query, 'propertyType');
  if (type && Property.PROPERTY_TYPES.includes(type)) filter.propertyType = type;
  // …
```

Two details matter here:

- `filter.seller = { $nin: hidden }` hides the listings of suspended sellers.
- `escapeRegex` makes characters such as `.` and `*` match literally, so a user cannot send a slow or broken
  regular expression.

| Parameter | MongoDB condition |
|---|---|
| `q` | Case-insensitive partial match on title, city, address or state |
| `city` | Exact city, case-insensitive |
| `propertyType`, `listingType` | Exact value, only if it is in the allowed list |
| `minPrice`, `maxPrice` | `price: { $gte, $lte }` |
| `bedrooms`, `bathrooms` | "at least" (`$gte`) |
| `sort` | `newest`, `oldest`, `price_asc`, `price_desc` (whitelist in `SORTS`) |
| `page`, `limit` | `skip` and `limit`; at most 48 per page |

[listProperties](../../controllers/propertyController.js#L72) runs the `find()` and `countDocuments()` queries in
parallel with `Promise.all`, and returns `pagination: { page, limit, total, pages }`.

## 13. Map integration

UrbanNest uses **Leaflet** (an open-source JavaScript map library) with **OpenStreetMap** tiles. No API key or
payment is needed. Leaflet is installed with npm and served by Express from `/vendor/leaflet`
([app.js](../../app.js#L61)). The Content Security Policy allows map images only from `tile.openstreetmap.org`.

**Two uses, both in [public/js/map.js](../../public/js/map.js):**

1. **Showing a property's location:** [showLocationMap](../../public/js/map.js#L49) on the property page.
2. **Choosing a location** when a seller creates or edits a listing:
   [createLocationPicker](../../public/js/map.js#L65). Clicking the map or dragging the marker fills the
   latitude and longitude fields. Typing the city first centres the map on that city (`CITY_CENTERS`).

```js
// public/js/map.js (lines 49–60)
export function showLocationMap(el, { latitude, longitude, label }) {
  if (!leafletReady()) return showUnavailable(el, 'The map could not be loaded.');
  if (!validCoords(latitude, longitude)) return showUnavailable(el, 'The seller has not provided an exact map location for this property.');
  const pos = [Number(latitude), Number(longitude)];
  const map = baseMap(el, pos, 15);
  const marker = window.L.marker(pos, { title: label, alt: label }).addTo(map);
  const popup = document.createElement('div');
  popup.textContent = label; // textContent: never interpreted as HTML
  marker.bindPopup(popup);
  return map;
}
```

On the server, latitude and longitude are validated (−90 to 90 and −180 to 180, both or neither) in
[validateProperty](../../controllers/propertyController.js#L176).

## 14. Booking workflow

A **booking** is a request by a buyer to visit a property on a date and time. Its status changes over time:

```mermaid
stateDiagram-v2
  [*] --> pending: buyer requests a visit
  pending --> accepted: seller accepts
  pending --> rejected: seller rejects
  accepted --> completed: seller marks done (on or after the visit date)
  accepted --> rejected: seller withdraws
  pending --> cancelled: buyer cancels, or listing deleted or removed
  accepted --> cancelled: buyer cancels, or listing deleted or removed
  rejected --> [*]
  completed --> [*]
  cancelled --> [*]
```

```mermaid
sequenceDiagram
  autonumber
  actor B as Buyer
  participant PP as property.js
  participant API as Express /api/bookings
  participant DB as MongoDB
  actor S as Seller

  B->>PP: Pick date, time and optional message
  PP->>API: POST /api/bookings {propertyId, visitDate, visitTime, message}
  API->>API: protect + authorize('buyer'), validate date, time and range
  API->>DB: Property active? Seller active?
  API->>DB: Existing pending or accepted booking for this buyer and property?
  alt already requested
    API-->>PP: 409 Conflict
  else new request
    API->>DB: Booking.create({buyer, property, seller, status: 'pending'})
    API-->>PP: 201 "Visit request sent to the seller."
  end
  S->>API: GET /api/bookings/received (seller dashboard)
  S->>API: PATCH /api/bookings/:id/status {status: 'accepted', sellerNote}
  API->>API: Owner check + allowed transition (TRANSITIONS)
  API->>DB: Save new status
  B->>API: GET /api/bookings/mine (buyer dashboard)
  API-->>B: Status "Accepted", the seller's note, and now the seller's phone and email
```

**Rules enforced in [createBooking](../../controllers/bookingController.js#L18):**
- The date must be valid, not in the past, and at most 90 days ahead.
- The time must be between 09:00 and 19:00.
- The property and its seller must be active.
- There can be no second open request (pending or accepted) for the same property
  ([line 43](../../controllers/bookingController.js#L43)). The partial unique index backs this up if two
  requests arrive at the same moment.

**Allowed status changes are a whitelist:**

```js
// controllers/bookingController.js (line 105)
const TRANSITIONS = { pending: ['accepted', 'rejected'], accepted: ['completed', 'rejected'] };
```

"Completed" is allowed only on or after the visit date. A buyer can cancel a pending or accepted visit, but not a
past one.

**Dates and time zones.** "Today" is calculated in India time (`Asia/Kolkata`), and the chosen day is stored as UTC
midnight, so the same date shows everywhere ([utils/dates.js](../../utils/dates.js)). See challenge 3.

**Contact privacy.** The seller's phone and email are shown to the buyer only once the visit is accepted
([getMyBookings](../../controllers/bookingController.js#L58), and `contactShared` in
[getProperty](../../controllers/propertyController.js#L161)).

## 15. Favourite properties

**Buyer actions:**
- Tap the heart on any property card or property page to save a listing.
- See all saved listings under **Saved properties** in the dashboard.
- Tap the heart again, or "Remove", to unsave.

**Frontend:** [bindFavouriteButtons](../../public/js/components.js#L175) handles every heart button with *one*
click listener on the container (event delegation). It calls `POST /api/favourites` or
`DELETE /api/favourites/:propertyId` and updates the button. Guests are sent to the login page.
[loadFavouriteIds](../../public/js/components.js#L211) fetches `GET /api/favourites/ids` once, so all hearts on a
results page show the right state.

**Backend** ([favouriteController.js](../../controllers/favouriteController.js#L33)):

```js
// controllers/favouriteController.js (lines 33–48)
async function addFavourite(req, res) {
  const { propertyId } = v(req.body).objectId('propertyId', { label: 'Property' }).result();
  const property = await Property.exists({ _id: propertyId, status: 'active' });
  if (!property) throw ApiError.notFound('Property not found.');

  // Upsert keeps the operation idempotent; the unique index guarantees no duplicates.
  const result = await Favourite.updateOne(
    { buyer: req.user._id, property: propertyId },
    { $setOnInsert: { buyer: req.user._id, property: propertyId } },
    { upsert: true }
  );
  const fav = await Favourite.findOne({ buyer: req.user._id, property: propertyId });
  if (result.upsertedCount) return created(res, fav, { message: 'Saved to favourites.' });
  return ok(res, fav, { message: 'Already in your favourites.' });
}
```

An **upsert** inserts the document only if it does not exist. Saving twice is therefore harmless (the request is
*idempotent*), and the unique index guarantees there are never two records, even with parallel requests.

`GET /api/favourites` marks each saved listing as `available` or not. If the seller unpublishes it, an admin
removes it, or the seller is suspended, the dashboard moves it to "No longer available" instead of linking to a
broken page.

## 16. Fraud reporting

**Buyer side.** On a property page, **Report this listing** opens a dialog with a reason (fake listing, incorrect
price, misleading information, duplicate, suspected scam, unresponsive seller, other) and details. The details are
required for "Other" ([createReport](../../controllers/reportController.js#L8)). A buyer cannot have two pending
reports on the same listing: there is an application check ([line 21](../../controllers/reportController.js#L21))
and a partial unique index. Sellers have no endpoint for reading reports, so they never learn who reported them.

**Admin side.** **Fraud reports** in the admin dashboard lists the reports, pending first. The admin can:

- **Dismiss** the report (the listing is genuine), with notes, or
- **Resolve** it, optionally ticking **Remove the listing**:

```js
// controllers/adminController.js (lines 191–207)
  if (data.removeListing) {
    const property = await Property.findById(report.property);
    if (property && property.status !== 'removed') {
      property.status = 'removed';
      property.featured = false;
      await property.save();
      await Booking.updateMany(
        { property: property._id, status: { $in: ['pending', 'accepted'] } },
        { $set: { status: 'cancelled', sellerNote: 'This listing was removed by UrbanNest moderation.' } }
      );
    }
    // Other open reports about the same listing are closed too.
    await FraudReport.updateMany(
      { property: report.property, status: 'pending' },
      { $set: { status: 'resolved', adminNotes: 'Listing removed following another report.', reviewedBy: req.user._id, reviewedAt: new Date() } }
    );
  }
```

A report can be reviewed only once. The admin's notes are visible to the reporter under **My reports**. Admins can
also suspend the seller (Users page); a suspended seller's listings disappear from search immediately.

## 17. Security measures

| Threat | Protection | Where |
|---|---|---|
| Password theft from the database | bcrypt hashing (salted, 10 rounds); the hash is never returned | [models/User.js](../../models/User.js#L33) |
| Token theft by injected scripts | JWT in an **httpOnly** cookie | [utils/token.js](../../utils/token.js#L22) |
| Cross-site request forgery (CSRF) | `SameSite=Strict` cookie | [utils/token.js](../../utils/token.js#L22) |
| Forged or modified tokens | HS256 signature verification; the role is re-read from the database | [middleware/auth.js](../../middleware/auth.js#L13) |
| Old sessions after a password change | Tokens older than `passwordChangedAt` are rejected | [middleware/auth.js](../../middleware/auth.js#L24) |
| Privilege escalation | `authorize(role)` on routes plus ownership checks in controllers | Section 10 |
| Brute-force login | 20 failed attempts per 15 minutes per IP; the whole API is limited to 600 requests per 15 minutes | [middleware/rateLimiters.js](../../middleware/rateLimiters.js#L11) |
| NoSQL injection (`{"$gt": ""}`) | Keys starting with `$` or containing `.` are stripped; validators check types | [middleware/sanitize.js](../../middleware/sanitize.js#L10) |
| Regex injection / ReDoS | User text is escaped before it becomes a `RegExp` | [utils/validation.js](../../utils/validation.js#L136) |
| Cross-site scripting (XSS) | Auto-escaping `html` template; `textContent` in map popups; Content Security Policy allows scripts only from this site | [public/js/utils.js](../../public/js/utils.js#L33), [app.js](../../app.js#L23) |
| Malicious uploads | Only JPEG, PNG and WebP; at most 8 files of 5 MB; random file names; **magic bytes** checked | [middleware/upload.js](../../middleware/upload.js#L34) |
| Open redirect after login | `next` must be a same-site path | [public/js/auth.js](../../public/js/auth.js#L45) |
| Information leaks | Central error handler hides stack traces; `x-powered-by` disabled; seller contact shared only after acceptance | [middleware/errorHandler.js](../../middleware/errorHandler.js#L16) |
| Secrets in code | All secrets in `.env` (git-ignored); the server refuses a missing or short `JWT_SECRET` | [config/env.js](../../config/env.js) |
| Clickjacking and other header attacks | `helmet` security headers, `frame-ancestors 'none'` | [app.js](../../app.js#L23) |

**The magic-byte check:** a file's first bytes reveal its real type, whatever its name says. JPEG starts with
`FF D8 FF` and PNG with `89 50 4E 47 0D 0A 1A 0A`. A renamed `.html` or script file therefore fails:

```js
// middleware/upload.js (lines 34–39)
function detectImageType(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
```

## 18. Testing with Postman (and automated tests)

### Postman

**File:** [documentation/UrbanNest.postman_collection.json](../UrbanNest.postman_collection.json). It has 66
requests in 10 folders, and they run in order:

| Folder | What it checks |
|---|---|
| 1. Auth (10) | Register buyer and seller, invalid data (422), duplicate email (409), NoSQL-injection login payload (422), wrong password (401), login, current user, session, logout |
| 2. Users (4) | Profile, update profile, wrong current password (422), dashboard statistics |
| 3. Properties, public (6) | Filters, sort and pagination; text search; rentals cheapest first; summary; form metadata; invalid id (404) |
| 4. Properties, seller (10) | Buyer cannot create (403), create as JSON and as multipart form, invalid data (422), my properties, details, update, unpublish and publish |
| 5. Favourites (6) | Add, add again (idempotent 200), list, ids, remove |
| 6. Bookings (9) | Request, duplicate (409), my bookings, received bookings, seller accepts, "completed" before the visit date (400), buyer cancels |
| 7. Fraud reports (5) | Reasons, report, report again (409), my reports, admin API as a buyer (403) |
| 8. Admin (12) | Invalid token (401), statistics, users, suspend and reactivate, properties, reports, resolve and remove listing, review again (400), restore listing, bookings |
| 9. Clean up (3) | Seller deletes the test property; it then returns 404 |
| Health (1) | `GET /api/health` |

**How to run it:**

1. `npm run seed`, then `npm start`.
2. In Postman: **Import** the collection file.
3. Open the collection and click **Run** (Collection Runner). Keep the order.

The collection variable `baseUrl` is `http://localhost:3000/api`. The collection's authorisation is set to
**Bearer Token** with the value `{{token}}`, so every request sends the current token. The login and register
requests save the returned JWT with a test script:

```js
// "Login as buyer" request, Tests tab
const r = pm.response.json();
if (r.data && r.data.token) pm.collectionVariables.set("token", r.data.token);
pm.test("status 2xx", () => pm.expect(pm.response.code).to.be.within(200, 299));
```

Every request has at least one test, for example `pm.test("status 201", () => pm.response.to.have.status(201));`
on "Register buyer" and "Add favourite".

The latest run had 66 requests and 66 assertions with **0 failures** (see [../AUDIT_REPORT.md](../AUDIT_REPORT.md)).
The run creates a test listing ("Studio Apartment created with form data"); run `npm run seed` afterwards to
restore clean demo data.

### Automated tests (`npm test`)

[tests/](../../tests) contains **50 tests**, run with Node's built-in test runner and **supertest**. They run
against a real MongoDB server started by `mongodb-memory-server` and emptied before each test:

| File | Covers |
|---|---|
| [auth.test.js](../../tests/auth.test.js) | Registration, hashing, cookies, duplicates, validation, admin registration blocked, suspension, profile and password |
| [properties.test.js](../../tests/properties.test.js) | Seller-only create, validation, uploads, fake image rejected, ownership, search, filters, sort, pagination |
| [workflow.test.js](../../tests/workflow.test.js) | Favourites, booking lifecycle, fraud reports and removal, statistics, suspension |
| [security.test.js](../../tests/security.test.js) | NoSQL injection, XSS storage, headers, malformed JSON, tampered tokens, seed script |
| [audit.test.js](../../tests/audit.test.js) | Access matrix for all 30 protected routes, cross-seller ownership, duplicates under parallel requests, contact privacy, password-change sessions |

[documentation/TESTING_CHECKLIST.md](../TESTING_CHECKLIST.md) lists the manual browser checks.

## 19. Challenges and solutions

These problems actually came up while building and testing this project.

| # | Challenge | Cause | Solution |
|---|---|---|---|
| 1 | Every request to `localhost:5000` returned **403** even before reaching Express | macOS uses port 5000 for its AirPlay Receiver service | Changed the default port to **3000** in [config/env.js](../../config/env.js) and `.env.example` |
| 2 | A buyer did not see the seller's phone on an *accepted* visit if they also had a rejected visit with the same seller | `populate()` with `.lean()` reuses **one** object for repeated references. Deleting the phone for the rejected booking also deleted it from the accepted one | Build a new seller object per booking instead of mutating the shared one ([bookingController.js](../../controllers/bookingController.js#L58)). Found by a test, now a regression test |
| 3 | Visit dates could shift by a day | JavaScript `Date` mixes local time and UTC; servers may run in UTC while users are in India | Store the chosen day as UTC midnight; calculate "today" in `Asia/Kolkata` ([utils/dates.js](../../utils/dates.js)) |
| 4 | The Postman run started failing with **429 Too Many Requests** | The login rate limiter counted successful logins too, and the collection logs in many times | `skipSuccessfulRequests: true`: only failed attempts count ([rateLimiters.js](../../middleware/rateLimiters.js#L11)) |
| 5 | The Postman test "admin API without a token" got 403 instead of 401 | Postman's cookie jar still sent the buyer's cookie from an earlier request | The test now sends an explicitly invalid Bearer token and expects 401 |
| 6 | Dashboard actions ran two or three times after switching tabs | Each view added click listeners to the same container element, so they piled up | The router replaces the view element on every route change ([dashboard.js](../../public/js/dashboard.js#L67)) |
| 7 | Inserting API data with `innerHTML` was an XSS risk without a framework | Plain string concatenation does not escape HTML | An `html` tagged template that escapes every value by default ([utils.js](../../public/js/utils.js#L33)) |
| 8 | A file renamed to `.jpg` could pass the upload filter | The MIME type comes from the client and can be faked | Check the file's magic bytes after upload ([upload.js](../../middleware/upload.js#L46)) |
| 9 | Seller contact details and old sessions leaked in edge cases (found in the audit) | The property API returned contact details to any logged-in user; old JWTs stayed valid after a password change | `contactShared` rule; `passwordChangedAt` check ([AUDIT_REPORT.md](../AUDIT_REPORT.md)) |
| 10 | Icons drawn with an SVG sprite appeared invisible | Stroke settings on the sprite's root `<svg>` are not inherited through `<use>` | Put the stroke attributes on each `<symbol>` ([scripts/build-icons.js](../../scripts/build-icons.js)) |

## 20. Limitations and future scope

**Current limitations (honest list):**

- Photos are stored on the server's disk (`uploads/`), which does not scale across several servers.
- Map tiles come from the public OpenStreetMap server, which allows light use only.
- There are no email or SMS notifications; users see status changes in their dashboards.
- There is no "forgot password" (reset by email) feature.
- Search uses regular expressions, which is fine for hundreds of listings but slow for very large data.
- Locations are plain latitude and longitude numbers, so there is no "properties within 5 km" search yet.
- A seller can delete a listing that has pending fraud reports (the reports stay in the admin queue).
- The `featured` flag is set only by the seed data; there is no admin screen to feature listings.
- The seller's "My properties" list is not paginated.
- Testing used Chromium only (desktop and mobile emulation); real phones and Safari were not tested.

**Future scope:**

1. Store images in cloud object storage (for example Amazon S3 or Cloudinary) behind a CDN.
2. Email or SMS notifications when a visit is requested, accepted or rejected, plus a password-reset email.
3. **Geospatial search:** store a GeoJSON point with a `2dsphere` index and use `$near` for "near me" searches.
4. MongoDB Atlas Search or a text index for faster, typo-tolerant search.
5. An availability calendar so sellers can offer fixed visit slots.
6. In-app messaging between buyer and seller after a visit is accepted.
7. Seller verification (for example document upload) and a "verified" badge, moderated by admins.
8. Price history and simple analytics for sellers (views, saves, requests per listing).
9. Continuous integration that runs `npm test` and the Postman collection on every commit.
10. Deployment with HTTPS (secure cookies are already enabled when `NODE_ENV=production`).
