const fs = require('fs');
const path = require('path');
const LLMManager = require('./llm-manager');
const PromptManager = require('./prompt-manager');
const TemplateLoader = require('./template-loader');
const PromptTemplateLoader = require('./prompt-template-loader');

class NovelGenerator {
    constructor() {
        this.llmManager = new LLMManager();
        this.promptManager = new PromptManager();
        this.templateLoader = TemplateLoader;
        this.promptTemplateLoader = new PromptTemplateLoader();
        this.baseDir = path.join(process.cwd(), 'userdata', 'projects');
    }

    getProjectDir(projectName) {
        return path.join(this.baseDir, projectName);
    }

    async generateChapter(projectName, chapterIndex, options = {}) {
        try {
            const outline = this.loadChapterOutline(projectName, chapterIndex);
            if (!outline) {
                throw new Error(`找不到第${chapterIndex}章的故事线`);
            }

            let prompts;
            if (options.customPrompts && options.customPrompts.authorRole && options.customPrompts.creationRules) {
                prompts = {
                    authorRole: options.customPrompts.authorRole,
                    creationRules: options.customPrompts.creationRules
                };
            } else {
                prompts = this.promptManager.loadPrompts(projectName);
                if (!prompts || (!prompts.authorRole && !prompts.creationRules)) {
                    const template = this.templateLoader.getPromptTemplate('xuanhuan');
                    prompts = {
                        authorRole: template.author_role,
                        creationRules: template.creation_rules
                    };
                }
            }

            let stateUpdateGuide;
            if (prompts.stateUpdateGuide) {
                stateUpdateGuide = prompts.stateUpdateGuide;
            } else {
                const savedPrompts = this.promptManager.loadPrompts(projectName);
                if (savedPrompts && savedPrompts.stateUpdateGuide) {
                    stateUpdateGuide = savedPrompts.stateUpdateGuide;
                } else {
                    const template = this.templateLoader.getPromptTemplate('xuanhuan');
                    stateUpdateGuide = template.state_update_guide;
                }
            }

            // 获取去AI味规则
            const antiAIRules = this.templateLoader.getAntiAITasteRules();
            const systemPrompt = `${prompts.authorRole}\n\n${prompts.creationRules}${antiAIRules}`.trim();

            // 构建用户请求的选项
            const requestOptions = {
                chapterIndex: chapterIndex  // 传递章节号
            };

            if (options.useState) {
                const state = this.loadLatestState(projectName);
                if (state) {
                    requestOptions.state = state;
                } else if (chapterIndex === 1) {
                    requestOptions.isFirstChapter = true;
                }
            }

            if (options.useWorldBible) {
                const worldBible = this.loadWorldBible(projectName);
                if (worldBible) {
                    requestOptions.worldBible = worldBible;
                }
            }

            if (options.usePreviousChapters) {
                if (chapterIndex === 1) {
                    console.log('第一章无前面章节，自动跳过"使用前面章节"选项');
                } else {
                    const previousContent = this.loadPreviousChapters(
                        projectName,
                        chapterIndex,
                        options.previousChaptersCount || 1
                    );
                    if (previousContent) {
                        requestOptions.previousChapters = previousContent;
                    } else {
                        console.log(`第 ${chapterIndex} 章没有找到前面章节，自动跳过"使用前面章节"选项`);
                    }
                }
            }

            // 使用模板构建用户请求
            const userContent = this.promptTemplateLoader.buildNovelGenerationRequest(outline, requestOptions);

            const messages = [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userContent }
            ];

            const content = await this.llmManager.callLLM(messages, {
                temperature: options.temperature
            });

            this.saveChapter(projectName, chapterIndex, content);

            return {
                success: true,
                content: content,
                wordCount: content.length,
                chapterIndex: chapterIndex
            };
        } catch (error) {
            console.error('生成章节失败:', error);
            throw error;
        }
    }

    async expandChapter(projectName, chapterIndex, currentContent, targetAdditionalWords) {
        try {
            const prompts = this.promptManager.loadPrompts(projectName);
            if (!prompts) {
                throw new Error('未找到项目提示词配置');
            }

            // 使用模板加载器构建扩写提示词
            const systemPrompt = this.promptTemplateLoader.buildExpansionSystemPrompt(prompts.authorRole);
            const userPrompt = this.promptTemplateLoader.buildExpansionUserRequest(currentContent, targetAdditionalWords);

            const messages = [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ];

            const expandedContent = await this.llmManager.callLLM(messages, {
                temperature: 0.7
            });

            // 保存扩写后的内容
            this.saveChapter(projectName, chapterIndex, expandedContent);

            return {
                success: true,
                content: expandedContent,
                wordCount: expandedContent.length,
                chapterIndex: chapterIndex
            };
        } catch (error) {
            console.error('扩写章节失败:', error);
            throw error;
        }
    }

    loadChapterOutline(projectName, chapterIndex) {
        try {
            const outlinePath = path.join(this.getProjectDir(projectName), 'storylines', `第${chapterIndex}章大纲.json`);
            if (fs.existsSync(outlinePath)) {
                const data = JSON.parse(fs.readFileSync(outlinePath, 'utf-8'));
                return data.content;
            }
            return null;
        } catch (error) {
            console.error('加载故事线失败:', error);
            return null;
        }
    }

    saveChapter(projectName, chapterIndex, content) {
        try {
            const chaptersDir = path.join(this.getProjectDir(projectName), 'chapters');
            if (!fs.existsSync(chaptersDir)) {
                fs.mkdirSync(chaptersDir, { recursive: true });
            }

            const chapterPath = path.join(chaptersDir, `${projectName}第${chapterIndex}章.txt`);
            fs.writeFileSync(chapterPath, content, 'utf-8');
            
            // 保存进度到JSON
            this.saveProgress(projectName, chapterIndex, content.length);
            
            return true;
        } catch (error) {
            console.error('保存章节失败:', error);
            return false;
        }
    }

    loadPreviousChapters(projectName, currentChapterIndex, count) {
        try {
            // 如果是第一章，直接返回null
            if (currentChapterIndex <= 1) {
                return null;
            }

            const contents = [];
            const startIndex = Math.max(1, currentChapterIndex - count);
            const chaptersDir = path.join(this.getProjectDir(projectName), 'chapters');

            // 检查章节目录是否存在
            if (!fs.existsSync(chaptersDir)) {
                console.log('章节目录不存在，无前面章节可用');
                return null;
            }

            for (let i = startIndex; i < currentChapterIndex; i++) {
                const chapterPath = path.join(chaptersDir, `${projectName}第${i}章.txt`);

                if (fs.existsSync(chapterPath)) {
                    const content = fs.readFileSync(chapterPath, 'utf-8');
                    contents.push(`【第${i}章内容】\n${content}`);
                }
            }

            // 如果没有找到任何章节，返回null
            if (contents.length === 0) {
                console.log(`第 ${currentChapterIndex} 章之前没有找到任何已生成的章节`);
                return null;
            }

            return contents.join('\n\n');
        } catch (error) {
            console.error('加载前面章节失败:', error);
            return null;
        }
    }

    loadLatestState(projectName) {
        try {
            const dataDir = path.join(this.getProjectDir(projectName), 'data');
            if (!fs.existsSync(dataDir)) {
                return null;
            }

            const files = fs.readdirSync(dataDir);
            const stateFiles = files.filter(f => f.startsWith('chapter_') && f.endsWith('_state.json'));

            if (stateFiles.length === 0) return null;

            stateFiles.sort((a, b) => {
                const aNum = parseInt(a.match(/chapter_(\d+)_/)[1]);
                const bNum = parseInt(b.match(/chapter_(\d+)_/)[1]);
                return bNum - aNum;
            });

            const latestFile = path.join(dataDir, stateFiles[0]);
            return JSON.parse(fs.readFileSync(latestFile, 'utf-8'));
        } catch (error) {
            console.error('加载状态失败:', error);
            return null;
        }
    }

    loadWorldBible(projectName) {
        try {
            const dataDir = path.join(this.getProjectDir(projectName), 'data');
            if (!fs.existsSync(dataDir)) {
                return null;
            }

            const files = fs.readdirSync(dataDir);
            const worldFiles = files.filter(f => f.startsWith('world_bible_') && f.endsWith('.json'));

            if (worldFiles.length === 0) return null;

            worldFiles.sort((a, b) => {
                const aNum = parseInt(a.match(/world_bible_(\d+)/)[1]);
                const bNum = parseInt(b.match(/world_bible_(\d+)/)[1]);
                return bNum - aNum;
            });

            const latestFile = path.join(dataDir, worldFiles[0]);
            return JSON.parse(fs.readFileSync(latestFile, 'utf-8'));
        } catch (error) {
            console.error('加载世界设定失败:', error);
            return null;
        }
    }

    async generateStateSuggestion(projectName, chapterIndex, chapterContent) {
        try {
            let currentState = this.loadLatestState(projectName);
            
            // 如果没有找到状态文件，加载默认状态模板
            if (!currentState) {
                const prompts = this.promptManager.loadPrompts(projectName);
                const categoryId = prompts && prompts.category ? prompts.category : 'xuanhuan';
                currentState = this.templateLoader.getDefaultCharacterState(categoryId);
                
                if (!currentState) {
                    throw new Error('无法加载默认状态模板，请先在设定管理中配置角色状态');
                }
            }

            const prompts = this.promptManager.loadPrompts(projectName);
            let updateGuide;
            if (prompts && prompts.stateUpdateGuide) {
                updateGuide = prompts.stateUpdateGuide;
            } else {
                const categoryId = prompts && prompts.category ? prompts.category : 'xuanhuan';
                const template = this.templateLoader.getPromptTemplate(categoryId);
                updateGuide = template.state_update_guide;
            }

            const systemPrompt = updateGuide;

            // 使用模板构建用户请求
            const userContent = this.promptTemplateLoader.buildStateUpdateRequest(currentState, chapterContent);

            const messages = [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userContent }
            ];

            const response = await this.llmManager.callLLM(messages);

            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const suggestedState = JSON.parse(jsonMatch[0]);
                suggestedState.chapter_index = chapterIndex;
                return suggestedState;
            }

            throw new Error('AI未返回有效的JSON格式');
        } catch (error) {
            console.error('生成状态建议失败:', error);
            throw error;
        }
    }

    async generateWorldBibleSuggestion(projectName, chapterIndex, chapterContent) {
        try {
            let currentWorld = this.loadWorldBible(projectName);
            
            // 如果没有找到世界设定，加载默认模板
            if (!currentWorld) {
                const prompts = this.promptManager.loadPrompts(projectName);
                const categoryId = prompts && prompts.category ? prompts.category : 'xuanhuan';
                currentWorld = this.templateLoader.getDefaultWorldBible(categoryId);
                
                if (!currentWorld) {
                    throw new Error('无法加载默认世界设定模板');
                }
            }

            // 使用模板加载器构建提示词
            const systemPrompt = this.promptTemplateLoader.buildWorldBibleUpdateSystemPrompt();
            const userContent = this.promptTemplateLoader.buildWorldBibleUpdateRequest(currentWorld, chapterContent);

            const messages = [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userContent }
            ];

            const response = await this.llmManager.callLLM(messages);

            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const suggestedWorld = JSON.parse(jsonMatch[0]);
                return suggestedWorld;
            }

            throw new Error('AI未返回有效的JSON格式');
        } catch (error) {
            console.error('生成世界设定建议失败:', error);
            throw error;
        }
    }

    getProjectProgress(projectName) {
        try {
            // 优先从进度JSON文件读取
            const progressFile = path.join(this.getProjectDir(projectName), 'configs', 'progress.json');
            if (fs.existsSync(progressFile)) {
                const data = JSON.parse(fs.readFileSync(progressFile, 'utf-8'));
                return data;
            }
            
            // 如果没有进度文件，扫描章节目录
            const chaptersDir = path.join(this.getProjectDir(projectName), 'chapters');
            if (!fs.existsSync(chaptersDir)) {
                return { maxChapter: 0, totalChapters: 0, chapters: {} };
            }

            const files = fs.readdirSync(chaptersDir);
            // 匹配格式：小说名第X章.txt
            const chapterFiles = files.filter(f => f.endsWith('.txt') && f.includes('第') && f.includes('章'));

            if (chapterFiles.length === 0) {
                return { maxChapter: 0, totalChapters: 0, chapters: {} };
            }

            const chapterNumbers = chapterFiles.map(f => {
                const match = f.match(/第(\d+)章/);
                return match ? parseInt(match[1]) : 0;
            }).filter(n => n > 0);

            return {
                maxChapter: Math.max(...chapterNumbers),
                totalChapters: chapterFiles.length,
                chapterList: chapterNumbers.sort((a, b) => a - b),
                chapters: {}
            };
        } catch (error) {
            console.error('获取进度失败:', error);
            return { maxChapter: 0, totalChapters: 0, chapters: {} };
        }
    }

    saveProgress(projectName, chapterIndex, wordCount) {
        try {
            const configsDir = path.join(this.getProjectDir(projectName), 'configs');
            if (!fs.existsSync(configsDir)) {
                fs.mkdirSync(configsDir, { recursive: true });
            }

            const progressFile = path.join(configsDir, 'progress.json');
            
            // 读取现有进度
            let progress = { maxChapter: 0, totalChapters: 0, chapters: {}, updatedAt: null };
            if (fs.existsSync(progressFile)) {
                progress = JSON.parse(fs.readFileSync(progressFile, 'utf-8'));
            }

            // 更新进度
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

            progress.chapters[chapterIndex] = {
                wordCount: wordCount,
                generatedAt: getChinaTime()
            };
            
            const chapterNumbers = Object.keys(progress.chapters).map(k => parseInt(k));
            progress.maxChapter = Math.max(...chapterNumbers);
            progress.totalChapters = chapterNumbers.length;
            progress.chapterList = chapterNumbers.sort((a, b) => a - b);
            progress.updatedAt = getChinaTime();

            fs.writeFileSync(progressFile, JSON.stringify(progress, null, 2), 'utf-8');
            return true;
        } catch (error) {
            console.error('保存进度失败:', error);
            return false;
        }
    }
}

module.exports = NovelGenerator;
