const crypto = require("crypto");
const { v2: cloudinary } = require("cloudinary");
const db = require("../config/db");
const { ensureMediaTable } = require("./imageUploadService");
const { assertValidFileSignature } = require("../utils/fileSignature");

const cloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );

const safeExtension = (file) => {
  const byMime = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
    "text/plain": ".txt",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      ".docx",
  };
  return byMime[file.mimetype] || "";
};

const uploadToCloudinary = (file, publicId) => {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  return new Promise((resolve, reject) => {
    const isImage = file.mimetype.startsWith("image/");
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "smart-community/messages",
        public_id: publicId,
        resource_type: isImage ? "image" : "raw",
      },
      (error, result) => {
        if (error) reject(error);
        else resolve({ url: result.secure_url, provider: "cloudinary" });
      },
    );
    stream.end(file.buffer);
  });
};

// Persistent serverless-safe attachment storage inside TiDB / MySQL (no local disk EROFS on Vercel).
const uploadToDatabase = async (file, publicId) => {
  await ensureMediaTable();
  const safePrefix = String(publicId || "msg")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 36) || "msg";
  const mediaId = `${safePrefix}-${crypto.randomBytes(6).toString("hex")}${safeExtension(file)}`;
  const mimeType = String(file.mimetype || "application/octet-stream").slice(0, 120);

  await db.query(
    `INSERT INTO uploaded_media (id, folder, mime_type, byte_size, data)
     VALUES (?, 'messages', ?, ?, ?)`,
    [mediaId, mimeType, file.buffer.length, file.buffer],
  );

  return {
    url: `/api/media/${mediaId}`,
    provider: "database",
    mediaId,
  };
};

const uploadMessageFile = (file, userId) => {
  assertValidFileSignature(
    file,
    "Chat files must be valid JPG, PNG, WebP, PDF, TXT, DOC, or DOCX files.",
  );
  const publicId = `msg-${userId}-${Date.now()}`;
  if (cloudinaryConfigured()) return uploadToCloudinary(file, publicId);
  return uploadToDatabase(file, publicId);
};

module.exports = { uploadMessageFile };
