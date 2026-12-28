import { defineConfig } from 'vite';

// Relative asset paths, so the same build works at a domain root and under /travel-year/.
export default defineConfig({ base: './' });
