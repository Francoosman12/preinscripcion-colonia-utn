import { useEffect, useState } from 'react'
import { ArrowDownToLine, ArrowLeft, BadgeCheck, CalendarDays, CheckCircle2, Menu, ChevronLeft, ChevronRight, ClipboardList, Download, FilePlus2, HeartPulse, LayoutDashboard, LogOut, Printer, Search, ShieldCheck, Users, X } from 'lucide-react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import EnrollmentWizard from '../pages/EnrollmentWizard.jsx'
import { enrollmentConfig, formatARS } from '../config/enrollment.js'
import api from '../services/api.js'
import './admin.css'

const statusLabels = { pending_review: 'Pendiente', in_review: 'En revisión', approved: 'Aprobada', rejected: 'Rechazada' }
const formatDate = (value) => value ? new Date(value).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'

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
  if (loading) return <div className="admin-loading"><span/> Verificando acceso…</div>
  if (authError || !admin) return <Navigate to="/admin/login" replace state={{ from: location.pathname }}/>
  if (location.pathname.endsWith('/enrollments/new')) return <EnrollmentWizard adminMode />
  return <AdminShell admin={admin} onLogout={async () => { await api.post('/admin/logout').catch(()=>{}); navigate('/admin/login',{replace:true}) }}><Routes><Route index element={<Navigate to="dashboard" replace/>}/><Route path="dashboard" element={<AdminDashboard/>}/><Route path="enrollments/:id" element={<AdminEnrollmentDetail admin={admin}/>}/><Route path="*" element={<Navigate to="dashboard" replace/>}/></Routes></AdminShell>
}

