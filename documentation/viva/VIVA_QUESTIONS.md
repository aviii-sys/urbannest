# UrbanNest: 40 Viva Questions with Simple Answers

Each answer is short enough to say aloud in about 30 seconds and names the file to open if the examiner asks
"show me". Read the details in [TECHNICAL_GUIDE.md](TECHNICAL_GUIDE.md).

> **Tip:** Do not memorise these word for word. Understand the idea, open the file, and explain it in your own
> words. If you do not know an answer, say what you *do* know and where you would look.

---

## A. Project and architecture

**1. What is UrbanNest, in one sentence?**
A web application where sellers list properties, buyers search, save and book site visits, and administrators
moderate listings and fraud reports.

**2. Which problem does it solve?**
Listings are scattered, visit arrangements are informal, and fake listings are hard to report. UrbanNest puts
search, visit booking and fraud reporting in one place, with an admin who can act on reports.

**3. What is the technology stack, and why no React?**
HTML5, CSS3 and vanilla JavaScript on the frontend; Node.js and Express on the backend; MongoDB with Mongoose;
JWT and bcrypt for authentication. The project brief did not allow frameworks. Working without one also shows that
I understand the DOM, `fetch` and HTTP directly.

**4. Describe the architecture.**
Three tiers: the browser, an Express server, and MongoDB. Express serves both the static pages and the JSON REST
API from the same origin. Inside the server, a request passes through global middleware, then a router, then
auth middleware, then a controller, then a Mongoose model. See the diagram in section 3 of the guide.

**5. Why are `app.js` and `server.js` separate?**
`app.js` builds and exports the Express app; `server.js` connects to MongoDB and starts listening. The tests import
`app.js` directly with supertest, without opening a real port.

