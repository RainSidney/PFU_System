import axios from 'axios';

// withCredentials lets the browser send the httpOnly login cookies to the API
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

const NO_REFRESH = ['/customer/auth/login', '/customer/auth/register', '/customer/auth/refresh', '/customer/auth/logout'];
let refreshing = null;

// When a request fails with 401 the access cookie has probably expired (15 minutes).
// Ask for a new one once, then repeat the original request.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const skip = original && NO_REFRESH.some((p) => original.url?.includes(p));

    if (status === 401 && original && !original._retried && !skip) {
      original._retried = true;
      try {
        // One refresh at a time, even if several requests fail together
        refreshing = refreshing || api.post('/customer/auth/refresh').finally(() => (refreshing = null));
        await refreshing;
        return api(original);
      } catch {
        window.dispatchEvent(new Event('auth:logout'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
