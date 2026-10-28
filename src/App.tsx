import institutionLogo from "../docs/img-logos/Captura de pantalla (241).png";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Download,
  Eye,
  EyeOff,
  FileBarChart,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Pencil,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  UserCog,
  Users,
  X,
  XCircle,
} from "lucide-react";

type Role = "Administrador" | "Auxiliar" | "Docente";
type Level = "Primaria" | "Secundaria";
type AttendanceStatus = "Presente" | "Tardanza" | "Falta" | "Justificado";
type Page =
  | "dashboard"
  | "students"
  | "users"
  | "structure"
  | "calendar"
  | "schedule"
  | "qr"
  | "manual"
  | "attendance"
  | "justifications"
  | "history"
  | "reports";

type Student = {
  id: number;
  firstName: string;
  lastName: string;
  dni: string;
  gender: "Femenino" | "Masculino";
  level: Level;
  grade: string;
  section: string;
  year: string;
  active: boolean;
  guardian: string;
  guardianDni: string;
  relation: string;
  phone: string;
  qr: string;
};

type Attendance = {
  id: number;
  studentId: number;
  date: string;
  time: string;
  status: AttendanceStatus;
  method: "QR" | "Manual" | "Docente" | "Automático";
  note?: string;
  previousStatus?: AttendanceStatus;
  updatedBy?: string;
};

type AppUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  assignments: string[];
};

const TODAY = "2025-06-18";

const seedStudents: Student[] = [
  { id: 1, firstName: "Valeria", lastName: "Quispe Huamán", dni: "74012563", gender: "Femenino", level: "Primaria", grade: "3.º", section: "A", year: "2025", active: true, guardian: "Rosa Huamán Soto", guardianDni: "42871563", relation: "Madre", phone: "987 214 630", qr: "SIG-PRI-001" },
  { id: 2, firstName: "Diego", lastName: "Mendoza Rojas", dni: "75120486", gender: "Masculino", level: "Primaria", grade: "3.º", section: "A", year: "2025", active: true, guardian: "Carlos Mendoza Ruiz", guardianDni: "41368021", relation: "Padre", phone: "965 430 218", qr: "SIG-PRI-002" },
  { id: 3, firstName: "Camila", lastName: "Torres Salazar", dni: "76241805", gender: "Femenino", level: "Primaria", grade: "3.º", section: "A", year: "2025", active: true, guardian: "María Salazar León", guardianDni: "40518632", relation: "Madre", phone: "954 102 876", qr: "SIG-PRI-003" },
  { id: 4, firstName: "Mateo", lastName: "Flores Paredes", dni: "73816240", gender: "Masculino", level: "Primaria", grade: "5.º", section: "B", year: "2025", active: true, guardian: "Julia Paredes Cruz", guardianDni: "43821670", relation: "Madre", phone: "972 554 103", qr: "SIG-PRI-004" },
  { id: 5, firstName: "Luciana", lastName: "Vargas Peña", dni: "77053214", gender: "Femenino", level: "Secundaria", grade: "1.º", section: "A", year: "2025", active: true, guardian: "Elena Peña Silva", guardianDni: "42130965", relation: "Madre", phone: "991 320 785", qr: "SIG-SEC-001" },
  { id: 6, firstName: "Joaquín", lastName: "Castro Medina", dni: "75963128", gender: "Masculino", level: "Secundaria", grade: "1.º", section: "A", year: "2025", active: true, guardian: "Renzo Castro Díaz", guardianDni: "40217895", relation: "Padre", phone: "980 416 372", qr: "SIG-SEC-002" },
  { id: 7, firstName: "Ariana", lastName: "Sánchez Vega", dni: "74820519", gender: "Femenino", level: "Secundaria", grade: "2.º", section: "B", year: "2025", active: true, guardian: "Patricia Vega Ortiz", guardianDni: "41705329", relation: "Madre", phone: "946 801 225", qr: "SIG-SEC-003" },
  { id: 8, firstName: "Sebastián", lastName: "Ramírez León", dni: "76519042", gender: "Masculino", level: "Secundaria", grade: "3.º", section: "A", year: "2025", active: true, guardian: "Mónica León Rivas", guardianDni: "40982156", relation: "Madre", phone: "933 614 708", qr: "SIG-SEC-004" },
  { id: 9, firstName: "Alessandra", lastName: "Núñez Campos", dni: "75091836", gender: "Femenino", level: "Secundaria", grade: "4.º", section: "B", year: "2025", active: true, guardian: "Luis Núñez Arias", guardianDni: "40196728", relation: "Padre", phone: "976 429 130", qr: "SIG-SEC-005" },
  { id: 10, firstName: "Thiago", lastName: "Reyes Cabrera", dni: "77204618", gender: "Masculino", level: "Secundaria", grade: "5.º", section: "A", year: "2025", active: false, guardian: "Ana Cabrera Paz", guardianDni: "42561803", relation: "Madre", phone: "958 701 462", qr: "SIG-SEC-006" },
];

const seedAttendance: Attendance[] = [
  { id: 1, studentId: 1, date: TODAY, time: "07:51", status: "Presente", method: "Docente" },
  { id: 2, studentId: 2, date: TODAY, time: "08:07", status: "Tardanza", method: "Docente" },
  { id: 3, studentId: 5, date: TODAY, time: "07:56", status: "Presente", method: "QR" },
  { id: 4, studentId: 6, date: TODAY, time: "08:18", status: "Tardanza", method: "QR" },
  { id: 5, studentId: 7, date: TODAY, time: "—", status: "Falta", method: "Automático" },
  { id: 6, studentId: 8, date: TODAY, time: "—", status: "Justificado", method: "Automático", note: "Cita médica", previousStatus: "Falta", updatedBy: "Rosa Medina" },
  { id: 7, studentId: 1, date: "2025-06-17", time: "07:48", status: "Presente", method: "Docente" },
  { id: 8, studentId: 5, date: "2025-06-17", time: "08:02", status: "Tardanza", method: "QR" },
  { id: 9, studentId: 6, date: "2025-06-17", time: "07:55", status: "Presente", method: "QR" },
  { id: 10, studentId: 7, date: "2025-06-17", time: "07:59", status: "Presente", method: "QR" },
];

const seedUsers: AppUser[] = [
  { id: 1, name: "Carlos Ramírez", email: "admin@sigae.edu.pe", role: "Administrador", active: true, assignments: [] },
  { id: 2, name: "Rosa Medina", email: "auxiliar@sigae.edu.pe", role: "Auxiliar", active: true, assignments: [] },
  { id: 3, name: "Elena Salazar", email: "docente@sigae.edu.pe", role: "Docente", active: true, assignments: ["3.º Primaria · A", "1.º Secundaria · A"] },
  { id: 4, name: "Miguel Aquino", email: "maquino@sigae.edu.pe", role: "Docente", active: true, assignments: ["5.º Primaria · B"] },
  { id: 5, name: "Patricia Soto", email: "psoto@sigae.edu.pe", role: "Docente", active: false, assignments: ["2.º Secundaria · B"] },
];

const navByRole: Record<Role, { label: string; page: Page; icon: typeof Activity }[]> = {
  Administrador: [
    { label: "Resumen", page: "dashboard", icon: LayoutDashboard },
    { label: "Estudiantes", page: "students", icon: GraduationCap },
    { label: "Usuarios y docentes", page: "users", icon: UserCog },
    { label: "Estructura escolar", page: "structure", icon: BookOpen },
    { label: "Calendario", page: "calendar", icon: CalendarDays },
    { label: "Horarios", page: "schedule", icon: Clock3 },
    { label: "Asistencias", page: "history", icon: History },
    { label: "Reportes", page: "reports", icon: FileBarChart },
  ],
  Auxiliar: [
    { label: "Resumen", page: "dashboard", icon: LayoutDashboard },
    { label: "Control de ingreso", page: "qr", icon: ScanLine },
    { label: "Registro manual", page: "manual", icon: UserCheck },
    { label: "Justificaciones", page: "justifications", icon: BadgeCheck },
    { label: "Consultas", page: "history", icon: History },
    { label: "Reportes", page: "reports", icon: FileBarChart },
  ],
  Docente: [
    { label: "Mi jornada", page: "dashboard", icon: LayoutDashboard },
    { label: "Tomar asistencia", page: "attendance", icon: UserCheck },
    { label: "Historial", page: "history", icon: History },
  ],
};

