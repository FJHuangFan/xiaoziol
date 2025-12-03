(function() {
    const LLMManager = require('../utils/llm-manager');
    const llmManager = new LLMManager();

    const providerSelect = document.getElementById('llm-provider');
    const configForm = document.getElementById('llm-config-form');

    let currentProviderKey = '';

    function loadProviders() {
        const providers = llmManager.getProvidersList();
        providerSelect.innerHTML = '<option value="">选择LLM提供商...</option>';

        providers.forEach(provider => {
            const option = document.createElement('option');
            option.value = provider.key;
            option.textContent = `${provider.name} ${provider.enabled ? '✓' : ''}`;
            providerSelect.appendChild(option);
        });

        if (llmManager.config && llmManager.config.currentProvider) {
            providerSelect.value = llmManager.config.currentProvider;
            loadProviderConfig(llmManager.config.currentProvider);
        }
    }

    async function loadProviderConfig(providerKey) {
        currentProviderKey = providerKey;
        const provider = llmManager.config.providers[providerKey];

        if (!provider) {
            configForm.innerHTML = '';
            return;
        }

        let formHTML = `
            <div class="form-group">
                <label class="form-label">
                    <input type="checkbox" id="provider-enabled" ${provider.enabled ? 'checked' : ''}> 启用此提供商
                </label>
                <p style="color: #ff9800; font-size: 13px; margin-top: 5px;">⚠️ 启用此提供商将自动禁用其他所有提供商（同时只能启用一个）</p>
            </div>
        `;

        if (provider.type === 'openai') {
            formHTML += `
                <div class="form-group">
                    <label class="form-label">API Key</label>
                    <input type="password" class="form-input" id="provider-apikey" value="${provider.apiKey || ''}" placeholder="输入API Key（大多数服务需要）">
                    <p style="color: #666; font-size: 12px; margin-top: 5px;">💡 DeepSeek/OpenAI等商业服务需要API Key，本地无认证服务可留空</p>
                </div>
                <div class="form-group">
                    <label class="form-label">Base URL <span style="color: red;">*</span></label>
                    <input type="text" class="form-input" id="provider-baseurl" value="${provider.baseUrl || ''}" placeholder="API基础URL（必填）" required>
                </div>
                <div class="form-group">
                    <label class="form-label">模型名称 <span style="color: red;">*</span></label>
                    <input type="text" class="form-input" id="provider-model" value="${provider.model || ''}" placeholder="模型名称（必填）" required>
                </div>
            `;
        } else if (provider.type === 'ollama') {
            formHTML += `
                <div class="form-group">
                    <label class="form-label">Base URL</label>
                    <input type="text" class="form-input" id="provider-baseurl" value="${provider.baseUrl || 'http://localhost:11434'}" placeholder="Ollama服务地址">
                </div>
                <div class="form-group">
                    <label class="form-label">模型名称</label>
                    <select class="form-select" id="provider-model">
                        <option value="">选择模型...</option>
                    </select>
                    <button type="button" class="btn btn-secondary" id="btn-refresh-models" style="margin-top: 10px;">🔄 刷新模型列表</button>
                </div>
            `;
        }

        formHTML += `
            <div class="form-group">
                <label class="form-label">Temperature (0-1)</label>
                <input type="number" class="form-input" id="provider-temperature" value="${provider.temperature || 0.7}" min="0" max="1" step="0.1">
            </div>
        `;

        configForm.innerHTML = formHTML;

        // 监听启用复选框的变化
        const enabledCheckbox = document.getElementById('provider-enabled');
        if (enabledCheckbox) {
            enabledCheckbox.addEventListener('change', async (e) => {
                if (e.target.checked) {
                    // 检查是否有其他已启用的提供商
                    const providers = llmManager.getProvidersList();
                    const otherEnabled = providers.filter(p => p.key !== currentProviderKey && p.enabled);
                    
                    if (otherEnabled.length > 0) {
                        const otherNames = otherEnabled.map(p => p.name).join('、');
                        const confirmed = await Modal.confirm(
                            `启用 ${provider.name} 将自动禁用以下提供商：\n\n${otherNames}\n\n是否继续？`,
                            '确认启用'
                        );
                        
                        if (!confirmed) {
                            e.target.checked = false;
                        }
                    }
                }
            });
        }

        if (provider.type === 'ollama') {
            document.getElementById('btn-refresh-models').addEventListener('click', async () => {
                await refreshOllamaModels();
            });
        }
    }

    async function refreshOllamaModels() {
        try {
            const modelSelect = document.getElementById('provider-model');
            const baseUrlInput = document.getElementById('provider-baseurl');
            
            // 获取用户当前输入的baseUrl
            const currentBaseUrl = baseUrlInput ? baseUrlInput.value.trim() : null;
            
            if (!currentBaseUrl) {
                await Modal.alert('请先输入Ollama服务地址', '提示');
                return;
            }
            
            modelSelect.innerHTML = '<option value="">正在加载...</option>';

            const models = await llmManager.getOllamaModels(currentBaseUrl);
            modelSelect.innerHTML = '<option value="">选择模型...</option>';

            if (models.length === 0) {
                modelSelect.innerHTML = '<option value="">未找到模型</option>';
                await Modal.alert('Ollama服务中没有可用模型，请先使用 ollama pull 下载模型', '提示');
                return;
            }

            models.forEach(model => {
                const option = document.createElement('option');
                option.value = model;
                option.textContent = model;
                modelSelect.appendChild(option);
            });

            const currentModel = llmManager.config.providers.ollama.model;
            if (currentModel && models.includes(currentModel)) {
                modelSelect.value = currentModel;
            } else if (models.length === 1) {
                // 如果只有一个模型，自动选中
                modelSelect.value = models[0];
            }

            await Modal.alert(`成功获取 ${models.length} 个模型`, '成功');
        } catch (error) {
            await Modal.alert(`获取模型列表失败: ${error.message}`, '错误');
            const modelSelect = document.getElementById('provider-model');
            modelSelect.innerHTML = '<option value="">获取失败</option>';
        }
    }

    providerSelect.addEventListener('change', (e) => {
        loadProviderConfig(e.target.value);
    });

    document.getElementById('btn-save-llm').addEventListener('click', async () => {
        if (!currentProviderKey) {
            await Modal.alert('请选择LLM提供商', '提示');
            return;
        }

        try {
            const isEnabled = document.getElementById('provider-enabled').checked;
            const provider = llmManager.config.providers[currentProviderKey];
            
            const updates = {
                enabled: isEnabled,
                temperature: parseFloat(document.getElementById('provider-temperature').value) || 0.7
            };

            const apikeyInput = document.getElementById('provider-apikey');
            const baseurlInput = document.getElementById('provider-baseurl');
            const modelInput = document.getElementById('provider-model');

            // 验证必填字段
            if (provider.type === 'openai') {
                if (apikeyInput) {
                    const apiKey = apikeyInput.value.trim();
                    // API Key不再强制必填，但如果为空给出警告
                    if (isEnabled && !apiKey) {
                        const confirmed = await Modal.confirm(
                            'API Key为空，大多数OpenAI兼容服务需要API Key才能正常工作。\n\n只有本地部署的无需认证的服务才可以留空。\n\n是否继续保存？',
                            '警告'
                        );
                        if (!confirmed) {
                            return;
                        }
                    }
                    updates.apiKey = apiKey;
                }

                if (baseurlInput) {
                    const baseUrl = baseurlInput.value.trim();
                    if (isEnabled && !baseUrl) {
                        await Modal.alert('启用提供商时，Base URL 为必填项', '验证失败');
                        return;
                    }
                    updates.baseUrl = baseUrl;
                }

                if (modelInput) {
                    const model = modelInput.value.trim();
                    if (isEnabled && !model) {
                        await Modal.alert('启用提供商时，模型名称 为必填项', '验证失败');
                        return;
                    }
                    updates.model = model;
                }
            } else if (provider.type === 'ollama') {
                if (baseurlInput) {
                    const baseUrl = baseurlInput.value.trim();
                    if (isEnabled && !baseUrl) {
                        await Modal.alert('启用提供商时，Base URL 为必填项', '验证失败');
                        return;
                    }
                    updates.baseUrl = baseUrl;
                }

                if (modelInput) {
                    const model = modelInput.value || modelInput.value.trim();
                    if (isEnabled && !model) {
                        await Modal.alert('启用提供商时，必须选择一个模型', '验证失败');
                        return;
                    }
                    updates.model = model;
                }
            }

            // 如果启用当前提供商，先禁用所有其他提供商
            if (isEnabled) {
                // console.log('[LLM配置] 启用提供商:', currentProviderKey);
                llmManager.disableAllProviders();
            }

            // 更新提供商配置（包括enabled状态）
            llmManager.updateProviderConfig(currentProviderKey, updates);

            // 如果启用了当前提供商，设置为活动提供商
            if (isEnabled) {
                llmManager.setCurrentProvider(currentProviderKey);
            }

            // console.log('[LLM配置] 保存完成');
            // console.log('[LLM配置] 当前提供商:', llmManager.config.currentProvider);
            // console.log('[LLM配置] 提供商[' + currentProviderKey + ']状态:', JSON.stringify(llmManager.config.providers[currentProviderKey], null, 2));

            await Modal.alert('配置保存成功', '成功');
            loadProviders();
        } catch (error) {
            await Modal.alert(`保存失败: ${error.message}`, '错误');
        }
    });

    document.getElementById('btn-test-llm').addEventListener('click', async () => {
        if (!currentProviderKey) {
            await Modal.alert('请选择LLM提供商', '提示');
            return;
        }

        try {
            // 获取当前正在编辑的提供商配置
            const provider = llmManager.config.providers[currentProviderKey];
            if (!provider) {
                await Modal.alert('提供商配置不存在', '错误');
                return;
            }

            // 收集当前表单中的配置（可能还未保存）
            const testConfig = {
                type: provider.type,
                name: provider.name,
                enabled: true, // 测试时临时启用
                temperature: parseFloat(document.getElementById('provider-temperature').value) || 0.7
            };

            const apikeyInput = document.getElementById('provider-apikey');
            const baseurlInput = document.getElementById('provider-baseurl');
            const modelInput = document.getElementById('provider-model');

            if (apikeyInput) {
                testConfig.apiKey = apikeyInput.value.trim();
            }

            if (baseurlInput) {
                testConfig.baseUrl = baseurlInput.value.trim();
            }

            if (modelInput) {
                testConfig.model = modelInput.tagName === 'SELECT' ? modelInput.value : modelInput.value.trim();
            }

            // 验证必要字段
            if (testConfig.type === 'openai') {
                if (!testConfig.apiKey) {
                    await Modal.alert('请先填写 API Key', '提示');
                    return;
                }
                if (!testConfig.baseUrl) {
                    await Modal.alert('请先填写 Base URL', '提示');
                    return;
                }
                if (!testConfig.model) {
                    await Modal.alert('请先填写模型名称', '提示');
                    return;
                }
            } else if (testConfig.type === 'ollama') {
                if (!testConfig.baseUrl) {
                    await Modal.alert('请先填写 Base URL', '提示');
                    return;
                }
                if (!testConfig.model) {
                    await Modal.alert('请先选择模型', '提示');
                    return;
                }
            }

            const testMessages = [
                { role: 'user', content: '你好，请回复"测试成功"' }
            ];

            // 创建加载弹窗
            const loadingModal = Modal.loading('正在连接LLM服务，请稍候...', '测试连接');
            
            try {
                // 使用临时配置进行测试
                let response;
                if (testConfig.type === 'ollama') {
                    response = await llmManager.callOllama(testMessages, testConfig, {});
                } else if (testConfig.type === 'openai') {
                    response = await llmManager.callOpenAI(testMessages, testConfig, {});
                } else {
                    throw new Error('不支持的提供商类型');
                }

                // 更新为成功状态
                const displayResponse = response.length > 200 ? response.substring(0, 200) + '...' : response;
                loadingModal.update(`测试成功！\n\n响应内容：\n${displayResponse}`, '测试成功', 'success');
            } catch (error) {
                // 更新为失败状态
                loadingModal.update(`${error.message}`, '测试失败', 'error');
            }
        } catch (error) {
            // 外层错误处理（验证失败等）
            await Modal.alert(`${error.message}`, '错误');
        }
    });

    loadProviders();
})();

