const crypto = require("crypto");
const bcrypt = require("bcrypt");
const { getAsync } = require("../db");
const { ADMIN_LOGIN, ADMIN_PASSWORD } = require("./constants");

const adminSessions = new Map();
const userSessions = new Map();

const buildCookie = (name, value, maxAge) =>
  `${name}=${value}; HttpOnly; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
const clearCookie = (name) => `${name}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`;

function parseCookies(req) {
  const result = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (!name) continue;
    const value = rest.join("=");
    try {
      result[name] = decodeURIComponent(value);
    } catch {
      result[name] = value;
    }
  }
  return result;
}

function getSessionByToken(cookieName, store, req) {
  const token = parseCookies(req)[cookieName];
  return (token && store.get(token)) || null;
}

function getAdminSession(req) {
  return getSessionByToken("adminToken", adminSessions, req);
}

function createUserSessionToken(user) {
  const token = crypto.randomBytes(24).toString("hex");
  userSessions.set(token, { userId: user.id, loginAt: new Date().toISOString() });
  return token;
}

function applyClientAuthCookies(res, user) {
  const token = createUserSessionToken(user);
  res.append("Set-Cookie", buildCookie("userSession", token, 43200));
  res.append("Set-Cookie", buildCookie("userId", String(user.id), 43200));
  res.append("Set-Cookie", clearCookie("adminToken"));
}

function clearClientAuthCookies(res, req) {
  const token = parseCookies(req).userSession;
  if (token) userSessions.delete(token);
  res.append("Set-Cookie", clearCookie("userSession"));
  res.append("Set-Cookie", clearCookie("userId"));
}

async function loadUserRow(id) {
  const row = await getAsync(
    "SELECT id, full_name, phone, email FROM users WHERE id = ?",
    [id],
  );
  return row
    ? {
        id: row.id,
        fullName: row.full_name,
        phone: row.phone,
        email: row.email,
        accountType: "client",
      }
    : null;
}

async function getUserSession(req) {
  const cookies = parseCookies(req);
  const sessionToken = cookies.userSession;

  if (sessionToken) {
    const session = userSessions.get(sessionToken);
    if (session) {
      const user = await loadUserRow(session.userId);
      if (user) return user;
      userSessions.delete(sessionToken);
    }
  }

  const legacyId = Number(cookies.userId || 0);
  if (Number.isInteger(legacyId) && legacyId > 0) return loadUserRow(legacyId);
  return null;
}

async function resolveBookingUser(req) {
  const user = await getUserSession(req);
  if (user) return user;

  const admin = getAdminSession(req);
  if (!admin) return null;

  return {
    id: 0,
    fullName: admin.login || ADMIN_LOGIN,
    phone: "",
    email: "",
    isAdminFallback: true,
    role: "Администратор",
  };
}

function createAdminSession(res, req) {
  const token = crypto.randomBytes(24).toString("hex");
  const session = {
    login: ADMIN_LOGIN,
    role: "Администратор",
    loginAt: new Date().toISOString(),
  };
  adminSessions.set(token, session);
  res.append("Set-Cookie", buildCookie("adminToken", token, 43200));
  clearClientAuthCookies(res, req);
  return session;
}

function logoutAdmin(res, req) {
  const token = parseCookies(req).adminToken;
  if (token) adminSessions.delete(token);
  res.append("Set-Cookie", clearCookie("adminToken"));
}

async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

async function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  if (String(storedHash).startsWith("$2")) return bcrypt.compare(password, storedHash);
  return storedHash === crypto.createHash("sha256").update(password).digest("hex");
}

function isAdminCredentials(login, password) {
  return login.toLowerCase() === ADMIN_LOGIN && password === ADMIN_PASSWORD;
}

function requireAdmin(req, res, next) {
  const admin = getAdminSession(req);
  if (!admin) {
    return res.status(401).json({ message: "Нужна авторизация администратора." });
  }
  req.admin = admin;
  next();
}

async function requireUser(req, res, next) {
  try {
    const user = await resolveBookingUser(req);
    if (!user) {
      return res.status(401).json({
        message: "Для записи на тренировку войдите или зарегистрируйтесь.",
      });
    }
    req.user = user;
    next();
  } catch {
    res.status(500).json({ message: "Не удалось проверить сессию пользователя." });
  }
}

module.exports = {
  adminSessions,
  getAdminSession,
  getUserSession,
  resolveBookingUser,
  applyClientAuthCookies,
  clearClientAuthCookies,
  createAdminSession,
  logoutAdmin,
  hashPassword,
  verifyPassword,
  isAdminCredentials,
  requireAdmin,
  requireUser,
};
