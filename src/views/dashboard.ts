import fs from "fs";
import path from "path";

const getLogoDataUri = (): string => {
  try {
    const logoBuffer = fs.readFileSync(
      path.resolve(__dirname, "../assets/circle.png")
    );
    return "data:image/png;base64," + logoBuffer.toString("base64");
  } catch {
    return "/favicon.png?v=2";
  }
};

export const renderServerDashboardHtml = (): string => {
  const logoSrc = getLogoDataUri();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Circle App Backend — Live Server Telemetry</title>
  <link rel="icon" type="image/png" href="${logoSrc}" />
  <style>
    :root {
      --bg: #0f1115;
      --card: #181a20;
      --border: #272b36;
      --text: #e5e7eb;
      --muted: #9ca3af;
      --green: #22c55e;
      --green-bg: rgba(34, 197, 94, 0.14);
      --yellow: #f59e0b;
      --yellow-bg: rgba(245, 158, 11, 0.14);
      --red: #ef4444;
      --red-bg: rgba(239, 68, 68, 0.14);
      --blue: #38bdf8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      padding: 24px;
      min-height: 100vh;
    }
    .container { max-width: 1120px; margin: 0 auto; }
    .header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding: 20px 24px;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 14px;
      margin-bottom: 20px;
    }
    .title-group h1 { font-size: 20px; font-weight: 700; display: flex; align-items: center; gap: 10px; }
    .title-group p { color: var(--muted); font-size: 13px; margin-top: 4px; }
    .badges { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      border: 1px solid var(--border);
      background: #12141a;
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--green); }
    .dot.pulse { animation: pulse 1.5s infinite; }
    .dot.off { background: var(--red); animation: none; }
    @keyframes pulse {
      0% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.6); }
      70% { box-shadow: 0 0 0 8px rgba(34, 197, 94, 0); }
      100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); }
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin-bottom: 20px;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 18px 20px;
    }
    .card-label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.6px; color: var(--muted); display: flex; align-items: center; gap: 6px; }
    .gsap-svg-icon { flex-shrink: 0; display: block; }
    .card-value { font-size: 30px; font-weight: 700; margin-top: 8px; }
    .card-sub { font-size: 12px; color: var(--muted); margin-top: 6px; }
    .success-text { color: var(--green); }
    .warning-text { color: var(--yellow); }
    .error-text { color: var(--red); }
    .bar-wrap {
      height: 8px;
      background: #111318;
      border-radius: 999px;
      overflow: hidden;
      display: flex;
      margin-bottom: 20px;
      border: 1px solid var(--border);
    }
    .bar-seg { height: 100%; transition: width 0.3s ease; }
    .charts-grid {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 16px;
      margin-bottom: 20px;
    }
    @media (max-width: 820px) {
      .charts-grid { grid-template-columns: 1fr; }
    }
    .chart-card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 18px 20px;
    }
    .chart-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }
    .chart-header h2 { font-size: 14px; font-weight: 600; }
    .legend { display: flex; gap: 12px; font-size: 11px; color: var(--muted); }
    .legend span { display: inline-flex; align-items: center; gap: 5px; }
    .legend i { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
    canvas { width: 100%; display: block; }
    .logs-card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
    }
    .logs-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 16px 20px;
      border-bottom: 1px solid var(--border);
    }
    .logs-header h2 { font-size: 15px; font-weight: 600; }
    .filters { display: flex; gap: 8px; flex-wrap: wrap; }
    .btn {
      background: #12141a;
      color: var(--muted);
      border: 1px solid var(--border);
      padding: 6px 12px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn.active { color: #fff; border-color: var(--green); background: var(--green-bg); }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 11px 16px; border-bottom: 1px solid #20242e; }
    th { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; background: #14161c; }
    tbody tr:hover { background: #1e222b; }
    .badge {
      display: inline-block;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
    }
    .badge.success { color: var(--green); background: var(--green-bg); }
    .badge.warning { color: var(--yellow); background: var(--yellow-bg); }
    .badge.error { color: var(--red); background: var(--red-bg); }
    .method-badge { font-family: Consolas, monospace; font-weight: 700; display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; letter-spacing: 0.4px; }
    .method-GET { color: #22c55e; background: rgba(34, 197, 94, 0.14); border: 1px solid rgba(34, 197, 94, 0.28); }
    .method-POST { color: #38bdf8; background: rgba(56, 189, 248, 0.14); border: 1px solid rgba(56, 189, 248, 0.28); }
    .method-PATCH, .method-PUT { color: #f59e0b; background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.28); }
    .method-DELETE { color: #ef4444; background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.28); }
    .method-OTHER { color: #a855f7; background: rgba(168, 85, 247, 0.14); border: 1px solid rgba(168, 85, 247, 0.28); }
    .path { font-family: Consolas, monospace; color: #d1d5db; word-break: break-all; }
    .empty { text-align: center; padding: 36px; color: var(--muted); font-size: 13px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="title-group">
        <h1>
          <svg id="circleSvgLogo" width="30" height="30" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;">
            <circle id="svgOuterRing" cx="24" cy="24" r="20" stroke="#22c55e" stroke-width="3" stroke-linecap="round" stroke-dasharray="132" stroke-dashoffset="132" />
            <path id="svgInnerArc" d="M32 15.5A11 11 0 1 0 32 32.5" stroke="#4ade80" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="82" stroke-dashoffset="82" />
            <circle id="svgCoreDot" cx="24" cy="24" r="3.2" fill="#22c55e" />
            <g id="svgOrbit"><circle cx="24" cy="4" r="2.8" fill="#86efac" /></g>
          </svg>
          Circle App Backend &mdash; Live Server Telemetry
        </h1>
        <p id="sysInfo">Connecting to real-time stream...</p>
      </div>
      <div class="badges">
        <span class="pill"><span id="sseDot" class="dot pulse"></span><span id="sseLabel">LIVE</span></span>
        <span class="pill">DB: <strong id="dbStatus" style="margin-left:4px;">checking...</strong></span>
        <span class="pill">Uptime: <strong id="uptime" style="margin-left:4px;">0s</strong></span>
        <span class="pill">RAM: <strong id="memory" style="margin-left:4px;">0 MB</strong></span>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <div class="card-label"><svg class="gsap-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>Total Requests</div>
        <div class="card-value" id="totalCount">0</div>
        <div class="card-sub">Avg latency: <span id="avgLatency">0</span> ms</div>
      </div>
      <div class="card">
        <div class="card-label"><svg class="gsap-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>Success (2xx / 3xx)</div>
        <div class="card-value success-text" id="successCount">0</div>
        <div class="card-sub" id="successPct">0% of traffic</div>
      </div>
      <div class="card">
        <div class="card-label"><svg class="gsap-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>Warning (4xx)</div>
        <div class="card-value warning-text" id="warningCount">0</div>
        <div class="card-sub" id="warningPct">0% of traffic</div>
      </div>
      <div class="card">
        <div class="card-label"><svg class="gsap-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>Error (5xx)</div>
        <div class="card-value error-text" id="errorCount">0</div>
        <div class="card-sub" id="errorPct">0% of traffic</div>
      </div>
    </div>

    <div class="bar-wrap">
      <div id="barSuccess" class="bar-seg" style="width:0%;background:var(--green);"></div>
      <div id="barWarning" class="bar-seg" style="width:0%;background:var(--yellow);"></div>
      <div id="barError" class="bar-seg" style="width:0%;background:var(--red);"></div>
    </div>

    <div class="charts-grid">
      <div class="chart-card">
        <div class="chart-header">
          <h2>Live Traffic Timeline</h2>
          <div class="legend">
            <span><i style="background:#22c55e;"></i>Success</span>
            <span><i style="background:#f59e0b;"></i>Warning</span>
            <span><i style="background:#ef4444;"></i>Error</span>
          </div>
        </div>
        <canvas id="timelineChart" height="190"></canvas>
      </div>
      <div class="chart-card">
        <div class="chart-header">
          <h2>Status Distribution</h2>
        </div>
        <canvas id="donutChart" height="190"></canvas>
      </div>
    </div>

    <div class="logs-card">
      <div class="logs-header">
        <h2>Real-Time Request Stream</h2>
        <div class="filters">
          <button class="btn active" data-filter="all">All</button>
          <button class="btn" data-filter="success">Success</button>
          <button class="btn" data-filter="warning">Warning</button>
          <button class="btn" data-filter="error">Error</button>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Time</th>
            <th>Level</th>
            <th>Status</th>
            <th>Method</th>
            <th>Endpoint</th>
            <th>Latency</th>
          </tr>
        </thead>
        <tbody id="logsBody">
          <tr><td colspan="6" class="empty">Waiting for incoming API requests...</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
  <script>
    if (window.gsap) {
      window.gsap.to("#svgOuterRing", { strokeDashoffset: 0, duration: 1.1, ease: "power3.out" });
      window.gsap.to("#svgInnerArc", { strokeDashoffset: 0, duration: 0.9, delay: 0.2, ease: "power2.out" });
      window.gsap.to("#svgOrbit", { rotation: 360, duration: 8, repeat: -1, ease: "none", svgOrigin: "24 24" });
      window.gsap.to("#svgCoreDot", { scale: 1.3, opacity: 0.7, duration: 1.4, repeat: -1, yoyo: true, ease: "sine.inOut", transformOrigin: "center center" });
      window.gsap.from(".card", { y: 14, opacity: 0, stagger: 0.08, duration: 0.5, ease: "power2.out" });
      document.querySelectorAll(".gsap-svg-icon").forEach(function (svg, idx) {
        svg.querySelectorAll("path, circle, polyline, line").forEach(function (shape) {
          if (typeof shape.getTotalLength === "function") {
            var len = shape.getTotalLength();
            if (len > 0 && isFinite(len)) {
              window.gsap.fromTo(shape, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.75, delay: idx * 0.08, ease: "power2.out" });
            }
          }
        });
        window.gsap.to(svg, { scale: 1.12, duration: 1.6, delay: idx * 0.15, repeat: -1, yoyo: true, ease: "sine.inOut", transformOrigin: "center center" });
      });
    }
    let currentFilter = "all";
    let allLogs = [];

    function formatUptime(sec) {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      return (h > 0 ? h + "h " : "") + (m > 0 ? m + "m " : "") + s + "s";
    }

    function buildBuckets(logs) {
      const now = Date.now();
      const bucketCount = 15;
      const bucketMs = 4000; // 15 buckets * 4s = last 60s
      const buckets = Array.from({ length: bucketCount }, (_, i) => ({
        label: new Date(now - (bucketCount - 1 - i) * bucketMs).toLocaleTimeString([], { minute: "2-digit", second: "2-digit" }),
        success: 0,
        warning: 0,
        error: 0,
      }));
      logs.forEach((log) => {
        const age = now - new Date(log.timestamp).getTime();
        if (age >= 0 && age < bucketCount * bucketMs) {
          const idx = bucketCount - 1 - Math.floor(age / bucketMs);
          if (buckets[idx]) buckets[idx][log.level] += 1;
        }
      });
      return buckets;
    }

    function drawTimelineChart(logs) {
      const canvas = document.getElementById("timelineChart");
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0) return;
      canvas.width = rect.width * dpr;
      canvas.height = 190 * dpr;
      const ctx = canvas.getContext("2d");
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = 190;
      const pad = { top: 12, right: 12, bottom: 26, left: 28 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;

      ctx.clearRect(0, 0, w, h);
      const buckets = buildBuckets(logs);
      const maxVal = Math.max(
        3,
        ...buckets.map((b) => Math.max(b.success, b.warning, b.error))
      );

      // Grid lines
      ctx.strokeStyle = "#232732";
      ctx.lineWidth = 1;
      ctx.fillStyle = "#6b7280";
      ctx.font = "10px sans-serif";
      for (let i = 0; i <= 3; i++) {
        const y = pad.top + (plotH * i) / 3;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
        const val = Math.round(maxVal * (1 - i / 3));
        ctx.fillText(String(val), 4, y + 3);
      }

      // X labels
      buckets.forEach((b, idx) => {
        if (idx % 3 === 0 || idx === buckets.length - 1) {
          const x = pad.left + (plotW * idx) / (buckets.length - 1);
          ctx.fillText(b.label, Math.max(pad.left, x - 16), h - 6);
        }
      });

      const drawSeries = (key, color, fill) => {
        ctx.beginPath();
        buckets.forEach((b, idx) => {
          const x = pad.left + (plotW * idx) / (buckets.length - 1);
          const y = pad.top + plotH - (b[key] / maxVal) * plotH;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.lineTo(pad.left + plotW, pad.top + plotH);
        ctx.lineTo(pad.left, pad.top + plotH);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      };

      drawSeries("success", "#22c55e", "rgba(34, 197, 94, 0.12)");
      drawSeries("warning", "#f59e0b", "rgba(245, 158, 11, 0.10)");
      drawSeries("error", "#ef4444", "rgba(239, 68, 68, 0.12)");
    }

    function drawDonutChart(stats) {
      const canvas = document.getElementById("donutChart");
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0) return;
      canvas.width = rect.width * dpr;
      canvas.height = 190 * dpr;
      const ctx = canvas.getContext("2d");
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = 190;
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) * 0.34;
      const lineW = 18;

      ctx.clearRect(0, 0, w, h);

      const total = stats.total;
      if (total === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = "#272b36";
        ctx.lineWidth = lineW;
        ctx.stroke();
      } else {
        const slices = [
          { val: stats.success, color: "#22c55e" },
          { val: stats.warning, color: "#f59e0b" },
          { val: stats.error, color: "#ef4444" },
        ];
        let start = -Math.PI / 2;
        slices.forEach((s) => {
          if (s.val <= 0) return;
          const angle = (s.val / total) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, start, start + angle);
          ctx.strokeStyle = s.color;
          ctx.lineWidth = lineW;
          ctx.stroke();
          start += angle;
        });
      }

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 20px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(total), cx, cy - 6);
      ctx.fillStyle = "#9ca3af";
      ctx.font = "11px sans-serif";
      ctx.fillText("TOTAL", cx, cy + 14);
    }

    function updateSnapshot(snap) {
      document.getElementById("sysInfo").textContent =
        "Node " + snap.nodeVersion + " (" + snap.platform + ") • Started " + new Date(snap.startedAt).toLocaleString();
      const dbEl = document.getElementById("dbStatus");
      dbEl.textContent = snap.dbStatus.toUpperCase();
      dbEl.style.color = snap.dbStatus === "connected" ? "#22c55e" : "#ef4444";
      document.getElementById("uptime").textContent = formatUptime(snap.uptimeSeconds);
      document.getElementById("memory").textContent = snap.memory.rssMB + " MB";

      const { total, success, warning, error, avgDurationMs } = snap.stats;
      document.getElementById("totalCount").textContent = total;
      document.getElementById("successCount").textContent = success;
      document.getElementById("warningCount").textContent = warning;
      document.getElementById("errorCount").textContent = error;
      document.getElementById("avgLatency").textContent = avgDurationMs;

      const pct = (v) => (total > 0 ? ((v / total) * 100).toFixed(1) : "0");
      document.getElementById("successPct").textContent = pct(success) + "% of traffic";
      document.getElementById("warningPct").textContent = pct(warning) + "% of traffic";
      document.getElementById("errorPct").textContent = pct(error) + "% of traffic";

      document.getElementById("barSuccess").style.width = pct(success) + "%";
      document.getElementById("barWarning").style.width = pct(warning) + "%";
      document.getElementById("barError").style.width = pct(error) + "%";

      drawDonutChart(snap.stats);
      if (Array.isArray(snap.logs)) {
        allLogs = snap.logs;
        drawTimelineChart(allLogs);
        renderLogs();
      }
    }

    function renderLogs() {
      const tbody = document.getElementById("logsBody");
      const filtered = currentFilter === "all"
        ? allLogs
        : allLogs.filter((l) => l.level === currentFilter);

      if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty">No ' + (currentFilter === "all" ? "" : currentFilter + " ") + 'requests recorded yet.</td></tr>';
        return;
      }

      tbody.innerHTML = filtered.slice(0, 50).map((log) => {
        const time = new Date(log.timestamp).toLocaleTimeString();
        return "<tr>" +
          "<td>" + time + "</td>" +
          '<td><span class="badge ' + log.level + '">' + log.level.toUpperCase() + "</span></td>" +
          "<td><strong>" + log.statusCode + "</strong></td>" +
          '<td><span class="method-badge method-' + (["GET", "POST", "PATCH", "PUT", "DELETE"].indexOf(log.method) !== -1 ? log.method : "OTHER") + '">' + log.method + "</span></td>" +
          '<td class="path">' + log.path + "</td>" +
          "<td>" + log.durationMs + " ms</td>" +
        "</tr>";
      }).join("");
    }

    document.querySelectorAll(".btn[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".btn[data-filter]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentFilter = btn.getAttribute("data-filter");
        renderLogs();
      });
    });

    const evtSource = new EventSource("/api/server-stats/stream" + window.location.search);
    evtSource.onopen = () => {
      document.getElementById("sseDot").className = "dot pulse";
      document.getElementById("sseLabel").textContent = "LIVE";
    };
    evtSource.onerror = () => {
      document.getElementById("sseDot").className = "dot off";
      document.getElementById("sseLabel").textContent = "RECONNECTING";
    };
    evtSource.addEventListener("snapshot", (e) => {
      updateSnapshot(JSON.parse(e.data));
    });
    evtSource.addEventListener("request", (e) => {
      const payload = JSON.parse(e.data);
      updateSnapshot(payload);
    });
  </script>
</body>
</html>`;
};
