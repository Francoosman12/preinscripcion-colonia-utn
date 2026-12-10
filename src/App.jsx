import { ArrowDown, ArrowRight, CalendarDays, Clock3, MapPin, Menu, ShieldCheck, Sparkles, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
const EnrollmentWizard = lazy(() => import('./pages/EnrollmentWizard.jsx'))
const AdminArea = lazy(() => import('./admin/AdminApp.jsx'))
const AdminLogin = lazy(() => import('./admin/AdminApp.jsx').then((module) => ({ default: module.AdminLogin })))
const LoadingPage = () => <div className="admin-loading"><span/> Cargando…</div>

const activities = [
  { name: 'Deportes', image: '/activities/deportes.svg', alt: 'Pelota y cancha de deportes' },
  { name: 'Juegos recreativos', image: '/activities/juegos-recreativos.svg', alt: 'Niños compartiendo un juego al aire libre' },
  { name: 'Campamentos', image: '/activities/campamentos.svg', alt: 'Carpa bajo las estrellas' },
  { name: 'Salidas recreativas', image: '/activities/salidas-recreativas.svg', alt: 'Paisaje y colectivo de excursión' },
  { name: 'Talleres creativos', image: '/activities/talleres.svg', alt: 'Materiales de arte y creación' },
  { name: 'Actividades temáticas', image: '/activities/actividades-tematicas.svg', alt: 'Máscaras para actividades y celebraciones' },
  { name: 'Cuidado del ambiente', image: '/activities/cuidado-del-ambiente.svg', alt: 'Brotes y naturaleza' },
]

function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [faqOpen, setFaqOpen] = useState(0)
  const heroArtRef = useRef(null)
  const links = [['La colonia', '#colonia'], ['Actividades', '#actividades'], ['Precios', '#precios'], ['Preguntas', '#preguntas']]

  useEffect(() => {
    const art = heroArtRef.current
    if (!art || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    let frame = 0
    const updateParallax = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        const hero = art.parentElement
        const rect = hero.getBoundingClientRect()
        const progress = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / (window.innerHeight + rect.height)))
        art.style.setProperty('--hero-parallax-offset', `${Math.round(progress * 70)}px`)
      })
    }
    updateParallax()
    window.addEventListener('scroll', updateParallax, { passive: true })
    window.addEventListener('resize', updateParallax, { passive: true })
    return () => {
      window.removeEventListener('scroll', updateParallax)
      window.removeEventListener('resize', updateParallax)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  useEffect(() => {
    const art = heroArtRef.current
    const hero = art?.parentElement
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    if (!art || !hero || !finePointer.matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const layers = [
      [art, '--hero-pointer-x', '--hero-pointer-y', 4],
      [art.querySelector('.sun-disc'), '--pointer-x', '--pointer-y', 8],
      [art.querySelector('.art-sun'), '--pointer-x', '--pointer-y', 13],
      [art.querySelector('.orbit-one'), '--pointer-x', '--pointer-y', 17],
      [art.querySelector('.orbit-two'), '--pointer-x', '--pointer-y', 10],
      [art.querySelector('.art-sticker'), '--pointer-x', '--pointer-y', 20],
      [art.querySelector('.ball-one'), '--pointer-x', '--pointer-y', 24],
      [art.querySelector('.ball-two'), '--pointer-x', '--pointer-y', 14],
    ].filter(([element]) => element)
    let frame = 0
    let pointX = 0
    let pointY = 0
    const renderPointer = () => {
      frame = 0
      layers.forEach(([element, xProperty, yProperty, depth]) => {
        element.style.setProperty(xProperty, `${pointX * depth}px`)
        element.style.setProperty(yProperty, `${pointY * depth}px`)
      })
    }
    const onPointerMove = (event) => {
      const bounds = hero.getBoundingClientRect()
      pointX = Math.max(-1, Math.min(1, ((event.clientX - bounds.left) / bounds.width - 0.5) * 2))
      pointY = Math.max(-1, Math.min(1, ((event.clientY - bounds.top) / bounds.height - 0.5) * 2))
      if (!frame) frame = window.requestAnimationFrame(renderPointer)
    }
    const resetPointer = () => {
      pointX = 0
      pointY = 0
      if (!frame) frame = window.requestAnimationFrame(renderPointer)
    }
    hero.addEventListener('pointermove', onPointerMove, { passive: true })
    hero.addEventListener('pointerleave', resetPointer, { passive: true })
    return () => {
      hero.removeEventListener('pointermove', onPointerMove)
      hero.removeEventListener('pointerleave', resetPointer)
      if (frame) window.cancelAnimationFrame(frame)
      layers.forEach(([element, xProperty, yProperty]) => {
        element.style.removeProperty(xProperty)
        element.style.removeProperty(yProperty)
      })
    }
  }, [])

  useEffect(() => {
    const targets = document.querySelectorAll('[data-reveal]')
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion || !('IntersectionObserver' in window)) {
      targets.forEach((target) => target.classList.add('is-visible'))
      return undefined
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' })
    document.documentElement.classList.add('reveal-ready')
    targets.forEach((target) => observer.observe(target))
    return () => {
      observer.disconnect()
      document.documentElement.classList.remove('reveal-ready')
    }
  }, [])

  return <div className="min-h-screen bg-cream text-forest">
    <header className="site-header" data-reveal style={{ '--reveal-delay': '60ms' }}>
      <a className="brand" href="#inicio" aria-label="Colonia de Vacaciones de la UTN Facultad Regional Tucumán, inicio"><span className="brand-logo-wrap"><img src="/utn-tuc.png" alt="UTN Tucumán"/></span><span className="brand-campus"><b>FACULTAD REGIONAL TUCUMÁN</b><small>COLONIA DE VACACIONES</small></span></a>
      <nav className={menuOpen ? 'nav-links nav-open' : 'nav-links'} aria-label="Navegación principal">{links.map(([label, href]) => <a key={href} onClick={() => setMenuOpen(false)} href={href}>{label}</a>)}</nav>
      <a className="button button-small header-cta" href="#precios">Preinscribirme <ArrowRight size={16}/></a>
      <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}>{menuOpen ? <X/> : <Menu/>}</button>
    </header>

    <main>
      <section className="hero" id="inicio">
        <div className="hero-copy" data-reveal>
          <div className="eyebrow"><span className="live-dot"/> VERANO 2026 / 2027</div>
          <h1>Un verano para<br/><span>moverse, jugar</span><br/>y hacer amigos.</h1>
          <p className="hero-lede">Deporte, aventura y nuevas experiencias en la Colonia de Vacaciones de la UTN Facultad Regional Tucumán.</p>
          <div className="hero-actions"><a className="button" href="#precios">Quiero preinscribirme <ArrowRight size={18}/></a><a className="text-link" href="#colonia">Conocé la colonia <ArrowDown size={16}/></a></div>
          <div className="hero-meta"><span><CalendarDays size={17}/> 14 dic. 2026 — 12 feb. 2027</span><i/><span><Clock3 size={17}/> Lun. a vie. · 18 a 21 h</span></div>
        </div>
        <div className="hero-art" ref={heroArtRef} aria-hidden="true"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="sun-disc"/><div className="art-sun">☀</div><div className="court-line line-a"/><div className="court-line line-b"/><div className="ball ball-one">●</div><div className="ball ball-two">●</div><div className="art-sticker"><Sparkles size={16}/> VERANO<br/>EN EQUIPO</div><div className="art-caption">TUCUMÁN · ARGENTINA</div></div>
        <div className="hero-index">01 <span/> 07</div>
      </section>

      <section className="quick-facts" id="colonia" data-reveal>
        <div className="fact-intro"><span className="section-kicker">EL PLAN DEL VERANO</span><h2>Días que se<br/>hacen recuerdos.</h2></div>
        <div className="fact"><span className="fact-icon"><CalendarDays/></span><div><small>CUÁNDO</small><b>14 dic. — 12 feb.</b><p>Lunes a viernes</p></div></div>
        <div className="fact"><span className="fact-icon"><Clock3/></span><div><small>HORARIO</small><b>18:00 — 21:00</b><p>Tardes para disfrutar</p></div></div>
        <div className="fact"><span className="fact-icon"><MapPin/></span><div><small>DÓNDE</small><b>FACUL · UTN FRT</b><p>San Miguel de Tucumán</p></div></div>
      </section>

      <section className="activities section-pad" id="actividades"><div className="section-heading" data-reveal><div><span className="section-kicker">MUCHO MÁS QUE DEPORTE</span><h2>Un verano lleno<br/>de posibilidades.</h2></div><p>Un espacio para descubrir, compartir y probar algo nuevo cada día.</p></div><div className="activity-grid">{activities.map(({name, image, alt}, i) => <article className={`activity-card activity-${i}`} data-reveal key={name} style={{ '--reveal-delay': `${(i % 4) * 75}ms` }}><span className="activity-number">0{i + 1}</span><img className="activity-illustration" src={image} alt={alt} loading="lazy"/><div className="activity-card-footer"><b>{name}</b><span className="activity-arrow" aria-hidden="true"><ArrowRight size={16}/></span></div></article>)}</div></section>

      <section className="location-band" data-reveal><div className="location-graphic"><MapPin size={35}/><span>FACUL</span><small>UTN FRT</small></div><div><span className="section-kicker">NUESTRO PUNTO DE ENCUENTRO</span><h2>La FACUL nos espera.</h2><p>Bernardino Rivadavia 1050 · San Miguel de Tucumán, Tucumán</p></div><a className="text-link" href="https://maps.google.com/?q=Bernardino+Rivadavia+1050+Tucuman" target="_blank" rel="noreferrer">Cómo llegar <ArrowRight size={17}/></a></section>

      <section className="pricing section-pad" id="precios"><div className="section-heading" data-reveal><div><span className="section-kicker">ELEGÍ TU VERANO</span><h2>Un plan para<br/>cada familia.</h2></div><p>El seguro es obligatorio y se abona una sola vez por alumno. También podés elegir un mes.</p></div><div className="price-grid"><article className="price-card" data-reveal style={{ '--reveal-delay': '0ms' }}><div className="price-tag">PÚBLICO GENERAL</div><h3>Temporada<br/>completa</h3><p className="price-sub">14 dic. 2026 — 12 feb. 2027</p><div className="price-total"><b>$210.000</b><span>colonia por alumno</span></div><div className="price-insurance"><b>+ $30.000</b><span>de seguro</span></div><a className="button button-outline" href="#preinscripcion">Elegir temporada <ArrowRight size={17}/></a></article><article className="price-card price-featured" data-reveal style={{ '--reveal-delay': '90ms' }}><div className="price-tag">COMUNIDAD UNIVERSITARIA</div><h3>Temporada<br/>completa</h3><p className="price-sub">Estudiantes, graduados, docentes y no docentes</p><div className="price-total"><b>$180.000</b><span>colonia por alumno</span></div><div className="price-insurance"><b>+ $30.000</b><span>de seguro</span></div><a className="button" href="#preinscripcion">Elegir temporada <ArrowRight size={17}/></a></article><article className="price-card price-month" data-reveal style={{ '--reveal-delay': '180ms' }}><div className="price-tag">TAMBIÉN DISPONIBLE</div><h3>Un solo<br/>mes</h3><p className="price-sub">Diciembre, enero o febrero · 4 semanas</p><div className="month-prices"><div className="month-price-option"><div className="month-price-heading"><small>GENERAL</small></div><div className="month-price-amount"><b>$180.000</b><span>colonia</span></div><div className="month-price-insurance"><b>+ $30.000</b><span>de seguro</span></div></div><div className="month-price-option"><div className="month-price-heading"><small>COMUNIDAD UTN</small></div><div className="month-price-amount"><b>$160.000</b><span>colonia</span></div><div className="month-price-insurance"><b>+ $30.000</b><span>de seguro</span></div></div></div><a className="button button-outline" href="#preinscripcion">Ver opciones <ArrowRight size={17}/></a></article></div><p className="pricing-note" data-reveal><ShieldCheck size={17}/> El importe final se calcula según la categoría y el período de cada alumno.</p></section>

      <section className="faq section-pad" id="preguntas"><div className="faq-heading" data-reveal><span className="section-kicker">ANTES DE EMPEZAR</span><h2>Preguntas<br/>frecuentes.</h2><p>¿Tenés otra consulta? Escribinos y te ayudamos.</p></div><div className="faq-list">{[['¿Quiénes pueden participar?', 'La colonia está pensada para chicos y chicas. Las edades y documentación requerida serán informadas por la organización al confirmar la convocatoria.'],['¿Puedo inscribir a más de un alumno?', 'Sí. Un mismo adulto responsable puede preinscribir a varios alumnos. Cada uno tendrá su período, importe y ficha individual.'],['¿La preinscripción confirma la vacante?', 'No. La solicitud queda pendiente de revisión por parte de la organización. La confirmación definitiva y los pasos de pago se comunicarán luego.'],['¿Puedo elegir un solo mes?', 'Sí. Podés seleccionar diciembre 2026, enero 2027 o febrero 2027. Diciembre comienza el día 14 y febrero finaliza el día 12.']].map(([q, a], i) => <div className="faq-item" key={q} data-reveal style={{ '--reveal-delay': `${i * 70}ms` }}><button onClick={() => setFaqOpen(faqOpen === i ? -1 : i)} aria-expanded={faqOpen === i}><span>{q}</span><b>{faqOpen === i ? '−' : '+'}</b></button>{faqOpen === i && <p>{a}</p>}</div>)}</div></section>

      <section className="final-cta" id="preinscripcion"><div data-reveal><span className="section-kicker">EL VERANO ARRANCA ACÁ</span><h2>¿Nos encontramos<br/>en la colonia?</h2></div><a className="button button-dark" href="/preinscripcion">Empezar preinscripción <ArrowRight size={18}/></a><span className="cta-doodle">✳</span></section>
    </main>
    <footer className="footer"><div className="footer-brands"><a className="footer-logo-card footer-utn" href="#inicio" aria-label="Volver al inicio"><img src="/utn-tuc.png" alt="UTN Facultad Regional Tucumán"/></a><span className="footer-brand-divider" aria-hidden="true"/><div className="footer-logo-card footer-secretaria"><img src="/secretaria-extension.png" alt="Secretaría de Cultura y Extensión Universitaria"/></div></div><span className="footer-institution">Colonia de Vacaciones · Universidad Tecnológica Nacional · Facultad Regional Tucumán</span><div className="footer-links"><a href="#inicio">Volver arriba ↑</a><a href="/admin/login">Acceso administrador</a></div></footer>
  </div>
}

function App() {
  return <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/preinscripcion" element={<Suspense fallback={<LoadingPage/>}><EnrollmentWizard /></Suspense>} />
    <Route path="/admin/login" element={<Suspense fallback={<LoadingPage/>}><AdminLogin /></Suspense>} />
    <Route path="/admin/*" element={<Suspense fallback={<LoadingPage/>}><AdminArea /></Suspense>} />
    <Route path="*" element={<HomePage />} />
  </Routes>
}

export default App
