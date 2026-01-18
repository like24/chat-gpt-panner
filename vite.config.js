import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        content: resolve(__dirname, 'src/content/index.js'),
      },
      output: {
        entryFileNames: 'content.js',
        assetFileNames: 'styles.css', // Fix output name for css
        format: 'iife', // Use IIFE for content script to avoid global scope pollution
        name: 'ChatGPTPanner'
      }
    },
    outDir: 'dist',
    emptyOutDir: true
  }
});
