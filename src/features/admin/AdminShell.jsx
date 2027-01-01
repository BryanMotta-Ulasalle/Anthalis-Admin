import { useCallback, useState } from 'react'
import {
  CATALOG_UPDATED_EVENT,
  clearFirestoreCatalogCache,
  loadCatalogFromFirestore,
} from '../../lib/catalogStore.js'
import { navigate } from '../../utils/navigation.js'
import AdminIcon from './AdminIcons.jsx'
import AdminToast from './AdminToast.jsx'
import { logoutAdmin } from './auth.js'
import BusinessFaqManager from './BusinessFaqManager.jsx'
import CarouselManager from './CarouselManager.jsx'
import CollectionsManager from './CollectionsManager.jsx'
import HomeEditor from './HomeEditor.jsx'
import MomentsManager from './MomentsManager.jsx'
import ProductsManager from './ProductsManager.jsx'

const ADMIN_TABS = [
  { id: 'productos', label: 'Productos', short: 'Productos', subtitle: 'Arreglos, precios, ofertas y extras' },
  { id: 'colecciones', label: 'Categorías', short: 'Categorías', subtitle: 'Categorías y sus subcategorías' },
  { id: 'carrusel', label: 'Carrusel', short: 'Carrusel', subtitle: 'Destacados de la portada' },
  { id: 'momentos', label: 'Momentos', short: 'Momentos', subtitle: 'Galería de entregas reales' },
  { id: 'portada', label: 'Portada', short: 'Portada', subtitle: 'Textos del hero e historia' },
  { id: 'negocio', label: 'Negocio y FAQ', short: 'Negocio', subtitle: 'Contacto, información y preguntas' },
]

