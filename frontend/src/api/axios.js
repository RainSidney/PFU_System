import axios from 'axios';

// The admin is served from /admin/, so a hard redirect to "/login" would land
// on the storefront. BASE_URL is "/" in development and "/admin/" in the build.
const loginUrl = `${import.meta.env.BASE_URL.replace(/\/+$/, '')}/login`;

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if(error.response?.status === 401 && !error.config.url.includes('/auth/login')){
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.replace(loginUrl);
        }
        return Promise.reject(error);
    }
);

export default api;