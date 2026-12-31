import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

// Split stable runtime/data from app code. Vite preloads the startup chunks;
// the service worker already precaches the JS/CSS referenced by index.html.
export default defineConfig({base:'./',plugins:[react()],build:{rollupOptions:{output:{manualChunks(id){
 if(id.includes('/node_modules/@tanstack/'))return 'query';
 if(/\/node_modules\/(?:react|react-dom|scheduler)\//.test(id))return 'react';
 if(id.includes('/src/features/food-safety/data/off-taxonomy.json'))return 'catalog';
}}}}});