export default function AdminShell({ user, content }) {
  const [activeTab, setActiveTab] = useState('productos')
  const [syncing, setSyncing] = useState(false)
  const [toast, setToast] = useState(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [pendingTab, setPendingTab] = useState(null)
  const currentTab = ADMIN_TABS.find(tab => tab.id === activeTab) ?? ADMIN_TABS[0]

  const counts = {
    productos: content.productos?.rows?.length ?? 0,
    colecciones: (content.categorias?.rows?.length ?? 0) + (content.categorias_principales?.rows?.length ?? 0),
    carrusel: content.carrusel?.rows?.length ?? 0,
    momentos: content.momentos?.rows?.length ?? 0,
    portada: content.portada?.rows?.length ?? 0,
    negocio: (content.negocio?.rows?.length ?? 0) + (content.preguntas?.rows?.length ?? 0),
  }

  const showToast = useCallback((text, type = 'success') => {
    setToast({ text, type, id: Date.now() })
  }, [])

  const closeToast = useCallback(() => setToast(null), [])

  function requestTabChange(tabId) {
    if (tabId === activeTab) return
    if (hasUnsavedChanges) {
      setPendingTab(tabId)
      return
    }
    setActiveTab(tabId)
  }

  function confirmDiscardAndSwitch() {
    if (!pendingTab) return
    setHasUnsavedChanges(false)
    setActiveTab(pendingTab)
    setPendingTab(null)
  }

  async function handleForceSync() {
    setSyncing(true)
    try {
      clearFirestoreCatalogCache()
      const loaded = await loadCatalogFromFirestore()
      for (const [section, value] of Object.entries(loaded)) {
        if (value?.rows) {
          window.dispatchEvent(
            new CustomEvent(CATALOG_UPDATED_EVENT, {
              detail: { section, rows: value.rows, updatedAt: value.updatedAt },
            }),
          )
        }
      }
      showToast('Catálogo sincronizado con Firestore.')
    } catch (err) {
      showToast(err?.message || 'No se pudo sincronizar con Firestore.', 'error')
    } finally {
      setSyncing(false)
    }
  }

  const sourceLabel = content.productos?.source || 'backup'

  return (
    <div className="admin-shell min-h-screen flex">
      {/* Barra lateral fija en escritorio */}
      <aside className="admin-sidebar hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen p-4 gap-5">
        <div className="flex items-center gap-3 px-2 pt-1">
          <div className="admin-logo-halo shrink-0">
            <div className="relative w-10 h-10 rounded-full border border-[#c8a45c]/55 bg-[#18140f] p-1.5 flex items-center justify-center">
              <img
                src="/media/logo.webp"
                alt="Anthalis"
                className="w-full h-full object-contain mix-blend-lighten"
              />
            </div>
          </div>
          <div className="min-w-0">
            <p className="admin-heading text-base text-[#e2c585] leading-tight">Anthalis</p>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#b8ad98]">Panel Admin</p>
          </div>
        </div>

        <nav aria-label="Secciones del panel" className="flex-1 space-y-1">
          {ADMIN_TABS.map(tab => {
            const active = tab.id === activeTab
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => requestTabChange(tab.id)}
                className={`w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between gap-2 text-xs transition cursor-pointer border ${
                  active
                    ? 'bg-[#1f1912] border-[#c8a45c]/75 text-[#efe7d6] font-semibold'
                    : 'bg-transparent border-transparent text-[#b8ad98] hover:text-[#efe7d6] hover:bg-[#16130f]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <AdminIcon
                    name={tab.id}
                    size={17}
                    className={active ? 'text-[#e2c585]' : 'text-[#8f8574]'}
                  />
                  <span className="truncate">{tab.label}</span>
                </span>
                <span
                  className={`admin-num text-[10px] px-2 py-0.5 rounded-full ${
                    active ? 'bg-[#c8a45c]/20 text-[#e2c585]' : 'bg-[#0c0b0a] text-[#8f8574]'
                  }`}
                >
                  {counts[tab.id]}
                </span>
              </button>
            )
          })}
        </nav>

        <div className="space-y-2.5 pt-3 border-t border-[#2c271f]">
          <div className="rounded-xl bg-[#0c0b0a] border border-[#2c271f] p-3 space-y-1.5 text-[11px]">
            <p className="text-[#8f8574] uppercase tracking-[0.14em] text-[9px]">Sesión activa</p>
            <p className="text-[#efe7d6] font-medium truncate" title={user?.email}>
              {user?.email}
            </p>
            <p className="text-[#b8ad98] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Fuente: <strong className="text-[#e2c585]">{sourceLabel}</strong>
            </p>
          </div>

          <button
            type="button"
            disabled={syncing}
            onClick={handleForceSync}
            className="w-full min-h-[40px] px-3 rounded-xl border border-[#2c271f] bg-[#0c0b0a] text-xs text-[#efe7d6] hover:border-[#c8a45c]/60 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <AdminIcon name="sync" size={15} className={syncing ? 'animate-spin' : ''} />
            <span>{syncing ? 'Sincronizando…' : 'Sincronizar'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <a
              href="/"
              onClick={e => {
                e.preventDefault()
                navigate('/')
              }}
              className="min-h-[40px] px-2 rounded-xl border border-[#2c271f] bg-[#0c0b0a] text-xs text-[#efe7d6] hover:border-[#c8a45c]/60 flex items-center justify-center gap-1.5"
            >
              <AdminIcon name="external" size={14} />
              <span>Tienda</span>
            </a>
            <button
              type="button"
              onClick={() => void logoutAdmin()}
              className="min-h-[40px] px-2 rounded-xl border border-[#2c271f] bg-[#0c0b0a] text-xs text-[#b8ad98] hover:text-[#efe7d6] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <AdminIcon name="logout" size={14} />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Columna principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Cabecera móvil + barra superior escritorio */}
        <header className="sticky top-0 z-20 bg-[#100d0a]/90 backdrop-blur border-b border-[#2c271f] px-4 py-3">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full border border-[#c8a45c]/55 bg-[#18140f] p-1.5 flex items-center justify-center lg:hidden shrink-0">
                <img
                  src="/media/logo.webp"
                  alt="Anthalis"
                  className="w-full h-full object-contain mix-blend-lighten"
                />
              </div>
              <div className="min-w-0">
                <h1 className="admin-heading text-base sm:text-xl text-[#efe7d6] truncate leading-tight">
                  {currentTab.label}
                </h1>
                <p className="text-[11px] text-[#8f8574] truncate">{currentTab.subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 lg:hidden">
              <button
                type="button"
                disabled={syncing}
                onClick={handleForceSync}
                aria-label="Sincronizar con Firestore"
                className="w-10 h-10 rounded-xl border border-[#2c271f] bg-[#16130f] text-[#efe7d6] flex items-center justify-center disabled:opacity-50 cursor-pointer"
              >
                <AdminIcon name="sync" size={16} className={syncing ? 'animate-spin' : ''} />
              </button>
              <a
                href="/"
                onClick={e => {
                  e.preventDefault()
                  navigate('/')
                }}
                aria-label="Ver tienda"
                className="w-10 h-10 rounded-xl border border-[#2c271f] bg-[#16130f] text-[#e2c585] flex items-center justify-center"
              >
                <AdminIcon name="external" size={16} />
              </a>
              <button
                type="button"
                onClick={() => void logoutAdmin()}
                aria-label="Cerrar sesión"
                className="w-10 h-10 rounded-xl border border-[#2c271f] bg-[#16130f] text-[#b8ad98] flex items-center justify-center cursor-pointer"
              >
                <AdminIcon name="logout" size={16} />
              </button>
            </div>

            <div className="hidden lg:flex items-center gap-2 text-xs text-[#b8ad98] shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Conectado · {sourceLabel}</span>
            </div>
          </div>
        </header>

        {/* Contenido principal */}
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5 pb-28 lg:pb-10 space-y-5">
          {pendingTab && (
            <div
              role="alert"
              className="rounded-2xl border border-[#c8a45c]/60 bg-[#1d170f] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs shadow-lg"
            >
              <span className="text-[#efe7d6]">
                Tienes cambios sin guardar en <strong>{currentTab.label}</strong>. ¿Deseas descartarlos y cambiar de sección?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={confirmDiscardAndSwitch}
                  className="min-h-[40px] px-3.5 rounded-xl bg-red-600 text-white font-semibold cursor-pointer"
                >
                  Descartar y cambiar
                </button>
                <button
                  type="button"
                  onClick={() => setPendingTab(null)}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#2c271f] bg-[#0c0b0a] text-[#efe7d6] cursor-pointer"
                >
                  Seguir editando
                </button>
              </div>
            </div>
          )}

          {activeTab === 'productos' && (
            <ProductsManager
              products={content.productos?.rows ?? []}
              mainCategories={content.categorias_principales?.rows ?? []}
              categories={content.categorias?.rows ?? []}
              user={user}
              onNotify={showToast}
              onDirtyChange={setHasUnsavedChanges}
            />
          )}

          {activeTab === 'colecciones' && (
            <CollectionsManager
              mainCategories={content.categorias_principales?.rows ?? []}
              categories={content.categorias?.rows ?? []}
              user={user}
              onNotify={showToast}
              onDirtyChange={setHasUnsavedChanges}
            />
          )}

          {activeTab === 'carrusel' && (
            <CarouselManager
              slides={content.carrusel?.rows ?? []}
              products={content.productos?.rows ?? []}
              mainCategories={content.categorias_principales?.rows ?? []}
              categories={content.categorias?.rows ?? []}
              user={user}
              onNotify={showToast}
              onDirtyChange={setHasUnsavedChanges}
            />
          )}

          {activeTab === 'momentos' && (
            <MomentsManager
              moments={content.momentos?.rows ?? []}
              user={user}
              onNotify={showToast}
              onDirtyChange={setHasUnsavedChanges}
            />
          )}

          {activeTab === 'portada' && (
            <HomeEditor rows={content.portada?.rows ?? []} onNotify={showToast} onDirtyChange={setHasUnsavedChanges} />
          )}

          {activeTab === 'negocio' && (
            <BusinessFaqManager
              businessRows={content.negocio?.rows ?? []}
              infoRows={content.informacion?.rows ?? []}
              faqRows={content.preguntas?.rows ?? []}
              onNotify={showToast}
              onDirtyChange={setHasUnsavedChanges}
            />
          )}
        </main>
      </div>

      <AdminToast toast={toast} onClose={closeToast} />

      {/* Navegación inferior fija en móvil */}
      <nav
        aria-label="Secciones del panel"
        className="admin-mobile-nav lg:hidden fixed bottom-0 inset-x-0 z-20 backdrop-blur px-1.5 pt-2"
      >
        <div className="grid grid-cols-6 gap-0.5 max-w-lg mx-auto">
          {ADMIN_TABS.map(tab => {
            const active = tab.id === activeTab
            return (
              <button
                key={tab.id}
                type="button"
                data-active={active}
                onClick={() => requestTabChange(tab.id)}
                className={`admin-mobile-tab min-h-[50px] px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                  active ? 'text-[#e2c585]' : 'text-[#8f8574] hover:text-[#efe7d6]'
                }`}
              >
                <AdminIcon name={tab.id} size={18} />
                <span className="text-[10px] leading-none truncate max-w-full font-medium">
                  {tab.short}
                </span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
