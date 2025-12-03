(function() {
    const modalStyles = `
        .modal-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.6);
            backdrop-filter: blur(4px);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 10000;
            animation: fadeIn 0.2s ease-in;
        }

        .modal-container {
            background: white;
            border-radius: 15px;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
            max-width: 500px;
            width: 90%;
            max-height: 80vh;
            overflow: hidden;
            animation: slideUp 0.3s ease-out;
        }

        .modal-header {
            padding: 20px 25px;
            border-bottom: 2px solid #e2e8f0;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        .modal-title {
            font-size: 18px;
            font-weight: 700;
            color: #2d3748;
            display: flex;
            align-items: center;
            gap: 10px;
        }

        .modal-close {
            width: 32px;
            height: 32px;
            border: none;
            background: transparent;
            color: #718096;
            cursor: pointer;
            border-radius: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s;
        }

        .modal-close:hover {
            background: #f7fafc;
            color: #2d3748;
        }

        .modal-body {
            padding: 25px;
            max-height: 60vh;
            overflow-y: auto;
        }

        .modal-footer {
            padding: 15px 25px;
            border-top: 2px solid #e2e8f0;
            display: flex;
            justify-content: flex-end;
            gap: 10px;
        }

        @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }

        @keyframes slideUp {
            from {
                opacity: 0;
                transform: translateY(20px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
    `;

    const styleEl = document.createElement('style');
    styleEl.textContent = modalStyles;
    document.head.appendChild(styleEl);

    window.Modal = {
        alert: function(message, title = '提示') {
            return new Promise((resolve) => {
                const overlay = document.createElement('div');
                overlay.className = 'modal-overlay';
                overlay.innerHTML = `
                    <div class="modal-container">
                        <div class="modal-header">
                            <div class="modal-title">💡 ${title}</div>
                            <button class="modal-close">✕</button>
                        </div>
                        <div class="modal-body">
                            <p style="line-height: 1.6; color: #4a5568;">${message}</p>
                        </div>
                        <div class="modal-footer">
                            <button class="btn btn-primary modal-confirm">确定</button>
                        </div>
                    </div>
                `;

                document.body.appendChild(overlay);

                const close = () => {
                    overlay.style.animation = 'fadeOut 0.2s ease-out';
                    setTimeout(() => {
                        document.body.removeChild(overlay);
                        resolve();
                    }, 200);
                };

                overlay.querySelector('.modal-close').addEventListener('click', close);
                overlay.querySelector('.modal-confirm').addEventListener('click', close);
                overlay.addEventListener('click', (e) => {
                    if (e.target === overlay) close();
                });
            });
        },

        confirm: function(message, title = '确认') {
            return new Promise((resolve) => {
                const overlay = document.createElement('div');
                overlay.className = 'modal-overlay';
                overlay.innerHTML = `
                    <div class="modal-container">
                        <div class="modal-header">
                            <div class="modal-title">❓ ${title}</div>
                            <button class="modal-close">✕</button>
                        </div>
                        <div class="modal-body">
                            <p style="line-height: 1.6; color: #4a5568;">${message}</p>
                        </div>
                        <div class="modal-footer">
                            <button class="btn btn-secondary modal-cancel">取消</button>
                            <button class="btn btn-primary modal-confirm">确定</button>
                        </div>
                    </div>
                `;

                document.body.appendChild(overlay);

                const close = (result) => {
                    overlay.style.animation = 'fadeOut 0.2s ease-out';
                    setTimeout(() => {
                        document.body.removeChild(overlay);
                        resolve(result);
                    }, 200);
                };

                overlay.querySelector('.modal-close').addEventListener('click', () => close(false));
                overlay.querySelector('.modal-cancel').addEventListener('click', () => close(false));
                overlay.querySelector('.modal-confirm').addEventListener('click', () => close(true));
                overlay.addEventListener('click', (e) => {
                    if (e.target === overlay) close(false);
                });
            });
        },

        prompt: function(message, defaultValue = '', title = '输入') {
            return new Promise((resolve) => {
                const overlay = document.createElement('div');
                overlay.className = 'modal-overlay';
                overlay.innerHTML = `
                    <div class="modal-container">
                        <div class="modal-header">
                            <div class="modal-title">✏️ ${title}</div>
                            <button class="modal-close">✕</button>
                        </div>
                        <div class="modal-body">
                            <p style="line-height: 1.6; color: #4a5568; margin-bottom: 15px;">${message}</p>
                            <input type="text" class="form-input modal-input" value="${defaultValue}" placeholder="请输入...">
                        </div>
                        <div class="modal-footer">
                            <button class="btn btn-secondary modal-cancel">取消</button>
                            <button class="btn btn-primary modal-confirm">确定</button>
                        </div>
                    </div>
                `;

                document.body.appendChild(overlay);

                const input = overlay.querySelector('.modal-input');
                input.focus();
                input.select();

                const close = (result) => {
                    overlay.style.animation = 'fadeOut 0.2s ease-out';
                    setTimeout(() => {
                        document.body.removeChild(overlay);
                        resolve(result);
                    }, 200);
                };

                overlay.querySelector('.modal-close').addEventListener('click', () => close(null));
                overlay.querySelector('.modal-cancel').addEventListener('click', () => close(null));
                overlay.querySelector('.modal-confirm').addEventListener('click', () => {
                    const value = input.value.trim();
                    close(value || null);
                });

                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        const value = input.value.trim();
                        close(value || null);
                    } else if (e.key === 'Escape') {
                        close(null);
                    }
                });

                overlay.addEventListener('click', (e) => {
                    if (e.target === overlay) close(null);
                });
            });
        },

        select: function(message, options, title = '选择') {
            return new Promise((resolve) => {
                const overlay = document.createElement('div');
                overlay.className = 'modal-overlay';
                
                const optionsHtml = options.map((opt, idx) => 
                    `<div class="modal-option" data-value="${opt.value || opt}" style="padding: 12px 15px; margin: 5px 0; border-radius: 8px; cursor: pointer; transition: all 0.2s; border: 2px solid #e2e8f0;">
                        ${opt.label || opt}
                    </div>`
                ).join('');

                overlay.innerHTML = `
                    <div class="modal-container">
                        <div class="modal-header">
                            <div class="modal-title">📋 ${title}</div>
                            <button class="modal-close">✕</button>
                        </div>
                        <div class="modal-body">
                            <p style="line-height: 1.6; color: #4a5568; margin-bottom: 15px;">${message}</p>
                            <div class="modal-options">${optionsHtml}</div>
                        </div>
                        <div class="modal-footer">
                            <button class="btn btn-secondary modal-cancel">取消</button>
                        </div>
                    </div>
                `;

                document.body.appendChild(overlay);

                const close = (result) => {
                    overlay.style.animation = 'fadeOut 0.2s ease-out';
                    setTimeout(() => {
                        document.body.removeChild(overlay);
                        resolve(result);
                    }, 200);
                };

                overlay.querySelector('.modal-close').addEventListener('click', () => close(null));
                overlay.querySelector('.modal-cancel').addEventListener('click', () => close(null));

                overlay.querySelectorAll('.modal-option').forEach(opt => {
                    opt.addEventListener('mouseenter', function() {
                        this.style.background = 'rgba(102, 126, 234, 0.1)';
                        this.style.borderColor = '#667eea';
                    });
                    opt.addEventListener('mouseleave', function() {
                        this.style.background = 'transparent';
                        this.style.borderColor = '#e2e8f0';
                    });
                    opt.addEventListener('click', function() {
                        close(this.getAttribute('data-value'));
                    });
                });

                overlay.addEventListener('click', (e) => {
                    if (e.target === overlay) close(null);
                });
            });
        },

        loading: function(message, title = '处理中') {
            const overlay = document.createElement('div');
            overlay.className = 'modal-overlay';
            overlay.innerHTML = `
                <div class="modal-container">
                    <div class="modal-header">
                        <div class="modal-title">⏳ ${title}</div>
                    </div>
                    <div class="modal-body">
                        <div style="text-align: center;">
                            <div class="spinner" style="
                                width: 50px;
                                height: 50px;
                                border: 4px solid #e2e8f0;
                                border-top-color: #667eea;
                                border-radius: 50%;
                                animation: spin 1s linear infinite;
                                margin: 0 auto 20px;
                            "></div>
                            <p class="modal-message" style="line-height: 1.6; color: #4a5568;">${message}</p>
                        </div>
                    </div>
                </div>
            `;

            // 添加旋转动画
            if (!document.getElementById('spinner-style')) {
                const spinnerStyle = document.createElement('style');
                spinnerStyle.id = 'spinner-style';
                spinnerStyle.textContent = `
                    @keyframes spin {
                        to { transform: rotate(360deg); }
                    }
                `;
                document.head.appendChild(spinnerStyle);
            }

            document.body.appendChild(overlay);

            return {
                update: function(message, title, type = 'loading') {
                    const modalTitle = overlay.querySelector('.modal-title');
                    const modalBody = overlay.querySelector('.modal-body');
                    
                    if (type === 'success') {
                        modalTitle.innerHTML = `✅ ${title}`;
                        modalBody.innerHTML = `
                            <div style="text-align: center;">
                                <div style="font-size: 60px; margin-bottom: 15px;">✅</div>
                                <p style="line-height: 1.6; color: #4a5568; white-space: pre-wrap;">${message}</p>
                            </div>
                        `;
                        this.addFooter();
                    } else if (type === 'error') {
                        modalTitle.innerHTML = `❌ ${title}`;
                        modalBody.innerHTML = `
                            <div style="text-align: center;">
                                <div style="font-size: 60px; margin-bottom: 15px;">❌</div>
                                <p style="line-height: 1.6; color: #e53e3e; white-space: pre-wrap;">${message}</p>
                            </div>
                        `;
                        this.addFooter();
                    } else {
                        modalTitle.innerHTML = `⏳ ${title}`;
                        const messageEl = overlay.querySelector('.modal-message');
                        if (messageEl) {
                            messageEl.textContent = message;
                        }
                    }
                },
                
                addFooter: function() {
                    const container = overlay.querySelector('.modal-container');
                    let footer = container.querySelector('.modal-footer');
                    
                    if (!footer) {
                        footer = document.createElement('div');
                        footer.className = 'modal-footer';
                        footer.innerHTML = '<button class="btn btn-primary modal-confirm">确定</button>';
                        container.appendChild(footer);
                        
                        footer.querySelector('.modal-confirm').addEventListener('click', () => {
                            this.close();
                        });
                    }
                },
                
                close: function() {
                    overlay.style.animation = 'fadeOut 0.2s ease-out';
                    setTimeout(() => {
                        if (document.body.contains(overlay)) {
                            document.body.removeChild(overlay);
                        }
                    }, 200);
                }
            };
        },

        stateReview: (stateJson, chapterIndex) => {
            return new Promise((resolve) => {
                const overlay = document.createElement('div');
                overlay.className = 'modal-overlay';
                overlay.innerHTML = `
                    <div class="modal-container" style="max-width: 900px; max-height: 85vh;">
                        <div class="modal-header">
                            <div class="modal-title">🤖 第 ${chapterIndex} 章状态更新建议</div>
                            <button class="modal-close">✕</button>
                        </div>
                        <div class="modal-body" style="padding: 25px;">
                            <p style="line-height: 1.6; color: #4a5568; margin-bottom: 15px;">
                                AI已分析章节内容并生成状态更新建议，您可以直接采纳或修改后保存：
                            </p>
                            <textarea id="state-json-editor" style="
                                width: 100%;
                                height: 450px;
                                font-family: 'Consolas', 'Monaco', monospace;
                                font-size: 13px;
                                padding: 15px;
                                border: 2px solid #e2e8f0;
                                border-radius: 8px;
                                background: #f8fafc;
                                color: #2d3748;
                                resize: vertical;
                                line-height: 1.5;
                            ">${JSON.stringify(stateJson, null, 2)}</textarea>
                        </div>
                        <div class="modal-footer" style="gap: 10px;">
                            <button class="btn btn-secondary modal-skip">✗ 跳过</button>
                            <button class="btn btn-primary modal-accept">✓ 采纳并保存</button>
                        </div>
                    </div>
                `;

                document.body.appendChild(overlay);

                const textarea = overlay.querySelector('#state-json-editor');
                const close = (result) => {
                    overlay.style.animation = 'fadeOut 0.2s ease-out';
                    setTimeout(() => {
                        document.body.removeChild(overlay);
                        resolve(result);
                    }, 200);
                };

                overlay.querySelector('.modal-close').addEventListener('click', () => close({ action: 'skip' }));
                overlay.querySelector('.modal-skip').addEventListener('click', () => close({ action: 'skip' }));
                overlay.querySelector('.modal-accept').addEventListener('click', () => {
                    try {
                        const editedState = JSON.parse(textarea.value);
                        close({ action: 'accept', state: editedState });
                    } catch (e) {
                        Modal.alert('JSON格式错误，请检查语法！', '错误');
                    }
                });

                overlay.addEventListener('click', (e) => {
                    if (e.target === overlay) close({ action: 'skip' });
                });

                textarea.focus();
            });
        }
    };
})();

