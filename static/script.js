const urlInput = document.getElementById('urlInput');
const analyzeBtn = document.getElementById('analyzeBtn');
const btnText = document.getElementById('btnText');
const btnSpinner = document.getElementById('btnSpinner');
const errorArea = document.getElementById('errorArea');
const resultArea = document.getElementById('result-area');
const thumb = document.getElementById('thumb');
const videoTitle = document.getElementById('videoTitle');
const videoDuration = document.getElementById('videoDuration');
const formatsList = document.getElementById('formatsList');

const API_BASE = '/api';

// Helper to format seconds
function formatTime(seconds) {
    if (!seconds) return 'Unknown duration';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
}

// Helper to format bytes
function formatSize(bytes) {
    if (!bytes) return 'Unknown size';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
}

function setLoading(isLoading) {
    if (isLoading) {
        analyzeBtn.disabled = true;
        btnText.style.display = 'none';
        btnSpinner.style.display = 'block';
        errorArea.style.display = 'none';
        resultArea.style.display = 'none';
    } else {
        analyzeBtn.disabled = false;
        btnText.style.display = 'block';
        btnSpinner.style.display = 'none';
    }
}

function showError(msg) {
    errorArea.textContent = msg;
    errorArea.style.display = 'block';
}

analyzeBtn.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    if (!url) {
        showError('Please enter a valid URL');
        return;
    }

    setLoading(true);

    try {
        const response = await fetch(`${API_BASE}/extract-info`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url, format_id: '' }) // format_id not needed for info
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.detail || 'Failed to fetch video info');
        }

        const data = await response.json();
        renderResults(data);

    } catch (err) {
        showError(err.message);
    } finally {
        setLoading(false);
    }
});

function renderResults(data) {
    thumb.src = data.thumbnail || 'https://via.placeholder.com/160x90?text=No+Image';
    videoTitle.textContent = data.title;
    videoDuration.textContent = formatTime(data.duration); // Duration is actually seconds in backend response usually

    formatsList.innerHTML = '';

    // Filter and display formats
    // We want to group or just show a list. 
    // Let's just show a clean list of interesting formats.
    // data.formats is a list from backend.

    // Sort by resolution (desc) if possible, but backend order is tricky.
    // Let's proceed as is.

    if (data.formats.length === 0) {
        formatsList.innerHTML = '<div style="text-align:center;">No downloadable formats found.</div>';
    }

    data.formats.forEach(fmt => {
        const div = document.createElement('div');
        div.className = 'format-option';

        const sizeStr = formatSize(fmt.filesize);
        const resStr = fmt.resolution;
        const ext = fmt.ext;

        // Determine if we should request a merge
        // If it's "Audio Only", no merge. 
        // If it's a video, we assume we want to merge best audio to ensure sound.
        const needsMerge = resStr !== 'Audio Only';

        div.innerHTML = `
            <div class="format-details">
                <span class="res-badge">${resStr.toUpperCase()} • ${ext.toUpperCase()}</span>
                <span class="meta-badge">${sizeStr}</span>
            </div>
            <button class="btn download-btn-sm" onclick="downloadFile('${data.original_url}', '${fmt.format_id}', ${needsMerge}, this)">
                Download
            </button>
        `;
        formatsList.appendChild(div);
    });

    resultArea.style.display = 'block';
}

async function downloadFile(url, formatId, needsMerge, btnElement) {
    const originalText = btnElement.textContent;
    btnElement.textContent = '...';
    btnElement.disabled = true;

    try {
        const response = await fetch(`${API_BASE}/download`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: url, format_id: formatId, needs_merge: needsMerge })
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || 'Download failed');
        }

        // Get filename from header if possible, or default
        // Content-Disposition: attachment; filename="filename.jpg"
        const disposition = response.headers.get('Content-Disposition');
        let filename = 'video.mp4';
        if (disposition && disposition.indexOf('attachment') !== -1) {
            var filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
            var matches = filenameRegex.exec(disposition);
            if (matches != null && matches[1]) {
                filename = matches[1].replace(/['"]/g, '');
            }
        }

        const blob = await response.blob();
        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(blobUrl);

    } catch (err) {
        alert('Error downloading: ' + err.message);
    } finally {
        btnElement.textContent = originalText;
        btnElement.disabled = false;
    }
}
