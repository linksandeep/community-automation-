const state = {
  contacts: [],
  page: 1,
  pageSize: 250,
  readyCount: 0,
  sourceText: "",
  previewText: "",
  queue: {
    active: false,
    currentIndex: -1,
    remainingSeconds: 0,
    timerId: null,
  },
};

const els = {
  communityLink: document.querySelector("#communityLink"),
  countryCode: document.querySelector("#countryCode"),
  messageTemplate: document.querySelector("#messageTemplate"),
  fileInput: document.querySelector("#fileInput"),
  pasteBox: document.querySelector("#pasteBox"),
  parseButton: document.querySelector("#parseButton"),
  sampleButton: document.querySelector("#sampleButton"),
  clearButton: document.querySelector("#clearButton"),
  autoStartQueue: document.querySelector("#autoStartQueue"),
  delaySeconds: document.querySelector("#delaySeconds"),
  startQueueButton: document.querySelector("#startQueueButton"),
  openCurrentButton: document.querySelector("#openCurrentButton"),
  markSentButton: document.querySelector("#markSentButton"),
  skipCurrentButton: document.querySelector("#skipCurrentButton"),
  resetQueueButton: document.querySelector("#resetQueueButton"),
  queueProgress: document.querySelector("#queueProgress"),
  queueName: document.querySelector("#queueName"),
  queueNumber: document.querySelector("#queueNumber"),
  queueTimer: document.querySelector("#queueTimer"),
  copyAllButton: document.querySelector("#copyAllButton"),
  exportButton: document.querySelector("#exportButton"),
  contactsBody: document.querySelector("#contactsBody"),
  pageInfo: document.querySelector("#pageInfo"),
  pageSize: document.querySelector("#pageSize"),
  prevPageButton: document.querySelector("#prevPageButton"),
  nextPageButton: document.querySelector("#nextPageButton"),
  totalCount: document.querySelector("#totalCount"),
  readyCount: document.querySelector("#readyCount"),
  issueCount: document.querySelector("#issueCount"),
  toast: document.querySelector("#toast"),
  connectionStatusIndicator: document.querySelector("#connectionStatusIndicator"),
  connectionStatusText: document.querySelector("#connectionStatusText"),
  qrCodeContainer: document.querySelector("#qrCodeContainer"),
  qrCodeImage: document.querySelector("#qrCodeImage"),
};

let isWhatsAppConnected = false;

// --- POLLING LOGIC ---
async function pollStatus() {
  try {
    const res = await fetch('http://localhost:3000/api/status');
    const data = await res.json();
    isWhatsAppConnected = data.isConnected;
    
    if (isWhatsAppConnected) {
      if (els.connectionStatusIndicator) els.connectionStatusIndicator.className = 'status-indicator success';
      if (els.connectionStatusText) els.connectionStatusText.textContent = 'Connected to WhatsApp';
      if (els.qrCodeContainer) els.qrCodeContainer.style.display = 'none';
      
      const pending = state.contacts.filter(c => c.status === "Ready" && !c.sent && !c.skipped).length;
      if (els.startQueueButton.disabled && pending > 0 && !state.queue.active) {
        els.startQueueButton.disabled = false;
      }
    } else {
      if (els.connectionStatusIndicator) els.connectionStatusIndicator.className = 'status-indicator warning';
      if (els.connectionStatusText) els.connectionStatusText.textContent = 'Waiting for WhatsApp connection...';
      if (els.qrCodeImage && data.qrCode) {
        els.qrCodeImage.src = `data:image/png;base64,${data.qrCode}`;
        if (els.qrCodeContainer) els.qrCodeContainer.style.display = 'block';
      }
      els.startQueueButton.disabled = true;
    }
  } catch (err) {
    if (els.connectionStatusIndicator) els.connectionStatusIndicator.className = 'status-indicator danger';
    if (els.connectionStatusText) els.connectionStatusText.textContent = 'Backend server not running';
    if (els.qrCodeContainer) els.qrCodeContainer.style.display = 'none';
    els.startQueueButton.disabled = true;
  }
}

setInterval(pollStatus, 3000);
pollStatus();

const sampleRows = `Name,WhatsApp Number
Amit Sharma,9876543210
Priya Mehta,+91 98765 43210
Duplicate Priya,919876543210
Bad Number,12345`;

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("visible");
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => els.toast.classList.remove("visible"), 2600);
}

