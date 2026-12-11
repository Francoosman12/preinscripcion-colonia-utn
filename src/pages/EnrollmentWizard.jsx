import { ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronLeft, HeartPulse, MessageCircle, Plus, ShieldCheck, Trash2, UserRound, UsersRound } from 'lucide-react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { affiliations, enrollmentConfig, formatARS, getPrice, sportOptions } from '../config/enrollment.js'
import { provinces, tucumanDepartments, tucumanLocalitiesByDepartment } from '../config/argentina.js'
import api from '../services/api.js'
import '../styles.css'
import './enrollment.css'
import './enrollment-overrides.css'

const required = (label) => z.string().trim().min(1, `${label} es obligatorio`)
const dni = required('El DNI').refine((value) => /^\d{7,8}$/.test(value.replace(/[.\s-]/g, '')), 'Ingresá un DNI válido de 7 u 8 números')

const medicalSchema = z.object({
  noMedicalInfo: z.boolean(),
  insurance: z.string().optional(), insuranceNumber: z.string().optional(), bloodType: z.string().optional(),
  hasAllergies: z.enum(['Sí', 'No']), allergies: z.string().optional(),
  takesMedication: z.enum(['Sí', 'No']), medications: z.string().optional(),
  hasCondition: z.enum(['Sí', 'No']), conditions: z.string().optional(), treatments: z.string().optional(),
  hasRestriction: z.enum(['Sí', 'No']), restrictions: z.string().optional(), observations: z.string().optional(),
  emergencyName: z.string().optional(), emergencyPhone: z.string().optional(), emergencyRelationship: z.string().optional(),
}).superRefine((record, ctx) => {
  if (record.noMedicalInfo) return
  for (const [answer, detail, question] of [
    ['hasAllergies', 'allergies', 'Contanos cuáles son las alergias'],
    ['takesMedication', 'medications', 'Contanos qué medicamentos utiliza'],
    ['hasCondition', 'conditions', 'Contanos qué condición debemos conocer'],
    ['hasRestriction', 'restrictions', 'Contanos cuál es la restricción'],
  ]) {
    if (record[answer] === 'Sí' && !record[detail]?.trim()) ctx.addIssue({ code: 'custom', path: [detail], message: `${question} (obligatorio)` })
  }
})

const studentSchema = z.object({
  firstName: required('El nombre'), lastName: required('El apellido'), dni,
  birthDate: required('La fecha de nacimiento'), address: required('El domicilio'), city: required('La localidad'), province: required('La provincia'), department: z.string().optional(),
  gender: z.string().optional(), medical: medicalSchema,
  activities: z.array(z.string()), otherActivity: z.string().optional(),
  modality: z.enum(['season', 'month'], { error: 'Elegí una modalidad' }), selectedMonth: z.string(),
}).superRefine((student, ctx) => {
  if (student.province === 'Tucumán' && !student.department) ctx.addIssue({ code: 'custom', path: ['department'], message: 'Seleccioná el departamento' })
  if (student.modality === 'month' && !student.selectedMonth) ctx.addIssue({ code: 'custom', path: ['selectedMonth'], message: 'Elegí el mes' })
})

const schema = z.object({
  guardian: z.object({
    firstName: required('El nombre'), lastName: required('El apellido'), dni,
    birthDate: required('La fecha de nacimiento'), address: required('El domicilio'), city: required('La localidad'), province: required('La provincia'), department: z.string().optional(),
    phone: required('El celular').min(8, 'Ingresá un teléfono válido'), email: required('El correo').email('Ingresá un correo válido'),
    relationship: required('El parentesco'),
  }).superRefine((guardian, ctx) => {
    if (guardian.province === 'Tucumán' && !guardian.department) ctx.addIssue({ code: 'custom', path: ['department'], message: 'Seleccioná el departamento' })
  }),
  affiliation: z.enum(['general', 'student', 'graduate', 'faculty', 'staff', 'family'], { error: 'Elegí tu vínculo con UTN' }),
  students: z.array(studentSchema).min(1, 'Agregá al menos un alumno'),
  acceptedTerms: z.literal(true, { error: 'Tenés que aceptar los términos de preinscripción' }),
  acceptedPrivacy: z.literal(true, { error: 'Tenés que autorizar el tratamiento de datos' }),
  confirmedAccuracy: z.literal(true, { error: 'Confirmá que los datos son correctos' }),
})

