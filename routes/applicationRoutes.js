
const express = require("express");
const router = express.Router();
const multer = require("multer");
const mysqlPool = require("../config/database");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// Private document storage: outside public_html.
const uploadDir =
  process.env.PRIVATE_UPLOAD_DIR ||
  "/home/u355485036/domains/api.jaquestedu.com/private_documents";

fs.mkdirSync(uploadDir, { recursive: true, mode: 0o700 });
fs.chmodSync(uploadDir, 0o700);

// Every file must be strictly smaller than 1 MB.
const MAX_FILE_SIZE = 1024 * 1024 - 1;

const storage = multer.diskStorage({
  destination: (req, file, callback) => {
    callback(null, uploadDir);
  },
  filename: (req, file, callback) => {
    callback(null, `${crypto.randomUUID()}.upload`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 3,
    fields: 30
  },
  fileFilter: (req, file, callback) => {
    const allowed = [
      "application/pdf",
      "image/jpeg",
      "image/png"
    ];

    if (!allowed.includes(file.mimetype)) {
      const error = new Error(
        "Only PDF, JPG and PNG documents are accepted."
      );
      error.status = 400;
      return callback(error);
    }

    callback(null, true);
  }
});

function detectFileType(buffer) {
  if (buffer.subarray(0, 5).toString() === "%PDF-") {
    return {
      extension: ".pdf",
      mimeType: "application/pdf"
    };
  }

  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return {
      extension: ".jpg",
      mimeType: "image/jpeg"
    };
  }

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([
        0x89, 0x50, 0x4e, 0x47,
        0x0d, 0x0a, 0x1a, 0x0a
      ])
    )
  ) {
    return {
      extension: ".png",
      mimeType: "image/png"
    };
  }

  return null;
}

async function removeFiles(files) {
  await Promise.all(
    (files || []).map(async (file) => {
      if (!file || !file.path) return;

      try {
        await fs.promises.unlink(file.path);
      } catch (error) {
        if (error.code !== "ENOENT") {
          console.error("Upload cleanup error:", error.message);
        }
      }
    })
  );
}

router.post("/apply", (req, res) => {
  upload.fields([
    { name: "passport", maxCount: 1 },
    { name: "transcripts", maxCount: 1 },
    { name: "other_documents", maxCount: 1 }
  ])(req, res, async (uploadError) => {
    if (uploadError) {
      const status =
        uploadError instanceof multer.MulterError
          ? 400
          : uploadError.status || 400;

      return res.status(status).json({
        success: false,
        message:
          uploadError.code === "LIMIT_FILE_SIZE"
            ? "Each document must be smaller than 1 MB."
            : uploadError.message || "Document upload failed."
      });
    }

    const uploadedFiles = Object.values(req.files || {}).flat();
    const savedPaths = [];

    let connection;
    let transactionStarted = false;

    try {
      const {
        student_name,
        email,
        dob,
        country,
        phone,
        alt_phone,
        parent_name,
        parent_contact,
        referred_by,
        message,

        // Academic details from the frontend.
        academic_qualification,
        preferred_study_level,
        intended_course
      } = req.body;

      if (
        !student_name ||
        !student_name.trim() ||
        !email ||
        !email.trim()
      ) {
        await removeFiles(uploadedFiles);

        return res.status(400).json({
          success: false,
          message: "Student name and email are required."
        });
      }

      if (
        !req.files ||
        !req.files.transcripts ||
        !req.files.transcripts.length
      ) {
        await removeFiles(uploadedFiles);

        return res.status(400).json({
          success: false,
          message: "Please upload your academic transcripts."
        });
      }

      // Validate actual document signatures.
      const validatedDocuments = [];

      for (const [fieldName, files] of Object.entries(req.files)) {
        for (const file of files) {
          const buffer = await fs.promises.readFile(file.path);
          const detected = detectFileType(buffer);

          if (!detected) {
            await removeFiles(uploadedFiles);

            return res.status(400).json({
              success: false,
              message:
                "One or more files are not valid PDF, JPG or PNG documents."
            });
          }

          validatedDocuments.push({
            file,
            fieldName,
            detected
          });
        }
      }

      // Rename files to random names after validation.
      const documents = [];

      for (const item of validatedDocuments) {
        const storedName =
          `${crypto.randomUUID()}${item.detected.extension}`;

        const finalPath = path.join(uploadDir, storedName);

        await fs.promises.rename(item.file.path, finalPath);
        savedPaths.push(finalPath);

        documents.push({
          documentType: item.fieldName,
          originalName: path.basename(item.file.originalname).slice(0, 255),
          storedName,
          mimeType: item.detected.mimeType,
          fileSize: item.file.size
        });
      }

      connection = await mysqlPool.getConnection();
      await connection.beginTransaction();
      transactionStarted = true;

      // Save the complete application, including academic details.
      const applicationSql = `
        INSERT INTO applications (
          student_name,
          email,
          dob,
          country,
          phone,
          alt_phone,
          parent_name,
          parent_contact,
          referred_by,
          message,
          academic_qualification,
          preferred_study_level,
          intended_course
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const values = [
        student_name.trim(),
        email.trim(),
        dob || null,
        country || null,
        phone || null,
        alt_phone || null,
        parent_name || null,
        parent_contact || null,
        referred_by || null,
        message || null,
        academic_qualification || null,
        preferred_study_level || null,
        intended_course || null
      ];

      const [applicationResult] =
        await connection.execute(applicationSql, values);

      const applicationId = applicationResult.insertId;

      // Save document records linked to the application.
      const documentSql = `
        INSERT INTO application_documents (
          application_id,
          document_type,
          original_name,
          stored_name,
          mime_type,
          file_size
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `;

      for (const document of documents) {
        await connection.execute(documentSql, [
          applicationId,
          document.documentType,
          document.originalName,
          document.storedName,
          document.mimeType,
          document.fileSize
        ]);
      }

      await connection.commit();
      transactionStarted = false;

      console.log(
        `Application ${applicationId} saved with ${documents.length} document(s).`
      );

      return res.status(201).json({
        success: true,
        message: "Application submitted successfully.",
        applicationId
      });

    } catch (error) {
      if (connection && transactionStarted) {
        try {
          await connection.rollback();
        } catch (rollbackError) {
          console.error(
            "Transaction rollback error:",
            rollbackError.message
          );
        }
      }

      await removeFiles(uploadedFiles);

      await Promise.all(
        savedPaths.map(async (filePath) => {
          try {
            await fs.promises.unlink(filePath);
          } catch (unlinkError) {
            if (unlinkError.code !== "ENOENT") {
              console.error(
                "Saved upload cleanup error:",
                unlinkError.message
              );
            }
          }
        })
      );

      console.error("Application submission error:", error);

      return res.status(500).json({
        success: false,
        message:
          "Server error while submitting application. Please try again."
      });

    } finally {
      if (connection) {
        connection.release();
      }
    }
  });
});

module.exports = router;
