import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './shared/query-client';
import './app/styles/style.css';
import './app/styles/theme.css';
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* browser may disallow offline mode */
    });
  });
}
