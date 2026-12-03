import { join } from 'node:path';

export const preloadPath = join(__dirname, '../preload/index.js');
export const pagePath = (name: 'panel' | 'overlay' | 'viewer' | 'device' | 'settings' | 'permission'): string => join(__dirname, '../renderer', name, 'index.html');
export const resourcePath = (file: string): string => join(__dirname, '../resources', file);
