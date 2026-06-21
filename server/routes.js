const path = require("path");
const express = require("express");
const {
  allAsync,
  getAsync,
  runAsync,
  lookupTrainingId,
  lookupCoachId,
  SCHEDULE_SELECT,
  APPLICATIONS_SELECT,
} = require("../db");
const {
  APPLICATION_STATUSES,
  PAYMENT_LABELS,
  STATUS_LABELS,
  WEEKDAYS,
  AUDIENCES,
} = require("./constants");
const { sendError, safe, parsePositiveId } = require("./http");
const {
  validateApplication,
  validateUserRegistration,
  validateScheduleItem,
} = require("./validators");
const {
  getAdminSession,
  getUserSession,
  applyClientAuthCookies,
  clearClientAuthCookies,
  createAdminSession,
  logoutAdmin,
  hashPassword,
  verifyPassword,
  isAdminCredentials,
  requireAdmin,
  requireUser,
} = require("./auth");

const LEGACY_REDIRECTS = [
  ["/admin.html", "/admin"],
  ["/profile.html", "/profile"],
  ["/cabinet.html", "/cabinet"],
  ["/user-login.html", "/user-login"],
  ["/user-register.html", "/user-register"],
  ["/user-auth.html", "/user-login"],
  ["/login.html", "/user-login"],
  ["/index.html", "/"],
];

function registerLegacyRoutes(app) {
  for (const [from, to] of LEGACY_REDIRECTS) {
    app.get(from, (req, res) => {
      const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
      res.redirect(302, to + query);
    });
  }
}

function registerPublicRoutes(app) {
  for (const [url, table, message] of [
    ["/api/coaches", "coaches", "Не удалось загрузить тренеров."],
    ["/api/trainings", "trainings", "Не удалось загрузить тренировки."],
  ]) {
    app.get(
      url,
      safe(async (req, res) => {
        res.json(await allAsync(`SELECT * FROM ${table} ORDER BY id ASC`));
      }, message),
    );
  }

  app.get(
    "/api/schedule",
    safe(async (req, res) => {
      let rows = await allAsync(`${SCHEDULE_SELECT} ORDER BY s.id ASC`);
      const coach = String(req.query.coach || "").trim();
      const training = String(req.query.training || "").trim();
      const weekday = String(req.query.weekday || "").trim();
      const audience = String(req.query.audience || "").trim();

      if (coach) rows = rows.filter((row) => row.coach_name === coach);
      if (training) rows = rows.filter((row) => row.training_title === training);
      if (weekday) rows = rows.filter((row) => row.weekday === weekday);
      if (audience) {
        const allowed = new Set(
          (
            await allAsync(
              "SELECT title FROM trainings WHERE audience = ? OR audience = 'all'",
              [audience],
            )
          ).map((item) => item.title),
        );
        rows = rows.filter((row) => allowed.has(row.training_title));
      }
      res.json(rows);
    }, "Не удалось загрузить расписание."),
  );
}