function parseDelimited(text) {
  const delimiter = text.includes("\t") && !text.includes(",") ? "\t" : ",";

  if (!text.includes('"')) {
    return text
      .split(/\r?\n/)
      .filter((line) => line.trim())
      .map((line) => line.split(delimiter).map((cell) => cell.trim()));
  }

  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function normalizeHeader(value) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findColumn(headers, candidates) {
  return headers.findIndex((header) => candidates.includes(normalizeHeader(header)));
}

function normalizePhone(rawNumber, countryCode) {
  const digits = String(rawNumber || "").replace(/\D/g, "");
  const code = String(countryCode || "").replace(/\D/g, "") || "91";

  if (!digits) return "";
  if (digits.length === 10) return `${code}${digits}`;
  if (digits.length > 10 && digits.startsWith("00")) return digits.slice(2);
  return digits;
}

function readContacts(text) {
  const rows = parseDelimited(text);
  if (!rows.length) return [];

  const header = rows[0];
  const hasHeader = header.some((cell) => /name|phone|mobile|whatsapp|number/i.test(cell));
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const headers = hasHeader ? header : ["name", "whatsapp"];
  const nameIndex = findColumn(headers, ["name", "fullname", "username", "member"]);
  const phoneIndex = findColumn(headers, ["whatsapp", "whatsappnumber", "phone", "phonenumber", "mobile", "mobilenumber", "number"]);
  const finalNameIndex = nameIndex >= 0 ? nameIndex : 0;
  const finalPhoneIndex = phoneIndex >= 0 ? phoneIndex : Math.min(1, headers.length - 1);
  const seen = new Set();

  return dataRows.map((row, index) => {
    const name = row[finalNameIndex] || `Contact ${index + 1}`;
    const originalPhone = row[finalPhoneIndex] || "";
    const phone = normalizePhone(originalPhone, els.countryCode.value);
    const problems = [];

    if (phone.length < 11 || phone.length > 15) problems.push("Invalid number");
    if (seen.has(phone)) problems.push("Duplicate");
    if (phone) seen.add(phone);

    return {
      name,
      originalPhone,
      phone,
      status: problems.length ? problems.join(", ") : "Ready",
      sent: false,
      skipped: false,
    };
  });
}

function getMessage(contact) {
  const link = els.communityLink.value.trim();
  return els.messageTemplate.value
    .replaceAll("{{name}}", contact.name)
    .replaceAll("{{number}}", contact.phone)
    .replaceAll("{{link}}", link);
}

function getWaUrl(contact) {
  return `https://wa.me/${contact.phone}?text=${encodeURIComponent(getMessage(contact))}`;
}

function updateStats() {
  els.totalCount.textContent = state.contacts.length;
  els.readyCount.textContent = state.readyCount;
  els.issueCount.textContent = state.contacts.length - state.readyCount;
  els.copyAllButton.disabled = state.readyCount === 0;
  els.exportButton.disabled = state.contacts.length === 0;
}

function getContactDisplayStatus(contact) {
  if (contact.status !== "Ready") return contact.status;
  if (contact.sent) return "Sent";
  if (contact.skipped) return "Skipped";
  return "Ready";
}

function getQueueStatus(contact) {
  if (contact.status !== "Ready") return "Issue";
  if (contact.sent) return "Sent";
  if (contact.skipped) return "Skipped";
  return "Pending";
}

function getPendingIndexes() {
  const indexes = [];
  state.contacts.forEach((contact, index) => {
    if (contact.status === "Ready" && !contact.sent && !contact.skipped) indexes.push(index);
  });
  return indexes;
}

function clearQueueTimer() {
  if (!state.queue.timerId) return;
  window.clearInterval(state.queue.timerId);
  state.queue.timerId = null;
}

function getDelaySeconds() {
  return Math.max(5, Number(els.delaySeconds.value) || 30);
}

function resetQueueState() {
  clearQueueTimer();
  state.queue.active = false;
  state.queue.currentIndex = -1;
  state.queue.remainingSeconds = 0;
}

function startQueueTimer() {
  clearQueueTimer();
  state.queue.remainingSeconds = getDelaySeconds();
  renderQueue();

  state.queue.timerId = window.setInterval(() => {
    state.queue.remainingSeconds -= 1;
    if (state.queue.remainingSeconds <= 0) {
      state.queue.remainingSeconds = 0;
      clearQueueTimer();
      sendSingleInvite(state.contacts[state.queue.currentIndex]);
    } else {
      renderQueue();
    }
  }, 1000);
}

async function sendSingleInvite(contact) {
  els.queueTimer.textContent = "SENDING...";
  els.queueTimer.style.color = "#087046";
  
  try {
    const res = await fetch('http://localhost:3000/api/send-single-invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contact: contact,
        message: getMessage(contact)
      })
    });
    
    const data = await res.json();
    if (data.success) {
      contact.sent = true;
      showToast(`Sent to ${contact.name}`);
    } else {
      contact.status = "Failed: " + (data.error || "Unknown error");
      showToast(`Failed sending to ${contact.name}`);
    }
  } catch (err) {
    contact.status = "Network Error";
    showToast(`Network error for ${contact.name}`);
  }
  
  moveQueueToNext();
  renderContacts();
}

