import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import session from 'express-session';
import mysql, { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

declare module 'express-session' {
  interface SessionData {
    userId?: number;
  }
}

const app = express();
const PORT = Number(process.env.PORT || 3001);
const UPLOAD_DIR = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'storage/uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Accept Hostinger's connection URL as well as the individual DB settings.
function urlDatabaseConfig() {
  try {
    const url = new URL(process.env.DATABASE_URL || '');
    if (url.protocol !== 'mysql:' || !url.hostname || !url.username || !url.password) return null;
    const database = decodeURIComponent(url.pathname.slice(1));
    if (!database) return null;
    return {
      host: url.hostname,
      port: Number(url.port || 3306),
      database,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
    };
  } catch { return null; }
}
const configuredUrl = urlDatabaseConfig();
const hasDbFields = Boolean(process.env.DB_USER && process.env.DB_NAME && (process.env.DB_PASS || process.env.DB_PASSWORD));
const configuredDb = 'u434794329_flowpc';
const configuredDbUser = 'u434794329_adminflowpc';
const useHostedUrl = configuredUrl?.user === configuredDbUser && configuredUrl.database === configuredDb;
const useDbFields = hasDbFields && !useHostedUrl;
console.info('Flow DB configuration: ' + (useHostedUrl ? 'assigned database URL' : useDbFields ? (process.env.DB_USER === configuredDbUser && process.env.DB_NAME === configuredDb ? 'assigned database fields' : 'fields do not match assigned database') : configuredUrl ? 'connection URL does not match assigned database' : 'not available'));
const pool: Pool = mysql.createPool({
  ...(useDbFields || !configuredUrl ? {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME || 'punto_creativo_flow',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || process.env.DB_PASSWORD || '',
  } : configuredUrl),
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
});

app.use(express.json({ limit: '10mb' }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'punto_creativo_dev_secret_change_me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  }),
);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).slice(0, 12);
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
});

interface AuthUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  alias: string;
  avatar_color: string;
  role_id: number;
  role_name: string;
  is_admin: boolean;
  permissions: string[];
  view_preference: 'board' | 'list' | 'table' | 'grid';
  theme_preference: 'light' | 'dark';
}

function parseJson<T>(val: unknown, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return val as T;
}

