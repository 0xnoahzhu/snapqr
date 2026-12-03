import { createRoot } from 'react-dom/client';
import '../ui/theme.css';
import './device.css';
import { DeviceUi } from './Device';

createRoot(document.getElementById('root')!).render(<DeviceUi />);