const pageTitles: Record<Page, [string, string]> = {
  dashboard: ["Resumen general", "Indicadores de asistencia y actividad institucional"],
  students: ["Gestión de estudiantes", "Administra matrículas, datos y códigos de acceso"],
  users: ["Usuarios y docentes", "Gestiona cuentas, roles y asignaciones"],
  structure: ["Estructura escolar", "Configura niveles, grados y secciones"],
  calendar: ["Calendario escolar", "Define la modalidad de cada jornada"],
  schedule: ["Horarios de asistencia", "Configura criterios de ingreso por temporada"],
  qr: ["Control de ingreso", "Registro rápido de estudiantes de Secundaria"],
  manual: ["Registro de contingencia", "Registra ingresos cuando no se dispone del código QR"],
  attendance: ["Asistencia de mi sección", "Registra el estado diario de tus estudiantes"],
  justifications: ["Gestión de justificaciones", "Regulariza faltas y conserva su trazabilidad"],
  history: ["Consulta de asistencias", "Explora registros con filtros combinados"],
  reports: ["Reportes de asistencia", "Analiza y exporta la información institucional"],
};

const statusClass: Record<AttendanceStatus, string> = {
  Presente: "green",
  Tardanza: "amber",
  Falta: "red",
  Justificado: "blue",
};

function fullName(student: Student) {
  return `${student.firstName} ${student.lastName}`;
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(`${date}T12:00:00`));
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <small className="field-error">{error}</small>}
    </label>
  );
}

function Modal({ title, subtitle, onClose, children, wide = false }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className={`modal ${wide ? "modal-wide" : ""}`} onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar"><X size={19} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return <div className="empty"><div className="empty-icon"><Search size={24} /></div><strong>{title}</strong><p>{text}</p></div>;
}

function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const timeout = window.setTimeout(onClose, 3600);
    return () => window.clearTimeout(timeout);
  }, [onClose]);
  return <div className="toast"><CheckCircle2 size={19} /><span>{message}</span><button onClick={onClose}><X size={16} /></button></div>;
}