async function getAuthUser(userId?: number): Promise<AuthUser | null> {
  if (!userId) return null;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT u.id, u.first_name, u.last_name, u.email, u.alias, u.avatar_color,
            u.role_id, u.view_preference, u.theme_preference, u.is_active,
            r.name AS role_name, r.is_admin, r.permissions_json
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.id = ? AND u.is_active = 1`,
    [userId],
  );
  if (!rows.length) return null;
  const r = rows[0];
  return {
    id: r.id,
    first_name: r.first_name,
    last_name: r.last_name,
    email: r.email,
    alias: r.alias || '',
    avatar_color: r.avatar_color || '#ffceac',
    role_id: r.role_id,
    role_name: r.role_name,
    is_admin: Boolean(r.is_admin),
    permissions: parseJson<string[]>(r.permissions_json, []),
    view_preference: r.view_preference || 'board',
    theme_preference: r.theme_preference || 'light',
  };
}

function hasPermission(user: AuthUser, perm: string): boolean {
  return user.is_admin || user.permissions.includes(perm);
}

async function userInSpace(user: AuthUser, spaceId: number): Promise<boolean> {
  if (user.is_admin) return true;
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT 1 FROM space_members WHERE space_id = ? AND user_id = ?',
    [spaceId, user.id],
  );
  return rows.length > 0;
}

async function writeAudit(user: AuthUser, action: string, detail = '', spaceId: number | null = null) {
  const fullName = `${user.first_name} ${user.last_name}`.trim();
  await pool.query(
    'INSERT INTO audit_logs (user_id, user_name, space_id, action, detail) VALUES (?, ?, ?, ?, ?)',
    [user.id, fullName, spaceId, action, detail.slice(0, 250)],
  );
}

async function notifyUser(userId: number, title: string, body = '', linkHash = '') {
  await pool.query(
    'INSERT INTO notifications (user_id, title, body, link_hash) VALUES (?, ?, ?, ?)',
    [userId, title.slice(0, 160), body.slice(0, 250), linkHash],
  );
}

async function sendSmtpEmail(to: string, subject: string, html: string): Promise<{ sent: boolean; message: string }> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) {
    return { sent: false, message: 'SMTP no configurado en .env' };
  }
  try {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 465),
      secure: process.env.SMTP_SECURE !== 'false',
      auth: { user, pass },
    });
    await transporter.sendMail({
      from: `"${process.env.SMTP_FROM_NAME || 'Punto Creativo Flow'}" <${process.env.SMTP_FROM_EMAIL || user}>`,
      to,
      subject,
      html,
    });
    return { sent: true, message: 'Correo enviado' };
  } catch (err) {
    return { sent: false, message: err instanceof Error ? err.message : 'Error SMTP' };
  }
}

interface AuthedRequest extends Request {
  authUser?: AuthUser;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const user = await getAuthUser(req.session.userId);
    if (!user) {
      res.status(401).json({ error: 'Sesión no iniciada o expirada' });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    res.status(500).json({ error: 'Error al validar sesión' });
  }
}

function requirePerm(perm: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser || !hasPermission(req.authUser, perm)) {
      res.status(403).json({ error: 'No tienes permiso para realizar esta acción' });
      return;
    }
    next();
  };
}

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, engine: 'node', db: true });
  } catch (err) {
    res.status(500).json({ ok: false, engine: 'node', db: false, error: 'Base de datos no disponible' });
  }
});

// Auth endpoints
app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      res.status(400).json({ error: 'Ingresa tu correo y contraseña' });
      return;
    }
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id, password_hash, is_active FROM users WHERE LOWER(email) = ?',
      [email],
    );
    if (!rows.length || !rows[0].is_active) {
      res.status(401).json({ error: 'Correo o contraseña incorrectos' });
      return;
    }
    const valid = await bcrypt.compare(password, rows[0].password_hash);
    if (!valid) {
      res.status(401).json({ error: 'Correo o contraseña incorrectos' });
      return;
    }
    req.session.userId = rows[0].id;
    const user = await getAuthUser(rows[0].id);
    if (user) await writeAudit(user, 'Inició sesión', user.email);
    res.json({ user });
  } catch {
    res.status(500).json({ error: 'No se pudo iniciar sesión' });
  }
});

app.post('/api/auth/logout', requireAuth, async (req: AuthedRequest, res) => {
  if (req.authUser) await writeAudit(req.authUser, 'Cerró sesión', req.authUser.email);
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.authUser });
});

app.patch('/api/auth/preferences', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const viewPref = ['board', 'list', 'table', 'grid'].includes(req.body?.view_preference)
    ? req.body.view_preference
    : user.view_preference;
  const themePref = ['light', 'dark'].includes(req.body?.theme_preference)
    ? req.body.theme_preference
    : user.theme_preference;
  await pool.query('UPDATE users SET view_preference = ?, theme_preference = ? WHERE id = ?', [
    viewPref,
    themePref,
    user.id,
  ]);
  const updated = await getAuthUser(user.id);
  res.json({ user: updated });
});

// Bootstrap data
app.get('/api/bootstrap', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const user = req.authUser!;
    const [spacesRows] = await pool.query<RowDataPacket[]>('SELECT * FROM spaces ORDER BY id ASC');
    const [spaceMembersRows] = await pool.query<RowDataPacket[]>('SELECT space_id, user_id FROM space_members');

    const memberMap = new Map<number, number[]>();
    for (const sm of spaceMembersRows) {
      const arr = memberMap.get(sm.space_id) || [];
      arr.push(sm.user_id);
      memberMap.set(sm.space_id, arr);
    }

    const spaces = spacesRows
      .map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        statuses: parseJson<string[]>(s.statuses_json, ['Por hacer', 'En curso', 'En revisión', 'Completado']),
        priorities: parseJson<string[]>(s.priorities_json, ['Alta', 'Media', 'Baja']),
        categories: parseJson<string[]>(s.categories_json, ['Diseño', 'Contenido', 'Web', 'Estrategia', 'Video']),
        labels: parseJson<string[]>(s.labels_json, []),
        member_ids: memberMap.get(s.id) || [],
      }))
      .filter((s) => user.is_admin || s.member_ids.includes(user.id));

    const allowedSpaceIds = spaces.map((s) => s.id);
    const spacePlaceholder = allowedSpaceIds.length ? allowedSpaceIds.map(() => '?').join(',') : '0';

    const [projectsRows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM projects WHERE space_id IN (${spacePlaceholder}) ORDER BY id DESC`,
      allowedSpaceIds.length ? allowedSpaceIds : [],
    );

    const [tasksRows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM tasks WHERE space_id IN (${spacePlaceholder}) ORDER BY id DESC`,
      allowedSpaceIds.length ? allowedSpaceIds : [],
    );

    const [commentsRows] = await pool.query<RowDataPacket[]>(
      `SELECT c.*, CONCAT(u.first_name, ' ', u.last_name) AS author_name, u.avatar_color
       FROM task_comments c
       LEFT JOIN users u ON u.id = c.user_id
       JOIN tasks t ON t.id = c.task_id
       WHERE t.space_id IN (${spacePlaceholder})
       ORDER BY c.created_at ASC`,
      allowedSpaceIds.length ? allowedSpaceIds : [],
    );

    const [attachRows] = await pool.query<RowDataPacket[]>(
      `SELECT a.id, a.task_id, a.user_id, a.original_name, a.mime_type, a.size_bytes, a.created_at
       FROM task_attachments a
       JOIN tasks t ON t.id = a.task_id
       WHERE t.space_id IN (${spacePlaceholder})
       ORDER BY a.created_at DESC`,
      allowedSpaceIds.length ? allowedSpaceIds : [],
    );

    const [usersRows] = await pool.query<RowDataPacket[]>(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.alias, u.avatar_color, u.role_id, u.is_active,
              r.name AS role_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.is_active = 1
       ORDER BY u.id ASC`,
    );

    const [teamsRows] = await pool.query<RowDataPacket[]>('SELECT * FROM teams ORDER BY id ASC');
    const [teamMembersRows] = await pool.query<RowDataPacket[]>('SELECT team_id, user_id FROM team_members');
    const teamMap = new Map<number, number[]>();
    for (const tm of teamMembersRows) {
      const arr = teamMap.get(tm.team_id) || [];
      arr.push(tm.user_id);
      teamMap.set(tm.team_id, arr);
    }

    const [rolesRows] = await pool.query<RowDataPacket[]>('SELECT * FROM roles ORDER BY id ASC');
    const [tplRows] = await pool.query<RowDataPacket[]>('SELECT * FROM templates ORDER BY id DESC');
    const [autoRows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM automations WHERE space_id IN (${spacePlaceholder}) ORDER BY id DESC`,
      allowedSpaceIds.length ? allowedSpaceIds : [],
    );
    const [notifRows] = await pool.query<RowDataPacket[]>(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      [user.id],
    );
    const [settingsRows] = await pool.query<RowDataPacket[]>('SELECT setting_key, setting_value FROM app_settings');

    const settings: Record<string, string> = {};
    for (const s of settingsRows) settings[s.setting_key] = s.setting_value;

    res.json({
      spaces,
      projects: projectsRows,
      tasks: tasksRows.map((t) => ({
        ...t,
        labels: parseJson<string[]>(t.labels_json, []),
        due_date: t.due_date ? String(t.due_date).slice(0, 10) : '',
      })),
      comments: commentsRows,
      attachments: attachRows,
      users: usersRows,
      teams: teamsRows.map((t) => ({ ...t, member_ids: teamMap.get(t.id) || [] })),
      roles: rolesRows.map((r) => ({
        ...r,
        is_admin: Boolean(r.is_admin),
        permissions: parseJson<string[]>(r.permissions_json, []),
      })),
      templates: tplRows.map((tpl) => ({
        ...tpl,
        subtasks: parseJson<string[]>(tpl.subtasks_json, []),
      })),
      automations: autoRows.map((a) => ({ ...a, is_enabled: Boolean(a.is_enabled) })),
      notifications: notifRows.map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
      settings,
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al cargar datos del sistema' });
  }
});

// Spaces
app.post('/api/spaces', requireAuth, requirePerm('newSpace'), async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const name = String(req.body?.name || '').trim();
  if (!name) return void res.status(400).json({ error: 'El nombre es obligatorio' });

  const statuses = req.body?.statuses || ['Por hacer', 'En curso', 'En revisión', 'Completado'];
  const priorities = req.body?.priorities || ['Alta', 'Media', 'Baja'];
  const categories = req.body?.categories || ['Diseño', 'Contenido', 'Web', 'Estrategia', 'Video'];
  const labels = req.body?.labels || ['Urgente', 'Cliente VIP'];
  const memberIds: number[] = Array.isArray(req.body?.member_ids) ? req.body.member_ids : [user.id];
  if (!memberIds.includes(user.id)) memberIds.push(user.id);

  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO spaces (name, color, statuses_json, priorities_json, categories_json, labels_json, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      req.body?.color || '#ff632f',
      JSON.stringify(statuses),
      JSON.stringify(priorities),
      JSON.stringify(categories),
      JSON.stringify(labels),
      user.id,
    ],
  );
  for (const uid of memberIds) {
    await pool.query('INSERT IGNORE INTO space_members (space_id, user_id) VALUES (?, ?)', [result.insertId, uid]);
  }
  await writeAudit(user, 'Creó espacio', name, result.insertId);
  res.json({ id: result.insertId });
});

app.put('/api/spaces/:id', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const spaceId = Number(req.params.id);
  const canEditSpace = ['spaces', 'columns', 'priorities', 'categories', 'labels', 'roster'].some((p) =>
    hasPermission(user, p),
  );
  if (!canEditSpace || !(await userInSpace(user, spaceId))) {
    return void res.status(403).json({ error: 'Sin permiso para editar este espacio' });
  }
  const name = String(req.body?.name || '').trim();
  if (!name) return void res.status(400).json({ error: 'Nombre requerido' });

  await pool.query(
    `UPDATE spaces SET name = ?, color = ?, statuses_json = ?, priorities_json = ?, categories_json = ?, labels_json = ?
     WHERE id = ?`,
    [
      name,
      req.body?.color || '#ff632f',
      JSON.stringify(req.body?.statuses || ['Por hacer', 'En curso', 'En revisión', 'Completado']),
      JSON.stringify(req.body?.priorities || ['Alta', 'Media', 'Baja']),
      JSON.stringify(req.body?.categories || ['Diseño', 'Contenido']),
      JSON.stringify(req.body?.labels || []),
      spaceId,
    ],
  );
  if (hasPermission(user, 'roster') && Array.isArray(req.body?.member_ids)) {
    await pool.query('DELETE FROM space_members WHERE space_id = ?', [spaceId]);
    for (const uid of req.body.member_ids) {
      await pool.query('INSERT IGNORE INTO space_members (space_id, user_id) VALUES (?, ?)', [spaceId, Number(uid)]);
    }
  }
  await writeAudit(user, 'Actualizó espacio', name, spaceId);
  res.json({ ok: true });
});

app.delete('/api/spaces/:id', requireAuth, requirePerm('dropSpace'), async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const spaceId = Number(req.params.id);
  await pool.query('DELETE FROM spaces WHERE id = ?', [spaceId]);
  await writeAudit(user, 'Eliminó espacio', `#${spaceId}`);
  res.json({ ok: true });
});

