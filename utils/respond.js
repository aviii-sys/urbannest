/** Helpers that keep every successful JSON response in the same shape. */
function ok(res, data, extra = {}) {
  return res.status(200).json({ success: true, ...extra, data });
}

function created(res, data, extra = {}) {
  return res.status(201).json({ success: true, ...extra, data });
}

module.exports = { ok, created };
