import { createRoot } from 'react-dom/client';
import '../ui/theme.css';
import './viewer.css';
import { Viewer } from './Viewer';

createRoot(document.getElementById('root')!).render(<Viewer />);