// Projects
app.post('/api/projects', requireAuth, requirePerm('newProject'), async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const spaceId = Number(req.body?.space_id);
  if (!(await userInSpace(user, spaceId))) return void res.status(403).json({ error: 'Sin acceso al espacio' });
  const title = String(req.body?.title || '').trim();
  if (!title) return void res.status(400).json({ error: 'Nombre de proyecto requerido' });
  const [result] = await pool.query<ResultSetHeader>(
    'INSERT INTO projects (space_id, title, folder, description, created_by) VALUES (?, ?, ?, ?, ?)',
    [spaceId, title, req.body?.folder || 'General', req.body?.description || '', user.id],
  );
  await writeAudit(user, 'Creó proyecto', title, spaceId);
  res.json({ id: result.insertId });
});

app.put('/api/projects/:id', requireAuth, requirePerm('editProject'), async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const id = Number(req.params.id);
  const title = String(req.body?.title || '').trim();
  await pool.query('UPDATE projects SET title = ?, folder = ?, description = ?, space_id = ? WHERE id = ?', [
    title,
    req.body?.folder || 'General',
    req.body?.description || '',
    Number(req.body?.space_id),
    id,
  ]);
  await writeAudit(user, 'Editó proyecto', title, Number(req.body?.space_id));
  res.json({ ok: true });
});

