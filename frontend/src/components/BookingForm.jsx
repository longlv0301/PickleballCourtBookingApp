import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Col, Form, Row, Spinner } from 'react-bootstrap'
import DatePicker from 'react-datepicker'
import { useFormik } from 'formik'
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  History,
  Info,
  LogIn,
  PlusCircle,
  RefreshCw,
  Send,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import bookingApi from '../api/bookingApi.js'
import courtApi from '../api/courtApi.js'
import CountdownTimer from './CountdownTimer.jsx'
import ErrorMessage from './ErrorMessage.jsx'
import Loading from './Loading.jsx'
import BookingPriceBreakdown from './BookingPriceBreakdown.jsx'
import { getLoyaltyAccount, getDiscountQuote } from '../api/discountApi.js'
import { useAuth } from '../hooks/useAuth.js'
import { useFetch } from '../hooks/useFetch.js'
import {
  BOOKING_STATUS,
  CLOSING_HOUR,
  COURT_STATUS,
  ERROR_CODES,
  FACILITY_STATUS,
  MAX_BOOKING_HOURS,
  MIN_BOOKING_HOURS,
  OPENING_HOUR,
  PAYMENT_HOLD_MINUTES,
} from '../utils/constants.js'
import { extractApiError, getErrorMessage, mapApiErrorsToFormik } from '../utils/errorHelper.js'
import { formatCurrency } from '../utils/formatCurrency.js'
import {
  formatDate,
  formatTime,
  formatTimeRange,
  getTodayApiDate,
  isBookingPastStart,
  parseApiDate,
  toApiDate,
} from '../utils/formatDate.js'
import { createBookingSchema } from '../utils/validationSchemas.js'

const SLOT_STATE = {
  AVAILABLE: 'AVAILABLE',
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  PAST: 'PAST',
}

const formatHour = (hour) => `${String(hour).padStart(2, '0')}:00`

const parseHour = (timeStr) => {
  if (!timeStr) return null
  const match = String(timeStr).match(/^(\d{2}):00/)
  return match ? Number(match[1]) : null
}

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return null
  const match = String(timeStr).match(/^(\d{2}):(\d{2})/)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

function resolveFacilityHours(facility) {
  const openMins = parseTimeToMinutes(facility?.openTime)
  const closeMins = parseTimeToMinutes(facility?.closeTime)
  const openHour = openMins !== null ? Math.ceil(openMins / 60) : OPENING_HOUR
  const closeHour = closeMins !== null ? Math.floor(closeMins / 60) : CLOSING_HOUR
  if (closeHour <= openHour) {
    return { openHour: OPENING_HOUR, closeHour: CLOSING_HOUR }
  }
  return { openHour, closeHour }
}

function buildHourlySlots(
  bookingDate,
  availabilitySlots = [],
  now = new Date(),
  openHour = OPENING_HOUR,
  closeHour = CLOSING_HOUR,
) {
  const normalizedSlots = Array.isArray(availabilitySlots)
    ? availabilitySlots
        .map((slot) => ({
          startHour: parseHour(formatTime(slot?.startTime)),
          endHour: parseHour(formatTime(slot?.endTime)),
          status: slot?.status,
        }))
        .filter((slot) => slot.startHour !== null && slot.endHour !== null)
    : []

  const hoursList = Array.from(
    { length: Math.max(0, closeHour - openHour) },
    (_, index) => openHour + index,
  )

  return hoursList.map((hour) => {
    const startTime = formatHour(hour)
    const endTime = formatHour(hour + 1)

    const overlapping = normalizedSlots.filter(
      (slot) => slot.startHour < hour + 1 && slot.endHour > hour,
    )

    const hasApproved = overlapping.some((slot) => slot.status === BOOKING_STATUS.APPROVED)
    const hasPending = overlapping.some((slot) => slot.status === BOOKING_STATUS.PENDING)
    const isPast = bookingDate ? isBookingPastStart(bookingDate, startTime, now) : false

    let state = SLOT_STATE.AVAILABLE
    if (isPast) {
      state = SLOT_STATE.PAST
    } else if (hasApproved) {
      state = SLOT_STATE.APPROVED
    } else if (hasPending) {
      state = SLOT_STATE.PENDING
    }

    return {
      hour,
      startTime,
      endTime,
      state,
      hasApproved,
      hasPending,
      isPast,
    }
  })
}