function registerUserRoutes(app) {
  app.post("/api/applications", requireUser, async (req, res) => {
    const { isValid, errors, normalized } = validateApplication(req.body);
    if (!isValid) {
      return res.status(400).json({ message: "Проверьте данные формы.", errors });
    }
    if (
      !req.user.isAdminFallback &&
      normalized.email.toLowerCase() !== req.user.email.toLowerCase()
    ) {
      return res.status(400).json({ message: "Email заявки должен совпадать с email аккаунта." });
    }
    try {
      const trainingId = await lookupTrainingId(normalized.trainingTitle);
      if (!trainingId) {
        return res.status(400).json({ message: "Выбранная тренировка не найдена." });
      }
      const userId = req.user.isAdminFallback ? null : req.user.id;
      await runAsync(
        "INSERT INTO applications (user_id, training_id, full_name, phone, email, payment_method, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [
          userId,
          trainingId,
          normalized.fullName,
          normalized.phone,
          normalized.email,
          normalized.paymentMethod,
          "new",
          new Date().toISOString(),
        ],
      );
      res.status(201).json({ message: "Заявка успешно отправлена." });
    } catch {
      res.status(500).json({ message: "Не удалось сохранить заявку." });
    }
  });

  app.post("/api/user/register", async (req, res) => {
    const { isValid, errors, normalized } = validateUserRegistration(req.body);
    if (!isValid) {
      return res.status(400).json({ message: "Проверьте данные формы регистрации.", errors });
    }
    try {
      if (await getAsync("SELECT id FROM users WHERE email = ?", [normalized.email])) {
        return res.status(409).json({ message: "Пользователь с таким email уже существует." });
      }
      await runAsync(
        "INSERT INTO users (full_name, phone, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
        [
          normalized.fullName,
          normalized.phone,
          normalized.email,
          await hashPassword(normalized.password),
          new Date().toISOString(),
        ],
      );
      const user = await getAsync(
        "SELECT id, full_name, phone, email FROM users WHERE email = ?",
        [normalized.email],
      );
      if (!user) {
        return res.status(500).json({ message: "Не удалось сохранить профиль пользователя." });
      }
      applyClientAuthCookies(res, user);
      res.status(201).json({
        message: "Регистрация успешна. Вы вошли в аккаунт.",
        accountType: "client",
        user: {
          id: user.id,
          fullName: user.full_name,
          phone: user.phone,
          email: user.email,
        },
      });
    } catch {
      res.status(500).json({ message: "Не удалось зарегистрировать пользователя." });
    }
  });

  app.post("/api/user/login", async (req, res) => {
    const login = String(req.body.email || "").trim();
    const password = String(req.body.password || "").trim();
    if (!login || !password) {
      return res.status(400).json({
        message: "Введите email (или логин администратора) и пароль.",
      });
    }
    try {
      if (isAdminCredentials(login, password)) {
        const session = createAdminSession(res, req);
        return res.json({
          message: "Вход выполнен.",
          accountType: "admin",
          user: session,
        });
      }
      const user = await getAsync(
        "SELECT id, full_name, phone, email, password_hash FROM users WHERE email = ?",
        [login.toLowerCase()],
      );
      if (!user || !(await verifyPassword(password, user.password_hash))) {
        return res.status(401).json({ message: "Неверный email или пароль." });
      }
      if (!String(user.password_hash).startsWith("$2")) {
        await runAsync("UPDATE users SET password_hash = ? WHERE id = ?", [
          await hashPassword(password),
          user.id,
        ]);
      }
      applyClientAuthCookies(res, user);
      res.json({
        message: "Вход выполнен.",
        accountType: "client",
        user: {
          id: user.id,
          fullName: user.full_name,
          phone: user.phone,
          email: user.email,
        },
      });
    } catch {
      res.status(500).json({ message: "Не удалось выполнить вход." });
    }
  });

  app.post("/api/user/logout", (req, res) => {
    clearClientAuthCookies(res, req);
    res.json({ message: "Вы вышли из аккаунта." });
  });

  app.get("/api/user/me", async (req, res) => {
    try {
      const user = await getUserSession(req);
      if (user) return res.json(user);
      const admin = getAdminSession(req);
      if (admin) {
        return res.json({
          id: 0,
          fullName: admin.login || "admin",
          phone: "",
          email: "",
          accountType: "admin",
          isAdminFallback: true,
          role: admin.role,
        });
      }
      res.status(401).json({ message: "Пользователь не авторизован." });
    } catch {
      res.status(500).json({ message: "Не удалось получить профиль пользователя." });
    }
  });

  app.get(
    "/api/user/applications",
    safe(async (req, res) => {
      const user = await getUserSession(req);
      if (!user) return sendError(res, 401, "Войдите в аккаунт.");
      res.json(
        await allAsync(
          `${APPLICATIONS_SELECT} WHERE LOWER(a.email) = LOWER(?) ORDER BY a.id DESC`,
          [user.email],
        ),
      );
    }, "Не удалось загрузить ваши заявки."),
  );

  app.patch(
    "/api/user/applications/:id/status",
    safe(async (req, res) => {
      const user = await getUserSession(req);
      if (!user) return sendError(res, 401, "Войдите в аккаунт.");
      const id = parsePositiveId(req.params.id);
      const status = String(req.body.status || "").trim();
      if (!id) return sendError(res, 400, "Некорректный ID заявки.");
      if (!APPLICATION_STATUSES.has(status)) return sendError(res, 400, "Некорректный статус.");
      const row = await getAsync(
        "SELECT id, status FROM applications WHERE id = ? AND LOWER(email) = LOWER(?)",
        [id, user.email],
      );
      if (!row) return sendError(res, 404, "Заявка не найдена или не принадлежит пользователю.");
      if (status !== "cancelled" && user.accountType !== "admin") {
        return sendError(res, 403, "Клиент может только отменить заявку.");
      }
      await runAsync("UPDATE applications SET status = ? WHERE id = ?", [status, id]);
      res.json({ message: "Статус заявки обновлён.", status });
    }, "Не удалось обновить статус заявки."),
  );

  app.put(
    "/api/user/profile",
    safe(async (req, res) => {
      const user = await getUserSession(req);
      if (!user) return sendError(res, 401, "Войдите в аккаунт.");
      const fullName = String(req.body.fullName || "").trim();
      const phone = String(req.body.phone || "").trim();
      if (fullName.length < 2) return sendError(res, 400, "Введите имя и фамилию.");
      if (!/^\+?[0-9\s()-]{10,20}$/.test(phone)) {
        return sendError(res, 400, "Введите корректный номер телефона.");
      }
      await runAsync("UPDATE users SET full_name = ?, phone = ? WHERE id = ?", [
        fullName,
        phone,
        user.id,
      ]);
      res.json({ message: "Профиль обновлён.", user: { ...user, fullName, phone } });
    }, "Не удалось обновить профиль."),
  );
}