function Login({ onLogin }: { onLogin: (role: Role) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError("Completa el usuario y la contraseña.");
      return;
    }
    const account =
      seedUsers.find(
        (user) =>
          user.email.toLowerCase() === cleanUser.toLowerCase() ||
          user.role.toLowerCase() === cleanUser.toLowerCase() ||
          user.name.toLowerCase().includes(cleanUser.toLowerCase())
      ) || seedUsers[0];
    onLogin(account.role);
  };

  return (
    <main className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 bg-[#142B4A]">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg border border-slate-100 p-8 sm:p-10">
        <div className="mb-8 text-center">
          <img src={institutionLogo} alt="Escudo de la I. E. Juan María Rejas" className="w-24 h-auto mx-auto mb-5 object-contain" />
          <p className="text-sm font-semibold text-[#142B4A] mb-5">I.E. Juan María Rejas</p>
          <h1 className="text-2xl font-bold text-[#142B4A] tracking-tight">Sistema de Gestión y Control de Asistencia</h1>
          <p className="text-sm text-slate-500 mt-3">Ingresa tus credenciales para acceder al sistema</p>
        </div>
        <form className="space-y-5" onSubmit={submit} noValidate>
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-slate-700 mb-1.5">Usuario</label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              maxLength={50}
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#142B4A]/20 focus:border-[#142B4A] transition-colors"
              placeholder="Ingrese su usuario"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1.5">Contraseña</label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 pr-24 border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#142B4A]/20 focus:border-[#142B4A] transition-colors"
                placeholder="Ingrese su contraseña"
              />
              <button
                type="button"
                id="toggle-password"
                aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
                aria-pressed={show}
                onClick={() => setShow(!show)}
                className="absolute right-0 top-0 bottom-0 px-3 flex items-center justify-center text-slate-400 hover:text-slate-600 focus:outline-none focus:text-slate-800 transition-colors"
              >
                {show ? "Ocultar" : "Mostrar"}
              </button>
            </div>
          </div>
          {error && (
            <p id="login-error" role="alert" className="rounded-lg p-3 text-sm bg-rose-50 text-rose-700 border border-rose-200">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="w-full bg-[#142B4A] hover:bg-[#0f2038] text-white font-medium rounded-lg py-2.5 px-4 transition-colors disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#142B4A]"
          >
            Iniciar sesión
          </button>
        </form>
      </div>
    </main>
  );
}

function Sidebar({ role, page, setPage, open, setOpen, logout }: { role: Role; page: Page; setPage: (page: Page) => void; open: boolean; setOpen: (open: boolean) => void; logout: () => void }) {
  const user = seedUsers.find((item) => item.role === role)!;
  return (
    <>
      {open && <div className="nav-scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="sidebar-brand"><img src={institutionLogo} alt="Escudo institucional" className="w-12 h-12 object-contain rounded bg-white" /><div><b>42036</b><span>I. E. Juan María Rejas</span></div><button className="close-nav" onClick={() => setOpen(false)}><X size={20} /></button></div>
        <nav>
          <span className="nav-label">MENÚ PRINCIPAL</span>
          {navByRole[role].map((item) => (
            <button className={page === item.page ? "nav-item active" : "nav-item"} key={item.page} onClick={() => { setPage(item.page); setOpen(false); }}>
              <item.icon size={19} /><span>{item.label}</span>{page === item.page && <i />}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="user-card"><div className="avatar">{user.name.split(" ").map((word) => word[0]).slice(0, 2).join("")}</div><div><b>{user.name}</b><span>{role}</span></div><button onClick={logout} title="Cerrar sesión"><LogOut size={18} /></button></div>
        </div>
      </aside>
    </>
  );
}

function StatCard({ label, value, trend, icon: Icon, tone = "" }: { label: string; value: number | string; trend?: string; icon: typeof Activity; tone?: string }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={20} /></div><div><span>{label}</span><strong>{value}</strong>{trend && <small>{trend}</small>}</div></article>;
}

function Dashboard({ role, students, attendance, go }: { role: Role; students: Student[]; attendance: Attendance[]; go: (page: Page) => void }) {
  const today = attendance.filter((item) => item.date === TODAY);
  const counts = (status: AttendanceStatus) => today.filter((item) => item.status === status).length;
  const active = students.filter((student) => student.active);
  const recent = today.slice().reverse().slice(0, 5);
  const totalToday = today.length || 1;

  if (role === "Docente") {
    return (
      <div className="page-stack">
        <section className="welcome-banner compact">
          <div><span className="eyebrow light">MIÉRCOLES, 18 DE JUNIO</span><h2>Buenos días, profesora Elena</h2><p>Hoy corresponde jornada <b>presencial</b>. Tienes 2 secciones asignadas.</p></div>
          <button className="white-btn" onClick={() => go("attendance")}><UserCheck size={18} /> Tomar asistencia</button>
        </section>
        <div className="stats-grid four">
          <StatCard label="Secciones asignadas" value="2" icon={BookOpen} tone="violet" />
          <StatCard label="Estudiantes" value="6" icon={Users} tone="blue" />
          <StatCard label="Registros completados" value="1/2" icon={CheckCircle2} tone="green" />
          <StatCard label="Jornada" value="Presencial" icon={CalendarDays} tone="amber" />
        </div>
        <section className="card">
          <div className="card-head"><div><h3>Mis secciones de hoy</h3><p>Estado del registro diario</p></div></div>
          <div className="section-list">
            <button onClick={() => go("attendance")}><div className="section-token">3°A</div><div><b>3.º de Primaria · Sección A</b><span>3 estudiantes · Tutoría</span></div><span className="pill green">Completado</span><ChevronRight size={18} /></button>
            <button onClick={() => go("attendance")}><div className="section-token violet">1°A</div><div><b>1.º de Secundaria · Sección A</b><span>2 estudiantes · Jornada presencial</span></div><span className="pill amber">Pendiente</span><ChevronRight size={18} /></button>
          </div>
        </section>
      </div>
    );
  }

  if (role === "Auxiliar") {
    return (
      <div className="page-stack">
        <section className="welcome-banner">
          <div><span className="eyebrow light">CONTROL DE JORNADA</span><h2>Buenos días, Rosa</h2><p>Miércoles 18 de junio · Jornada presencial · Ingreso abierto hasta las 11:00 a. m.</p></div>
          <button className="white-btn" onClick={() => go("qr")}><ScanLine size={18} /> Abrir control QR</button>
        </section>
        <div className="stats-grid five">
          <StatCard label="Presentes" value={counts("Presente")} icon={CheckCircle2} tone="green" />
          <StatCard label="Tardanzas" value={counts("Tardanza")} icon={Clock3} tone="amber" />
          <StatCard label="Faltas" value={counts("Falta")} icon={XCircle} tone="red" />
          <StatCard label="Justificados" value={counts("Justificado")} icon={BadgeCheck} tone="blue" />
          <StatCard label="Sin registro" value={Math.max(0, active.length - today.length)} icon={CircleHelp} tone="slate" />
        </div>
        <div className="dashboard-columns">
          <RecentTable attendance={recent} students={students} />
          <section className="card quick-card"><div className="card-head"><div><h3>Acciones rápidas</h3><p>Operaciones frecuentes</p></div></div>
            <button onClick={() => go("manual")}><div className="quick-icon blue"><UserCheck size={19} /></div><span><b>Registro manual</b><small>Contingencia de ingreso</small></span><ChevronRight size={18} /></button>
            <button onClick={() => go("justifications")}><div className="quick-icon violet"><BadgeCheck size={19} /></div><span><b>Justificar falta</b><small>Regularizar solicitudes</small></span><ChevronRight size={18} /></button>
            <button onClick={() => go("reports")}><div className="quick-icon green"><FileBarChart size={19} /></div><span><b>Ver reportes</b><small>Consultar consolidado</small></span><ChevronRight size={18} /></button>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <section className="welcome-row"><div><span className="date-chip"><CalendarDays size={15} /> Miércoles, 18 de junio de 2025</span><h2>Buenos días, Carlos</h2><p>Este es el panorama de la institución para la jornada de hoy.</p></div><button className="secondary" onClick={() => go("reports")}><FileBarChart size={17} /> Ver reporte diario</button></section>
      <div className="stats-grid four">
        <StatCard label="Total estudiantes" value={students.length} trend={`${active.length} activos`} icon={GraduationCap} tone="violet" />
        <StatCard label="Primaria" value={students.filter((s) => s.level === "Primaria").length} trend="2 secciones" icon={BookOpen} tone="blue" />
        <StatCard label="Secundaria" value={students.filter((s) => s.level === "Secundaria").length} trend="4 secciones" icon={Users} tone="green" />
        <StatCard label="Total docentes" value={3} trend="2 con asignación" icon={UserCog} tone="amber" />
      </div>
      <div className="stats-grid five mini-stats">
        <StatCard label="Registrados hoy" value={today.length} icon={Activity} tone="slate" />
        <StatCard label="Presentes" value={counts("Presente")} icon={CheckCircle2} tone="green" />
        <StatCard label="Tardanzas" value={counts("Tardanza")} icon={Clock3} tone="amber" />
        <StatCard label="Faltas" value={counts("Falta")} icon={XCircle} tone="red" />
        <StatCard label="Justificados" value={counts("Justificado")} icon={BadgeCheck} tone="blue" />
      </div>
      <div className="charts-grid">
        <section className="card chart-card"><div className="card-head"><div><h3>Asistencia de hoy</h3><p>Distribución por estado</p></div><span className="pill neutral">En vivo</span></div>
          <div className="donut-wrap"><div className="donut" style={{ background: `conic-gradient(#18a875 0 ${counts("Presente") / totalToday * 100}%, #e8a319 0 ${(counts("Presente") + counts("Tardanza")) / totalToday * 100}%, #e55353 0 ${(counts("Presente") + counts("Tardanza") + counts("Falta")) / totalToday * 100}%, #5c72d8 0 100%)` }}><span><b>{today.length}</b><small>registros</small></span></div>
            <div className="legend">{(["Presente", "Tardanza", "Falta", "Justificado"] as AttendanceStatus[]).map((status) => <div key={status}><i className={statusClass[status]} /><span>{status}</span><b>{counts(status)}</b></div>)}</div>
          </div>
        </section>
        <section className="card chart-card"><div className="card-head"><div><h3>Últimos 7 días</h3><p>Porcentaje de asistencia</p></div><span className="pill neutral">Semana actual</span></div>
          <div className="bar-chart">{[82, 91, 88, 94, 90, 96, 92].map((value, index) => <div key={index}><span>{value}%</span><i style={{ height: `${value}%` }} /><small>{["J", "V", "L", "M", "M", "J", "V"][index]}</small></div>)}</div>
        </section>
      </div>
      <div className="dashboard-columns"><RecentTable attendance={recent} students={students} /><section className="card activity-card"><div className="card-head"><div><h3>Actividad reciente</h3><p>Movimientos del sistema</p></div></div>
        <div className="timeline"><div><i className="green"><ScanLine size={15} /></i><span><b>Ingreso QR registrado</b><small>Joaquín Castro · 08:18</small></span></div><div><i className="blue"><BadgeCheck size={15} /></i><span><b>Falta justificada</b><small>Sebastián Ramírez · hace 24 min</small></span></div><div><i className="violet"><GraduationCap size={15} /></i><span><b>Estudiante actualizado</b><small>Por Carlos Ramírez · ayer</small></span></div></div>
      </section></div>
    </div>
  );
}

function RecentTable({ attendance, students }: { attendance: Attendance[]; students: Student[] }) {
  return <section className="card table-card"><div className="card-head"><div><h3>Últimos ingresos</h3><p>Registros de la jornada</p></div></div><div className="table-wrap"><table><thead><tr><th>Estudiante</th><th>Hora</th><th>Estado</th></tr></thead><tbody>{attendance.map((item) => { const student = students.find((s) => s.id === item.studentId)!; return <tr key={item.id}><td><div className="person"><span>{student?.firstName[0]}{student?.lastName[0]}</span><div><b>{student && fullName(student)}</b><small>{student?.grade} {student?.level} · {student?.section}</small></div></div></td><td>{item.time}</td><td><span className={`pill ${statusClass[item.status]}`}>{item.status}</span></td></tr>; })}</tbody></table></div></section>;
}

const emptyStudent: Omit<Student, "id" | "qr"> = { firstName: "", lastName: "", dni: "", gender: "Femenino", level: "Primaria", grade: "1.º", section: "A", year: "2025", active: true, guardian: "", guardianDni: "", relation: "Madre", phone: "" };

function StudentsPage({ students, setStudents, notify }: { students: Student[]; setStudents: React.Dispatch<React.SetStateAction<Student[]>>; notify: (message: string) => void }) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("Todos");
  const [status, setStatus] = useState("Todos");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Student | "new" | null>(null);
  const [viewing, setViewing] = useState<Student | null>(null);
  const [confirming, setConfirming] = useState<Student | null>(null);
  const [form, setForm] = useState(emptyStudent);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const filtered = students.filter((student) => {
    const matches = `${fullName(student)} ${student.dni}`.toLowerCase().includes(query.toLowerCase());
    return matches && (level === "Todos" || student.level === level) && (status === "Todos" || (status === "Activo") === student.active);
  });
  const shown = filtered.slice((page - 1) * 6, page * 6);

  const openForm = (student?: Student) => {
    setEditing(student || "new");
    setForm(student ? { ...student } : emptyStudent);
    setErrors({});
  };
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!form.firstName.trim()) nextErrors.firstName = "Ingresa los nombres.";
    if (!form.lastName.trim()) nextErrors.lastName = "Ingresa los apellidos.";
    if (!/^\d{8}$/.test(form.dni)) nextErrors.dni = "El DNI debe tener 8 dígitos.";
    if (students.some((student) => student.dni === form.dni && (editing === "new" || student.id !== editing.id))) nextErrors.dni = "Este DNI ya está registrado.";
    if (!form.guardian.trim()) nextErrors.guardian = "Ingresa el nombre del apoderado.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (editing === "new") {
      const id = Math.max(...students.map((student) => student.id), 0) + 1;
      setStudents((current) => [...current, { ...form, id, qr: `SIG-${form.level === "Primaria" ? "PRI" : "SEC"}-${String(id).padStart(3, "0")}` }]);
      notify("Estudiante registrado correctamente.");
    } else if (editing) {
      setStudents((current) => current.map((student) => student.id === editing.id ? { ...student, ...form } : student));
      notify("Datos del estudiante actualizados.");
    }
    setEditing(null);
  };
  const toggle = () => {
    if (!confirming) return;
    setStudents((current) => current.map((student) => student.id === confirming.id ? { ...student, active: !student.active } : student));
    notify(`Estudiante ${confirming.active ? "retirado" : "activado"} correctamente.`);
    setConfirming(null);
  };

  return (
    <div className="page-stack">
      <section className="toolbar-card">
        <div className="search-box"><Search size={18} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Buscar por nombre, apellido o DNI..." /></div>
        <select value={level} onChange={(event) => setLevel(event.target.value)}><option>Todos</option><option>Primaria</option><option>Secundaria</option></select>
        <select value={status} onChange={(event) => setStatus(event.target.value)}><option>Todos</option><option>Activo</option><option>Retirado</option></select>
        <button className="filter-btn" onClick={() => { setQuery(""); setLevel("Todos"); setStatus("Todos"); }}><SlidersHorizontal size={17} /> Limpiar</button>
        <button className="primary" onClick={() => openForm()}><Plus size={18} /> Registrar estudiante</button>
      </section>
      <section className="card table-card">
        <div className="card-head"><div><h3>Estudiantes matriculados</h3><p>{filtered.length} resultados · Año escolar 2025</p></div><span className="pill neutral">{students.filter((student) => student.active).length} activos</span></div>
        {shown.length ? <><div className="table-wrap"><table><thead><tr><th>Estudiante</th><th>DNI</th><th>Nivel</th><th>Grado y sección</th><th>Estado</th><th className="right">Acciones</th></tr></thead><tbody>{shown.map((student) => <tr key={student.id}><td><div className="person"><span>{student.firstName[0]}{student.lastName[0]}</span><div><b>{fullName(student)}</b><small>Cód. {student.qr}</small></div></div></td><td>{student.dni}</td><td>{student.level}</td><td>{student.grade} · {student.section}</td><td><span className={`pill ${student.active ? "green" : "neutral"}`}>{student.active ? "Activo" : "Retirado"}</span></td><td><div className="row-actions"><button onClick={() => setViewing(student)} title="Ver detalle"><Eye size={17} /></button><button onClick={() => openForm(student)} title="Editar"><Pencil size={17} /></button><button className={student.active ? "danger" : "success"} onClick={() => setConfirming(student)} title="Cambiar estado">{student.active ? <XCircle size={17} /> : <CheckCircle2 size={17} />}</button></div></td></tr>)}</tbody></table></div><div className="pagination"><span>Mostrando {(page - 1) * 6 + 1}–{Math.min(page * 6, filtered.length)} de {filtered.length}</span><div><button disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={17} /></button>{Array.from({ length: Math.max(1, Math.ceil(filtered.length / 6)) }, (_, index) => <button key={index} className={page === index + 1 ? "active" : ""} onClick={() => setPage(index + 1)}>{index + 1}</button>)}<button disabled={page >= Math.ceil(filtered.length / 6)} onClick={() => setPage(page + 1)}><ChevronRight size={17} /></button></div></div></> : <Empty title="No encontramos estudiantes" text="Prueba cambiando los filtros o registra un nuevo estudiante." />}
      </section>
      {editing && <Modal title={editing === "new" ? "Registrar estudiante" : "Editar estudiante"} subtitle="Completa la información académica y del apoderado." onClose={() => setEditing(null)} wide>
        <form onSubmit={save}><div className="form-section"><h4>Información del estudiante</h4><div className="form-grid">
          <Field label="Nombres *" error={errors.firstName}><input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></Field>
          <Field label="Apellidos *" error={errors.lastName}><input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></Field>
          <Field label="DNI *" error={errors.dni}><input maxLength={8} value={form.dni} onChange={(e) => setForm({ ...form, dni: e.target.value.replace(/\D/g, "") })} /></Field>
          <Field label="Género"><select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as Student["gender"] })}><option>Femenino</option><option>Masculino</option></select></Field>
          <Field label="Nivel"><select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as Level, grade: "1.º" })}><option>Primaria</option><option>Secundaria</option></select></Field>
          <Field label="Grado"><select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })}>{["1.º", "2.º", "3.º", "4.º", "5.º", ...(form.level === "Primaria" ? ["6.º"] : [])].map((grade) => <option key={grade}>{grade}</option>)}</select></Field>
          <Field label="Sección"><select value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}><option>A</option><option>B</option><option>C</option></select></Field>
          <Field label="Estado"><select value={form.active ? "Activo" : "Retirado"} onChange={(e) => setForm({ ...form, active: e.target.value === "Activo" })}><option>Activo</option><option>Retirado</option></select></Field>
        </div></div><div className="form-section"><h4>Información del apoderado</h4><div className="form-grid">
          <Field label="Nombres y apellidos *" error={errors.guardian}><input value={form.guardian} onChange={(e) => setForm({ ...form, guardian: e.target.value })} /></Field>
          <Field label="DNI"><input maxLength={8} value={form.guardianDni} onChange={(e) => setForm({ ...form, guardianDni: e.target.value.replace(/\D/g, "") })} /></Field>
          <Field label="Parentesco"><select value={form.relation} onChange={(e) => setForm({ ...form, relation: e.target.value })}><option>Madre</option><option>Padre</option><option>Apoderado/a</option></select></Field>
          <Field label="Teléfono"><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        </div></div><div className="modal-actions"><button type="button" className="secondary" onClick={() => setEditing(null)}>Cancelar</button><button className="primary" type="submit"><Check size={18} /> Guardar estudiante</button></div></form>
      </Modal>}
      {viewing && <StudentDetail student={viewing} onClose={() => setViewing(null)} />}
      {confirming && <Modal title={confirming.active ? "¿Retirar estudiante?" : "¿Activar estudiante?"} subtitle={`Esta acción cambiará el estado de ${fullName(confirming)}.`} onClose={() => setConfirming(null)}><div className="confirm-body"><div className={confirming.active ? "confirm-icon danger" : "confirm-icon success"}>{confirming.active ? <XCircle size={26} /> : <CheckCircle2 size={26} />}</div><p>El cambio se reflejará inmediatamente en los filtros, conteos y procesos de asistencia.</p></div><div className="modal-actions"><button className="secondary" onClick={() => setConfirming(null)}>Cancelar</button><button className={confirming.active ? "danger-btn" : "primary"} onClick={toggle}>Confirmar cambio</button></div></Modal>}
    </div>
  );
}

