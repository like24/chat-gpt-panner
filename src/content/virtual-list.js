/**
 * A lightweight virtual list implementation.
 */
export class VirtualList {
    constructor(container, options = {}) {
        this.container = container;
        this.itemHeight = options.itemHeight || 40;
        this.renderItem = options.renderItem || ((item) => {
            const div = document.createElement('div');
            div.textContent = item.text;
            return div;
        });
        this.onItemClick = options.onItemClick || (() => { });

        this.items = [];
        this.activeIndex = -1;
        this.visibleItems = [];

        // Inner container to force scroll height
        this.scroller = document.createElement('div');
        this.scroller.style.position = 'relative';
        this.container.appendChild(this.scroller);

        this.container.addEventListener('scroll', this._onScroll.bind(this));

        // Resize observer to handle container resizing
        this.resizeObserver = new ResizeObserver(() => this._onScroll());
        this.resizeObserver.observe(this.container);
    }

    setItems(items) {
        this.items = items;
        this.scroller.style.height = `${items.length * this.itemHeight}px`;
        this._onScroll();
    }

    setActiveIndex(index) {
        if (this.activeIndex === index) return;
        this.activeIndex = index;
        this._onScroll(); // Re-render visible range to update active class
    }

    scrollToIndex(index) {
        if (index < 0 || index >= this.items.length) return;

        const itemTop = index * this.itemHeight;
        const itemBottom = itemTop + this.itemHeight;
        const scrollTop = this.container.scrollTop;
        const containerHeight = this.container.clientHeight;

        if (itemTop < scrollTop) {
            this.container.scrollTo({ top: itemTop, behavior: 'smooth' });
        } else if (itemBottom > scrollTop + containerHeight) {
            this.container.scrollTo({ top: itemBottom - containerHeight, behavior: 'smooth' });
        }
    }

    _onScroll() {
        const scrollTop = this.container.scrollTop;
        const containerHeight = this.container.clientHeight;

        const startIndex = Math.floor(scrollTop / this.itemHeight);
        const endIndex = Math.min(
            this.items.length,
            Math.ceil((scrollTop + containerHeight) / this.itemHeight)
        );

        // Add a small buffer
        const buffer = 5;
        const renderStart = Math.max(0, startIndex - buffer);
        const renderEnd = Math.min(this.items.length, endIndex + buffer);

        this._renderRange(renderStart, renderEnd);
    }

    _renderRange(start, end) {
        // Clear current content
        this.scroller.innerHTML = ''; // efficient enough for small visible range

        const fragment = document.createDocumentFragment();

        for (let i = start; i < end; i++) {
            const item = this.items[i];
            const isSelected = (i === this.activeIndex);
            const node = this.renderItem(item, i, isSelected);
            node.style.position = 'absolute';
            node.style.top = `${i * this.itemHeight}px`;
            node.style.left = '0';
            node.style.width = '100%';
            node.style.height = `${this.itemHeight}px`;

            node.addEventListener('click', () => this.onItemClick(item, i));

            fragment.appendChild(node);
        }

        this.scroller.appendChild(fragment);
    }
}
