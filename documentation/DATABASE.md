# Database schema

UrbanNest uses MongoDB with Mongoose. The five collections reference each other through `ObjectId`s.

```
 users ──┬──< properties (seller)
         ├──< bookings (buyer, seller) >── properties
         ├──< favourites (buyer)       >── properties
         └──< fraudreports (reporter, reviewedBy) >── properties
```

All collections have `createdAt` and `updatedAt` timestamps (`favourites` has `createdAt` only).

## users

| Field | Type | Rules |
|---|---|---|
| `name` | String | required, 2–60, trimmed |
| `email` | String | required, unique, lowercase, valid format |
| `password` | String | bcrypt hash, `select: false`, removed from every JSON response |
| `phone` | String | optional, 10-digit Indian mobile number (`^[6-9]\d{9}$`) |
| `role` | String | `buyer` \| `seller` \| `admin` (default `buyer`) |
| `status` | String | `active` \| `suspended` (default `active`) |
| `lastLoginAt` | Date | set on login |

Indexes: `email` (unique), `role`, `status`.

## properties

| Field | Type | Rules |
|---|---|---|
| `title` | String | required, 10–120 |
| `description` | String | required, 30–4000 |
| `seller` | ObjectId → users | required |
| `propertyType` | String | `apartment`, `independent-house`, `villa`, `plot`, `commercial`, `studio` |
| `listingType` | String | `sale` \| `rent` |
| `price` | Number | rupees (monthly rent for rentals), 1,000 to 10,000,000,000 |
| `address`, `city`, `state` | String | required |
| `latitude`, `longitude` | Number | optional, valid ranges |
| `area` | Number | square feet, 50 to 1,000,000 |
| `bedrooms`, `bathrooms` | Number | 0–20 |
| `amenities` | [String] | at most 30 |
| `images` | [String] | URLs (`/images/...` for seed data, `/uploads/...` for uploads), at most 8 |
| `status` | String | `active` \| `inactive` (unpublished by the seller) \| `removed` (taken down by an admin) |
| `featured` | Boolean | shown on the homepage |

Indexes: `seller`; `{status, createdAt}`; `{status, price}`; `{status, city}`; `{status, propertyType, listingType}`.
These back the public search, which always filters on `status: "active"`.

## bookings

| Field | Type | Rules |
|---|---|---|
| `buyer` | ObjectId → users | required |
| `property` | ObjectId → properties | required |
| `seller` | ObjectId → users | required (copied from the property, so sellers can query their bookings directly) |
| `visitDate` | Date | UTC midnight of the chosen day |
| `visitTime` | String | `HH:MM` |
| `message` | String | ≤ 500 |
| `status` | String | `pending` \| `accepted` \| `rejected` \| `cancelled` \| `completed` |
| `sellerNote` | String | ≤ 300 |

Indexes: `{buyer, createdAt}`, `{seller, status, createdAt}`, `property`, and a **partial unique index** on
`{buyer, property}` where `status = "pending"`, so a buyer cannot have two pending requests for the same listing.

## favourites

| Field | Type | Rules |
|---|---|---|
| `buyer` | ObjectId → users | required |
| `property` | ObjectId → properties | required |

Indexes: **unique** `{buyer, property}` (prevents duplicate favourites at the database level) and `{buyer, createdAt}`.

## fraudreports

| Field | Type | Rules |
|---|---|---|
| `reporter` | ObjectId → users | required |
| `property` | ObjectId → properties | required |
| `reason` | String | `fake-listing`, `incorrect-price`, `misleading-information`, `duplicate-listing`, `suspected-scam`, `unresponsive-seller`, `other` |
| `description` | String | ≤ 1000 |
| `status` | String | `pending` \| `resolved` \| `dismissed` |
| `adminNotes` | String | ≤ 1000, shown to the reporter |
| `reviewedBy` | ObjectId → users | admin who reviewed it |
| `reviewedAt` | Date | |

Indexes: `{status, createdAt}`, `property`, and a partial unique `{reporter, property}` where `status = "pending"`.

## Data integrity decisions

- **Deleting a property** removes its favourites and marks open bookings as `cancelled` (history is kept).
  Reports are kept so the admin can still see them; the UI shows "Deleted listing".
- **Removing a listing (admin)** is a soft delete (`status: removed`), so the evidence remains for review.
- **Suspending a seller** hides all their listings from public queries without changing the listings themselves,
  so reactivating the seller restores them as they were.
- Validation happens twice: in request validators (clear field errors for the UI) and in the Mongoose schema
  (a final safety net).
