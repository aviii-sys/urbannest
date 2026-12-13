# UrbanNest REST API

Base URL: `http://localhost:3000/api`

## Conventions

**Authentication.** After login or registration the server sets an `un_token` httpOnly cookie (used by the
browser) and also returns the JWT in the response body. API clients such as Postman send it as
`Authorization: Bearer <token>`.

**Response format.**

```json
// success
{ "success": true, "message": "optional", "data": { }, "pagination": { "page": 1, "limit": 12, "total": 26, "pages": 3 } }
// error
{ "success": false, "message": "Please correct the highlighted fields.", "errors": [{ "field": "email", "message": "Enter a valid email address." }] }
```

**Status codes.**

| Code | Meaning |
|---|---|
| 200 / 201 | OK / created |
| 400 | Bad request (malformed JSON, invalid state change) |
| 401 | Not logged in, or invalid/expired token |
| 403 | Logged in but not allowed (wrong role, not the owner, suspended) |
| 404 | Not found (also used for invalid ids and for listings hidden from the public) |
| 409 | Conflict (duplicate email, duplicate booking or report) |
| 413 | Upload too large |
| 422 | Validation failed (`errors` lists each field) |
| 429 | Rate limit exceeded |
| 500 | Unexpected server error |

**Roles** used below: `public` (no login), `any` (any logged-in user), `buyer`, `seller`, `admin`.

---

## Auth: `/api/auth`

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/register` | public | Create a buyer or seller account (rate limited) |
| POST | `/login` | public | Log in (rate limited) |
| POST | `/logout` | public | Clear the auth cookie |
| GET | `/me` | any | Current user (401 if not logged in) |
| GET | `/session` | public | Current user, or `user: null` for guests (used by the frontend) |

**POST /register**

```json
{ "name": "Asha Rao", "email": "asha@example.com", "password": "Secret123", "phone": "9876543210", "role": "buyer" }
```

- `role`: `buyer` or `seller` (`admin` is rejected).
- `password`: 8–72 characters, with at least one letter and one number.
- `phone`: 10-digit Indian mobile number, required for sellers.

Response `201`:

```json
{ "success": true, "message": "Account created successfully.",
  "data": { "user": { "_id": "…", "name": "Asha Rao", "email": "asha@example.com", "role": "buyer", "status": "active" },
            "token": "eyJhbGciOi…", "redirect": "/buyer" } }
```

Errors: `422` validation, `409` email already registered.

**POST /login** `{ "email", "password" }` returns `200` with the same shape. Errors: `401` invalid
credentials (the same message for an unknown email and a wrong password), `403` suspended account.

---

## Users: `/api/users` (any logged-in user)

| Method | Path | Description |
|---|---|---|
| GET | `/me` | Profile |
| PATCH | `/me` | Update `{ name, phone }` (email and role cannot be changed) |
| PATCH | `/me/password` | `{ currentPassword, newPassword }`. Tokens issued before the change stop working (other sessions are signed out); the response sets a fresh cookie and returns `{ token }` for the current session |
| GET | `/me/dashboard` | Role-specific statistics (buyer or seller) |

Buyer dashboard response:

```json
{ "savedProperties": 4, "bookings": { "total": 3, "pending": 1, "accepted": 1, "completed": 1 },
  "reportsFiled": 1, "upcomingVisits": [ { "visitDate": "…", "visitTime": "11:00", "status": "pending", "property": { } } ] }
```

Seller dashboard response:

```json
{ "properties": { "total": 8, "active": 8, "inactive": 0, "removed": 0 },
  "bookings": { "total": 3, "pending": 1, "accepted": 1, "cancelled": 1 }, "recentBookings": [ ] }
```

---

## Properties: `/api/properties`

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/` | public | Search active listings (see query parameters below) |
| GET | `/summary` | public | Totals, listings per city (with a cover image) and per type |
| GET | `/meta` | public | Allowed property types, listing types, amenities, upload limits |
| GET | `/:id` | public* | Listing details, viewer context and similar listings |
| GET | `/mine` | seller | The seller's listings (all statuses) with booking counts |
| GET | `/mine/:id` | seller (owner) | One listing for the edit form |
| POST | `/` | seller | Create a listing (JSON or `multipart/form-data` with `images`) |
| PATCH | `/:id` | seller (owner) | Partial update; image changes via `existingImages` and new `images` |
| PATCH | `/:id/status` | seller (owner) | `{ "status": "active" \| "inactive" }` (publish/unpublish) |
| DELETE | `/:id` | seller (owner) | Delete; removes favourites and cancels open bookings |

\* Unpublished or removed listings, and listings of suspended sellers, return 404 except to the owner and admins.

**GET /properties query parameters**

