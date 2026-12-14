import axiosClient from './axiosClient.js'

export async function getLoyaltyAccount(config = {}) {
  const response = await axiosClient.get('/discounts/me', config)
  return response.data
}

export async function getDiscountQuote(data, config = {}) {
  const response = await axiosClient.post('/bookings/quote', data, config)
  return response.data
}
