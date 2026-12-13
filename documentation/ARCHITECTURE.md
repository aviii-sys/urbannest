# Architecture

## Overview

UrbanNest is a single Node.js/Express application that serves both the REST API (`/api/*`) and the static
frontend (HTML, CSS and JavaScript in `public/`). The browser talks to the API only through `fetch()`.
All data lives in MongoDB, and nothing important is stored in `localStorage`.

```
Browser (HTML + CSS + ES modules)
   │  fetch() with JSON or multipart, httpOnly cookie sent automatically
   ▼
Express app (app.js)
   helmet (CSP and security headers) → JSON parser → cookie parser → sanitizer → rate limiter
   │
   ├── /api/auth         routes → controllers ─┐
   ├── /api/users                              │  middleware: protect (JWT), authorize(role),
   ├── /api/properties                         │  upload (multer + magic-byte check)
   ├── /api/bookings                           │
   ├── /api/favourites                         ├──► Mongoose models ──► MongoDB
   ├── /api/reports                            │
   ├── /api/admin                              │
   └── central error handler ◄─────────────────┘  (throws ApiError / ValidationError)
   │
   └── static files: /, /properties, /property, /login, /register, /buyer, /seller, /admin
```

## Backend layers

| Layer | Folder | Responsibility |
|---|---|---|
| Configuration | `config/` | Read `.env`, check secrets, connect to MongoDB |
| Routes | `routes/` | Map URL + method to middleware and controller, and declare who may call it |
| Middleware | `middleware/` | Authentication, roles, uploads, sanitising, rate limits, error handling |
| Controllers | `controllers/` | Validate input, check ownership, run queries, shape responses |
| Models | `models/` | Schemas, validation rules, indexes, password hashing |
| Utilities | `utils/` | Validator, `ApiError`, response helpers, JWT/cookie helpers, date helpers |

`app.js` builds the app without listening on a port, so the tests can import it directly. `server.js` adds
the database connection and `listen()`.

Express 5 forwards errors from `async` handlers to the error handler automatically, so controllers simply
`throw ApiError.forbidden(...)` and the error handler returns `{ success: false, message }` with the right status code.

## Request lifecycle example: a seller accepts a visit request

1. The browser sends `PATCH /api/bookings/:id/status` with `{ "status": "accepted" }`; the cookie is attached automatically.
2. `protect` verifies the JWT, loads the user from MongoDB (so the role and suspension status are always current)
   and rejects suspended accounts.
3. `authorize('seller')` rejects buyers and admins with 403.
4. The controller validates the body, loads the booking, checks `booking.seller == req.user._id` (ownership)
   and checks that the transition `pending → accepted` is allowed.
5. It saves the booking and responds `200 { success, message, data }`.
6. The frontend shows a toast and re-renders the bookings list.

## Frontend structure

| File | Role |
|---|---|
| `js/api.js` | `fetch` wrapper: JSON or multipart, consistent error objects |
| `js/auth.js` | `getCurrentUser()`, `requireRole()`, `logout()`, safe `next` redirects |
| `js/utils.js` | `html` tagged template (auto-escaping), price/date formatting, toasts, dialogs, form errors |
| `js/components.js` | Header, footer, property card, pagination, favourite toggle |
| `js/listing.js` | Reusable search/filter/sort/pagination UI (public page and buyer dashboard) |
| `js/map.js` | Leaflet helpers: read-only map and seller location picker; handles missing coordinates |
| `js/dashboard.js` | Sidebar shell and hash router (`#/route/param`) shared by the three dashboards |
| `js/pages/*.js` | One script per page |

Each dashboard is a single HTML page whose views are switched by the URL hash. Every view fetches fresh data
from the API when it opens.

Prices are shown with Indian grouping: amounts of ₹1 crore or more as `₹1.25 Cr`, ₹1 lakh or more as `₹48 L`,
and smaller amounts as `₹18,000`. Rentals add `/month`.

## Security measures

