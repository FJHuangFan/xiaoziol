const fs = require('fs');
const path = require('path');

class PromptManager {
    constructor() {
        this.baseDir = path.join(process.cwd(), 'userdata', 'projects');
    }

    getProjectConfigDir(projectName) {
        return path.join(this.baseDir, projectName, 'configs');
    }

    loadPrompts(projectName) {
        try {
            const configDir = this.getProjectConfigDir(projectName);
            if (!fs.existsSync(configDir)) {
                return null;
            }

            // 读取JSON格式的提示词文件
            const jsonPath = path.join(configDir, 'prompts.json');
            if (!fs.existsSync(jsonPath)) {
                return null;
            }

            const data = fs.readFileSync(jsonPath, 'utf-8');
            return JSON.parse(data);
        } catch (error) {
            console.error('加载配置失败:', error);
            return null;
        }
    }

    savePrompts(projectName, prompts) {
        try {
            const configDir = this.getProjectConfigDir(projectName);
            if (!fs.existsSync(configDir)) {
                fs.mkdirSync(configDir, { recursive: true });
            }

            // 保存为JSON格式，包含category字段
            const jsonPath = path.join(configDir, 'prompts.json');
            const dataToSave = {
                category: prompts.category || 'xuanhuan',
                authorRole: prompts.authorRole || '',
                creationRules: prompts.creationRules || '',
                stateUpdateGuide: prompts.stateUpdateGuide || ''
            };

            fs.writeFileSync(jsonPath, JSON.stringify(dataToSave, null, 2), 'utf-8');
            return true;
        } catch (error) {
            console.error('保存配置失败:', error);
            return false;
        }
    }
}

module.exports = PromptManager;
