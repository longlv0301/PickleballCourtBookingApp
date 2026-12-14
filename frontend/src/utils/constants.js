export const ROLES = {
  USER: 'USER',
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
}

export const ROLE_LABELS = {
  [ROLES.USER]: 'Người chơi',
  [ROLES.OWNER]: 'Chủ sân',
  [ROLES.ADMIN]: 'Quản trị viên',
}

export const ROLE_DEFAULT_ROUTE = {
  [ROLES.USER]: '/',
  [ROLES.OWNER]: '/owner/bookings',
  [ROLES.ADMIN]: '/admin/users',
}

export const BOOKING_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
  COMPLETED: 'COMPLETED', // Trạng thái hiển thị phía FE cho APPROVED đã qua giờ (BR-17)
}

export const BOOKING_STATUS_CONFIG = {
  [BOOKING_STATUS.PENDING]: {
    label: 'Chờ thanh toán',
    bg: 'warning',
    text: 'dark',
  },
  [BOOKING_STATUS.APPROVED]: {
    label: 'Đã xác nhận',
    bg: 'success',
    text: 'white',
  },
  [BOOKING_STATUS.CANCELLED]: {
    label: 'Đã hủy',
    bg: 'secondary',
    text: 'white',
  },
  [BOOKING_STATUS.EXPIRED]: {
    label: 'Hết hạn',
    bg: 'light',
    text: 'secondary',
    className: 'border',
  },
  [BOOKING_STATUS.COMPLETED]: {
    label: 'Đã hoàn thành',
    bg: 'info',
    text: 'dark',
  },
}

export const COURT_STATUS = {
  ACTIVE: 'ACTIVE',
  MAINTENANCE: 'MAINTENANCE',
  INACTIVE: 'INACTIVE',
}

export const COURT_STATUS_CONFIG = {
  [COURT_STATUS.ACTIVE]: {
    label: 'Đang hoạt động',
    bg: 'success',
    text: 'white',
  },
  [COURT_STATUS.MAINTENANCE]: {
    label: 'Đang bảo trì',
    bg: 'warning',
    text: 'dark',
  },
  [COURT_STATUS.INACTIVE]: {
    label: 'Ngừng hoạt động',
    bg: 'secondary',
    text: 'white',
  },
}

export const FACILITY_STATUS = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
}

export const FACILITY_STATUS_CONFIG = {
  [FACILITY_STATUS.ACTIVE]: {
    label: 'Đang hoạt động',
    bg: 'success',
    text: 'white',
  },
  [FACILITY_STATUS.INACTIVE]: {
    label: 'Ngừng hoạt động',
    bg: 'secondary',
    text: 'white',
  },
}

export const USER_STATUS = {
  ACTIVE: 'ACTIVE',
  LOCKED: 'LOCKED',
}

export const USER_STATUS_CONFIG = {
  [USER_STATUS.ACTIVE]: {
    label: 'Hoạt động',
    bg: 'success',
    text: 'white',
  },
  [USER_STATUS.LOCKED]: {
    label: 'Đã khóa',
    bg: 'danger',
    text: 'white',
  },
}

export const OPENING_HOUR = 6
export const CLOSING_HOUR = 22
export const MIN_BOOKING_HOURS = 1
export const MAX_BOOKING_HOURS = CLOSING_HOUR - OPENING_HOUR
export const MAX_PENDING_BOOKINGS = 2
export const PAYMENT_HOLD_MINUTES = 10
export const MAX_DATE_RANGE_DAYS = 366

export const TIME_SLOTS = Array.from(
  { length: CLOSING_HOUR - OPENING_HOUR + 1 },
  (_, index) => `${String(OPENING_HOUR + index).padStart(2, '0')}:00`,
)

export const DEFAULT_PAGE_SIZE = 9
export const DEFAULT_TABLE_PAGE_SIZE = 10
export const MAX_PAGE_SIZE = 50

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'accessToken',
  USER: 'user',
}

export const ERROR_CODES = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  BAD_CREDENTIALS: 'BAD_CREDENTIALS',
  TOKEN_INVALID: 'TOKEN_INVALID',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  ROLE_FORBIDDEN: 'ROLE_FORBIDDEN',
  NOT_OWNER: 'NOT_OWNER',
  NOT_FOUND: 'NOT_FOUND',
  EMAIL_EXISTS: 'EMAIL_EXISTS',
  BOOKING_OVERLAP: 'BOOKING_OVERLAP',
  BOOKING_EXPIRED: 'BOOKING_EXPIRED',
  COURT_NOT_BOOKABLE: 'COURT_NOT_BOOKABLE',
  TOO_MANY_PENDING: 'TOO_MANY_PENDING',
  INVALID_BOOKING_STATE: 'INVALID_BOOKING_STATE',
  INVALID_PAYMENT_SIGNATURE: 'INVALID_PAYMENT_SIGNATURE',
  HAS_BOOKINGS: 'HAS_BOOKINGS',
  OWNER_HAS_ACTIVE_DATA: 'OWNER_HAS_ACTIVE_DATA',
}
