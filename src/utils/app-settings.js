const fs = require('fs');
const path = require('path');

class AppSettings {
    constructor() {
        // 使用 process.cwd() 而不是 app.getPath('userData')，保持与其他模块一致
        this.settingsDir = path.join(process.cwd(), 'userdata');
        this.settingsFile = path.join(this.settingsDir, 'app-settings.json');
        this.settings = this.loadSettings();
    }

    loadSettings() {
        try {
            if (fs.existsSync(this.settingsFile)) {
                const data = fs.readFileSync(this.settingsFile, 'utf-8');
                return JSON.parse(data);
            }
        } catch (error) {
            console.error('加载应用设置失败:', error);
        }

        return this.getDefaultSettings();
    }

    getDefaultSettings() {
        return {
            stateUpdateMode: 'semi-auto',
            version: '1.0.0'
        };
    }

    saveSettings() {
        try {
            if (!fs.existsSync(this.settingsDir)) {
                fs.mkdirSync(this.settingsDir, { recursive: true });
            }
            fs.writeFileSync(this.settingsFile, JSON.stringify(this.settings, null, 2), 'utf-8');
            return true;
        } catch (error) {
            console.error('保存应用设置失败:', error);
            return false;
        }
    }

    getStateUpdateMode() {
        return this.settings.stateUpdateMode || 'semi-auto';
    }

    setStateUpdateMode(mode) {
        if (mode !== 'auto' && mode !== 'semi-auto' && mode !== 'manual') {
            throw new Error('无效的状态更新模式');
        }
        this.settings.stateUpdateMode = mode;
        return this.saveSettings();
    }

    getAllSettings() {
        return { ...this.settings };
    }
}

module.exports = new AppSettings();

