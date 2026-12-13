/**
 * Secure image uploads:
 *  - only JPEG, PNG and WebP mime types are accepted,
 *  - file size and count are limited,
 *  - stored names are random (the client's filename is never used),
 *  - after upload the file's magic bytes are checked so a renamed
 *    script or HTML file cannot pass as an image.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { put, del } = require('@vercel/blob');
const config = require('../config/env');
const ApiError = require('../utils/ApiError');

const MIME_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const useBlob = Boolean(config.blobToken);

if (!useBlob) {
  fs.mkdirSync(config.uploadDir, { recursive: true });
}

const storage = useBlob
  ? multer.memoryStorage()
  : multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, config.uploadDir),
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${MIME_EXT[file.mimetype]}`)
  });

const upload = multer({
  storage,
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: config.maxImagesPerProperty, fields: 40 },
  fileFilter: (_req, file, cb) => {
    if (!MIME_EXT[file.mimetype]) return cb(new ApiError(422, 'Only JPEG, PNG or WebP images are allowed.'));
    cb(null, true);
  }
});

function detectImageType(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

function removeFiles(files = []) {
  for (const f of files) {
    if (f.path) fs.promises.unlink(f.path).catch(() => {});
    if (f.blobUrl && useBlob) del(f.blobUrl, { token: config.blobToken }).catch(() => {});
  }
}

/** Verify magic bytes of every uploaded file, and persist to Vercel Blob when configured. */
async function verifyImages(req, _res, next) {
  const files = req.files || [];
  if (useBlob) {
    for (const file of files) {
      if (detectImageType(file.buffer.subarray(0, 12)) !== file.mimetype) {
        throw new ApiError(422, `"${path.basename(file.originalname)}" is not a valid image file.`);
      }
    }
    try {
      for (const file of files) {
        const key = `properties/${Date.now()}-${crypto.randomBytes(12).toString('hex')}${MIME_EXT[file.mimetype]}`;
        const blob = await put(key, file.buffer, { access: 'public', contentType: file.mimetype, token: config.blobToken });
        file.blobUrl = blob.url;
      }
    } catch (err) {
      removeFiles(files);
      throw err;
    }
    return next();
  }

  for (const file of files) {
    const fh = await fs.promises.open(file.path, 'r');
    const { buffer } = await fh.read(Buffer.alloc(12), 0, 12, 0);
    await fh.close();
    if (detectImageType(buffer) !== file.mimetype) {
      removeFiles(files);
      throw new ApiError(422, `"${path.basename(file.originalname)}" is not a valid image file.`);
    }
  }
  next();
}

/** Delete a previously uploaded image given its public URL (/uploads/... or Vercel Blob URL). */
function deleteUploadedImage(url) {
  if (typeof url !== 'string') return;
  if (url.startsWith('/uploads/')) {
    const name = path.basename(url);
    fs.promises.unlink(path.join(config.uploadDir, name)).catch(() => {});
    return;
  }
  if (useBlob && /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//.test(url)) {
    del(url, { token: config.blobToken }).catch(() => {});
  }
}

const propertyImages = [upload.array('images', config.maxImagesPerProperty), verifyImages];

module.exports = { propertyImages, removeFiles, deleteUploadedImage, detectImageType };
