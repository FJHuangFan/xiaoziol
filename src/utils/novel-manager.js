const fs = require('fs');
const path = require('path');

class NovelManager {
    constructor() {
        this.baseDir = path.join(process.cwd(), 'userdata');
        this.projectsDir = path.join(this.baseDir, 'projects');
        this.ensureDirs();
    }

    ensureDirs() {
        [this.baseDir, this.projectsDir].forEach(dir => {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
        });
    }

    getProjectDir(projectName) {
        const dir = path.join(this.projectsDir, projectName);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
            fs.mkdirSync(path.join(dir, 'configs'), { recursive: true });
            fs.mkdirSync(path.join(dir, 'data'), { recursive: true });
            fs.mkdirSync(path.join(dir, 'chapters'), { recursive: true });
            fs.mkdirSync(path.join(dir, 'storylines'), { recursive: true });
        }
        return dir;
    }

    listProjects() {
        try {
            if (!fs.existsSync(this.projectsDir)) {
                return [];
            }

            const items = fs.readdirSync(this.projectsDir);
            
            const projects = items.filter(item => {
                const itemPath = path.join(this.projectsDir, item);
                return fs.statSync(itemPath).isDirectory();
            }).sort();
            
            return projects;
        } catch (error) {
            console.error('[NovelManager] 获取项目列表失败:', error);
            return [];
        }
    }

    createProject(projectName) {
        try {
            const projectDir = this.getProjectDir(projectName);
            return true;
        } catch (error) {
            console.error('创建项目目录失败:', error);
            return false;
        }
    }

    deleteProject(projectName) {
        try {
            const projectDir = path.join(this.projectsDir, projectName);
            if (fs.existsSync(projectDir)) {
                fs.rmSync(projectDir, { recursive: true, force: true });
                return true;
            }
            return false;
        } catch (error) {
            console.error('删除项目失败:', error);
            return false;
        }
    }

    getProjectInfo(projectName) {
        try {
            const projectDir = path.join(this.projectsDir, projectName);
            if (!fs.existsSync(projectDir)) {
                return null;
            }

            const chaptersDir = path.join(projectDir, 'chapters');
            let chapterCount = 0;
            let maxChapter = 0;

            if (fs.existsSync(chaptersDir)) {
                const files = fs.readdirSync(chaptersDir);
                const chapterFiles = files.filter(f => f.endsWith('.txt'));
                chapterCount = chapterFiles.length;

                const chapterNumbers = chapterFiles.map(f => {
                    const match = f.match(/chapter_(\d+)\.txt$/);
                    return match ? parseInt(match[1]) : 0;
                });

                if (chapterNumbers.length > 0) {
                    maxChapter = Math.max(...chapterNumbers);
                }
            }

            return {
                name: projectName,
                chapterCount: chapterCount,
                maxChapter: maxChapter,
                nextChapter: maxChapter + 1
            };
        } catch (error) {
            console.error('获取项目信息失败:', error);
            return null;
        }
    }
}

module.exports = NovelManager;
