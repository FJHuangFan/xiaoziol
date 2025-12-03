(function() {
    const fs = require('fs');
    const path = require('path');
    const NovelGenerator = require('../utils/novel-generator');
    const NovelManager = require('../utils/novel-manager');
    const AppSettings = require('../utils/app-settings');
    const AppState = require('../utils/app-state');
    const generator = new NovelGenerator();
    const novelManager = new NovelManager();

    let isGenerating = false;
    let shouldStop = false;

    const novelSelect = document.getElementById('gen-novel-select');
    const chapterCountInput = document.getElementById('gen-chapter-count');
    const useStateCheckbox = document.getElementById('gen-use-state');
    const useWorldCheckbox = document.getElementById('gen-use-world');
    const usePreviousCheckbox = document.getElementById('gen-use-previous');
    const previousCountInput = document.getElementById('gen-previous-count');
    const stateUpdateModeRadios = document.getElementsByName('state-update-mode');
    const progressContainer = document.getElementById('gen-progress-container');
    const progressBar = document.getElementById('gen-progress-bar');
    const progressText = document.getElementById('gen-progress-text');
    const logContainer = document.getElementById('gen-log');
    const btnStart = document.getElementById('btn-start-generate');
    const btnStop = document.getElementById('btn-stop-generate');
    const progressInfo = document.getElementById('progress-info');

    function loadProjectList() {
        const projects = novelManager.listProjects();
        
        novelSelect.innerHTML = '<option value="">选择项目...</option>';
        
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
        }
    }

    function addLog(message, type = 'info') {
        const timestamp = new Date().toLocaleTimeString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
        const logEntry = document.createElement('div');
        logEntry.className = `log-entry log-${type}`;
        logEntry.textContent = `[${timestamp}] ${message}`;
        logContainer.appendChild(logEntry);
        logContainer.scrollTop = logContainer.scrollHeight;
    }

    function updateProgress(current, total) {
        const percentage = total > 0 ? (current / total) * 100 : 0;
        progressBar.style.width = `${percentage}%`;
        progressText.textContent = `进度: ${current}/${total} (${percentage.toFixed(1)}%)`;
    }

    function getSelectedStateUpdateMode() {
        for (const radio of stateUpdateModeRadios) {
            if (radio.checked) {
                return radio.value;
            }
        }
        return 'semi-auto';
    }

    function loadStateUpdateMode() {
        const savedMode = AppSettings.getStateUpdateMode();
        for (const radio of stateUpdateModeRadios) {
            if (radio.value === savedMode) {
                radio.checked = true;
                break;
            }
        }
    }

    async function handleStateUpdate(projectName, chapterIndex, chapterContent) {
        const mode = getSelectedStateUpdateMode();
        
        AppSettings.setStateUpdateMode(mode);
        
        if (mode === 'manual') {
            addLog(`状态更新模式为手动，跳过第 ${chapterIndex} 章状态更新`, 'info');
            return;
        }

        try {
            addLog(`正在生成第 ${chapterIndex} 章的状态更新建议...`, 'info');
            
            const suggestedState = await generator.generateStateSuggestion(projectName, chapterIndex, chapterContent);
            
            if (mode === 'auto') {
                const dataDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'data');
                if (!fs.existsSync(dataDir)) {
                    fs.mkdirSync(dataDir, { recursive: true });
                }
                
                const filename = `chapter_${String(chapterIndex).padStart(3, '0')}_state.json`;
                const filePath = path.join(dataDir, filename);
                
                fs.writeFileSync(filePath, JSON.stringify(suggestedState, null, 2), 'utf-8');
                addLog(`第 ${chapterIndex} 章状态已自动更新 → ${filename}`, 'success');
            } else if (mode === 'semi-auto') {
                const result = await Modal.stateReview(suggestedState, chapterIndex);
                
                if (result.action === 'accept') {
                    const dataDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'data');
                    if (!fs.existsSync(dataDir)) {
                        fs.mkdirSync(dataDir, { recursive: true });
                    }
                    
                    const filename = `chapter_${String(chapterIndex).padStart(3, '0')}_state.json`;
                    const filePath = path.join(dataDir, filename);
                    
                    fs.writeFileSync(filePath, JSON.stringify(result.state, null, 2), 'utf-8');
                    addLog(`第 ${chapterIndex} 章状态已更新 → ${filename}`, 'success');
                } else {
                    addLog(`跳过第 ${chapterIndex} 章状态更新`, 'info');
                }
            }
        } catch (error) {
            addLog(`状态更新失败: ${error.message}`, 'warning');
        }
    }

    loadProjectList(); // 会自动加载全局状态的选择
    loadStateUpdateMode();

    // 监听项目列表更新、小说选择变化和设定更新
    AppState.subscribe((type, value) => {
        if (type === 'projectListUpdated') {
            const currentValue = novelSelect.value;
            loadProjectList(); // 会自动加载全局状态的选择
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
            }
        } else if (type === 'settingsUpdated') {
            // 当设定更新时，提示用户（生成时会自动使用最新的JSON文件）
            const { projectName, type: settingType } = value;
            const settingName = settingType === 'character' ? '角色状态' : '世界设定';
            addLog(`项目《${projectName}》的${settingName}已更新，生成时将自动使用最新设定`, 'success');
        }
    });

    // 当前页面选择小说时，同步到全局状态
    novelSelect.addEventListener('change', () => {
        const projectName = novelSelect.value;
        AppState.setNovel(projectName);
    });

    document.getElementById('btn-detect-progress').addEventListener('click', async () => {
        const projectName = novelSelect.value;
        if (!projectName) {
            await Modal.alert('请选择项目', '提示');
            return;
        }

        try {
            const progress = generator.getProjectProgress(projectName);
            progressInfo.textContent = `已生成 ${progress.maxChapter} 章，下一章为第 ${progress.maxChapter + 1} 章`;
            addLog(`检测到项目《${projectName}》，当前已生成 ${progress.maxChapter} 章`, 'info');
        } catch (error) {
            await Modal.alert(`检测失败: ${error.message}`, '错误');
        }
    });

    document.getElementById('btn-start-generate').addEventListener('click', async () => {
        if (isGenerating) {
            addLog('生成已在进行中，请耐心等待...', 'warning');
            return;
        }

        const projectName = novelSelect.value;
        const chapterCount = parseInt(chapterCountInput.value);

        if (!projectName) {
            await Modal.alert('请先选择一个项目！\n\n如果没有项目，请先到"提示词管理"页面创建项目。', '提示');
            return;
        }

        if (!chapterCount || chapterCount < 1) {
            await Modal.alert('请输入有效的章节数量（至少1章）', '提示');
            return;
        }

        // 限制一次只能生成一章
        if (chapterCount > 1) {
            await Modal.alert('由于Token限制，一次只能生成一章小说！\n\n生成完成后可以继续生成下一章。', '提示');
            return;
        }

        // 检查项目是否有提示词配置
        const PromptManager = require('../utils/prompt-manager');
        const promptManager = new PromptManager();
        const prompts = promptManager.loadPrompts(projectName);
        
        if (!prompts || !prompts.authorRole || !prompts.creationRules) {
            await Modal.alert('项目《' + projectName + '》还没有配置提示词！\n\n请先到"提示词管理"页面为该项目配置提示词。', '提示');
            return;
        }

        // 检查是否有大纲文件
        const progress = generator.getProjectProgress(projectName);
        const startChapter = progress.maxChapter + 1;
        const outlinesDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'storylines');
        
        if (!fs.existsSync(outlinesDir) || fs.readdirSync(outlinesDir).length === 0) {
            await Modal.alert('项目《' + projectName + '》还没有章节大纲！\n\n请先在 storylines 目录下创建章节大纲文件（如 1.txt, 2.txt）。', '提示');
            return;
        }

        // 检查即将生成的章节是否有大纲（使用新的JSON格式）
        const firstOutline = path.join(outlinesDir, `第${startChapter}章大纲.json`);
        if (!fs.existsSync(firstOutline)) {
            await Modal.alert(`第 ${startChapter} 章的大纲文件不存在！\n\n请先生成大纲或在 storylines 目录下创建 第${startChapter}章大纲.json 文件。`, '提示');
            return;
        }

        try {
            isGenerating = true;
            shouldStop = false;
            btnStart.disabled = true;
            btnStop.disabled = false;

            progressContainer.style.display = 'block';
            updateProgress(0, chapterCount);

            addLog(`开始批量生成，从第 ${startChapter} 章开始，共生成 ${chapterCount} 章`, 'info');

            const chaptersDir = path.join(process.cwd(), 'userdata', 'projects', projectName, 'chapters');
            let generatedCount = 0;
            
            for (let i = 0; i < chapterCount; i++) {
                if (shouldStop) {
                    addLog('用户手动停止生成', 'warning');
                    break;
                }

                const chapterIndex = startChapter + i;
                
                // 检查大纲是否存在
                const outlineFile = path.join(outlinesDir, `第${chapterIndex}章大纲.json`);
                if (!fs.existsSync(outlineFile)) {
                    addLog(`第 ${chapterIndex} 章大纲不存在，停止生成`, 'warning');
                    break;
                }
                
                // 检查章节文件是否已存在
                const chapterFile = path.join(chaptersDir, `${projectName}第${chapterIndex}章.txt`);
                if (fs.existsSync(chapterFile)) {
                    addLog(`第 ${chapterIndex} 章已存在，自动跳过`, 'info');
                    generatedCount++;
                    updateProgress(generatedCount, chapterCount);
                    continue;
                }
                
                addLog(`正在生成第 ${chapterIndex} 章...`, 'info');
                updateProgress(0.1, 1);  // 10% - 开始生成
                progressText.textContent = `正在生成第 ${chapterIndex} 章 - 准备中...`;

                // 容错提示：第一章自动跳过"使用前面章节"
                if (chapterIndex === 1 && usePreviousCheckbox.checked) {
                    addLog('第一章无前面章节，已自动跳过"使用前面章节"选项', 'info');
                }

                try {
                    const options = {
                        useState: useStateCheckbox.checked,
                        useWorldBible: useWorldCheckbox.checked,
                        usePreviousChapters: usePreviousCheckbox.checked,
                        previousChaptersCount: parseInt(previousCountInput.value) || 1
                    };

                    updateProgress(0.2, 1);  // 20% - 加载配置
                    progressText.textContent = `正在生成第 ${chapterIndex} 章 - 加载配置...`;

                    updateProgress(0.3, 1);  // 30% - 调用AI
                    progressText.textContent = `正在生成第 ${chapterIndex} 章 - 调用AI生成中...`;

                    let result = await generator.generateChapter(projectName, chapterIndex, options);
                    
                    addLog(`第 ${chapterIndex} 章初次生成完成 (${result.wordCount} 字)`, 'success');
                    
                    // 检查字数，如果低于2500字需要扩写（目标2500-3000字之间）
                    const minWordCount = 2500;
                    const targetWordCount = 3000;
                    
                    if (result.wordCount < minWordCount) {
                        updateProgress(0.5, 1);  // 保持在50%
                        progressText.textContent = `正在扩写第 ${chapterIndex} 章...`;
                        addLog(`字数不足${minWordCount}字，正在扩写本章节细节...`, 'warning');
                        
                        try {
                            // 调用扩写功能（只扩写一次）
                            result = await generator.expandChapter(projectName, chapterIndex, result.content, targetWordCount - result.wordCount);
                            addLog(`扩写完成 (当前${result.wordCount}字)`, 'info');
                        } catch (expandError) {
                            addLog(`扩写失败: ${expandError.message}，使用当前内容`, 'warning');
                        }
                    }
                    
                    if (result.wordCount >= minWordCount) {
                        addLog(`✅ 第 ${chapterIndex} 章最终字数：${result.wordCount}字`, 'success');
                    } else {
                        addLog(`⚠️ 第 ${chapterIndex} 章字数：${result.wordCount}字（建议${minWordCount}-${targetWordCount}字）`, 'warning');
                    }
                    
                    updateProgress(0.8, 1);  // 80% - 保存文件
                    progressText.textContent = `正在生成第 ${chapterIndex} 章 - 保存文件...`;
                    
                    updateProgress(0.9, 1);  // 90% - 更新状态
                    progressText.textContent = `正在生成第 ${chapterIndex} 章 - 更新状态...`;

                    await handleStateUpdate(projectName, chapterIndex, result.content);
                    
                    generatedCount++;
                    updateProgress(1, 1);  // 100% - 完成
                    progressText.textContent = `第 ${chapterIndex} 章生成完成！`;
                } catch (error) {
                    addLog(`第 ${chapterIndex} 章生成失败: ${error.message}`, 'error');
                    break;
                }
            }

            addLog('批量生成完成！', 'success');
        } catch (error) {
            addLog(`生成失败: ${error.message}`, 'error');
        } finally {
            isGenerating = false;
            btnStart.disabled = false;
            btnStop.disabled = true;
        }
    });

    document.getElementById('btn-stop-generate').addEventListener('click', () => {
        if (isGenerating) {
            shouldStop = true;
            addLog('正在停止批量生成...', 'warning');
        }
    });
})();
