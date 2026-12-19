import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {preloadRecipeCardImages} from './utils/recipeCardAssets.ts';

preloadRecipeCardImages();

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
  } else {
    try {
      registerSW({
        immediate: true,
        onRegisterError() {
          // Ignore registration errors in sandboxed iframes without SW origin permissions
        },
      });
    } catch {
      // Safe fallback if service worker registration is blocked
    }
  }
}

createRoot(document.getElementById('root')!).render(<App />);
