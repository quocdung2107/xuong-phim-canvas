import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' để bản build mở được trong Electron qua file://
export default defineConfig({
  base: './',
  plugins: [react()],
});
