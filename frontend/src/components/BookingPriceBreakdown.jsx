import { formatCurrency } from '../utils/formatCurrency.js'

export default function BookingPriceBreakdown({ booking, showTotal = true }) {
  if (!booking) return null
  const bulk = Number(booking.bulkDiscount || 0)
  const voucher = Number(booking.voucherDiscount || 0)

  return (
    <div className="small d-flex flex-column gap-2">
      {(bulk > 0 || voucher > 0) && (
        <>
          <div className="d-flex justify-content-between gap-3">
            <span>Giá trước giảm</span>
            <span>{formatCurrency(booking.originalPrice ?? booking.totalPrice)}</span>
          </div>
          {bulk > 0 && (
            <div className="d-flex justify-content-between gap-3 text-success">
              <span>Đặt trên 5 giờ (10%, tối đa 50.000đ)</span>
              <strong>−{formatCurrency(bulk)}</strong>
            </div>
          )}
          {voucher > 0 && (
            <div className="d-flex justify-content-between gap-3 text-success">
              <span>Voucher {booking.voucherCode}</span>
              <strong>−{formatCurrency(voucher)}</strong>
            </div>
          )}
        </>
      )}
      {showTotal && (
        <div className="d-flex justify-content-between gap-3 fw-semibold">
          <span>Thành tiền</span>
          <span>{formatCurrency(booking.totalPrice)}</span>
        </div>
      )}
    </div>
  )
}