const emptyStudent = () => ({
  firstName: '', lastName: '', dni: '', birthDate: '', address: '', city: '', province: '', department: '', gender: '',
  medical: { noMedicalInfo: false, insurance: '', insuranceNumber: '', bloodType: '', hasAllergies: 'No', allergies: '', takesMedication: 'No', medications: '', hasCondition: 'No', conditions: '', treatments: '', hasRestriction: 'No', restrictions: '', observations: '', emergencyName: '', emergencyPhone: '', emergencyRelationship: '' },
  activities: [], otherActivity: '', modality: '', selectedMonth: '',
})

const steps = [
  { title: 'Responsable', short: 'Adulto responsable', icon: UserRound },
  { title: 'Vínculo', short: 'Vínculo con UTN', icon: ShieldCheck },
  { title: 'Alumnos', short: 'Datos de alumnos', icon: UsersRound },
  { title: 'Salud', short: 'Ficha médica', icon: HeartPulse },
  { title: 'Actividades', short: 'Preferencias', icon: CheckCircle2 },
  { title: 'Modalidad', short: 'Período y precio', icon: CheckCircle2 },
  { title: 'Confirmación', short: 'Revisar y aceptar', icon: Check },
]
const parentWhatsAppGroupUrl = 'https://chat.whatsapp.com/BtqYCyfqyzJ2Hh6oizX4G4?s=cl&p=a&iam=2'

const guardianFields = ['firstName', 'lastName', 'dni', 'birthDate', 'address', 'city', 'province', 'department', 'phone', 'email', 'relationship'].map((field) => `guardian.${field}`)
const studentCoreFields = ['firstName', 'lastName', 'dni', 'birthDate', 'address', 'city', 'province', 'department'].map((field) => `students.${field}`)
const medicalFieldNames = ['noMedicalInfo', 'insurance', 'insuranceNumber', 'bloodType', 'hasAllergies', 'allergies', 'takesMedication', 'medications', 'hasCondition', 'conditions', 'treatments', 'hasRestriction', 'restrictions', 'observations', 'emergencyName', 'emergencyPhone', 'emergencyRelationship']

function Field({ label, error, className = '', ...props }) {
  return <label className={`form-field ${className}`}><span>{label}{props.required && <b> *</b>}</span><input {...props}/>{error && <small className="field-error">{error.message}</small>}</label>
}

function SelectField({ label, error, children, ...props }) {
  return <label className="form-field"><span>{label}{props.required && <b> *</b>}</span><select {...props}>{children}</select>{error && <small className="field-error">{error.message}</small>}</label>
}

