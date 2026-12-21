export function errorMessage(error: unknown, fallback: string) {
  const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (Array.isArray(message)) return message.filter(item => typeof item === "string").join(" · ") || fallback;
  return typeof message === "string" && message.trim() ? message : fallback;
}
