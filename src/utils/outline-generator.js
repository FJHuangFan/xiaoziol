const fs = require('fs');
const path = require('path');
const LLMManager = require('./llm-manager');
const PromptTemplateLoader = require('./prompt-template-loader');

/**
 * 大纲生成器
 * 根据小说设定自动生成章节大纲
 */
class OutlineGenerator {
    constructor() {
        this.llmManager = new LLMManager();
        this.promptTemplateLoader = new PromptTemplateLoader();
    }

    /**
     * 生成章节大纲（逐章生成）
     * @param {string} projectName - 项目名称
     * @param {number} startChapter - 起始章节
     * @param {number} chapterCount - 生成章节数
     * @param {string} storyIdea - 故事创意/主题
     * @param {Object} options - 可选参数
     * @returns {Promise<Array>} 生成的大纲列表
     */
    async generateOutlines(projectName, startChapter, chapterCount, storyIdea, options = {}) {
        try {
            // 加载项目配置
            const PromptManager = require('./prompt-manager');
            const promptManager = new PromptManager();
            const prompts = promptManager.loadPrompts(projectName);

            if (!prompts || !prompts.category) {
                throw new Error('项目配置不完整，请先在提示词管理中配置项目');
            }

            const categoryId = prompts.category;
            const outlines = [];

            // 逐章生成大纲
            for (let i = 0; i < chapterCount; i++) {
                const chapterIndex = startChapter + i;
                
                // 检查大纲文件是否已存在
                const outlinesDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'storylines');
                const outlineFile = path.join(outlinesDir, `第${chapterIndex}章大纲.json`);
                
                if (fs.existsSync(outlineFile)) {
                    console.log(`第 ${chapterIndex} 章大纲已存在，自动跳过`);
                    // 加载已存在的大纲
                    const data = JSON.parse(fs.readFileSync(outlineFile, 'utf-8'));
                    outlines.push({
                        index: chapterIndex,
                        content: data.content
                    });
                    continue;
                }
                
                // 加载前面的大纲（如果有）
                const previousOutlines = this._loadPreviousOutlines(projectName, chapterIndex);
                
                // 生成单章大纲
                const outline = await this._generateSingleOutline(
                    projectName,
                    chapterIndex,
                    storyIdea,
                    categoryId,
                    previousOutlines,
                    options
                );

                outlines.push(outline);

                // 保存单章大纲
                this._saveSingleOutline(projectName, outline);
            }

            return outlines;
        } catch (error) {
            console.error('生成大纲失败:', error);
            throw error;
        }
    }

    /**
     * 生成单章大纲
     */
    async _generateSingleOutline(projectName, chapterIndex, storyIdea, categoryId, previousOutlines, options) {
        // 加载默认设定
        const TemplateLoader = require('./template-loader');
        const characterState = TemplateLoader.getDefaultCharacterState(categoryId);
        const worldBible = TemplateLoader.getDefaultWorldBible(categoryId);

        // 使用模板构建系统提示词
        const systemPrompt = this.promptTemplateLoader.getOutlineSystemRole(categoryId);

        // 使用模板构建用户请求
        const userContent = this.promptTemplateLoader.buildOutlineGenerationRequest(
            chapterIndex,
            storyIdea,
            categoryId,
            characterState,
            worldBible,
            previousOutlines
        );

        // 调用LLM生成大纲
        const messages = [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent }
        ];

        const response = await this.llmManager.callLLM(messages, {
            temperature: options.temperature || 0.8
        });

        return {
            index: chapterIndex,
            content: response.trim()
        };
    }


    /**
     * 加载前面的大纲（最多3章）
     */
    _loadPreviousOutlines(projectName, currentChapter) {
        const outlines = [];
        const outlinesDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'storylines');

        if (!fs.existsSync(outlinesDir)) {
            return outlines;
        }

        // 加载前面最多3章的大纲
        const startChapter = Math.max(1, currentChapter - 3);
        for (let i = startChapter; i < currentChapter; i++) {
            const filePath = path.join(outlinesDir, `第${i}章大纲.json`);
            if (fs.existsSync(filePath)) {
                const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
                outlines.push({
                    index: i,
                    content: data.content
                });
            }
        }

        return outlines;
    }

    /**
     * 保存单章大纲到文件（JSON格式）
     */
    _saveSingleOutline(projectName, outline) {
        const outlinesDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'storylines');
        
        if (!fs.existsSync(outlinesDir)) {
            fs.mkdirSync(outlinesDir, { recursive: true });
        }

        const filePath = path.join(outlinesDir, `第${outline.index}章大纲.json`);
        
        // 获取中国时区时间
        const getChinaTime = () => {
            return new Date().toLocaleString('zh-CN', { 
                timeZone: 'Asia/Shanghai',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
            }).replace(/\//g, '-').replace(/\s/g, ' ');
        };
        
        const data = {
            chapter: outline.index,
            content: outline.content,
            createdAt: getChinaTime()
        };
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    }

    /**
     * 检查项目是否有大纲
     */
    hasOutlines(projectName) {
        const outlinesDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'storylines');
        
        if (!fs.existsSync(outlinesDir)) {
            return false;
        }

        const files = fs.readdirSync(outlinesDir);
        return files.filter(f => f.endsWith('.json') && f.includes('大纲')).length > 0;
    }

    /**
     * 获取项目的大纲数量
     */
    getOutlineCount(projectName) {
        const outlinesDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'storylines');
        
        if (!fs.existsSync(outlinesDir)) {
            return 0;
        }

        const files = fs.readdirSync(outlinesDir);
        return files.filter(f => f.endsWith('.json') && f.includes('大纲')).length;
    }

    /**
     * 获取项目大纲的最大章节号
     */
    getMaxOutlineChapter(projectName) {
        const outlinesDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'storylines');
        
        if (!fs.existsSync(outlinesDir)) {
            return 0;
        }

        const files = fs.readdirSync(outlinesDir);
        const outlineFiles = files.filter(f => f.endsWith('.json') && f.includes('大纲'));
        
        if (outlineFiles.length === 0) {
            return 0;
        }

        // 提取所有章节号
        const chapters = outlineFiles.map(f => {
            const match = f.match(/第(\d+)章/);
            return match ? parseInt(match[1]) : 0;
        });

        return Math.max(...chapters);
    }
}

module.exports = OutlineGenerator;

