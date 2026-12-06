/** `GET /api/v1/greeting` (mirrors `GreetingResponse` in `{{app}}-server`). */
export interface GreetingResponse {
  message: string;
  isAdmin: boolean;
}
