const fs = require('fs');
const path = require('path');

/**
 * 故事创意管理器
 * 保存和加载项目的故事创意
 */
class StoryIdeaManager {
    constructor() {
        this.baseDir = path.join(process.cwd(), 'userdata', 'projects');
    }

    /**
     * 获取项目配置目录
     */
    getProjectConfigDir(projectName) {
        return path.join(this.baseDir, projectName, 'configs');
    }

    /**
     * 保存故事创意
     */
    saveStoryIdea(projectName, storyIdea) {
        try {
            const configDir = this.getProjectConfigDir(projectName);
            
            if (!fs.existsSync(configDir)) {
                fs.mkdirSync(configDir, { recursive: true });
            }

            const filePath = path.join(configDir, 'story-idea.json');
            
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
                storyIdea: storyIdea,
                updatedAt: getChinaTime()
            };

            fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
            return true;
        } catch (error) {
            console.error('保存故事创意失败:', error);
            return false;
        }
    }

    /**
     * 加载故事创意
     */
    loadStoryIdea(projectName) {
        try {
            const configDir = this.getProjectConfigDir(projectName);
            const filePath = path.join(configDir, 'story-idea.json');

            // console.log('[StoryIdeaManager] 尝试加载故事创意:', filePath);

            if (!fs.existsSync(filePath)) {
                // console.log('[StoryIdeaManager] 故事创意文件不存在');
                return null;
            }

            const data = fs.readFileSync(filePath, 'utf-8');
            const parsed = JSON.parse(data);
            // console.log('[StoryIdeaManager] 成功加载故事创意:', parsed.storyIdea ? parsed.storyIdea.substring(0, 50) + '...' : '(空)');
            return parsed.storyIdea || null;
        } catch (error) {
            console.error('[StoryIdeaManager] 加载故事创意失败:', error);
            return null;
        }
    }
}

module.exports = StoryIdeaManager;

