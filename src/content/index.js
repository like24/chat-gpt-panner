import './styles.css';
import { Panel } from './panel.js';

console.log('[ChatGPT Panner] Loaded');

// Wait for body to be ready just in case
if (document.body) {
    new Panel();
} else {
    window.addEventListener('DOMContentLoaded', () => {
        new Panel();
    });
}
