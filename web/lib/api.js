export async function apiFetch(path, options = {}) {
  const response = await fetch(path, { credentials: "include", ...options });
  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: "Сервер вернул некорректный ответ." };
    }
  }
  return { response, data };
}
