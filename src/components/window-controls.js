const { ipcRenderer } = require('electron');

document.getElementById('btn-minimize').addEventListener('click', () => {
    ipcRenderer.send('window-minimize');
});

document.getElementById('btn-maximize').addEventListener('click', () => {
    ipcRenderer.send('window-maximize');
});

document.getElementById('btn-close').addEventListener('click', () => {
    ipcRenderer.send('window-close');
});

ipcRenderer.invoke('get-version').then(verData => {
    if (verData && verData.version) {
        const versionEl = document.getElementById('app-version');
        if (versionEl) {
            versionEl.textContent = `v${verData.version}`;
        }
    }
});