function moveQueueToNext() {
  const [nextIndex] = getPendingIndexes();
  state.queue.currentIndex = Number.isInteger(nextIndex) ? nextIndex : -1;
  if (state.queue.currentIndex === -1) {
    resetQueueState();
    renderQueue();
    return;
  }
  state.queue.active = true;
  startQueueTimer();
}

function renderQueue() {
  const pendingCount = getPendingIndexes().length;
  const sentCount = state.contacts.filter((contact) => contact.sent).length;
  const skippedCount = state.contacts.filter((contact) => contact.skipped).length;
  const current = state.contacts[state.queue.currentIndex];
  const isWaiting = state.queue.active && state.queue.remainingSeconds > 0;
  const isReady = state.queue.active && current && state.queue.remainingSeconds === 0;

  els.queueProgress.textContent = `${pendingCount} pending, ${sentCount} sent, ${skippedCount} skipped`;
  els.startQueueButton.disabled = pendingCount === 0 || state.queue.active;
  els.openCurrentButton.disabled = !isReady;
  els.markSentButton.disabled = !state.queue.active || !current;
  els.skipCurrentButton.disabled = !state.queue.active || !current;
  els.resetQueueButton.disabled = !state.queue.active && sentCount === 0 && skippedCount === 0;

  if (!current) {
    els.queueName.textContent = pendingCount ? "Ready to start" : "No pending contacts";
    els.queueNumber.textContent = "-";
    els.queueTimer.textContent = pendingCount ? "Ready" : "Done";
    return;
  }

  els.queueName.textContent = current.name;
  els.queueNumber.textContent = current.phone;
  els.queueTimer.textContent = isWaiting ? `${state.queue.remainingSeconds}s` : "Open";
}

function getPageCount() {
  return Math.max(1, Math.ceil(state.contacts.length / state.pageSize));
}

function updatePager() {
  const pageCount = getPageCount();
  state.page = Math.min(Math.max(state.page, 1), pageCount);

  if (!state.contacts.length) {
    els.pageInfo.textContent = "Showing 0 contacts";
    els.prevPageButton.disabled = true;
    els.nextPageButton.disabled = true;
    return;
  }

  const start = (state.page - 1) * state.pageSize + 1;
  const end = Math.min(start + state.pageSize - 1, state.contacts.length);
  els.pageInfo.textContent = `Showing ${start}-${end} of ${state.contacts.length}`;
  els.prevPageButton.disabled = state.page <= 1;
  els.nextPageButton.disabled = state.page >= pageCount;
}

function renderContacts() {
  if (!state.contacts.length) {
    els.contactsBody.innerHTML = '<tr class="empty-row"><td colspan="4">Import your contact sheet to begin.</td></tr>';
    updateStats();
    updatePager();
    return;
  }

  const start = (state.page - 1) * state.pageSize;
  const rows = state.contacts.slice(start, start + state.pageSize).map((contact, pageIndex) => {
    const contactIndex = start + pageIndex;
    const ready = contact.status === "Ready";
    const displayStatus = getContactDisplayStatus(contact);
    const statusClass = ready ? (contact.skipped ? "warn" : "ready") : contact.status.includes("Duplicate") ? "warn" : "issue";

    return `
      <tr>
      <td>${escapeHtml(contact.name)}</td>
      <td>${escapeHtml(contact.phone || contact.originalPhone)}</td>
      <td><span class="status ${statusClass}">${escapeHtml(displayStatus)}</span></td>
      <td>
        <div class="row-actions">
          <button type="button" class="secondary copy-one" data-action="copy" data-index="${contactIndex}" ${ready ? "" : "disabled"}>Copy</button>
          <button type="button" class="open-one" data-action="open" data-index="${contactIndex}" ${ready ? "" : "disabled"}>Open WhatsApp</button>
        </div>
      </td>
      </tr>
    `;
  });

  els.contactsBody.innerHTML = rows.join("");
  updateStats();
  updatePager();
  renderQueue();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getPreviewText(text) {
  if (text.length <= 5000) return text;
  const lines = text.split(/\r?\n/, 31);
  return `${lines.slice(0, 30).join("\n")}\n\n...preview only. Full uploaded sheet is loaded.`;
}

function importFromText(text, options = {}) {
  const shouldAutoStart = options.autoStart ?? els.autoStartQueue.checked;
  resetQueueState();
  state.sourceText = text;
  state.contacts = readContacts(text);
  state.readyCount = state.contacts.reduce((count, contact) => count + (contact.status === "Ready" ? 1 : 0), 0);
  state.page = 1;
  renderContacts();
  if (shouldAutoStart && state.readyCount > 0) moveQueueToNext();
  showToast(`Imported ${state.contacts.length} contact${state.contacts.length === 1 ? "" : "s"}`);
}

function toCsvRow(values) {
  return values.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",");
}

