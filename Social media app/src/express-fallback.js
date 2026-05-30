const fs = require("fs");
const http = require("http");
const path = require("path");
const { URL } = require("url");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

function express() {
  const layers = [];

  async function app(req, res) {
    enhanceResponse(res);

    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    req.path = url.pathname;
    req.query = Object.fromEntries(url.searchParams.entries());

    let index = 0;
    const next = async () => {
      const layer = layers[index++];
      if (!layer) {
        res.statusCode = 404;
        res.end("Not found");
        return;
      }

      if (!matchesMethod(layer.method, req.method) || !matchesPath(layer, req.path, req)) {
        await next();
        return;
      }

      try {
        if (layer.handler.length >= 3) {
          await layer.handler(req, res, next);
        } else {
          await layer.handler(req, res);
        }
      } catch (error) {
        res.statusCode = 500;
        res.json({ error: error.message || "Server error" });
      }
    };

    await next();
  }

  app.use = (handler) => layers.push({ method: "USE", pattern: "*", handler });
  app.get = (pattern, handler) => layers.push({ method: "GET", pattern, handler });
  app.post = (pattern, handler) => layers.push({ method: "POST", pattern, handler });
  app.listen = (port, callback) => http.createServer(app).listen(port, callback);

  return app;
}

express.json = () => async (req, res, next) => {
  if (!["POST", "PUT", "PATCH"].includes(req.method)) {
    await next();
    return;
  }

  let raw = "";
  req.on("data", (chunk) => {
    raw += chunk;
  });
  req.on("end", async () => {
    try {
      req.body = raw ? JSON.parse(raw) : {};
      await next();
    } catch (error) {
      res.status(400).json({ error: "Invalid JSON body" });
    }
  });
};

express.static = (root) => async (req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    await next();
    return;
  }

  const requested = req.path === "/" ? "/index.html" : req.path;
  const filePath = path.resolve(root, `.${requested}`);
  const rootPath = path.resolve(root);

  if (!filePath.startsWith(rootPath)) {
    res.statusCode = 403;
    res.end("Forbidden");
    return;
  }

  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) {
      next();
      return;
    }

    res.setHeader("Content-Type", MIME_TYPES[path.extname(filePath)] || "application/octet-stream");
    fs.createReadStream(filePath).pipe(res);
  });
};

function enhanceResponse(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(payload));
  };
  res.sendFile = (filePath) => {
    res.setHeader("Content-Type", MIME_TYPES[path.extname(filePath)] || "application/octet-stream");
    fs.createReadStream(filePath).pipe(res);
  };
}

function matchesMethod(expected, actual) {
  return expected === "USE" || expected === actual;
}

function matchesPath(layer, requestPath, req) {
  if (layer.pattern === "*") return true;
  const patternParts = layer.pattern.split("/").filter(Boolean);
  const requestParts = requestPath.split("/").filter(Boolean);

  if (patternParts.length !== requestParts.length) return false;

  req.params = {};
  return patternParts.every((part, index) => {
    if (part.startsWith(":")) {
      req.params[part.slice(1)] = decodeURIComponent(requestParts[index]);
      return true;
    }
    return part === requestParts[index];
  });
}

module.exports = express;
