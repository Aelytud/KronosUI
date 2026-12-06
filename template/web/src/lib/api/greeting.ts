import { api } from './client.js';
import type { GreetingResponse } from '../types/greeting.js';

export const greetingApi = {
  get: () => api.get<GreetingResponse>('/greeting')
};
