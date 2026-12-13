# UrbanNest: Technical Audit and Test Report

**Date:** 13 December 2026
**Scope:**
- Every HTML page, frontend JavaScript module, Express route, controller, Mongoose model and middleware.
- The 20 workflows listed in the audit brief.

**Rule followed:** a workflow is marked PASS only if a test or check below actually exercised it. Anything else is
marked NOT TESTED or listed under limitations.

## 1. How it was tested

| Layer | Tool | What it runs against |
|---|---|---|
| API tests (`npm test`) | Node's built-in test runner and supertest | A real `mongod` 8.3 started by mongodb-memory-server, wiped before each test |
| API contract | Postman collection (`documentation/UrbanNest.postman_collection.json`) run with newman | `node server.js` and a freshly seeded MongoDB |
| Browser end to end | Playwright with headless Chromium, desktop 1440×900 and mobile 390×844 | `node server.js` and a seeded, file-backed MongoDB |
| Persistence | The audit script stops and restarts both `node server.js` and `mongod` | The same data directory before and after |
| Static checks | Scripts over `public/` | Event hooks, button types, image paths, internal links |

Playwright and newman were used only as external test tools. They are not project dependencies, so the
project's stack is unchanged (see section 6).

**Final results:**
- `npm test`: 50 tests, 50 pass, 0 fail.
- newman: 66 requests, 66 assertions, 0 failures.
- Browser E2E: 24 steps pass.
- Live audit: 11 of 11 workflow checks pass.

## 2. Workflow results

| # | Workflow | Status | Evidence |
|---|---|---|---|
| 1 | Buyer registration and login | **PASS** | API: password stored as a bcrypt hash, httpOnly cookie, duplicate email returns 409, field errors return 422. UI: E2E registers a buyer through the form and lands on `/buyer`; login and logout work |
| 2 | Seller registration and login | **PASS** | API: phone required for sellers. UI: the form rejects a seller without a phone; registration lands on `/seller` with 0 properties; logout and login back work |
| 3 | Admin login | **PASS** | UI: admin logs in and lands on `/admin` (E2E and crawl). API: registering as `admin` is refused, so admins exist only through the seed or `create-admin` script |
| 4 | Seller creates a property and it is stored in MongoDB | **PASS** | UI: seller fills the form, ticks an amenity and uploads a JPEG. The audit then queried the `properties` collection directly: document present, correct seller, 1 image, `status: active` |
| 5 | Buyer discovers the new property | **PASS** | UI: a buyer's search by title finds it; it is first in Pune sorted by newest; its detail page loads the uploaded image |
| 6 | Search, filtering and sorting | **PASS** | API: text search, city, type, listing type, price range, bedrooms, bathrooms, pagination; regex characters treated literally. UI: city and rent filters (E2E), mobile filter drawer, and sort order identical to the server's for price ascending, price descending and newest |
| 7 | Buyer adds and removes favourites | **PASS** | API: save, list, remove, no duplicates (also with 8 parallel requests). UI: save from a listing card, remove on the Saved page; the card disappears and the record is gone from MongoDB |
| 8 | Buyer requests a property visit | **PASS** | UI: request from the property page; the panel then shows "awaiting the seller's response". API: date and time rules, one open request per listing (also with 6 parallel requests) |
| 9 | Seller accepts or rejects the booking | **PASS** | UI: seller rejects one request (with a note) and accepts another from the dashboard. API: allowed transitions only; a rejected booking is final |
| 10 | Buyer sees the updated booking status | **PASS** | UI: the buyer's bookings show "Rejected" with the seller's note and no phone, and "Accepted" with the seller's phone. The property page also shows the contact after acceptance |
| 11 | Buyer reports a suspicious property | **PASS** | UI: report dialog with reason and details; page then shows "You reported this listing". API: a second open report by the same buyer returns 409 |
| 12 | Administrator reviews and resolves the report | **PASS** | UI: admin resolves the report with notes; the buyer's report status updates. API: a report cannot be reviewed twice |
| 13 | Administrator removes a fraudulent listing | **PASS** | UI: resolving with "Remove the listing" hides it from the public and lists it under the Removed filter; open bookings are cancelled and duplicate reports closed. API: only removed listings can be restored |
| 14 | Seller edits and deletes own properties | **PASS** | UI: edit the price, unpublish, delete after confirmation. API: owner can update, unpublish, republish and delete; uploaded files are deleted with the listing |
| 15 | Data persists after server restart | **PASS** | Live: created a user, favourite and booking, then stopped and restarted **both** `node server.js` and `mongod`. The user logs in again, and the favourite, booking and listing are all still there |
| 16 | Unauthorised users cannot access protected APIs | **PASS** | API matrix: all 30 protected routes return 401 without a token. Tampered tokens and tokens signed with another secret return 401 |
| 17 | Sellers cannot edit another seller's properties | **PASS** | API: another seller gets 403 on read-for-edit, edit, publish/unpublish, delete and responding to bookings; the listing is unchanged and the other seller's lists stay empty |
| 18 | Buyers cannot access administrator APIs | **PASS** | API matrix: 403 on all 8 admin routes. A correctly signed token whose role claim says "admin" still gets 403, because the role is read from the database. UI: a buyer opening `/admin` is redirected |
| 19 | All frontend buttons and forms work | **PASS**, with exceptions in section 4 | Static scan: every `data-*` hook in the templates has a JavaScript handler and every `<button>` has an explicit `type`. Crawl: 25 pages across guest, buyer, seller and admin; 216 internal links, none broken; no broken images. The browser scripts click the main controls of every module (forms, filters, sort, favourites, booking, report, accept/reject, edit, unpublish, delete, resolve, suspend, menus, drawers, lightbox) without a JavaScript error |
| 20 | Mobile layouts work | **PASS** in Chromium mobile emulation | At 390 px: no horizontal overflow on 8 pages. Menu, filter drawer, "Book a visit" bar, photo lightbox and the three dashboard sidebars all work. Real phones and Safari: NOT TESTED |

