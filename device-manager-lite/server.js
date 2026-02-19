const http = require("http");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 43210);
const PUBLIC_DIR = path.join(__dirname, "public");

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body)
  });
  res.end(body);
}

function formatAge(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "-";
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hours}h ${remMins}m`;
}

function describeDevice(ip, mac, iface, state) {
  if (iface === "loopback0" || mac === "00:11:22:33:44:55") return "Adaptador virtual";
  if (ip.endsWith(".1")) return "Router/Gateway";
  if (!mac) return "Host detectado sin MAC";
  if (state === "REACHABLE") return "Activo ahora";
  if (state === "STALE") return "Visto recientemente";
  if (state === "DELAY") return "Respondiendo con demora";
  return "Dispositivo LAN";
}

function listDevices(callback) {
  exec("ip -s neigh show", { timeout: 4000 }, (err, stdout, stderr) => {
    if (err) {
      callback({
        error: "No se pudo leer tabla ARP (ip neigh).",
        detail: stderr || err.message,
        devices: []
      });
      return;
    }

    const devices = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/\s+/);
        const ip = parts[0] || "";
        const ifaceIdx = parts.indexOf("dev");
        const lladdrIdx = parts.indexOf("lladdr");
        const usedIdx = parts.indexOf("used");
        const state = parts[parts.length - 1] || "";
        const iface = ifaceIdx >= 0 ? parts[ifaceIdx + 1] : "";
        const mac = lladdrIdx >= 0 ? parts[lladdrIdx + 1] : "";
        let ageSec = null;
        if (usedIdx >= 0 && parts[usedIdx + 1]) {
          const first = parts[usedIdx + 1].split("/")[0];
          const n = Number(first);
          if (Number.isFinite(n)) ageSec = n;
        }

        return {
          ip,
          mac,
          iface,
          state,
          desc: describeDevice(ip, mac, iface, state),
          connectedForSec: ageSec,
          connectedFor: formatAge(ageSec)
        };
      })
      .filter((d) => /^\d+\.\d+\.\d+\.\d+$/.test(d.ip))
      .sort((a, b) => a.ip.localeCompare(b.ip, undefined, { numeric: true }));

    callback({ devices });
  });
}

function serveStatic(req, res) {
  let filePath = req.url === "/" ? "/index.html" : req.url;
  filePath = path.normalize(filePath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(PUBLIC_DIR, filePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(fullPath);
    const mime =
      ext === ".html"
        ? "text/html; charset=utf-8"
        : ext === ".js"
          ? "application/javascript; charset=utf-8"
          : ext === ".css"
            ? "text/css; charset=utf-8"
            : "application/octet-stream";

    res.writeHead(200, { "content-type": mime });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  if (!req.url) {
    res.writeHead(400);
    res.end("Bad request");
    return;
  }

  if (req.url.startsWith("/api/devices")) {
    listDevices((result) => {
      if (result.error) {
        sendJson(res, 500, result);
        return;
      }
      sendJson(res, 200, {
        ok: true,
        updatedAt: new Date().toISOString(),
        devices: result.devices
      });
    });
    return;
  }

  serveStatic(req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`Device Manager Lite en http://${HOST}:${PORT}`);
});
