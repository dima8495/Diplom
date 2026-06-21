require("dotenv").config();

const mysql = require("mysql2/promise");

const DB_CONFIG = {
  host: process.env.DB_HOST || process.env.MYSQLHOST || "localhost",
  port: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
  user: process.env.DB_USER || process.env.MYSQLUSER || "root",
  password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || "",
  database: process.env.DB_NAME || process.env.MYSQLDATABASE || "boxseo",
};

const pool = mysql.createPool({
  ...DB_CONFIG,
  waitForConnections: true,
  connectionLimit: 10,
  charset: "utf8mb4",
});

function explainDbError(err) {
  if (err.code === "ECONNREFUSED") {
    return [
      "MySQL не запущен или не установлен.",
      "1) Установите MySQL (или XAMPP) и запустите службу MySQL.",
      "2) Проверьте .env: DB_HOST, DB_PORT=3306, DB_USER, DB_PASSWORD.",
      "3) Создайте файл .env из .env.example, если его ещё нет.",
    ].join("\n");
  }
  if (err.code === "ER_ACCESS_DENIED_ERROR") {
    return "Неверный логин или пароль MySQL. Проверьте DB_USER и DB_PASSWORD в файле .env.";
  }
  return err.message || String(err);
}

async function ensureDatabase() {
  let connection;
  try {
    connection = await mysql.createConnection({
      host: DB_CONFIG.host,
      port: DB_CONFIG.port,
      user: DB_CONFIG.user,
      password: DB_CONFIG.password,
    });
    await connection.execute(
      `CREATE DATABASE IF NOT EXISTS \`${DB_CONFIG.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } catch (err) {
    throw new Error(explainDbError(err));
  } finally {
    if (connection) await connection.end();
  }
}

async function runAsync(sql, params = []) {
  const [result] = await pool.execute(sql, params);
  return { changes: result.affectedRows, lastID: result.insertId };
}

async function getAsync(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows[0];
}

async function allAsync(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

const COACH_PHOTOS = {
  ivan: "/images/5b964d30997d7108d036acda_5b964d4429e29.jpg",
  alexey: "/images/67f68a8c6d5fd982b0007eaa_67f692b5d574d4.00221134.jpg",
  petr: "/images/get_img.jpg",
};

const coaches = [
  {
    name: "Иван Петров",
    photo: COACH_PHOTOS.ivan,
    qualification: "Мастер спорта по боксу",
    achievements: "Чемпион области, 8 лет тренерского опыта",
  },
  {
    name: "Алексей Смирнов",
    photo: COACH_PHOTOS.alexey,
    qualification: "КМС по кикбоксингу",
    achievements: "Победитель всероссийских турниров, 6 лет опыта",
  },
  {
    name: "Петр Фаменко",
    photo: COACH_PHOTOS.petr,
    qualification: "Тренер категории A",
    achievements: "Специалист по ОФП и функциональному тренингу",
  },
];

const TRAINING_PRICES = {
  "Бокс для начинающих": 1200,
  "Кикбоксинг": 1400,
  "Функциональная подготовка": 1000,
  "Персональная тренировка": 3500,
  "Бокс для детей": 1100,
};

const trainings = [
  {
    title: "Бокс для начинающих",
    duration: "60 минут",
    description: "Базовая техника ударов, стойка, работа на лапах.",
    audience: "adults",
    price: 1200,
  },
  {
    title: "Кикбоксинг",
    duration: "75 минут",
    description: "Комбинации руками и ногами, развитие выносливости.",
    audience: "adults",
    price: 1400,
  },
  {
    title: "Функциональная подготовка",
    duration: "45 минут",
    description: "Укрепление мышц, развитие координации и скорости.",
    audience: "all",
    price: 1000,
  },
  {
    title: "Персональная тренировка",
    duration: "60 минут",
    description: "Индивидуальное занятие 1 на 1 с тренером. Время согласуется при записи.",
    audience: "all",
    price: 3500,
  },
];

const schedule = [
  {
    trainingTitle: "Бокс для начинающих",
    coachName: "Иван Петров",
    weekday: "Понедельник",
    startTime: "18:00",
  },
  {
    trainingTitle: "Кикбоксинг",
    coachName: "Алексей Смирнов",
    weekday: "Среда",
    startTime: "19:00",
  },
  {
    trainingTitle: "Функциональная подготовка",
    coachName: "Петр Фаменко",
    weekday: "Пятница",
    startTime: "17:30",
  },
  {
    trainingTitle: "Персональная тренировка",
    coachName: "Любой тренер",
    weekday: "По записи",
    startTime: "индивидуально",
  },
];

const ANY_COACH = {
  name: "Любой тренер",
  photo: COACH_PHOTOS.petr,
  qualification: "По согласованию",
  achievements: "Индивидуальные занятия",
};

async function columnExists(table, column) {
  const row = await getAsync(
    "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?",
    [DB_CONFIG.database, table, column],
  );
  return Boolean(row);
}

async function constraintExists(name) {
  const row = await getAsync(
    "SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ? AND CONSTRAINT_NAME = ?",
    [DB_CONFIG.database, name],
  );
  return Boolean(row);
}

async function lookupTrainingId(title) {
  const row = await getAsync("SELECT id FROM trainings WHERE title = ?", [title]);
  return row ? row.id : null;
}

async function lookupCoachId(name) {
  const row = await getAsync("SELECT id FROM coaches WHERE name = ?", [name]);
  return row ? row.id : null;
}

async function insertScheduleItem(item) {
  const trainingId = await lookupTrainingId(item.trainingTitle);
  const coachId = await lookupCoachId(item.coachName);
  if (!trainingId || !coachId) return;
  await runAsync(
    "INSERT INTO schedule (training_id, coach_id, weekday, start_time) VALUES (?, ?, ?, ?)",
    [trainingId, coachId, item.weekday, item.startTime],
  );
}

async function seedIfEmpty() {
  const coachCount = Number((await getAsync("SELECT COUNT(*) AS count FROM coaches")).count);
  if (coachCount === 0) {
    for (const coach of coaches) {
      await runAsync(
        "INSERT INTO coaches (name, photo, qualification, achievements) VALUES (?, ?, ?, ?)",
        [coach.name, coach.photo, coach.qualification, coach.achievements],
      );
    }
  }

  const trainingCount = Number((await getAsync("SELECT COUNT(*) AS count FROM trainings")).count);
  if (trainingCount === 0) {
    for (const training of trainings) {
      await runAsync(
        "INSERT INTO trainings (title, duration, description, audience, price) VALUES (?, ?, ?, ?, ?)",
        [training.title, training.duration, training.description, training.audience, training.price],
      );
    }
  }

  if (!(await getAsync("SELECT id FROM coaches WHERE name = ?", [ANY_COACH.name]))) {
    await runAsync(
      "INSERT INTO coaches (name, photo, qualification, achievements) VALUES (?, ?, ?, ?)",
      [ANY_COACH.name, ANY_COACH.photo, ANY_COACH.qualification, ANY_COACH.achievements],
    );
  }

  const scheduleCount = Number((await getAsync("SELECT COUNT(*) AS count FROM schedule")).count);
  if (scheduleCount === 0) {
    for (const item of schedule) {
      await insertScheduleItem(item);
    }
  }
}

async function ensurePriceColumn() {
  const col = await getAsync(
    "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'trainings' AND COLUMN_NAME = 'price'",
    [DB_CONFIG.database],
  );
  if (!col) {
    await runAsync("ALTER TABLE trainings ADD COLUMN price INT NOT NULL DEFAULT 0");
  }
}

async function syncTrainingPrices() {
  for (const [title, price] of Object.entries(TRAINING_PRICES)) {
    await runAsync("UPDATE trainings SET price = ? WHERE title = ?", [price, title]);
  }
}

async function ensureExtraData() {
  await syncTrainingPrices();

  if (!(await getAsync("SELECT id FROM trainings WHERE title = ?", ["Бокс для детей"]))) {
    await runAsync(
      "INSERT INTO trainings (title, duration, description, audience, price) VALUES (?, ?, ?, ?, ?)",
      ["Бокс для детей", "60 минут", "Группа 10–14 лет: техника, координация, дисциплина.", "kids", 1100],
    );
  }

  if (!(await getAsync("SELECT id FROM coaches WHERE name = ?", [ANY_COACH.name]))) {
    await runAsync(
      "INSERT INTO coaches (name, photo, qualification, achievements) VALUES (?, ?, ?, ?)",
      [ANY_COACH.name, ANY_COACH.photo, ANY_COACH.qualification, ANY_COACH.achievements],
    );
  }

  const personalTrainingId = await lookupTrainingId("Персональная тренировка");
  if (personalTrainingId) {
    const hasPersonal = await getAsync("SELECT id FROM schedule WHERE training_id = ?", [personalTrainingId]);
    if (!hasPersonal) {
      await insertScheduleItem({
        trainingTitle: "Персональная тренировка",
        coachName: "Любой тренер",
        weekday: "По записи",
        startTime: "индивидуально",
      });
    }
  }

  await runAsync("UPDATE coaches SET photo = ? WHERE name = ?", [COACH_PHOTOS.ivan, "Иван Петров"]);
  await runAsync("UPDATE coaches SET photo = ? WHERE name = ?", [COACH_PHOTOS.alexey, "Алексей Смирнов"]);
  await runAsync("UPDATE coaches SET photo = ? WHERE name = ?", [COACH_PHOTOS.petr, "Петр Фаменко"]);
  await runAsync("UPDATE coaches SET name = ? WHERE name = ?", ["Петр Фаменко", "Мария Кузнецова"]);
  const petrId = await lookupCoachId("Петр Фаменко");
  const mariaId = await lookupCoachId("Мария Кузнецова");
  if (petrId && mariaId) {
    await runAsync("UPDATE schedule SET coach_id = ? WHERE coach_id = ?", [petrId, mariaId]);
  }
}

async function ensureForeignKeys() {
  if (!(await getAsync("SELECT id FROM coaches WHERE name = ?", [ANY_COACH.name]))) {
    await runAsync(
      "INSERT INTO coaches (name, photo, qualification, achievements) VALUES (?, ?, ?, ?)",
      [ANY_COACH.name, ANY_COACH.photo, ANY_COACH.qualification, ANY_COACH.achievements],
    );
  }

  if (!(await columnExists("schedule", "training_id"))) {
    await runAsync("ALTER TABLE schedule ADD COLUMN training_id INT NULL");
  }
  if (!(await columnExists("schedule", "coach_id"))) {
    await runAsync("ALTER TABLE schedule ADD COLUMN coach_id INT NULL");
  }

  if (await columnExists("schedule", "training_title")) {
    const rows = await allAsync("SELECT id, training_title FROM schedule");
    for (const row of rows) {
      const trainingId = await lookupTrainingId(row.training_title);
      if (trainingId) {
        await runAsync("UPDATE schedule SET training_id = ? WHERE id = ?", [trainingId, row.id]);
      }
    }
    await runAsync("ALTER TABLE schedule DROP COLUMN training_title");
  }

  if (await columnExists("schedule", "coach_name")) {
    const rows = await allAsync("SELECT id, coach_name FROM schedule");
    for (const row of rows) {
      const coachId = await lookupCoachId(row.coach_name);
      if (coachId) {
        await runAsync("UPDATE schedule SET coach_id = ? WHERE id = ?", [coachId, row.id]);
      }
    }
    await runAsync("ALTER TABLE schedule DROP COLUMN coach_name");
  }

  const brokenSchedule = Number(
    (await getAsync("SELECT COUNT(*) AS count FROM schedule WHERE training_id IS NULL OR coach_id IS NULL")).count,
  );
  if (brokenSchedule === 0) {
    await runAsync("ALTER TABLE schedule MODIFY training_id INT NOT NULL");
    await runAsync("ALTER TABLE schedule MODIFY coach_id INT NOT NULL");
  }

  if (!(await constraintExists("fk_schedule_training"))) {
    await runAsync(
      "ALTER TABLE schedule ADD CONSTRAINT fk_schedule_training FOREIGN KEY (training_id) REFERENCES trainings(id) ON UPDATE CASCADE ON DELETE RESTRICT",
    );
  }
  if (!(await constraintExists("fk_schedule_coach"))) {
    await runAsync(
      "ALTER TABLE schedule ADD CONSTRAINT fk_schedule_coach FOREIGN KEY (coach_id) REFERENCES coaches(id) ON UPDATE CASCADE ON DELETE RESTRICT",
    );
  }

  if (!(await columnExists("applications", "training_id"))) {
    await runAsync("ALTER TABLE applications ADD COLUMN training_id INT NULL");
  }
  if (!(await columnExists("applications", "user_id"))) {
    await runAsync("ALTER TABLE applications ADD COLUMN user_id INT NULL");
  }

  if (await columnExists("applications", "training_title")) {
    const rows = await allAsync("SELECT id, training_title, email FROM applications");
    for (const row of rows) {
      const trainingId = await lookupTrainingId(row.training_title);
      const user = await getAsync("SELECT id FROM users WHERE LOWER(email) = LOWER(?)", [row.email]);
      if (trainingId) {
        await runAsync("UPDATE applications SET training_id = ?, user_id = ? WHERE id = ?", [
          trainingId,
          user ? user.id : null,
          row.id,
        ]);
      }
    }
    await runAsync("ALTER TABLE applications DROP COLUMN training_title");
  } else {
    const rows = await allAsync("SELECT id, email, user_id FROM applications WHERE user_id IS NULL");
    for (const row of rows) {
      const user = await getAsync("SELECT id FROM users WHERE LOWER(email) = LOWER(?)", [row.email]);
      if (user) {
        await runAsync("UPDATE applications SET user_id = ? WHERE id = ?", [user.id, row.id]);
      }
    }
  }

  const brokenApplications = Number(
    (await getAsync("SELECT COUNT(*) AS count FROM applications WHERE training_id IS NULL")).count,
  );
  if (brokenApplications === 0) {
    await runAsync("ALTER TABLE applications MODIFY training_id INT NOT NULL");
  }

  if (!(await constraintExists("fk_applications_user"))) {
    await runAsync(
      "ALTER TABLE applications ADD CONSTRAINT fk_applications_user FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL",
    );
  }
  if (!(await constraintExists("fk_applications_training"))) {
    await runAsync(
      "ALTER TABLE applications ADD CONSTRAINT fk_applications_training FOREIGN KEY (training_id) REFERENCES trainings(id) ON UPDATE CASCADE ON DELETE RESTRICT",
    );
  }
}

async function initDb() {
  await ensureDatabase();

  const tables = [
    `CREATE TABLE IF NOT EXISTS coaches (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      photo VARCHAR(255) NOT NULL,
      qualification VARCHAR(255) NOT NULL,
      achievements TEXT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS trainings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(200) NOT NULL,
      duration VARCHAR(50) NOT NULL,
      description TEXT NOT NULL,
      audience VARCHAR(20) NOT NULL DEFAULT 'all',
      price INT NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS schedule (
      id INT AUTO_INCREMENT PRIMARY KEY,
      training_id INT NOT NULL,
      coach_id INT NOT NULL,
      weekday VARCHAR(30) NOT NULL,
      start_time VARCHAR(30) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(120) NOT NULL,
      phone VARCHAR(30) NOT NULL,
      email VARCHAR(120) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at VARCHAR(30) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS applications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      training_id INT NOT NULL,
      full_name VARCHAR(120) NOT NULL,
      phone VARCHAR(30) NOT NULL,
      email VARCHAR(120) NOT NULL,
      payment_method VARCHAR(20) NOT NULL DEFAULT 'cash',
      status VARCHAR(20) NOT NULL DEFAULT 'new',
      created_at VARCHAR(30) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  ];

  for (const sql of tables) {
    await runAsync(sql);
  }

  await ensurePriceColumn();
  await ensureForeignKeys();
  await seedIfEmpty();
  await ensureExtraData();
}

const SCHEDULE_SELECT = `
  SELECT s.id, s.training_id, s.coach_id, s.weekday, s.start_time,
         t.title AS training_title, c.name AS coach_name
  FROM schedule s
  INNER JOIN trainings t ON t.id = s.training_id
  INNER JOIN coaches c ON c.id = s.coach_id
`;

const APPLICATIONS_SELECT = `
  SELECT a.id, a.user_id, a.training_id, a.full_name, a.phone, a.email,
         COALESCE(t.title, 'Не указана') AS training_title,
         a.payment_method, a.status, a.created_at
  FROM applications a
  LEFT JOIN trainings t ON t.id = a.training_id
`;

module.exports = {
  pool,
  initDb,
  allAsync,
  getAsync,
  runAsync,
  lookupTrainingId,
  lookupCoachId,
  SCHEDULE_SELECT,
  APPLICATIONS_SELECT,
};
