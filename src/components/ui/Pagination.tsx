import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { useBoutiqueStore } from '@/store/useBoutiqueStore'
import { cn } from '@/lib/utils'

export interface PaginationProps {
  page: number
  pageSize: number
  totalItems: number
  onPageChange: (page: number) => void
  onPageSizeChange?: (pageSize: number) => void
  pageSizeOptions?: number[]
  itemLabel?: string
  className?: string
}

function getPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }

  const pages: (number | 'ellipsis')[] = [1]

  if (current > 3) {
    pages.push('ellipsis')
  }

  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)

  for (let i = start; i <= end; i += 1) {
    pages.push(i)
  }

  if (current < total - 2) {
    pages.push('ellipsis')
  }

  pages.push(total)
  return pages
}

export function Pagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [8, 12, 24, 48],
  itemLabel = 'registros',
  className,
}: PaginationProps) {
  const paginationStyle = useBoutiqueStore((s) => s.settings.componentStyles?.paginationStyle ?? 'numbers')
  if (totalItems === 0) return null

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const from = (safePage - 1) * pageSize + 1
  const to = Math.min(totalItems, safePage * pageSize)
  const pageNumbers = getPageNumbers(safePage, totalPages)

  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 text-xs',
        className
      )}
    >
      <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-start">
        <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Mostrando <strong style={{ color: 'var(--text-primary)' }}>{from}–{to}</strong> de{' '}
          <strong style={{ color: 'var(--text-primary)' }}>{totalItems}</strong> {itemLabel}
        </p>

        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span>Por página</span>
            <select
              aria-label="Elementos por página"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="field-input px-2 py-1 text-[11px] font-mono-num font-semibold min-h-[30px]"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 ? (
        paginationStyle === 'compact-arrows' ? (
          <nav aria-label="Paginación" className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              aria-label="Página anterior"
              className="h-9 sm:h-8 px-2.5 border flex items-center gap-1 text-xs font-medium transition-colors cursor-pointer touch-manipulation disabled:opacity-40 disabled:pointer-events-none hover:bg-black/[0.04]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
                color: 'var(--text-primary)',
              }}
            >
              <CaretLeft className="w-3.5 h-3.5" />
              <span>Anterior</span>
            </button>
            <span className="font-mono-num text-xs px-2" style={{ color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>{safePage}</strong> / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              aria-label="Página siguiente"
              className="h-9 sm:h-8 px-2.5 border flex items-center gap-1 text-xs font-medium transition-colors cursor-pointer touch-manipulation disabled:opacity-40 disabled:pointer-events-none hover:bg-black/[0.04]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
                color: 'var(--text-primary)',
              }}
            >
              <span>Siguiente</span>
              <CaretRight className="w-3.5 h-3.5" />
            </button>
          </nav>
        ) : paginationStyle === 'pill-bar' ? (
          <nav
            aria-label="Paginación"
            className="inline-flex items-center border overflow-hidden divide-x"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              aria-label="Página anterior"
              className="w-11 h-11 sm:w-8 sm:h-8 flex items-center justify-center transition-colors cursor-pointer touch-manipulation disabled:opacity-40 disabled:pointer-events-none hover:bg-black/[0.04]"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <CaretLeft className="w-4 h-4" />
            </button>
            {pageNumbers.map((item, idx) =>
              item === 'ellipsis' ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="w-7 h-8 flex items-center justify-center font-mono-num select-none"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => onPageChange(item)}
                  aria-label={`Página ${item}`}
                  aria-current={item === safePage ? 'page' : undefined}
                  className={cn(
                    'min-w-[44px] sm:min-w-[32px] h-11 sm:h-8 px-2 font-mono-num text-xs transition-colors cursor-pointer touch-manipulation',
                    item === safePage ? 'font-bold text-white' : 'font-medium hover:bg-black/[0.04]'
                  )}
                  style={
                    item === safePage
                      ? { backgroundColor: 'var(--brand-accent)', borderColor: 'var(--border-subtle)' }
                      : { borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }
                  }
                >
                  {item}
                </button>
              )
            )}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              aria-label="Página siguiente"
              className="w-11 h-11 sm:w-8 sm:h-8 flex items-center justify-center transition-colors cursor-pointer touch-manipulation disabled:opacity-40 disabled:pointer-events-none hover:bg-black/[0.04]"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <CaretRight className="w-4 h-4" />
            </button>
          </nav>
        ) : (
          <nav aria-label="Paginación" className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              aria-label="Página anterior"
              className="w-11 h-11 sm:w-8 sm:h-8 border flex items-center justify-center transition-colors cursor-pointer touch-manipulation disabled:opacity-40 disabled:pointer-events-none hover:bg-black/[0.04]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
                color: 'var(--text-primary)',
              }}
            >
              <CaretLeft className="w-4 h-4" />
            </button>

            {pageNumbers.map((item, idx) =>
              item === 'ellipsis' ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="w-7 text-center font-mono-num select-none"
                  style={{ color: 'var(--text-muted)' }}
                >
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => onPageChange(item)}
                  aria-label={`Página ${item}`}
                  aria-current={item === safePage ? 'page' : undefined}
                  className={cn(
                    'min-w-[44px] sm:min-w-[32px] h-11 sm:h-8 px-2 border font-mono-num text-xs transition-all cursor-pointer touch-manipulation',
                    item === safePage ? 'font-bold text-white shadow-xs' : 'font-medium hover:bg-black/[0.04]'
                  )}
                  style={
                    item === safePage
                      ? {
                          backgroundColor: 'var(--brand-accent)',
                          borderColor: 'var(--brand-accent)',
                          borderRadius: 'var(--radius-control)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          borderRadius: 'var(--radius-control)',
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  {item}
                </button>
              )
            )}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              aria-label="Página siguiente"
              className="w-11 h-11 sm:w-8 sm:h-8 border flex items-center justify-center transition-colors cursor-pointer touch-manipulation disabled:opacity-40 disabled:pointer-events-none hover:bg-black/[0.04]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
                color: 'var(--text-primary)',
              }}
            >
              <CaretRight className="w-4 h-4" />
            </button>
          </nav>
        )
      ) : (
        <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Página <strong style={{ color: 'var(--text-primary)' }}>1</strong> de 1
        </span>
      )}
    </div>
  )
}
