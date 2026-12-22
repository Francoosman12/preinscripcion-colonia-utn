import { Fragment, useEffect, useState } from 'react'
import { ArrowDownToLine, ArrowLeft, BadgeCheck, CalendarDays, CheckCircle2, Menu, ChevronLeft, ChevronRight, ClipboardList, Download, Eye, FilePlus2, HeartPulse, LayoutDashboard, LogOut, MessageCircle, Pencil, Printer, RefreshCw, Save, Search, ShieldCheck, Users, X } from 'lucide-react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import EnrollmentWizard from '../pages/EnrollmentWizard.jsx'
import { enrollmentConfig, formatARS } from '../config/enrollment.js'
import { provinces } from '../config/argentina.js'
import { createParentWhatsAppInviteUrl } from '../config/whatsapp.js'
import api from '../services/api.js'
import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import './admin.css'

const statusLabels = { pending_review: 'Pendiente', in_review: 'En revisión', approved: 'Aprobada', rejected: 'Rechazada' }
const paymentLabels = { pending_payment: 'Falta pagar', partial: 'Pago parcial', paid: 'Pagado' }
const formatDate = (value) => value ? new Date(value).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'
const formatISODate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}` : '—'

export function AdminLogin() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const submit = async (event) => {
    event.preventDefault(); setError(''); setBusy(true)
    try { await api.post('/admin/login', { email, password }); navigate('/admin/dashboard', { replace: true }) }
    catch (err) { setError(err.response?.data?.error || 'No se pudo iniciar sesión. Revisá la conexión con el servidor.') }
    finally { setBusy(false) }
  }
  return <main className="admin-login-page"><header className="admin-login-top"><Link to="/" className="admin-back-link"><ArrowLeft size={16}/> Volver a la colonia</Link><span className="admin-login-label"><ShieldCheck size={15}/> Acceso institucional</span></header><section className="admin-login-card"><div className="admin-login-mark"><LayoutDashboard size={25}/></div><span className="admin-kicker">UTN · FACULTAD REGIONAL TUCUMÁN</span><h1>Panel de administración</h1><p>Ingresá con tu cuenta autorizada para gestionar las preinscripciones.</p><form onSubmit={submit}><label>Correo electrónico<input type="email" autoComplete="username" value={email} onChange={(e)=>setEmail(e.target.value)} required/></label><label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={(e)=>setPassword(e.target.value)} required/></label>{error && <div className="admin-error" role="alert">{error}</div>}<button className="admin-primary" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'} <ChevronRight size={17}/></button></form><small className="login-privacy"><ShieldCheck size={14}/> Acceso restringido a personal autorizado. No hay registro público.</small></section><footer className="admin-login-footer">Colonia de Vacaciones · Temporada 2026/2027</footer></main>
}

export function AdminArea() {
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    let mounted = true
    api.get('/admin/me').then(({ data }) => { if (mounted) setAdmin(data.admin) }).catch(() => { if (mounted) setAuthError(true) }).finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [])
  useEffect(() => {
    if (!admin) return undefined
    const idleLimit = 30 * 60 * 1000
    let lastActivity = Date.now()
    let idleTimer
    let mounted = true
    const expireSession = () => {
      api.post('/admin/logout').catch(() => {}).finally(() => {
        if (!mounted) return
        setAdmin(null)
        navigate('/admin/login', { replace: true })
      })
    }
    const resetIdleTimer = () => {
      lastActivity = Date.now()
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(expireSession, idleLimit)
    }
    const heartbeat = window.setInterval(() => {
      if (Date.now() - lastActivity < 5 * 60 * 1000) {
        api.get('/admin/me').catch(() => {
          if (mounted) { setAdmin(null); navigate('/admin/login', { replace: true }) }
        })
      }
    }, 5 * 60 * 1000)
    const activityEvents = ['pointerdown', 'keydown', 'touchstart', 'scroll']
    activityEvents.forEach((eventName) => window.addEventListener(eventName, resetIdleTimer, { passive: true }))
    resetIdleTimer()
    return () => {
      mounted = false
      window.clearTimeout(idleTimer)
      window.clearInterval(heartbeat)
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, resetIdleTimer))
    }
  }, [admin, navigate])
  if (loading) return <div className="admin-loading"><span/> Verificando acceso…</div>
  if (authError || !admin) return <Navigate to="/admin/login" replace state={{ from: location.pathname }}/>
  if (location.pathname.endsWith('/enrollments/new')) return <EnrollmentWizard adminMode />
  return <AdminShell admin={admin} onLogout={async () => { await api.post('/admin/logout').catch(()=>{}); navigate('/admin/login',{replace:true}) }}><Routes><Route index element={<Navigate to="dashboard" replace/>}/><Route path="dashboard" element={<AdminDashboard summaryOnly admin={admin}/>}/><Route path="enrollments" element={<AdminDashboard admin={admin}/>}/><Route path="enrollments/:id" element={<AdminEnrollmentDetail admin={admin}/>}/><Route path="*" element={<Navigate to="dashboard" replace/>}/></Routes></AdminShell>
}

function AdminShell({ admin, onLogout, children }) {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    if (!menuOpen) return
    const closeOnEscape = (event) => { if (event.key === 'Escape') setMenuOpen(false) }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)
  return <div className={`admin-shell ${menuOpen ? 'admin-menu-open' : ''}`}>
    <aside className="admin-sidebar" id="admin-navigation">
      <Link to="/admin/dashboard" className="admin-brand" onClick={closeMenu}><span className="admin-brand-icon">U</span><span><b>UTN · FRT</b><small>COLONIA 2026/27</small></span></Link>
      <div className="admin-side-caption">GESTIÓN</div>
      <Link className={`admin-nav-item${location.pathname === '/admin/dashboard' ? ' active' : ''}`} to="/admin/dashboard" onClick={closeMenu}><LayoutDashboard size={17}/> Dashboard</Link>
      <Link className={`admin-nav-item${location.pathname.startsWith('/admin/enrollments') ? ' active' : ''}`} to="/admin/enrollments" onClick={closeMenu}><ClipboardList size={17}/> Preinscripciones</Link>
      <div className="admin-sidebar-bottom"><div className="admin-avatar">{admin.name?.slice(0,1)?.toUpperCase() || 'A'}</div><div className="admin-user"><b>{admin.name}</b><small>{admin.role === 'administrator' ? 'Administrador' : 'Personal autorizado'}</small></div><button title="Cerrar sesión" onClick={() => { closeMenu(); onLogout() }}><LogOut size={17}/></button></div>
    </aside>
    {menuOpen && <button type="button" className="admin-sidebar-backdrop" onClick={closeMenu} aria-label="Cerrar menú de administración"/>}
    <main className="admin-main">
      <header className="admin-topbar"><button type="button" className="admin-menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-controls="admin-navigation" aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}>{menuOpen ? <X size={20}/> : <Menu size={20}/>}</button><div className="admin-topbar-brand"><small>COLONIA DE VACACIONES</small><b>UTN · Facultad Regional Tucumán</b></div></header>
      {children}
    </main>
  </div>
}
function AdminDashboard({ summaryOnly = false, admin }) {
  const [stats, setStats] = useState(null)
  const [ageRoster, setAgeRoster] = useState(null)
  const [ageRosterError, setAgeRosterError] = useState('')
  const [ageGroupNamesDraft, setAgeGroupNamesDraft] = useState([])
  const [editingAgeGroupNames, setEditingAgeGroupNames] = useState(false)
  const [savingAgeGroupNames, setSavingAgeGroupNames] = useState(false)
  const [printingAgeRoster, setPrintingAgeRoster] = useState(false)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState({ status: '', category: '', modality: '', period: '' })
  const [error, setError] = useState('')
  const [quickView, setQuickView] = useState(null)
  const [quickViewBusy, setQuickViewBusy] = useState(false)
  const [paymentSaving, setPaymentSaving] = useState({})
  const [summaryRefreshing, setSummaryRefreshing] = useState(false)
  const [listRefreshing, setListRefreshing] = useState(false)
  const [listRefreshKey, setListRefreshKey] = useState(0)
  const navigate = useNavigate()
  const location = useLocation()
  const canManageAgeGroups = admin?.role === 'administrator' || admin?.permissions?.includes('enrollments:manage')
  useEffect(() => { if (summaryOnly && location.hash === '#inscripciones') navigate('/admin/enrollments', { replace: true }) }, [summaryOnly, location.hash, navigate])
  const updateFilter = (key, value) => { setPage(1); setFilters((old) => ({ ...old, [key]: value })) }
  const refreshSummary = async () => {
    if (summaryRefreshing) return
    setSummaryRefreshing(true)
    const [statsResult, rosterResult] = await Promise.allSettled([api.get('/admin/dashboard'), api.get('/admin/age-groups')])
    if (statsResult.status === 'fulfilled') {
      setStats(statsResult.value.data)
      setError('')
    } else {
      setError(statsResult.reason?.response?.data?.error || 'No se pudieron actualizar los indicadores.')
    }
    if (rosterResult.status === 'fulfilled') {
      setAgeRoster(rosterResult.value.data)
      if (!editingAgeGroupNames) setAgeGroupNamesDraft(rosterResult.value.data.groups.map(({ id, name }) => ({ id, name })))
      setAgeRosterError('')
    } else {
      setAgeRosterError(rosterResult.reason?.response?.data?.error || 'No se pudieron actualizar los grupos por edad.')
    }
    setSummaryRefreshing(false)
  }
  useEffect(() => { if (!summaryOnly) return; api.get('/admin/dashboard').then(({ data }) => setStats(data)).catch((err) => setError(err.response?.data?.error || 'No se pudieron cargar los indicadores.')) }, [summaryOnly])
  useEffect(() => {
    if (!summaryOnly) return undefined
    let active = true
    api.get('/admin/age-groups').then(({ data }) => {
      if (!active) return
      setAgeRoster(data)
      setAgeGroupNamesDraft(data.groups.map(({ id, name }) => ({ id, name })))
      setAgeRosterError('')
    }).catch((err) => {
      if (active) setAgeRosterError(err.response?.data?.error || 'No se pudieron cargar los grupos por edad.')
    })
    return () => { active = false }
  }, [summaryOnly])
  useEffect(() => {
    if (!printingAgeRoster) return undefined
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => window.print()))
    const clearPrintMode = () => setPrintingAgeRoster(false)
    window.addEventListener('afterprint', clearPrintMode, { once: true })
    return () => { cancelAnimationFrame(frame); window.removeEventListener('afterprint', clearPrintMode) }
  }, [printingAgeRoster])
  useEffect(() => {
    if (summaryOnly) return undefined
    let active = true
    setListRefreshing(true)
    const timer = setTimeout(() => api.get('/admin/enrollments', { params: { page, limit: 12, q: query, ...filters } }).then(({ data }) => { if (active) { setItems(data.items); setTotal(data.total); setError('') } }).catch((err) => { if (active) setError(err.response?.data?.error || 'No se pudieron cargar las preinscripciones.') }).finally(() => { if (active) setListRefreshing(false) }), 250)
    return () => { active = false; clearTimeout(timer) }
  }, [page, query, filters, summaryOnly, listRefreshKey])
  const openQuickView = async (item) => {
    setQuickView({ summary: item, enrollment: null, error: '' })
    setQuickViewBusy(true)
    try { const { data } = await api.get(`/admin/enrollments/${item.id}`); setQuickView({ summary: item, enrollment: data.enrollment, error: '' }) }
    catch (err) { setQuickView({ summary: item, enrollment: null, error: err.response?.data?.error || 'No se pudo cargar la vista rápida.' }) }
    finally { setQuickViewBusy(false) }
  }
  const closeQuickView = () => setQuickView(null)
  const goToPrint = (item) => navigate(`/admin/enrollments/${item.id}`, { state: { printMode: 'enrollment' } })
  const updatePayment = async (item, paymentStatus) => {
    setPaymentSaving((current) => ({ ...current, [item.id]: true }))
    setError('')
    try {
      const { data } = await api.patch(`/admin/enrollments/${item.id}/payment`, { paymentStatus })
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, paymentStatus: data.paymentStatus } : entry))
    } catch (err) { setError(err.response?.data?.error || 'No se pudo actualizar el estado de pago.') }
    finally { setPaymentSaving((current) => ({ ...current, [item.id]: false })) }
  }
  const saveAgeGroupNames = async () => {
    setSavingAgeGroupNames(true)
    setAgeRosterError('')
    try {
      const { data } = await api.patch('/admin/age-groups/names', { groups: ageGroupNamesDraft })
      setAgeRoster((current) => current ? { ...current, groups: current.groups.map((group) => ({ ...group, name: data.groups.find(({ id }) => id === group.id)?.name || group.name })) } : current)
      setAgeGroupNamesDraft(data.groups)
      setEditingAgeGroupNames(false)
    } catch (err) {
      setAgeRosterError(err.response?.data?.error || 'No se pudieron guardar los nombres de los grupos.')
    } finally {
      setSavingAgeGroupNames(false)
    }
  }
  const downloadPdf = async () => {
    try {
      const { data } = await api.get('/admin/enrollments/paid-students')
      const students = data.students || []
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(16)
      doc.text('Listado de alumnos pagados', 14, 18)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.text('Temporada 2026 / 2027', 14, 25)
      doc.text(`Cantidad de alumnos: ${students.length}`, 14, 31)
      autoTable(doc, {
        startY: 37,
        head: [['DNI', 'Nombre', 'Apellido', 'Fecha de nacimiento']],
        body: students.map((student) => [student.dni, student.firstName, student.lastName, student.birthDate]),
        styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.5 },
        headStyles: { fillColor: [41, 98, 255], textColor: 255 },
        alternateRowStyles: { fillColor: [245, 247, 250] },
        margin: { left: 14, right: 14 },
      })
      doc.save('listado-seguro.pdf')
    } catch {
      setError('No se pudo generar el listado en PDF.')
    }
  }
  return <section className={`admin-content${printingAgeRoster ? ' age-roster-print-mode' : ''}`}><div className="admin-page-heading"><div><span className="admin-kicker">TEMPORADA 2026 / 2027</span><h1>{summaryOnly ? 'Dashboard' : 'Preinscripciones'}</h1><p>{summaryOnly ? 'Resumen de la temporada y datos principales de la colonia.' : 'Gestiona solicitudes, consulta datos y realiza acciones sobre cada ficha.'}</p></div>{summaryOnly ? <div className="admin-heading-actions"><button className="admin-primary" onClick={() => navigate('/admin/enrollments')}><ClipboardList size={16}/> Ver preinscripciones</button><button className="admin-secondary" onClick={() => navigate('/admin/enrollments/new')}><FilePlus2 size={16}/> Inscribir alumno</button><button type="button" className="admin-secondary" onClick={refreshSummary} disabled={summaryRefreshing}><RefreshCw size={16}/>{summaryRefreshing ? 'Actualizando…' : 'Actualizar'}</button></div> : <div className="admin-heading-actions"><button className="admin-secondary" onClick={downloadPdf}><Download size={16}/> Descargar listado para seguro</button><button className="admin-primary" onClick={() => navigate('/admin/enrollments/new')}><FilePlus2 size={16}/> Inscribir alumno</button></div>}</div>{error && <div className="admin-error" role="alert">{error}</div>}
    {summaryOnly && <>
    <div className="admin-stat-grid"><Stat icon={<ClipboardList/>} label="Preinscripciones" value={stats?.enrollments ?? '—'} color="blue"/><Stat icon={<Users/>} label="Alumnos" value={stats?.students ?? '—'} color="orange"/><Stat icon={<CalendarDays/>} label="Pendientes" value={stats?.pending ?? '—'} color="amber"/><Stat icon={<BadgeCheck/>} label="Aprobadas" value={stats?.approved ?? '—'} color="green"/></div>
    <div className="admin-chart-grid"><div className="admin-panel chart-panel"><div className="admin-panel-heading"><div><h2>Alumnos por modalidad</h2><p>Distribución del período elegido</p></div></div><MiniBar label="Temporada completa" count={stats?.byModality?.season || 0} total={stats?.students || 0} color="blue"/><MiniBar label="Un solo mes" count={stats?.byModality?.month || 0} total={stats?.students || 0} color="orange"/></div><div className="admin-panel chart-panel"><div className="admin-panel-heading"><div><h2>Por categoría</h2><p>Composición de la comunidad</p></div></div><MiniBar label="Público general" count={stats?.byCategory?.general || 0} total={stats?.students || 0} color="blue"/><MiniBar label="Comunidad universitaria" count={stats?.byCategory?.university || 0} total={stats?.students || 0} color="orange"/></div></div>
    <section className="admin-panel age-groups-panel">
      <div className="admin-panel-heading age-groups-heading"><div><h2>Grupos por edad</h2><p>{ageRoster ? `Edad actual de cada alumno · actualizado al ${formatDate(`${ageRoster.referenceDate}T12:00:00`)}` : 'Separación de alumnos según su edad actual.'}</p></div><div className="age-groups-actions">{editingAgeGroupNames ? <><button type="button" className="admin-secondary" onClick={() => { setEditingAgeGroupNames(false); setAgeGroupNamesDraft(ageRoster?.groups.map(({ id, name }) => ({ id, name })) || []) }} disabled={savingAgeGroupNames}>Cancelar</button><button type="button" className="admin-primary" onClick={saveAgeGroupNames} disabled={savingAgeGroupNames || ageGroupNamesDraft.some(({ name }) => !name.trim())}><Save size={15}/>{savingAgeGroupNames ? 'Guardando…' : 'Guardar nombres'}</button></> : <>{canManageAgeGroups && <button type="button" className="admin-secondary" onClick={() => setEditingAgeGroupNames(true)} disabled={!ageRoster}><Pencil size={15}/> Editar grupos</button>}<button type="button" className="admin-secondary" onClick={() => setPrintingAgeRoster(true)} disabled={!ageRoster}><Printer size={15}/> Imprimir / guardar PDF</button></>}</div></div>
      {ageRosterError && <div className="admin-error" role="alert">{ageRosterError}</div>}
      {!ageRoster && !ageRosterError && <div className="age-groups-loading"><span/> Cargando listados por edad…</div>}
      {ageRoster && <>
        <div className="age-groups-grid">{ageRoster.groups.map((group) => <article className="age-group-card" key={group.id}><header><div>{editingAgeGroupNames ? <label className="age-group-name-field">Nombre del grupo<input value={ageGroupNamesDraft.find(({ id }) => id === group.id)?.name || ''} maxLength={60} onChange={(event) => setAgeGroupNamesDraft((current) => current.map((entry) => entry.id === group.id ? { ...entry, name: event.target.value } : entry))}/></label> : <h3>{group.name}</h3>}<p>{group.minAge} a {group.maxAge} años</p></div><span className="age-group-count">{group.students.length}</span></header>{group.students.length ? <ul>{group.students.map((student, index) => <li key={`${student.lastName}-${student.firstName}-${index}`}><span>{student.lastName}, {student.firstName}</span><b>{student.age} años</b></li>)}</ul> : <p className="age-group-empty">Todavía no hay alumnos en este grupo.</p>}</article>)}</div>
        {ageRoster.outsideRange.length > 0 && <details className="age-group-outside"><summary>Fuera de los rangos de 4 a 14 años o edad no disponible ({ageRoster.outsideRange.length})</summary><ul>{ageRoster.outsideRange.map((student, index) => <li key={`${student.lastName}-${student.firstName}-${index}`}><span>{student.lastName}, {student.firstName}</span><b>{student.age === null ? 'Edad no disponible' : `${student.age} años`}</b></li>)}</ul></details>}
        <section className="age-birthday-list" aria-labelledby="age-birthday-title"><header><div><h3 id="age-birthday-title">Cumpleaños durante la colonia</h3><p>Del {formatISODate(ageRoster.seasonPeriod.startDate)} al {formatISODate(ageRoster.seasonPeriod.endDate)}</p></div><span className="age-group-count">{ageRoster.seasonBirthdays.length}</span></header>{ageRoster.seasonBirthdays.length ? <ul>{ageRoster.seasonBirthdays.map((student, index) => <li key={`${student.lastName}-${student.firstName}-${student.birthdayDate}-${index}`}><span>{student.lastName}, {student.firstName}</span><b>{formatISODate(student.birthdayDate)} · cumple {student.ageTurning}</b></li>)}</ul> : <p className="age-group-empty">No hay cumpleaños registrados en este período.</p>}</section>
      </>}
    </section>
    {ageRoster && <AgeGroupsPrintSheet roster={ageRoster}/>}
    </>}
    {!summaryOnly && <>
    <div className="admin-panel enrollment-panel" id="inscripciones"><div className="admin-panel-heading enrollment-heading"><div><h2>Preinscripciones</h2><p>{total} solicitudes registradas · datos identificatorios parcialmente ocultos</p></div><button type="button" className="admin-secondary" onClick={() => setListRefreshKey((current) => current + 1)} disabled={listRefreshing}><RefreshCw size={15}/>{listRefreshing ? 'Actualizando…' : 'Actualizar'}</button></div><div className="admin-filters"><label className="admin-search"><Search size={16}/><input value={query} onChange={(e) => { setPage(1); setQuery(e.target.value) }} placeholder="Buscar por nombre o número"/></label><select aria-label="Filtrar por estado" value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}><option value="">Todos los estados</option>{Object.entries(statusLabels).map(([v, l]) => <option value={v} key={v}>{l}</option>)}</select><select aria-label="Filtrar por categoría" value={filters.category} onChange={(e) => updateFilter('category', e.target.value)}><option value="">Todas las categorías</option><option value="general">Público general</option><option value="university">Comunidad UTN</option></select><select aria-label="Filtrar por modalidad" value={filters.modality} onChange={(e) => updateFilter('modality', e.target.value)}><option value="">Todas las modalidades</option><option value="season">Temporada completa</option><option value="month">Un mes</option></select><select aria-label="Filtrar por período" value={filters.period} onChange={(e) => updateFilter('period', e.target.value)}><option value="">Todos los períodos</option>{enrollmentConfig.periods.map((period) => <option key={period.value} value={period.value}>{period.label}</option>)}</select></div>
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Solicitud</th><th>Fecha</th><th>Responsable</th><th>Alumno/a</th><th>Categoría</th><th>Modalidad</th><th>Total</th><th>Pago</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} onClick={() => navigate(`/admin/enrollments/${item.id}`)}><td><b>{item.enrollmentNumber}</b></td><td>{formatDate(item.createdAt)}</td><td>{item.guardian.firstName} {item.guardian.lastName}</td><td>{item.students.map((s) => `${s.firstName} ${s.lastName}`).join(', ')}</td><td>{item.category === 'university' ? 'Comunidad UTN' : 'General'}</td><td>{item.students.map((s) => s.modality === 'season' ? 'Temporada' : s.selectedMonth.replace('-', ' ')).join(', ')}</td><td>{formatARS(item.totalPrice)}</td><td><select className="payment-status-select" aria-label={`Estado de pago ${item.enrollmentNumber}`} value={item.paymentStatus || 'pending_payment'} disabled={paymentSaving[item.id]} onClick={(event) => event.stopPropagation()} onChange={(event) => updatePayment(item, event.target.value)}><option value="pending_payment">Falta pagar</option><option value="partial">Pago parcial</option><option value="paid">Pagado</option></select></td><td><span className={`status-pill status-${item.status}`}>{statusLabels[item.status]}</span></td><td><div className="admin-row-actions"><button type="button" title="Vista rápida" aria-label={`Vista rápida ${item.enrollmentNumber}`} onClick={(event) => { event.stopPropagation(); openQuickView(item) }}><Eye size={15}/></button><button type="button" title="Imprimir ficha de inscripción" aria-label={`Imprimir ${item.enrollmentNumber}`} onClick={(event) => { event.stopPropagation(); goToPrint(item) }}><Printer size={15}/></button><WhatsAppInviteAction phone={item.guardian.phone} adultName={`${item.guardian.firstName} ${item.guardian.lastName}`} enrollmentNumber={item.enrollmentNumber}/></div></td></tr>)}</tbody></table>{items.length === 0 && <div className="admin-empty">{error ? 'No se pudieron consultar los datos.' : 'No hay preinscripciones que coincidan con estos filtros.'}</div>}</div>
      <div className="admin-mobile-list">{items.map((item) => <article className="admin-mobile-record" key={item.id}><button type="button" className="admin-mobile-enrollment" onClick={() => openQuickView(item)} aria-label={`Vista rápida ${item.enrollmentNumber}`}><div className="admin-mobile-card-top"><b>{item.enrollmentNumber}</b><span className={`status-pill status-${item.status}`}>{statusLabels[item.status]}</span></div><div className="admin-mobile-person"><small>Responsable</small><strong>{item.guardian.firstName} {item.guardian.lastName}</strong></div><div className="admin-mobile-students"><small>{item.students.length === 1 ? 'Alumno/a' : 'Alumnos'}</small><span>{item.students.map((student) => `${student.firstName} ${student.lastName}`).join(', ')}</span></div><div className="admin-mobile-card-bottom"><span>{formatDate(item.createdAt)} · {item.category === 'university' ? 'Comunidad UTN' : 'General'}</span><strong>{formatARS(item.totalPrice)}</strong></div><span className="admin-mobile-quick"><Eye size={14}/> Vista rápida</span></button><label className="admin-mobile-payment">Estado de pago<select aria-label={`Estado de pago ${item.enrollmentNumber}`} value={item.paymentStatus || 'pending_payment'} disabled={paymentSaving[item.id]} onChange={(event) => updatePayment(item, event.target.value)}><option value="pending_payment">Falta pagar</option><option value="partial">Pago parcial</option><option value="paid">Pagado</option></select></label><div className="admin-mobile-actions"><button className="admin-secondary" onClick={() => navigate(`/admin/enrollments/${item.id}`)}><Pencil size={14}/> Editar</button><button className="admin-primary" onClick={() => goToPrint(item)}><Printer size={14}/> Imprimir</button><WhatsAppInviteAction phone={item.guardian.phone} adultName={`${item.guardian.firstName} ${item.guardian.lastName}`} enrollmentNumber={item.enrollmentNumber} compact/></div></article>)}{items.length === 0 && <div className="admin-empty">{error ? 'No se pudieron consultar los datos.' : 'No hay preinscripciones que coincidan con estos filtros.'}</div>}</div>
      <div className="admin-pagination"><span>Página {page} de {Math.max(1, Math.ceil(total / 12))}</span><div><button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft size={16}/> Anterior</button><button disabled={page >= Math.ceil(total / 12)} onClick={() => setPage((p) => p + 1)}>Siguiente <ChevronRight size={16}/></button></div></div></div>
    </>}
    {quickView && <div className="quick-view-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeQuickView() }}><section className="quick-view-dialog" role="dialog" aria-modal="true" aria-labelledby="quick-view-title"><header><div><span className="admin-kicker">VISTA RÁPIDA</span><h2 id="quick-view-title">Solicitud {quickView.summary.enrollmentNumber}</h2></div><button className="quick-view-close" onClick={closeQuickView} aria-label="Cerrar"><X size={20}/></button></header>{quickViewBusy ? <div className="admin-loading"><span/> Cargando datos…</div> : quickView.error ? <div className="admin-error" role="alert">{quickView.error}</div> : quickView.enrollment && <><div className="quick-view-content"><div className="quick-view-summary"><b>{quickView.enrollment.guardian.firstName} {quickView.enrollment.guardian.lastName}</b><span>{quickView.enrollment.guardian.email}</span><span>{quickView.enrollment.guardian.phone}</span><span>{quickView.enrollment.students.length} alumno(s) · {formatARS(quickView.enrollment.totalPrice)}</span><span>Pago: {paymentLabels[quickView.enrollment.paymentStatus || 'pending_payment']}</span></div>{quickView.enrollment.students.map((student) => <div className="quick-view-student" key={student.id}><b>{student.firstName} {student.lastName}</b><span>DNI {student.dni} · {student.modality === 'season' ? 'Temporada completa' : enrollmentConfig.periods.find((period) => period.value === student.selectedMonth)?.label}</span><span>{[student.address, student.city, student.province].filter(Boolean).join(', ')}</span></div>)}</div><footer><button className="admin-secondary" onClick={() => { closeQuickView(); goToPrint(quickView.summary) }}><Printer size={15}/> Imprimir inscripción</button><button className="admin-primary" onClick={() => { closeQuickView(); navigate(`/admin/enrollments/${quickView.summary.id}`) }}><Pencil size={15}/> Abrir y editar</button></footer></>}</section></div>}
  </section>
}
function Stat({ icon, label, value, color }) { return <div className="admin-stat"><span className={`stat-icon stat-${color}`}>{icon}</span><div><small>{label}</small><b>{value}</b></div></div> }
function MiniBar({ label, count, total, color }) { const percent = total ? Math.round(count/total*100) : 0; return <div className="mini-bar"><div><span>{label}</span><b>{count}</b></div><div className="mini-track"><span className={`bar-${color}`} style={{width:`${percent}%`}}/></div></div> }
function WhatsAppInviteAction({ phone, adultName, enrollmentNumber, compact = false }) {
  const href = createParentWhatsAppInviteUrl(phone, adultName)
  const label = `Abrir mensaje de invitación por WhatsApp para ${adultName} (${enrollmentNumber})`
  const content = <><MessageCircle size={15}/>{compact && <span>WhatsApp</span>}</>
  if (!href) return <button type="button" className={`admin-whatsapp-action${compact ? ' compact' : ''}`} title="El teléfono no tiene un formato válido para WhatsApp" aria-label={label} disabled onClick={(event) => event.stopPropagation()}>{content}</button>
  return <a className={`admin-whatsapp-action${compact ? ' compact' : ''}`} href={href} target="_blank" rel="noopener noreferrer" title="Abrir mensaje de invitación por WhatsApp" aria-label={label} onClick={(event) => event.stopPropagation()}>{content}</a>
}
function AgeGroupsPrintSheet({ roster }) {
  return <div className="age-groups-print-area">
    <header><span>UTN · FACULTAD REGIONAL TUCUMÁN</span><h1>Listado de grupos y cumpleaños</h1><p>Edad actual al {formatDate(`${roster.referenceDate}T12:00:00`)} · Colonia de Vacaciones 2026/2027</p></header>
    {roster.groups.map((group) => <section key={group.id}><div className="age-print-group-heading"><h2>{group.name} · {group.minAge} a {group.maxAge} años</h2><b>{group.students.length} alumno{group.students.length === 1 ? '' : 's'}</b></div>{group.students.length ? <table><thead><tr><th>#</th><th>Apellido y nombre</th><th>Edad</th></tr></thead><tbody>{group.students.map((student, index) => <tr key={`${student.lastName}-${student.firstName}-${index}`}><td>{index + 1}</td><td>{student.lastName}, {student.firstName}</td><td>{student.age} años</td></tr>)}</tbody></table> : <p>Sin alumnos registrados.</p>}</section>)}
    {roster.outsideRange.length > 0 && <section><div className="age-print-group-heading"><h2>Fuera de los rangos de 4 a 14 años o edad no disponible</h2><b>{roster.outsideRange.length} alumno{roster.outsideRange.length === 1 ? '' : 's'}</b></div><table><thead><tr><th>#</th><th>Apellido y nombre</th><th>Edad</th></tr></thead><tbody>{roster.outsideRange.map((student, index) => <tr key={`${student.lastName}-${student.firstName}-${index}`}><td>{index + 1}</td><td>{student.lastName}, {student.firstName}</td><td>{student.age === null ? 'No disponible' : `${student.age} años`}</td></tr>)}</tbody></table></section>}
    <section><div className="age-print-group-heading"><h2>Cumpleaños durante la colonia · {formatISODate(roster.seasonPeriod.startDate)} al {formatISODate(roster.seasonPeriod.endDate)}</h2><b>{roster.seasonBirthdays.length} cumpleaños</b></div>{roster.seasonBirthdays.length ? <table><thead><tr><th>#</th><th>Apellido y nombre</th><th>Fecha</th><th>Cumple</th></tr></thead><tbody>{roster.seasonBirthdays.map((student, index) => <tr key={`${student.lastName}-${student.firstName}-${student.birthdayDate}-${index}`}><td>{index + 1}</td><td>{student.lastName}, {student.firstName}</td><td>{formatISODate(student.birthdayDate)}</td><td>{student.ageTurning} años</td></tr>)}</tbody></table> : <p>Sin cumpleaños registrados durante la colonia.</p>}</section>
    <footer>Documento de uso administrativo · Generado el {new Date().toLocaleString('es-AR')}</footer>
  </div>
}

function AdminEnrollmentDetail({ admin }) {
  const { id } = useParams()
  const location = useLocation()
  const [enrollment, setEnrollment] = useState(null)
  const [records, setRecords] = useState(null)
  const [medicalLoading, setMedicalLoading] = useState(false)
  const [medicalError, setMedicalError] = useState('')
  const [status, setStatus] = useState('pending_review')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [editingEnrollment, setEditingEnrollment] = useState(false)
  const [savingEnrollment, setSavingEnrollment] = useState(false)
  const [printMode, setPrintMode] = useState(location.state?.printMode || '')
  const [queuedPrintMode, setQueuedPrintMode] = useState('')
  const navigate = useNavigate()
  useEffect(() => {
    if (!printMode || !enrollment) return undefined
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => window.print()))
    const clearPrintMode = () => setPrintMode('')
    window.addEventListener('afterprint', clearPrintMode, { once: true })
    return () => { cancelAnimationFrame(frame); window.removeEventListener('afterprint', clearPrintMode) }
  }, [printMode, enrollment])
  useEffect(() => {
    if (!queuedPrintMode) return
    if (medicalError) { setQueuedPrintMode(''); return }
    if (records !== null && !medicalLoading) { setPrintMode(queuedPrintMode); setQueuedPrintMode('') }
  }, [queuedPrintMode, records, medicalLoading, medicalError])
  useEffect(()=>{let alive=true;setLoading(true);setEnrollment(null);setRecords(null);setMedicalError('');setError('');api.get(`/admin/enrollments/${id}`).then(({data})=>{if(alive){setEnrollment(data.enrollment);setStatus(data.enrollment.status);setNotes(data.enrollment.administrativeNotes||'')}}).catch((err)=>{if(alive)setError(err.response?.data?.error||'No se pudo cargar el detalle.')}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[id])
  useEffect(() => {
    if (!enrollment) return undefined
    let alive = true
    setMedicalLoading(true)
    setMedicalError('')
    api.get(`/admin/enrollments/${id}/medical`).then(({ data }) => { if (alive) setRecords(data.records) }).catch((err) => { if (alive) setMedicalError(err.response?.data?.error || 'No se pudo cargar la ficha médica.') }).finally(() => { if (alive) setMedicalLoading(false) })
    return () => { alive = false }
  }, [id, enrollment?.id])
  const loadMedical = async () => { setMedicalLoading(true); setMedicalError(''); try { const {data}=await api.get(`/admin/enrollments/${id}/medical`);setRecords(data.records) } catch(err) {setMedicalError(err.response?.data?.error||'No se pudo cargar la ficha médica.')} finally {setMedicalLoading(false)} }
  const requestPrint = (mode) => {
    if (records !== null && !medicalLoading) { setPrintMode(mode); return }
    setQueuedPrintMode(mode)
    if (!medicalLoading) loadMedical()
  }
  const saveEnrollmentEdit = async (payload) => { setSavingEnrollment(true); setError(''); try { const { data } = await api.patch(`/admin/enrollments/${id}`, payload); setEnrollment(data.enrollment); setEditingEnrollment(false) } catch (err) { setError(err.response?.data?.error || 'No se pudieron guardar los datos de inscripción.') } finally { setSavingEnrollment(false) } }
  const saveMedicalEdit = async (studentId, payload) => { const { data } = await api.patch(`/admin/enrollments/${id}/students/${studentId}/medical`, payload); setRecords((current) => (current || []).map((item) => item.studentId === studentId ? { ...item, medical: data.medical } : item)) }
  const saveStatus = async (event) => { event.preventDefault();setSaved(false);try{const {data}=await api.patch(`/admin/enrollments/${id}/status`,{status,administrativeNotes:notes});setEnrollment(data.enrollment);setSaved(true)}catch(err){setError(err.response?.data?.error||'No se pudieron guardar los cambios.')} }
  if(loading)return <div className="admin-content"><div className="admin-loading"><span/> Cargando ficha…</div></div>
  if(!enrollment)return <div className="admin-content"><div className="admin-error">{error||'No encontramos la preinscripción.'}</div><button className="admin-secondary" onClick={()=>navigate('/admin/dashboard')}>Volver al dashboard</button></div>
  const medicalById = new Map((records||[]).map((record)=>[record.studentId,record.medical]))
  const canEditMedical = admin.permissions?.includes('medical:read') && (admin.permissions?.includes('medical:manage') || admin.role === 'administrator')
  return <section className={`admin-content admin-detail-page${printMode ? ` print-mode-${printMode}` : ''}`}><div className="admin-breadcrumb"><Link to="/admin/dashboard"><ArrowLeft size={15}/> Preinscripciones</Link><span>/</span><b>{enrollment.enrollmentNumber}</b></div><div className="admin-page-heading"><div><span className="admin-kicker">DETALLE DE SOLICITUD</span><h1>{enrollment.guardian.firstName} {enrollment.guardian.lastName}</h1><p>{enrollment.enrollmentNumber} · Recibida el {formatDate(enrollment.createdAt)}</p></div><div className="admin-heading-actions print-actions"><button className="admin-secondary" onClick={() => setEditingEnrollment((value) => !value)}><Pencil size={16}/>{editingEnrollment ? 'Cancelar edición' : 'Editar ficha de inscripción'}</button><button className="admin-secondary" onClick={loadMedical} disabled={medicalLoading}><HeartPulse size={16}/>{medicalLoading ? 'Cargando ficha médica…' : records ? 'Actualizar ficha médica' : 'Reintentar ficha médica'}</button><button className="admin-secondary" onClick={()=>setPrintMode('enrollment')}><Printer size={16}/> Imprimir inscripción</button><button className="admin-secondary" onClick={()=>requestPrint('medical')}><HeartPulse size={16}/> Imprimir fichas médicas</button><button className="admin-primary" onClick={()=>requestPrint('all')}><Download size={16}/> Imprimir / guardar PDF completo</button></div></div>{error&&<div className="admin-error" role="alert">{error}</div>}
    {editingEnrollment ? <EnrollmentEditForm enrollment={enrollment} saving={savingEnrollment} onCancel={() => setEditingEnrollment(false)} onSave={saveEnrollmentEdit}/> : <div className="detail-columns"><div className="detail-main"><article className="admin-panel detail-card"><div className="admin-panel-heading"><div><h2>Ficha de inscripción · adulto responsable</h2><p>Datos de contacto, domicilio y estado de solicitud</p></div><span className={`status-pill status-${enrollment.status}`}>{statusLabels[enrollment.status]}</span></div><div className="detail-data-grid"><Data label="Nombre completo" value={`${enrollment.guardian.firstName} ${enrollment.guardian.lastName}`}/><Data label="DNI" value={enrollment.guardian.dni}/><Data label="Fecha de nacimiento" value={formatDate(enrollment.guardianBirthDate)}/><Data label="Parentesco" value={enrollment.guardianRelationship}/><Data label="Correo" value={enrollment.guardian.email}/><Data label="Teléfono" value={enrollment.guardian.phone}/><Data label="Domicilio" value={`${enrollment.guardianAddress}, ${enrollment.guardianCity}, ${enrollment.guardianProvince}`}/><Data label="Vínculo UTN" value={enrollment.affiliation}/></div></article>
    <article className="admin-panel detail-card"><div className="admin-panel-heading"><div><h2>Alumnos ({enrollment.students.length})</h2><p>Ficha de inscripción · período, modalidad e importe individual</p></div></div>{enrollment.students.map((student)=><div className="detail-student" key={student.id}><div className="detail-student-head"><div><b>{student.firstName} {student.lastName}</b><small>DNI {student.dni} · Nacimiento {formatDate(student.birthDate)}</small></div><strong>{formatARS(student.price?.total)}</strong></div><div className="detail-data-grid"><Data label="Domicilio" value={[student.address,student.city,student.province].filter(Boolean).join(', ')}/><Data label="Género" value={student.gender||'No informado'}/><Data label="Actividades preferidas" value={(student.activities||[]).join(', ')||'Sin preferencia indicada'}/><Data label="Modalidad" value={student.modality==='season'?'Temporada completa':enrollmentConfig.periods.find((p)=>p.value===student.selectedMonth)?.label}/><Data label="Fechas de asistencia" value={student.modality === 'month' ? (student.periodStartDate && student.periodEndDate ? `${formatDate(student.periodStartDate)} al ${formatDate(student.periodEndDate)}` : 'Pendiente de completar') : 'Temporada completa'}/><Data label="Colonia" value={formatARS(student.price?.base)}/><Data label="Seguro" value={formatARS(student.price?.insurance)}/></div></div>)}</article>
    <article className="admin-panel detail-card"><div className="admin-panel-heading"><div><h2>Ficha médica</h2><p>Datos sensibles · permiso específico</p></div><HeartPulse size={18}/></div>{medicalLoading&&!records?<div className="medical-locked"><ShieldCheck size={22}/><p>Cargando la ficha médica protegida…</p></div>:medicalError?<div className="medical-locked"><ShieldCheck size={22}/><p>{medicalError}</p><button className="admin-secondary" onClick={loadMedical}>Reintentar carga</button></div>:!records?<div className="medical-locked"><ShieldCheck size={22}/><p>La ficha médica estará disponible cuando se complete su carga.</p><button className="admin-secondary" onClick={loadMedical}>Cargar ficha protegida</button></div>:records.map((record)=>{const student=enrollment.students.find((s)=>s.id===record.studentId);return <MedicalCard key={record.studentId} record={record.medical} student={student} onSave={saveMedicalEdit} canEdit={canEditMedical}/>})}</article>
    <article className="admin-panel detail-card"><div className="admin-panel-heading"><div><h2>Consentimientos</h2><p>Versiones y fecha registrada</p></div></div><div className="consent-admin-grid">{[['Términos',enrollment.consents.terms],['Privacidad',enrollment.consents.privacy],['Datos correctos',enrollment.consents.accuracy]].map(([label,item])=><Data key={label} label={label} value={item?.accepted?`Aceptado · v${item.version} · ${new Date(item.acceptedAt).toLocaleString('es-AR')}`:'Pendiente'}/>)}</div></article></div>
    <aside className="admin-panel status-edit-card"><div className="admin-panel-heading"><div><h2>Seguimiento</h2><p>Estado y notas internas</p></div></div><form onSubmit={saveStatus}><label>Estado<select value={status} onChange={(e)=>setStatus(e.target.value)}>{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>Observaciones administrativas<textarea rows="6" value={notes} onChange={(e)=>setNotes(e.target.value)} placeholder="Notas para el equipo…"/></label>{saved&&<p className="saved-message"><CheckCircle2 size={15}/> Cambios guardados</p>}<button className="admin-primary">Guardar cambios</button></form></aside></div>}
    <div className="print-area">{enrollment.students.map((student,index)=><Fragment key={student.id}><EnrollmentPrintSheet student={student} enrollment={enrollment} index={index+1} total={enrollment.students.length}/>{records&&<MedicalPrintSheet student={student} enrollment={enrollment} record={medicalById.get(student.id)} index={index+1} total={enrollment.students.length}/>}</Fragment>)}</div>
  </section>
}

function Data({label,value}) {return <div className="detail-data"><small>{label}</small><b>{value||'—'}</b></div>}
function FormField({ label, value, onChange, type = 'text', required = true }) { return <label className="admin-edit-field">{label}<input type={type} value={value ?? ''} onChange={onChange} required={required}/></label> }
function EnrollmentEditForm({ enrollment, saving, onCancel, onSave }) {
  const [draft, setDraft] = useState(() => ({ guardian: { ...enrollment.guardian }, guardianRelationship: enrollment.guardianRelationship || 'Otro', guardianBirthDate: enrollment.guardianBirthDate || '', guardianAddress: enrollment.guardianAddress || '', guardianCity: enrollment.guardianCity || '', guardianProvince: enrollment.guardianProvince || '', students: enrollment.students.map((student) => ({ ...student, activities: [...(student.activities || [])] })) }))
  const setGuardian = (key, value) => setDraft((current) => ({ ...current, guardian: { ...current.guardian, [key]: value } }))
  const setTop = (key, value) => setDraft((current) => ({ ...current, [key]: value }))
  const setStudent = (index, key, value) => setDraft((current) => ({ ...current, students: current.students.map((student, itemIndex) => itemIndex === index ? { ...student, [key]: value } : student) }))
  const submit = (event) => { event.preventDefault(); onSave({ guardian: { ...draft.guardian, birthDate: draft.guardianBirthDate, address: draft.guardianAddress, city: draft.guardianCity, province: draft.guardianProvince }, guardianRelationship: draft.guardianRelationship, students: draft.students.map(({ id, firstName, lastName, dni, birthDate, address, city, province, gender, activities, modality, periodStartDate, periodEndDate }) => ({ id, firstName, lastName, dni, birthDate, address, city, province, gender: gender || '', activities: activities || [], modality, periodStartDate: periodStartDate || '', periodEndDate: periodEndDate || '' })) }) }
  return <form className="admin-panel enrollment-edit-form" onSubmit={submit}><div className="admin-panel-heading"><div><h2>Editar ficha de inscripción</h2><p>Los importes y la modalidad se conservan tal como fueron registrados.</p></div></div><fieldset><legend>Adulto responsable</legend><div className="admin-edit-grid"><FormField label="Nombre" value={draft.guardian.firstName} onChange={(e) => setGuardian('firstName', e.target.value)}/><FormField label="Apellido" value={draft.guardian.lastName} onChange={(e) => setGuardian('lastName', e.target.value)}/><FormField label="DNI" value={draft.guardian.dni} onChange={(e) => setGuardian('dni', e.target.value)}/><FormField label="Fecha de nacimiento" type="date" value={draft.guardianBirthDate} onChange={(e) => setTop('guardianBirthDate', e.target.value)}/><FormField label="Teléfono" value={draft.guardian.phone} onChange={(e) => setGuardian('phone', e.target.value)}/><FormField label="Correo electrónico" type="email" value={draft.guardian.email} onChange={(e) => setGuardian('email', e.target.value)}/><FormField label="Domicilio" value={draft.guardianAddress} onChange={(e) => setTop('guardianAddress', e.target.value)}/><FormField label="Localidad" value={draft.guardianCity} onChange={(e) => setTop('guardianCity', e.target.value)}/><label className="admin-edit-field">Provincia<select value={draft.guardianProvince} onChange={(e) => setTop('guardianProvince', e.target.value)} required>{provinces.map((province) => <option key={province}>{province}</option>)}</select></label><label className="admin-edit-field">Parentesco<select value={draft.guardianRelationship} onChange={(e) => setTop('guardianRelationship', e.target.value)}>{['Padre','Madre','Tutor/a','Otro'].map((value) => <option key={value}>{value}</option>)}</select></label></div></fieldset>{draft.students.map((student, index) => <fieldset key={student.id}><legend>Alumno/a {index + 1}</legend><div className="admin-edit-grid"><FormField label="Nombre" value={student.firstName} onChange={(e) => setStudent(index, 'firstName', e.target.value)}/><FormField label="Apellido" value={student.lastName} onChange={(e) => setStudent(index, 'lastName', e.target.value)}/><FormField label="DNI" value={student.dni} onChange={(e) => setStudent(index, 'dni', e.target.value)}/><FormField label="Fecha de nacimiento" type="date" value={student.birthDate} onChange={(e) => setStudent(index, 'birthDate', e.target.value)}/><FormField label="Domicilio" value={student.address} onChange={(e) => setStudent(index, 'address', e.target.value)}/><FormField label="Localidad" value={student.city} onChange={(e) => setStudent(index, 'city', e.target.value)}/><label className="admin-edit-field">Provincia<select value={student.province} onChange={(e) => setStudent(index, 'province', e.target.value)} required>{provinces.map((province) => <option key={province}>{province}</option>)}</select></label><FormField label="Género" required={false} value={student.gender} onChange={(e) => setStudent(index, 'gender', e.target.value)}/><label className="admin-edit-field admin-edit-wide">Actividades preferidas<input value={(student.activities || []).join(', ')} onChange={(e) => setStudent(index, 'activities', e.target.value.split(',').map((value) => value.trim()).filter(Boolean))} placeholder="Separadas por coma"/></label>{student.modality === 'month' && <><FormField label="Fecha desde" type="date" value={student.periodStartDate} onChange={(e) => setStudent(index, 'periodStartDate', e.target.value)}/><FormField label="Fecha hasta" type="date" value={student.periodEndDate} onChange={(e) => setStudent(index, 'periodEndDate', e.target.value)}/></>}</div></fieldset>)}<div className="admin-edit-actions"><button type="button" className="admin-secondary" onClick={onCancel}>Cancelar</button><button className="admin-primary" disabled={saving}><Save size={15}/>{saving ? 'Guardando...' : 'Guardar ficha'}</button></div></form>
}
function MedicalCard({ record, student, onSave, canEdit }) {
  const empty = { noMedicalInfo: false, insurance: '', insuranceNumber: '', bloodType: '', hasAllergies: 'No', allergies: '', takesMedication: 'No', medications: '', hasCondition: 'No', conditions: '', treatments: '', hasRestriction: 'No', restrictions: '', observations: '', emergencyName: '', emergencyPhone: '', emergencyRelationship: '' }
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState(() => ({ ...empty, ...(record || {}) }))
  useEffect(() => setDraft({ ...empty, ...(record || {}) }), [record])
  const change = (key, value) => setDraft((current) => ({ ...current, [key]: value }))
  const submit = async (event) => { event.preventDefault(); setError(''); setSaving(true); try { await onSave(student.id, draft); setEditing(false) } catch (err) { setError(err.response?.data?.error || 'No se pudo guardar la ficha médica.') } finally { setSaving(false) } }
  const fields = [['insurance','Cobertura médica'],['insuranceNumber','Número de afiliado'],['bloodType','Grupo sanguíneo'],['allergies','Detalle de alergias'],['medications','Medicamentos'],['conditions','Condiciones médicas'],['treatments','Tratamientos'],['restrictions','Restricciones físicas'],['observations','Observaciones'],['emergencyName','Contacto de emergencia'],['emergencyPhone','Teléfono de emergencia'],['emergencyRelationship','Relación del contacto']]
  if (editing) return <form className="medical-edit-form" onSubmit={submit}><h3>Editar ficha médica ? {student.firstName} {student.lastName}</h3><label className="medical-edit-check"><input type="checkbox" checked={draft.noMedicalInfo} onChange={(e) => change('noMedicalInfo', e.target.checked)}/> Sin información médica relevante</label><div className="admin-edit-grid">{fields.map(([key,label]) => <FormField key={key} label={label} required={false} value={draft[key]} onChange={(e) => change(key, e.target.value)}/>)}{[['hasAllergies','¿Tiene alergias?'],['takesMedication','¿Toma medicación?'],['hasCondition','¿Tiene condiciones médicas?'],['hasRestriction','¿Tiene restricciones físicas?']].map(([key,label]) => <label className="admin-edit-field" key={key}>{label}<select value={draft[key]} onChange={(e) => change(key, e.target.value)}><option>No</option><option>Sí</option></select></label>)}</div>{error && <div className="admin-error" role="alert">{error}</div>}<div className="admin-edit-actions"><button type="button" className="admin-secondary" onClick={() => setEditing(false)}>Cancelar</button><button className="admin-primary" disabled={saving}><Save size={15}/>{saving ? 'Guardando...' : 'Guardar ficha médica'}</button></div></form>
  const items = [['Cobertura médica',record?.insurance],['Número de afiliado',record?.insuranceNumber],['Grupo sanguíneo',record?.bloodType],['Alergias',record?.noMedicalInfo?'Sin información relevante':(record?.hasAllergies || 'No') + (record?.hasAllergies === 'Sí' ? ' ? ' + record.allergies : '')],['Medicación habitual',record?.noMedicalInfo?'Sin información relevante':(record?.takesMedication || 'No') + (record?.takesMedication === 'Sí' ? ' ? ' + record.medications : '')],['Condiciones médicas',record?.noMedicalInfo?'Sin información relevante':(record?.hasCondition || 'No') + (record?.hasCondition === 'Sí' ? ' ? ' + record.conditions : '')],['Tratamientos',record?.treatments],['Actividad física',record?.noMedicalInfo?'Sin información relevante':(record?.hasRestriction || 'No') + (record?.hasRestriction === 'Sí' ? ' ? ' + record.restrictions : '')],['Observaciones',record?.observations],['Contacto de emergencia',record?.emergencyName],['Teléfono de emergencia',record?.emergencyPhone],['Relación',record?.emergencyRelationship]]
  return <div className="medical-record-card"><div className="medical-record-heading"><h3>{student?.firstName} {student?.lastName}</h3>{canEdit&&<button className="admin-secondary" onClick={() => setEditing(true)}><Pencil size={14}/> Editar datos médicos</button>}</div>{record ? <div className="detail-data-grid">{items.map(([label,value]) => <Data key={label} label={label} value={value}/>)}</div> : <div className="medical-locked">Todavía no hay ficha médica guardada.</div>}</div>
}
function PrintHeader({ title, enrollment, index, total, confidential = false }) { return <header className="print-document-header"><div className="print-logo"><img src="/utn-tuc.png" alt="UTN"/></div><div><small>UNIVERSIDAD TECNOLÓGICA NACIONAL · FACULTAD REGIONAL TUCUMÁN</small><h1>{title}</h1><p>Temporada 2026 / 2027 · Solicitud {enrollment.enrollmentNumber} · Alumno {index} de {total}</p></div><b className="print-confidential">{confidential ? 'CONFIDENCIAL' : 'USO INSTITUCIONAL'}</b></header> }
function EnrollmentPrintSheet({student,enrollment,index,total}) { const guardian=enrollment.guardian; return <article className="print-sheet print-enrollment"><PrintHeader title="Ficha de inscripción" enrollment={enrollment} index={index} total={total}/><section><h2>Alumno/a</h2><div className="print-grid"><Data label="Nombre y apellido" value={`${student.firstName} ${student.lastName}`}/><Data label="DNI" value={student.dni}/><Data label="Fecha de nacimiento" value={formatDate(student.birthDate)}/><Data label="Género" value={student.gender||'No informado'}/><Data label="Domicilio" value={[student.address,student.city,student.province].filter(Boolean).join(', ')}/><Data label="Actividades preferidas" value={(student.activities||[]).join(', ')||'Sin preferencia indicada'}/></div></section><section><h2>Adulto responsable</h2><div className="print-grid"><Data label="Nombre y apellido" value={`${guardian.firstName} ${guardian.lastName}`}/><Data label="DNI" value={guardian.dni}/><Data label="Fecha de nacimiento" value={enrollment.guardianBirthDate?formatDate(enrollment.guardianBirthDate):'—'}/><Data label="Parentesco" value={enrollment.guardianRelationship}/><Data label="Teléfono" value={guardian.phone}/><Data label="Correo electrónico" value={guardian.email}/><Data label="Domicilio" value={[enrollment.guardianAddress,enrollment.guardianCity,enrollment.guardianProvince].filter(Boolean).join(', ')}/><Data label="Vínculo UTN" value={enrollment.affiliation}/></div></section><section><h2>Modalidad e importe</h2><div className="print-grid"><Data label="Modalidad" value={student.modality==='season'?'Temporada completa':enrollmentConfig.periods.find((p)=>p.value===student.selectedMonth)?.label}/><Data label="Fechas de asistencia" value={student.modality === 'month' ? (student.periodStartDate && student.periodEndDate ? `${formatDate(student.periodStartDate)} al ${formatDate(student.periodEndDate)}` : 'Pendiente de completar') : 'Temporada completa'}/><Data label="Estado" value={statusLabels[enrollment.status]}/><Data label="Colonia" value={formatARS(student.price?.base)}/><Data label="Seguro obligatorio" value={formatARS(student.price?.insurance)}/><Data label="Total alumno/a" value={formatARS(student.price?.total)}/><Data label="Total solicitud" value={formatARS(enrollment.totalPrice)}/></div></section><section><h2>Consentimientos</h2><div className="print-grid">{[['Términos',enrollment.consents?.terms],['Privacidad',enrollment.consents?.privacy],['Datos correctos',enrollment.consents?.accuracy]].map(([label,item])=><Data key={label} label={label} value={item?.accepted?`Aceptado · v${item.version} · ${new Date(item.acceptedAt).toLocaleDateString('es-AR')}`:'Pendiente'}/>)}</div></section><PrintFooter/></article> }
function MedicalPrintSheet({student,enrollment,record,index,total}) { const items=[['Cobertura médica',record?.insurance],['Número de afiliado',record?.insuranceNumber],['Grupo sanguíneo',record?.bloodType],['Alergias',record?.noMedicalInfo?'Sin información relevante':`${record?.hasAllergies||'No'}${record?.hasAllergies==='Sí'?` · ${record.allergies}`:''}`],['Medicación habitual',record?.noMedicalInfo?'Sin información relevante':`${record?.takesMedication||'No'}${record?.takesMedication==='Sí'?` · ${record.medications}`:''}`],['Condiciones médicas',record?.noMedicalInfo?'Sin información relevante':`${record?.hasCondition||'No'}${record?.hasCondition==='Sí'?` · ${record.conditions}`:''}`],['Tratamientos',record?.treatments],['Actividad física',record?.noMedicalInfo?'Sin información relevante':`${record?.hasRestriction||'No'}${record?.hasRestriction==='Sí'?` · ${record.restrictions}`:''}`],['Observaciones',record?.observations],['Contacto de emergencia',record?.emergencyName],['Teléfono de emergencia',record?.emergencyPhone],['Relación',record?.emergencyRelationship]]; return <article className="print-sheet print-medical"><PrintHeader title="Ficha médica" enrollment={enrollment} index={index} total={total} confidential/><section><h2>Identificación</h2><div className="print-grid"><Data label="Alumno/a" value={`${student.firstName} ${student.lastName}`}/><Data label="DNI" value={student.dni}/><Data label="Fecha de nacimiento" value={formatDate(student.birthDate)}/><Data label="Adulto responsable" value={`${enrollment.guardian.firstName} ${enrollment.guardian.lastName}`}/><Data label="Teléfono del responsable" value={enrollment.guardian.phone}/></div></section><section><h2>Información médica y emergencia</h2><div className="print-grid">{items.map(([label,value])=><Data key={label} label={label} value={value||'No informado'}/>)}</div></section><PrintFooter/></article> }
function PrintFooter() { return <footer className="print-document-footer"><span>Documento de uso interno · Datos personales protegidos</span><span>Impreso el {new Date().toLocaleDateString('es-AR')}</span></footer> }

export default AdminArea