function AddressFields({ name, register, watch, setValue, clearErrors, errors }) {
  const provinceName = `${name}.province`
  const cityName = `${name}.city`
  const departmentName = `${name}.department`
  const province = watch(provinceName) || ''
  const department = watch(departmentName) || ''
  const listId = `${name.replaceAll('.', '-')}-localities`
  const changeProvince = () => {
    setValue(departmentName, '', { shouldDirty: true })
    setValue(cityName, '', { shouldDirty: true })
    clearErrors([departmentName, cityName])
  }
  const changeDepartment = () => {
    setValue(cityName, '', { shouldDirty: true })
    clearErrors(cityName)
  }

  return <>
    <SelectField label="Provincia" required error={errors?.province} {...register(provinceName, { onChange: changeProvince })}>
      <option value="">Seleccioná una provincia</option>
      {provinces.map((item) => <option key={item} value={item}>{item}</option>)}
    </SelectField>
    {province === 'Tucumán' ? <>
      <SelectField label="Departamento" required error={errors?.department} {...register(departmentName, { onChange: changeDepartment })}>
        <option value="">Seleccioná un departamento</option>
        {tucumanDepartments.map((item) => <option key={item} value={item}>{item}</option>)}
      </SelectField>
      <Field label="Localidad" required autoComplete="address-level2" list={listId} placeholder={department ? 'Elegí o escribí una localidad' : 'Primero seleccioná un departamento'} disabled={!department} error={errors?.city} {...register(cityName)} />
      <datalist id={listId}>{(tucumanLocalitiesByDepartment[department] || []).map((item) => <option key={item} value={item}/>)}</datalist>
    </> : <Field label="Localidad" required autoComplete="address-level2" placeholder="Ingresá la localidad" error={errors?.city} {...register(cityName)} />}
  </>
}

function serializePlace({ department, ...contact }) {
  return { ...contact, city: department ? `${contact.city} · Departamento ${department}` : contact.city }
}

function StepHeading({ eyebrow, title, description }) {
  return <div className="wizard-heading"><span className="section-kicker">{eyebrow}</span><h2>{title}</h2><p>{description}</p></div>
}