app.delete('/api/projects/:id', requireAuth, requirePerm('editProject'), async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  await pool.query('DELETE FROM projects WHERE id = ?', [Number(req.params.id)]);
  await writeAudit(user, 'Eliminó proyecto', `#${req.params.id}`);
  res.json({ ok: true });
});

// Tasks
app.post('/api/tasks', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const isChild = Boolean(req.body?.parent_task_id);
  if (!hasPermission(user, isChild ? 'addChild' : 'create')) {
    return void res.status(403).json({ error: 'Sin permiso para crear tareas' });
  }
  const spaceId = Number(req.body?.space_id);
  if (!(await userInSpace(user, spaceId))) return void res.status(403).json({ error: 'Sin acceso al espacio' });
  const title = String(req.body?.title || '').trim();
  if (!title) return void res.status(400).json({ error: 'El título es obligatorio' });

  const assigneeId = req.body?.assignee_id ? Number(req.body.assignee_id) : null;
  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO tasks (space_id, project_id, parent_task_id, title, description, status_index, priority, category, labels_json, due_date, due_time, assignee_id, team_id, poster_id, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      spaceId,
      req.body?.project_id ? Number(req.body.project_id) : null,
      req.body?.parent_task_id ? Number(req.body.parent_task_id) : null,
      title,
      req.body?.description || '',
      Number(req.body?.status_index || 0),
      req.body?.priority || 'Media',
      req.body?.category || 'Diseño',
      JSON.stringify(Array.isArray(req.body?.labels) ? req.body.labels : []),
      req.body?.due_date || null,
      req.body?.due_time || '17:00',
      assigneeId,
      req.body?.team_id ? Number(req.body.team_id) : null,
      Number(req.body?.poster_id || 0),
      user.id,
    ],
  );
  if (assigneeId && assigneeId !== user.id) {
    await notifyUser(assigneeId, 'Nueva tarea asignada', title, `#space/${spaceId}`);
  }
  await writeAudit(user, isChild ? 'Creó subtarea' : 'Creó tarea', title, spaceId);
  res.json({ id: result.insertId });
});

