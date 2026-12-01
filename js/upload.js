const WORKER_URL = "https://incominguser.vasmarton.workers.dev";

// ---------- Elements ----------
const form = document.getElementById('uploadForm');
const fileInput = document.getElementById('videoFiles');
const uploadList = document.getElementById('upload-list');
const submitBtn = document.getElementById('submitBtn');
const errorBox = document.getElementById('error-box');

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
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- 1. Read the token from the emailed link ----------
const urlParams = new URLSearchParams(window.location.search);
const token = urlParams.get('token');

if (!token) {
    showError("This upload link is missing or incomplete. Please use the link from your email.");
    submitBtn.disabled = true;
}
const jersey = document.getElementById('jerseyNumber');

// Clear the custom message whenever they type, so the field can be checked again
jersey.addEventListener('input', () => {
    jersey.value = jersey.value.replace(/\D/g, '');   // optional: removes anything that isn't a digit
    jersey.setCustomValidity('');
});

// Set your own message when the browser finds a problem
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


// Submit only opens the pop-up
form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (fileInput.files.length === 0) {
        showError("Please pick at least one video file before uploading.");
        return;
    }
    popup.showModal();
});

// Registered once, outside the submit handler
confirmBtn.addEventListener('click', () => {
    popup.close();
    uploadFiles();
});

cancelBtn.addEventListener('click', () => {
    popup.close(); // nothing uploads
});

async function uploadFiles() {
    errorBox.style.display = 'none';
    hideSuccess();
    if (!token) return;


    const files = fileInput.files;   // read fresh on every upload
    if (files.length === 0) {
        showError("Please pick at least one video file before uploading.");
        return;
    }

    submitBtn.disabled = true;


    // Read field values
    const clientName = document.getElementById('name')?.value || '';
    const emailVal = document.getElementById('email').value;
    const playerVal = document.getElementById('playerName').value;
    const teamVal = document.getElementById('teamName').value;
    const jerseyVal = document.getElementById('jerseyNumber').value;

    uploadList.innerHTML = ''; // Clear prior upload logs
    let failedCount = 0;


    // ---------- 3. Process each video file individually ----------
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileRowId = `file_row_${i}`;

        const MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB, change to what you need
        if (file.size > MAX_BYTES) {
            alert(`${file.name} is too big (max 2 GB).`);
            return;
        }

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

            // Ask the Worker for a signed upload link (the token proves the purchase)
            const workerUrl = `${WORKER_URL}/get-url?` +
                `token=${encodeURIComponent(token)}` +
                `&playerName=${encodeURIComponent(playerVal)}` +
                `&team=${encodeURIComponent(teamVal)}` +
                `&jersey=${encodeURIComponent(jerseyVal)}` +
                `&filename=${encodeURIComponent(file.name)}` +
                `&filesize=${encodeURIComponent(file.size)}` ;

            const res = await fetch(workerUrl);
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || "Worker rejected request.");

            statusEl.innerText = "Uploading directly to Cloudflare...";
            statusEl.style.color = "#2b6cb0";

            // Upload the file straight to storage
            await new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open('PUT', data.uploadUrl, true);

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
    } // end for loop

    // ---------- 4. After all files ----------
    if (failedCount === 0) {
        // Tell the Worker so it can email the client and the customer
        try {
            const res = await fetch(`${WORKER_URL}/upload-complete`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    token,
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
}; // end addEventListener