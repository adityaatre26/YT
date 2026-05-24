// Phase 1: Triggered by button click — resume history and reload
window.addEventListener('message', async (e) => {
    if (e.data?.type !== 'YT_RECO_START') return;
    const { videoId } = e.data;
    try {
        await setWatchHistoryStatus(true);

        // Store a flag so after reload we know to run the watch + pause flow
        sessionStorage.setItem('yt_reco_pending', videoId);

        // Reload so the player re-initializes with history already enabled
        window.location.reload();
    } catch (error) {
        console.error('YT Reco Error:', error);
        window.postMessage({ type: 'YT_RECO_STATUS', status: 'Failed' }, '*');
    }
});

// Phase 2: After reload, complete the watch + pause flow
window.addEventListener('load', async () => {
    const pendingId = sessionStorage.getItem('yt_reco_pending');
    if (!pendingId) return;

    // Clear immediately so a manual reload doesn't re-trigger
    sessionStorage.removeItem('yt_reco_pending');

    try {
        const video = document.querySelector('video');
        if (!video) throw new Error('No video element found');

        const wasMuted = video.muted;
        const wasPaused = video.paused;

        // Mute first
        video.muted = true;

        // Seek back 2 seconds to force YouTube's player to reinitialize its watchtime heartbeat loop
        video.currentTime = Math.max(0, video.currentTime - 2);

        await video.play().catch(() => {});

        window.postMessage({ type: 'YT_RECO_STATUS', status: 'Watching...' }, '*');

        // 60s is typically enough for YouTube to register the watch and update recommendations
        await new Promise(resolve => setTimeout(resolve, 60000));

        // Pause history again
        await setWatchHistoryStatus(false);

        // Restore original player state
        if (wasPaused) video.pause();
        video.muted = wasMuted;

        window.postMessage({ type: 'YT_RECO_STATUS', status: 'Done' }, '*');
    } catch (error) {
        console.error('YT Reco Error:', error);
        window.postMessage({ type: 'YT_RECO_STATUS', status: 'Failed' }, '*');
    }
});

/**
 * Authenticates and interacts with YouTube's internal API to toggle history.
 */
async function setWatchHistoryStatus(isResume) {
    const ytcfg = window.ytcfg;
    if (!ytcfg) throw new Error('YouTube configuration object not found');

    const apiKey = ytcfg.get('INNERTUBE_API_KEY');
    const context = ytcfg.get('INNERTUBE_CONTEXT');
    const clientName = ytcfg.get('INNERTUBE_CLIENT_NAME');
    const clientVersion = ytcfg.get('INNERTUBE_CLIENT_VERSION');

    const endpoint = isResume ? 'resume_watch_history' : 'pause_watch_history';
    const url = `/youtubei/v1/history/${endpoint}?key=${apiKey}`;

    // Generate YouTube's SAPISIDHASH for authenticated POST requests
    const sapisid = document.cookie.split('; ').find(row => row.startsWith('SAPISID='))?.split('=')[1];
    let authHeader = '';

    if (sapisid) {
        const time = Math.floor(Date.now() / 1000);
        const msg = time + ' ' + sapisid + ' https://www.youtube.com';
        const msgBuffer = new TextEncoder().encode(msg);
        const hashBuffer = await crypto.subtle.digest('SHA-1', msgBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        authHeader = `SAPISIDHASH ${time}_${hashHex}`;
    }

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': authHeader,
            'X-Origin': 'https://www.youtube.com',
            'X-YouTube-Client-Name': clientName,
            'X-YouTube-Client-Version': clientVersion
        },
        body: JSON.stringify({ context })
    });

    if (!response.ok) {
        throw new Error(`API returned status ${response.status}`);
    }

    return await response.json();
}
