/**
 * 全局应用状态管理
 * 用于在不同页面间共享状态（如分类选择）
 */

const fs = require('fs');
const path = require('path');

class AppState {
    constructor() {
        this.state = {
            selectedCategory: '', // 当前选择的小说分类
            selectedNovel: ''     // 当前选择的小说名称
        };
        this.listeners = [];
        this.initialized = false;
    }

    /**
     * 初始化应用状态
     * 自动加载第一个项目（如果存在）
     */
    initialize() {
        if (this.initialized) {
            return;
        }

        try {
            const projectsDir = path.join(process.cwd(), 'userdata', 'projects');
            
            // 检查 userdata/projects 目录是否存在
            if (fs.existsSync(projectsDir)) {
                const allItems = fs.readdirSync(projectsDir);
                
                const projects = allItems.filter(item => {
                    const itemPath = path.join(projectsDir, item);
                    return fs.statSync(itemPath).isDirectory();
                });

                // 如果有项目，自动选择第一个
                if (projects.length > 0) {
                    this.state.selectedNovel = projects[0];
                }
            }
        } catch (error) {
            console.error('[AppState] 初始化失败:', error);
        }

        this.initialized = true;
    }

    /**
     * 设置选中的分类
     */
    setCategory(categoryId) {
        if (this.state.selectedCategory !== categoryId) {
            this.state.selectedCategory = categoryId;
            this.notify('category', categoryId);
        }
    }

    /**
     * 获取选中的分类
     */
    getCategory() {
        return this.state.selectedCategory;
    }

    /**
     * 设置选中的小说
     */
    setNovel(novelName) {
        if (this.state.selectedNovel !== novelName) {
            this.state.selectedNovel = novelName;
            this.notify('novel', novelName);
        }
    }

    /**
     * 获取选中的小说
     */
    getNovel() {
        return this.state.selectedNovel;
    }

    /**
     * 订阅状态变化
     */
    subscribe(callback) {
        this.listeners.push(callback);
        return () => {
            this.listeners = this.listeners.filter(cb => cb !== callback);
        };
    }

    /**
     * 通知所有监听者
     */
    notify(type, value) {
        this.listeners.forEach(callback => {
            try {
                callback(type, value);
            } catch (error) {
                console.error('状态通知错误:', error);
            }
        });
    }
}

// 导出单例
module.exports = new AppState();

