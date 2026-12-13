# Manual testing checklist

Run `npm run seed` first so the demo data is in a known state. Tick each item as you verify it.

## Public website (logged out)

- [ ] Homepage loads; the hero stats (active listings, cities, sellers) match the database
- [ ] The Buy/Rent tabs change the budget options; Search opens `/properties` with the chosen filters
- [ ] Featured properties show prices in lakh/crore format; rentals show "/month"
- [ ] "Browse by type" and "Browse by location" counts are correct and the links filter correctly
- [ ] "How it works" and "About" anchor links scroll to their sections
- [ ] `/properties`: every filter (search, buy/rent, city, type, budget, bedrooms, bathrooms) changes the results
- [ ] Sorting (newest, price low→high, high→low) and pagination work; the URL updates and can be shared
- [ ] Filter chips remove individual filters; "Reset all" clears them
- [ ] Property page: gallery arrows, thumbnails and keyboard arrows work; facts, amenities and map marker are shown
- [ ] Seller contact details are hidden for guests, with a prompt to log in
- [ ] Clicking the heart, "Book a visit" or "Report" sends you to login and returns you to the same page afterwards
- [ ] An unknown URL shows the 404 page
- [ ] Mobile width (≈390 px): the menu button opens the navigation; the filters open as a drawer

## Authentication

- [ ] Register a buyer → redirected to `/buyer`
- [ ] Register a seller without a phone → field error; with a phone → redirected to `/seller`
- [ ] Register with an existing email → "already registered" error on the email field
- [ ] Weak password or mismatched confirmation → field errors
- [ ] Login with a wrong password → generic "Invalid email or password"
- [ ] Login as `rahul.verma@example.com` (suspended) → "account has been suspended"
- [ ] Refresh a dashboard → you stay logged in (persistent cookie)
- [ ] Log out → dashboards redirect to login
- [ ] A buyer opening `/seller` or `/admin` is redirected to `/buyer` (and the APIs return 403)
- [ ] 21 failed logins within 15 minutes → "Too many attempts" (rate limit; successful logins are not counted)

## Buyer (`aarav.sharma@example.com` / `Buyer@123`)

- [ ] Overview stats match the Saved, Bookings and Reports views
- [ ] Browse: filters and sorting work; the heart saves and unsaves, and the sidebar count updates
- [ ] Saved: lists favourites; unsaving removes the card
- [ ] Property page: request a visit (past dates and times outside 9 AM–7 PM are rejected); the panel then shows "awaiting"
- [ ] A second request for the same property → "already have an active visit request"
- [ ] My bookings: tabs filter by status; Cancel asks for confirmation and sets the status to Cancelled
- [ ] Seller phone appears only on accepted bookings; the seller's note is shown
- [ ] Report a listing → "You reported this listing"; it appears in My reports as "Under review"
- [ ] Profile: change the name and phone; change the password (a wrong current password is rejected)

## Seller (`ananya.iyer@example.com` / `Seller@123`)

- [ ] Overview: total, active and unpublished counts and booking totals are correct
- [ ] Add property: submitting empty shows field errors from the server
- [ ] Fill in the form; clicking the map sets latitude and longitude; typing coordinates moves the pin; "Clear pin" works
- [ ] Upload JPEG/PNG/WebP images (previews shown, removable); a non-image or a file over 5 MB is refused
- [ ] Publish → the listing appears in My properties and on the public site, with its photos and map marker
- [ ] Edit: change the price, remove a photo, add a photo → changes saved
- [ ] Unpublish → hidden from public search (the property URL shows 404 to others); Publish restores it
- [ ] Delete → confirmation dialog → listing gone; its open bookings become Cancelled for the buyer
- [ ] Booking requests: Accept or Reject with a note; "Mark completed" appears only on or after the visit date
- [ ] Another seller's property id in `/seller#/edit/<id>` → error (403 from the API)

## Administrator (`admin@urbannest.local` / `Admin@12345`)

- [ ] Overview: the six stat cards match the database; recent activity lists the latest registrations, listings, bookings and reports
- [ ] Users: search, role and status filters; suspend a user (confirmation) → they cannot log in; reactivate
- [ ] Suspending a seller hides their listings from the public site; reactivating restores them
- [ ] Admin rows have no suspend button
- [ ] Properties: search and status filter; Remove a listing → hidden publicly, and the seller sees "Removed by admin" and cannot republish; Restore
- [ ] Fraud reports: Resolve with "Remove the listing" → the listing is removed and the second report on the same listing closes automatically
- [ ] Dismiss a report with notes → the buyer sees the notes in My reports
- [ ] Bookings: the status filter and pagination work

## API (Postman)

- [ ] Import `documentation/UrbanNest.postman_collection.json`
- [ ] Run "Login (buyer)": the token is stored in the collection variable `token`
- [ ] Call a seller-only endpoint with the buyer token → 403
- [ ] Call an admin endpoint without a token → 401
- [ ] Send `{"email": {"$gt": ""}, "password": "x"}` to login → 422

## Automated tests

- [ ] `npm test` → all tests pass