function EnrollmentWizard({ adminMode = false }) {
  const [step, setStep] = useState(0)
  const [submission, setSubmission] = useState(null)
  const [showWhatsAppInvitation, setShowWhatsAppInvitation] = useState(true)
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { register, control, watch, setValue, clearErrors, trigger, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema), mode: 'onTouched', shouldUnregister: false,
    defaultValues: { guardian: { firstName: '', lastName: '', dni: '', birthDate: '', address: '', city: '', province: 'Tucumán', department: '', phone: '', email: '', relationship: '' }, affiliation: '', students: [emptyStudent()], acceptedTerms: false, acceptedPrivacy: false, confirmedAccuracy: false },
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'students' })
  const values = watch()
  const familyNeedsReview = values.affiliation === 'family' && !enrollmentConfig.familyCommunityRateEnabled
  const category = ['student', 'graduate', 'faculty', 'staff'].includes(values.affiliation) || (values.affiliation === 'family' && enrollmentConfig.familyCommunityRateEnabled) ? 'university' : 'general'

  const moveTo = async (nextStep) => {
    let names = []
    if (step === 0) names = guardianFields
    if (step === 1) names = ['affiliation']
    if (step === 2) names = fields.flatMap((_, i) => studentCoreFields.map((field) => field.replace('students.', `students.${i}.`)))
    if (step === 3) names = fields.flatMap((_, i) => medicalFieldNames.map((field) => `students.${i}.medical.${field}`))
    if (step === 5) names = fields.flatMap((_, i) => [`students.${i}.modality`, `students.${i}.selectedMonth`])
    if (step === 6 && nextStep > step) return handleSubmit(async (payload) => {
      setSubmitError('')
      setIsSubmitting(true)
      try {
        const { data } = await api.post(adminMode ? '/admin/enrollments' : '/enrollments', { ...payload, guardian: serializePlace(payload.guardian), students: payload.students.map(serializePlace) })
        setSubmission(data.enrollment)
        
      } catch (error) {
        setSubmitError(error.response?.data?.error || 'No pudimos enviar la solicitud. Verificá tu conexión e intentá nuevamente.')
      } finally {
        setIsSubmitting(false)
      }
    })()
    const valid = names.length ? await trigger(names) : true
    if (valid) { setStep(nextStep); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  }

  const changeStudent = (index, key) => `students.${index}.${key}`
  const categoryLabel = category === 'university' ? 'Comunidad universitaria' : 'Público general'

  if (submission) return <div className="wizard-page"><header className="wizard-topbar"><Link to={adminMode ? '/admin/dashboard' : '/'} className="brand"><span className="brand-logo-wrap"><img src="/utn-tuc.png" alt="Universidad Tecnológica Nacional"/></span><span className="brand-campus"><b>FRT</b><small>COLONIA DE VACACIONES</small></span></Link><Link to={adminMode ? '/admin/dashboard' : '/'} className="wizard-back"><ArrowLeft size={16}/> {adminMode ? 'Volver a administración' : 'Volver al inicio'}</Link></header><main className="preview-card"><div className="preview-icon"><CheckCircle2 size={32}/></div><span className="section-kicker">SOLICITUD RECIBIDA</span><h1>La preinscripción quedó pendiente de revisión.</h1><p className="preview-lede">Guardamos tu solicitud. La organización revisará los datos y se pondrá en contacto con vos.</p><div className="enrollment-number"><small>NÚMERO DE PREINSCRIPCIÓN</small><b>{submission.enrollmentNumber}</b></div><div className="preview-notice"><ShieldCheck size={18}/> El estado actual es <b>Pendiente de revisión</b>. Esto no confirma una vacante ni acredita un pago.</div>{!adminMode && showWhatsAppInvitation && <aside className="whatsapp-invite" aria-labelledby="whatsapp-invite-title"><span className="whatsapp-invite-icon"><MessageCircle size={23}/></span><div className="whatsapp-invite-content"><span className="whatsapp-invite-kicker">COMUNIDAD DE FAMILIAS</span><h2 id="whatsapp-invite-title">¿Querés sumarte al grupo de padres?</h2><p>Compartiremos información más detallada, avisos y novedades sobre la colonia. Participar es opcional; tu preinscripción ya fue enviada.</p><div className="whatsapp-invite-actions"><a href={parentWhatsAppGroupUrl} target="_blank" rel="noopener noreferrer">Ingresar al grupo de WhatsApp <ArrowRight size={16}/></a><button type="button" onClick={() => setShowWhatsAppInvitation(false)}>Ahora no</button></div></div></aside>}<div className="preview-block"><div className="preview-block-head"><h2>{submission.students.length === 1 ? 'Alumno/a' : 'Alumnos'}</h2></div>{submission.students.map((student, i) => { const month = enrollmentConfig.periods.find((period) => period.value === student.selectedMonth)?.label; return <div className="preview-student" key={i}><div><b>{student.firstName} {student.lastName}</b><small>{student.modality === 'season' ? 'Temporada completa' : month}  ·  {submission.category === 'university' ? 'Comunidad universitaria' : 'Público general'}</small></div><b>{formatARS(student.price.total)}</b></div> })}</div><div className="preview-total"><span>Total de preinscripción</span><b>{formatARS(submission.totalPrice)}</b></div><p className="preview-accepted">Solicitud recibida el {new Date(submission.createdAt).toLocaleString('es-AR')}  ·  consentimiento versión {submission.consentVersion}</p><Link className="button" to={adminMode ? '/admin/dashboard' : '/'}>{adminMode ? 'Volver a administración' : 'Volver al inicio'} <ArrowRight size={17}/></Link></main><footer className="wizard-footer">Colonia de Vacaciones  ·  UTN Facultad Regional Tucumán</footer></div>

  return <div className="wizard-page"><header className="wizard-topbar"><Link to={adminMode ? '/admin/dashboard' : '/'} className="brand"><span className="brand-logo-wrap"><img src="/utn-tuc.png" alt="Universidad Tecnológica Nacional"/></span><span className="brand-campus"><b>FRT</b><small>COLONIA DE VACACIONES</small></span></Link><Link to={adminMode ? '/admin/dashboard' : '/'} className="wizard-back"><ArrowLeft size={16}/> {adminMode ? 'Volver a administración' : 'Volver al inicio'}</Link></header><main className="wizard-shell"><div className="wizard-title-row"><div><span className="section-kicker">TEMPORADA 2026 / 2027</span><h1>{adminMode ? 'Alta manual' : 'Preinscripción'}</h1></div><span className="wizard-safe"><ShieldCheck size={16}/> Tus datos se completan de forma segura</span></div><div className="wizard-progress"><div className="progress-track"><span style={{ width: `${((step + 1) / steps.length) * 100}%` }}/></div><div className="step-dots">{steps.map((item, i) => <button type="button" key={item.title} className={`step-dot ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`} onClick={() => i < step && setStep(i)} aria-label={`Paso ${i + 1}: ${item.short}`}><span>{i < step ? <Check size={14}/> : i + 1}</span><small>{item.short}</small></button>)}</div></div>

  <form className="wizard-card" noValidate onSubmit={(event) => event.preventDefault()}>
    {step === 0 && <><StepHeading eyebrow="PASO 1 DE 7 · ADULTO RESPONSABLE" title="¿Quién realiza la preinscripción?" description="Completá los datos del padre, madre o tutor responsable."/><div className="form-grid">{[['firstName','Nombre'],['lastName','Apellido'],['dni','DNI'],['birthDate','Fecha de nacimiento'],['address','Domicilio'],['phone','Teléfono celular'],['email','Correo electrónico']].map(([key,label]) => <Field key={key} label={label} required type={key === 'birthDate' ? 'date' : key === 'email' ? 'email' : 'text'} autoComplete={key === 'firstName' ? 'given-name' : key === 'lastName' ? 'family-name' : key === 'email' ? 'email' : undefined} placeholder={key === 'dni' ? 'Ej. 30123456' : ''} {...register(`guardian.${key}`)} error={errors.guardian?.[key]}/>) }<AddressFields name="guardian" register={register} watch={watch} setValue={setValue} clearErrors={clearErrors} errors={errors.guardian}/><SelectField label="Parentesco con el alumno" required {...register('guardian.relationship')} error={errors.guardian?.relationship}><option value="">Seleccioná una opción</option>{['Padre','Madre','Tutor/a','Otro'].map((x)=><option key={x}>{x}</option>)}</SelectField></div></>}

    {step === 1 && <><StepHeading eyebrow="PASO 2 DE 7 · VÍNCULO CON UTN" title="¿Cuál es tu vínculo con la UTN?" description="Esta respuesta determina la categoría de precio para cada alumno."/><div className="choice-grid affiliation-grid">{affiliations.map((item) => <label className={`choice-card ${values.affiliation === item.value ? 'selected' : ''}`} key={item.value}><input type="radio" value={item.value} {...register('affiliation')}/><span className="choice-check"><Check size={14}/></span><b>{item.label}</b><small>{item.detail}</small></label>)}</div>{errors.affiliation && <p className="field-error">{errors.affiliation.message}</p>}{familyNeedsReview && <div className="form-notice"><ShieldCheck size={18}/><span>El beneficio para familiares está pendiente de confirmación por la organización. Por ahora se muestra la tarifa de público general.</span></div>}</>}

    {step === 2 && <><StepHeading eyebrow="PASO 3 DE 7 · DATOS DE ALUMNOS" title="¿A quiénes vamos a recibir?" description="Cada alumno tiene su propia ficha médica, actividades y período. Podés agregar más de uno."/>{fields.map((item, i) => <section className="student-form-card" key={item.id}><div className="student-card-title"><span className="student-index">{String(i + 1).padStart(2,'0')}</span><h3>Alumno/a {i + 1}</h3>{fields.length > 1 && <button type="button" className="icon-action remove-student" onClick={() => remove(i)} aria-label={`Quitar alumno ${i + 1}`}><Trash2 size={16}/></button>}</div><div className="form-grid">{[['firstName','Nombre'],['lastName','Apellido'],['dni','DNI'],['birthDate','Fecha de nacimiento'],['address','Domicilio'],].map(([key,label]) => <Field key={key} label={label} required type={key === 'birthDate' ? 'date' : 'text'} {...register(changeStudent(i,key))} error={errors.students?.[i]?.[key]}/>) }<AddressFields name={`students.${i}`} register={register} watch={watch} setValue={setValue} clearErrors={clearErrors} errors={errors.students?.[i]}/><SelectField label="Género (opcional)" {...register(changeStudent(i,'gender'))}><option value="">Prefiero no indicarlo</option><option>Femenino</option><option>Masculino</option><option>Otro</option></SelectField></div></section>)}<button type="button" className="add-student" onClick={() => append(emptyStudent())}><Plus size={18}/> Agregar otro alumno</button></>}

    {step === 3 && <><StepHeading eyebrow="PASO 4 DE 7 · FICHA MÉDICA" title="Cuidamos su bienestar." description="La información médica es privada y se completará como ficha separada para cada alumno."/><div className="medical-private"><ShieldCheck size={18}/><span>Esta información no aparecerá en el resumen general. El acceso se limitará al personal autorizado.</span></div>{fields.map((item, i) => { const path = (key) => `students.${i}.medical.${key}`; const medical = values.students?.[i]?.medical ?? {}; return <section className="student-form-card medical-card" key={item.id}><div className="student-card-title"><span className="student-index"><HeartPulse size={15}/></span><h3>Ficha de {values.students?.[i]?.firstName || `alumno/a ${i + 1}`}</h3></div><label className="check-row no-medical"><input type="checkbox" {...register(path('noMedicalInfo'))}/><span>No posee información médica relevante para informar</span></label><div className={medical.noMedicalInfo ? 'medical-fields muted-fields' : 'medical-fields'}><div className="form-grid"><Field label="Obra social o cobertura" {...register(path('insurance'))}/><Field label="Número de afiliado" {...register(path('insuranceNumber'))}/><AddressFields name={`students.${i}`} register={register} watch={watch} setValue={setValue} clearErrors={clearErrors} errors={errors.students?.[i]}/><SelectField label="Grupo sanguíneo (si se conoce)" {...register(path('bloodType'))}><option value="">No lo sé / prefiero no indicarlo</option>{['0+','0−','A+','A−','B+','B−','AB+','AB−'].map((x)=><option key={x}>{x}</option>)}</SelectField></div><div className="medical-question"><div><b>¿Tiene alguna alergia?</b><YesNo register={register(path('hasAllergies'))}/></div>{medical.hasAllergies === 'Sí' && <Field label="¿Cuáles?" required {...register(path('allergies'))} error={errors.students?.[i]?.medical?.allergies}/>}</div><div className="medical-question"><div><b>¿Toma medicamentos habitualmente?</b><YesNo register={register(path('takesMedication'))}/></div>{medical.takesMedication === 'Sí' && <Field label="¿Cuáles y en qué dosis?" required {...register(path('medications'))} error={errors.students?.[i]?.medical?.medications}/>}</div><div className="medical-question"><div><b>¿Tiene alguna condición médica que deba conocer el equipo?</b><YesNo register={register(path('hasCondition'))}/></div>{medical.hasCondition === 'Sí' && <Field label="Describí la condición" required {...register(path('conditions'))} error={errors.students?.[i]?.medical?.conditions}/>}</div>{medical.hasCondition === 'Sí' && <Field label="Tratamientos actuales" {...register(path('treatments'))}/>}<div className="medical-question"><div><b>¿Tiene alguna restricción para realizar actividad física?</b><YesNo register={register(path('hasRestriction'))}/></div>{medical.hasRestriction === 'Sí' && <Field label="Describí la restricción" required {...register(path('restrictions'))} error={errors.students?.[i]?.medical?.restrictions}/>}</div><label className="form-field textarea-field"><span>Observaciones médicas importantes</span><textarea rows="3" {...register(path('observations'))}/></label></div><div className="emergency-contact"><h4>Contacto de emergencia alternativo</h4><div className="form-grid"><Field label="Nombre y apellido" {...register(path('emergencyName'))}/><Field label="Teléfono" type="tel" {...register(path('emergencyPhone'))}/><Field label="Relación con el alumno" {...register(path('emergencyRelationship'))}/></div></div></section>})}</>}

    {step === 4 && <><StepHeading eyebrow="PASO 5 DE 7 · ACTIVIDAD PREFERIDA" title="¿Qué le gusta hacer?" description="Elegí una o más actividades deportivas. Esta respuesta es opcional."/>{fields.map((item, i) => <section className="student-form-card" key={item.id}><div className="student-card-title"><span className="student-index">{String(i + 1).padStart(2,'0')}</span><h3>{values.students?.[i]?.firstName || `Alumno/a ${i + 1}`}</h3></div><div className="sport-grid">{sportOptions.map((sport) => <label className={`sport-option ${(values.students?.[i]?.activities || []).includes(sport) ? 'selected' : ''}`} key={sport}><input type="checkbox" value={sport} {...register(changeStudent(i,'activities'))}/><span className="sport-check"><Check size={13}/></span>{sport}</label>)}</div>{(values.students?.[i]?.activities || []).includes('Otra') && <Field label="¿Qué otra actividad?" {...register(changeStudent(i,'otherActivity'))}/>}</section>)}</>}

    {step === 5 && <><StepHeading eyebrow="PASO 6 DE 7 · MODALIDAD Y PRECIO" title="Elegí cómo quiere participar." description="El importe es individual. El seguro obligatorio se cobra una sola vez por alumno."/><div className="category-ribbon"><span>CATEGORÍA DE PRECIO</span><b>{categoryLabel}</b>{familyNeedsReview && <small>Beneficio familiar sujeto a confirmación</small>}</div>{fields.map((item, i) => { const student = values.students?.[i] || {}; const price = getPrice(category, student.modality || 'month'); return <section className="student-form-card pricing-form-card" key={item.id}><div className="student-card-title"><span className="student-index">{String(i + 1).padStart(2,'0')}</span><h3>{student.firstName || `Alumno/a ${i + 1}`}</h3></div><div className="choice-grid modality-grid"><label className={`choice-card ${student.modality === 'season' ? 'selected' : ''}`}><input type="radio" value="season" {...register(changeStudent(i,'modality'))}/><span className="choice-check"><Check size={14}/></span><b>Temporada completa</b><small>14 dic. 2026 — 12 feb. 2027</small><strong>{formatARS(getPrice(category,'season').total)}</strong></label><label className={`choice-card ${student.modality === 'month' ? 'selected' : ''}`}><input type="radio" value="month" {...register(changeStudent(i,'modality'))}/><span className="choice-check"><Check size={14}/></span><b>Un solo mes</b><small>Diciembre, enero o febrero</small><strong>{formatARS(getPrice(category,'month').total)}</strong></label></div>{errors.students?.[i]?.modality && <p className="field-error">Elegí una modalidad</p>}{student.modality === 'month' && <SelectField label="Período" required {...register(changeStudent(i,'selectedMonth'))} error={errors.students?.[i]?.selectedMonth}><option value="">Elegí el mes</option>{enrollmentConfig.periods.map((period)=><option value={period.value} key={period.value}>{period.label}</option>)}</SelectField>}<div className="price-breakdown-box"><span>Colonia <b>{formatARS(price.base)}</b></span><span>Seguro obligatorio <b>{formatARS(price.insurance)}</b></span><span className="price-line-total">Total por alumno <b>{formatARS(price.total)}</b></span></div></section>})}<div className="total-band"><span>Total por {fields.length === 1 ? 'alumno' : 'los alumnos'}</span><b>{formatARS((values.students || []).reduce((sum, student) => sum + (student.modality ? getPrice(category,student.modality).total : 0), 0))}</b></div></>}

    {step === 6 && <><StepHeading eyebrow="PASO 7 DE 7 · DECLARACIONES" title="Revisá y confirmá los datos." description="Antes de enviar, confirmá los consentimientos y revisá el resumen de los alumnos."/><div className="review-summary"><div className="review-summary-head"><h3>Resumen de preinscripción</h3><button type="button" onClick={() => setStep(0)}>Editar datos</button></div><p><b>Responsable:</b> {values.guardian.firstName || '—'} {values.guardian.lastName}</p><p><b>Vínculo:</b> {affiliations.find((a)=>a.value===values.affiliation)?.label || '—'} · tarifa {categoryLabel.toLowerCase()}</p>{(values.students || []).map((student,i)=>{const price=getPrice(category,student.modality);const month=enrollmentConfig.periods.find((p)=>p.value===student.selectedMonth)?.label;return <div className="review-student" key={i}><span>{student.firstName || `Alumno/a ${i+1}`} {student.lastName} · {student.modality==='season'?'Temporada completa':student.modality==='month'?month:'Elegí modalidad'}</span><b>{student.modality?formatARS(price.total):'—'}</b></div>})}<div className="review-grand-total"><span>Total</span><b>{formatARS((values.students||[]).reduce((sum,s)=>sum+(s.modality?getPrice(category,s.modality).total:0),0))}</b></div></div><div className="consent-list"><Consent register={register('acceptedTerms')} error={errors.acceptedTerms} title="Acepto los términos y condiciones de la preinscripción." detail="La solicitud quedará pendiente de revisión y no confirma una vacante ni acredita un pago."/><Consent register={register('acceptedPrivacy')} error={errors.acceptedPrivacy} title="Autorizo el tratamiento de los datos personales del alumno para gestionar esta solicitud." detail="El texto de privacidad es un borrador pendiente de revisión institucional antes de publicar el sistema."/><Consent register={register('confirmedAccuracy')} error={errors.confirmedAccuracy} title="Confirmo que la información proporcionada es correcta."/></div><div className="form-notice review-notice"><ShieldCheck size={18}/><span>Las autorizaciones están desmarcadas por defecto. Su fecha y versión de texto se registrarán al confirmar el envío.</span></div></>}

    {submitError && <div className="form-notice submit-error" role="alert">{submitError}</div>}<div className="wizard-actions">{step > 0 ? <button type="button" className="button button-outline" onClick={() => moveTo(step - 1)}><ChevronLeft size={17}/> Anterior</button> : <Link className="button button-outline" to="/"><ArrowLeft size={16}/> Volver</Link>}{step < steps.length - 1 ? <button type="button" className="button" onClick={() => moveTo(step + 1)}>Continuar <ArrowRight size={17}/></button> : <button type="button" className="button" onClick={() => moveTo(step + 1)} disabled={isSubmitting}>{isSubmitting ? 'Enviando…' : 'Enviar preinscripción'} <ArrowRight size={17}/></button>}</div>
  </form><p className="wizard-privacy"><ShieldCheck size={15}/> Tus datos se mantienen en esta sesión y no se guardan en el dispositivo.</p></main><footer className="wizard-footer">Colonia de Vacaciones · UTN Facultad Regional Tucumán</footer></div>
}

function YesNo({ register }) { return <div className="yes-no"><label><input type="radio" value="Sí" {...register}/> Sí</label><label><input type="radio" value="No" {...register}/> No</label></div> }
function Consent({ register, error, title, detail }) { return <div className="consent-wrap"><label className="check-row consent-row"><input type="checkbox" {...register}/><span><b>{title}</b>{detail && <small>{detail}</small>}</span></label>{error && <small className="field-error">{error.message}</small>}</div> }

export default EnrollmentWizard