export function BookingForm({ court, onCourtStatusChanged }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, user } = useAuth()
  const [submitError, setSubmitError] = useState('')
  const [nowTimestamp, setNowTimestamp] = useState(() => Date.now())
  const [createdBooking, setCreatedBooking] = useState(null)
  const [createdBookingExpired, setCreatedBookingExpired] = useState(false)
  const [paying, setPaying] = useState(false)
  const [payError, setPayError] = useState('')

  const courtId = court?.id
  const pricePerHour = court?.pricePerHour ?? 0
  const isMaintenance = court?.status === COURT_STATUS.MAINTENANCE
  const isCourtInactive = court?.status === COURT_STATUS.INACTIVE
  const isFacilityInactive = court?.facility?.status === FACILITY_STATUS.INACTIVE
  const isNotBookable = isMaintenance || isCourtInactive || isFacilityInactive
  const { openHour, closeHour } = useMemo(
    () => resolveFacilityHours(court?.facility),
    [court?.facility],
  )
  const dynamicBookingSchema = useMemo(
    () => createBookingSchema(openHour, closeHour),
    [openHour, closeHour],
  )

  const todayApiDate = getTodayApiDate()
  const minSelectableDate = useMemo(() => parseApiDate(todayApiDate), [todayApiDate])

  // Khôi phục ngày/giờ/ghi chú nếu Guest vừa đăng nhập và quay lại từ /login ([FE-020])
  const [restoredDraft] = useState(() => {
    const draft = location.state?.bookingDraft
    if (!draft || typeof draft !== 'object') return null
    if (draft.courtId && courtId && String(draft.courtId) !== String(courtId)) return null

    const draftApiDate = toApiDate(draft.bookingDate)
    const validDate = draftApiDate && draftApiDate >= todayApiDate ? draftApiDate : todayApiDate

    return {
      bookingDate: validDate,
      startTime: typeof draft.startTime === 'string' ? draft.startTime : '',
      endTime: typeof draft.endTime === 'string' ? draft.endTime : '',
      note: typeof draft.note === 'string' ? draft.note.slice(0, 255) : '',
    }
  })

  const [showRestoredNotice, setShowRestoredNotice] = useState(() =>
    Boolean(restoredDraft && (restoredDraft.startTime || restoredDraft.endTime || restoredDraft.note)),
  )

  // Xóa bookingDraft khỏi history state sau khi đã khôi phục vào form để tránh lặp khi F5
  useEffect(() => {
    if (!location.state?.bookingDraft) return
    const nextState = { ...location.state }
    delete nextState.bookingDraft
    const hasRemainingState = Object.keys(nextState).length > 0
    navigate(`${location.pathname}${location.search || ''}${location.hash || ''}`, {
      replace: true,
      state: hasRemainingState ? nextState : null,
    })
  }, [location.hash, location.pathname, location.search, location.state, navigate])

  // Cập nhật mốc thời gian hiện tại mỗi phút để tự khóa khung giờ đã qua của hôm nay
  useEffect(() => {
    const interval = setInterval(() => {
      setNowTimestamp(Date.now())
    }, 60 * 1000)
    return () => clearInterval(interval)
  }, [])

  const formik = useFormik({
    initialValues: {
      bookingDate: restoredDraft?.bookingDate || todayApiDate,
      startTime: restoredDraft?.startTime || '',
      endTime: restoredDraft?.endTime || '',
      note: restoredDraft?.note || '',
      voucherCode: '',
    },
    validationSchema: dynamicBookingSchema,
    onSubmit: async (values, { setFieldError, setFieldValue, setFieldTouched }) => {
      setSubmitError('')

      if (isNotBookable) {
        setSubmitError('Sân hiện đang bảo trì hoặc cơ sở đã ngừng hoạt động.')
        return
      }

      if (!isAuthenticated) {
        setSubmitError('Vui lòng đăng nhập để gửi yêu cầu đặt sân.')
        return
      }

      const startHour = parseHour(values.startTime)
      const endHour = parseHour(values.endTime)

      if (isBookingPastStart(values.bookingDate, values.startTime)) {
        setFieldError('startTime', 'Giờ bắt đầu phải ở tương lai')
        return
      }

      if (startHour !== null && endHour !== null) {
        const currentSlots = buildHourlySlots(
          values.bookingDate,
          availabilityData?.slots,
          new Date(),
          openHour,
          closeHour,
        )
        const hasBlockedHour = currentSlots.some(
          (slot) =>
            slot.hour >= startHour &&
            slot.hour < endHour &&
            slot.state !== SLOT_STATE.AVAILABLE,
        )
        if (hasBlockedHour) {
          setSubmitError('Khung giờ bạn chọn có khoảng thời gian không còn trống. Vui lòng chọn lại.')
          return
        }
      }

      try {
        const created = await bookingApi.createBooking({
          courtId,
          bookingDate: values.bookingDate,
          startTime: values.startTime,
          endTime: values.endTime,
          note: values.note,
          voucherCode: values.voucherCode || null,
        })

        setCreatedBooking(created)
        setCreatedBookingExpired(false)
        setPayError('')
        setFieldValue('startTime', '')
        setFieldValue('endTime', '')
        setFieldValue('note', '')
        setFieldValue('voucherCode', '')
        setFieldTouched('startTime', false)
        setFieldTouched('endTime', false)
        refetchAvailability()
        refetchLoyalty()

        toast.success(
          created?.expiresAt
            ? `Đặt sân thành công! Vui lòng thanh toán trong vòng ${PAYMENT_HOLD_MINUTES} phút để hệ thống xác nhận.`
            : 'Đặt sân thành công! Đơn của bạn đang ở trạng thái chờ thanh toán/xác nhận.',
        )
      } catch (error) {
        const { status, code } = extractApiError(error)

        if (
          status === 409 ||
          code === ERROR_CODES.BOOKING_OVERLAP ||
          code === ERROR_CODES.COURT_NOT_BOOKABLE
        ) {
          const message = getErrorMessage(error, 'Không thể đặt khung giờ này. Vui lòng thử lại.')
          setSubmitError(message)
          toast.error(message)
          refetchAvailability()

          if (code === ERROR_CODES.COURT_NOT_BOOKABLE && typeof onCourtStatusChanged === 'function') {
            onCourtStatusChanged()
          }
          return
        }

        const mapped = mapApiErrorsToFormik(error, setFieldError)
        if (!mapped) {
          const message = getErrorMessage(error, 'Đặt sân thất bại. Vui lòng thử lại.')
          setSubmitError(message)
        }
      }
    },
  })

  const selectedBookingDate = formik.values.bookingDate

  const {
    data: availabilityData,
    loading: availabilityLoading,
    error: availabilityError,
    refetch: refetchAvailability,
  } = useFetch(
    ({ signal }) => courtApi.getCourtAvailability(courtId, selectedBookingDate, { signal }),
    [courtId, selectedBookingDate],
    { enabled: Boolean(courtId && selectedBookingDate) },
  )

  const availabilitySlots = availabilityData?.slots

  const hourlySlots = useMemo(
    () => buildHourlySlots(selectedBookingDate, availabilitySlots, new Date(nowTimestamp), openHour, closeHour),
    [availabilitySlots, selectedBookingDate, nowTimestamp, openHour, closeHour],
  )

  const slotByHour = useMemo(() => {
    const map = new Map()
    hourlySlots.forEach((slot) => map.set(slot.hour, slot))
    return map
  }, [hourlySlots])

  const availableStartHours = useMemo(
    () => hourlySlots.filter((slot) => slot.state === SLOT_STATE.AVAILABLE),
    [hourlySlots],
  )

  const selectedStartHour = parseHour(formik.values.startTime)
  const selectedEndHour = parseHour(formik.values.endTime)

  // Thời lượng dài vẫn phải nằm trong giờ hoạt động và không đi qua slot đã đặt.
  const endTimeOptions = useMemo(() => {
    if (selectedStartHour === null) return []

    const options = []
    for (let duration = MIN_BOOKING_HOURS; duration <= MAX_BOOKING_HOURS; duration += 1) {
      const candidateEndHour = selectedStartHour + duration
      if (candidateEndHour > closeHour) break

      const block = slotByHour.get(candidateEndHour - 1)
      if (!block || block.state !== SLOT_STATE.AVAILABLE) {
        break
      }

      options.push({
        hour: candidateEndHour,
        value: formatHour(candidateEndHour),
        duration,
      })
    }

    return options
  }, [selectedStartHour, slotByHour, closeHour])

  const selectedDuration =
    selectedStartHour !== null &&
    selectedEndHour !== null &&
    selectedEndHour > selectedStartHour &&
    selectedEndHour - selectedStartHour >= MIN_BOOKING_HOURS &&
    selectedEndHour - selectedStartHour <= MAX_BOOKING_HOURS
      ? selectedEndHour - selectedStartHour
      : 0

  const estimatedOriginal = selectedDuration > 0 && pricePerHour > 0 ? selectedDuration * pricePerHour : 0
  const estimatedBulk = selectedDuration > 5 ? Math.min(50000, Math.round(estimatedOriginal * 0.1)) : 0
  const quoteKey = JSON.stringify([courtId, selectedBookingDate, formik.values.startTime, formik.values.endTime, formik.values.voucherCode])
  const { data: loyaltyData, loading: loyaltyLoading, error: loyaltyError, refetch: refetchLoyalty } = useFetch(
    async ({ signal }) => ({ ...await getLoyaltyAccount({ signal }), accountUserId: user?.id }),
    [user?.id], { enabled: isAuthenticated },
  )
  const availableVouchers = loyaltyData?.accountUserId === user?.id
    ? (loyaltyData?.vouchers || []).filter(voucher => voucher.status === 'AVAILABLE') : []
  const { data: quoteData, loading: quoteLoading, error: quoteError, refetch: refetchQuote } = useFetch(
    async ({ signal }) => ({ ...await getDiscountQuote({ courtId, bookingDate: selectedBookingDate,
      startTime: formik.values.startTime, endTime: formik.values.endTime,
      voucherCode: formik.values.voucherCode || null }, { signal }), selectionKey: quoteKey }),
    [quoteKey, isAuthenticated], { enabled: isAuthenticated && selectedDuration > 0 && !createdBooking && !isNotBookable },
  )
  const currentQuote = quoteData?.selectionKey === quoteKey ? quoteData : null
  const displayedQuote = currentQuote || { originalPrice: estimatedOriginal, bulkDiscount: estimatedBulk,
    voucherDiscount: 0, totalPrice: estimatedOriginal - estimatedBulk }
  const estimatedTotal = displayedQuote.totalPrice

  const handleDateChange = (date) => {
    if (!date) return
    const nextApiDate = toApiDate(date)
    setSubmitError('')
    formik.setFieldValue('bookingDate', nextApiDate)
    formik.setFieldValue('startTime', '')
    formik.setFieldValue('endTime', '')
    formik.setFieldTouched('startTime', false)
    formik.setFieldTouched('endTime', false)
  }

  const handleStartTimeChange = (event) => {
    const nextStart = event.target.value
    setSubmitError('')
    formik.setFieldValue('startTime', nextStart)

    const nextStartHour = parseHour(nextStart)
    if (nextStartHour === null) {
      formik.setFieldValue('endTime', '')
      return
    }

    const currentEndHour = parseHour(formik.values.endTime)
    let maxValidEnd = nextStartHour
    for (let h = nextStartHour; h < Math.min(nextStartHour + MAX_BOOKING_HOURS, closeHour); h += 1) {
      const block = slotByHour.get(h)
      if (!block || block.state !== SLOT_STATE.AVAILABLE) break
      maxValidEnd = h + 1
    }

    if (
      currentEndHour !== null &&
      currentEndHour > nextStartHour &&
      currentEndHour <= maxValidEnd
    ) {
      return
    }

    formik.setFieldValue('endTime', maxValidEnd > nextStartHour ? formatHour(nextStartHour + 1) : '')
  }

  const handleSlotTileClick = (slot) => {
    if (isNotBookable || formik.isSubmitting || slot.state !== SLOT_STATE.AVAILABLE) return

    setSubmitError('')

    // Mở rộng giờ kết thúc khi ô kế tiếp còn trống và nằm trong thời lượng cho phép.
    if (
      selectedStartHour !== null &&
      slot.hour >= selectedStartHour &&
      slot.hour < selectedStartHour + MAX_BOOKING_HOURS
    ) {
      let allFree = true
      for (let h = selectedStartHour; h <= slot.hour; h += 1) {
        const block = slotByHour.get(h)
        if (!block || block.state !== SLOT_STATE.AVAILABLE) {
          allFree = false
          break
        }
      }

      if (allFree && slot.hour + 1 !== selectedEndHour) {
        formik.setFieldValue('endTime', formatHour(slot.hour + 1))
        formik.setFieldTouched('endTime', true, false)
        return
      }
    }

    // Mặc định chọn ô này làm giờ bắt đầu (1 giờ)
    formik.setFieldValue('startTime', slot.startTime)
    formik.setFieldValue('endTime', slot.endTime)
    formik.setFieldTouched('startTime', true, false)
    formik.setFieldTouched('endTime', true, false)
  }

  const selectedDateObj = useMemo(
    () => parseApiDate(selectedBookingDate),
    [selectedBookingDate],
  )

  const handleFormSubmit = (event) => {
    if (!isAuthenticated) {
      event.preventDefault()
      if (isNotBookable) return

      const currentPath = `${location.pathname}${location.search || ''}${location.hash || ''}`
      navigate('/login', {
        state: {
          from: currentPath,
          bookingDraft: {
            courtId: courtId ? String(courtId) : '',
            bookingDate: formik.values.bookingDate,
            startTime: formik.values.startTime,
            endTime: formik.values.endTime,
            note: formik.values.note,
          },
        },
      })
      return
    }

    formik.handleSubmit(event)
  }

  const handleCreatedBookingExpire = () => {
    setCreatedBookingExpired(true)
    setPayError(`Đơn đặt sân đã quá hạn thanh toán ${PAYMENT_HOLD_MINUTES} phút và đã tự động hết hạn.`)
    refetchAvailability()
  }

  const handlePayNow = async () => {
    if (!createdBooking?.id || paying || createdBookingExpired) return
    setPaying(true)
    setPayError('')
    try {
      const result = await bookingApi.payBooking(createdBooking.id)
      if (result?.paymentUrl) {
        window.location.assign(result.paymentUrl)
        return
      }
      setPayError('Không nhận được liên kết thanh toán từ hệ thống. Vui lòng thử lại.')
    } catch (error) {
      const { code } = extractApiError(error)
      const message = getErrorMessage(error, 'Không thể khởi tạo thanh toán. Vui lòng thử lại.')
      setPayError(message)
      toast.error(message)
      if (code === ERROR_CODES.BOOKING_EXPIRED) {
        setCreatedBookingExpired(true)
        refetchAvailability()
      }
    } finally {
      setPaying(false)
    }
  }

  const handleResetCreatedBooking = () => {
    setCreatedBooking(null)
    setCreatedBookingExpired(false)
    setPayError('')
    refetchAvailability()
  }

  if (createdBooking) {
    return (
      <div className="d-flex flex-column gap-3">
        <Alert
          variant={createdBookingExpired ? 'warning' : 'success'}
          className="mb-0 d-flex align-items-start gap-2"
        >
          {createdBookingExpired ? (
            <AlertCircle size={18} className="flex-shrink-0 mt-1" />
          ) : (
            <CheckCircle2 size={18} className="flex-shrink-0 mt-1" />
          )}
          <div className="small">
            <div className="fw-semibold mb-1">
              {createdBookingExpired
                ? `Đơn #${createdBooking.id} đã hết hạn thanh toán`
                : `Giữ chỗ thành công — Đơn #${createdBooking.id}`}
            </div>
            <div>
              {createdBookingExpired
                ? 'Khung giờ đã được giải phóng. Bạn có thể chọn lại khung giờ khác.'
                : 'Vui lòng hoàn tất thanh toán trước khi hết thời gian giữ chỗ để hệ thống tự động xác nhận sân.'}
            </div>
          </div>
        </Alert>

        <div className="border rounded-3 p-3 bg-light small">
          <div className="d-flex justify-content-between mb-1">
            <span className="text-secondary">Ngày chơi:</span>
            <strong className="text-dark">{formatDate(createdBooking.bookingDate)}</strong>
          </div>
          <div className="d-flex justify-content-between mb-1">
            <span className="text-secondary">Khung giờ:</span>
            <strong className="text-dark">
              {formatTimeRange(createdBooking.startTime, createdBooking.endTime)}
            </strong>
          </div>
          <div className="d-flex justify-content-between mb-2">
            <span className="text-secondary">Tổng thanh toán:</span>
            <strong className="text-primary fs-6">
              {formatCurrency(createdBooking.totalPrice)}
            </strong>
          </div>
          {createdBooking.expiresAt ? (
            <div className="d-flex justify-content-between align-items-center pt-2 border-top">
              <span className="text-secondary">Thời gian còn lại:</span>
              <CountdownTimer
                expiresAt={createdBooking.expiresAt}
                onExpire={handleCreatedBookingExpire}
                expiredText="Đã hết hạn"
              />
            </div>
          ) : (
            <div className="d-flex justify-content-between align-items-center pt-2 border-top">
              <span className="text-secondary">Trạng thái đơn:</span>
              <span className="badge bg-warning text-dark">Chờ thanh toán</span>
            </div>
          )}
        </div>

        <BookingPriceBreakdown booking={createdBooking} showTotal={false} />
        {payError && (
          <Alert variant="danger" className="small py-2 px-3 mb-0">
            {payError}
          </Alert>
        )}

        <div className="d-grid gap-2">
          {!createdBookingExpired && (
            <Button
              type="button"
              variant="success"
              className="py-2 fw-medium d-inline-flex align-items-center justify-content-center gap-2"
              disabled={paying}
              onClick={handlePayNow}
            >
              {paying ? (
                <>
                  <Spinner animation="border" size="sm" role="status" aria-hidden="true" />
                  <span>Đang chuyển đến cổng thanh toán...</span>
                </>
              ) : (
                <>
                  <CreditCard size={16} />
                  <span>Thanh toán qua VNPAY</span>
                </>
              )}
            </Button>
          )}

          <Button
            as={Link}
            to="/my-bookings"
            variant="outline-primary"
            className="d-inline-flex align-items-center justify-content-center gap-2"
          >
            <History size={16} />
            <span>Xem lịch sử đặt sân</span>
          </Button>

          <Button
            type="button"
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center justify-content-center gap-1"
            onClick={handleResetCreatedBooking}
          >
            <PlusCircle size={15} />
            <span>Đặt khung giờ khác</span>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <Form noValidate onSubmit={handleFormSubmit}>
      {isNotBookable && (
        <Alert variant="secondary" className="small mb-3 d-flex align-items-start gap-2">
          <AlertCircle size={17} className="flex-shrink-0 mt-1" />
          <span>
            {isMaintenance
              ? 'Sân đang bảo trì nên tạm khóa chức năng đặt sân.'
              : isCourtInactive
                ? 'Sân đã ngừng hoạt động nên tạm khóa chức năng đặt sân.'
                : 'Cơ sở đang ngừng hoạt động nên tạm khóa chức năng đặt sân.'}
          </span>
        </Alert>
      )}

      {showRestoredNotice && isAuthenticated && !isNotBookable && (
        <Alert
          variant="success"
          dismissible
          onClose={() => setShowRestoredNotice(false)}
          className="small py-2 px-3 mb-3 d-flex align-items-center gap-2"
        >
          <CheckCircle2 size={16} className="flex-shrink-0" />
          <span>Đã khôi phục lựa chọn ngày và khung giờ đặt sân trước đó của bạn.</span>
        </Alert>
      )}

      {submitError && (
        <Alert
          variant="danger"
          dismissible
          onClose={() => setSubmitError('')}
          className="small mb-3"
        >
          {submitError}
        </Alert>
      )}

      {/* 1. Chọn ngày đặt sân */}
      <Form.Group className="mb-3" controlId="booking-date">
        <Form.Label className="fw-medium small d-flex align-items-center gap-1">
          <Calendar size={15} className="text-primary" />
          <span>
            Ngày đặt sân <span className="text-danger">*</span>
          </span>
        </Form.Label>
        <DatePicker
          id="booking-date"
          selected={selectedDateObj}
          onChange={handleDateChange}
          minDate={minSelectableDate}
          dateFormat="dd/MM/yyyy"
          placeholderText="Chọn ngày đặt sân"
          disabled={isNotBookable || formik.isSubmitting}
          className={`form-control ${
            formik.touched.bookingDate && formik.errors.bookingDate ? 'is-invalid' : ''
          }`}
        />
        {formik.touched.bookingDate && formik.errors.bookingDate && (
          <div className="invalid-feedback d-block">{formik.errors.bookingDate}</div>
        )}
      </Form.Group>

      {/* 2. Lịch trống theo ngày (06:00 - 22:00) */}
      <div className="mb-3">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
          <span className="fw-medium small d-flex align-items-center gap-1">
            <Clock size={15} className="text-primary" />
            <span>
              Lịch khung giờ ngày {formatDate(selectedBookingDate)}
            </span>
          </span>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="p-0 text-decoration-none d-inline-flex align-items-center gap-1 small"
            onClick={refetchAvailability}
            disabled={availabilityLoading}
          >
            <RefreshCw size={13} className={availabilityLoading ? 'spin-icon' : ''} />
            <span>Làm mới</span>
          </Button>
        </div>

        {/* Chú thích trạng thái khung giờ */}
        <div className="d-flex flex-wrap gap-2 mb-2 booking-slot-legend">
          <span className="d-inline-flex align-items-center gap-1">
            <span className="booking-legend-dot booking-legend-available" />
            <span>Trống</span>
          </span>
          <span className="d-inline-flex align-items-center gap-1">
            <span className="booking-legend-dot booking-legend-selected" />
            <span>Đang chọn</span>
          </span>
          <span className="d-inline-flex align-items-center gap-1">
            <span className="booking-legend-dot booking-legend-pending" />
            <span>Chờ thanh toán</span>
          </span>
          <span className="d-inline-flex align-items-center gap-1">
            <span className="booking-legend-dot booking-legend-approved" />
            <span>Đã xác nhận</span>
          </span>
          <span className="d-inline-flex align-items-center gap-1">
            <span className="booking-legend-dot booking-legend-past" />
            <span>Đã qua giờ</span>
          </span>
        </div>

        {availabilityLoading ? (
          <div className="border rounded-3 py-3 bg-light">
            <Loading size="sm" text="Đang tải lịch trống..." />
          </div>
        ) : availabilityError ? (
          <ErrorMessage
            error={availabilityError}
            title="Không thể tải lịch trống"
            onRetry={refetchAvailability}
            compact
          />
        ) : (
          <>
            <div className="booking-slot-grid">
              {hourlySlots.map((slot) => {
                const isSelected =
                  selectedStartHour !== null &&
                  selectedEndHour !== null &&
                  slot.hour >= selectedStartHour &&
                  slot.hour < selectedEndHour

                const isDisabled = isNotBookable || slot.state !== SLOT_STATE.AVAILABLE

                let tileClass = 'booking-slot-tile'
                let stateLabel = 'Trống'

                if (slot.state === SLOT_STATE.PAST) {
                  tileClass += ' booking-slot-past'
                  stateLabel = 'Đã qua'
                } else if (slot.state === SLOT_STATE.APPROVED) {
                  tileClass += ' booking-slot-approved'
                  stateLabel = 'Đã xác nhận'
                } else if (slot.state === SLOT_STATE.PENDING) {
                  tileClass += ' booking-slot-pending'
                  stateLabel = 'Chờ thanh toán'
                } else if (isSelected) {
                  tileClass += ' booking-slot-selected'
                  stateLabel = 'Đang chọn'
                } else {
                  tileClass += ' booking-slot-available'
                }

                return (
                  <button
                    key={slot.startTime}
                    type="button"
                    className={tileClass}
                    disabled={isDisabled}
                    onClick={() => handleSlotTileClick(slot)}
                    title={`${slot.startTime} – ${slot.endTime}: ${stateLabel}`}
                  >
                    <span className="booking-slot-time">
                      {slot.startTime}–{slot.endTime}
                    </span>
                    <span className="booking-slot-status">{stateLabel}</span>
                  </button>
                )
              })}
            </div>

            {availableStartHours.length === 0 && (
              <div className="text-muted small mt-2 d-flex align-items-center gap-1">
                <Info size={14} className="flex-shrink-0" />
                <span>Không còn khung giờ trống nào trong ngày này. Hãy chọn ngày khác.</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. Chọn giờ bắt đầu & giờ kết thúc */}
      <Row className="g-2 mb-3">
        <Col sm={6}>
          <Form.Group controlId="booking-startTime">
            <Form.Label className="fw-medium small">
              Giờ bắt đầu <span className="text-danger">*</span>
            </Form.Label>
            <Form.Select
              name="startTime"
              value={formik.values.startTime}
              onChange={handleStartTimeChange}
              onBlur={formik.handleBlur}
              disabled={isNotBookable || formik.isSubmitting || availabilityLoading}
              isInvalid={formik.touched.startTime && Boolean(formik.errors.startTime)}
            >
              <option value="">-- Chọn giờ --</option>
              {hourlySlots.map((slot) => {
                const suffix =
                  slot.state === SLOT_STATE.APPROVED
                    ? ' (Đã xác nhận)'
                    : slot.state === SLOT_STATE.PENDING
                      ? ' (Chờ thanh toán)'
                      : slot.state === SLOT_STATE.PAST
                        ? ' (Đã qua giờ)'
                        : ''
                return (
                  <option
                    key={slot.startTime}
                    value={slot.startTime}
                    disabled={slot.state !== SLOT_STATE.AVAILABLE}
                  >
                    {slot.startTime}
                    {suffix}
                  </option>
                )
              })}
            </Form.Select>
            <Form.Control.Feedback type="invalid">{formik.errors.startTime}</Form.Control.Feedback>
          </Form.Group>
        </Col>

        <Col sm={6}>
          <Form.Group controlId="booking-endTime">
            <Form.Label className="fw-medium small">
              Giờ kết thúc <span className="text-danger">*</span>
            </Form.Label>
            <Form.Select
              name="endTime"
              value={formik.values.endTime}
              onChange={(event) => {
                setSubmitError('')
                formik.handleChange(event)
              }}
              onBlur={formik.handleBlur}
              disabled={
                isNotBookable ||
                formik.isSubmitting ||
                availabilityLoading ||
                !formik.values.startTime
              }
              isInvalid={formik.touched.endTime && Boolean(formik.errors.endTime)}
            >
              <option value="">-- Chọn giờ --</option>
              {endTimeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value} ({opt.duration} giờ)
                </option>
              ))}
            </Form.Select>
            <Form.Control.Feedback type="invalid">{formik.errors.endTime}</Form.Control.Feedback>
          </Form.Group>
        </Col>
      </Row>

      {/* 4. Ghi chú */}
      <Form.Group className="mb-3" controlId="booking-note">
        <div className="d-flex justify-content-between align-items-center">
          <Form.Label className="fw-medium small mb-1">Ghi chú (tùy chọn)</Form.Label>
          <span className="text-muted" style={{ fontSize: '0.75rem' }}>
            {formik.values.note.length}/255
          </span>
        </div>
        <Form.Control
          as="textarea"
          rows={2}
          name="note"
          maxLength={255}
          placeholder="Ví dụ: Mang vợt riêng, cần mượn thêm bóng..."
          value={formik.values.note}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          disabled={isNotBookable || formik.isSubmitting}
          isInvalid={formik.touched.note && Boolean(formik.errors.note)}
        />
        <Form.Control.Feedback type="invalid">{formik.errors.note}</Form.Control.Feedback>
      </Form.Group>

      {isAuthenticated && (
        <Form.Group className="mb-3" controlId="booking-voucher">
          <Form.Label className="fw-medium small">Voucher tích lũy</Form.Label>
          <Form.Select name="voucherCode" value={formik.values.voucherCode} onChange={formik.handleChange}
            disabled={loyaltyLoading || isNotBookable || formik.isSubmitting}>
            <option value="">Không dùng voucher</option>
            {availableVouchers.map(voucher => <option key={voucher.code} value={voucher.code}>
              {voucher.code} — giảm {voucher.discountPercent}%, tối đa {formatCurrency(voucher.maxDiscount)}
            </option>)}
          </Form.Select>
          <Form.Text>Cứ 20 giờ đã thanh toán và chơi xong nhận 1 voucher. Xem tiến độ và hạn dùng trong Hồ sơ.</Form.Text>
          {loyaltyError && <div className="small text-danger mt-1">Không tải được voucher. <Button variant="link" size="sm" onClick={refetchLoyalty}>Thử lại</Button></div>}
        </Form.Group>
      )}

      {/* 5. Giá sau ưu đãi được backend kiểm tra lại khi tạo booking. */}
      <div className="bg-primary-subtle bg-opacity-50 border border-primary-subtle rounded-3 p-3 mb-3">
        <div className="d-flex justify-content-between align-items-center mb-1">
          <span className="small text-secondary">Thời lượng:</span>
          <span className="fw-semibold small text-dark">
            {selectedDuration > 0 ? `${selectedDuration} giờ` : 'Chưa chọn'}
          </span>
        </div>
        <div className="d-flex justify-content-between align-items-center">
          <span className="fw-medium text-dark">Tổng tiền ước tính:</span>
          <span className="fs-5 fw-bold text-primary">
            {estimatedTotal > 0 ? formatCurrency(estimatedTotal) : '0 ₫'}
          </span>
        </div>
        <div className="text-muted mt-1" style={{ fontSize: '0.75rem' }}>
          Đặt trên 5 giờ giảm 10%, tối đa 50.000đ. Voucher được tính trên giá sau ưu đãi này.
        </div>
        {selectedDuration > 0 && <div className="border-top mt-2 pt-2"><BookingPriceBreakdown booking={displayedQuote} showTotal={false} /></div>}
        {isAuthenticated && selectedDuration > 0 && quoteLoading && <div className="small mt-2">Đang tính ưu đãi...</div>}
        {isAuthenticated && selectedDuration > 0 && quoteError && (
          <div className="small text-danger mt-2">
            {getErrorMessage(quoteError, 'Không tính được ưu đãi. Vui lòng chọn lại voucher hoặc khung giờ.')}
            <Button
              variant="link"
              size="sm"
              className="p-0 ms-1 align-baseline"
              onClick={refetchQuote}
            >
              Thử lại
            </Button>
          </div>
        )}
      </div>

      {/* Lưu ý cho Guest */}
      {!isAuthenticated && !isNotBookable && (
        <Alert variant="info" className="small py-2 px-3 mb-3 d-flex align-items-start gap-2">
          <Info size={16} className="flex-shrink-0 mt-1" />
          <span>
            Bạn cần đăng nhập để hoàn tất đặt sân. Ngày, giờ và ghi chú đã chọn sẽ được giữ lại sau
            khi đăng nhập.
          </span>
        </Alert>
      )}

      {/* Nút gửi */}
      <Button
        type="submit"
        variant="primary"
        className="w-100 py-2 fw-medium d-inline-flex align-items-center justify-content-center gap-2"
        disabled={isNotBookable || formik.isSubmitting || availabilityLoading || (isAuthenticated && selectedDuration > 0 && (quoteLoading || Boolean(quoteError) || !currentQuote))}
      >
        {formik.isSubmitting ? (
          <>
            <Spinner animation="border" size="sm" role="status" aria-hidden="true" />
            <span>Đang gửi yêu cầu...</span>
          </>
        ) : !isAuthenticated ? (
          <>
            <LogIn size={16} />
            <span>Đăng nhập để đặt sân</span>
          </>
        ) : (
          <>
            <Send size={16} />
            <span>Đặt sân ngay</span>
          </>
        )}
      </Button>
    </Form>
  )
}

export default BookingForm
