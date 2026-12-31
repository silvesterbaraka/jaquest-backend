const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const mysqlPool = require("../config/database");

const uploadDir = process.env.PRIVATE_UPLOAD_DIR ||
  "/home/u355485036/domains/api.jaquestedu.com/private_documents";

function requireAdminToken(req, res, next) {
  const expected = process.env.ADMIN_DOCUMENT_TOKEN;
  const supplied = req.get("x-jaquest-admin-token") || "";

  if (!expected) {
    return res.status(503).json({
      success: false,
      message: "Administrator document access has not been configured."
    });
  }

  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);

  if (
    suppliedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)
  ) {
    return res.status(401).json({
      success: false,
      message: "Administrator access denied."
    });
  }

  next();
}

router.use(requireAdminToken);

router.get("/applications", async (req, res) => {
  try {
    const page = Math.max(1, Math.min(100000, Number.parseInt(req.query.page, 10) || 1));
    const limit = Math.max(1, Math.min(50, Number.parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;
    const search = String(req.query.search || "").trim().slice(0, 100);
    const where = search
      ? "WHERE student_name LIKE ? OR email LIKE ? OR country LIKE ?"
      : "";
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];

    const [countRows] = await mysqlPool.execute(
      `SELECT COUNT(*) AS total FROM applications ${where}`,
      params
    );

    const [rows] = await mysqlPool.execute(
      `SELECT id, student_name, email, country, phone, created_at
       FROM applications ${where}
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.json({
      success: true,
      applications: rows,
      pagination: {
        page,
        limit,
        total: Number(countRows[0].total),
        pages: Math.ceil(Number(countRows[0].total) / limit)
      }
    });
  } catch (error) {
    console.error("Admin application list error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve applications."
    });
  }
});

router.get("/applications/:applicationId/documents", async (req, res) => {
  const applicationId = Number.parseInt(req.params.applicationId, 10);
  if (!Number.isSafeInteger(applicationId) || applicationId < 1) {
    return res.status(400).json({ success: false, message: "Invalid application ID." });
  }

  try {
    const [rows] = await mysqlPool.execute(
      `SELECT id, application_id, document_type, original_name,
              mime_type, file_size, created_at
       FROM application_documents
       WHERE application_id = ?
       ORDER BY id ASC`,
      [applicationId]
    );

    return res.json({ success: true, documents: rows });
  } catch (error) {
    console.error("Admin document list error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve application documents."
    });
  }
});

router.get("/documents/:documentId/content", async (req, res) => {
  const documentId = Number.parseInt(req.params.documentId, 10);
  if (!Number.isSafeInteger(documentId) || documentId < 1) {
    return res.status(400).json({ success: false, message: "Invalid document ID." });
  }

  try {
    const [rows] = await mysqlPool.execute(
      `SELECT stored_name, original_name, mime_type
       FROM application_documents WHERE id = ? LIMIT 1`,
      [documentId]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Document not found." });
    }

    const document = rows[0];
    const allowedTypes = ["application/pdf", "image/jpeg", "image/png"];
    if (!allowedTypes.includes(document.mime_type)) {
      return res.status(415).json({ success: false, message: "Unsupported document type." });
    }

    const safeStoredName = path.basename(document.stored_name);
    if (safeStoredName !== document.stored_name) {
      return res.status(400).json({ success: false, message: "Invalid stored document name." });
    }

    const filePath = path.resolve(uploadDir, safeStoredName);
    if (path.dirname(filePath) !== path.resolve(uploadDir)) {
      return res.status(400).json({ success: false, message: "Invalid document path." });
    }

    await fs.promises.access(filePath, fs.constants.R_OK);

    const download = req.query.download === "1";
    const safeOriginalName = String(document.original_name || "document")
      .replace(/[\\r\\n"]/g, "_");
    const disposition = download ? "attachment" : "inline";

    res.setHeader("Content-Type", document.mime_type);
    res.setHeader("Content-Disposition",
      `${disposition}; filename="document"; filename*=UTF-8''${encodeURIComponent(safeOriginalName)}`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");

    return fs.createReadStream(filePath)
      .on("error", (error) => {
        console.error("Private document stream error:", error.message);
        if (!res.headersSent) res.status(500).end("Unable to read document.");
        else res.destroy(error);
      })
      .pipe(res);
  } catch (error) {
    if (error.code === "ENOENT") {
      return res.status(404).json({
        success: false,
        message: "The private document file could not be found."
      });
    }
    console.error("Admin document retrieval error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve document."
    });
  }
});

module.exports = router;
