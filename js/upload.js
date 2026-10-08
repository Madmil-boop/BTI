// 1. Automatically grab payment parameters from URL parameters left by Checkout.html
const urlParams = new URLSearchParams(window.location.search);
const checkedEmail = urlParams.get('email') || '';
const transactionId = urlParams.get('tx') || '';

// Auto-fill the email input field if it was provided from the PayPal payload
if (checkedEmail) {
    document.getElementById('email').value = decodeURIComponent(checkedEmail);
}

const form = document.getElementById('uploadForm');
const fileInput = document.getElementById('videoFiles');
const uploadList = document.getElementById('upload-list');
const submitBtn = document.getElementById('submitBtn');
const errorBox = document.getElementById('error-box');

// 2. Intercept form submission
form.addEventListener('submit', async function (e) {
    e.preventDefault(); // Stop standard page reload

    errorBox.style.display = 'none';
    submitBtn.disabled = true;

    const files = fileInput.files;
    if (files.length === 0) {
        showError("Please pick at least one video file before uploading.");
        submitBtn.disabled = false;
        return;
    }

    // Read field values
    const clientName = document.getElementById('name').value;
    const emailVal = document.getElementById('email').value;
    const playerVal = document.getElementById('playerName').value;
    const teamVal = document.getElementById('teamName').value;
    const jerseyVal = document.getElementById('jerseyNumber').value;

    uploadList.innerHTML = ''; // Clear prior upload logs

    // 3. Process each video file individually
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileRowId = `file_row_${i}`;

        // Create a progress dashboard container for this file block
        uploadList.innerHTML += `
                <div class="file-item" id="${fileRowId}">
                    <div>
                        <strong>${file.name}</strong>
                        <span class="status-text" id="status_${fileRowId}" style="color: #c05621;">Waiting...</span>
                    </div>
                    <div class="progress-container">
                        <div class="progress-bar" id="progress_${fileRowId}"></div>
                    </div>
                </div>
            `;

        const statusEl = document.getElementById(`status_${fileRowId}`);
        const progressEl = document.getElementById(`progress_${fileRowId}`);

        statusEl.innerText = "Requesting link...";


        try {
            statusEl.innerText = "Acquiring secure pathway...";

            // 1. Ask your worker to compile a signed S3 upload token path
            // full Worker address, ending in /get-url
            const workerUrl = `https://incominguser.vasmarton.workers.dev/get-url?` +
                `email=${encodeURIComponent(emailVal)}` +
                `&playerName=${encodeURIComponent(playerVal)}` +
                `&team=${encodeURIComponent(teamVal)}` +
                `&jersey=${encodeURIComponent(jerseyVal)}` +
                `&filename=${encodeURIComponent(file.name)}`;

            const res = await fetch(workerUrl);
            if (!res.ok) throw new Error("Worker rejected request coordinates.");
            const data = await res.json();

            statusEl.innerText = "Uploading directly to Cloudflare...";
            statusEl.style.color = "#2b6cb0";

            // 2. Perform a standard browser XMLHttpRequest directly to the generated public link
            await new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open('PUT', data.uploadUrl, true);

                // Crucial: Clear headers so it matches the AWS Signature exactly
                xhr.upload.onprogress = function (e) {
                    if (e.lengthComputable) {
                        const percentComplete = (e.loaded / e.total) * 100;
                        progressEl.style.width = percentComplete + '%';
                    }
                };

                xhr.onload = function () {
                    if (xhr.status === 200 || xhr.status === 201) {
                        resolve();
                    } else {
                        reject(new Error(`Cloudflare bucket rejected upload: ${xhr.statusText}`));
                    }
                };

                xhr.onerror = () => reject(new Error("Network connection dropped."));
                xhr.send(file); // Browser uploads the raw file asset naturally
            });

            statusEl.innerText = "✅ Success";
            statusEl.style.color = "#22543d";

        } catch (err) {
            console.error(err);
            statusEl.innerText = "❌ Failed";
            statusEl.style.color = "#9b2c2c";
            showError(`Error processing ${file.name}: ${err.message}`);
        }
    } // end for loop

    submitBtn.disabled = false;
}); // end addEventListener