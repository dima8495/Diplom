const path = require("path");
const { parse } = require("url");

async function attachNext(app) {
  const webDir = path.join(__dirname, "..", "web");
  const next = require(path.join(webDir, "node_modules", "next"));
  const nextApp = next({
    dev: process.env.NODE_ENV !== "production",
    dir: webDir,
  });
  await nextApp.prepare();
  const handler = nextApp.getRequestHandler();
  app.all("*", (req, res) => handler(req, res, parse(req.url, true)));
}

module.exports = { attachNext };