function StudentDetail({ student, onClose }: { student: Student; onClose: () => void }) {
  return <Modal title="Detalle del estudiante" subtitle={`Código ${student.qr}`} onClose={onClose} wide><div className="student-profile"><div className="profile-summary"><div className="profile-avatar">{student.firstName[0]}{student.lastName[0]}</div><div><h3>{fullName(student)}</h3><p>{student.grade} de {student.level} · Sección {student.section}</p><span className={`pill ${student.active ? "green" : "neutral"}`}>{student.active ? "Matrícula activa" : "Retirado"}</span></div></div><div className="qr-box"><QrCode size={82} strokeWidth={1.3} /><small>{student.qr}</small></div></div><div className="detail-grid"><div><span>DNI</span><b>{student.dni}</b></div><div><span>Año escolar</span><b>{student.year}</b></div><div><span>Apoderado</span><b>{student.guardian}</b></div><div><span>Parentesco</span><b>{student.relation}</b></div><div><span>Teléfono</span><b>{student.phone}</b></div><div><span>DNI apoderado</span><b>{student.guardianDni}</b></div></div><div className="history-preview"><h4>Historial reciente</h4><div><span><i className="green" />18 jun 2025</span><b>Presente</b><small>07:51 · Registro docente</small></div><div><span><i className="green" />17 jun 2025</span><b>Presente</b><small>07:48 · Registro docente</small></div></div><div className="modal-actions"><button className="secondary" onClick={() => window.print()}><Download size={17} /> Imprimir ficha</button><button className="primary" onClick={onClose}>Cerrar</button></div></Modal>;
}

