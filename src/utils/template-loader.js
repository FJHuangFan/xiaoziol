const fs = require('fs');
const path = require('path');

class TemplateLoader {
    constructor() {
        this.templatesDir = path.join(__dirname, '..', 'templates');
        this.promptTemplates = null;
        this.defaultSettings = null;
        this.loadTemplates();
    }

    loadTemplates() {
        try {
            const promptPath = path.join(this.templatesDir, 'prompt-templates.json');
            const settingsPath = path.join(this.templatesDir, 'default-settings.json');

            if (fs.existsSync(promptPath)) {
                this.promptTemplates = JSON.parse(fs.readFileSync(promptPath, 'utf-8'));
            }

            if (fs.existsSync(settingsPath)) {
                this.defaultSettings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
            }
        } catch (error) {
            console.error('加载模板失败:', error);
        }
    }

    getPromptTemplate(categoryId = 'classic') {
        if (!this.promptTemplates) {
            return null;
        }

        const category = this.promptTemplates.categories[categoryId];
        if (!category) {
            const defaultCat = this.promptTemplates.default_category;
            return this.promptTemplates.categories[defaultCat];
        }

        return category;
    }

    /**
     * 获取去AI味规则
     */
    getAntiAITasteRules() {
        if (!this.promptTemplates) {
            return '';
        }
        return this.promptTemplates.anti_ai_taste_rules || '';
    }

    getAllPromptCategories() {
        if (!this.promptTemplates) {
            return [];
        }

        return Object.values(this.promptTemplates.categories).map(cat => ({
            id: cat.id,
            name: cat.name,
            description: cat.description
        }));
    }

    getDefaultCharacterState(categoryId = 'xuanhuan') {
        if (!this.defaultSettings) {
            return null;
        }
        
        if (this.defaultSettings.categories && this.defaultSettings.categories[categoryId]) {
            return JSON.parse(JSON.stringify(this.defaultSettings.categories[categoryId].character_state_template));
        }
        
        const defaultCat = this.defaultSettings.default_category || 'xuanhuan';
        if (this.defaultSettings.categories && this.defaultSettings.categories[defaultCat]) {
            return JSON.parse(JSON.stringify(this.defaultSettings.categories[defaultCat].character_state_template));
        }
        
        return null;
    }

    getDefaultWorldBible(categoryId = 'xuanhuan') {
        if (!this.defaultSettings) {
            return null;
        }
        
        if (this.defaultSettings.categories && this.defaultSettings.categories[categoryId]) {
            return JSON.parse(JSON.stringify(this.defaultSettings.categories[categoryId].world_bible_template));
        }
        
        const defaultCat = this.defaultSettings.default_category || 'xuanhuan';
        if (this.defaultSettings.categories && this.defaultSettings.categories[defaultCat]) {
            return JSON.parse(JSON.stringify(this.defaultSettings.categories[defaultCat].world_bible_template));
        }
        
        return null;
    }
}

module.exports = new TemplateLoader();

