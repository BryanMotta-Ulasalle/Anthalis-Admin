import { imageFor } from '../../config/data.js'
import { money, priceCents } from '../../utils/content.js'
import { requiresQuote } from '../../utils/presentation.js'
import { hasOffer } from '../../utils/pricing.js'

function safePriceCents(value) {
  if (!value) return null
  try {
    return priceCents(value)
  } catch {
    return null
  }
}

const COLLECTION_THEME = {
  suspiros: { bg: '#6e5644', ink: '#f7f0e6' },
  'face-to-face': { bg: '#26331f', ink: '#f2eee4' },
  'abrazos-de-flor': { bg: '#8a1426', ink: '#fdf0ec' },
  'todo-de-mi': { bg: '#f2c6dc', ink: '#2b241c' },
  'luna-de-rosa': { bg: '#2a1518', ink: '#f7ede9' },
  'orbitas-doradas': { bg: '#8fbac9', ink: '#1d2428' },
}

export default function ProductCardPreview({ product, categoryName = '' }) {
  const quote = requiresQuote(product)
  const offer = !quote && hasOffer(product)
  const regular = safePriceCents(product.precio)
  const sale = offer ? safePriceCents(product.precio_oferta) : regular
  const theme = COLLECTION_THEME[product.categoria] || { bg: '#2c271f', ink: '#efe7d6' }

  const badges = []
  if (product.premium === 'SI') badges.push('Premium')
  if (product.buchon === 'SI') badges.push('Buchón')
  if (product.novedad === 'SI') badges.push('Novedad')
  if (offer) badges.push('Oferta')
  if (product.disponible !== 'SI') badges.push(product.disponible === 'PENDIENTE' ? 'Pendiente' : 'Agotado')
  if (product.visible === 'NO') badges.push('Oculto')

  return (
    <div className="rounded-2xl border border-[#2c271f] bg-[#0c0b0a] overflow-hidden shadow-xl">
      <div
        className="px-3.5 py-2 flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase"
        style={{ background: theme.bg, color: theme.ink }}
      >
        <span>{categoryName || product.categoria || 'Colección'}</span>
        <span>Vista previa</span>
      </div>

      <div className="p-3.5 space-y-3">
        <div className="aspect-square w-full max-w-[240px] mx-auto rounded-xl overflow-hidden bg-[#16130f] border border-[#2c271f] relative">
          <img
            src={imageFor(product.imagen)}
            alt={product.nombre || 'Vista previa del arreglo'}
            className="w-full h-full object-contain"
          />
          {badges.length > 0 && (
            <div className="absolute top-2 left-2 flex flex-wrap gap-1">
              {badges.map(badge => (
                <span
                  key={badge}
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0c0b0a]/85 text-[#e2c585] border border-[#c8a45c]/50"
                >
                  {badge}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-serif text-base text-[#efe7d6] leading-snug">
              {product.nombre || 'Nombre del arreglo'}
            </h3>
            {product.talla && (
              <span className="text-[11px] text-[#b8ad98] shrink-0">{product.talla}</span>
            )}
          </div>

          {product.descripcion && (
            <p className="text-xs text-[#b8ad98] line-clamp-2">{product.descripcion}</p>
          )}

          <div className="pt-1 flex items-baseline gap-2 tabular-nums">
            {quote ? (
              <span className="text-sm font-semibold text-[#e2c585]">Por cotizar</span>
            ) : offer && sale !== null ? (
              <>
                <span className="text-base font-bold text-[#e2c585]">{money(sale)}</span>
                {regular !== null && (
                  <span className="text-xs line-through text-[#8f8574]">{money(regular)}</span>
                )}
              </>
            ) : regular !== null ? (
              <span className="text-base font-bold text-[#efe7d6]">{money(regular)}</span>
            ) : (
              <span className="text-xs text-[#8f8574]">Sin precio asignado</span>
            )}
          </div>

          {product.flores_y_colores && (
            <p className="text-[11px] text-[#b8ad98] pt-1 border-t border-[#2c271f]">
              Flores: <span className="text-[#efe7d6]">{product.flores_y_colores}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
