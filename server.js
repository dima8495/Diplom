require("dotenv").config();

const express = require("express");
const cookieParser = require("cookie-parser");
const { initDb } = require("./db");
const { PORT } = require("./server/constants");
const { registerRoutes } = require("./server/routes");
const { attachNext } = require("./server/next");

const app = express();
app.use(express.json());
app.use(cookieParser());
registerRoutes(app);

async function start() {
  await initDb();
  try {
    await attachNext(app);
  } catch (err) {
    console.error("Не удалось запустить Next.js:", err.message || err);
    console.error("Проверьте: cd web && npm install");
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`Сайт запущен: http://localhost:${PORT}`);
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(
        `Порт ${PORT} уже занят. Остановите предыдущий сервер (Ctrl+C) и снова выполните: npm start`,
      );
      process.exit(1);
    }
    console.error("Ошибка запуска сервера:", err);
    process.exit(1);
  });
}

start().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