| Threat | Mitigation | Where |
|---|---|---|
| Password theft | bcrypt hashing; the hash is `select:false` and stripped from JSON | `models/User.js` |
| Token theft via XSS | JWT in an **httpOnly** cookie, so page scripts cannot read it | `utils/token.js` |
| CSRF | `SameSite=Strict` cookie; the API accepts only JSON or multipart bodies | `utils/token.js` |
| Privilege escalation | Role and status are loaded from the DB on every request; `authorize()` on every protected route; admins cannot self-register | `middleware/auth.js`, `routes/*` |
| Editing others' data | Ownership checks (`property.seller`, `booking.buyer` / `booking.seller`) | controllers |
| NoSQL injection | Keys starting with `$` or containing `.` are stripped from bodies; type-checked validators; Express 5 "simple" query parser yields strings only; ObjectIds validated | `middleware/sanitize.js`, `utils/validation.js` |
| Regex DoS and injection | User search text is escaped before building a `RegExp` and capped at 80 characters | `utils/validation.js` |
| XSS | All dynamic values go through the escaping `html` template; strict CSP (`script-src 'self'`, no inline scripts); Leaflet popups use `textContent` | `public/js/utils.js`, `app.js` |
| Brute force | `express-rate-limit` on login and register (20 failed attempts per 15 min) plus a general API limit | `middleware/rateLimiters.js` |
| Malicious uploads | MIME allow-list, size and count limits, random filenames, **magic-byte verification**, orphaned files deleted on error | `middleware/upload.js` |
| User enumeration | Same message and similar timing for an unknown email and a wrong password | `controllers/authController.js` |
| Open redirect | The `next` parameter after login must be a same-site relative path | `public/js/auth.js` |
| Leaking internals | Central error handler hides stack traces; production hides 500 messages; `x-powered-by` disabled | `middleware/errorHandler.js` |
| Secrets in code | All secrets come from `.env` (git-ignored); the server refuses to start with a missing or short `JWT_SECRET` | `config/env.js` |

## Design decisions and trade-offs

- **No frontend framework**, as the project requires. To keep vanilla JS maintainable, shared pieces such as the
  card, listing and dashboard shell are ES modules, and output escaping lives in a single `html` helper.
- **Cookie and Bearer token together:** the cookie keeps the token away from JavaScript in the browser, and the
  Bearer header makes testing in Postman simple.
- **Soft delete for moderation:** an admin "remove" keeps the record so reports keep their context. A seller's
  "delete" is a hard delete because the seller owns the data.
- **Seller id stored on bookings:** this duplicates `property.seller`, but it lets sellers query and authorise
  bookings without a join.
- **Regex search instead of a `$text` index:** this allows partial matches ("band" finds "Bandra"), which suits
  the data size. A text or Atlas Search index would scale better with many listings.
- **Local disk uploads:** simple for a demo; production would use object storage behind a CDN.

## Visual design system

All styling is plain CSS in three files, loaded in this order:

| File | Contents |
|---|---|
| `public/css/base.css` | Design tokens (CSS custom properties), reset, typography, buttons, form controls, badges, property card, tables, dialogs, toasts, and the empty, error and loading states |
| `public/css/site.css` | Public pages: header, hero search, homepage sections, listing filters, property gallery and lightbox, booking panel, auth pages, 404 |
| `public/css/dashboard.css` | Buyer, seller and admin dashboards: sidebar shell, stat row, panels, status lists, tables and the property form |

Tokens: primary `#174C3C`, background `#F8F9F6`, surface `#FFFFFF`, text `#17231D`, secondary text `#66736D`,
border `#E3E7E2`. Corner radii are 4, 6 and 10 px. Inter is the interface font. Source Serif 4 is used only for
the homepage's editorial headings, the auth page quote and the 404 number.

Rules the UI follows:

- Colour signals meaning only: status badges and dots, the error colour and the primary action. Stat cards have
  no icons or tints.
- Each property card shows one tag (For sale or For rent) and the save button. The price, title, location and
  a single specs line go below the photo.
- Every data view handles four states: loading (skeletons or a spinner line), empty (an explanation and a next
  action), error (the message and a "Try again" button) and success (a toast).
- Accessibility:
  - Every page has a skip link and a visible focus ring.
  - Drawers and the lightbox close with Escape.
  - Icon-only buttons have `aria-label`s.
- The logo mark (`public/images/logo-mark.svg`, also inlined by `brand()` in `components.js`) is an original
  roof-over-"U" glyph drawn with the same stroke style as the Lucide icons.