app.put('/api/tasks/:id', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const taskId = Number(req.params.id);
  const [existingRows] = await pool.query<RowDataPacket[]>('SELECT * FROM tasks WHERE id = ?', [taskId]);
  if (!existingRows.length) return void res.status(404).json({ error: 'Tarea no encontrada' });
  const existing = existingRows[0];

  if (!(await userInSpace(user, existing.space_id))) {
    return void res.status(403).json({ error: 'Sin acceso a este espacio' });
  }

  let newPriority = req.body?.priority ?? existing.priority;
  const newStatus = req.body?.status_index !== undefined ? Number(req.body.status_index) : existing.status_index;

  // Apply active automations when status changes
  if (newStatus !== existing.status_index) {
    const [spaceRows] = await pool.query<RowDataPacket[]>('SELECT statuses_json FROM spaces WHERE id = ?', [existing.space_id]);
    const statuses = parseJson<string[]>(spaceRows[0]?.statuses_json, []);
    const statusName = statuses[newStatus];
    if (statusName) {
      const [rules] = await pool.query<RowDataPacket[]>(
        'SELECT target_priority FROM automations WHERE space_id = ? AND trigger_status = ? AND is_enabled = 1 LIMIT 1',
        [existing.space_id, statusName],
      );
      if (rules.length) newPriority = rules[0].target_priority;
    }
  }

  const newAssignee = req.body?.assignee_id !== undefined ? (req.body.assignee_id ? Number(req.body.assignee_id) : null) : existing.assignee_id;

  await pool.query(
    `UPDATE tasks SET
      project_id = ?, title = ?, description = ?, status_index = ?, priority = ?,
      category = ?, labels_json = ?, due_date = ?, due_time = ?, assignee_id = ?, team_id = ?, poster_id = ?
     WHERE id = ?`,
    [
      req.body?.project_id !== undefined ? (req.body.project_id ? Number(req.body.project_id) : null) : existing.project_id,
      req.body?.title ?? existing.title,
      req.body?.description ?? existing.description,
      newStatus,
      newPriority,
      req.body?.category ?? existing.category,
      JSON.stringify(req.body?.labels ?? parseJson(existing.labels_json, [])),
      req.body?.due_date !== undefined ? (req.body.due_date || null) : existing.due_date,
      req.body?.due_time ?? existing.due_time,
      newAssignee,
      req.body?.team_id !== undefined ? (req.body.team_id ? Number(req.body.team_id) : null) : existing.team_id,
      req.body?.poster_id !== undefined ? Number(req.body.poster_id) : existing.poster_id,
      taskId,
    ],
  );

  if (newAssignee && newAssignee !== existing.assignee_id && newAssignee !== user.id) {
    await notifyUser(newAssignee, 'Te asignaron una tarea', req.body?.title ?? existing.title, `#space/${existing.space_id}`);
    const [uRows] = await pool.query<RowDataPacket[]>('SELECT email, first_name FROM users WHERE id = ?', [newAssignee]);
    if (uRows.length && uRows[0].email) {
      sendSmtpEmail(
        uRows[0].email,
        `Nueva tarea asignada: ${req.body?.title ?? existing.title}`,
        `<p>Hola ${uRows[0].first_name},</p><p>Se te ha asignado la tarea <strong>${req.body?.title ?? existing.title}</strong> en Punto Creativo Flow.</p>`,
      ).catch(() => {});
    }
  }

  await writeAudit(user, 'Actualizó tarea', req.body?.title ?? existing.title, existing.space_id);
  res.json({ ok: true, priority: newPriority });
});

app.delete('/api/tasks/:id', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const taskId = Number(req.params.id);
  const [rows] = await pool.query<RowDataPacket[]>('SELECT space_id, parent_task_id, title FROM tasks WHERE id = ?', [taskId]);
  if (!rows.length) return void res.status(404).json({ error: 'Tarea no encontrada' });
  const isChild = Boolean(rows[0].parent_task_id);
  if (!hasPermission(user, isChild ? 'deleteChild' : 'remove')) {
    return void res.status(403).json({ error: 'Sin permiso para eliminar' });
  }
  await pool.query('DELETE FROM tasks WHERE id = ?', [taskId]);
  await writeAudit(user, 'Eliminó tarea', rows[0].title, rows[0].space_id);
  res.json({ ok: true });
});

// Comments
app.post('/api/tasks/:id/comments', requireAuth, requirePerm('comment'), async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const taskId = Number(req.params.id);
  const body = String(req.body?.body || '').trim();
  if (!body) return void res.status(400).json({ error: 'Escribe un comentario' });
  const [result] = await pool.query<ResultSetHeader>(
    'INSERT INTO task_comments (task_id, user_id, parent_comment_id, body) VALUES (?, ?, ?, ?)',
    [taskId, user.id, req.body?.parent_comment_id ? Number(req.body.parent_comment_id) : null, body],
  );
  await writeAudit(user, 'Comentó en tarea', body.slice(0, 80));
  res.json({ id: result.insertId });
});

// Attachments
app.post('/api/tasks/:id/attachments', requireAuth, requirePerm('files'), upload.single('file'), async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const taskId = Number(req.params.id);
  if (!req.file) return void res.status(400).json({ error: 'No se recibió archivo' });
  const [result] = await pool.query<ResultSetHeader>(
    'INSERT INTO task_attachments (task_id, user_id, original_name, stored_name, mime_type, size_bytes) VALUES (?, ?, ?, ?, ?, ?)',
    [taskId, user.id, req.file.originalname, req.file.filename, req.file.mimetype, req.file.size],
  );
  await writeAudit(user, 'Subió archivo', req.file.originalname);
  res.json({ id: result.insertId, original_name: req.file.originalname });
});