## 3. Issues checked and defects fixed

| Check | Result |
|---|---|
| Broken API routes | None. The Postman collection and the route matrix reach every route; unknown routes return a JSON 404 |
| Incorrect database queries | **2 defects fixed** (D1, D2 below) |
| JavaScript runtime errors | None on any page visited (desktop and mobile, all roles) |
| Broken image paths | None. All 28 seed listings point at existing files; no image failed to load during the crawl |
| Hardcoded data | None. Homepage counts, city and type counts, and dashboard statistics come from the database. The only fixed values are the demo login shortcuts, shown on `localhost` only |
| Authentication vulnerabilities | **2 defects fixed** (D3, D4) |
| Missing validation | **1 defect fixed** (D5) |
| Duplicate database records | None. Unique indexes plus application checks held under parallel requests for favourites, bookings and registrations |
| Broken navigation | None (216 links checked) |
| Non-functional buttons | None found (static scan and clicks) |
| Inconsistent error handling | One label inconsistency fixed (D7). All API errors use `{ success: false, message, errors? }` with the matching status code |

### Defects found and fixed

| ID | Severity | Problem | Fix |
|---|---|---|---|
| D1 | High | **Seller contact lost on accepted visits.** `GET /api/bookings/mine` used `populate().lean()`, which reuses one seller object for all bookings with the same seller. Hiding the phone on a pending or rejected booking also hid it on that buyer's accepted booking. Found by the new W9/W10 test | `controllers/bookingController.js` now builds a separate seller object per booking |
| D2 | Medium | The "More in this city" list on a property page included listings of suspended sellers, which open as a 404 | `controllers/propertyController.js` excludes suspended sellers, as the main search already did |
| D3 | High (privacy) | `GET /api/properties/:id` sent the seller's phone and email to **any** logged-in user, including other sellers, although the bookings API and the UI say contact details are shared only after a visit is accepted | Contact is now sent only to the owner, administrators and buyers with an accepted or completed visit (`context.contactShared`). The property page wording was updated |
| D4 | Medium | Changing the password did not end other sessions; old tokens stayed valid for up to 7 days | Added `User.passwordChangedAt`; `middleware/auth.js` rejects tokens issued before it. The current session gets a fresh cookie. The field is never sent to clients |
| D5 | Low | Amenities were accepted as free text through the API (the UI only offers the fixed list) | `validateProperty` rejects any amenity not in `Property.AMENITIES` |
| D6 | Low | The admin "restore" endpoint could set **any** listing to active, overriding a seller's own unpublish | `active` now only restores a removed listing (400 otherwise); removing twice also returns 400 |
| D7 | Low | Saved listings from a suspended seller appeared as available, then opened as a 404. Separately, the seller overview labelled rejected bookings "Declined" while every other screen says "Rejected" | Favourites now include `available`; the buyer dashboard uses it. Labels aligned |

Each fix has a regression test in `tests/audit.test.js`. D1's test was run before the fix and failed. The other
tests were written with their fixes and were not run against the old code. They check exactly the behaviour
the old code had: it returned the contact fields and accepted the old tokens.

## 4. Not tested, and known limitations

**Controls verified through their API endpoint, but not clicked by the browser automation:**
- Profile "Save changes" and "Update password".
- Seller "Republish" and "Mark completed". "Mark completed" needs a visit date that has passed.
- Admin "Reactivate", "Restore" and "Dismiss".
- "Copy link": headless Chromium blocks clipboard access.

**NOT TESTED:**
- Real mobile devices, Safari and Firefox (Chromium emulation only).
- Screen readers, and an automated colour-contrast audit.
- Load and performance.
- A production deployment (HTTPS, `secure` cookies, a hosted MongoDB).

**Known limitations, by design or out of scope:**
- A seller can delete a listing with pending reports; the reports remain for the admin as "Deleted listing".
- The database index that blocks duplicate bookings covers *pending* requests. The rule "no second request
  while one is accepted" is enforced by the application check only. A race needs two simultaneous requests while
  an accepted booking exists, so this is unlikely in practice.
- The login page source contains the local demo credentials (shown only on `localhost`). Remove them before a
  public deployment.
- Images are stored on local disk and map tiles come from the public OpenStreetMap server (see the README).

## 5. How to reproduce

```bash
npm install
npm test                       # 50 API and integration tests on a throwaway MongoDB
npm run seed && npm start      # then run the Postman collection against http://localhost:3000/api
```

`documentation/TESTING_CHECKLIST.md` lists the manual browser steps for each module.

## 6. Technology check

| Requirement | Verified |
|---|---|
| HTML5, CSS3, vanilla JavaScript (ES modules) | No framework or compiled language in `public/` (no React, Vue, Angular, jQuery, Tailwind or TypeScript files); no scripts or styles from other origins |
| Node.js, Express | Express 5 |
| MongoDB, Mongoose | Mongoose 9 against MongoDB 8 |
| JWT | `jsonwebtoken`, HS256, httpOnly cookie or Bearer header |
| RESTful APIs | Resource routes under `/api/*` with standard methods and status codes |

Other runtime dependencies are libraries, not frameworks:
- bcrypt (password hashing), helmet (security headers), express-rate-limit, multer (uploads), cookie-parser,
  morgan (logging) and dotenv (configuration).
- Leaflet (maps, required by the original brief) and Fontsource (self-hosted fonts).
