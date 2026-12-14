import { Badge, Button, Card, ProgressBar, Table } from 'react-bootstrap'
import { Gift, RefreshCw } from 'lucide-react'
import { getLoyaltyAccount } from '../api/discountApi.js'
import { useFetch } from '../hooks/useFetch.js'
import { useAuth } from '../hooks/useAuth.js'
import { formatCurrency } from '../utils/formatCurrency.js'
import { formatDateTime } from '../utils/formatDate.js'
import { getErrorMessage } from '../utils/errorHelper.js'

const LABELS = {
  AVAILABLE: ['Có thể dùng', 'success'],
  RESERVED: ['Đang giữ cho đơn', 'warning'],
  USED: ['Đã sử dụng', 'secondary'],
  EXPIRED: ['Đã hết hạn', 'light'],
}

export default function LoyaltyPanel() {
  const { user } = useAuth()
  const { data, loading, error, refetch } = useFetch(
    ({ signal }) => getLoyaltyAccount({ signal }), [user?.id], { enabled: Boolean(user?.id) },
  )
  const remaining = data ? Math.max(0, data.nextRewardAtMinutes - data.totalMinutes) / 60 : 20
  const progress = data ? ((data.totalMinutes % data.rewardThresholdMinutes) / data.rewardThresholdMinutes) * 100 : 0

  return (
    <Card className="border-0 shadow-sm mb-4">
      <Card.Body className="p-3 p-md-4">
        <div className="d-flex align-items-center justify-content-between gap-3 mb-3">
          <h2 className="h5 fw-bold mb-0 d-flex align-items-center gap-2"><Gift size={21} /> Giờ tích lũy & Voucher</h2>
          <Button variant="outline-primary" size="sm" disabled={loading} onClick={refetch} aria-label="Làm mới voucher">
            <RefreshCw size={15} />
          </Button>
        </div>
        <p className="small text-secondary mb-2">Mỗi 20 giờ đã thanh toán và chơi xong nhận 1 voucher giảm 10%, tối đa 50.000đ, hạn 30 ngày.</p>
        {loading && <p className="small mb-0">Đang tải giờ tích lũy và voucher...</p>}
        {error && <p className="small text-danger mb-0">{getErrorMessage(error, 'Không tải được voucher. Vui lòng thử lại.')}</p>}
        {!loading && !error && data && (
          <>
            <div className="d-flex flex-wrap justify-content-between gap-2 small mb-2">
              <strong>Đã tích lũy: {Number(data.totalHours)} giờ</strong>
              <span>Còn {Number(remaining.toFixed(2))} giờ để nhận voucher tiếp theo</span>
            </div>
            <ProgressBar now={progress} aria-label="Tiến độ tích lũy giờ chơi" className="mb-3" style={{ height: 9 }} />
            {data.vouchers.length === 0 ? <p className="small text-muted mb-0">Bạn chưa có voucher. Các đơn đang chờ thanh toán hoặc chưa đến giờ kết thúc chưa được cộng giờ.</p> : (
              <Table responsive size="sm" className="small mb-0 align-middle">
                <thead><tr><th>Mã voucher</th><th>Ưu đãi</th><th>Hết hạn</th><th>Trạng thái</th></tr></thead>
                <tbody>{data.vouchers.map(voucher => (
                  <tr key={voucher.code}>
                    <td style={{ maxWidth: 230 }}><code className="text-break">{voucher.code}</code></td>
                    <td>{voucher.discountPercent}%, tối đa {formatCurrency(voucher.maxDiscount)}</td>
                    <td>{formatDateTime(voucher.expiresAt)}</td>
                    <td><Badge bg={LABELS[voucher.status]?.[1] || 'secondary'} text={voucher.status === 'EXPIRED' || voucher.status === 'RESERVED' ? 'dark' : 'white'}>
                      {LABELS[voucher.status]?.[0] || voucher.status}{voucher.status === 'RESERVED' ? ` #${voucher.bookingId}` : ''}
                    </Badge></td>
                  </tr>
                ))}</tbody>
              </Table>
            )}
          </>
        )}
      </Card.Body>
    </Card>
  )
}
