const fs = require('fs');
const path = require('path');

/**
 * 提示词模板加载器
 * 统一管理所有AI提示词模板
 */
class PromptTemplateLoader {
    constructor() {
        this.generationPrompts = this.loadGenerationPrompts();
        this.outlineTemplates = this.loadOutlineTemplates();
    }

    /**
     * 加载小说生成提示词模板
     */
    loadGenerationPrompts() {
        try {
            const templatePath = path.join(__dirname, '../templates/generation-prompts.json');
            const data = fs.readFileSync(templatePath, 'utf-8');
            return JSON.parse(data);
        } catch (error) {
            console.error('加载生成提示词模板失败:', error);
            return {};
        }
    }

    /**
     * 加载大纲提示词模板
     */
    loadOutlineTemplates() {
        try {
            const templatePath = path.join(__dirname, '../templates/outline-templates.json');
            const data = fs.readFileSync(templatePath, 'utf-8');
            return JSON.parse(data);
        } catch (error) {
            console.error('加载大纲模板失败:', error);
            return {};
        }
    }

    /**
     * 构建小说生成的用户请求
     */
    buildNovelGenerationRequest(outline, options = {}) {
        const template = this.generationPrompts.novel_generation;
        if (!template) {
            throw new Error('未找到小说生成模板');
        }

        // 在大纲前添加章节号提示
        let chapterPrefix = '';
        if (options.chapterIndex) {
            chapterPrefix = `\n\n【第 ${options.chapterIndex} 章】\n\n`;
        }

        let content = template.user_request_prefix + chapterPrefix + outline;

        // 添加章节标题要求
        if (template.chapter_title_requirement) {
            content += template.chapter_title_requirement;
        }

        // 添加状态
        if (options.state) {
            content += template.state_prefix + JSON.stringify(options.state, null, 2);
        } else if (options.isFirstChapter) {
            content += template.first_chapter_character_setup;
        }

        // 添加世界设定
        if (options.worldBible) {
            content += template.world_bible_prefix + JSON.stringify(options.worldBible, null, 2);
        }

        // 添加前面章节
        if (options.previousChapters) {
            content += template.previous_chapters_prefix + options.previousChapters;
        }

        return content;
    }

    /**
     * 构建状态更新的用户请求
     */
    buildStateUpdateRequest(oldState, chapterContent) {
        const template = this.generationPrompts.state_update;
        if (!template) {
            throw new Error('未找到状态更新模板');
        }

        return template.user_request_template
            .replace('{old_state}', JSON.stringify(oldState, null, 2))
            .replace('{chapter_content}', chapterContent);
    }

    /**
     * 构建世界设定更新的系统提示词
     */
    buildWorldBibleUpdateSystemPrompt() {
        const template = this.generationPrompts.world_bible_update;
        if (!template) {
            throw new Error('未找到世界设定更新模板');
        }

        let prompt = template.system_prompt + '\n\n**规则:**\n';
        template.rules.forEach((rule, index) => {
            prompt += `${index + 1}. ${rule}\n`;
        });

        return prompt;
    }

    /**
     * 构建世界设定更新的用户请求
     */
    buildWorldBibleUpdateRequest(oldWorld, chapterContent) {
        const template = this.generationPrompts.world_bible_update;
        if (!template) {
            throw new Error('未找到世界设定更新模板');
        }

        return template.user_request_template
            .replace('{old_world}', JSON.stringify(oldWorld, null, 2))
            .replace('{chapter_content}', chapterContent);
    }

    /**
     * 构建大纲生成的用户请求
     */
    buildOutlineGenerationRequest(chapterIndex, storyIdea, categoryId, characterState, worldBible, previousOutlines = []) {
        const template = this.generationPrompts.outline_generation;
        if (!template) {
            throw new Error('未找到大纲生成模板');
        }

        const outlineTemplate = this.outlineTemplates[categoryId];
        if (!outlineTemplate) {
            throw new Error(`未找到分类 ${categoryId} 的大纲模板`);
        }

        let content = template.user_request_prefix
            .replace('{category_name}', outlineTemplate.name)
            .replace(/{chapter_index}/g, chapterIndex)
            .replace('{story_idea}', storyIdea)
            .replace('{character_state}', JSON.stringify(characterState, null, 2))
            .replace('{world_bible}', JSON.stringify(worldBible, null, 2));

        // 添加前面的大纲
        if (previousOutlines && previousOutlines.length > 0) {
            content += template.previous_outlines_prefix;
            previousOutlines.forEach(outline => {
                content += template.previous_outline_item
                    .replace('{index}', outline.index)
                    .replace('{content}', outline.content);
            });
            content += template.previous_outlines_suffix;
        } else {
            // 第一章的特殊要求
            content += template.first_chapter_requirements;
        }

        content += template.generation_suffix.replace('{chapter_index}', chapterIndex);

        return content;
    }

    /**
     * 构建章节扩写的系统提示词
     */
    buildExpansionSystemPrompt(authorRole) {
        const template = this.generationPrompts.chapter_expansion;
        if (!template) {
            throw new Error('未找到章节扩写模板');
        }

        return authorRole + template.system_prompt_suffix;
    }

    /**
     * 构建章节扩写的用户请求
     */
    buildExpansionUserRequest(currentContent, targetWords) {
        const template = this.generationPrompts.chapter_expansion;
        if (!template) {
            throw new Error('未找到章节扩写模板');
        }

        let content = template.user_request_prefix.replace('{target_words}', targetWords);
        content += template.content_prefix + currentContent;
        content += template.requirements_title;
        
        // 添加扩写要求
        template.requirements.forEach((req, index) => {
            content += `${index + 1}. ${req}\n`;
        });

        // 添加去AI味要求
        content += template.anti_ai_taste;
        template.anti_ai_rules.forEach((rule, index) => {
            content += `${index + 1}. ${rule}\n`;
        });

        content += template.warning_suffix;

        return content;
    }

    /**
     * 获取大纲模板的系统角色
     */
    getOutlineSystemRole(categoryId) {
        const template = this.outlineTemplates[categoryId];
        if (!template) {
            throw new Error(`未找到分类 ${categoryId} 的大纲模板`);
        }

        const systemTemplate = this.outlineTemplates.system_prompt_template;
        if (!systemTemplate) {
            throw new Error('未找到系统提示词模板');
        }

        // 构建大纲要求列表
        const requirements = template.outline_requirements.map((req, index) => `${index + 1}. ${req}`).join('\n');
        
        // 构建大纲组件列表
        const components = systemTemplate.outline_components.map((comp, index) => `${index + 1}. ${comp}`).join('\n');

        // 使用模板构建系统提示词
        return `${template.system_role}

${systemTemplate.task_description}

每个章节大纲需要包含：
${components}

大纲要求：
${requirements}

输出格式：
${systemTemplate.output_format}

${systemTemplate.format_instruction}`;
    }
}

module.exports = PromptTemplateLoader;

