import { createRoot } from 'react-dom/client';
import { ligarServidorFalso } from './servidor';
import '@/index.css';

// The fake server goes in before the app makes its first request.
ligarServidorFalso();
const { default: App } = await import('@/App');
createRoot(document.getElementById('root')!).render(<App />);
