const crypto = require("crypto");
const { v2: cloudinary } = require("cloudinary");
const db = require("../config/db");
const { assertValidFileSignature } = require("../utils/fileSignature");

const EXTENSION_BY_TYPE = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

let mediaTableReadyPromise = null;

const ensureMediaTable = async () => {
  if (!mediaTableReadyPromise) {
    mediaTableReadyPromise = (async () => {
      await db.query(
        `CREATE TABLE IF NOT EXISTS uploaded_media (
          id VARCHAR(64) NOT NULL,
          folder VARCHAR(40) NOT NULL DEFAULT 'avatars',
          mime_type VARCHAR(120) NOT NULL,
          byte_size INT NOT NULL DEFAULT 0,
          data LONGBLOB NOT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (id),
          KEY idx_uploaded_media_folder (folder, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci`,
      );
      await db
        .query("ALTER TABLE uploaded_media MODIFY COLUMN mime_type VARCHAR(120) NOT NULL")
        .catch(() => {});
    })().catch((err) => {
      mediaTableReadyPromise = null;
      throw err;
    });
  }
  return mediaTableReadyPromise;
};

const cloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );

const uploadToCloudinary = (file, folder, publicId) => {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        overwrite: true,
        resource_type: "image",
        transformation: [{ width: 1000, height: 1000, crop: "limit", quality: "auto" }],
      },
      (error, result) => {
        if (error) reject(error);
        else resolve({ url: result.secure_url, provider: "cloudinary" });
      },
    );
    stream.end(file.buffer);
  });
};

// Persistent serverless-safe image storage inside TiDB / MySQL (works on Vercel & local).
const uploadToDatabase = async (file, folder, publicId) => {
  await ensureMediaTable();
  const extension = EXTENSION_BY_TYPE[file.mimetype] || ".jpg";
  const safePrefix = String(publicId || "img")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 32) || "img";
  const mediaId = `${safePrefix}-${crypto.randomBytes(6).toString("hex")}${extension}`;
  const safeFolder = String(folder || "avatars").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "avatars";

  await db.query(
    `INSERT INTO uploaded_media (id, folder, mime_type, byte_size, data)
     VALUES (?, ?, ?, ?, ?)`,
    [mediaId, safeFolder, file.mimetype, file.buffer.length, file.buffer],
  );

  return {
    url: `/api/media/${mediaId}`,
    provider: "database",
    mediaId,
  };
};

const getStoredMedia = async (mediaId) => {
  const cleanId = String(mediaId || "").trim();
  if (!/^[a-zA-Z0-9._-]{4,64}$/.test(cleanId)) return null;
  await ensureMediaTable();
  const [[row]] = await db.query(
    "SELECT id, mime_type AS mimeType, byte_size AS byteSize, data FROM uploaded_media WHERE id = ? LIMIT 1",
    [cleanId],
  );
  return row || null;
};

const uploadImage = (file, { folder, publicId }) => {
  assertValidFileSignature(file, "Only valid JPG, PNG, and WebP images are allowed.");
  if (cloudinaryConfigured()) {
    return uploadToCloudinary(file, `smart-community/${folder}`, publicId);
  }
  return uploadToDatabase(file, folder, publicId);
};

module.exports = {
  ensureMediaTable,
  getStoredMedia,
  uploadImage,
};
