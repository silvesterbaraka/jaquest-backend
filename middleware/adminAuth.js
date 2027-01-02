const jwt = require("jsonwebtoken");

function requireAdmin(req, res, next) {
  const token = req.cookies && req.cookies.jaquest_admin;
  if (!token) {
    return res.status(401).json({ success: false, message: "Please sign in." });
  }
  try {
    const payload = jwt.verify(token, process.env.ADMIN_JWT_SECRET, {
      issuer: "jaquest-backend",
      audience: "jaquest-admin"
    });
    req.admin = { id: payload.sub, email: payload.email, name: payload.name };
    next();
  } catch {
    res.clearCookie("jaquest_admin", cookieOptions());
    return res.status(401).json({ success: false, message: "Your session has expired. Please sign in again." });
  }
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 8 * 60 * 60 * 1000
  };
}

module.exports = { requireAdmin, cookieOptions };