(function() {
    const { ipcRenderer } = require('electron');

    ipcRenderer.invoke('get-version').then(verData => {
        if (verData) {
            const versionEl = document.getElementById('about-version');
            const buildDateEl = document.getElementById('about-build-date');

            if (versionEl && verData.version) {
                versionEl.textContent = verData.version;
            }

            if (buildDateEl && verData.buildDate) {
                buildDateEl.textContent = verData.buildDate;
            }
        }
    });
})();