function UsersPage({ notify }: { notify: (message: string) => void }) {
  const [users, setUsers] = useState(seedUsers);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("Todos");
  const [editing, setEditing] = useState<AppUser | "new" | null>(null);
  const [form, setForm] = useState({ name: "", email: "", role: "Docente" as Role, assignment: "3.º Primaria · A" });
  const visible = users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(query.toLowerCase()) && (role === "Todos" || user.role === role));
  const open = (user?: AppUser) => { setEditing(user || "new"); setForm(user ? { name: user.name, email: user.email, role: user.role, assignment: user.assignments[0] || "3.º Primaria · A" } : { name: "", email: "", role: "Docente", assignment: "3.º Primaria · A" }); };
  const save = (event: React.FormEvent) => { event.preventDefault(); if (!form.name || !form.email) return; if (editing === "new") setUsers([...users, { id: Date.now(), name: form.name, email: form.email, role: form.role, active: true, assignments: form.role === "Docente" ? [form.assignment] : [] }]); else if (editing) setUsers(users.map((user) => user.id === editing.id ? { ...user, ...form, assignments: form.role === "Docente" ? [form.assignment] : [] } : user)); setEditing(null); notify(editing === "new" ? "Usuario registrado correctamente." : "Usuario actualizado correctamente."); };
  return <div className="page-stack"><div className="stats-grid three"><StatCard label="Usuarios activos" value={users.filter((u) => u.active).length} icon={UserCheck} tone="green" /><StatCard label="Docentes" value={users.filter((u) => u.role === "Docente").length} icon={BookOpen} tone="violet" /><StatCard label="Secciones asignadas" value={4} icon={GraduationCap} tone="blue" /></div><section className="toolbar-card"><div className="search-box"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar usuario..." /></div><select value={role} onChange={(e) => setRole(e.target.value)}><option>Todos</option><option>Administrador</option><option>Auxiliar</option><option>Docente</option></select><button className="primary push" onClick={() => open()}><Plus size={18} /> Registrar usuario</button></section><section className="card table-card"><div className="card-head"><div><h3>Directorio de usuarios</h3><p>Cuentas con acceso al sistema</p></div></div><div className="table-wrap"><table><thead><tr><th>Usuario</th><th>Rol</th><th>Asignaciones</th><th>Estado</th><th className="right">Acciones</th></tr></thead><tbody>{visible.map((user) => <tr key={user.id}><td><div className="person"><span>{user.name.split(" ").map((word) => word[0]).slice(0, 2)}</span><div><b>{user.name}</b><small>{user.email}</small></div></div></td><td><span className="role-label">{user.role}</span></td><td>{user.assignments.length ? user.assignments.join(", ") : "Acceso global"}</td><td><span className={`pill ${user.active ? "green" : "neutral"}`}>{user.active ? "Activo" : "Inactivo"}</span></td><td><div className="row-actions"><button onClick={() => open(user)}><Pencil size={17} /></button><button className={user.active ? "danger" : "success"} onClick={() => { setUsers(users.map((item) => item.id === user.id ? { ...item, active: !item.active } : item)); notify(`Cuenta ${user.active ? "desactivada" : "activada"}.`); }}>{user.active ? <XCircle size={17} /> : <CheckCircle2 size={17} />}</button></div></td></tr>)}</tbody></table></div></section>{editing && <Modal title={editing === "new" ? "Registrar usuario" : "Editar usuario"} onClose={() => setEditing(null)}><form onSubmit={save}><div className="form-grid single"><Field label="Nombres y apellidos *"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field><Field label="Correo institucional *"><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field><Field label="Rol"><select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}><option>Administrador</option><option>Auxiliar</option><option>Docente</option></select></Field>{form.role === "Docente" && <Field label="Sección asignada"><select value={form.assignment} onChange={(e) => setForm({ ...form, assignment: e.target.value })}><option>3.º Primaria · A</option><option>5.º Primaria · B</option><option>1.º Secundaria · A</option><option>2.º Secundaria · B</option></select></Field>}</div><div className="modal-actions"><button type="button" className="secondary" onClick={() => setEditing(null)}>Cancelar</button><button className="primary">Guardar usuario</button></div></form></Modal>}</div>;
}

