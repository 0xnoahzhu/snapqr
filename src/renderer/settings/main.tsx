import { createRoot } from 'react-dom/client';
import '../ui/theme.css';
import './settings.css';
import { SettingsWindow } from './Settings';

createRoot(document.getElementById('root')!).render(<SettingsWindow />);
