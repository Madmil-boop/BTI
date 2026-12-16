const WORKER_URL = "https://incominguser.vasmarton.workers.dev";

const form = document.getElementById('uploadForm');
const fileInput = document.getElementById('videoFiles');
const uploadList = document.getElementById('upload-list');
const submitBtn = document.getElementById('submitBtn');
const errorBox = document.getElementById('error-box');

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

// ---------- Take the token out of the address bar ----------
const STORAGE_KEY = 'bti_team_token';
const urlParams = new URLSearchParams(window.location.search);
let token = urlParams.get('token');

if (token) {
    sessionStorage.setItem(STORAGE_KEY, token);
    window.history.replaceState({}, document.title, window.location.pathname);
} else {
    token = sessionStorage.getItem(STORAGE_KEY);
}

if (!token) {
    showError("This upload link is missing or incomplete. Please use the link from your email.");
    submitBtn.disabled = true;
}

// ---------- Upload ----------
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!token) return;

    const files = Array.from(fileInput.files);
    if (files.length === 0) return showError("Please pick at least one video file.");

    const tooBig = files.find((f) => f.size > 2 * 1024 * 1024 * 1024);
    if (tooBig) return showError(`${tooBig.name} is too big (max 2 GB).`);

    errorBox.style.display = 'none';
    const oldSuccess = document.getElementById('success-box');
    if (oldSuccess) oldSuccess.style.display = 'none';
    submitBtn.disabled = true;
    uploadList.innerHTML = '';

    const team = document.getElementById('teamName').value;
    let failed = 0;

    for (const file of files) {
        const row = document.createElement('div');
        row.className = 'file-item';
        row.innerHTML = `<div><strong></strong> <span class="status-text">Uploading...</span></div>
      <div class="progress-container"><div class="progress-bar"></div></div>`;
        row.querySelector('strong').textContent = file.name; // safe against injected HTML
        uploadList.appendChild(row);

        const status = row.querySelector('.status-text');
        const bar = row.querySelector('.progress-bar');

        try {
            // Ask the Worker for a one-time upload address
            const res = await fetch(`${WORKER_URL}/get-url`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token, team, filename: file.name, filesize: file.size }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || "Upload was rejected.");

            // Send the file straight to storage
            await new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open('PUT', data.uploadUrl);
                xhr.setRequestHeader('Content-Type', data.contentType);
                xhr.upload.onprogress = (ev) => {
                    if (ev.lengthComputable) bar.style.width = (ev.loaded / ev.total) * 100 + '%';
                };
                xhr.onload = () => (xhr.status === 200 ? resolve() : reject(new Error(`Upload failed (${xhr.status}).`)));
                xhr.onerror = () => reject(new Error("Network connection dropped."));
                xhr.send(file);
            });

            status.textContent = "✅ Success";
        } catch (err) {
            console.error(err);
            failed++;
            status.textContent = "❌ Failed";
            showError(`Error processing ${file.name}: ${err.message}`);
        }
    }

    // ---------- Tell the Worker everything arrived ----------
    if (failed === 0) {
        try {
            const res = await fetch(`${WORKER_URL}/upload-complete`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    token,
                    clientName: document.getElementById('name').value,
                    formEmail: document.getElementById('email').value,
                    team,
                    files: files.map((f) => f.name),
                }),
            });
            if (!res.ok) console.error("upload-complete failed:", await res.text());
        } catch (err) {
            console.error("upload-complete failed:", err);
        }
        showSuccess("Videos received! We'll be in touch soon.");
        fileInput.value = '';
    } else {
        showError(`${failed} file(s) failed to upload. Please try those files again.`);
    }

    submitBtn.disabled = false;
});