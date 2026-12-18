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
        folder: `smart-community/${folder}`,
        public_id: publicId,
        resource_type: "raw",
        format: "pdf",
      },
      (error, result) => {
        if (error) reject(error);
        else resolve({ url: result.secure_url, provider: "cloudinary" });
      },
    );
    stream.end(file.buffer);
  });
};

// Persistent serverless-safe PDF storage inside TiDB / MySQL (works on Vercel & local — never EROFS).
const uploadToDatabase = async (file, folder, publicId) => {
  await ensureMediaTable();
  const safePrefix = String(publicId || "cv")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 38) || "cv";
  const mediaId = `${safePrefix}-${crypto.randomBytes(6).toString("hex")}.pdf`;
  const safeFolder = String(folder || "internship-cvs")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 40) || "internship-cvs";

  await db.query(
    `INSERT INTO uploaded_media (id, folder, mime_type, byte_size, data)
     VALUES (?, ?, 'application/pdf', ?, ?)`,
    [mediaId, safeFolder, file.buffer.length, file.buffer],
  );

  return {
    url: `/api/media/${mediaId}`,
    provider: "database",
    mediaId,
  };
};

const uploadDocument = (file, { folder, publicId }) => {
  // Normalize browsers that upload PDFs with generic octet-stream MIME so signature check validates %PDF-
  const normalizedFile =
    file &&
    file.mimetype !== "application/pdf" &&
    String(file.originalname || "").toLowerCase().endsWith(".pdf")
      ? { ...file, mimetype: "application/pdf" }
      : file;

  assertValidFileSignature(
    normalizedFile,
    "Only valid PDF files are allowed for CV uploads.",
  );
  return cloudinaryConfigured()
    ? uploadToCloudinary(normalizedFile, folder, publicId)
    : uploadToDatabase(normalizedFile, folder, publicId);
};

module.exports = { uploadDocument };
