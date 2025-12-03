(function() {
    const OutlineGenerator = require('../utils/outline-generator');
    const NovelManager = require('../utils/novel-manager');
    const StoryIdeaManager = require('../utils/story-idea-manager');
    const AppState = require('../utils/app-state');
    
    const generator = new OutlineGenerator();
    const novelManager = new NovelManager();
    const storyIdeaManager = new StoryIdeaManager();

    let isGenerating = false;

    const novelSelect = document.getElementById('outline-novel-select');
    const chapterCountInput = document.getElementById('outline-chapter-count');
    const currentCountInput = document.getElementById('outline-current-count');
    const storyIdeaTextarea = document.getElementById('outline-story-idea');
    const btnGenerate = document.getElementById('btn-generate-outline');
    const btnRefreshList = document.getElementById('btn-refresh-outline-list');
    const progressContainer = document.getElementById('outline-progress-container');
    const progressBar = document.getElementById('outline-progress-bar');
    const progressText = document.getElementById('outline-progress-text');
    const outlineListContainer = document.getElementById('outline-list-container');
    const outlineFilesList = document.getElementById('outline-files-list');
    const outlineContentDisplay = document.getElementById('outline-content-display');
    const outlineContentTitle = document.getElementById('outline-content-title');

    function loadProjectList() {
        const projects = novelManager.listProjects();
        novelSelect.innerHTML = '<option value="">选择项目...</option>';
        
        projects.forEach(project => {
            const option = document.createElement('option');
            option.value = project;
            option.textContent = project;
            novelSelect.appendChild(option);
        });

        // 恢复全局状态的选择
        const savedNovel = AppState.getNovel();
        if (savedNovel && novelSelect.querySelector(`option[value="${savedNovel}"]`)) {
            novelSelect.value = savedNovel;
            updateOutlineCount();
            loadStoryIdea();  // 加载故事创意
        }
    }

    function updateOutlineCount() {
        const projectName = novelSelect.value;
        if (!projectName) {
            currentCountInput.value = '0';
            return;
        }

        const count = generator.getOutlineCount(projectName);
        currentCountInput.value = `${count} 章`;
    }

    function loadStoryIdea() {
        const projectName = novelSelect.value;
        // console.log('[大纲生成] 加载故事创意，项目:', projectName);
        
        if (!projectName) {
            storyIdeaTextarea.value = '';
            return;
        }

        const storyIdea = storyIdeaManager.loadStoryIdea(projectName);
        if (storyIdea) {
            // console.log('[大纲生成] 成功加载故事创意，长度:', storyIdea.length);
            storyIdeaTextarea.value = storyIdea;
        } else {
            // console.log('[大纲生成] 未找到故事创意');
            storyIdeaTextarea.value = '';
        }
    }


    function updateProgress(current, total) {
        const percentage = total > 0 ? (current / total) * 100 : 0;
        progressBar.style.width = `${percentage}%`;
        progressText.textContent = `进度: ${current}/${total} (${percentage.toFixed(1)}%)`;
    }

    function loadOutlineList(projectName) {
        const fs = require('fs');
        const path = require('path');
        
        const outlinesDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'storylines');
        
        if (!fs.existsSync(outlinesDir)) {
            window.Modal.alert('该项目还没有生成大纲！', '提示');
            return;
        }
        
        const files = fs.readdirSync(outlinesDir)
            .filter(file => file.endsWith('.json') && file.includes('大纲'))
            .sort((a, b) => {
                // 从"第X章大纲.json"提取章节号
                const numA = parseInt(a.match(/第(\d+)章/)[1]);
                const numB = parseInt(b.match(/第(\d+)章/)[1]);
                return numA - numB;
            });
        
        if (files.length === 0) {
            window.Modal.alert('该项目还没有生成大纲！', '提示');
            return;
        }
        
        // 显示列表容器
        outlineListContainer.style.display = 'block';
        
        // 清空列表
        outlineFilesList.innerHTML = '';
        
        // 添加文件列表
        files.forEach(file => {
            const fileItem = document.createElement('div');
            fileItem.className = 'outline-file-item';
            fileItem.style.cssText = 'padding: 10px; margin-bottom: 5px; background: #fff; border-radius: 6px; cursor: pointer; transition: all 0.2s; border: 2px solid transparent;';
            // 显示时不显示.json后缀
            fileItem.textContent = file.replace('.json', '');
            
            fileItem.addEventListener('mouseover', () => {
                fileItem.style.background = '#edf2f7';
            });
            fileItem.addEventListener('mouseout', () => {
                if (!fileItem.classList.contains('active')) {
                    fileItem.style.background = '#fff';
                }
            });
            
            fileItem.addEventListener('click', () => {
                // 移除其他项的active状态
                document.querySelectorAll('.outline-file-item').forEach(item => {
                    item.classList.remove('active');
                    item.style.background = '#fff';
                    item.style.borderColor = 'transparent';
                });
                
                // 添加active状态
                fileItem.classList.add('active');
                fileItem.style.background = '#e6f2ff';
                fileItem.style.borderColor = '#667eea';
                
                // 加载内容
                loadOutlineContent(projectName, file);
            });
            
            outlineFilesList.appendChild(fileItem);
        });
        
        // 默认选中第一个
        if (files.length > 0) {
            const firstItem = outlineFilesList.firstChild;
            firstItem.click();
        }
    }

    function loadOutlineContent(projectName, filename) {
        const fs = require('fs');
        const path = require('path');
        
        const filePath = path.join(process.cwd(), 'userdata', 'projects', projectName, 'storylines', filename);
        
        try {
            const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            // 显示时不显示.json后缀
            outlineContentTitle.textContent = filename.replace('.json', '');
            outlineContentDisplay.textContent = data.content;
        } catch (error) {
            outlineContentTitle.textContent = '加载失败';
            outlineContentDisplay.textContent = '无法读取大纲内容：' + error.message;
        }
    }

    loadProjectList();

    // 监听项目列表更新和小说选择变化
    AppState.subscribe((type, value) => {
        if (type === 'projectListUpdated') {
            const currentValue = novelSelect.value;
            loadProjectList();
            if (value && novelSelect.querySelector(`option[value="${value}"]`)) {
                novelSelect.value = value;
            } else if (currentValue) {
                novelSelect.value = currentValue;
            }
            updateOutlineCount();
            loadStoryIdea();  // 加载故事创意
        } else if (type === 'novel') {
            if (value && novelSelect.querySelector(`option[value="${value}"]`)) {
                novelSelect.value = value;
                updateOutlineCount();
                loadStoryIdea();  // 加载故事创意
            }
        }
    });

    novelSelect.addEventListener('change', () => {
        const projectName = novelSelect.value;
        AppState.setNovel(projectName);
        updateOutlineCount();
        loadStoryIdea();
    });

    btnRefreshList.addEventListener('click', () => {
        const projectName = novelSelect.value;
        if (!projectName) {
            window.Modal.alert('请先选择一个项目！', '提示');
            return;
        }
        
        loadOutlineList(projectName);
    });

    btnGenerate.addEventListener('click', async () => {
        if (isGenerating) {
            await window.Modal.alert('正在生成大纲，请稍候...', '提示');
            return;
        }

        const projectName = novelSelect.value;
        if (!projectName) {
            await window.Modal.alert('请先选择一个项目！', '提示');
            return;
        }

        const storyIdea = storyIdeaTextarea.value.trim();
        if (!storyIdea) {
            await window.Modal.alert('请输入故事创意/主题！', '提示');
            return;
        }

        // 自动获取下一章节号（从已有大纲的最大章节+1开始）
        const maxChapter = generator.getMaxOutlineChapter(projectName);
        const startChapter = maxChapter + 1;
        
        const chapterCount = parseInt(chapterCountInput.value);

        if (isNaN(chapterCount) || chapterCount < 1 || chapterCount > 100) {
            await window.Modal.alert('生成数量必须在1-100之间！', '提示');
            return;
        }

        // 限制一次只能生成一章
        if (chapterCount > 1) {
            await window.Modal.alert('由于Token限制，一次只能生成一章大纲！\n\n生成完成后可以继续生成下一章。', '提示');
            return;
        }
        
        // 使用小说生成的日志容器
        const logContainer = document.getElementById('gen-log');
        function addLog(message, type = 'info') {
            const timestamp = new Date().toLocaleTimeString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
            const logEntry = document.createElement('div');
            logEntry.className = `log-entry log-${type}`;
            logEntry.textContent = `[${timestamp}] ${message}`;
            logContainer.appendChild(logEntry);
            logContainer.scrollTop = logContainer.scrollHeight;
        }
        
        addLog(`当前已有 ${maxChapter} 章大纲，将从第 ${startChapter} 章开始生成 ${chapterCount} 章`, 'info');

        // 检查LLM配置
        const LLMManager = require('../utils/llm-manager');
        const llmManager = new LLMManager();
        const currentProvider = llmManager.getCurrentProvider();
        
        if (!currentProvider) {
            await window.Modal.alert('未配置LLM提供商！\n\n请先到"LLM配置"页面配置并启用一个LLM提供商。', '提示');
            return;
        }

        if (!currentProvider.enabled) {
            await window.Modal.alert('当前LLM提供商未启用！\n\n请到"LLM配置"页面启用LLM提供商。', '提示');
            return;
        }

        // 检查Ollama配置
        if (currentProvider.type === 'ollama') {
            if (!currentProvider.model || currentProvider.model.trim() === '') {
                await window.Modal.alert('Ollama模型未配置！\n\n请到"LLM配置"页面选择Ollama模型。', '提示');
                return;
            }
        }

        // 检查OpenAI兼容配置
        if (currentProvider.type === 'openai') {
            if (!currentProvider.apiKey || currentProvider.apiKey.trim() === '') {
                await window.Modal.alert(`${currentProvider.name} API Key未配置！\n\n请到"LLM配置"页面填写API Key。`, '提示');
                return;
            }
        }

        // 检查项目配置
        const PromptManager = require('../utils/prompt-manager');
        const promptManager = new PromptManager();
        const prompts = promptManager.loadPrompts(projectName);

        if (!prompts || !prompts.authorRole || !prompts.creationRules) {
            await window.Modal.alert(`项目《${projectName}》还没有配置提示词！\n\n请先到"提示词管理"页面为该项目配置提示词。`, '提示');
            return;
        }

        const confirmed = await window.Modal.confirm(
            `确认为项目《${projectName}》生成大纲？\n\n起始章节：第${startChapter}章\n生成数量：${chapterCount}章\n\n生成过程可能需要几分钟，请耐心等待。`,
            '确认生成'
        );

        if (!confirmed) {
            return;
        }

        isGenerating = true;
        btnGenerate.disabled = true;
        progressContainer.style.display = 'block';
        logContainer.innerHTML = '';  // 清空日志

        try {
            // 保存故事创意
            storyIdeaManager.saveStoryIdea(projectName, storyIdea);
            addLog('已保存故事创意', 'success');

            addLog(`开始为项目《${projectName}》生成大纲...`, 'info');
            addLog(`起始章节：第${startChapter}章，生成数量：${chapterCount}章`, 'info');

            updateProgress(0.1, 1);
            progressText.textContent = '准备中...';

            updateProgress(0.2, 1);
            progressText.textContent = '加载项目配置...';

            updateProgress(0.3, 1);
            progressText.textContent = '调用AI生成大纲...';

            const outlines = await generator.generateOutlines(
                projectName,
                startChapter,
                chapterCount,
                storyIdea,
                { temperature: 0.8 }
            );

            updateProgress(0.9, 1);
            progressText.textContent = '保存大纲文件...';

            addLog(`✅ 成功生成${outlines.length}章大纲！`, 'success');
            outlines.forEach(outline => {
                addLog(`第${outline.index}章大纲已生成`, 'success');
            });

            updateProgress(1, 1);
            progressText.textContent = '生成完成！';

            updateOutlineCount();

            await window.Modal.alert(
                `成功生成${outlines.length}章大纲！\n\n大纲已保存到 storylines 目录，您可以：\n1. 查看并修改大纲内容\n2. 直接开始生成小说内容`,
                '生成成功'
            );

        } catch (error) {
            addLog(`❌ 生成失败: ${error.message}`, 'error');
            await window.Modal.alert(`生成大纲失败：\n\n${error.message}`, '错误');
        } finally{
            isGenerating = false;
            btnGenerate.disabled = false;
            progressContainer.style.display = 'none';
        }
    });
})();

