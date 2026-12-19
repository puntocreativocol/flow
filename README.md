# Punto Creativo Flow

Plataforma interna de gestión de proyectos, tareas, equipos y permisos.

## 1. Requisitos locales
- Node.js 20+
- MySQL 8 o MariaDB (por ejemplo XAMPP, Laragon o MySQL local)

## 2. Base de datos
1. Importa `database/schema.sql` en tu MySQL.
2. Importa `database/seed.sql` para cargar los datos iniciales.
3. Copia `.env.example` a `.env` y coloca tus datos de MySQL y correo SMTP.

Usuario inicial de prueba:
- Correo: `admin@puntocreativo.co`
- Clave: `Admin123*`

## 3. Probar en local (Node.js + Express)
```bash
npm install
npm run dev
```
Abre `http://localhost:3001`.

## 4. Compilar para Hostinger (PHP 8 + MySQL)
```bash
npm run build:hostinger
```
Esto genera la carpeta `dist/` con:
- Frontend compilado
- Backend PHP 8 MVC en `dist/api/`
- Reglas `.htaccess` listas para Hostinger

Sube todo el contenido de `dist/` a `public_html/` en Hostinger y renombra `.env.example` a `.env` con las credenciales de tu base de datos y SMTP de Hostinger.