function AdminShell({ admin, onLogout, children }) {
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
      <Link className="admin-nav-item active" to="/admin/dashboard" onClick={closeMenu}><LayoutDashboard size={17}/> Dashboard</Link>
      <Link className="admin-nav-item" to="/admin/dashboard#inscripciones" onClick={closeMenu}><ClipboardList size={17}/> Preinscripciones</Link>
      <div className="admin-sidebar-bottom"><div className="admin-avatar">{admin.name?.slice(0,1)?.toUpperCase() || 'A'}</div><div className="admin-user"><b>{admin.name}</b><small>{admin.role === 'administrator' ? 'Administrador' : 'Personal autorizado'}</small></div><button title="Cerrar sesión" onClick={() => { closeMenu(); onLogout() }}><LogOut size={17}/></button></div>
    </aside>
    {menuOpen && <button type="button" className="admin-sidebar-backdrop" onClick={closeMenu} aria-label="Cerrar menú de administración"/>}
    <main className="admin-main">
      <header className="admin-topbar"><button type="button" className="admin-menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-controls="admin-navigation" aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}>{menuOpen ? <X size={20}/> : <Menu size={20}/>}</button><div className="admin-topbar-brand"><small>COLONIA DE VACACIONES</small><b>UTN · Facultad Regional Tucumán</b></div><span className="admin-session"><span/> Sesión segura</span></header>
      {children}
    </main>
  </div>
}
function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState({ status: '', category: '', modality: '', period: '' })
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const updateFilter = (key, value) => { setPage(1); setFilters((old)=>({...old,[key]:value})) }
  useEffect(() => { api.get('/admin/dashboard').then(({data})=>setStats(data)).catch((err)=>setError(err.response?.data?.error || 'No se pudieron cargar los indicadores.')) }, [])
  useEffect(() => {
    let active = true
    const timer = setTimeout(() => api.get('/admin/enrollments', { params: { page, limit: 12, q: query, ...filters } }).then(({data})=>{ if(active){setItems(data.items);setTotal(data.total);setError('')} }).catch((err)=>{if(active)setError(err.response?.data?.error || 'No se pudieron cargar las preinscripciones.')}), 250)
    return () => { active = false; clearTimeout(timer) }
  }, [page, query, filters])
  const downloadCsv = async () => {
    try { const {data} = await api.get('/admin/enrollments/export.csv',{responseType:'blob'}); const url=URL.createObjectURL(data); const a=document.createElement('a'); a.href=url; a.download='preinscripciones.csv'; a.click(); URL.revokeObjectURL(url) }
    catch { setError('No se pudo exportar el archivo CSV.') }
  }
  return <section className="admin-content"><div className="admin-page-heading"><div><span className="admin-kicker">TEMPORADA 2026 / 2027</span><h1>Dashboard</h1><p>Resumen y seguimiento de las preinscripciones de la colonia.</p></div><div className="admin-heading-actions"><button className="admin-secondary" onClick={downloadCsv}><Download size={16}/> Exportar CSV</button><button className="admin-primary" onClick={()=>navigate('/admin/enrollments/new')}><FilePlus2 size={16}/> Inscribir alumno</button></div></div>{error && <div className="admin-error" role="alert">{error}</div>}
    <div className="admin-stat-grid"><Stat icon={<ClipboardList/>} label="Preinscripciones" value={stats?.enrollments ?? '—'} color="blue"/><Stat icon={<Users/>} label="Alumnos" value={stats?.students ?? '—'} color="orange"/><Stat icon={<CalendarDays/>} label="Pendientes" value={stats?.pending ?? '—'} color="amber"/><Stat icon={<BadgeCheck/>} label="Aprobadas" value={stats?.approved ?? '—'} color="green"/></div>
    <div className="admin-chart-grid"><div className="admin-panel chart-panel"><div className="admin-panel-heading"><div><h2>Alumnos por modalidad</h2><p>Distribución del período elegido</p></div></div><MiniBar label="Temporada completa" count={stats?.byModality?.season || 0} total={stats?.students || 0} color="blue"/><MiniBar label="Un solo mes" count={stats?.byModality?.month || 0} total={stats?.students || 0} color="orange"/></div><div className="admin-panel chart-panel"><div className="admin-panel-heading"><div><h2>Por categoría</h2><p>Composición de la comunidad</p></div></div><MiniBar label="Público general" count={stats?.byCategory?.general || 0} total={stats?.students || 0} color="blue"/><MiniBar label="Comunidad universitaria" count={stats?.byCategory?.university || 0} total={stats?.students || 0} color="orange"/></div></div>
    <div className="admin-panel enrollment-panel" id="inscripciones"><div className="admin-panel-heading enrollment-heading"><div><h2>Preinscripciones</h2><p>{total} solicitudes registradas · datos identificatorios parcialmente ocultos</p></div></div><div className="admin-filters"><label className="admin-search"><Search size={16}/><input value={query} onChange={(e)=>{setPage(1);setQuery(e.target.value)}} placeholder="Buscar por nombre, DNI o número"/></label><select aria-label="Filtrar por estado" value={filters.status} onChange={(e)=>updateFilter('status',e.target.value)}><option value="">Todos los estados</option>{Object.entries(statusLabels).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select><select aria-label="Filtrar por categoría" value={filters.category} onChange={(e)=>updateFilter('category',e.target.value)}><option value="">Todas las categorías</option><option value="general">Público general</option><option value="university">Comunidad UTN</option></select><select aria-label="Filtrar por modalidad" value={filters.modality} onChange={(e)=>updateFilter('modality',e.target.value)}><option value="">Todas las modalidades</option><option value="season">Temporada completa</option><option value="month">Un mes</option></select><select aria-label="Filtrar por período" value={filters.period} onChange={(e)=>updateFilter('period',e.target.value)}><option value="">Todos los períodos</option>{enrollmentConfig.periods.map((period)=><option key={period.value} value={period.value}>{period.label}</option>)}</select></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Solicitud</th><th>Fecha</th><th>Responsable</th><th>Alumno/a</th><th>DNI</th><th>Categoría</th><th>Modalidad</th><th>Total</th><th>Estado</th></tr></thead><tbody>{items.map((item)=><tr key={item.id} onClick={()=>navigate(`/admin/enrollments/${item.id}`)}><td><b>{item.enrollmentNumber}</b></td><td>{formatDate(item.createdAt)}</td><td>{item.guardian.firstName} {item.guardian.lastName}</td><td>{item.students.map((s)=>`${s.firstName} ${s.lastName}`).join(', ')}</td><td>{item.students.map((s)=>s.dni).join(', ')}</td><td>{item.category==='university'?'Comunidad UTN':'General'}</td><td>{item.students.map((s)=>s.modality==='season'?'Temporada':s.selectedMonth.replace('-',' ')).join(', ')}</td><td>{formatARS(item.totalPrice)}</td><td><span className={`status-pill status-${item.status}`}>{statusLabels[item.status]}</span></td></tr>)}</tbody></table>{items.length===0 && <div className="admin-empty">{error ? 'No se pudieron consultar los datos.' : 'No hay preinscripciones que coincidan con estos filtros.'}</div>}</div><div className="admin-mobile-list">{items.map((item) => <button type="button" className="admin-mobile-enrollment" key={item.id} onClick={() => navigate(`/admin/enrollments/${item.id}`)} aria-label={`Ver solicitud ${item.enrollmentNumber}`}><div className="admin-mobile-card-top"><b>{item.enrollmentNumber}</b><span className={`status-pill status-${item.status}`}>{statusLabels[item.status]}</span></div><div className="admin-mobile-person"><small>Responsable</small><strong>{item.guardian.firstName} {item.guardian.lastName}</strong></div><div className="admin-mobile-students"><small>{item.students.length === 1 ? 'Alumno/a' : 'Alumnos'}</small><span>{item.students.map((student) => `${student.firstName} ${student.lastName}`).join(', ')}</span></div><div className="admin-mobile-card-bottom"><span>{formatDate(item.createdAt)} · {item.category === 'university' ? 'Comunidad UTN' : 'General'}</span><strong>{formatARS(item.totalPrice)}</strong></div></button>)}{items.length === 0 && <div className="admin-empty">{error ? 'No se pudieron consultar los datos.' : 'No hay preinscripciones que coincidan con estos filtros.'}</div>}</div><div className="admin-pagination"><span>Página {page} de {Math.max(1,Math.ceil(total/12))}</span><div><button disabled={page<=1} onClick={()=>setPage((p)=>p-1)}><ChevronLeft size={16}/> Anterior</button><button disabled={page>=Math.ceil(total/12)} onClick={()=>setPage((p)=>p+1)}>Siguiente <ChevronRight size={16}/></button></div></div></div>
  </section>
}

