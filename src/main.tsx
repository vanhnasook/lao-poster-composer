import './domain/zodConfig';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@fontsource/noto-sans-lao/400.css';
import '@fontsource/noto-sans-lao/500.css';
import '@fontsource/noto-sans-lao/600.css';
import '@fontsource/noto-sans-lao/700.css';
import '@fontsource/noto-sans-lao/800.css';
import '@fontsource/noto-sans-lao/900.css';

import '@fontsource/noto-sans-lao-looped/400.css';
import '@fontsource/noto-sans-lao-looped/500.css';
import '@fontsource/noto-sans-lao-looped/600.css';
import '@fontsource/noto-sans-lao-looped/700.css';
import '@fontsource/noto-sans-lao-looped/800.css';
import '@fontsource/noto-sans-lao-looped/900.css';

import '@fontsource/noto-serif-lao/400.css';
import '@fontsource/noto-serif-lao/500.css';
import '@fontsource/noto-serif-lao/600.css';
import '@fontsource/noto-serif-lao/700.css';
import '@fontsource/noto-serif-lao/800.css';
import '@fontsource/noto-serif-lao/900.css';

import '@fontsource/phetsarath/400.css';
import '@fontsource/phetsarath/700.css';

import './index.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