function CalendarPage({ notify }: { notify: (message: string) => void }) {
  const [month, setMonth] = useState(5);
  const [selected, setSelected] = useState<number | null>(null);
  const [modes, setModes] = useState<Record<number, string>>({ 7: "Sin clases", 8: "Sin clases", 14: "Sin clases", 15: "Sin clases", 18: "Presencial", 21: "Sin clases", 22: "Sin clases", 24: "Virtual", 28: "Sin clases", 29: "Sin clases" });
  const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  return <div className="page-stack"><section className="calendar-layout"><div className="card calendar-card"><div className="calendar-head"><button onClick={() => setMonth((month + 11) % 12)}><ChevronLeft size={19} /></button><div><h3>{monthNames[month]} 2025</h3><p>Selecciona una fecha para configurar la jornada</p></div><button onClick={() => setMonth((month + 1) % 12)}><ChevronRight size={19} /></button></div><div className="calendar-legend"><span><i className="green" />Presencial</span><span><i className="blue" />Virtual</span><span><i className="neutral" />Sin clases</span></div><div className="calendar-grid">{["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((day) => <b key={day}>{day}</b>)}{Array.from({ length: month === 5 ? 6 : 2 }, (_, i) => <span key={`blank${i}`} />)}{Array.from({ length: 30 }, (_, i) => i + 1).map((day) => <button key={day} className={`${day === 18 ? "today" : ""} ${modes[day] === "Virtual" ? "virtual" : modes[day] === "Sin clases" ? "off" : "onsite"}`} onClick={() => setSelected(day)}><span>{day}</span><i />{day === 18 && <small>Hoy</small>}</button>)}</div></div><aside className="card calendar-side"><div className="card-head"><div><h3>Configuración del mes</h3><p>Resumen de jornadas</p></div></div><div className="mode-summary"><div><i className="green"><Users size={19} /></i><span><b>20 días</b><small>Presenciales</small></span></div><div><i className="blue"><Camera size={19} /></i><span><b>1 día</b><small>Virtual</small></span></div><div><i className="neutral"><CalendarDays size={19} /></i><span><b>9 días</b><small>Sin clases</small></span></div></div><div className="info-note"><CircleHelp size={18} /><p>Los días sin clases no generan faltas automáticas. En jornadas virtuales, el registro queda habilitado para docentes.</p></div></aside></section>{selected && <Modal title={`Configurar ${selected} de ${monthNames[month]}`} subtitle="Define cómo se desarrollará la jornada escolar." onClose={() => setSelected(null)}><div className="option-cards">{["Presencial", "Virtual", "Sin clases"].map((mode) => <button key={mode} className={modes[selected] === mode ? "active" : ""} onClick={() => setModes({ ...modes, [selected]: mode })}><i className={mode === "Presencial" ? "green" : mode === "Virtual" ? "blue" : "neutral"}>{mode === "Presencial" ? <Users size={20} /> : mode === "Virtual" ? <Camera size={20} /> : <XCircle size={20} />}</i><span><b>{mode}</b><small>{mode === "Presencial" ? "Asistencia regular" : mode === "Virtual" ? "Registro por docente" : "No genera faltas"}</small></span></button>)}</div><Field label="Observación o motivo"><textarea placeholder="Ej. Jornada pedagógica, feriado local..." /></Field><div className="modal-actions"><button className="secondary" onClick={() => setSelected(null)}>Cancelar</button><button className="primary" onClick={() => { setSelected(null); notify("Calendario escolar actualizado."); }}>Guardar configuración</button></div></Modal>}</div>;
}

function SchedulePage({ notify }: { notify: (message: string) => void }) {
  const [season, setSeason] = useState("Verano");
  const [level, setLevel] = useState<Level>("Primaria");
  const [start, setStart] = useState("07:45");
  const [limit, setLimit] = useState("08:00");
  const [close, setClose] = useState("11:00");
  useEffect(() => { if (season === "Invierno") { setStart("08:00"); setLimit("08:15"); } else { setStart("07:45"); setLimit("08:00"); } }, [season]);
  return <div className="schedule-grid"><section className="card"><div className="card-head"><div><h3>Configurar horario</h3><p>Criterios aplicados al registro automático</p></div></div><div className="form-grid single padded"><Field label="Nivel educativo"><div className="segmented"><button className={level === "Primaria" ? "active" : ""} onClick={() => setLevel("Primaria")}>Primaria</button><button className={level === "Secundaria" ? "active" : ""} onClick={() => setLevel("Secundaria")}>Secundaria</button></div></Field><Field label="Periodo o temporada"><select value={season} onChange={(e) => setSeason(e.target.value)}><option>Verano</option><option>Invierno</option></select></Field><div className="time-fields"><Field label="Inicio de ingreso"><input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></Field><Field label="Límite de presente"><input type="time" value={limit} onChange={(e) => setLimit(e.target.value)} /></Field><Field label="Cierre de asistencia"><input type="time" value={close} onChange={(e) => setClose(e.target.value)} /></Field></div><button className="primary full" onClick={() => notify(`Horario de ${level} guardado correctamente.`)}><Check size={18} /> Guardar configuración</button></div></section><section className="card preview-card"><div className="preview-top"><Clock3 size={25} /><span>VISTA PREVIA</span><h3>Así se clasificará la asistencia</h3><p>{level} · Horario de {season.toLowerCase()}</p></div><div className="schedule-line"><div><i className="green" /><span><b>Presente</b><small>Desde {start} hasta {limit}</small></span></div><div><i className="amber" /><span><b>Tardanza</b><small>Después de {limit} hasta {close}</small></span></div><div><i className="red" /><span><b>Falta automática</b><small>Al ejecutar el cierre a las {close}</small></span></div></div><div className="info-note"><CircleHelp size={18} /><p>Este horario se utilizará para clasificar automáticamente los ingresos por QR y contingencia.</p></div></section></div>;
}

function StructurePage({ notify }: { notify: (message: string) => void }) {
  const [tab, setTab] = useState("Secciones");
  const [items, setItems] = useState(["3.º Primaria · A", "5.º Primaria · B", "1.º Secundaria · A", "2.º Secundaria · B", "3.º Secundaria · A"]);
  const [modal, setModal] = useState(false);
  const [newItem, setNewItem] = useState("");
  return <div className="page-stack"><div className="tabs">{["Años escolares", "Niveles", "Grados", "Secciones"].map((item) => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item}</button>)}</div><section className="card"><div className="card-head padded-head"><div><h3>{tab}</h3><p>Registros utilizados en matrículas y asignaciones</p></div><button className="primary" onClick={() => setModal(true)}><Plus size={18} /> Agregar</button></div><div className="structure-list">{(tab === "Años escolares" ? ["2024 · Cerrado", "2025 · En curso", "2026 · Planificado"] : tab === "Niveles" ? ["Primaria", "Secundaria"] : tab === "Grados" ? ["1.º", "2.º", "3.º", "4.º", "5.º", "6.º Primaria"] : items).map((item, index) => <div key={item}><span className="structure-icon"><BookOpen size={18} /></span><div><b>{item}</b><small>{tab === "Secciones" ? `${index + 18} estudiantes · Turno mañana` : "Configuración activa"}</small></div><span className="pill green">Activo</span><button className="icon-btn" onClick={() => notify(`${item} disponible para edición en la demostración.`)}><Pencil size={17} /></button></div>)}</div></section>{modal && <Modal title={`Agregar ${tab.toLowerCase()}`} onClose={() => setModal(false)}><Field label="Nombre o descripción"><input autoFocus value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder={`Nueva ${tab.toLowerCase()}`} /></Field><div className="modal-actions"><button className="secondary" onClick={() => setModal(false)}>Cancelar</button><button className="primary" onClick={() => { if (newItem && tab === "Secciones") setItems([...items, newItem]); setModal(false); setNewItem(""); notify("Registro creado correctamente."); }}>Guardar registro</button></div></Modal>}</div>;
}

function QRPage({ students, attendance, setAttendance, notify }: { students: Student[]; attendance: Attendance[]; setAttendance: React.Dispatch<React.SetStateAction<Attendance[]>>; notify: (message: string) => void }) {
  const [time, setTime] = useState("08:06");
  const [code, setCode] = useState("");
  const [last, setLast] = useState<Attendance | null>(attendance.filter((a) => a.date === TODAY && a.method === "QR").slice(-1)[0] || null);
  const secondary = students.filter((student) => student.level === "Secundaria" && student.active);
  const today = attendance.filter((item) => item.date === TODAY && item.method === "QR");
  const scan = (random = false) => {
    let student = students.find((item) => item.qr.toLowerCase() === code.toLowerCase() || item.dni === code);
    if (random) {
      const available = secondary.filter((item) => !attendance.some((record) => record.studentId === item.id && record.date === TODAY));
      student = available[0] || secondary[0];
    }
    if (!student) { notify("Código no encontrado. Verifica e intenta nuevamente."); return; }
    if (attendance.some((record) => record.studentId === student!.id && record.date === TODAY)) { notify(`${fullName(student)} ya cuenta con registro hoy.`); return; }
    const record: Attendance = { id: Date.now(), studentId: student.id, date: TODAY, time, status: time <= "08:00" ? "Presente" : "Tardanza", method: "QR" };
    setAttendance((current) => [...current, record]); setLast(record); setCode(""); notify(`Ingreso registrado como ${record.status}.`);
  };
  const lastStudent = last && students.find((student) => student.id === last.studentId);
  return <div className="qr-layout"><section className="scan-panel"><div className="scan-heading"><span className="live-dot">CONTROL ACTIVO</span><h2>Escanea el código QR</h2><p>Acerca el código del estudiante al área de lectura</p></div><div className="scanner"><div className="corner tl" /><div className="corner tr" /><div className="corner bl" /><div className="corner br" /><ScanLine size={58} /><i /><span>Simulador de cámara</span></div><button className="camera-btn" onClick={() => scan(true)}><Camera size={19} /> Simular escaneo</button><div className="manual-code"><span>o ingresa el código manualmente</span><div><input value={code} onChange={(e) => setCode(e.target.value)} placeholder="SIG-SEC-000 o DNI" onKeyDown={(e) => e.key === "Enter" && scan()} /><button onClick={() => scan()}><ChevronRight size={19} /></button></div></div></section><aside className="qr-side"><div className="reference-time"><div><span>Fecha de simulación</span><b>Miércoles, 18 de junio</b></div><Field label="Hora de referencia"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field></div><div className="qr-stats"><div><span>Ingresos QR</span><b>{today.length}</b></div><div className="success"><span>Presentes</span><b>{today.filter((i) => i.status === "Presente").length}</b></div><div className="warning"><span>Tardanzas</span><b>{today.filter((i) => i.status === "Tardanza").length}</b></div></div><div className="last-scan">{last && lastStudent ? <><div className={`result-mark ${statusClass[last.status]}`}><Check size={26} /></div><span>ÚLTIMO REGISTRO</span><h3>{fullName(lastStudent)}</h3><p>{lastStudent.grade} de {lastStudent.level} · Sección {lastStudent.section}</p><div className="scan-meta"><div><span>Hora</span><b>{last.time}</b></div><div><span>Estado</span><b className={statusClass[last.status]}>{last.status}</b></div></div></> : <Empty title="Sin ingresos recientes" text="El último escaneo aparecerá aquí." />}</div><div className="info-note"><CircleHelp size={18} /><p>Demostración sin acceso real a cámara. El botón selecciona un código QR válido sin registrar duplicados.</p></div></aside></div>;
}

function ManualPage({ students, attendance, setAttendance, notify }: { students: Student[]; attendance: Attendance[]; setAttendance: React.Dispatch<React.SetStateAction<Attendance[]>>; notify: (message: string) => void }) {
  const [studentId, setStudentId] = useState("");
  const [query, setQuery] = useState("");
  const [time, setTime] = useState("08:09");
  const [date, setDate] = useState(TODAY);
  const [saved, setSaved] = useState(false);
  const candidates = students.filter((student) => student.active && `${fullName(student)} ${student.dni}`.toLowerCase().includes(query.toLowerCase())).slice(0, 5);
  const selected = students.find((student) => student.id === Number(studentId));
  const status: AttendanceStatus = time <= "08:00" ? "Presente" : "Tardanza";
  const save = () => { if (!selected) { notify("Selecciona un estudiante para continuar."); return; } if (attendance.some((item) => item.studentId === selected.id && item.date === date)) { notify("El estudiante ya tiene un registro en esta fecha."); return; } setAttendance((current) => [...current, { id: Date.now(), studentId: selected.id, date, time, status, method: "Manual" }]); setSaved(true); notify("Registro manual guardado correctamente."); };
  if (saved && selected) return <div className="success-state"><div><CheckCircle2 size={38} /></div><span>REGISTRO COMPLETADO</span><h2>Ingreso guardado correctamente</h2><p>{fullName(selected)} fue registrado como <b>{status}</b> a las {time}.</p><button className="primary" onClick={() => { setSaved(false); setStudentId(""); setQuery(""); }}>Registrar otro ingreso</button></div>;
  return <section className="card form-card narrow"><div className="card-head"><div><h3>Datos del registro</h3><p>Busca y selecciona al estudiante</p></div><span className="pill blue">Método: Manual</span></div><div className="padded"><Field label="Buscar estudiante"><div className="search-box"><Search size={18} /><input value={query} onChange={(e) => { setQuery(e.target.value); setStudentId(""); }} placeholder="Nombre, apellido o DNI..." /></div></Field>{query && !selected && <div className="student-options">{candidates.map((student) => <button key={student.id} onClick={() => { setStudentId(String(student.id)); setQuery(fullName(student)); }}><span>{student.firstName[0]}{student.lastName[0]}</span><div><b>{fullName(student)}</b><small>{student.dni} · {student.grade} {student.level} {student.section}</small></div><ChevronRight size={17} /></button>)}{!candidates.length && <small>No se encontraron estudiantes activos.</small>}</div>}<div className="form-grid"><Field label="Fecha"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field><Field label="Hora de ingreso"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field></div>{selected && <div className="calculated"><div className="person"><span>{selected.firstName[0]}{selected.lastName[0]}</span><div><b>{fullName(selected)}</b><small>{selected.grade} de {selected.level} · {selected.section}</small></div></div><div><span>Estado calculado</span><b className={`pill ${statusClass[status]}`}>{status}</b></div></div>}<button className="primary full" onClick={save}><Check size={18} /> Guardar registro de ingreso</button></div></section>;
}

function TeacherAttendance({ students, attendance, setAttendance, notify }: { students: Student[]; attendance: Attendance[]; setAttendance: React.Dispatch<React.SetStateAction<Attendance[]>>; notify: (message: string) => void }) {
  const [section, setSection] = useState("3.º Primaria · A");
  const sectionStudents = students.filter((student) => section.includes(student.grade) && section.includes(student.level) && section.endsWith(student.section) && student.active);
  const [states, setStates] = useState<Record<number, AttendanceStatus>>({});
  useEffect(() => { const next: Record<number, AttendanceStatus> = {}; sectionStudents.forEach((student) => { const found = attendance.find((item) => item.studentId === student.id && item.date === TODAY); next[student.id] = found?.status || "Presente"; }); setStates(next); }, [section]);
  const counts = (status: AttendanceStatus) => Object.values(states).filter((item) => item === status).length;
  const save = () => { setAttendance((current) => { const ids = sectionStudents.map((student) => student.id); return [...current.filter((item) => !(item.date === TODAY && ids.includes(item.studentId))), ...sectionStudents.map((student) => ({ id: Date.now() + student.id, studentId: student.id, date: TODAY, time: states[student.id] === "Presente" || states[student.id] === "Tardanza" ? "08:00" : "—", status: states[student.id], method: "Docente" as const }))]; }); notify(`Asistencia de ${section} guardada correctamente.`); };
  return <div className="page-stack"><section className="attendance-top"><div><span>Sección asignada</span><select value={section} onChange={(e) => setSection(e.target.value)}><option>3.º Primaria · A</option><option>1.º Secundaria · A</option></select></div><div><span>Fecha</span><b><CalendarDays size={17} /> Mié, 18 de junio</b></div><div><span>Modalidad</span><b><span className="dot green" /> Presencial</b></div></section><div className="attendance-counts">{(["Presente", "Tardanza", "Falta", "Justificado"] as AttendanceStatus[]).map((status) => <div key={status} className={statusClass[status]}><span>{status}</span><b>{counts(status)}</b></div>)}</div><section className="card table-card"><div className="card-head"><div><h3>Lista de estudiantes</h3><p>Selecciona el estado de cada estudiante</p></div><button className="secondary small" onClick={() => setStates(Object.fromEntries(sectionStudents.map((s) => [s.id, "Presente"])))}><CheckCircle2 size={16} /> Marcar todos presentes</button></div><div className="table-wrap"><table className="attendance-table"><thead><tr><th>Estudiante</th><th>DNI</th><th>Estado de asistencia</th></tr></thead><tbody>{sectionStudents.map((student) => <tr key={student.id}><td><div className="person"><span>{student.firstName[0]}{student.lastName[0]}</span><div><b>{fullName(student)}</b><small>{student.qr}</small></div></div></td><td>{student.dni}</td><td><div className="status-options">{(["Presente", "Tardanza", "Falta", "Justificado"] as AttendanceStatus[]).map((status) => <button key={status} className={states[student.id] === status ? `active ${statusClass[status]}` : ""} onClick={() => setStates({ ...states, [student.id]: status })}>{status === "Presente" ? <Check size={15} /> : status === "Tardanza" ? <Clock3 size={15} /> : status === "Falta" ? <X size={15} /> : <BadgeCheck size={15} />}{status}</button>)}</div></td></tr>)}</tbody></table></div><div className="save-bar"><span><ShieldCheck size={17} /> Puedes editar esta asistencia durante la jornada.</span><button className="primary" onClick={save}><Check size={18} /> Guardar asistencia</button></div></section></div>;
}

function JustificationsPage({ students, attendance, setAttendance, notify }: { students: Student[]; attendance: Attendance[]; setAttendance: React.Dispatch<React.SetStateAction<Attendance[]>>; notify: (message: string) => void }) {
  const [selected, setSelected] = useState<Attendance | null>(null);
  const [reason, setReason] = useState("Cita médica");
  const absences = attendance.filter((item) => item.status === "Falta" || item.status === "Justificado");
  const justify = () => { if (!selected) return; setAttendance((current) => current.map((item) => item.id === selected.id ? { ...item, previousStatus: item.status, status: "Justificado", note: reason, updatedBy: "Rosa Medina" } : item)); setSelected(null); notify("Falta justificada y registrada en el historial."); };
  return <div className="page-stack"><div className="stats-grid three"><StatCard label="Faltas pendientes" value={absences.filter((a) => a.status === "Falta").length} icon={Clock3} tone="amber" /><StatCard label="Justificadas este mes" value={absences.filter((a) => a.status === "Justificado").length} icon={BadgeCheck} tone="blue" /><StatCard label="Total revisadas" value={absences.length} icon={History} tone="violet" /></div><section className="card table-card"><div className="card-head"><div><h3>Faltas registradas</h3><p>Selecciona un registro pendiente para justificar</p></div></div><div className="table-wrap"><table><thead><tr><th>Estudiante</th><th>Fecha</th><th>Estado</th><th>Observación</th><th className="right">Acción</th></tr></thead><tbody>{absences.map((item) => { const student = students.find((s) => s.id === item.studentId)!; return <tr key={item.id}><td><div className="person"><span>{student.firstName[0]}{student.lastName[0]}</span><div><b>{fullName(student)}</b><small>{student.grade} {student.level} · {student.section}</small></div></div></td><td>{formatDate(item.date)}</td><td><span className={`pill ${statusClass[item.status]}`}>{item.status}</span></td><td>{item.note || "Sin observación"}</td><td className="right">{item.status === "Falta" ? <button className="text-btn" onClick={() => setSelected(item)}>Justificar</button> : <button className="text-btn muted" onClick={() => setSelected(item)}>Ver historial</button>}</td></tr>; })}</tbody></table></div></section>{selected && <Modal title={selected.status === "Falta" ? "Justificar inasistencia" : "Historial de modificación"} subtitle={fullName(students.find((s) => s.id === selected.studentId)!)} onClose={() => setSelected(null)}>{selected.status === "Falta" ? <><div className="change-row"><span className="pill red">Falta</span><ChevronRight size={18} /><span className="pill blue">Justificado</span></div><Field label="Motivo de justificación"><select value={reason} onChange={(e) => setReason(e.target.value)}><option>Cita médica</option><option>Emergencia familiar</option><option>Representación institucional</option><option>Otro motivo</option></select></Field><Field label="Observaciones"><textarea placeholder="Añade información complementaria..." /></Field><div className="modal-actions"><button className="secondary" onClick={() => setSelected(null)}>Cancelar</button><button className="primary" onClick={justify}><BadgeCheck size={18} /> Confirmar justificación</button></div></> : <><div className="audit-card"><div><span>Estado anterior</span><b className="red">Falta</b></div><div><span>Estado nuevo</span><b className="blue">Justificado</b></div><div><span>Responsable</span><b>{selected.updatedBy || "Rosa Medina"}</b></div><div><span>Motivo</span><b>{selected.note}</b></div></div><div className="modal-actions"><button className="primary" onClick={() => setSelected(null)}>Cerrar</button></div></>}</Modal>}</div>;
}

function HistoryPage({ students, attendance }: { students: Student[]; attendance: Attendance[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Todos");
  const [level, setLevel] = useState("Todos");
  const [date, setDate] = useState("");
  const rows = attendance.filter((item) => { const student = students.find((s) => s.id === item.studentId); return student && `${fullName(student)} ${student.dni}`.toLowerCase().includes(query.toLowerCase()) && (status === "Todos" || item.status === status) && (level === "Todos" || student.level === level) && (!date || item.date === date); });
  return <div className="page-stack"><section className="toolbar-card wrap"><div className="search-box"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar estudiante..." /></div><select value={level} onChange={(e) => setLevel(e.target.value)}><option>Todos</option><option>Primaria</option><option>Secundaria</option></select><select value={status} onChange={(e) => setStatus(e.target.value)}><option>Todos</option><option>Presente</option><option>Tardanza</option><option>Falta</option><option>Justificado</option></select><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /><button className="filter-btn" onClick={() => { setQuery(""); setStatus("Todos"); setLevel("Todos"); setDate(""); }}>Limpiar</button></section><div className="summary-strip"><span><b>{rows.length}</b> registros</span><span><b>{rows.filter((r) => r.status === "Presente").length}</b> presentes</span><span><b>{rows.filter((r) => r.status === "Tardanza").length}</b> tardanzas</span><span><b>{rows.filter((r) => r.status === "Falta").length}</b> faltas</span></div><section className="card table-card"><div className="card-head"><div><h3>Historial de asistencia</h3><p>Resultados según los filtros aplicados</p></div></div>{rows.length ? <div className="table-wrap"><table><thead><tr><th>Estudiante</th><th>Fecha</th><th>Hora</th><th>Método</th><th>Estado</th></tr></thead><tbody>{rows.map((item) => { const student = students.find((s) => s.id === item.studentId)!; return <tr key={item.id}><td><div className="person"><span>{student.firstName[0]}{student.lastName[0]}</span><div><b>{fullName(student)}</b><small>{student.grade} {student.level} · {student.section}</small></div></div></td><td>{formatDate(item.date)}</td><td>{item.time}</td><td><span className="method">{item.method}</span></td><td><span className={`pill ${statusClass[item.status]}`}>{item.status}</span></td></tr>; })}</tbody></table></div> : <Empty title="Sin resultados" text="No existen registros que coincidan con los filtros aplicados." />}</section></div>;
}

function ReportsPage({ students, attendance, notify }: { students: Student[]; attendance: Attendance[]; notify: (message: string) => void }) {
  const [type, setType] = useState("Diario");
  const exportCsv = () => { const lines = ["Estudiante,DNI,Nivel,Grado,Sección,Fecha,Hora,Estado,Método", ...attendance.map((item) => { const s = students.find((student) => student.id === item.studentId)!; return `${fullName(s)},${s.dni},${s.level},${s.grade},${s.section},${item.date},${item.time},${item.status},${item.method}`; })]; const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" })); const link = document.createElement("a"); link.href = url; link.download = "reporte-asistencia-sigae.csv"; link.click(); URL.revokeObjectURL(url); notify("Reporte descargado en formato CSV compatible con Excel."); };
  const present = attendance.filter((item) => item.status === "Presente").length;
  return <div className="page-stack"><section className="report-filter"><div><span>Tipo de reporte</span><div className="report-types">{["Diario", "Mensual", "Bimestral", "Por estudiante"].map((item) => <button key={item} className={type === item ? "active" : ""} onClick={() => setType(item)}>{item}</button>)}</div></div><div className="report-actions"><button className="secondary" onClick={() => setType("Diario")}>Limpiar filtros</button><button className="primary" onClick={() => notify(`Reporte ${type.toLowerCase()} actualizado.`)}><BarChart3 size={18} /> Consultar</button></div></section><section className="report-hero"><div><span>REPORTE {type.toUpperCase()}</span><h2>Consolidado de asistencia</h2><p>Institución Educativa Juan María Rejas · Año escolar 2025</p></div><div><button onClick={exportCsv}><Download size={18} /> Exportar Excel</button><button onClick={() => window.print()}><FileBarChart size={18} /> Imprimir</button></div></section><div className="stats-grid four"><StatCard label="Total registros" value={attendance.length} icon={Activity} tone="violet" /><StatCard label="Asistencia" value={`${Math.round(present / attendance.length * 100)}%`} icon={CheckCircle2} tone="green" /><StatCard label="Tardanzas" value={attendance.filter((a) => a.status === "Tardanza").length} icon={Clock3} tone="amber" /><StatCard label="Inasistencias" value={attendance.filter((a) => a.status === "Falta").length} icon={XCircle} tone="red" /></div><div className="charts-grid"><section className="card chart-card"><div className="card-head"><div><h3>Tendencia de asistencia</h3><p>Comparativo semanal</p></div></div><div className="line-chart"><svg viewBox="0 0 600 190" preserveAspectRatio="none"><defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6558d7" stopOpacity=".25" /><stop offset="100%" stopColor="#6558d7" stopOpacity="0" /></linearGradient></defs><path d="M0,150 C70,135 75,80 150,100 S250,45 310,70 S410,120 470,55 S540,80 600,35 L600,190 L0,190Z" fill="url(#area)" /><path d="M0,150 C70,135 75,80 150,100 S250,45 310,70 S410,120 470,55 S540,80 600,35" fill="none" stroke="#6558d7" strokeWidth="4" /></svg><div><span>Sem. 1</span><span>Sem. 2</span><span>Sem. 3</span><span>Sem. 4</span></div></div></section><section className="card chart-card"><div className="card-head"><div><h3>Por nivel educativo</h3><p>Porcentaje de asistencia</p></div></div><div className="level-bars"><div><span><b>Primaria</b><small>94.8%</small></span><i><em style={{ width: "94.8%" }} /></i></div><div><span><b>Secundaria</b><small>91.6%</small></span><i><em style={{ width: "91.6%" }} /></i></div></div></section></div></div>;
}

function App() {
  const [role, setRole] = useState<Role | null>(null);
  const [page, setPage] = useState<Page>("dashboard");
  const [navOpen, setNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [students, setStudents] = useState<Student[]>(() => { try { return JSON.parse(localStorage.getItem("sigae-students") || "null") || seedStudents; } catch { return seedStudents; } });
  const [attendance, setAttendance] = useState<Attendance[]>(() => { try { return JSON.parse(localStorage.getItem("sigae-attendance") || "null") || seedAttendance; } catch { return seedAttendance; } });
  const [closeModal, setCloseModal] = useState(false);

  useEffect(() => localStorage.setItem("sigae-students", JSON.stringify(students)), [students]);
  useEffect(() => localStorage.setItem("sigae-attendance", JSON.stringify(attendance)), [attendance]);
  const notify = (message: string) => setToast(message);
  const user = role ? seedUsers.find((item) => item.role === role)! : null;
  const withoutRecord = useMemo(() => students.filter((student) => student.active && !attendance.some((item) => item.studentId === student.id && item.date === TODAY)), [students, attendance]);
  const runClose = () => {
    const additions: Attendance[] = withoutRecord.map((student, index) => ({ id: Date.now() + index, studentId: student.id, date: TODAY, time: "—", status: "Falta", method: "Automático" }));
    setAttendance((current) => [...current, ...additions]); setCloseModal(false); notify(additions.length ? `${additions.length} faltas generadas automáticamente.` : "No hay estudiantes pendientes. No se generaron duplicados.");
  };
  const login = (nextRole: Role) => { setRole(nextRole); setPage("dashboard"); };
  const logout = () => { setRole(null); setPage("dashboard"); setProfileOpen(false); };
  if (!role || !user) return <Login onLogin={login} />;

  let content: React.ReactNode;
  if (page === "dashboard") content = <Dashboard role={role} students={students} attendance={attendance} go={setPage} />;
  else if (page === "students") content = <StudentsPage students={students} setStudents={setStudents} notify={notify} />;
  else if (page === "users") content = <UsersPage notify={notify} />;
  else if (page === "structure") content = <StructurePage notify={notify} />;
  else if (page === "calendar") content = <CalendarPage notify={notify} />;
  else if (page === "schedule") content = <SchedulePage notify={notify} />;
  else if (page === "qr") content = <QRPage students={students} attendance={attendance} setAttendance={setAttendance} notify={notify} />;
  else if (page === "manual") content = <ManualPage students={students} attendance={attendance} setAttendance={setAttendance} notify={notify} />;
  else if (page === "attendance") content = <TeacherAttendance students={students} attendance={attendance} setAttendance={setAttendance} notify={notify} />;
  else if (page === "justifications") content = <JustificationsPage students={students} attendance={attendance} setAttendance={setAttendance} notify={notify} />;
  else if (page === "reports") content = <ReportsPage students={students} attendance={attendance} notify={notify} />;
  else content = <HistoryPage students={students} attendance={attendance} />;

  return (
    <div className="app-shell">
      <Sidebar role={role} page={page} setPage={setPage} open={navOpen} setOpen={setNavOpen} logout={logout} />
      <div className="app-main">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setNavOpen(true)}><Menu size={21} /></button>
          <div className="top-title"><h1>{pageTitles[page][0]}</h1><p>{pageTitles[page][1]}</p></div>
          <div className="top-actions">
            {(role === "Administrador" || role === "Auxiliar") && <button className="close-attendance" onClick={() => setCloseModal(true)}><Clock3 size={17} /><span>Simular cierre</span></button>}
            <button className="notification" onClick={() => notify("No tienes notificaciones pendientes.")}><Bell size={19} /><i /></button>
            <div className="profile-wrap"><button className="top-profile" onClick={() => setProfileOpen(!profileOpen)}><div className="avatar">{user.name.split(" ").map((word) => word[0]).slice(0, 2).join("")}</div><span><b>{user.name}</b><small>{role}</small></span><ChevronDown size={16} /></button>{profileOpen && <div className="profile-menu"><div><b>{user.name}</b><span>{user.email}</span></div><button onClick={() => notify("Perfil disponible en modo demostración.")}><UserCog size={17} /> Mi perfil</button><button onClick={logout}><LogOut size={17} /> Cerrar sesión</button></div>}</div>
          </div>
        </header>
        <main className="content">{content}</main>
      </div>
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
      {closeModal && <Modal title="Simular cierre de asistencia" subtitle="Miércoles 18 de junio · Hora de cierre 11:00 a. m." onClose={() => setCloseModal(false)}><div className="close-summary"><div><Clock3 size={24} /></div><h3>{withoutRecord.length} estudiantes sin registro</h3><p>Se asignará el estado <b>Falta</b> únicamente a estudiantes activos sin asistencia. La ejecución repetida no genera duplicados.</p></div><div className="modal-actions"><button className="secondary" onClick={() => setCloseModal(false)}>Cancelar</button><button className="danger-btn" onClick={runClose}>Generar faltas automáticas</button></div></Modal>}
    </div>
  );
}

export default App;
