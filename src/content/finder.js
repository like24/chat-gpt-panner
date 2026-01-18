/**
 * Finder specific for ChatGPT DOM to locate user messages.
 */
export class MessageFinder {
    constructor() {
        // Selector for user messages.
        // As of late 2023/early 2024, user messages often have data-message-author-role="user"
        this.userMessageSelector = '[data-message-author-role="user"]';
        this._observer = null;
        this._callbacks = [];
    }

    /**
     * Scans the document for user messages.
     * @returns {Array<{element: HTMLElement, id: string, text: string}>}
     */
    findMessages() {
        const elements = document.querySelectorAll(this.userMessageSelector);
        return Array.from(elements).map((el, index) => {
            // Try to find the actual text content.
            // Usually there is a div with class 'whitespace-pre-wrap' or similar, but innerText of the root might suffice for summary.
            // We'll take the first 100 chars.
            let text = el.innerText.trim().slice(0, 100);
            return {
                element: el,
                id: `msg-${index}`, // Simple index-based ID for now
                text: text || '(No content)'
            };
        });
    }

    /**
     * Observe changes to the chat container to detect new messages.
     * @param {Function} onChange - Callback when messages might have changed.
     */
    observe(onChange) {
        this._callbacks.push(onChange);

        if (this._observer) return;

        // Observe body for subtree changes because the chat container might stick around or be remounted.
        // For performance, we might want to target 'main' if possible.
        const target = document.querySelector('main') || document.body;

        this._observer = new MutationObserver((mutations) => {
            let shouldUpdate = false;
            for (const mutation of mutations) {
                if (mutation.addedNodes.length > 0) {
                    shouldUpdate = true;
                    break;
                }
            }
            if (shouldUpdate) {
                this._notify();
            }
        });

        this._observer.observe(target, { childList: true, subtree: true });
    }

    _notify() {
        if (this._debounceTimer) clearTimeout(this._debounceTimer);
        this._debounceTimer = setTimeout(() => {
            const messages = this.findMessages();
            this._callbacks.forEach(cb => cb(messages));
        }, 500); // 500ms debounce
    }

    disconnect() {
        if (this._observer) {
            this._observer.disconnect();
            this._observer = null;
        }
        this._callbacks = [];
    }
}
