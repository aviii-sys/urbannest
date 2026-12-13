/**
 * Builds the Express application (no network listening here, so tests can
 * import it directly). server.js connects to MongoDB and starts listening.
 */
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const mongoose = require('mongoose');
const config = require('./config/env');
const { connectDB } = require('./config/db');
const { sanitizeRequest } = require('./middleware/sanitize');
const { apiLimiter } = require('./middleware/rateLimiters');
const { errorHandler, apiNotFound } = require('./middleware/errorHandler');

const app = express();
const PUBLIC_DIR = path.join(__dirname, 'public');
const PAGES_DIR = path.join(PUBLIC_DIR, 'pages');

app.disable('x-powered-by');
if (config.isProduction || config.isVercel) app.set('trust proxy', 1);

// Security headers, including a Content Security Policy that only allows
// scripts from this origin (blocks injected inline scripts).
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: [
        "'self'",
        'data:',
        'blob:',
        'https://tile.openstreetmap.org',
        'https://*.tile.openstreetmap.org',
        'https://*.public.blob.vercel-storage.com'
      ],
      fontSrc: ["'self'"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: config.isProduction ? [] : null
    }
  },
  crossOriginEmbedderPolicy: false
}));

if (!config.isTest) app.use(morgan(config.isProduction ? 'combined' : 'dev'));

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(sanitizeRequest);

// ---- REST API ----
app.use('/api', apiLimiter);
app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));
app.use('/api', async (_req, _res, next) => {
  if (config.isTest || mongoose.connection.readyState === 1) return next();
  config.assertValid();
  await connectDB(config.mongoUri);
  next();
});
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/properties', require('./routes/propertyRoutes'));
app.use('/api/bookings', require('./routes/bookingRoutes'));
app.use('/api/favourites', require('./routes/favouriteRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api', apiNotFound);

// ---- Static frontend ----
app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d', index: false }));
app.use('/vendor/leaflet', express.static(path.join(__dirname, 'node_modules/leaflet/dist'), { maxAge: '30d' }));
app.use('/vendor/fonts/inter', express.static(path.join(__dirname, 'node_modules/@fontsource-variable/inter'), { maxAge: '30d' }));
app.use('/vendor/fonts/source-serif-4', express.static(path.join(__dirname, 'node_modules/@fontsource-variable/source-serif-4'), { maxAge: '30d' }));
app.use(express.static(PUBLIC_DIR, { maxAge: config.isProduction ? '1h' : 0 }));

// Clean URLs for the HTML pages.
const PAGES = {
  '/properties': 'properties.html',
  '/property': 'property.html',
  '/login': 'login.html',
  '/register': 'register.html',
  '/buyer': 'buyer-dashboard.html',
  '/seller': 'seller-dashboard.html',
  '/admin': 'admin-dashboard.html'
};
for (const [route, file] of Object.entries(PAGES)) {
  app.get(route, (_req, res) => res.sendFile(path.join(PAGES_DIR, file)));
}

app.use((req, res, next) => {
  if (req.method !== 'GET') return next();
  res.status(404).sendFile(path.join(PAGES_DIR, '404.html'), (err) => {
    if (err && !res.headersSent) res.status(404).type('html').send('<h1>404 - Page not found</h1><p><a href="/">Back to UrbanNest</a></p>');
  });
});

app.use(errorHandler);

module.exports = app;
