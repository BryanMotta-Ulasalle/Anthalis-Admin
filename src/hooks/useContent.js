import { useEffect, useState } from 'react'
import { backup } from '../config/data.js'
import { loadSection } from '../utils/content.js'
import { refreshMs, sources } from '../config/site.js'
import {
  CATALOG_UPDATED_EVENT,
  isFirebaseConfigured,
  loadCatalogFromFirestore,
  readInitialCatalogFromCache,
} from '../lib/catalogStore.js'

export function useContent() {
  const [content, setContent] = useState(() => {
    const initial = Object.fromEntries(
      Object.entries(backup).map(([key, rows]) => [
        key,
        { rows, source: sources[key] ? 'backup' : 'demo', stale: Boolean(sources[key]), updatedAt: null },
      ]),
    )
    if (isFirebaseConfigured()) {
      const cached = readInitialCatalogFromCache()
      if (cached) return { ...initial, ...cached }
    }
    return initial
  })

  useEffect(() => {
    let active = true
    let pending = false
    let attempted = 0

    const updateFromSheets = async () => {
      await Promise.all(
        Object.keys(backup).map(async section => {
          const value = await loadSection(section)
          if (!active) return
          setContent(current => ({
            ...current,
            [section]:
              value.source === 'backup' && current[section].source !== 'backup' && current[section].source !== 'demo'
                ? { ...current[section], stale: true }
                : value,
          }))
        }),
      )
    }

    const update = async () => {
      if (document.visibilityState !== 'visible' || pending || (attempted && Date.now() - attempted < refreshMs)) return
      attempted = Date.now()
      pending = true
      try {
        if (isFirebaseConfigured()) {
          try {
            const loaded = await loadCatalogFromFirestore()
            if (active) setContent(current => ({ ...current, ...loaded }))
            return
          } catch {
            /* Si Firestore falla, continúa con el respaldo de Google Sheets / local. */
          }
        }
        await updateFromSheets()
      } finally {
        pending = false
      }
    }

    const onCatalogUpdated = event => {
      const { section, rows, updatedAt } = event.detail || {}
      if (!active || !section || !Array.isArray(rows)) return
      setContent(current => ({
        ...current,
        [section]: { rows, source: 'firestore', updatedAt: updatedAt ?? Date.now(), stale: false },
      }))
    }

    void update()
    const timer = setInterval(update, 60000)
    document.addEventListener('visibilitychange', update)
    window.addEventListener(CATALOG_UPDATED_EVENT, onCatalogUpdated)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener(CATALOG_UPDATED_EVENT, onCatalogUpdated)
    }
  }, [])

  return content
}
