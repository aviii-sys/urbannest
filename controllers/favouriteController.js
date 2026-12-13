const Favourite = require('../models/Favourite');
const Property = require('../models/Property');
const ApiError = require('../utils/ApiError');
const { v, assertId } = require('../utils/validation');
const { ok, created } = require('../utils/respond');

/** GET /api/favourites  (buyer) — saved properties, newest first. */
async function listFavourites(req, res) {
  const items = await Favourite.find({ buyer: req.user._id })
    .sort({ createdAt: -1 })
    .populate({
      path: 'property',
      select: 'title price listingType propertyType city address images bedrooms bathrooms area status seller',
      populate: { path: 'seller', select: 'status' }
    })
    .lean();
  // "available" is true only when the public can open the listing: it is active and its seller is not suspended.
  items.forEach((f) => {
    if (!f.property) return;
    f.property.available = f.property.status === 'active' && !!f.property.seller && f.property.seller.status === 'active';
    delete f.property.seller;
  });
  return ok(res, items);
}

/** GET /api/favourites/ids  (buyer) — just the property ids, for heart icons on listing cards. */
async function favouriteIds(req, res) {
  const ids = await Favourite.find({ buyer: req.user._id }).distinct('property');
  return ok(res, ids);
}

/** POST /api/favourites  (buyer) { propertyId } */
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

/** DELETE /api/favourites/:propertyId  (buyer) */
async function removeFavourite(req, res) {
  assertId(req.params.propertyId, 'Favourite');
  const result = await Favourite.deleteOne({ buyer: req.user._id, property: req.params.propertyId });
  if (!result.deletedCount) throw ApiError.notFound('This property is not in your favourites.');
  return ok(res, null, { message: 'Removed from favourites.' });
}

module.exports = { listFavourites, favouriteIds, addFavourite, removeFavourite };
