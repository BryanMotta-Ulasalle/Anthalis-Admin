import { useCallback, useState } from 'react'
import {
  CATALOG_UPDATED_EVENT,
  clearFirestoreCatalogCache,
  loadCatalogFromFirestore,
} from '../../lib/catalogStore.js'
import { navigate } from '../../utils/navigation.js'
import AdminToast from './AdminToast.jsx'
import { logoutAdmin } from './auth.js'
import BusinessFaqManager from './BusinessFaqManager.jsx'
import CarouselManager from './CarouselManager.jsx'
import CollectionsManager from './CollectionsManager.jsx'
import HomeEditor from './HomeEditor.jsx'
import MomentsManager from './MomentsManager.jsx'
import ProductsManager from './ProductsManager.jsx'

const ADMIN_TABS = [
  { id: 'productos', label: 'Productos' },
  { id: 'colecciones', label: 'Colecciones' },
  { id: 'carrusel', label: 'Carrusel' },
  { id: 'momentos', label: 'Momentos' },
  { id: 'portada', label: 'Portada' },
  { id: 'negocio', label: 'Negocio y FAQ' },
]

export default function AdminShell({ user, content }) {
  const [activeTab, setActiveTab] = useState('productos')
  const [syncing, setSyncing] = useState(false)
  const [toast, setToast] = useState(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [pendingTab, setPendingTab] = useState(null)
  const currentTab = ADMIN_TABS.find(tab => tab.id === activeTab) ?? ADMIN_TABS[0]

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
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5 pb-28 space-y-5">
        <div className="rounded-2xl border border-[#2c271f] bg-[#16130f] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#b8ad98] truncate">
            Sesión: <strong className="text-[#efe7d6]">{user?.email}</strong>
          </span>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-[#0c0b0a] border border-[#2c271f] text-[#b8ad98]">
              Fuente: <strong className="text-[#e2c585]">{content.productos?.source || 'backup'}</strong>
            </span>
            <button
              type="button"
              disabled={syncing}
              onClick={handleForceSync}
              className="min-h-[34px] px-3 rounded-lg border border-[#2c271f] bg-[#0c0b0a] text-[#efe7d6] hover:border-[#c8a45c] disabled:opacity-50 cursor-pointer"
            >
              {syncing ? 'Sincronizando…' : 'Sincronizar'}
            </button>
          </div>
        </div>

        {pendingTab && (
          <div
            role="alert"
            className="rounded-2xl border border-[#c8a45c]/60 bg-[#1d170f] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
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
          />
        )}

        {activeTab === 'carrusel' && (
          <CarouselManager
            slides={content.carrusel?.rows ?? []}
            products={content.productos?.rows ?? []}
            categories={content.categorias?.rows ?? []}
            user={user}
            onNotify={showToast}
          />
        )}

        {activeTab === 'momentos' && (
          <MomentsManager moments={content.momentos?.rows ?? []} user={user} onNotify={showToast} />
        )}

        {activeTab === 'portada' && (
          <HomeEditor rows={content.portada?.rows ?? []} onNotify={showToast} onDirtyChange={setHasUnsavedChanges} />
        )}

        {activeTab === 'negocio' && (
          <BusinessFaqManager
            businessRows={content.negocio?.rows ?? []}
            infoRows={content.informacion?.rows ?? []}
            faqRows={content.preguntas?.rows ?? []}
            content={content}
            onNotify={showToast}
            onDirtyChange={setHasUnsavedChanges}
          />
        )}
      </main>

      <AdminToast toast={toast} onClose={closeToast} />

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
                onClick={() => requestTabChange(tab.id)}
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
