-- Datos iniciales para Punto Creativo Flow
-- Clave por defecto de usuarios de prueba: Admin123*
USE punto_creativo_flow;

INSERT INTO roles (id, name, description, is_admin, permissions_json) VALUES
(1, 'Administración', 'Acceso total a todos los módulos y configuración', 1, '["newSpace","spaces","roster","columns","priorities","categories","labels","dropSpace","projects","newProject","editProject","create","edit","assign","status","priority","classify","schedule","history","remove","addChild","editChild","moveChild","deleteChild","files","preview","download","deleteFile","chat","comment","reply","mine","calendar","gantt","templates","useTemplate","newTemplate","editTemplate","delTemplate","auto","newRule","editRule","toggleRule","teams","newGroup","editGroup","newPerson","editPerson","relocate","deletePerson","roles","newRole","editRole","giveRole","inbox","desktop","stats","reports","audit","auditFilter","settings","theme","security"]'),
(2, 'Líder', 'Gestión de espacios, proyectos, tareas e informes', 0, '["spaces","projects","newProject","editProject","create","edit","assign","status","priority","classify","schedule","history","remove","addChild","editChild","moveChild","files","preview","download","chat","comment","reply","mine","calendar","gantt","templates","useTemplate","newTemplate","inbox","stats","reports"]'),
(3, 'Colaborador', 'Ejecución de tareas asignadas, subtareas y comentarios', 0, '["projects","create","edit","status","files","preview","download","chat","comment","reply","mine","calendar","gantt","templates","useTemplate","inbox"]')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO users (id, first_name, last_name, email, alias, password_hash, avatar_color, role_id, view_preference, theme_preference) VALUES
(1, 'Ana', 'Ríos', 'admin@puntocreativo.co', 'Dirección', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '#ffceac', 1, 'board', 'light'),
(2, 'Mateo', 'Gil', 'mateo@puntocreativo.co', 'Diseño', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '#c5d7ff', 2, 'board', 'light'),
(3, 'Laura', 'Díaz', 'laura@puntocreativo.co', 'Contenido', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '#d6c2fc', 3, 'list', 'light'),
(4, 'Juan', 'Ruiz', 'juan@puntocreativo.co', 'Desarrollo', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '#b8e7d5', 3, 'table', 'light'),
(5, 'Sara', 'López', 'sara@puntocreativo.co', 'Audiovisual', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '#ffcadb', 3, 'board', 'light')
ON DUPLICATE KEY UPDATE email = VALUES(email);

INSERT INTO teams (id, name, description) VALUES
(1, 'Producción creativa', 'Diseño, contenido, web y audiovisual'),
(2, 'Dirección y gestión', 'Liderazgo y seguimiento comercial')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT IGNORE INTO team_members (team_id, user_id) VALUES
(1, 2), (1, 3), (1, 4), (1, 5),
(2, 1), (2, 2);

