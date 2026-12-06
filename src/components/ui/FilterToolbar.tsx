import type { ReactNode } from 'react'
import { SlidersHorizontal, X } from '@phosphor-icons/react'
import { SearchInput } from '@/components/ui/FormField'
import { cn } from '@/lib/utils'

interface FilterToolbarProps {
  /** Left-side filter controls (segmented tabs, selects, toggle chips) */
  children?: ReactNode
  /** Controlled search string */
  searchValue?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string
  searchAriaLabel?: string
  /** Optional controls placed to the right of the search input (e.g. view mode switch) */
  rightSlot?: ReactNode
  /** Number of active non-default filters (excluding or including search) */
  activeFiltersCount?: number
  onResetFilters?: () => void
  /** Optional summary text shown next to the reset button (e.g. "12 resultados") */
  resultsSummary?: string
  /** Optional secondary row (e.g. category chips) rendered inside the same unified panel */
  topRow?: ReactNode
  className?: string
}

export function FilterToolbar({
  children,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Buscar...',
  searchAriaLabel = 'Buscar',
  rightSlot,
  activeFiltersCount = 0,
  onResetFilters,
  resultsSummary,
  topRow,
  className,
}: FilterToolbarProps) {
  const showSearch = typeof searchValue === 'string' && typeof onSearchChange === 'function'
  const showMetaBar = activeFiltersCount > 0 && (Boolean(onResetFilters) || Boolean(resultsSummary))

  return (
    <div className={cn('panel p-3 space-y-2.5', className)}>
      {topRow && (
        <div
          className="pb-2.5 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {topRow}
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between">
        {children && (
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {children}
          </div>
        )}

        {(showSearch || rightSlot) && (
          <div className="flex items-center gap-2 shrink-0">
            {showSearch && (
              <SearchInput
                compact
                value={searchValue}
                onChange={onSearchChange}
                placeholder={searchPlaceholder}
                aria-label={searchAriaLabel}
                className="w-full sm:w-72 lg:w-80"
              />
            )}
            {rightSlot}
          </div>
        )}
      </div>

      {showMetaBar && (
        <div
          className="pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {resultsSummary ? (
              <span>{resultsSummary}</span>
            ) : (
              <span>
                <strong style={{ color: 'var(--text-primary)' }}>{activeFiltersCount}</strong>{' '}
                {activeFiltersCount === 1 ? 'filtro activo' : 'filtros activos'}
              </span>
            )}
          </div>

          {activeFiltersCount > 0 && onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[32px] border text-[11px] font-semibold transition-all cursor-pointer touch-manipulation hover:opacity-90 active:translate-y-px"
              style={{
                backgroundColor: 'var(--brand-accent-soft)',
                borderColor: 'color-mix(in srgb, var(--brand-accent) 22%, transparent)',
                borderRadius: 'var(--radius-control)',
                color: 'var(--brand-accent-text)',
              }}
            >
              <X className="w-3 h-3" />
              <span>Limpiar filtros ({activeFiltersCount})</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
