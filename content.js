let button = null;

function init() {
    // Only show on watch pages
    if (window.location.pathname !== '/watch') {
        if (button) button.style.display = 'none';
        return;
    }

    const videoId = new URLSearchParams(window.location.search).get('v');
    if (!videoId) return;

    createButton(videoId);
}

function createButton(videoId) {
    if (!button) {
        button = document.createElement('button');
        button.id = 'yt-reco-btn';
        Object.assign(button.style, {
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: '9999',
            padding: '12px 20px',
            backgroundColor: '#cc0000',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontFamily: 'Roboto, Arial, sans-serif',
            fontSize: '14px',
            fontWeight: 'bold',
            cursor: 'pointer',
            boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
            transition: 'background-color 0.2s, opacity 0.2s'
        });

        button.addEventListener('mouseover', () => { if(!button.disabled) button.style.backgroundColor = '#ff0000'; });
        button.addEventListener('mouseout', () => { if(!button.disabled) button.style.backgroundColor = '#cc0000'; });

        document.body.appendChild(button);
    }

    button.style.display = 'block';
    button.innerText = 'Add To Recommendations';
    button.disabled = false;
    button.style.opacity = '1';

    // Refresh event listeners safely
    const newButton = button.cloneNode(true);
    button.parentNode.replaceChild(newButton, button);
    button = newButton;

    button.addEventListener('click', () => {
        button.disabled = true;
        button.style.opacity = '0.7';
        button.innerText = 'Adding to recommendations...';
        
        // Dispatch to Main World script
        window.postMessage({ type: 'YT_RECO_START', videoId }, '*');});
}

// Listen for status updates from Main World
window.addEventListener('message', (e) => {
    if (e.data?.type !== 'YT_RECO_STATUS') return;
    if (button) {
        button.innerText = e.data.status;
        if (e.data.status === 'Done' || e.data.status === 'Failed') {
            setTimeout(() => {
                button.innerText = 'Add To Recommendations';
                button.disabled = false;
                button.style.opacity = '1';
            }, 5000);
        }
    }
});// Hook into YouTube's SPA navigation
window.addEventListener('yt-navigate-finish', init);

// Initial load
init();
