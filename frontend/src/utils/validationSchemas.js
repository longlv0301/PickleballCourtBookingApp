import * as Yup from 'yup'
import {
  CLOSING_HOUR,
  COURT_STATUS,
  FACILITY_STATUS,
  MAX_BOOKING_HOURS,
  MAX_DATE_RANGE_DAYS,
  MIN_BOOKING_HOURS,
  OPENING_HOUR,
  ROLES,
} from './constants.js'
import { getTodayApiDate, parseApiDate, toApiDate } from './formatDate.js'

const PHONE_REGEX = /^\d{9,11}$/
const HOUR_ONLY_REGEX = /^([01]\d|2[0-3]):00$/

const parseHour = (timeStr) => {
  if (!timeStr || !HOUR_ONLY_REGEX.test(timeStr)) return null
  return Number(timeStr.slice(0, 2))
}

const optionalPhoneField = Yup.string()
  .trim()
  .nullable()
  .test('phone-format', 'Số điện thoại chỉ gồm 9 đến 11 chữ số', (value) => {
    if (!value) return true
    return PHONE_REGEX.test(value)
  })

const optionalImageUrlField = Yup.string()
  .trim()
  .nullable()
  .max(255, 'Đường dẫn ảnh tối đa 255 ký tự')
  .test('url-format', 'Đường dẫn ảnh không đúng định dạng URL', (value) => {
    if (!value) return true
    try {
      const parsed = new URL(value)
      return parsed.protocol === 'http:' || parsed.protocol === 'https:'
    } catch {
      return false
    }
  })

export const loginSchema = Yup.object({
  email: Yup.string()
    .trim()
    .email('Email không đúng định dạng')
    .required('Vui lòng nhập email'),
  password: Yup.string()
    .min(6, 'Mật khẩu tối thiểu 6 ký tự')
    .max(100, 'Mật khẩu tối đa 100 ký tự')
    .required('Vui lòng nhập mật khẩu'),
})

export const registerSchema = Yup.object({
  fullName: Yup.string()
    .trim()
    .max(100, 'Họ tên tối đa 100 ký tự')
    .required('Vui lòng nhập họ tên'),
  email: Yup.string()
    .trim()
    .email('Email không đúng định dạng')
    .max(150, 'Email tối đa 150 ký tự')
    .required('Vui lòng nhập email'),
  phone: optionalPhoneField,
  password: Yup.string()
    .min(6, 'Mật khẩu tối thiểu 6 ký tự')
    .max(100, 'Mật khẩu tối đa 100 ký tự')
    .required('Vui lòng nhập mật khẩu'),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref('password')], 'Mật khẩu xác nhận không khớp')
    .required('Vui lòng xác nhận mật khẩu'),
})

export const profileSchema = Yup.object({
  fullName: Yup.string()
    .trim()
    .max(100, 'Họ tên tối đa 100 ký tự')
    .required('Vui lòng nhập họ tên'),
  phone: optionalPhoneField,
})

export const changePasswordSchema = Yup.object({
  oldPassword: Yup.string().required('Vui lòng nhập mật khẩu hiện tại'),
  newPassword: Yup.string()
    .min(6, 'Mật khẩu mới tối thiểu 6 ký tự')
    .max(100, 'Mật khẩu mới tối đa 100 ký tự')
    .required('Vui lòng nhập mật khẩu mới'),
  confirmNewPassword: Yup.string()
    .oneOf([Yup.ref('newPassword')], 'Mật khẩu xác nhận không khớp')
    .required('Vui lòng xác nhận mật khẩu mới'),
})

export function createBookingSchema(openHour = OPENING_HOUR, closeHour = CLOSING_HOUR) {
  const safeOpen = Number.isInteger(openHour) && openHour >= 0 && openHour <= 23 ? openHour : OPENING_HOUR
  const safeClose =
    Number.isInteger(closeHour) && closeHour > safeOpen && closeHour <= 24 ? closeHour : CLOSING_HOUR

  return Yup.object({
    bookingDate: Yup.mixed()
      .required('Vui lòng chọn ngày đặt sân')
      .test('not-past', 'Ngày đặt không được ở quá khứ', (value) => {
        const apiDate = toApiDate(value)
        if (!apiDate) return false
        return apiDate >= getTodayApiDate()
      }),
    startTime: Yup.string()
      .required('Vui lòng chọn giờ bắt đầu')
      .test(
        'valid-start-hour',
        `Giờ bắt đầu phải tròn giờ trong khung ${String(safeOpen).padStart(2, '0')}:00 - ${String(safeClose - 1).padStart(2, '0')}:00`,
        (value) => {
          const hour = parseHour(value)
          return hour !== null && hour >= safeOpen && hour < safeClose
        },
      ),
    endTime: Yup.string()
      .required('Vui lòng chọn giờ kết thúc')
      .test(
        'valid-end-hour',
        `Giờ kết thúc phải tròn giờ trong khung ${String(safeOpen + 1).padStart(2, '0')}:00 - ${String(safeClose).padStart(2, '0')}:00`,
        (value) => {
          const hour = parseHour(value)
          return hour !== null && hour > safeOpen && hour <= safeClose
        },
      )
      .test('after-start', 'Giờ kết thúc phải sau giờ bắt đầu', function (value) {
        const startHour = parseHour(this.parent.startTime)
        const endHour = parseHour(value)
        if (startHour === null || endHour === null) return true
        return endHour > startHour
      })
      .test(
        'duration-limit',
        `Thời lượng mỗi lượt đặt từ ${MIN_BOOKING_HOURS} đến ${MAX_BOOKING_HOURS} giờ`,
        function (value) {
          const startHour = parseHour(this.parent.startTime)
          const endHour = parseHour(value)
          if (startHour === null || endHour === null || endHour <= startHour) return true
          const duration = endHour - startHour
          return duration >= MIN_BOOKING_HOURS && duration <= MAX_BOOKING_HOURS
        },
      ),
    note: Yup.string().trim().nullable().max(255, 'Ghi chú tối đa 255 ký tự'),
  })
}

