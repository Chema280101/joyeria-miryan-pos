import { useMemo, type ReactNode } from 'react'
import { Tray } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { Pagination, type PaginationProps } from '@/components/ui/Pagination'

export interface DataGridProps<T> {
  data: T[]
  keyExtractor: (item: T, index: number) => string
  renderItem: (item: T) => ReactNode
  columns?: 2 | 3 | 4
  mobileTwoCols?: boolean
  gap?: 'sm' | 'md'
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  pagination?: Omit<PaginationProps, 'totalItems'> & { totalItems?: number }
  className?: string
}

export function DataGrid<T>({
  data,
  keyExtractor,
  renderItem,
  columns = 4,
  mobileTwoCols = false,
  gap = 'md',
  emptyTitle = 'No hay elementos para mostrar',
  emptyDescription,
  emptyAction,
  pagination,
  className,
}: DataGridProps<T>) {
  const visibleItems = useMemo(() => {
    if (!pagination) return data
    const start = (pagination.page - 1) * pagination.pageSize
    return data.slice(start, start + pagination.pageSize)
  }, [data, pagination])

  if (data.length === 0) {
    return (
      <div className={cn('panel p-12 text-center flex flex-col items-center justify-center gap-2', className)}>
        <div
          className="w-11 h-11 border flex items-center justify-center mb-1"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-panel)',
            color: 'var(--text-muted)',
          }}
        >
          <Tray className="w-5 h-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold">{emptyTitle}</p>
        {emptyDescription && (
          <p className="text-xs max-w-sm" style={{ color: 'var(--text-muted)' }}>
            {emptyDescription}
          </p>
        )}
        {emptyAction && <div className="pt-2">{emptyAction}</div>}
      </div>
    )
  }

  const colClasses =
    columns === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : columns === 3
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        : mobileTwoCols
          ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'

  const gapClass = gap === 'sm' ? 'gap-3' : 'gap-4'

  return (
    <div className={cn('@container space-y-4', className)}>
      <div className={cn('grid', colClasses, gapClass)}>
        {visibleItems.map((item, idx) => (
          <div key={keyExtractor(item, idx)} className="@container min-w-0">
            {renderItem(item)}
          </div>
        ))}
      </div>

      {pagination && (
        <div className="panel overflow-hidden">
          <Pagination
            {...pagination}
            totalItems={pagination.totalItems ?? data.length}
          />
        </div>
      )}
    </div>
  )
}
