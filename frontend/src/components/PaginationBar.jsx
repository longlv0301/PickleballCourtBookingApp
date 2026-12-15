import { Pagination } from 'react-bootstrap'

function buildPageItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index)
  }

  const items = [0]
  const start = Math.max(1, currentPage - 1)
  const end = Math.min(totalPages - 2, currentPage + 1)

  if (start > 1) {
    items.push('ellipsis-start')
  }

  for (let p = start; p <= end; p += 1) {
    items.push(p)
  }

  if (end < totalPages - 2) {
    items.push('ellipsis-end')
  }

  items.push(totalPages - 1)
  return items
}

export function PaginationBar({
  page = 0,
  totalPages = 0,
  totalElements,
  size,
  onPageChange,
  className = '',
}) {
  if (totalPages <= 1) return null

  const safePage = Math.max(0, Math.min(page, totalPages - 1))
  const items = buildPageItems(safePage, totalPages)

  const handleSelect = (nextPage) => {
    if (nextPage === safePage || nextPage < 0 || nextPage >= totalPages) return
    if (typeof onPageChange === 'function') {
      onPageChange(nextPage)
    }
  }

  let summaryText = `Trang ${safePage + 1} / ${totalPages}`
  if (typeof totalElements === 'number') {
    if (typeof size === 'number' && size > 0 && totalElements > 0) {
      const from = safePage * size + 1
      const to = Math.min((safePage + 1) * size, totalElements)
      summaryText = `Hiển thị ${from}–${to} trong tổng số ${totalElements} mục`
    } else {
      summaryText = `Trang ${safePage + 1} / ${totalPages} (${totalElements} mục)`
    }
  }

  return (
    <div
      className={`d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 mt-3 ${className}`.trim()}
    >
      <div className="text-muted small">{summaryText}</div>

      <Pagination className="mb-0 flex-wrap justify-content-center">
        <Pagination.Item
          disabled={safePage === 0}
          onClick={() => handleSelect(safePage - 1)}
          aria-label="Trang trước"
        >
          <span aria-hidden="true">&lsaquo;</span>
          <span className="visually-hidden">Trang trước</span>
        </Pagination.Item>

        {items.map((item) => {
          if (typeof item === 'string') {
            return <Pagination.Ellipsis key={item} disabled />
          }
          return (
            <Pagination.Item
              key={item}
              active={item === safePage}
              onClick={() => handleSelect(item)}
            >
              {item + 1}
            </Pagination.Item>
          )
        })}

        <Pagination.Item
          disabled={safePage >= totalPages - 1}
          onClick={() => handleSelect(safePage + 1)}
          aria-label="Trang sau"
        >
          <span aria-hidden="true">&rsaquo;</span>
          <span className="visually-hidden">Trang sau</span>
        </Pagination.Item>
      </Pagination>
    </div>
  )
}

export default PaginationBar