app.get('/api/attachments/:id/download', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (!hasPermission(user, 'download') && !hasPermission(user, 'preview')) {
    return void res.status(403).json({ error: 'Sin permiso para descargar archivos' });
  }
  const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM task_attachments WHERE id = ?', [Number(req.params.id)]);
  if (!rows.length) return void res.status(404).json({ error: 'Archivo no encontrado' });
  const filePath = path.join(UPLOAD_DIR, rows[0].stored_name);
  if (!fs.existsSync(filePath)) return void res.status(404).json({ error: 'Archivo físico no encontrado' });
  res.download(filePath, rows[0].original_name);
});

app.delete('/api/attachments/:id', requireAuth, requirePerm('deleteFile'), async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM task_attachments WHERE id = ?', [Number(req.params.id)]);
  if (rows.length) {
    const filePath = path.join(UPLOAD_DIR, rows[0].stored_name);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    await pool.query('DELETE FROM task_attachments WHERE id = ?', [Number(req.params.id)]);
    await writeAudit(user, 'Eliminó archivo', rows[0].original_name);
  }
  res.json({ ok: true });
});

// Templates
app.post('/api/templates', requireAuth, requirePerm('newTemplate'), async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const title = String(req.body?.title || '').trim();
  const [result] = await pool.query<ResultSetHeader>(
    'INSERT INTO templates (space_id, title, category, priority, description, subtasks_json, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      req.body?.space_id ? Number(req.body.space_id) : null,
      title,
      req.body?.category || 'Diseño',
      req.body?.priority || 'Media',
      req.body?.description || '',
      JSON.stringify(Array.isArray(req.body?.subtasks) ? req.body.subtasks : []),
      user.id,
    ],
  );
  await writeAudit(user, 'Creó plantilla', title);
  res.json({ id: result.insertId });
});

app.delete('/api/templates/:id', requireAuth, requirePerm('delTemplate'), async (req: AuthedRequest, res) => {
  await pool.query('DELETE FROM templates WHERE id = ?', [Number(req.params.id)]);
  await writeAudit(req.authUser!, 'Eliminó plantilla', `#${req.params.id}`);
  res.json({ ok: true });
});

// Automations
app.post('/api/automations', requireAuth, requirePerm('newRule'), async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const [result] = await pool.query<ResultSetHeader>(
    'INSERT INTO automations (space_id, title, trigger_status, target_priority, is_enabled, created_by) VALUES (?, ?, ?, ?, 1, ?)',
    [Number(req.body?.space_id), req.body?.title, req.body?.trigger_status, req.body?.target_priority, user.id],
  );
  await writeAudit(user, 'Creó regla automática', req.body?.title);
  res.json({ id: result.insertId });
});

app.put('/api/automations/:id', requireAuth, requirePerm('toggleRule'), async (req: AuthedRequest, res) => {
  await pool.query('UPDATE automations SET is_enabled = ? WHERE id = ?', [req.body?.is_enabled ? 1 : 0, Number(req.params.id)]);
  await writeAudit(req.authUser!, 'Cambió estado de regla', `#${req.params.id}`);
  res.json({ ok: true });
});

app.delete('/api/automations/:id', requireAuth, requirePerm('editRule'), async (req: AuthedRequest, res) => {
  await pool.query('DELETE FROM automations WHERE id = ?', [Number(req.params.id)]);
  res.json({ ok: true });
});

// Teams & Users
app.post('/api/teams', requireAuth, requirePerm('newGroup'), async (req: AuthedRequest, res) => {
  const [result] = await pool.query<ResultSetHeader>('INSERT INTO teams (name, description) VALUES (?, ?)', [
    req.body?.name,
    req.body?.description || '',
  ]);
  if (Array.isArray(req.body?.member_ids)) {
    for (const uid of req.body.member_ids) {
      await pool.query('INSERT IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)', [result.insertId, Number(uid)]);
    }
  }
  await writeAudit(req.authUser!, 'Creó equipo', req.body?.name);
  res.json({ id: result.insertId });
});

app.put('/api/teams/:id', requireAuth, requirePerm('editGroup'), async (req: AuthedRequest, res) => {
  const teamId = Number(req.params.id);
  await pool.query('UPDATE teams SET name = ?, description = ? WHERE id = ?', [req.body?.name, req.body?.description || '', teamId]);
  if (Array.isArray(req.body?.member_ids)) {
    await pool.query('DELETE FROM team_members WHERE team_id = ?', [teamId]);
    for (const uid of req.body.member_ids) {
      await pool.query('INSERT IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)', [teamId, Number(uid)]);
    }
  }
  await writeAudit(req.authUser!, 'Editó equipo', req.body?.name);
  res.json({ ok: true });
});