| Param | Example | Notes |
|---|---|---|
| `q` | `bandra` | Case-insensitive match on title, address, city or state (regex characters are escaped) |
| `city` | `Pune` | Exact city, case-insensitive |
| `propertyType` | `apartment` | `apartment`, `independent-house`, `villa`, `plot`, `commercial`, `studio` |
| `listingType` | `rent` | `sale` or `rent` |
| `minPrice`, `maxPrice` | `5000000` | Rupees (monthly rent for rentals) |
| `bedrooms`, `bathrooms` | `3` | Minimum count (3 means 3 or more) |
| `featured` | `true` | Only featured listings |
| `sort` | `price_asc` | `newest` (default), `oldest`, `price_asc`, `price_desc` |
| `page`, `limit` | `2`, `12` | `limit` at most 48 |

Example: `GET /api/properties?city=Bengaluru&listingType=sale&minPrice=10000000&bedrooms=3&sort=price_desc`

**Create or update fields**

| Field | Rules |
|---|---|
| `title` | 10–120 characters |
| `description` | 30–4000 characters |
| `propertyType` / `listingType` | see the allowed values above |
| `price` | 1,000 to 10,000,000,000; sale price at least ₹1,00,000 |
| `address`, `city`, `state` | required strings |
| `latitude`, `longitude` | optional, but both or neither; valid ranges |
| `area` | square feet, 50 to 1,000,000 |
| `bedrooms`, `bathrooms` | integers 0–20 |
| `amenities` | array, or a JSON string in multipart forms; at most 30, each from the list in `GET /properties/meta` |
| `status` | create only: `active` (default) or `inactive` |
| `images` | files: up to 8, JPEG/PNG/WebP, 5 MB each; content is verified by magic bytes |
| `existingImages` | update only: JSON array of current image URLs to keep |

**GET /properties/:id** response:

```json
{ "property": { "_id": "…", "title": "…", "seller": { "name": "…", "createdAt": "…", "email": "…", "phone": "…" }, "…": "…" },
  "context": { "isOwner": false, "isFavourite": true, "activeBooking": null, "hasPendingReport": false, "contactShared": false },
  "similar": [ ] }
```

The seller's email and phone are included only for the listing's owner, administrators, and buyers whose
visit to this listing the seller has accepted (`context.contactShared` is then `true`). This is the same rule as
`GET /bookings/mine`. `similar` never contains listings of suspended sellers.

---

## Bookings: `/api/bookings`

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/` | buyer | `{ propertyId, visitDate: "YYYY-MM-DD", visitTime: "HH:MM", message? }` |
| GET | `/mine?status=` | buyer | The buyer's bookings; seller contact details only once accepted |
| PATCH | `/:id/cancel` | buyer (owner) | Cancel a pending or accepted booking whose date is not past |
| GET | `/received?status=&property=` | seller | Bookings for the seller's properties, with buyer contact |
| PATCH | `/:id/status` | seller (property owner) | `{ status: "accepted" \| "rejected" \| "completed", sellerNote? }` |

Rules:

- Visits run from 09:00 to 19:00, from today up to 90 days ahead (India time).
- A buyer can have only one open (pending or accepted) booking per property.
- Allowed transitions: pending → accepted or rejected; accepted → completed (on or after the visit date) or rejected.

---

## Favourites: `/api/favourites` (buyer)

| Method | Path | Description |
|---|---|---|
| GET | `/` | Saved properties, newest first. Each `property` has `available: true` only if the public can still open it (active, and the seller is not suspended) |
| GET | `/ids` | Property ids only |
| POST | `/` | `{ propertyId }`: `201` when created, `200` if already saved (no duplicates) |
| DELETE | `/:propertyId` | Remove (`404` if it was not saved) |

---

## Fraud reports: `/api/reports`

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/reasons` | public | Allowed reasons |
| POST | `/` | buyer | `{ propertyId, reason, description? }` (description required for `other`) |
| GET | `/mine` | buyer | The buyer's reports with status and admin notes |

Reasons: `fake-listing`, `incorrect-price`, `misleading-information`, `duplicate-listing`, `suspected-scam`,
`unresponsive-seller`, `other`. One pending report per buyer per listing (`409` otherwise).

---

## Admin: `/api/admin` (admin only)

| Method | Path | Description |
|---|---|---|
| GET | `/stats` | User, property, booking and report counts plus a recent-activity feed, all computed from the database |
| GET | `/users?q=&role=&status=&page=` | Users with listing and booking counts |
| PATCH | `/users/:id/status` | `{ status: "active" \| "suspended" }` (admins and yourself cannot be changed) |
| GET | `/properties?q=&status=&page=` | All listings with the seller and the pending report count |
| PATCH | `/properties/:id/status` | `{ status: "removed" \| "active" }`; removing cancels open bookings. `active` only restores a removed listing (`400` otherwise), so admins cannot override a seller's unpublish |
| GET | `/reports?status=&page=` | Fraud reports with reporter, listing and seller |
| PATCH | `/reports/:id` | `{ status: "resolved" \| "dismissed", adminNotes?, removeListing? }` |
| GET | `/bookings?status=&page=` | All bookings |

Resolving with `removeListing: true` marks the listing `removed`, cancels its open bookings and closes the
other pending reports on that listing.

---

## Health

`GET /api/health` returns `{ "success": true, "data": { "status": "ok" } }`
