const multer = require("multer");

const ALLOWED_PDF_MIMES = new Set([
  "application/pdf",
  "application/x-pdf",
  "application/octet-stream",
  "",
]);

const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    const mime = String(file.mimetype || "").toLowerCase();
    const isPdfName = String(file.originalname || "").toLowerCase().endsWith(".pdf");
    if (mime === "application/pdf" || (isPdfName && ALLOWED_PDF_MIMES.has(mime))) {
      return callback(null, true);
    }
    return callback(new Error("Only PDF files are allowed for CV uploads."));
  },
});

module.exports = documentUpload;
