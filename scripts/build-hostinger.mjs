import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const phpSrc = path.join(root, 'php-api');
const phpDest = path.join(distDir, 'api');
const storageDest = path.join(distDir, 'storage', 'uploads');

console.log('1. Compilando frontend React + Vite...');
execSync('npm run build', { stdio: 'inherit' });

console.log('2. Copiando backend PHP 8 a dist/api...');
fs.cpSync(phpSrc, phpDest, { recursive: true });

console.log('3. Creando carpeta segura de archivos y .htaccess raíz para Hostinger...');
fs.mkdirSync(storageDest, { recursive: true });
fs.writeFileSync(path.join(distDir, 'storage', '.htaccess'), 'Order allow,deny\nDeny from all\n');

const rootHtaccess = `RewriteEngine On

# Redirigir /api/* al backend PHP 8
RewriteRule ^api/(.*)$ api/index.php [QSA,L]

# Bloquear archivos sensibles
<FilesMatch "^\\.env">
  Order allow,deny
  Deny from all
</FilesMatch>

# SPA React fallback
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.html [QSA,L]
`;
fs.writeFileSync(path.join(distDir, '.htaccess'), rootHtaccess);

console.log('4. Copiando .env.example...');
fs.copyFileSync(path.join(root, '.env.example'), path.join(distDir, '.env.example'));

console.log('Listo! Sube el contenido de la carpeta dist/ a public_html/ en Hostinger y renombra .env.example a .env.');
