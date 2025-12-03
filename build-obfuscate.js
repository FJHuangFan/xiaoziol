const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const JavaScriptObfuscator = require('javascript-obfuscator');

const srcDir = path.join(__dirname, 'src');
const backupDir = path.join(__dirname, 'src_backup');

function getAllJsFiles(dir) {
    let results = [];
    const list = fs.readdirSync(dir);

    list.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat && stat.isDirectory()) {
            results = results.concat(getAllJsFiles(filePath));
        } else if (file.endsWith('.js')) {
            results.push(filePath);
        }
    });

    return results;
}

function backupFiles() {
    console.log('正在备份JS文件...');
    
    if (fs.existsSync(backupDir)) {
        fs.rmSync(backupDir, { recursive: true, force: true });
    }

    fs.mkdirSync(backupDir, { recursive: true });

    const copyRecursive = (src, dest) => {
        const stat = fs.statSync(src);
        if (stat.isDirectory()) {
            if (!fs.existsSync(dest)) {
                fs.mkdirSync(dest, { recursive: true });
            }
            const files = fs.readdirSync(src);
            files.forEach(file => {
                copyRecursive(path.join(src, file), path.join(dest, file));
            });
        } else if (src.endsWith('.js')) {
            fs.copyFileSync(src, dest);
        }
    };

    copyRecursive(srcDir, backupDir);
    console.log('备份完成');
}

function obfuscateFiles() {
    console.log('正在混淆JS文件...');
    
    const jsFiles = getAllJsFiles(srcDir);
    
    jsFiles.forEach(file => {
        try {
            const code = fs.readFileSync(file, 'utf-8');
            
            const obfuscationResult = JavaScriptObfuscator.obfuscate(code, {
                compact: true,
                controlFlowFlattening: true,
                controlFlowFlatteningThreshold: 0.5,
                deadCodeInjection: true,
                deadCodeInjectionThreshold: 0.2,
                debugProtection: false,
                debugProtectionInterval: 0,
                disableConsoleOutput: false,
                identifierNamesGenerator: 'hexadecimal',
                log: false,
                numbersToExpressions: true,
                renameGlobals: false,
                selfDefending: true,
                simplify: true,
                splitStrings: true,
                splitStringsChunkLength: 5,
                stringArray: true,
                stringArrayCallsTransform: true,
                stringArrayEncoding: ['base64'],
                stringArrayIndexShift: true,
                stringArrayRotate: true,
                stringArrayShuffle: true,
                stringArrayWrappersCount: 2,
                stringArrayWrappersChainedCalls: true,
                stringArrayWrappersParametersMaxCount: 4,
                stringArrayWrappersType: 'function',
                stringArrayThreshold: 0.75,
                transformObjectKeys: true,
                unicodeEscapeSequence: false
            });

            fs.writeFileSync(file, obfuscationResult.getObfuscatedCode(), 'utf-8');
            console.log(`混淆完成: ${path.relative(__dirname, file)}`);
        } catch (error) {
            console.error(`混淆失败: ${file}`, error.message);
        }
    });

    console.log('所有文件混淆完成');
}

function restoreFiles() {
    console.log('正在恢复JS文件...');
    
    if (!fs.existsSync(backupDir)) {
        console.error('备份目录不存在');
        return;
    }

    const copyRecursive = (src, dest) => {
        const stat = fs.statSync(src);
        if (stat.isDirectory()) {
            if (!fs.existsSync(dest)) {
                fs.mkdirSync(dest, { recursive: true });
            }
            const files = fs.readdirSync(src);
            files.forEach(file => {
                copyRecursive(path.join(src, file), path.join(dest, file));
            });
        } else if (src.endsWith('.js')) {
            fs.copyFileSync(src, dest);
        }
    };

    copyRecursive(backupDir, srcDir);
    console.log('恢复完成');
}

function cleanupBackup() {
    console.log('正在清理备份...');
    
    if (fs.existsSync(backupDir)) {
        try {
            if (process.platform === 'win32') {
                execSync(`rmdir /s /q "${backupDir}"`, { stdio: 'inherit' });
            } else {
                execSync(`rm -rf "${backupDir}"`, { stdio: 'inherit' });
            }
            console.log('备份清理完成');
        } catch (error) {
            console.error('清理备份失败:', error.message);
        }
    }
}

function build() {
    try {
        backupFiles();
        
        obfuscateFiles();
        
        console.log('正在打包应用...');
        execSync('npx electron-builder --win', { stdio: 'inherit' });
        console.log('打包完成');
        
        restoreFiles();
        
        cleanupBackup();
        
        console.log('构建流程全部完成！');
    } catch (error) {
        console.error('构建过程出错:', error.message);
        
        console.log('尝试恢复文件...');
        restoreFiles();
        cleanupBackup();
        
        process.exit(1);
    }
}

build();

