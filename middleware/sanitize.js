/**
 * NoSQL-injection protection. Removes keys that start with "$" or contain "."
 * from request bodies and route params, so a payload such as
 * { "email": { "$gt": "" } } can never reach a MongoDB query as an operator.
 *
 * Query strings are parsed by Express 5's "simple" parser, which only
 * produces strings/arrays (never nested objects), and controllers check
 * types explicitly as a second layer.
 */
function clean(value, depth = 0) {
  if (depth > 10) return undefined;
  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.')) delete value[key];
      else value[key] = clean(value[key], depth + 1);
    }
  }
  return value;
}

function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === 'object') clean(req.body);
  if (req.params && typeof req.params === 'object') clean(req.params);
  next();
}

module.exports = { sanitizeRequest, clean };