INSERT INTO spaces (id, name, color, statuses_json, priorities_json, categories_json, labels_json, created_by) VALUES
(1, 'Estudio creativo', '#ff632f', '["Por hacer","En curso","En revisión","Completado"]', '["Alta","Media","Baja"]', '["Diseño","Contenido","Web","Estrategia","Video"]', '["Urgente","Cliente VIP","Social","Web"]', 1),
(2, 'Comercial', '#3b82f6', '["Por hacer","En curso","En revisión","Completado"]', '["Alta","Media","Baja"]', '["Estrategia","Contenido","Diseño"]', '["Propuesta","Seguimiento","Nuevo cliente"]', 1),
(3, 'Administración', '#10b981', '["Por hacer","En curso","En revisión","Completado"]', '["Alta","Media","Baja"]', '["Gestión","Estrategia"]', '["Mensual","Prioritario"]', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT IGNORE INTO space_members (space_id, user_id) VALUES
(1,1),(1,2),(1,3),(1,4),(1,5),
(2,1),(2,2),(2,3),
(3,1),(3,2);

INSERT INTO projects (id, space_id, title, folder, description, created_by) VALUES
(1, 1, 'Producción de marca Forma', 'Branding', 'Identidad visual completa y piezas de lanzamiento', 1),
(2, 2, 'Plan comercial Q1', 'Ventas', 'Propuestas y seguimiento de cuentas clave', 1),
(3, 3, 'Gestión operativa mensual', 'Interno', 'Control financiero y administrativo', 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO tasks (id, space_id, project_id, title, description, status_index, priority, category, labels_json, due_date, due_time, assignee_id, poster_id, created_by) VALUES
(1, 1, 1, 'Identidad visual para Forma', 'Definir concepto, paleta cromática y aplicaciones principales.', 0, 'Alta', 'Diseño', '["Cliente VIP"]', DATE_ADD(CURDATE(), INTERVAL 2 DAY), '16:00', 1, 1, 1),
(2, 1, 1, 'Plan de contenidos del mes', 'Calendario editorial y guiones para redes sociales.', 0, 'Media', 'Contenido', '["Social"]', DATE_ADD(CURDATE(), INTERVAL 4 DAY), '18:00', 3, 0, 1),
(3, 1, 1, 'Guion para video de lanzamiento', 'Estructura narrativa y storyboard de 45 segundos.', 0, 'Baja', 'Video', '["Social"]', DATE_ADD(CURDATE(), INTERVAL 6 DAY), '15:00', 5, 0, 2),
(4, 1, NULL, 'Actualizar la página de inicio', 'Optimizar velocidad, textos y formulario de contacto.', 1, 'Alta', 'Web', '["Web","Urgente"]', CURDATE(), '17:00', 2, 0, 1),
(5, 1, NULL, 'Diseño de empaque Botánica', 'Troquel, etiquetas frontales y acabados.', 1, 'Media', 'Diseño', '["Cliente VIP"]', DATE_ADD(CURDATE(), INTERVAL 3 DAY), '14:00', 5, 2, 2),
(6, 1, NULL, 'Revisar carrusel de Instagram', 'Ajustar tipografía y contraste en slides 2 y 4.', 2, 'Alta', 'Contenido', '["Social"]', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '12:00', 3, 0, 1),
(7, 1, NULL, 'Manual de marca Horizonte', 'Versión final en PDF interactivo para entrega.', 3, 'Baja', 'Diseño', '["Cliente VIP"]', DATE_SUB(CURDATE(), INTERVAL 1 DAY), '17:00', 4, 3, 1),
(8, 2, 2, 'Preparar propuesta comercial', 'Cotización de servicios trimestrales.', 0, 'Media', 'Estrategia', '["Propuesta"]', DATE_ADD(CURDATE(), INTERVAL 3 DAY), '11:00', 1, 0, 1),
(9, 3, 3, 'Revisar pagos del mes', 'Conciliación de proveedores y nómina.', 1, 'Alta', 'Gestión', '["Mensual"]', DATE_ADD(CURDATE(), INTERVAL 2 DAY), '16:00', 1, 0, 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO templates (id, space_id, title, category, priority, description, subtasks_json, created_by) VALUES
(1, 1, 'Identidad de marca', 'Diseño', 'Alta', 'Proceso estándar para nuevos proyectos de branding', '["Definir el concepto","Elegir paleta y tipografía","Preparar manual"]', 1),
(2, 1, 'Campaña en redes', 'Contenido', 'Media', 'Flujo de lanzamiento para campañas mensuales', '["Definir objetivo y público","Redactar textos","Programar publicaciones"]', 1),
(3, 1, 'Lanzamiento web', 'Web', 'Alta', 'Checklist técnico previo a publicar sitio', '["Revisar enlaces","Validar versión móvil","Publicar"]', 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO automations (id, space_id, title, trigger_status, target_priority, is_enabled, created_by) VALUES
(1, 1, 'Subir prioridad en revisión', 'En revisión', 'Alta', 1, 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO app_settings (setting_key, setting_value) VALUES
('company_name', 'Grupo Empresarial Punto Creativo SAS'),
('app_title', 'Punto Creativo Flow')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
