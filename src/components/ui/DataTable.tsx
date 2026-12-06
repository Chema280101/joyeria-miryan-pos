import { useState, useMemo, type ReactNode } from 'react'
import { ArrowsDownUp, ArrowUp, ArrowDown, Tray } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { Pagination, type PaginationProps } from '@/components/ui/Pagination'

export interface DataTableColumn<T> {
  key: string
  header: string
  align?: 'left' | 'right' | 'center'
  sortable?: boolean
  sortValue?: (row: T) => string | number
  headerClassName?: string
  cellClassName?: string
  render: (row: T) => ReactNode
}

export interface DataTableProps<T> {
  data: T[]
  columns: DataTableColumn<T>[]
  keyExtractor: (row: T, index: number) => string
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  compact?: boolean
  embedded?: boolean
  onRowClick?: (row: T) => void
  /** Optional card renderer for viewports < md; falls back to horizontal scroll table when omitted */
  mobileCardRender?: (row: T) => ReactNode
  pagination?: Omit<PaginationProps, 'totalItems'> & { totalItems?: number }
  className?: string
}

export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  emptyTitle = 'Sin registros para mostrar',
  emptyDescription,
  emptyAction,
  compact = false,
  embedded = false,
  onRowClick,
  mobileCardRender,
  pagination,
  className,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const sortedData = useMemo(() => {
    if (!sortKey) return data
    const col = columns.find((c) => c.key === sortKey)
    if (!col?.sortValue) return data

    const getVal = col.sortValue
    return [...data].sort((a, b) => {
      const av = getVal(a)
      const bv = getVal(b)
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av
      }
      const cmp = String(av).localeCompare(String(bv), 'es', { sensitivity: 'base' })
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [data, columns, sortKey, sortDir])

  const handleSort = (col: DataTableColumn<T>) => {
    if (!col.sortable || !col.sortValue) return
    if (sortKey === col.key) {
      if (sortDir === 'asc') {
        setSortDir('desc')
      } else {
        setSortKey(null)
      }
    } else {
      setSortKey(col.key)
      setSortDir('asc')
    }
    if (pagination && pagination.page !== 1) {
      pagination.onPageChange(1)
    }
  }

  const visibleRows = useMemo(() => {
    if (!pagination) return sortedData
    const start = (pagination.page - 1) * pagination.pageSize
    return sortedData.slice(start, start + pagination.pageSize)
  }, [sortedData, pagination])

  const cellPad = compact ? 'px-4 py-2.5' : 'px-4 py-3.5'
  const headPad = compact ? 'px-4 py-2.5' : 'px-4 py-3'

  if (data.length === 0) {
    return (
      <div
        className={cn(
          !embedded && 'panel',
          'p-10 text-center flex flex-col items-center justify-center gap-2',
          className
        )}
      >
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

  return (
    <div className={cn(!embedded && 'panel', 'overflow-hidden', className)}>
      {mobileCardRender && (
        <div className="md:hidden divide-y divide-[var(--border-subtle)]">
          {visibleRows.map((row, idx) => (
            <div
              key={keyExtractor(row, idx)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                'p-4 transition-colors',
                onRowClick && 'cursor-pointer active:bg-[var(--bg-subtle)]'
              )}
            >
              {mobileCardRender(row)}
            </div>
          ))}
        </div>
      )}

      <div className={cn(mobileCardRender ? 'hidden md:block overflow-x-auto' : 'overflow-x-auto')}>
        <table className="w-full text-left text-[13px] border-collapse">
          <thead>
            <tr
              className="border-b text-[11px] uppercase tracking-[0.04em]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              {columns.map((col) => {
                const isSorted = sortKey === col.key
                const alignCls =
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-left'
                const ariaSort =
                  col.sortable && col.sortValue
                    ? isSorted
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                    : undefined
                return (
                  <th
                    key={col.key}
                    aria-sort={ariaSort}
                    className={cn(
                      headPad,
                      alignCls,
                      'font-bold whitespace-nowrap select-none',
                      col.headerClassName
                    )}
                  >
                    {col.sortable && col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2 py-1 -mx-2 rounded-md cursor-pointer transition-colors',
                          col.align === 'right' && 'flex-row-reverse',
                          isSorted
                            ? 'font-bold'
                            : 'hover:bg-black/[0.04] hover:text-[var(--text-primary)]'
                        )}
                        style={
                          isSorted
                            ? {
                                backgroundColor: 'var(--brand-accent-soft)',
                                color: 'var(--brand-accent-text)',
                              }
                            : undefined
                        }
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3 shrink-0" />
                          ) : (
                            <ArrowDown className="w-3 h-3 shrink-0" />
                          )
                        ) : (
                          <ArrowsDownUp className="w-3 h-3 opacity-55 shrink-0" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {visibleRows.map((row, idx) => (
              <tr
                key={keyExtractor(row, idx)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.target !== e.currentTarget) return
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onRowClick(row)
                        }
                      }
                    : undefined
                }
                className={cn(
                  'data-table-row transition-colors hover:bg-[var(--bg-subtle)]',
                  onRowClick &&
                    'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ring-color)]'
                )}
              >
                {columns.map((col) => {
                  const alignCls =
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                  return (
                    <td key={col.key} className={cn('data-table-cell', cellPad, alignCls, col.cellClassName)}>
                      {col.render(row)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && (
        <div className="border-t" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
          <Pagination
            {...pagination}
            totalItems={pagination.totalItems ?? sortedData.length}
          />
        </div>
      )}
    </div>
  )
}
