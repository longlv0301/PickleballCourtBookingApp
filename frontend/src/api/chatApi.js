import axiosClient from './axiosClient.js'
import { normalizeChatResponse } from '../utils/chatUtils.js'

export async function sendChatMessage(data, config = {}) {
  const response = await axiosClient.post('/chat/messages', data, {
    timeout: 75000,
    ...config,
  })
  return normalizeChatResponse(response.data)
}
