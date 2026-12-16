import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `BASE_PATH` lets the deploy pipeline build for a subdirectory (e.g. `/auer/`)
// without editing this file. Defaults to the domain root. Asset URLs, the WASM
// file included, are all relative to it.
export default defineConfig({
  plugins: [react()],
  base: process.env.BASE_PATH || '/',
});
