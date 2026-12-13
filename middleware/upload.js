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
const config = require('../config/env');
const ApiError = require('../utils/ApiError');

const MIME_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

fs.mkdirSync(config.uploadDir, { recursive: true });

const storage = multer.diskStorage({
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
  for (const f of files) fs.promises.unlink(f.path).catch(() => {});
}

/** Verify magic bytes of every uploaded file. */
async function verifyImages(req, _res, next) {
  const files = req.files || [];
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

/** Delete a previously uploaded image given its public URL (/uploads/xyz.jpg). */
function deleteUploadedImage(url) {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return; // seed images are left alone
  const name = path.basename(url);
  fs.promises.unlink(path.join(config.uploadDir, name)).catch(() => {});
}

const propertyImages = [upload.array('images', config.maxImagesPerProperty), verifyImages];

module.exports = { propertyImages, removeFiles, deleteUploadedImage, detectImageType };
