# JAQuest Administrator Portal

Adds a same-origin admin portal at /admin/, bcrypt password hashes, HttpOnly SameSite=Strict session cookies, login rate limiting, application search/filter, details, document preview/download, status updates and history. Existing application and appointment endpoints remain mounted.

## Deployment checklist
1. Back up live MySQL.
2. Inspect schema. Migration assumes applications.id is a numeric primary key and application_documents contains id, application_id, document_type, original_name, stored_name, mime_type, file_size and created_at.
3. Review and run database/schema.sql in the correct database. It does not drop existing tables or delete application rows. Stop if assumptions differ.
4. Set environment variables below in hosting dashboard.
5. Confirm PRIVATE_UPLOAD_DIR points to the existing private document directory and storage persists across deploys/restarts.
6. Deploy branch after review. Run npm run create-admin in a secure server shell. Never commit credentials.
7. Visit https://YOUR-BACKEND-HOST/admin/.

```env
NODE_ENV=production
PORT=5000
DB_HOST=your_mysql_host
DB_PORT=3306
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=your_mysql_database
DB_SSL=true
DB_CONNECTION_LIMIT=10
ADMIN_JWT_SECRET=generate_at_least_32_random_bytes
FRONTEND_ORIGINS=https://silvesterbaraka.github.io,https://jaquestedu.com,https://www.jaquestedu.com
PRIVATE_UPLOAD_DIR=/absolute/path/to/current/private_documents
```

Routes: POST /api/apply; POST /api/appointments; POST /api/admin/login; POST /api/admin/logout; GET /api/admin/me; GET /api/admin/dashboard; GET /api/admin/applications; GET /api/admin/applications/:id; GET /api/admin/applications/:id/status-history; PATCH /api/admin/applications/:id/status; GET /api/admin/documents/:id/content (?download=1 to download).

Existing uploads are stored on disk. Ephemeral storage can lose documents after restart/redeployment. Confirm durable storage before production.