app.post('/api/users', requireAuth, requirePerm('newPerson'), async (req: AuthedRequest, res) => {
  const password = String(req.body?.password || 'Punto2026*');
  const hash = await bcrypt.hash(password, 10);
  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO users (first_name, last_name, email, alias, password_hash, avatar_color, role_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      req.body?.first_name,
      req.body?.last_name,
      String(req.body?.email || '').trim().toLowerCase(),
      req.body?.alias || '',
      hash,
      req.body?.avatar_color || '#c5d7ff',
      Number(req.body?.role_id || 3),
    ],
  );
  await writeAudit(req.authUser!, 'Creó integrante', `${req.body?.first_name} ${req.body?.last_name}`);
  res.json({ id: result.insertId });
});

app.put('/api/users/:id', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (!hasPermission(user, 'editPerson') && !hasPermission(user, 'giveRole')) {
    return void res.status(403).json({ error: 'Sin permiso para editar integrantes' });
  }
  const targetId = Number(req.params.id);
  await pool.query(
    'UPDATE users SET first_name = ?, last_name = ?, email = ?, alias = ?, role_id = ? WHERE id = ?',
    [req.body?.first_name, req.body?.last_name, req.body?.email, req.body?.alias || '', Number(req.body?.role_id), targetId],
  );
  if (req.body?.password) {
    const hash = await bcrypt.hash(String(req.body.password), 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, targetId]);
  }
  await writeAudit(user, 'Editó integrante', `${req.body?.first_name} ${req.body?.last_name}`);
  res.json({ ok: true });
});

app.delete('/api/users/:id', requireAuth, requirePerm('deletePerson'), async (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.authUser!.id) return void res.status(400).json({ error: 'No puedes eliminar tu propio usuario' });
  await pool.query('UPDATE users SET is_active = 0 WHERE id = ?', [targetId]);
  await writeAudit(req.authUser!, 'Desactivó integrante', `#${targetId}`);
  res.json({ ok: true });
});

// Roles
app.post('/api/roles', requireAuth, requirePerm('newRole'), async (req: AuthedRequest, res) => {
  const [result] = await pool.query<ResultSetHeader>(
    'INSERT INTO roles (name, description, is_admin, permissions_json) VALUES (?, ?, 0, ?)',
    [req.body?.name, req.body?.description || '', JSON.stringify(req.body?.permissions || [])],
  );
  await writeAudit(req.authUser!, 'Creó rol', req.body?.name);
  res.json({ id: result.insertId });
});

app.put('/api/roles/:id', requireAuth, requirePerm('editRole'), async (req: AuthedRequest, res) => {
  await pool.query('UPDATE roles SET name = ?, description = ?, permissions_json = ? WHERE id = ?', [
    req.body?.name,
    req.body?.description || '',
    JSON.stringify(req.body?.permissions || []),
    Number(req.params.id),
  ]);
  await writeAudit(req.authUser!, 'Editó rol', req.body?.name);
  res.json({ ok: true });
});

// Notifications
app.post('/api/notifications/read-all', requireAuth, async (req: AuthedRequest, res) => {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.authUser!.id]);
  res.json({ ok: true });
});

