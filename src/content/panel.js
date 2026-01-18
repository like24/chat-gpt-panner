import { VirtualList } from './virtual-list.js';
import { MessageFinder } from './finder.js';

export class Panel {
    constructor() {
        this.isVisible = false;
        this.finder = new MessageFinder();
        this.messages = [];
        this.root = null;
        this.list = null;
        this._intObserver = null;
        this.toggleBtn = null;
        this._init();
        this._initToggle();
    }

    _initToggle() {
        this.toggleBtn = document.createElement('div');
        this.toggleBtn.className = 'chatgpt-panner-toggle';
        this.toggleBtn.style.display = 'none'; // Hidden by default until messages > 5

        const img = document.createElement('img');
        // Use chrome.runtime.getURL if available, otherwise fallback (for dev/testing)
        try {
            img.src = chrome.runtime.getURL('icon.png');
        } catch (e) {
            img.src = ''; // Fallback or placeholder
        }

        this.toggleBtn.appendChild(img);
        document.body.appendChild(this.toggleBtn);

        // Drag Logic
        let isDragging = false;
        let startX, startY;
        let initialLeft, initialTop;

        const onMouseDown = (e) => {
            isDragging = false;
            startX = e.clientX;
            startY = e.clientY;

            const rect = this.toggleBtn.getBoundingClientRect();
            initialLeft = rect.left;
            initialTop = rect.top;

            // Remove bottom/right positioning and switch to top/left for dragging
            this.toggleBtn.style.bottom = 'auto';
            this.toggleBtn.style.right = 'auto';
            this.toggleBtn.style.left = `${initialLeft}px`;
            this.toggleBtn.style.top = `${initialTop}px`;

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
            e.preventDefault(); // Prevent text selection
        };

        const onMouseMove = (e) => {
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;

            if (!isDragging && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
                isDragging = true;
            }

            if (isDragging) {
                this.toggleBtn.style.left = `${initialLeft + dx}px`;
                this.toggleBtn.style.top = `${initialTop + dy}px`;
            }
        };

        const onMouseUp = (e) => {
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);

            if (!isDragging) {
                this.toggle();
            }
        };

