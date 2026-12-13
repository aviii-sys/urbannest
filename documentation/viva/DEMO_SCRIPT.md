# UrbanNest: 5-Minute Live Demonstration Script

This script shows Buyer, Seller and Administrator features, with real data moving between the three roles. Every
step uses the demo data created by `npm run seed`. Practise it twice with a timer, then re-seed before the real
demo.

---

## Before the examiner arrives (about 5 minutes)

1. Start MongoDB (local service or Atlas, as configured in `.env`).
2. Reset and start the application:
   ```bash
   npm run seed     # resets all five collections to the demo data
   npm start        # http://localhost:3000
   ```
3. Open two browser windows side by side:
   - **Window A (normal):** for the **buyer**.
   - **Window B (private or incognito):** for the **seller**, then the **admin**.

   Separate windows keep separate login cookies, so both roles can stay logged in.
4. In both windows, open `http://localhost:3000/login`. The **Local demo accounts** buttons appear only on
   `localhost`. They fill in these accounts:

   | Role | Email | Password |
   |---|---|---|
   | Buyer | aarav.sharma@example.com | Buyer@123 |
   | Seller | rohan.mehta@example.com | Seller@123 |
   | Admin | admin@urbannest.local | Admin@12345 |

5. Keep these values ready in a text file to paste into the "Add property" form:
   - **Title:** `2 BHK Apartment near Sector 50 Metro, Noida`
   - **Description:** `Well-lit two-bedroom apartment on the 6th floor with covered parking and a park-facing balcony.`
   - **Type:** Apartment · **Listing:** For sale · **Price:** `8500000` · **Area:** `1100` · **Bedrooms / bathrooms:** 2 / 2
   - **Address:** `Sector 50` · **City:** `Noida` · **State:** `Uttar Pradesh`
   - **Optional:** one JPG or PNG photo on the desktop.
6. Optionally, open MongoDB Compass on the `urbannest` database to show records changing.

---

## The demonstration

### 0:00–0:30 · Homepage (no login)

**Do:** Open `http://localhost:3000`. Point to the figures for active listings, cities and registered sellers, and
to the city and type tiles.

**Say:** "These numbers are not typed into the HTML. The page calls `GET /api/properties/summary`, which counts
documents in MongoDB. The stack is plain HTML, CSS and JavaScript on the front, and Express with MongoDB behind."

### 0:30–1:30 · Buyer (Window A, logged in as Aarav)

1. Log in with the **Buyer** demo button. You land on `/buyer`.
2. Go to **Browse properties**. Set **City = Delhi** and **For rent**, then change the sort to **Price: low to
   high**.

   **Say:** "Filtering runs on the server. The query parameters become a MongoDB filter, and the search box is
   debounced."
3. Open **"2 BHK Semi-Furnished Flat for Rent in Saket"**:
   - click through the **photo gallery**;
   - point to the **map** (Leaflet with OpenStreetMap);
   - point to the line saying the seller's contact is shared only after they accept a visit.
4. Click **Save** (the heart). It changes to **Saved**.
5. In **Request a visit**, choose tomorrow's date and a time such as 11:00, add a short message, and submit. A
   toast confirms that the request was sent.
6. Search for **Bandra**. Open **"Luxury 3 BHK Sea-View Flat in Bandra West, Urgent Sale"** (₹85 lakh, which is
   suspiciously cheap), click **Report this listing**, choose **Suspected scam**, and submit.

   **Say:** "Two other buyers have already reported this listing. The admin will see three reports."

### 1:30–3:00 · Seller (Window B, logged in as Rohan)

1. Log in with the **Seller** demo button. You land on the **Overview**, which shows Rohan's listings and requests
   by status.
2. Go to **Booking requests → Pending**. Aarav's Saket request is there. Click **Accept**, type a note ("Please
   call when you reach J Block gate"), and confirm.

   **Say:** "The server checks that Rohan owns this property, and that pending to accepted is an allowed
   transition."
3. Go to **Add property** and paste the prepared values. Type **Noida** in City and press Tab so the map centres there, then
   **click the map** to drop the pin; latitude and longitude fill in automatically. Optionally attach the photo,
   then save.
4. The new listing appears in **My properties**.

   **Say:** "The photo is checked by its magic bytes, not just its file name. The `seller` field comes from the
   JWT, never from the form."
5. Optional (5 seconds): click **Add property** again and submit the empty form to show the field errors returned
   by the server with status 422.

### 3:00–4:15 · Administrator (Window B: log out, then log in as admin)

1. Click the **Log out** icon in the sidebar, then the **Admin** demo button. The **Overview** shows live platform statistics: users,
   listings, bookings, reports and recent activity.
2. Go to **Fraud reports → Pending**. Find the Bandra listing's reports. On one of them click **Resolve report**,
   keep **"Remove the listing from UrbanNest"** ticked, add a note ("Price far below market; seller could not
   verify ownership"), and confirm.
3. The other pending reports for the same listing leave the **Pending** tab; open **Resolved** to show all three.

   **Say:** "One decision removes the listing, cancels its open visits, and closes every pending report about it.
   All admin routes use `protect` and `authorize('admin')` on the server."
4. Go to **Properties**, set **Status = Removed**, and show the Bandra listing there.
5. Go to **Users** and point to the **Suspend** button.

   **Say:** "Suspension works immediately, because the role and status are read from the database on every
   request, not from the token."

   Do not actually suspend anyone in the timed run.

### 4:15–5:00 · Back to the buyer (Window A)

1. Go to **My bookings**. The Saket visit is now **Accepted**, with Rohan's note **and his phone number and
   email**, which were hidden before acceptance.
2. Go to **My reports**. The Bandra report shows **Resolved**, with the admin's note.
3. Go to **Saved properties**. The Saket flat is listed.

**Closing line:** "So a single booking and a single report moved through all three roles, and every rule was
enforced by the API, not just by the pages. I also have 50 automated tests and a 66-request Postman collection,
if you would like to see them."

---

## If the examiner asks for more (pick one)

| Request | What to show |
|---|---|
| "Show me security" | In Window A (buyer), open `http://localhost:3000/admin`. The page redirects. Then run Postman **Admin → Admin API with an invalid token (401)** and **Fraud reports → Admin API as buyer (403)** |
| "Show me the API" | Postman: **Properties (public) → Search: filters, sort, pagination**; point to `pagination` in the response |
| "Show me the code" | [middleware/auth.js](../../middleware/auth.js) (`protect` and `authorize`), then [bookingController.js](../../controllers/bookingController.js#L105) (`TRANSITIONS`) |
| "Show me the tests" | Run `npm test` (50 tests; the very first run downloads a MongoDB binary, so run it once before the viva) |
| "Show me mobile" | Browser developer tools → device toolbar, about 390 px wide. Show the menu, the filter drawer and the booking bar |

## If something goes wrong

| Problem | Fix |
|---|---|
| "Could not connect" / server exits at start | MongoDB is not running, or `MONGODB_URI` in `.env` is wrong. Start MongoDB, then `npm start` |
| Port already in use | Another copy is running. Stop it, or set `PORT=3001` in `.env` |
| "You already have an active visit request for this property" | Leftover data from a rehearsal. Run `npm run seed` and log in again |
| Demo buttons missing on the login page | You are not on `localhost`. Use `http://localhost:3000`, or type the credentials |
| Map is grey | No internet connection for the OpenStreetMap tiles. Explain this; the rest still works offline |

## After every rehearsal

Run `npm run seed`. It removes the listing you added, restores the Bandra listing and its pending reports, and
resets Aarav's bookings and favourites. The Postman collection also leaves a test listing behind; re-seed after
running it as well.