// Audit
app.get('/api/audit', requireAuth, requirePerm('audit'), async (req: AuthedRequest, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(10, Number(req.query.limit || 20)));
  const offset = (page - 1) * limit;
  const userId = req.query.userId ? Number(req.query.userId) : null;
  const date = req.query.date ? String(req.query.date) : null;
  const q = req.query.q ? `%${String(req.query.q)}%` : null;

  const where: string[] = ['1=1'];
  const params: unknown[] = [];
  if (userId) {
    where.push('user_id = ?');
    params.push(userId);
  }
  if (date) {
    where.push('DATE(created_at) = ?');
    params.push(date);
  }
  if (q) {
    where.push('(action LIKE ? OR detail LIKE ? OR user_name LIKE ?)');
    params.push(q, q, q);
  }

  const [countRows] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM audit_logs WHERE ${where.join(' AND ')}`, params);
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT * FROM audit_logs WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  res.json({ items: rows, total: countRows[0].total, page, limit });
});

// Settings & SMTP test
app.put('/api/settings', requireAuth, requirePerm('settings'), async (req: AuthedRequest, res) => {
  const entries = Object.entries(req.body || {});
  for (const [key, value] of entries) {
    await pool.query(
      'INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
      [key, String(value)],
    );
  }
  await writeAudit(req.authUser!, 'Actualizó configuración', 'Ajustes del sistema');
  res.json({ ok: true });
});

app.post('/api/settings/test-email', requireAuth, requirePerm('settings'), async (req: AuthedRequest, res) => {
  const to = String(req.body?.to || req.authUser!.email);
  const result = await sendSmtpEmail(
    to,
    'Prueba de correo · Punto Creativo Flow',
    '<p>El servicio de correo SMTP está configurado correctamente.</p>',
  );
  res.status(result.sent ? 200 : 400).json(result);
});


/* Temporary, single-use first-owner activation for the pending Flow account. */
const firstOwnerExpires = Date.parse('2026-12-19T13:15:00Z');
const firstOwnerDigest = Buffer.from('a481b5c3f0ef9fff3b37d4b679b0e4df7c39521b9450e647435d02d068d96fbe', 'hex');
const firstOwnerEmail = 'hola@puntocreativo.co';
const firstOwnerPending = '!not-activated';

app.get('/activar-cuenta', (_req, res) => {
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' });
  if (Date.now() >= firstOwnerExpires) {
    return res.status(410).type('text').send('El enlace de activación venció.');
  }
  const nonce = crypto.randomBytes(18).toString('base64');
  res.set('Content-Security-Policy', "default-src 'none'; script-src 'nonce-" + nonce + "'; style-src 'nonce-" + nonce + "'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  return res.type('html').send(`<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Activa tu cuenta · Punto Creativo Flow</title>
<style nonce="${nonce}">*{box-sizing:border-box}body{font:16px system-ui;margin:0;background:#fff5ef;color:#241b17}main{max-width:460px;margin:10vh auto;padding:28px;background:white;border-radius:16px}label{display:block;margin:16px 0}input,button{width:100%;padding:12px;border-radius:8px;font:inherit}input{border:1px solid #9b877b}button{border:0;background:#b94310;color:white;font-weight:700;cursor:pointer}button:disabled{opacity:.55}a{color:#963709}</style></head>
<body><main><h1>Activa tu cuenta de Flow</h1><p>Usa una contraseña única de al menos 14 caracteres.</p>
<form id="setup" method="post">
<label>Contraseña <input id="password" type="password" autocomplete="new-password" minlength="14" maxlength="72" required></label>
<label>Confirma tu contraseña <input id="confirm" type="password" autocomplete="new-password" minlength="14" maxlength="72" required></label>
<button id="submit" type="submit" disabled>Activar cuenta</button></form>
<p id="status" role="status" aria-live="polite"></p><a id="login" href="/" hidden>Ir a iniciar sesión</a></main>
<script nonce="${nonce}">
const code = location.hash.slice(1);
if (location.hash) history.replaceState(null, '', location.pathname);
const form = document.getElementById('setup');
const submit = document.getElementById('submit');
const status = document.getElementById('status');
const pw = document.getElementById('password');
const confirm = document.getElementById('confirm');
if (/^[A-Za-z0-9_-]{43}$/.test(code)) submit.disabled = false;
else status.textContent = 'Abre el enlace completo de activación desde el mensaje privado.';
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  if (pw.value !== confirm.value) {
    status.textContent = 'Las contraseñas no coinciden.';
    return;
  }
  submit.disabled = true;
  status.textContent = 'Activando…';
  try {
    const response = await fetch('/activar-cuenta', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ code, password:pw.value }), credentials:'omit', cache:'no-store' });
    const result = await response.json();
    if (response.ok) {
      form.reset();
      form.hidden = true;
      status.textContent = 'Cuenta activada. Ya puedes iniciar sesión.';
      document.getElementById('login').hidden = false;
      return;
    }
    status.textContent = result.error || 'No se pudo activar la cuenta.';
    if (response.status === 410 || response.status === 409) {
      form.reset(); form.hidden = true; document.getElementById('login').hidden = false;
      return;
    }
  } catch {
    status.textContent = 'No se pudo confirmar la activación. Intenta iniciar sesión antes de volver a intentar.';
    document.getElementById('login').hidden = false;
  }
  submit.disabled = false;
});
</script></body></html>`);
});

app.post('/activar-cuenta', async (req, res) => {
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  if (Date.now() >= firstOwnerExpires) {
    return res.status(410).json({ error: 'El enlace de activación venció.' });
  }
  if (req.get('origin') !== 'https://flow.puntocreativo.co' || !req.is('application/json')) {
    return res.status(403).json({ error: 'Abre el enlace desde Flow.' });
  }
  const { code, password } = req.body || {};
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(code)
      || !crypto.timingSafeEqual(crypto.createHash('sha256').update(code).digest(), firstOwnerDigest)) {
    return res.status(403).json({ error: 'El enlace de activación no es válido.' });
  }
  if (typeof password !== 'string' || password.length < 14 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Usa al menos 14 caracteres. La contraseña es demasiado larga si supera 72 bytes.' });
  }
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    if (Date.now() >= firstOwnerExpires) {
      return res.status(410).json({ error: 'El enlace de activación venció.' });
    }
    const [result] = await pool.execute<ResultSetHeader>(
      'UPDATE users u JOIN roles r ON r.id = u.role_id SET u.password_hash = ?, u.is_active = 1 WHERE u.email = ? AND u.is_active = 0 AND u.password_hash = ? AND r.is_admin = 1',
      [passwordHash, firstOwnerEmail, firstOwnerPending],
    );
    if (result.affectedRows !== 1) {
      return res.status(409).json({ error: 'La cuenta ya fue activada o no está disponible.' });
    }
    return res.json({ ok: true });
  } catch {
    return res.status(503).json({ error: 'No se pudo activar la cuenta. Inténtalo de nuevo.' });
  }
});

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Punto Creativo Flow corriendo en http://localhost:${PORT}`);
  });
}

start();
