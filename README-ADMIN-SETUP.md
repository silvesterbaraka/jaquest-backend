# JAQuest Administrator Portal

Adds a same-origin admin portal at /admin/, bcrypt password hashes, HttpOnly SameSite=Strict session cookies, login rate limiting, application search/filter, details, document preview/download, status updates and history. Existing application and appointment endpoints remain mounted.

## Verified production database

The existing MariaDB database is `u355485036_Jaquest`. The existing tables are:
- `applications` — primary key `id INT UNSIGNED`; includes application_status VARCHAR(40), scholarship_provider, admin_remarks, status_updated_at, academic_qualification, preferred_study_level and intended_course.
- `application_documents` — id and application_id are INT UNSIGNED; includes document_type, original_name, stored_name, mime_type, file_size and created_at.
- `application_status_history` — id BIGINT UNSIGNED; application_id INT UNSIGNED; changed_by VARCHAR(100).
- `appointments` — existing appointment form fields.

The migration in database/schema.sql creates only the administrators table. It does not alter or delete existing application, document, history or appointment records.

## Hostinger deployment checklist

1. Create a full database backup in Hostinger/phpMyAdmin.
2. Confirm the Hostinger Node.js application is configured to use this repository and the intended branch.
3. Confirm the Node.js version is 20 or newer.
4. Confirm the existing private upload folder is outside public_html and is the same folder used by routes/applicationRoutes.js. The current code default is `/home/u355485036/domains/api.jaquestedu.com/private_documents`.
5. Set the environment variables below in Hostinger's Node.js application environment. Do not commit a .env file or share secrets.
6. Run the SQL in database/schema.sql once, in database `u355485036_Jaquest`, after backup.
7. Install dependencies using Hostinger's supported install command. The package-lock.json must be regenerated to match package.json before using `npm ci`.
8. Run `npm run create-admin` in a secure server terminal to create the first administrator. Use a unique password of at least 12 characters.
9. Restart the Node.js application and test `/api/health`, then open `https://api.jaquestedu.com/admin/`.

## Environment variables

```env
NODE_ENV=production
PORT=5000
DB_HOST=your_hostinger_mysql_host
DB_PORT=3306
DB_USER=your_hostinger_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=u355485036_Jaquest
DB_SSL=false
DB_CONNECTION_LIMIT=10
ADMIN_JWT_SECRET=use_a_unique_random_secret_at_least_32_characters
FRONTEND_ORIGINS=https://silvesterbaraka.github.io,https://jaquestedu.com,https://www.jaquestedu.com,https://api.jaquestedu.com
PRIVATE_UPLOAD_DIR=/home/u355485036/domains/api.jaquestedu.com/private_documents
```

Use the actual database host, user, password and absolute upload path shown by your Hostinger account. Enable DB_SSL only if Hostinger provides the required CA/trust configuration. Never expose database credentials or ADMIN_JWT_SECRET in frontend code.

## API routes

- Existing: POST /api/apply
- Existing: POST /api/appointments
- Admin: POST /api/admin/login
- Admin: POST /api/admin/logout
- Admin: GET /api/admin/me
- Admin: GET /api/admin/dashboard
- Admin: GET /api/admin/applications
- Admin: GET /api/admin/applications/:id
- Admin: GET /api/admin/applications/:id/status-history
- Admin: PATCH /api/admin/applications/:id/status
- Admin: GET /api/admin/documents/:id/content (?download=1 to download)

Uploaded documents remain on Hostinger's persistent disk. Keep the private folder outside the public web root, restrict permissions, and ensure the Node.js process can read/write it. Confirm the exact folder path before deployment.