els.parseButton.addEventListener("click", () => {
  const text = state.previewText && els.pasteBox.value === state.previewText ? state.sourceText : els.pasteBox.value;
  if (text !== state.sourceText) state.previewText = "";
  importFromText(text);
});

els.sampleButton.addEventListener("click", () => {
  state.previewText = "";
  els.pasteBox.value = sampleRows;
  importFromText(sampleRows);
});

els.clearButton.addEventListener("click", () => {
  resetQueueState();
  state.contacts = [];
  state.readyCount = 0;
  state.page = 1;
  state.sourceText = "";
  state.previewText = "";
  els.pasteBox.value = "";
  renderContacts();
});

els.fileInput.addEventListener("change", async (event) => {
  const [file] = event.target.files;
  if (!file) return;
  const text = await file.text();
  state.previewText = getPreviewText(text);
  els.pasteBox.value = state.previewText;
  importFromText(text);
});

els.contactsBody.addEventListener("click", async (event) => {
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;

  const contact = state.contacts[Number(actionButton.dataset.index)];
  if (!contact || contact.status !== "Ready") return;

  if (actionButton.dataset.action === "copy") {
    await navigator.clipboard.writeText(getMessage(contact));
    showToast(`Copied message for ${contact.name}`);
    return;
  }

  window.open(getWaUrl(contact), "_blank", "noopener");
});

els.startQueueButton.addEventListener("click", () => {
  moveQueueToNext();
});

els.openCurrentButton.addEventListener("click", () => {
  const contact = state.contacts[state.queue.currentIndex];
  if (!contact || state.queue.remainingSeconds > 0) return;
  window.open(getWaUrl(contact), "_blank", "noopener");
});

els.markSentButton.addEventListener("click", () => {
  const contact = state.contacts[state.queue.currentIndex];
  if (!contact) return;
  contact.sent = true;
  contact.skipped = false;
  moveQueueToNext();
  renderContacts();
});

els.skipCurrentButton.addEventListener("click", () => {
  const contact = state.contacts[state.queue.currentIndex];
  if (!contact) return;
  contact.skipped = true;
  moveQueueToNext();
  renderContacts();
});

els.resetQueueButton.addEventListener("click", () => {
  state.contacts.forEach((contact) => {
    contact.sent = false;
    contact.skipped = false;
  });
  resetQueueState();
  renderContacts();
});

els.copyAllButton.addEventListener("click", async () => {
  const readyContacts = state.contacts.filter((contact) => contact.status === "Ready");
  const messages = readyContacts.map((contact) => `${contact.name} (${contact.phone})\n${getMessage(contact)}`).join("\n\n");
  await navigator.clipboard.writeText(messages);
  showToast(`Copied ${readyContacts.length} invite messages`);
});

els.exportButton.addEventListener("click", () => {
  const rows = [
    toCsvRow(["Name", "WhatsApp", "Status", "Queue Status", "Message", "WhatsApp Link"]),
    ...state.contacts.map((contact) => toCsvRow([contact.name, contact.phone, contact.status, getQueueStatus(contact), getMessage(contact), contact.status === "Ready" ? getWaUrl(contact) : ""])),
  ];
  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "community-invites.csv";
  anchor.click();
  URL.revokeObjectURL(url);
});

els.countryCode.addEventListener("input", () => {
  const text = state.sourceText || els.pasteBox.value;
  if (text.trim()) importFromText(text);
});

els.delaySeconds.addEventListener("change", () => {
  if (state.queue.active) startQueueTimer();
});

els.pageSize.addEventListener("change", () => {
  state.pageSize = Number(els.pageSize.value);
  state.page = 1;
  renderContacts();
});

els.prevPageButton.addEventListener("click", () => {
  state.page -= 1;
  renderContacts();
});

els.nextPageButton.addEventListener("click", () => {
  state.page += 1;
  renderContacts();
});

renderContacts();
