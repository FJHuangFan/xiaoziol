const fs = require('fs');
const path = require('path');
const axios = require('axios');

class LLMManager {
    constructor() {
        this.configPath = path.join(__dirname, '..', 'config', 'llm-config.json');
        this.config = this.loadConfig();
    }

    loadConfig() {
        try {
            const data = fs.readFileSync(this.configPath, 'utf-8');
            return JSON.parse(data);
        } catch (error) {
            console.error('加载LLM配置失败:', error);
            return null;
        }
    }

    saveConfig() {
        try {
            fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), 'utf-8');
            // console.log('[LLMManager] 配置已保存到:', this.configPath);
            // console.log('[LLMManager] 当前提供商:', this.config.currentProvider);
            return true;
        } catch (error) {
            console.error('[LLMManager] 保存LLM配置失败:', error);
            return false;
        }
    }

    getCurrentProvider() {
        if (!this.config) {
            // console.log('[LLMManager] 配置未加载');
            return null;
        }
        const providerKey = this.config.currentProvider;
        // console.log('[LLMManager] 获取当前提供商: ' + providerKey);
        const provider = this.config.providers[providerKey];
        // if (provider) {
        //     console.log('[LLMManager] 提供商详情: ' + JSON.stringify({
        //         name: provider.name,
        //         type: provider.type,
        //         enabled: provider.enabled,
        //         model: provider.model,
        //         hasApiKey: provider.type === 'openai' ? (provider.apiKey ? '是' : '否') : 'N/A'
        //     }, null, 2));
        // } else {
        //     console.log('[LLMManager] 未找到提供商: ' + providerKey);
        // }
        return provider;
    }

    async getOllamaModels(customBaseUrl = null) {
        try {
            const ollamaConfig = this.config.providers.ollama;
            if (!ollamaConfig && !customBaseUrl) {
                throw new Error('Ollama配置不存在');
            }

            // 优先使用传入的baseUrl，否则使用配置中的，最后使用默认值
            const baseUrl = customBaseUrl || (ollamaConfig ? ollamaConfig.baseUrl : null) || 'http://localhost:11434';

            const response = await axios.get(`${baseUrl}/api/tags`, {
                timeout: 5000
            });

            if (response.data && response.data.models) {
                return response.data.models.map(m => m.name);
            }
            return [];
        } catch (error) {
            console.error('获取Ollama模型列表失败:', error);
            // 提供更友好的错误信息
            if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
                throw new Error('无法连接到Ollama服务，请确保Ollama正在运行');
            } else if (error.response) {
                throw new Error(`Ollama服务返回错误: ${error.response.status}`);
            } else {
                throw new Error(`获取模型列表失败: ${error.message}`);
            }
        }
    }

    async callLLM(messages, options = {}) {
        const provider = this.getCurrentProvider();
        if (!provider) {
            throw new Error('未配置LLM提供商');
        }

        if (!provider.enabled) {
            throw new Error('当前LLM提供商未启用');
        }

        if (provider.type === 'ollama') {
            return await this.callOllama(messages, provider, options);
        } else if (provider.type === 'openai') {
            return await this.callOpenAI(messages, provider, options);
        } else {
            throw new Error('不支持的LLM类型');
        }
    }

    async callOpenAI(messages, provider, options) {
        try {
            // 验证必要参数
            if (!provider.model || provider.model.trim() === '') {
                throw new Error('模型名称未配置');
            }

            if (!provider.baseUrl || provider.baseUrl.trim() === '') {
                throw new Error('Base URL未配置');
            }

            // API Key可能为空（某些本地部署的兼容服务不需要）
            const apiKey = provider.apiKey ? provider.apiKey.trim() : '';
            if (!apiKey) {
                console.warn('警告: API Key为空，某些服务可能需要API Key才能正常工作');
            }

            const requestData = {
                model: provider.model,
                messages: messages,
                temperature: options.temperature || provider.temperature || 0.7,
                stream: false
            };

            // 构建请求头
            const headers = {
                'Content-Type': 'application/json'
            };

            // 只有当API Key存在时才添加Authorization头
            if (apiKey) {
                headers['Authorization'] = `Bearer ${apiKey}`;
            }

            const response = await axios.post(
                `${provider.baseUrl}/chat/completions`,
                requestData,
                {
                    headers: headers,
                    timeout: 300000, // 5分钟超时，适合长文本生成
                    maxContentLength: Infinity,
                    maxBodyLength: Infinity
                }
            );

            if (response.data && response.data.choices && response.data.choices.length > 0) {
                const content = response.data.choices[0].message.content;
                // 清理返回文本：去除首尾空白，但保留段落结构
                return content ? content.trim() : '';
            }

            throw new Error('API返回数据格式错误');
        } catch (error) {
            console.error('调用OpenAI API失败:', error);
            
            // 根据错误类型提供详细提示
            if (error.response) {
                const status = error.response.status;
                const data = error.response.data;
                
                if (status === 401) {
                    if (!apiKey) {
                        throw new Error('认证失败：此服务需要API Key，请填写有效的API Key');
                    } else {
                        throw new Error('认证失败：API Key无效或已过期，请检查并重新配置');
                    }
                } else if (status === 403) {
                    throw new Error('API访问被拒绝，请检查API Key权限');
                } else if (status === 429) {
                    throw new Error('API调用频率超限，请稍后再试');
                } else if (status === 500 || status === 502 || status === 503) {
                    throw new Error('API服务暂时不可用，请稍后再试');
                } else {
                    const errorMsg = data?.error?.message || data?.message || error.message;
                    throw new Error(`API调用失败 (${status}): ${errorMsg}`);
                }
            } else if (error.code === 'ECONNREFUSED') {
                throw new Error('无法连接到API服务，请检查Base URL配置和网络连接');
            } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
                throw new Error('API请求超时（超过5分钟），可能是网络不稳定或模型响应过慢，请稍后重试');
            } else if (error.message && error.message.includes('timeout')) {
                throw new Error('API请求超时，请检查网络连接或稍后重试');
            } else {
                throw new Error(`API调用失败: ${error.message}`);
            }
        }
    }

    async callOllama(messages, provider, options) {
        try {
            // 验证必要参数
            if (!provider.model || provider.model.trim() === '') {
                throw new Error('未选择Ollama模型，请先刷新模型列表并选择一个模型');
            }

            if (!provider.baseUrl || provider.baseUrl.trim() === '') {
                throw new Error('Ollama Base URL未配置');
            }

            const requestData = {
                model: provider.model,
                messages: messages,
                stream: false,
                options: {
                    temperature: options.temperature || provider.temperature || 0.7
                }
            };

            const response = await axios.post(
                `${provider.baseUrl}/api/chat`,
                requestData,
                {
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    timeout: 600000, // 10分钟超时，Ollama本地模型可能较慢
                    maxContentLength: Infinity,
                    maxBodyLength: Infinity
                }
            );

            if (response.data && response.data.message && response.data.message.content) {
                const content = response.data.message.content;
                // 清理返回文本：去除首尾空白，但保留段落结构
                return content ? content.trim() : '';
            }

            throw new Error('Ollama返回数据格式错误');
        } catch (error) {
            console.error('调用Ollama失败:', error);
            
            // 根据错误类型提供详细提示
            if (error.response) {
                const status = error.response.status;
                const data = error.response.data;
                
                if (status === 404) {
                    throw new Error(`模型 "${provider.model}" 不存在，请刷新模型列表并选择有效的模型`);
                } else if (status === 500) {
                    const errorMsg = data?.error || '服务内部错误';
                    throw new Error(`Ollama服务错误: ${errorMsg}`);
                } else {
                    const errorMsg = data?.error || error.message;
                    throw new Error(`Ollama调用失败 (${status}): ${errorMsg}`);
                }
            } else if (error.message.includes('未选择Ollama模型')) {
                throw error;
            } else if (error.code === 'ECONNREFUSED') {
                throw new Error('无法连接到Ollama服务，请确保Ollama正在运行 (ollama serve)');
            } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
                throw new Error('Ollama响应超时（超过10分钟），可能是模型正在首次加载或生成内容过长，请稍后重试');
            } else if (error.message && error.message.includes('timeout')) {
                throw new Error('Ollama请求超时，模型可能正在加载或处理时间过长，请稍后重试');
            } else {
                throw new Error(`Ollama调用失败: ${error.message}`);
            }
        }
    }

    setCurrentProvider(providerKey) {
        if (this.config.providers[providerKey]) {
            this.config.currentProvider = providerKey;
            this.saveConfig();
            return true;
        }
        return false;
    }

    disableAllProviders() {
        if (!this.config || !this.config.providers) return false;
        
        Object.keys(this.config.providers).forEach(key => {
            this.config.providers[key].enabled = false;
        });
        
        this.saveConfig();
        return true;
    }

    updateProviderConfig(providerKey, updates) {
        if (this.config.providers[providerKey]) {
            Object.assign(this.config.providers[providerKey], updates);
            this.saveConfig();
            return true;
        }
        return false;
    }

    getProvidersList() {
        if (!this.config) return [];
        return Object.entries(this.config.providers).map(([key, value]) => ({
            key: key,
            name: value.name,
            type: value.type,
            enabled: value.enabled,
            model: value.model
        }));
    }
}

module.exports = LLMManager;

