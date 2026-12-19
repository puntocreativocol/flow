export type ViewMode = 'board' | 'list' | 'table' | 'grid';
export type ThemeMode = 'light' | 'dark';

export type NavPage =
  | 'home'
  | 'mine'
  | 'space'
  | 'calendar'
  | 'gantt'
  | 'projects'
  | 'templates'
  | 'automations'
  | 'teams'
  | 'roles'
  | 'notifications'
  | 'reports'
  | 'audit'
  | 'settings';

export interface AuthUser {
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
  view_preference: ViewMode;
  theme_preference: ThemeMode;
}

export interface Space {
  id: number;
  name: string;
  color: string;
  statuses: string[];
  priorities: string[];
  categories: string[];
  labels: string[];
  member_ids: number[];
}

export interface Project {
  id: number;
  space_id: number;
  title: string;
  folder: string;
  description: string;
}

export interface TaskItem {
  id: number;
  space_id: number;
  project_id: number | null;
  parent_task_id: number | null;
  title: string;
  description: string;
  status_index: number;
  priority: string;
  category: string;
  labels: string[];
  due_date: string;
  due_time: string;
  assignee_id: number | null;
  team_id: number | null;
  poster_id: number;
}

export interface TaskComment {
  id: number;
  task_id: number;
  user_id: number | null;
  parent_comment_id: number | null;
  body: string;
  author_name: string;
  avatar_color: string;
  created_at: string;
}

export interface TaskAttachment {
  id: number;
  task_id: number;
  user_id: number | null;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export interface UserSummary {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  alias: string;
  avatar_color: string;
  role_id: number;
  role_name: string;
}

export interface TeamItem {
  id: number;
  name: string;
  description: string;
  member_ids: number[];
}

export interface RoleItem {
  id: number;
  name: string;
  description: string;
  is_admin: boolean;
  permissions: string[];
}

export interface TemplateItem {
  id: number;
  space_id: number | null;
  title: string;
  category: string;
  priority: string;
  description: string;
  subtasks: string[];
}

export interface AutomationItem {
  id: number;
  space_id: number;
  title: string;
  trigger_status: string;
  target_priority: string;
  is_enabled: boolean;
}

export interface NotificationItem {
  id: number;
  title: string;
  body: string;
  link_hash: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLogItem {
  id: number;
  user_id: number | null;
  user_name: string;
  space_id: number | null;
  action: string;
  detail: string;
  created_at: string;
}

export interface BootstrapData {
  spaces: Space[];
  projects: Project[];
  tasks: TaskItem[];
  comments: TaskComment[];
  attachments: TaskAttachment[];
  users: UserSummary[];
  teams: TeamItem[];
  roles: RoleItem[];
  templates: TemplateItem[];
  automations: AutomationItem[];
  notifications: NotificationItem[];
  settings: Record<string, string>;
}

export const PERMISSION_MODULES: Array<{
  title: string;
  actions: Record<string, string>;
}> = [
  {
    title: 'Espacios de trabajo',
    actions: {
      newSpace: 'Crear espacios',
      spaces: 'Cambiar nombre',
      roster: 'Gestionar integrantes',
      columns: 'Configurar estados',
      priorities: 'Configurar prioridades',
      categories: 'Configurar categorías',
      labels: 'Configurar etiquetas',
      dropSpace: 'Eliminar espacios',
    },
  },
  {
    title: 'Proyectos',
    actions: {
      projects: 'Ver proyectos',
      newProject: 'Crear proyectos',
      editProject: 'Editar carpeta y tareas',
    },
  },
  {
    title: 'Tareas',
    actions: {
      create: 'Crear tareas',
      edit: 'Editar título y descripción',
      assign: 'Asignar responsables',
      status: 'Cambiar estado o mover tarjetas',
      priority: 'Cambiar prioridad',
      classify: 'Cambiar categoría y etiquetas',
      schedule: 'Modificar fecha y hora',
      history: 'Ver historial',
      remove: 'Eliminar tareas',
    },
  },
  {
    title: 'Subtareas',
    actions: {
      addChild: 'Crear subtareas',
      editChild: 'Editar subtareas',
      moveChild: 'Cambiar estado',
      deleteChild: 'Eliminar subtareas',
    },
  },
  {
    title: 'Archivos',
    actions: {
      files: 'Subir archivos',
      preview: 'Previsualizar',
      download: 'Descargar',
      deleteFile: 'Eliminar adjuntos',
    },
  },
  {
    title: 'Comentarios',
    actions: {
      chat: 'Leer conversaciones',
      comment: 'Publicar comentarios',
      reply: 'Responder comentarios',
    },
  },
  {
    title: 'Planificación',
    actions: {
      mine: 'Ver mis tareas',
      calendar: 'Ver calendario',
      gantt: 'Ver Gantt',
    },
  },
  {
    title: 'Plantillas',
    actions: {
      templates: 'Ver plantillas',
      useTemplate: 'Aplicar al crear tareas',
      newTemplate: 'Crear plantillas',
      editTemplate: 'Editar plantillas',
      delTemplate: 'Eliminar plantillas',
    },
  },
  {
    title: 'Automatizaciones',
    actions: {
      auto: 'Ver reglas',
      newRule: 'Crear reglas',
      editRule: 'Editar reglas',
      toggleRule: 'Activar o desactivar',
    },
  },
  {
    title: 'Equipos',
    actions: {
      teams: 'Ver directorio',
      newGroup: 'Crear equipos',
      editGroup: 'Editar equipo e integrantes',
      newPerson: 'Crear integrantes',
      editPerson: 'Editar datos personales',
      relocate: 'Reubicar entre equipos y espacios',
      deletePerson: 'Eliminar integrantes',
    },
  },
  {
    title: 'Usuarios y roles',
    actions: {
      roles: 'Ver roles y usuarios',
      newRole: 'Crear roles',
      editRole: 'Editar permisos',
      giveRole: 'Asignar roles',
    },
  },
  {
    title: 'Notificaciones',
    actions: {
      inbox: 'Ver notificaciones',
      desktop: 'Activar avisos de escritorio',
    },
  },
  {
    title: 'Panel e informes',
    actions: {
      stats: 'Abrir detalle de indicadores',
      reports: 'Consultar informes',
    },
  },
  {
    title: 'Auditoría',
    actions: {
      audit: 'Ver movimientos',
      auditFilter: 'Filtrar por fecha, usuario o texto',
    },
  },
  {
    title: 'Configuración',
    actions: {
      settings: 'Ver configuración',
      theme: 'Cambiar apariencia',
      security: 'Ver seguridad',
    },
  },
];