export const bookingSchema = createBookingSchema()

export const facilitySchema = Yup.object({
  name: Yup.string()
    .trim()
    .max(150, 'Tên cơ sở tối đa 150 ký tự')
    .required('Vui lòng nhập tên cơ sở'),
  address: Yup.string()
    .trim()
    .max(255, 'Địa chỉ tối đa 255 ký tự')
    .required('Vui lòng nhập địa chỉ'),
  district: Yup.string()
    .trim()
    .max(100, 'Quận/huyện tối đa 100 ký tự')
    .required('Vui lòng nhập hoặc chọn quận/huyện'),
  city: Yup.string()
    .trim()
    .max(100, 'Tỉnh/thành phố tối đa 100 ký tự')
    .required('Vui lòng nhập tỉnh/thành phố'),
  phone: optionalPhoneField,
  openTime: Yup.string().trim().required('Vui lòng chọn giờ mở cửa'),
  closeTime: Yup.string()
    .trim()
    .required('Vui lòng chọn giờ đóng cửa')
    .test('after-open-time', 'Giờ đóng cửa phải sau giờ mở cửa', function (value) {
      const openTime = this.parent.openTime
      if (!openTime || !value) return true
      return value > openTime
    }),
  description: Yup.string().trim().nullable(),
  imageUrl: optionalImageUrlField,
  status: Yup.string()
    .oneOf([FACILITY_STATUS.ACTIVE, FACILITY_STATUS.INACTIVE], 'Trạng thái cơ sở không hợp lệ')
    .required('Vui lòng chọn trạng thái'),
})

export const courtSchema = Yup.object({
  facilityId: Yup.mixed().required('Vui lòng chọn cơ sở'),
  courtTypeId: Yup.mixed().required('Vui lòng chọn loại sân'),
  name: Yup.string()
    .trim()
    .max(100, 'Tên sân tối đa 100 ký tự')
    .required('Vui lòng nhập tên sân'),
  surface: Yup.string().trim().nullable().max(50, 'Mặt sân tối đa 50 ký tự'),
  description: Yup.string().trim().nullable(),
  pricePerHour: Yup.number()
    .typeError('Giá theo giờ phải là số hợp lệ')
    .min(1000, 'Giá theo giờ tối thiểu là 1.000 VNĐ')
    .required('Vui lòng nhập giá theo giờ'),
  imageUrl: optionalImageUrlField,
  status: Yup.string()
    .oneOf(
      [COURT_STATUS.ACTIVE, COURT_STATUS.MAINTENANCE, COURT_STATUS.INACTIVE],
      'Trạng thái sân không hợp lệ',
    )
    .required('Vui lòng chọn trạng thái'),
})

export const adminCreateUserSchema = Yup.object({
  fullName: Yup.string()
    .trim()
    .max(100, 'Họ tên tối đa 100 ký tự')
    .required('Vui lòng nhập họ tên'),
  email: Yup.string()
    .trim()
    .email('Email không đúng định dạng')
    .max(150, 'Email tối đa 150 ký tự')
    .required('Vui lòng nhập email'),
  phone: optionalPhoneField,
  password: Yup.string()
    .min(6, 'Mật khẩu tối thiểu 6 ký tự')
    .max(100, 'Mật khẩu tối đa 100 ký tự')
    .required('Vui lòng nhập mật khẩu khởi tạo'),
  role: Yup.string()
    .oneOf([ROLES.USER, ROLES.OWNER], 'Chỉ hỗ trợ tạo tài khoản USER hoặc OWNER')
    .required('Vui lòng chọn vai trò'),
})

export const dateRangeSchema = Yup.object({
  fromDate: Yup.mixed().nullable(),
  toDate: Yup.mixed()
    .nullable()
    .test('range-order', 'Ngày bắt đầu không được sau ngày kết thúc', function (value) {
      const from = parseApiDate(this.parent.fromDate)
      const to = parseApiDate(value)
      if (!from || !to) return true
      return from.getTime() <= to.getTime()
    })
    .test('range-max', `Khoảng thời gian tối đa ${MAX_DATE_RANGE_DAYS} ngày`, function (value) {
      const from = parseApiDate(this.parent.fromDate)
      const to = parseApiDate(value)
      if (!from || !to) return true
      const diffDays = Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24))
      return diffDays <= MAX_DATE_RANGE_DAYS
    }),
})