**6. What does a middleware do? Give examples from your project.**
A middleware is a function that runs before the route handler and can modify the request or stop it. Examples:
`express.json` parses the body, `sanitizeRequest` removes `$` keys, `apiLimiter` limits request rates, `protect`
checks the JWT, and `authorize` checks the role. All are in [app.js](../../app.js#L43) and
[middleware/](../../middleware).

**7. How are errors handled?**
Controllers throw an `ApiError` (for example `ApiError.notFound()`). Express 5 forwards errors from async functions
automatically to [errorHandler.js](../../middleware/errorHandler.js#L16), which sends
`{ success: false, message, errors }` with the right status code. It hides internal messages in production.

## B. Database

**8. Why MongoDB?**
Property data fits naturally into documents: amenities and images are arrays inside the listing, with no extra
tables. Mongoose adds schemas, validation and indexes, so the data still has structure.

**9. Name the five collections and their purpose.**
`users` (accounts and roles), `properties` (listings), `bookings` (visit requests), `favourites` (saved listings),
and `fraudreports` (reports about listings). See [models/](../../models).

**10. How are collections related?**
By `ObjectId` references:
- `Property.seller` points to a User.
- A booking points to its buyer, its seller and its property.
- A favourite points to a buyer and a property; it is a many-to-many link.
- A report points to its reporter, the property, and the admin who reviewed it.

`populate()` loads the referenced documents when reading.

**11. Why does a booking store `seller` when the property already has it?**
So the seller's dashboard can query `Booking.find({ seller: id })` directly and use an index, without first
looking up all of the seller's properties.

**12. What is an index? Which ones did you add?**
An index makes queries on certain fields fast, like an index in a book. Examples:
- a unique index on `email`;
- compound indexes on properties for status plus price, city or date;
- a unique index on favourite `buyer + property`;
- partial unique indexes for pending bookings and pending reports.

**13. What is a partial unique index, and where do you use it?**
A unique rule that applies only to documents matching a filter. In [Booking.js](../../models/Booking.js#L23) a
buyer can have only one *pending* request per property, but old cancelled or completed bookings do not block a new
request.

**14. How do you prevent a buyer from saving the same property twice?**
In two ways:
- a unique compound index on `{ buyer, property }` ([Favourite.js](../../models/Favourite.js#L12));
- an upsert with `$setOnInsert` in [favouriteController.js](../../controllers/favouriteController.js#L33), so a
  second save simply returns 200 "Already in your favourites".

**15. What happens to bookings and favourites when a seller deletes a property?**
[deleteProperty](../../controllers/propertyController.js#L274) deletes the favourites, marks pending and accepted
bookings as `cancelled` with a note, deletes the property, and deletes its photo files from disk.

## C. Authentication and security

**16. How does login work?**
The server finds the user by email and compares the password with the stored bcrypt hash. If it matches and the
account is active, it signs a JWT and sets it in an httpOnly cookie. See
[authController.js](../../controllers/authController.js#L39).

**17. What is a JWT, and what does yours contain?**
A signed token with three parts: header, payload and signature. Mine contains `sub` (user id) and `role`, is signed
with HS256 using the secret from `.env`, and expires in 7 days ([utils/token.js](../../utils/token.js#L6)).

**18. Where is the token stored, and why there?**
In an **httpOnly** cookie, so page JavaScript (including injected scripts) cannot read it. `SameSite=Strict` stops
other websites from sending it, which protects against CSRF. It is not stored in `localStorage`.

**19. If the role is inside the token, could a user edit it to become admin?**
No, for two reasons:
- Changing the payload breaks the signature, so `jwt.verify` fails.
- `protect` reloads the user from MongoDB on every request and uses the database role, not the token's
  ([auth.js](../../middleware/auth.js#L13)).

A test in [audit.test.js](../../tests/audit.test.js) checks this.

**20. Why bcrypt and not SHA-256?**
bcrypt is deliberately slow and adds a random salt to every password. Guessing passwords from a stolen database
therefore takes far longer, and identical passwords get different hashes. SHA-256 is designed to be fast, which
helps an attacker.

**21. How do you make sure the password hash is never sent to the browser?**
The field has `select: false`, so queries leave it out. The model's `toJSON` transform also deletes it
([User.js](../../models/User.js#L45)).

**22. What happens to a logged-in user when an admin suspends them?**
Their next request fails. `protect` reads the status from the database, sees `suspended`, clears the cookie and
returns 403. Their listings are also hidden from public search.

**23. What happens to other sessions when a user changes their password?**
The user model records `passwordChangedAt`. `loadUser` rejects any token issued before that moment
([auth.js](../../middleware/auth.js#L24)), so other devices are signed out. The current device receives a new
token.

**24. How do you protect against NoSQL injection?**
In two layers:
- [sanitize.js](../../middleware/sanitize.js#L10) removes keys that start with `$` or contain `.` from the body
  and params, and Express 5's simple query parser never builds objects from the query string.
- The validators check that each field has the right type, so `{"$gt": ""}` in place of an email fails with 422.

**25. How do you prevent XSS without a framework?**
- All dynamic HTML is built with the `html` tagged template, which escapes every value
  ([utils.js](../../public/js/utils.js#L33)).
- Map popups use `textContent`.
- The Content Security Policy allows scripts only from this site, which blocks inline scripts.

**26. How are image uploads secured?**
[upload.js](../../middleware/upload.js):
- only JPEG, PNG or WebP are accepted;
- at most 8 files of 5 MB each;
- files get random names;
- after upload, the file's first bytes (magic bytes) are checked, so a renamed script is rejected.

**27. What is rate limiting, and why did you add it?**
It limits how many requests one IP can make in a time window. Login and registration allow 20 *failed* attempts
per 15 minutes, which slows down password guessing. The whole API allows 600 requests per 15 minutes
([rateLimiters.js](../../middleware/rateLimiters.js#L11)).

## D. Features

**28. What is RBAC, and how is it implemented?**
Role-based access control means the allowed actions depend on the user's role. `authorize('seller')` on a route
returns 403 for any other role ([auth.js](../../middleware/auth.js#L56)). For admin routes, one line protects them
all: `router.use(protect, authorize('admin'))`.

**29. A seller is logged in. Can they edit another seller's property?**
No. The role check passes, but [loadOwnedProperty](../../controllers/propertyController.js#L223) compares
`property.seller` with `req.user._id` and returns 403 "You can only manage your own properties."

**30. Frontend pages also check the role. Is that enough?**
No. The frontend check (`requireRole`) only redirects users to the right dashboard for convenience. Anyone can call
the API with Postman, so the real check must be on the server, and it is.

**31. How does search and filtering work?**
The filter form sends query parameters to `GET /api/properties`.
[buildPublicFilter](../../controllers/propertyController.js#L36) turns them into a MongoDB filter:
- regex for text, with the user's text escaped first;
- `$gte` and `$lte` for price;
- "at least" for bedrooms and bathrooms.

It always adds `status: 'active'` and excludes suspended sellers. Sorting uses a whitelist, and pagination uses
`skip` and `limit` (at most 48 per page).

**32. Why is the search box debounced?**
Without debouncing, every key press would send a request. [listing.js](../../public/js/listing.js#L204) waits until
the user stops typing for 350 ms. A request counter also ignores old responses that arrive late.

**33. How is the map implemented?**
With Leaflet and OpenStreetMap tiles (free, no API key), served from `node_modules` at `/vendor/leaflet`. The
property page shows a marker. The seller form has a picker: clicking the map fills latitude and longitude
([map.js](../../public/js/map.js#L65)). The server validates the coordinate ranges.

**34. Walk me through the booking life cycle.**
1. The buyer requests a date and time, and the booking becomes `pending`.
2. The seller accepts or rejects it.
3. An accepted visit can be marked `completed` on or after the visit date.
4. The buyer can cancel a pending or accepted visit before the visit date.

Allowed changes are a whitelist: `TRANSITIONS` in [bookingController.js](../../controllers/bookingController.js#L105).

**35. What validations apply when booking a visit?**
- The date must be valid, from today (India time) up to 90 days ahead.
- The time must be between 09:00 and 19:00.
- The property and its seller must be active.
- There must be no existing pending or accepted request for the same property; otherwise the server returns 409.

See [createBooking](../../controllers/bookingController.js#L18).

**36. When does a buyer see the seller's phone number, and why not always?**
Only after the seller accepts their visit. This protects sellers from spam. The rule is applied in both
`getMyBookings` and `getProperty` (`contactShared`,
[propertyController.js](../../controllers/propertyController.js#L161)).

**37. Explain the fraud reporting flow.**
1. A buyer reports a listing with a reason; a description is required for "other".
2. Duplicate pending reports return 409.
3. The admin either dismisses the report, or resolves it and optionally removes the listing.
4. Removing a listing cancels its open bookings and closes every other pending report on it
   ([adminController.js](../../controllers/adminController.js#L191)).
5. The reporter sees the result and the admin's notes under "My reports".

**38. Are the dashboard numbers hard-coded?**
No. Every number comes from MongoDB queries:
- `getStats` uses aggregation ([adminController.js](../../controllers/adminController.js#L15));
- `getDashboard` uses counts ([userController.js](../../controllers/userController.js#L55));
- the homepage figures come from `/api/properties/summary`.

The HTML only contains a placeholder.

## E. Testing, challenges and future

**39. How did you test the project?**
- **50 automated tests** with Node's test runner and supertest, against a real in-memory MongoDB (`npm test`).
- A **Postman collection** of 66 requests with assertions; the last run had 0 failures.
- Browser walkthroughs on desktop and mobile widths.

The results are in [AUDIT_REPORT.md](../AUDIT_REPORT.md).

**40. What was the hardest bug, and what would you add next?**
**Hardest bug:** Mongoose's `populate().lean()` shared one seller object between bookings with the same seller.
Hiding the phone on a rejected booking therefore also hid it on an accepted one. A test caught it, and I fixed it
by building a separate object per booking.

**Next features:**
- cloud image storage;
- email notifications and password reset;
- "near me" search with a `2dsphere` geospatial index;
- an availability calendar for visits.
