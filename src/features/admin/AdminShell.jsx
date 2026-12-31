import { useState } from 'react'
import { navigate } from '../../utils/navigation.js'
import { logoutAdmin } from './auth.js'
import ProductsManager from './ProductsManager.jsx'

const ADMIN_TABS = [
  { id: 'productos', label: 'Productos', description: 'Arreglos, precios, ofertas, flores y personalización.' },
  { id: 'colecciones', label: 'Colecciones', description: 'Categorías principales, subcategorías y orden visual.' },
  { id: 'carrusel', label: 'Carrusel', description: 'Diapositivas destacadas en la portada.' },
  { id: 'momentos', label: 'Momentos', description: 'Galería de entregas con subida directa de fotos.' },
  { id: 'portada', label: 'Portada', description: 'Textos principales del hero e historia.' },
  { id: 'negocio', label: 'Negocio y FAQ', description: 'WhatsApp, dirección, información y preguntas frecuentes.' },
]

export default function AdminShell({ user, content }) {
  const [activeTab, setActiveTab] = useState('productos')
  const currentTab = ADMIN_TABS.find(tab => tab.id === activeTab) ?? ADMIN_TABS[0]

  const counts = {
    productos: content.productos?.rows?.length ?? 0,
    colecciones: (content.categorias?.rows?.length ?? 0) + (content.categorias_principales?.rows?.length ?? 0),
    carrusel: content.carrusel?.rows?.length ?? 0,
    momentos: content.momentos?.rows?.length ?? 0,
    portada: content.portada?.rows?.length ?? 0,
    negocio: (content.negocio?.rows?.length ?? 0) + (content.preguntas?.rows?.length ?? 0),
  }

  return (
    <div className="min-h-screen bg-[#0c0b0a] text-[#efe7d6] flex flex-col">
      {/* Barra superior móvil-first */}
      <header className="sticky top-0 z-20 bg-[#16130f]/95 backdrop-blur border-b border-[#2c271f] px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#c8a45c]">Anthalis · Admin</p>
            <h1 className="text-base sm:text-lg font-serif text-[#efe7d6] truncate">{currentTab.label}</h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/"
              onClick={e => {
                e.preventDefault()
                navigate('/')
              }}
              className="min-h-[40px] px-3 rounded-xl border border-[#2c271f] bg-[#0c0b0a] text-xs text-[#efe7d6] flex items-center hover:border-[#c8a45c]"
            >
              Ver tienda
            </a>
            <button
              type="button"
              onClick={() => void logoutAdmin()}
              className="min-h-[40px] px-3 rounded-xl border border-[#2c271f] bg-[#0c0b0a] text-xs text-[#b8ad98] hover:text-[#efe7d6] cursor-pointer"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5 pb-24 space-y-5">
        <div className="rounded-2xl border border-[#2c271f] bg-[#16130f] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs text-[#c8a45c]">Sesión conectada</p>
            <p className="text-sm font-medium text-[#efe7d6] break-all">{user?.email}</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-[#0c0b0a] border border-[#2c271f] text-[#b8ad98]">
              Fuente: <strong className="text-[#e2c585]">{content.productos?.source || 'backup'}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#0c0b0a] border border-[#2c271f] text-[#b8ad98]">
              Registros en {currentTab.label.toLowerCase()}:{' '}
              <strong className="text-[#efe7d6] tabular-nums">{counts[activeTab]}</strong>
            </span>
          </div>
        </div>

        {activeTab === 'productos' ? (
          <ProductsManager
            products={content.productos?.rows ?? []}
            categories={content.categorias?.rows ?? []}
            user={user}
          />
        ) : (
          <section className="rounded-2xl border border-[#2c271f] bg-[#16130f] p-5 space-y-2">
            <h2 className="text-lg font-serif text-[#e2c585]">{currentTab.label}</h2>
            <p className="text-sm text-[#b8ad98]">{currentTab.description}</p>
            <p className="text-xs text-[#8f8574] pt-2">
              Módulo listo para conectar el editor interactivo en el siguiente paso.
            </p>
          </section>
        )}
      </main>

      {/* Navegación inferior fija en móvil */}
      <nav
        aria-label="Secciones del panel"
        className="fixed bottom-0 inset-x-0 z-20 bg-[#16130f]/95 backdrop-blur border-t border-[#2c271f] px-2.5 py-2"
      >
        <div className="max-w-5xl mx-auto flex items-center gap-1.5 overflow-x-auto">
          {ADMIN_TABS.map(tab => {
            const active = tab.id === activeTab
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs whitespace-nowrap shrink-0 border transition cursor-pointer ${
                  active
                    ? 'bg-[#d8d2c7] text-[#2b241c] border-[#d8d2c7] font-bold'
                    : 'bg-[#0c0b0a] text-[#b8ad98] border-[#2c271f] hover:text-[#efe7d6]'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
