(function() {
    const PromptManager = require('../utils/prompt-manager');
    const NovelManager = require('../utils/novel-manager');
    const TemplateLoader = require('../utils/template-loader');
    const AppState = require('../utils/app-state');
    
    const promptManager = new PromptManager();
    const novelManager = new NovelManager();
    const templateLoader = TemplateLoader;

    const categorySelect = document.getElementById('prompt-category-select');
    const novelSelect = document.getElementById('prompt-novel-select');
    const writerRoleTextarea = document.getElementById('prompt-writer-role');
    const writingRulesTextarea = document.getElementById('prompt-writing-rules');

    let currentCategory = '';
    let currentStateUpdateGuide = '';

    function loadCategories() {
        const categories = templateLoader.getAllPromptCategories();
        categorySelect.innerHTML = '<option value="">选择分类...</option>';
        
        categories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.id;
            option.textContent = `${cat.name} - ${cat.description}`;
            categorySelect.appendChild(option);
        });
    }

    function loadProjectList() {
        const projects = novelManager.listProjects();
        novelSelect.innerHTML = '<option value="">默认提示词</option>';
        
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
            // 自动加载该项目的提示词
            const prompts = promptManager.loadPrompts(savedNovel);
            if (prompts && (prompts.authorRole || prompts.creationRules)) {
                writerRoleTextarea.value = prompts.authorRole || '';
                writingRulesTextarea.value = prompts.creationRules || '';
                if (prompts.stateUpdateGuide) {
                    currentStateUpdateGuide = prompts.stateUpdateGuide;
                }
            }
        }
    }

    function loadPromptsByCategory(categoryId) {
        const template = templateLoader.getPromptTemplate(categoryId || 'xuanhuan');
        if (template) {
            writerRoleTextarea.value = template.author_role;
            writingRulesTextarea.value = template.creation_rules;
            currentStateUpdateGuide = template.state_update_guide;
            currentCategory = categoryId || 'xuanhuan';
        }
    }

    loadCategories();
    loadProjectList(); // 会自动加载全局状态的选择
    
    // 初始化时恢复上次选择的分类
    const savedCategory = AppState.getCategory() || 'xuanhuan';
    categorySelect.value = savedCategory;
    loadPromptsByCategory(savedCategory);
    AppState.setCategory(savedCategory);

    // novelSelect 的初始化已在 loadProjectList() 中完成

    // 监听全局状态变化
    AppState.subscribe((type, value) => {
        if (type === 'novel') {
            // 其他页面选择了小说，同步到当前页面
            if (value && novelSelect.querySelector(`option[value="${value}"]`)) {
                novelSelect.value = value;
                // 自动加载该项目的提示词
                const prompts = promptManager.loadPrompts(value);
                if (prompts && (prompts.authorRole || prompts.creationRules)) {
                    writerRoleTextarea.value = prompts.authorRole || '';
                    writingRulesTextarea.value = prompts.creationRules || '';
                    if (prompts.stateUpdateGuide) {
                        currentStateUpdateGuide = prompts.stateUpdateGuide;
                    }
                }
            }
        }
    });

    categorySelect.addEventListener('change', () => {
        const categoryId = categorySelect.value;
        if (categoryId) {
            loadPromptsByCategory(categoryId);
            AppState.setCategory(categoryId); // 同步到全局状态
        }
    });

    novelSelect.addEventListener('change', () => {
        const projectName = novelSelect.value;
        AppState.setNovel(projectName); // 同步到全局状态
        if (!projectName) {
            if (currentCategory) {
                loadPromptsByCategory(currentCategory);
            } else {
                loadPromptsByCategory('xuanhuan');
            }
        } else {
            const prompts = promptManager.loadPrompts(projectName);
            if (prompts && (prompts.authorRole || prompts.creationRules)) {
                writerRoleTextarea.value = prompts.authorRole || '';
                writingRulesTextarea.value = prompts.creationRules || '';
                if (prompts.stateUpdateGuide) {
                    currentStateUpdateGuide = prompts.stateUpdateGuide;
                }
            } else {
                if (currentCategory) {
                    loadPromptsByCategory(currentCategory);
                } else {
                    loadPromptsByCategory('xuanhuan');
                }
            }
        }
    });

    document.getElementById('btn-load-prompts').addEventListener('click', async () => {
        const projectName = novelSelect.value;
        if (!projectName) {
            await Modal.alert('当前显示的是默认分类提示词', '提示');
            return;
        }

        try {
            const prompts = promptManager.loadPrompts(projectName);
            if (prompts && (prompts.authorRole || prompts.creationRules)) {
                writerRoleTextarea.value = prompts.authorRole;
                writingRulesTextarea.value = prompts.creationRules;
                if (prompts.stateUpdateGuide) {
                    currentStateUpdateGuide = prompts.stateUpdateGuide;
                }
                await Modal.alert(`已加载项目《${projectName}》的提示词`, '加载成功');
            } else {
                if (currentCategory) {
                    loadPromptsByCategory(currentCategory);
                } else {
                    loadPromptsByCategory('xuanhuan');
                }
                await Modal.alert(`项目《${projectName}》暂无自定义提示词，已加载默认分类提示词`, '提示');
            }
        } catch (error) {
            await Modal.alert(`加载失败: ${error.message}`, '错误');
        }
    });

    document.getElementById('btn-save-prompts').addEventListener('click', async () => {
        let projectName = novelSelect.value;
        
        if (!projectName) {
            projectName = await Modal.prompt('请输入项目名称（用于保存提示词）', '', '保存提示词');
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
            const prompts = {
                category: currentCategory || 'xuanhuan',
                authorRole: writerRoleTextarea.value,
                creationRules: writingRulesTextarea.value,
                stateUpdateGuide: currentStateUpdateGuide
            };

            const success = promptManager.savePrompts(projectName, prompts);
            if (success) {
                // 通知全局状态：项目列表已更新
                AppState.notify('projectListUpdated', projectName);
                await Modal.alert(`提示词已保存到项目《${projectName}》`, '保存成功');
            } else {
                await Modal.alert('保存失败，请重试', '错误');
            }
        } catch (error) {
            await Modal.alert(`保存失败: ${error.message}`, '错误');
        }
    });
})();