function Stat({ icon, label, value, color }) { return <div className="admin-stat"><span className={`stat-icon stat-${color}`}>{icon}</span><div><small>{label}</small><b>{value}</b></div></div> }
function MiniBar({ label, count, total, color }) { const percent = total ? Math.round(count/total*100) : 0; return <div className="mini-bar"><div><span>{label}</span><b>{count}</b></div><div className="mini-track"><span className={`bar-${color}`} style={{width:`${percent}%`}}/></div></div> }

function AdminEnrollmentDetail({ admin }) {
  const { id } = useParams()
  const [enrollment, setEnrollment] = useState(null)
  const [records, setRecords] = useState(null)
  const [status, setStatus] = useState('pending_review')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const navigate = useNavigate()
  useEffect(()=>{let alive=true;api.get(`/admin/enrollments/${id}`).then(({data})=>{if(alive){setEnrollment(data.enrollment);setStatus(data.enrollment.status);setNotes(data.enrollment.administrativeNotes||'')}}).catch((err)=>{if(alive)setError(err.response?.data?.error||'No se pudo cargar el detalle.')}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[id])
  const loadMedical = async () => { try { setError(''); const {data}=await api.get(`/admin/enrollments/${id}/medical`);setRecords(data.records) } catch(err) {setError(err.response?.data?.error||'No se pudo cargar la ficha médica.')} }
  const saveStatus = async (event) => { event.preventDefault();setSaved(false);try{const {data}=await api.patch(`/admin/enrollments/${id}/status`,{status,administrativeNotes:notes});setEnrollment(data.enrollment);setSaved(true)}catch(err){setError(err.response?.data?.error||'No se pudieron guardar los cambios.')} }
  if(loading)return <div className="admin-content"><div className="admin-loading"><span/> Cargando ficha…</div></div>
  if(!enrollment)return <div className="admin-content"><div className="admin-error">{error||'No encontramos la preinscripción.'}</div><button className="admin-secondary" onClick={()=>navigate('/admin/dashboard')}>Volver al dashboard</button></div>
  const medicalById = new Map((records||[]).map((record)=>[record.studentId,record.medical]))
  return <section className="admin-content admin-detail-page"><div className="admin-breadcrumb"><Link to="/admin/dashboard"><ArrowLeft size={15}/> Preinscripciones</Link><span>/</span><b>{enrollment.enrollmentNumber}</b></div><div className="admin-page-heading"><div><span className="admin-kicker">DETALLE DE SOLICITUD</span><h1>{enrollment.guardian.firstName} {enrollment.guardian.lastName}</h1><p>{enrollment.enrollmentNumber} · Recibida el {formatDate(enrollment.createdAt)}</p></div><div className="admin-heading-actions"><button className="admin-secondary" onClick={loadMedical}><HeartPulse size={16}/> {records?'Actualizar ficha médica':'Cargar ficha médica'}</button><button className="admin-primary" onClick={()=>window.print()} disabled={!records}><Printer size={16}/> Imprimir fichas A4</button></div></div>{error&&<div className="admin-error" role="alert">{error}</div>}
    <div className="detail-columns"><div className="detail-main"><article className="admin-panel detail-card"><div className="admin-panel-heading"><div><h2>Adulto responsable</h2><p>Datos de contacto y domicilio</p></div><span className={`status-pill status-${enrollment.status}`}>{statusLabels[enrollment.status]}</span></div><div className="detail-data-grid"><Data label="Nombre completo" value={`${enrollment.guardian.firstName} ${enrollment.guardian.lastName}`}/><Data label="DNI" value={enrollment.guardian.dni}/><Data label="Fecha de nacimiento" value={formatDate(enrollment.guardianBirthDate)}/><Data label="Parentesco" value={enrollment.guardianRelationship}/><Data label="Correo" value={enrollment.guardian.email}/><Data label="Teléfono" value={enrollment.guardian.phone}/><Data label="Domicilio" value={`${enrollment.guardianAddress}, ${enrollment.guardianCity}, ${enrollment.guardianProvince}`}/><Data label="Vínculo UTN" value={enrollment.affiliation}/></div></article>
    <article className="admin-panel detail-card"><div className="admin-panel-heading"><div><h2>Alumnos ({enrollment.students.length})</h2><p>Período, modalidad e importe individual</p></div></div>{enrollment.students.map((student)=><div className="detail-student" key={student.id}><div className="detail-student-head"><div><b>{student.firstName} {student.lastName}</b><small>DNI {student.dni} · Nacimiento {formatDate(student.birthDate)}</small></div><strong>{formatARS(student.price.total)}</strong></div><div className="detail-data-grid"><Data label="Domicilio" value={`${student.address}, ${student.city}, ${student.province}`}/><Data label="Género" value={student.gender||'No informado'}/><Data label="Actividades preferidas" value={student.activities.join(', ')||'Sin preferencia indicada'}/><Data label="Modalidad" value={student.modality==='season'?'Temporada completa':enrollmentConfig.periods.find((p)=>p.value===student.selectedMonth)?.label}/><Data label="Colonia" value={formatARS(student.price.base)}/><Data label="Seguro" value={formatARS(student.price.insurance)}/></div></div>)}</article>
    <article className="admin-panel detail-card"><div className="admin-panel-heading"><div><h2>Ficha médica</h2><p>Datos sensibles · permiso específico</p></div><HeartPulse size={18}/></div>{!records?<div className="medical-locked"><ShieldCheck size={22}/><p>La ficha médica se solicita por separado y solo se muestra a cuentas con permiso médico.</p><button className="admin-secondary" onClick={loadMedical}>Cargar ficha protegida</button></div>:records.map((record)=>{const student=enrollment.students.find((s)=>s.id===record.studentId);return <MedicalCard key={record.studentId} record={record.medical} student={student}/>})}</article>
    <article className="admin-panel detail-card"><div className="admin-panel-heading"><div><h2>Consentimientos</h2><p>Versiones y fecha registrada</p></div></div><div className="consent-admin-grid">{[['Términos',enrollment.consents.terms],['Privacidad',enrollment.consents.privacy],['Datos correctos',enrollment.consents.accuracy]].map(([label,item])=><Data key={label} label={label} value={item?.accepted?`Aceptado · v${item.version} · ${new Date(item.acceptedAt).toLocaleString('es-AR')}`:'Pendiente'}/>)}</div></article></div>
    <aside className="admin-panel status-edit-card"><div className="admin-panel-heading"><div><h2>Seguimiento</h2><p>Estado y notas internas</p></div></div><form onSubmit={saveStatus}><label>Estado<select value={status} onChange={(e)=>setStatus(e.target.value)}>{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>Observaciones administrativas<textarea rows="6" value={notes} onChange={(e)=>setNotes(e.target.value)} placeholder="Notas para el equipo…"/></label>{saved&&<p className="saved-message"><CheckCircle2 size={15}/> Cambios guardados</p>}<button className="admin-primary">Guardar cambios</button></form></aside></div>
    {records&&<div className="print-area">{enrollment.students.map((student,index)=><PrintSheet key={student.id} student={student} guardian={enrollment.guardian} guardianRelationship={enrollment.guardianRelationship} record={medicalById.get(student.id)} number={enrollment.enrollmentNumber} index={index+1} total={enrollment.students.length}/>)}</div>}
  </section>
}

function Data({label,value}) {return <div className="detail-data"><small>{label}</small><b>{value||'—'}</b></div>}
function MedicalCard({record,student}) { if(!record)return <div className="medical-locked">No hay ficha médica asociada a este alumno.</div>; const items=[['Cobertura médica',record.insurance],['Número de afiliado',record.insuranceNumber],['Grupo sanguíneo',record.bloodType],['Alergias',record.noMedicalInfo?'Sin información relevante':`${record.hasAllergies}${record.hasAllergies==='Sí'?` · ${record.allergies}`:''}`],['Medicación habitual',record.noMedicalInfo?'Sin información relevante':`${record.takesMedication}${record.takesMedication==='Sí'?` · ${record.medications}`:''}`],['Condiciones médicas',record.noMedicalInfo?'Sin información relevante':`${record.hasCondition}${record.hasCondition==='Sí'?` · ${record.conditions}`:''}`],['Tratamientos',record.treatments],['Actividad física',record.noMedicalInfo?'Sin información relevante':`${record.hasRestriction}${record.hasRestriction==='Sí'?` · ${record.restrictions}`:''}`],['Observaciones',record.observations],['Contacto de emergencia',record.emergencyName],['Teléfono de emergencia',record.emergencyPhone],['Relación',record.emergencyRelationship]];return <div className="medical-record-card"><h3>{student?.firstName} {student?.lastName}</h3><div className="detail-data-grid">{items.map(([label,value])=><Data key={label} label={label} value={value}/>)}</div></div> }
function PrintSheet({student,guardian,guardianRelationship,record,number,index,total}) { const entries=[['Obra social / cobertura',record?.insurance],['Número de afiliado',record?.insuranceNumber],['Grupo sanguíneo',record?.bloodType],['Alergias',record?.noMedicalInfo?'Sin información relevante':`${record?.hasAllergies||'No'}${record?.hasAllergies==='Sí'?` — ${record.allergies}`:''}`],['Medicación habitual',record?.noMedicalInfo?'Sin información relevante':`${record?.takesMedication||'No'}${record?.takesMedication==='Sí'?` — ${record.medications}`:''}`],['Condición médica',record?.noMedicalInfo?'Sin información relevante':`${record?.hasCondition||'No'}${record?.hasCondition==='Sí'?` — ${record.conditions}`:''}`],['Tratamientos',record?.treatments],['Restricción física',record?.noMedicalInfo?'Sin información relevante':`${record?.hasRestriction||'No'}${record?.hasRestriction==='Sí'?` — ${record.restrictions}`:''}`],['Observaciones',record?.observations],['Contacto alternativo',record?.emergencyName],['Teléfono de emergencia',record?.emergencyPhone],['Relación',record?.emergencyRelationship]];return <article className="print-sheet"><header><div className="print-logo"><img src="/utn-tuc.png" alt="UTN"/></div><div><small>FACULTAD REGIONAL TUCUMÁN</small><h1>Colonia de Vacaciones · Ficha del alumno</h1><p>Temporada 2026 / 2027 · Solicitud {number} · Ficha {index} de {total}</p></div></header><section><h2>Datos del alumno</h2><div className="print-grid"><Data label="Nombre y apellido" value={`${student.firstName} ${student.lastName}`}/><Data label="DNI" value={student.dni}/><Data label="Fecha de nacimiento" value={formatDate(student.birthDate)}/><Data label="Domicilio" value={`${student.address}, ${student.city}, ${student.province}`}/><Data label="Modalidad" value={student.modality==='season'?'Temporada completa':enrollmentConfig.periods.find((p)=>p.value===student.selectedMonth)?.label}/><Data label="Actividades preferidas" value={student.activities.join(', ')||'No informó'}/></div></section><section><h2>Adulto responsable</h2><div className="print-grid"><Data label="Nombre y apellido" value={`${guardian.firstName} ${guardian.lastName}`}/><Data label="DNI" value={guardian.dni}/><Data label="Parentesco" value={guardianRelationship}/><Data label="Teléfono" value={guardian.phone}/><Data label="Correo" value={guardian.email}/><Data label="Domicilio" value={`${guardian.address}, ${guardian.city}, ${guardian.province}`}/></div></section><section><h2>Ficha médica confidencial</h2><div className="print-grid">{entries.map(([label,value])=><Data key={label} label={label} value={value||'No informado'}/>)}</div></section><footer><span>Documento de uso interno · Acceso restringido</span><span>Impreso el {new Date().toLocaleDateString('es-AR')}</span></footer></article> }

export default AdminArea
