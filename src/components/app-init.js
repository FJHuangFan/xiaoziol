/**
 * 应用初始化脚本
 * 在所有其他组件加载前执行
 */

(function() {
    const AppState = require('../utils/app-state');
    
    // 初始化应用状态
    AppState.initialize();
})();

