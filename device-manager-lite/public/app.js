const rowsEl = document.getElementById("rows");
const statusEl = document.getElementById("status");
const refreshBtn = document.getElementById("refreshBtn");

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.style.color = isError ? "#ff6b6b" : "#b0b7c3";
}

function renderRows(devices) {
  rowsEl.innerHTML = "";
  if (!devices.length) {
    rowsEl.innerHTML = `<tr><td colspan="6">Sin dispositivos detectados.</td></tr>`;
    return;
  }

  for (const d of devices) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${d.ip || "-"}</td>
      <td>${d.mac || "-"}</td>
      <td>${d.desc || "-"}</td>
      <td>${d.connectedFor || "-"}</td>
      <td>${d.iface || "-"}</td>
      <td>${d.state || "-"}</td>
    `;
    rowsEl.appendChild(tr);
  }
}

async function refresh() {
  setStatus("Actualizando...");
  try {
    const res = await fetch("/api/devices");
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.detail || data.error || "Falló /api/devices");
    }

    renderRows(data.devices || []);
    setStatus(`Actualizado: ${new Date(data.updatedAt).toLocaleTimeString()}`);
  } catch (err) {
    setStatus(`Error: ${err.message}`, true);
  }
}

refreshBtn.addEventListener("click", refresh);
refresh();