function registerAdminRoutes(app) {
  app.post("/api/login", (req, res) => {
    const login = String(req.body.login || "").trim();
    const password = String(req.body.password || "").trim();
    if (!isAdminCredentials(login, password)) {
      return res.status(401).json({ message: "Неверный логин или пароль." });
    }
    const session = createAdminSession(res, req);
    res.json({ message: "Вход выполнен.", accountType: "admin", user: session });
  });

  app.post("/api/logout", (req, res) => {
    logoutAdmin(res, req);
    res.json({ message: "Вы вышли из профиля." });
  });

  app.get("/api/me", (req, res) => {
    const admin = getAdminSession(req);
    if (!admin) return res.status(401).json({ message: "Пользователь не авторизован." });
    res.json(admin);
  });

  app.get(
    "/api/applications",
    requireAdmin,
    safe(async (req, res) => {
      const status = String(req.query.status || "").trim();
      const sort = String(req.query.sort || "date").trim();
      let sql = APPLICATIONS_SELECT;
      const params = [];
      if (status && APPLICATION_STATUSES.has(status)) {
        sql += " WHERE a.status = ?";
        params.push(status);
      }
      sql += sort === "id" ? " ORDER BY a.id ASC" : " ORDER BY a.created_at DESC";
      res.json(await allAsync(sql, params));
    }, "Не удалось загрузить список заявок."),
  );

  app.patch(
    "/api/admin/applications/:id/status",
    requireAdmin,
    safe(async (req, res) => {
      const id = parsePositiveId(req.params.id);
      const status = String(req.body.status || "").trim();
      if (!id) return sendError(res, 400, "Некорректный ID.");
      if (!APPLICATION_STATUSES.has(status)) return sendError(res, 400, "Некорректный статус.");
      const result = await runAsync("UPDATE applications SET status = ? WHERE id = ?", [status, id]);
      if (!result.changes) return sendError(res, 404, "Заявка не найдена.");
      res.json({ message: "Статус обновлён.", status });
    }, "Не удалось обновить статус."),
  );

  app.get(
    "/api/admin/stats",
    requireAdmin,
    safe(async (req, res) => {
      const rows = await allAsync(
        "SELECT status, COUNT(*) AS count FROM applications GROUP BY status",
      );
      const stats = { total: 0, new: 0, confirmed: 0, cancelled: 0 };
      for (const row of rows) {
        const count = Number(row.count);
        stats[row.status] = count;
        stats.total += count;
      }
      res.json(stats);
    }, "Не удалось загрузить статистику."),
  );

  app.get(
    "/api/admin/schedule",
    requireAdmin,
    safe(async (req, res) => {
      res.json(await allAsync(`${SCHEDULE_SELECT} ORDER BY s.id ASC`));
    }, "Не удалось загрузить расписание."),
  );

  app.post(
    "/api/admin/schedule",
    requireAdmin,
    safe(async (req, res) => {
      const { isValid, errors, normalized } = validateScheduleItem(req.body);
      if (!isValid) return sendError(res, 400, "Проверьте данные расписания.", { errors });
      const trainingId = await lookupTrainingId(normalized.trainingTitle);
      const coachId = await lookupCoachId(normalized.coachName);
      if (!trainingId || !coachId) {
        return sendError(res, 400, "Тренировка или тренер не найдены в справочнике.");
      }
      const result = await runAsync(
        "INSERT INTO schedule (training_id, coach_id, weekday, start_time) VALUES (?, ?, ?, ?)",
        [trainingId, coachId, normalized.weekday, normalized.startTime],
      );
      res.status(201).json({ message: "Запись расписания добавлена.", id: result.lastID });
    }, "Не удалось добавить запись."),
  );

  app.put(
    "/api/admin/schedule/:id",
    requireAdmin,
    safe(async (req, res) => {
      const id = parsePositiveId(req.params.id);
      if (!id) return sendError(res, 400, "Некорректный ID.");
      const { isValid, errors, normalized } = validateScheduleItem(req.body);
      if (!isValid) return sendError(res, 400, "Проверьте данные расписания.", { errors });
      const trainingId = await lookupTrainingId(normalized.trainingTitle);
      const coachId = await lookupCoachId(normalized.coachName);
      if (!trainingId || !coachId) {
        return sendError(res, 400, "Тренировка или тренер не найдены в справочнике.");
      }
      const result = await runAsync(
        "UPDATE schedule SET training_id = ?, coach_id = ?, weekday = ?, start_time = ? WHERE id = ?",
        [trainingId, coachId, normalized.weekday, normalized.startTime, id],
      );
      if (!result.changes) return sendError(res, 404, "Запись не найдена.");
      res.json({ message: "Расписание обновлено." });
    }, "Не удалось обновить запись."),
  );

  app.delete(
    "/api/admin/schedule/:id",
    requireAdmin,
    safe(async (req, res) => {
      const id = parsePositiveId(req.params.id);
      if (!id) return sendError(res, 400, "Некорректный ID.");
      if (!(await runAsync("DELETE FROM schedule WHERE id = ?", [id])).changes) {
        return sendError(res, 404, "Запись не найдена.");
      }
      res.json({ message: "Запись удалена." });
    }, "Не удалось удалить запись."),
  );

  app.get(
    "/api/admin/meta",
    requireAdmin,
    safe(async (req, res) => {
      const [coaches, trainings] = await Promise.all([
        allAsync("SELECT id, name FROM coaches ORDER BY name ASC"),
        allAsync("SELECT id, title FROM trainings ORDER BY title ASC"),
      ]);
      res.json({
        coaches,
        trainings,
        weekdays: WEEKDAYS,
        paymentLabels: PAYMENT_LABELS,
        statusLabels: STATUS_LABELS,
        audiences: AUDIENCES,
      });
    }, "Не удалось загрузить справочники."),
  );
}

function registerStaticRoutes(app) {
  app.use(
    "/images",
    express.static(path.join(__dirname, "..", "web", "public", "images"), {
      maxAge: "7d",
      setHeaders(res) {
        res.setHeader("Cache-Control", "public, max-age=604800");
      },
    }),
  );
}

function registerRoutes(app) {
  registerLegacyRoutes(app);
  registerPublicRoutes(app);
  registerUserRoutes(app);
  registerAdminRoutes(app);
  registerStaticRoutes(app);
}

module.exports = { registerRoutes };
