const root = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
let pending;
export function session(pair) {
  for (const key of ["access", "refresh"]) {
    if (pair) localStorage.setItem(key, pair[key]);
    else localStorage.removeItem(key);
  }
}

function renew() {
  const refresh = localStorage.getItem("refresh");
  if (!pending) {
    pending = api("/auth/token/refresh/", { body: { refresh }, guest: true })
      .then(({ access }) => {
        if (localStorage.getItem("refresh") !== refresh)
          throw Error("Сеанс изменился");
        localStorage.setItem("access", access);
      })
      .catch((error) => {
        if (localStorage.getItem("refresh") === refresh) {
          session(null);
          window.dispatchEvent(new Event("expired"));
        }
        throw error;
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}
export async function api(path, options = {}, retry = true) {
  const {
    body,
    method = body ? "POST" : "GET",
    guest = false,
    signal,
    blob = false,
  } = options;
  const headers = {};
  const token = !guest && localStorage.getItem("access");
  if (token) headers.Authorization = "Bearer " + token;
  const json = body && !(body instanceof FormData);
  if (json) headers["Content-Type"] = "application/json";
  const response = await fetch(root + path, {
    method,
    signal,
    headers,
    body: json ? JSON.stringify(body) : body,
  });
  if (response.status === 401 && token && retry) {
    if (token === localStorage.getItem("access")) await renew();
    return api(path, options, false);
  }
  if (response.status === 204) return null;
  if (response.ok && blob) return response.blob();
  const data = await response
    .json()
    .catch(() => ({ detail: "Сервер недоступен. Проверьте запуск Django." }));
  if (!response.ok || data.detail)
    throw Object.assign(Error(data.detail || "Проверьте введённые данные."), {
      data,
      status: response.status,
    });
  return data;
}
