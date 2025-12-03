(function() {
    const fs = require('fs');
    const path = require('path');
    const NovelManager = require('../utils/novel-manager');
    const TemplateLoader = require('../utils/template-loader');
    const NovelGenerator = require('../utils/novel-generator');
    const PromptManager = require('../utils/prompt-manager');
    const AppState = require('../utils/app-state');
    
    const novelManager = new NovelManager();
    const templateLoader = TemplateLoader;
    const generator = new NovelGenerator();
    const promptManager = new PromptManager();

    const novelSelect = document.getElementById('settings-novel-select');
    const characterTextarea = document.getElementById('settings-character');
    const worldTextarea = document.getElementById('settings-world');
    const chapterIndexInput = document.getElementById('suggest-chapter-index');
    const categoryDisplay = document.getElementById('current-category-display');

    function getCategoryFromPrompts(projectName) {
        const prompts = promptManager.loadPrompts(projectName);
        if (prompts && prompts.category) {
            return prompts.category;
        }
        return 'xuanhuan';
    }

    function loadProjectList() {
        const projects = novelManager.listProjects();
        novelSelect.innerHTML = '<option value="">默认设定</option>';
        
        projects.forEach(project => {
            const option = document.createElement('option');
            option.value = project;
            option.textContent = project;
            novelSelect.appendChild(option);
        });

        // 加载完项目列表后，尝试恢复全局状态的选择
        const savedNovel = AppState.getNovel();
        if (savedNovel && novelSelect.querySelector(`option[value="${savedNovel}"]`)) {
            novelSelect.value = savedNovel;
            loadSettingsForSelectedProject();
        }
    }

    function loadDefaultSettings(categoryId = 'xuanhuan') {
        const characterState = templateLoader.getDefaultCharacterState(categoryId);
        const worldBible = templateLoader.getDefaultWorldBible(categoryId);
        
        if (characterState) {
            characterTextarea.value = JSON.stringify(characterState, null, 2);
        }
        
        if (worldBible) {
            worldTextarea.value = JSON.stringify(worldBible, null, 2);
        }
    }

    function loadLatestState(projectName) {
        try {
            const dataDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'data');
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

    function loadLatestWorldBible(projectName) {
        try {
            const dataDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'data');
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

    loadProjectList();
    loadDefaultSettings();

    // 监听全局状态变化
    AppState.subscribe((type, value) => {
        if (type === 'category') {
            updateCategoryDisplay(value);
            // 如果当前没有选择项目，则自动加载该分类的默认设定
            if (!novelSelect.value) {
                loadDefaultSettings(value);
            }
        } else if (type === 'projectListUpdated') {
            // 项目列表更新，重新加载下拉框
            const currentValue = novelSelect.value;
            loadProjectList();
            // 如果新创建的项目是当前值，保持选中
            if (value && novelSelect.querySelector(`option[value="${value}"]`)) {
                novelSelect.value = value;
            } else if (currentValue) {
                novelSelect.value = currentValue;
            }
        } else if (type === 'novel') {
            // 其他页面选择了小说，同步到当前页面
            if (value && novelSelect.querySelector(`option[value="${value}"]`)) {
                novelSelect.value = value;
                loadSettingsForSelectedProject();
            }
        }
    });

    // 初始化显示当前分类
    function updateCategoryDisplay(categoryId) {
        if (!categoryId) {
            categoryDisplay.textContent = '未选择';
            categoryDisplay.style.color = '#999';
            return;
        }
        
        const categories = templateLoader.getAllPromptCategories();
        const category = categories.find(c => c.id === categoryId);
        if (category) {
            categoryDisplay.textContent = category.name;
            categoryDisplay.style.color = '#1976d2';
            categoryDisplay.style.fontWeight = 'bold';
        }
    }

    // 初始化时读取当前分类
    const currentCategory = AppState.getCategory();
    updateCategoryDisplay(currentCategory);
    if (currentCategory) {
        loadDefaultSettings(currentCategory);
    }

    // novelSelect 的初始化已在 loadProjectList() 中完成

    novelSelect.addEventListener('change', () => {
        const projectName = novelSelect.value;
        AppState.setNovel(projectName); // 同步到全局状态
        loadSettingsForSelectedProject();
    });

    function loadSettingsForSelectedProject() {
        const projectName = novelSelect.value;
        if (!projectName) {
            // 没有选择项目时，使用全局状态的分类
            const currentCategory = AppState.getCategory() || 'xuanhuan';
            loadDefaultSettings(currentCategory);
        } else {
            const categoryId = getCategoryFromPrompts(projectName);
            const state = loadLatestState(projectName);
            const worldBible = loadLatestWorldBible(projectName);

            const defaultCharacter = templateLoader.getDefaultCharacterState(categoryId);
            const defaultWorld = templateLoader.getDefaultWorldBible(categoryId);

            characterTextarea.value = state ? JSON.stringify(state, null, 2) : JSON.stringify(defaultCharacter, null, 2);
            worldTextarea.value = worldBible ? JSON.stringify(worldBible, null, 2) : JSON.stringify(defaultWorld, null, 2);
            
            // 更新分类显示
            updateCategoryDisplay(categoryId);
        }
    }

    document.getElementById('btn-load-settings').addEventListener('click', async () => {
        const projectName = novelSelect.value;
        if (!projectName) {
            await Modal.alert('当前显示的是默认设定', '提示');
            return;
        }

        try {
            // 重新加载设定
            loadSettingsForSelectedProject();
            
            // 检查是否有已保存的设定
            const state = loadLatestState(projectName);
            const worldBible = loadLatestWorldBible(projectName);

            if (state || worldBible) {
                await Modal.alert(`已刷新项目《${projectName}》的设定`, '刷新成功');
            } else {
                await Modal.alert(`项目《${projectName}》暂无已保存的设定，当前显示的是该分类的默认设定模板`, '提示');
            }
        } catch (error) {
            await Modal.alert(`刷新失败: ${error.message}`, '错误');
        }
    });

    document.getElementById('btn-save-character').addEventListener('click', async () => {
        let projectName = novelSelect.value;
        
        if (!projectName) {
            projectName = await Modal.prompt('请输入项目名称（用于保存角色状态）', '', '保存角色状态');
            if (!projectName) {
                return;
            }

            novelManager.createProject(projectName);
            
            const option = document.createElement('option');
            option.value = projectName;
            option.textContent = projectName;
            novelSelect.appendChild(option);
            novelSelect.value = projectName;
        }

        try {
            const content = characterTextarea.value.trim();
            if (!content) {
                await Modal.alert('角色状态内容不能为空', '提示');
                return;
            }

            const stateData = JSON.parse(content);
            const chapterIndex = stateData.chapter_index || 1;

            const dataDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'data');
            if (!fs.existsSync(dataDir)) {
                fs.mkdirSync(dataDir, { recursive: true });
            }

            const filename = `chapter_${String(chapterIndex).padStart(3, '0')}_state.json`;
            const filePath = path.join(dataDir, filename);

            fs.writeFileSync(filePath, JSON.stringify(stateData, null, 2), 'utf-8');
            
            // 通知其他组件设定已更新
            AppState.notify('settingsUpdated', { projectName, type: 'character' });
            
            await Modal.alert(`角色状态已保存到项目《${projectName}》`, '保存成功');
        } catch (error) {
            if (error instanceof SyntaxError) {
                await Modal.alert('JSON格式错误，请检查语法', '错误');
            } else {
                await Modal.alert(`保存失败: ${error.message}`, '错误');
            }
        }
    });

    document.getElementById('btn-save-world').addEventListener('click', async () => {
        let projectName = novelSelect.value;
        
        if (!projectName) {
            projectName = await Modal.prompt('请输入项目名称（用于保存世界设定）', '', '保存世界设定');
            if (!projectName) {
                return;
            }

            novelManager.createProject(projectName);
            
            const option = document.createElement('option');
            option.value = projectName;
            option.textContent = projectName;
            novelSelect.appendChild(option);
            novelSelect.value = projectName;
        }

        try {
            const content = worldTextarea.value.trim();
            if (!content) {
                await Modal.alert('世界设定内容不能为空', '提示');
                return;
            }

            const worldData = JSON.parse(content);

            const dataDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'data');
            if (!fs.existsSync(dataDir)) {
                fs.mkdirSync(dataDir, { recursive: true });
            }

            const files = fs.readdirSync(dataDir);
            const worldFiles = files.filter(f => f.startsWith('world_bible_') && f.endsWith('.json'));

            let version = 0;
            if (worldFiles.length > 0) {
                const versions = worldFiles.map(f => {
                    const match = f.match(/world_bible_(\d+)/);
                    return match ? parseInt(match[1]) : 0;
                });
                version = Math.max(...versions) + 1;
            }

            const filename = `world_bible_${String(version).padStart(2, '0')}.json`;
            const filePath = path.join(dataDir, filename);

            fs.writeFileSync(filePath, JSON.stringify(worldData, null, 2), 'utf-8');
            
            // 通知其他组件设定已更新
            AppState.notify('settingsUpdated', { projectName, type: 'world' });
            
            await Modal.alert(`世界设定已保存到项目《${projectName}》 (版本 ${version})`, '保存成功');
        } catch (error) {
            if (error instanceof SyntaxError) {
                await Modal.alert('JSON格式错误，请检查语法', '错误');
            } else {
                await Modal.alert(`保存失败: ${error.message}`, '错误');
            }
        }
    });

    document.getElementById('btn-generate-suggestion').addEventListener('click', async () => {
        const projectName = novelSelect.value;
        const chapterIndex = parseInt(chapterIndexInput.value);

        if (!projectName) {
            await Modal.alert('请先选择项目', '提示');
            return;
        }

        if (!chapterIndex || chapterIndex < 1) {
            await Modal.alert('请输入有效的章节编号', '提示');
            return;
        }

        try {
            const chaptersDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'chapters');
            const chapterFile = path.join(chaptersDir, `${projectName}第${chapterIndex}章.txt`);

            if (!fs.existsSync(chapterFile)) {
                await Modal.alert(`第 ${chapterIndex} 章不存在，请先生成该章节`, '提示');
                return;
            }

            const chapterContent = fs.readFileSync(chapterFile, 'utf-8');

            await Modal.alert('正在生成状态建议和世界设定，请稍候...', '处理中');

            // 生成角色状态建议
            const suggestedState = await generator.generateStateSuggestion(projectName, chapterIndex, chapterContent);
            characterTextarea.value = JSON.stringify(suggestedState, null, 2);

            // 生成世界设定建议
            const suggestedWorld = await generator.generateWorldBibleSuggestion(projectName, chapterIndex, chapterContent);
            worldTextarea.value = JSON.stringify(suggestedWorld, null, 2);

            await Modal.alert('AI已生成状态建议和世界设定，请检查并手动修改后保存', '生成成功');
        } catch (error) {
            await Modal.alert(`生成失败: ${error.message}`, '错误');
        }
    });
})();
