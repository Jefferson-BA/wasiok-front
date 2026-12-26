import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './common/components.css';
import './modules/site/site.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('No se encontró el contenedor de la aplicación.');
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
