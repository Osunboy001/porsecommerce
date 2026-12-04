export function httpError(status, message, details) {
  const error = new Error(message)
  error.status = status
  if (details && typeof details === 'object') error.details = details
  return error
}
