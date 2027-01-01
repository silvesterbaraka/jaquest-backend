
const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const mysqlPool = require("../config/database");

const uploadDir = process.env.PRIVATE_UPLOAD_DIR ||
  "/home/u355485036/domains/api.jaquestedu.com/private_documents";

const ALLOWED_APPLICATION_STATUSES = [
  "Pending",
  "Under Review",
  "Documents Incomplete",
  "Forwarded to Provider",
  "Successful",
  "Unsuccessful"
];

const ALLOWED_DOCUMENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png"
];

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

function parsePositiveId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) return null;

  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

function normalizeOptionalText(value, maxLength) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return null;

  const cleaned = value.trim();
  return cleaned ? cleaned.slice(0, maxLength) : null;
}

router.use(requireAdminToken);

// =====================================================
// GET ALL APPLICATIONS
// =====================================================

router.get("/applications", async (req, res) => {
  try {
    const page = Math.max(
      1,
      Math.min(100000, Number.parseInt(req.query.page, 10) || 1)
    );

    const limit = Math.max(
      1,
      Math.min(50, Number.parseInt(req.query.limit, 10) || 20)
    );

    const offset = (page - 1) * limit;
    const search = String(req.query.search || "").trim().slice(0, 100);

    const where = search
      ? "WHERE student_name LIKE ? OR email LIKE ? OR country LIKE ?"
      : "";

    const params = search
      ? [`%${search}%`, `%${search}%`, `%${search}%`]
      : [];

    const [countRows] = await mysqlPool.execute(
      `SELECT COUNT(*) AS total
       FROM applications ${where}`,
      params
    );

    const [rows] = await mysqlPool.execute(
      `SELECT
          id,
          student_name,
          email,
          country,
          phone,
          application_status,
          scholarship_provider,
          admin_remarks,
          status_updated_at,
          created_at
       FROM applications
       ${where}
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const total = Number(countRows[0].total);

    return res.json({
      success: true,
      applications: rows,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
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

// =====================================================
// GET APPLICATION DOCUMENTS
// =====================================================

router.get("/applications/:applicationId/documents", async (req, res) => {
  const applicationId = parsePositiveId(req.params.applicationId);

  if (!applicationId) {
    return res.status(400).json({
      success: false,
      message: "Invalid application ID."
    });
  }

  try {
    const [rows] = await mysqlPool.execute(
      `SELECT
          id,
          application_id,
          document_type,
          original_name,
          mime_type,
          file_size,
          created_at
       FROM application_documents
       WHERE application_id = ?
       ORDER BY id ASC`,
      [applicationId]
    );

    return res.json({
      success: true,
      documents: rows
    });
  } catch (error) {
    console.error("Admin document list error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve application documents."
    });
  }
});

// =====================================================
// PREVIEW OR DOWNLOAD PRIVATE DOCUMENT
// =====================================================

router.get("/documents/:documentId/content", async (req, res) => {
  const documentId = parsePositiveId(req.params.documentId);

  if (!documentId) {
    return res.status(400).json({
      success: false,
      message: "Invalid document ID."
    });
  }

  try {
    const [rows] = await mysqlPool.execute(
      `SELECT stored_name, original_name, mime_type
       FROM application_documents
       WHERE id = ?
       LIMIT 1`,
      [documentId]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Document not found."
      });
    }

    const document = rows[0];

    if (!ALLOWED_DOCUMENT_TYPES.includes(document.mime_type)) {
      return res.status(415).json({
        success: false,
        message: "Unsupported document type."
      });
    }

    const safeStoredName = path.basename(document.stored_name);

    if (safeStoredName !== document.stored_name) {
      return res.status(400).json({
        success: false,
        message: "Invalid stored document name."
      });
    }

    const resolvedUploadDir = path.resolve(uploadDir);
    const filePath = path.resolve(resolvedUploadDir, safeStoredName);

    if (path.dirname(filePath) !== resolvedUploadDir) {
      return res.status(400).json({
        success: false,
        message: "Invalid document path."
      });
    }

    await fs.promises.access(filePath, fs.constants.R_OK);

    const download = req.query.download === "1";

    const safeOriginalName = String(
      document.original_name || "document"
    ).replace(/[\r\n"]/g, "_");

    const disposition = download ? "attachment" : "inline";

    res.setHeader("Content-Type", document.mime_type);
    res.setHeader(
      "Content-Disposition",
      `${disposition}; filename="document"; filename*=UTF-8''${encodeURIComponent(safeOriginalName)}`
    );

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");

    return fs.createReadStream(filePath)
      .on("error", (error) => {
        console.error("Private document stream error:", error.message);

        if (!res.headersSent) {
          res.status(500).end("Unable to read document.");
        } else {
          res.destroy(error);
        }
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

// =====================================================
// GET APPLICATION STATUS HISTORY
// =====================================================

router.get(
  "/applications/:applicationId/status-history",
  async (req, res) => {
    const applicationId = parsePositiveId(req.params.applicationId);

    if (!applicationId) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID."
      });
    }

    try {
      const [rows] = await mysqlPool.execute(
        `SELECT
            id,
            application_id,
            previous_status,
            new_status,
            scholarship_provider,
            admin_remarks,
            changed_by,
            created_at
         FROM application_status_history
         WHERE application_id = ?
         ORDER BY created_at DESC, id DESC`,
        [applicationId]
      );

      return res.json({
        success: true,
        history: rows
      });

    } catch (error) {
      console.error("Application status history error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to retrieve application status history."
      });
    }
  }
);

// =====================================================
// UPDATE APPLICATION STATUS
// =====================================================

router.patch(
  "/applications/:applicationId/status",
  async (req, res) => {
    const applicationId = parsePositiveId(req.params.applicationId);

    if (!applicationId) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID."
      });
    }

    const {
      application_status,
      scholarship_provider,
      admin_remarks
    } = req.body || {};

    if (
      typeof application_status !== "string" ||
      !ALLOWED_APPLICATION_STATUSES.includes(application_status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid application status.",
        allowed_statuses: ALLOWED_APPLICATION_STATUSES
      });
    }

    if (
      scholarship_provider !== undefined &&
      scholarship_provider !== null &&
      typeof scholarship_provider !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid scholarship provider."
      });
    }

    if (
      admin_remarks !== undefined &&
      admin_remarks !== null &&
      typeof admin_remarks !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid administrator remarks."
      });
    }

    const provider = normalizeOptionalText(scholarship_provider, 255);
    const remarks = normalizeOptionalText(admin_remarks, 5000);

    let connection;
    let transactionStarted = false;

    try {
      connection = await mysqlPool.getConnection();

      await connection.beginTransaction();
      transactionStarted = true;

      const [applications] = await connection.execute(
        `SELECT application_status
         FROM applications
         WHERE id = ?
         LIMIT 1
         FOR UPDATE`,
        [applicationId]
      );

      if (!applications.length) {
        await connection.rollback();
        transactionStarted = false;

        return res.status(404).json({
          success: false,
          message: "Application not found."
        });
      }

      const previousStatus = applications[0].application_status;

      await connection.execute(
        `UPDATE applications
         SET
            application_status = ?,
            scholarship_provider = ?,
            admin_remarks = ?,
            status_updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          application_status,
          provider,
          remarks,
          applicationId
        ]
      );

      await connection.execute(
        `INSERT INTO application_status_history (
            application_id,
            previous_status,
            new_status,
            scholarship_provider,
            admin_remarks,
            changed_by
         ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          applicationId,
          previousStatus,
          application_status,
          provider,
          remarks,
          "Administrator"
        ]
      );

      await connection.commit();
      transactionStarted = false;

      return res.json({
        success: true,
        message: "Application status updated successfully.",
        application: {
          id: applicationId,
          previous_status: previousStatus,
          application_status,
          scholarship_provider: provider,
          admin_remarks: remarks
        }
      });

    } catch (error) {
      if (connection && transactionStarted) {
        try {
          await connection.rollback();
        } catch (rollbackError) {
          console.error("Status update rollback error:", rollbackError.message);
        }
      }

      console.error("Application status update error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to update application status."
      });

    } finally {
      if (connection) {
        connection.release();
      }
    }
  }
);

module.exports = router;
