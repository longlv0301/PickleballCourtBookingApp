import axiosClient from './axiosClient.js'

const path = (reference) => `/payments/sepay/${encodeURIComponent(reference)}`

export const bankPaymentApi = {
  async getCheckout(reference, config = {}) {
    const response = await axiosClient.get(path(reference), config)
    return response.data
  },
  async synchronize(reference, config = {}) {
    const response = await axiosClient.post(`${path(reference)}/sync`, null, config)
    return response.data
  },
}
