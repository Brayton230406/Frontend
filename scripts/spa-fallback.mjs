// GitHub Pages no reescribe rutas: copia index.html como 404.html para que las rutas de la SPA carguen al recargar.
import { copyFileSync } from 'node:fs';
copyFileSync('dist/index.html', 'dist/404.html');