        this.toggleBtn.addEventListener('mousedown', onMouseDown);
    }

    _init() {
        // Create root element
        this.root = document.createElement('div');
        this.root.className = 'chatgpt-panner-root chatgpt-panner-hidden';

        // Header
        const header = document.createElement('div');
        header.className = 'chatgpt-panner-header';
        header.innerHTML = `
            <span>消息导航</span>
            <span style="font-size: 10px; opacity: 0.6;">Cmd+H</span>
        `;
        this.root.appendChild(header);

        // Content Area
        const content = document.createElement('div');
        content.className = 'chatgpt-panner-content';
        this.root.appendChild(content);

        document.body.appendChild(this.root);

        // Initialize Virtual List
        this.list = new VirtualList(content, {
            itemHeight: 36, // Updated to match new CSS
            renderItem: (item, index, isSelected) => {
                const el = document.createElement('div');
                el.className = `chatgpt-panner-item ${isSelected ? 'chatgpt-panner-item-active' : ''}`;
                el.innerHTML = `
                    <span class="chatgpt-panner-item-idx">#${index + 1}</span>
                    <span class="chatgpt-panner-item-text">${item.text}</span>
                `;
                return el;
            },
            onItemClick: (item) => {
                this.scrollToMessage(item);
            }
        });

        // Shortcuts
        document.addEventListener('keydown', (e) => {
            // Support Command+H (Mac) or Ctrl+H (Windows)
            if ((e.metaKey || e.ctrlKey) && e.code === 'KeyH') {
                e.preventDefault(); // Try to prevent default browser/OS action (Hide Window)
                this.toggle();
            }
        });

        // Observe DOM for new messages
        this.finder.observe((msgs) => {
            const oldLength = this.messages.length;
            this.messages = msgs;
            this.list.setItems(this.messages);

            // Re-setup intersection observer with new elements
            this._setupIntersectionObserver();

            // Toggle button visibility based on message count
            if (this.toggleBtn) {
                this.toggleBtn.style.display = msgs.length > 5 ? 'flex' : 'none';
            }

            // If new messages added and panel is visible, scroll to bottom
            if (this.isVisible && msgs.length > oldLength) {
                setTimeout(() => {
                    this.list.container.scrollTop = this.list.container.scrollHeight;
                }, 0);
            }
        });

        // URL Change Observer (Simulated)
        let lastUrl = location.href;
        setInterval(() => {
            const currentUrl = location.href;
            if (currentUrl !== lastUrl) {
                lastUrl = currentUrl;
                // Chat switched - hide panel
                if (this.isVisible) {
                    this.toggle(false);
                }
                // Also clear messages potentially? 
                // Finder will update them eventually, but good to reset state
                this.messages = [];
                this.list.setItems([]);
            }
        }, 1000); // Check every second
    }

    _setupIntersectionObserver() {
        if (this._intObserver) {
            this._intObserver.disconnect();
        }

        // Map element -> index
        const elementToIndex = new Map();
        this.messages.forEach((m, i) => elementToIndex.set(m.element, i));

        this._intObserver = new IntersectionObserver((entries) => {
            // Find valid visible entries
            let minIndex = Infinity;
            let found = false;

            // We need to track visibility of ALL items.
            // But intersection observer only gives changes.
            // So we need to maintain state of "what is visible".
            // However, a simpler heuristic: find the first intersecting entry from this batch
            // that is intersecting and closest to top? 
            // Actually, we should just query "active" based on viewport.

            // To do this robustly without maintaining complex state:
            // Let's just use the entries. Ideally we want the one "most visible" or "top most visible".
            // Since IntersectionObserver fires for changes, we might miss the "current state" of others.
            // BUT, usually we scroll linearly.

            // Alternative: On scroll of window/container, find active.
            // Window scroll event might be throttled.
            // Let's use IntersectionObserver to detect *entrance*.

            // Let's try to maintain a Set of visible indices.
            if (!this._visibleIndices) this._visibleIndices = new Set();

            entries.forEach(entry => {
                const index = elementToIndex.get(entry.target);
                if (index !== undefined) {
                    if (entry.isIntersecting) {
                        this._visibleIndices.add(index);
                    } else {
                        this._visibleIndices.delete(index);
                    }
                }
            });

            if (this._visibleIndices.size > 0) {
                // Active is the smallest index that is visible
                const activeIndex = Math.min(...this._visibleIndices);
                if (activeIndex !== Infinity) {
                    this.list.setActiveIndex(activeIndex);
                    // Also auto-scroll panel to this index
                    if (this.isVisible) {
                        this.list.scrollToIndex(activeIndex);
                    }
                }
            }

        }, {
            root: null, // viewport
            threshold: 0.1, // trigger when 10% visible
            rootMargin: "-10% 0px -50% 0px" // Bias towards top half of screen
        });

        this.messages.forEach(m => {
            if (m.element) this._intObserver.observe(m.element);
        });
    }


    toggle(forceState) {
        this.isVisible = forceState !== undefined ? forceState : !this.isVisible;

        if (this.isVisible) {
            this.root.classList.remove('chatgpt-panner-hidden');
            // Refresh list when opening
            this.messages = this.finder.findMessages();
            this.list.setItems(this.messages);

            // Scroll list to bottom to show latest
            setTimeout(() => {
                this.list.container.scrollTop = this.list.container.scrollHeight;
            }, 0);
        } else {
            this.root.classList.add('chatgpt-panner-hidden');
        }
    }

    scrollToMessage(item) {
        if (item.element) {
            item.element.scrollIntoView({ behavior: 'smooth', block: 'center' });

            // Add a temporary highlight effect
            const originalTransition = item.element.style.transition;
            const originalBg = item.element.style.backgroundColor;

            item.element.style.transition = 'background-color 1s';
            item.element.style.backgroundColor = 'rgba(255, 255, 0, 0.2)';

            setTimeout(() => {
                item.element.style.backgroundColor = originalBg;
                setTimeout(() => {
                    item.element.style.transition = originalTransition;
                }, 1000);
            }, 1500);
        }
    }
}
