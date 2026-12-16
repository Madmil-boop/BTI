const WORKER_URL = "https://incominguser.vasmarton.workers.dev";

// ---------- Elements ----------
const form = document.getElementById('uploadForm');
const fileInput = document.getElementById('videoFiles');
const uploadList = document.getElementById('upload-list');
const submitBtn = document.getElementById('submitBtn');
const errorBox = document.getElementById('error-box');
const popup = document.getElementById('popup');

// ---------- Helpers ----------
function showError(msg) {
  errorBox.innerText = msg;
  errorBox.style.display = 'block';
}

function showSuccess(msg) {
  let box = document.getElementById('success-box');
  if (!box) {
    box = document.createElement('div');
    box.id = 'success-box';
    box.style.cssText = 'margin-top:16px;padding:14px 16px;border-radius:8px;background:#e6f4ea;color:#22543d;font-weight:bold;';
    form.insertAdjacentElement('afterend', box);
  }
  box.innerText = msg;
  box.style.display = 'block';
}

function hideSuccess() {
  const box = document.getElementById('success-box');
  if (box) box.style.display = 'none';
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "'" }[c]));

// ---------- 1. Move token to sessionStorage & strip from address bar ----------
const STORAGE_KEY = 'bti_upload_token';
const urlParams = new URLSearchParams(window.location.search);
let token = urlParams.get('token');

if (token) {
  sessionStorage.setItem(STORAGE_KEY, token);
  urlParams.delete('token');
  const cleanSearch = urlParams.toString();
  const cleanUrl =
    window.location.pathname +
    (cleanSearch ? `?${cleanSearch}` : '') +
    window.location.hash;
  window.history.replaceState({}, document.title, cleanUrl);
} else {
  token = sessionStorage.getItem(STORAGE_KEY);
}

if (!token) {
  showError("This upload link is missing or incomplete. Please use the link from your email.");
  submitBtn.disabled = true;
}

const jersey = document.getElementById('jerseyNumber');

jersey.addEventListener('input', () => {
  jersey.value = jersey.value.replace(/\D/g, '');
  jersey.setCustomValidity('');
});

jersey.addEventListener('invalid', () => {
  if (jersey.validity.valueMissing) {
    jersey.setCustomValidity('Please enter the jersey number.');
  } else if (jersey.validity.patternMismatch) {
    jersey.setCustomValidity('Jersey number must be 1 to 3 digits, numbers only.');
  }
});

// ---------- 2. Intercept form submission ----------
const confirmBtn = document.getElementById('confirmBtn');
const cancelBtn = document.getElementById('cancelBtn');

form.addEventListener('submit', function (e) {
  e.preventDefault();
  if (fileInput.files.length === 0) {
    showError("Please pick at least one video file before uploading.");
    return;
  }
  popup.showModal();
});

confirmBtn.addEventListener('click', () => {
  popup.close();
  uploadFiles();
});

cancelBtn.addEventListener('click', () => {
  popup.close();
});

async function uploadFiles() {
  errorBox.style.display = 'none';
  hideSuccess();
  if (!token) return;

  const files = fileInput.files;
  if (files.length === 0) {
    showError("Please pick at least one video file before uploading.");
    return;
  }

  const MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
  for (let i = 0; i < files.length; i++) {
    if (files[i].size > MAX_BYTES) {
      showError(`${files[i].name} is too big (max 2 GB).`);
      return;
    }
  }

  submitBtn.disabled = true;

  // Read field values
  const clientName = document.getElementById('name')?.value || '';
  const emailVal = document.getElementById('email').value;
  const playerVal = document.getElementById('playerName').value;
  const teamVal = document.getElementById('teamName').value;
  const jerseyVal = document.getElementById('jerseyNumber').value;

  uploadList.innerHTML = '';
  let failedCount = 0;

  // ---------- 3. Process each video file individually ----------
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const fileRowId = `file_row_${i}`;

    uploadList.insertAdjacentHTML('beforeend', `
      <div class="file-item" id="${fileRowId}">
        <div>
          <strong>${escapeHtml(file.name)}</strong>
          <span class="status-text" id="status_${fileRowId}" style="color: #c05621;">Waiting...</span>
        </div>
        <div class="progress-container">
          <div class="progress-bar" id="progress_${fileRowId}"></div>
        </div>
      </div>
    `);

    const statusEl = document.getElementById(`status_${fileRowId}`);
    const progressEl = document.getElementById(`progress_${fileRowId}`);

    try {
      statusEl.innerText = "Acquiring secure pathway...";

      // Send token and metadata in POST body instead of query string
      const res = await fetch(`${WORKER_URL}/get-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          playerName: playerVal,
          team: teamVal,
          jersey: jerseyVal,
          filename: file.name,
          filesize: file.size,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Worker rejected request.");

      statusEl.innerText = "Uploading directly to Cloudflare...";
      statusEl.style.color = "#2b6cb0";

      // Upload the file straight to R2 using XMLHttpRequest (keeps progress bar working)
      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', data.uploadUrl, true);

        // Must match the exact Content-Type signed by the Worker
        if (data.contentType) {
          xhr.setRequestHeader('Content-Type', data.contentType);
        }

        xhr.upload.onprogress = function (ev) {
          if (ev.lengthComputable) {
            progressEl.style.width = (ev.loaded / ev.total) * 100 + '%';
          }
        };

        xhr.onload = function () {
          if (xhr.status === 200 || xhr.status === 201) {
            resolve();
          } else {
            reject(new Error(`Cloudflare bucket rejected upload (${xhr.status}).`));
          }
        };

        xhr.onerror = () => reject(new Error("Network connection dropped."));
        xhr.send(file);
      });

      statusEl.innerText = "✅ Success";
      statusEl.style.color = "#22543d";

    } catch (err) {
      console.error(err);
      failedCount++;
      statusEl.innerText = "❌ Failed";
      statusEl.style.color = "#9b2c2c";
      showError(`Error processing ${file.name}: ${err.message}`);
    }
  }

  // ---------- 4. After all files ----------
  if (failedCount === 0) {
    try {
      const res = await fetch(`${WORKER_URL}/upload-complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          clientName,
          playerName: playerVal,
          team: teamVal,
          jersey: jerseyVal,
          formEmail: emailVal,
          files: Array.from(files).map((f) => f.name),
        }),
      });
      if (!res.ok) console.error("upload-complete failed:", await res.text());
    } catch (err) {
      console.error("upload-complete failed:", err);
    }

    showSuccess("Videos received! We'll reach out in the next few days to book your session.");
    fileInput.value = '';
  } else {
    showError(`${failedCount} file(s) failed to upload. Please try those files again.`);
  }

  submitBtn.disabled = false;
}

// ---------- Show which product and session this link is for ----------
if (token) {
  fetch(`${WORKER_URL}/slot-info`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  })
    .then(async (res) => {
      const data = await res.json();
      if (!res.ok) {
        showError(data.error);
        submitBtn.disabled = true;
        return;
      }

      if (!data.product) return; // older test links have no product saved

      const label = document.createElement('p');
      label.textContent = data.type === "team"
        ? data.product
        : `${data.product}: session ${data.session} of ${data.totalSessions}`;
      label.style.fontWeight = 'bold';
      form.before(label);
    })
    .catch((err) => console.error("slot-info failed:", err));
}