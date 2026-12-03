import { createRoot } from 'react-dom/client';
import '../ui/theme.css';
import './permission.css';
import { PermissionGuide } from './Permission';

createRoot(document.getElementById('root')!).render(<PermissionGuide />);
