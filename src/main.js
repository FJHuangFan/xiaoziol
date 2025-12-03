const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let splashWindow = null;
const gotTheLock = app.requestSingleInstanceLock();

// 设置应用图标路径
const iconPath = path.join(__dirname, 'logo.ico');

if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });

    app.whenReady().then(async () => {
        // Windows 系统设置任务栏图标
        if (process.platform === 'win32') {
            app.setAppUserModelId('com.gaochang.ai-novel-writer');
        }
        
        createSplashWindow();
        
        // 真实的启动进度
        await initializeApp();
        
        // 启动完成，创建主窗口
        createMainWindow();
    });
}

// 初始化应用并更新进度
async function initializeApp() {
    const steps = [
        { progress: 10, message: '正在初始化应用...', delay: 100 },
        { progress: 20, message: '正在加载配置文件...', delay: 150 },
        { progress: 35, message: '正在检查用户数据目录...', delay: 100 },
        { progress: 50, message: '正在加载模板文件...', delay: 200 },
        { progress: 65, message: '正在初始化LLM管理器...', delay: 150 },
        { progress: 80, message: '正在加载UI组件...', delay: 100 },
        { progress: 95, message: '正在准备主界面...', delay: 150 },
        { progress: 100, message: '启动完成！', delay: 100 }
    ];

    for (const step of steps) {
        updateSplashProgress(step.progress, step.message);
        await new Promise(resolve => setTimeout(resolve, step.delay));
    }
}

// 更新启动画面进度
function updateSplashProgress(progress, message) {
    if (splashWindow && !splashWindow.isDestroyed()) {
        splashWindow.webContents.send('splash-progress', { progress, message });
    }
}

function createSplashWindow() {
    splashWindow = new BrowserWindow({
        width: 600,
        height: 400,
        frame: false,
        transparent: true,
        alwaysOnTop: true,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        },
        icon: iconPath
    });

    splashWindow.loadFile(path.join(__dirname, 'pages', 'splash.html'));
}

function createMainWindow() {
    const aspectRatio = 16 / 9;
    const width = 1280;
    const height = Math.round(width / aspectRatio);

    mainWindow = new BrowserWindow({
        width: width,
        height: height,
        minWidth: 1024,
        minHeight: Math.round(1024 / aspectRatio),
        frame: false,
        show: false,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            enableRemoteModule: true
        },
        icon: iconPath
    });

    mainWindow.loadFile(path.join(__dirname, 'pages', 'index.html'));

    // 将渲染进程的日志重定向到主进程控制台
    mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
        // 过滤掉 Electron 安全警告
        if (message.includes('Electron Security Warning')) {
            return;
        }
        
        const levels = ['LOG', 'WARNING', 'ERROR'];
        console.log(`[渲染进程] ${levels[level] || 'LOG'}: ${message}`);
    });

    mainWindow.once('ready-to-show', () => {
        if (splashWindow) {
            splashWindow.close();
            splashWindow = null;
        }
        mainWindow.show();
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

ipcMain.on('window-minimize', () => {
    if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
    if (mainWindow) {
        if (mainWindow.isMaximized()) {
            mainWindow.unmaximize();
        } else {
            mainWindow.maximize();
        }
    }
});

ipcMain.on('window-close', () => {
    if (mainWindow) mainWindow.close();
});

ipcMain.handle('get-version', async () => {
    try {
        const verPath = path.join(__dirname, 'ver.json');
        const verData = fs.readFileSync(verPath, 'utf-8');
        return JSON.parse(verData);
    } catch (error) {
        return { version: '1.0.0', error: error.message };
    }
});

app.on('window-all-closed', () => {
    const { exec } = require('child_process');
    exec('taskkill /F /IM electron.exe /T', () => {});
    app.quit();
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
    }
});

