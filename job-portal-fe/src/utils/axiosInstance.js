import axios from 'axios';
import { BASE_URL } from './config.js';
import { logout } from '../redux/userSlice.js';
import store from '../redux/store.js';

const axiosInstance = axios.create({
    baseURL: `${BASE_URL}/api`,
    headers: {
        'Content-Type': 'application/json',
    },
});
axiosInstance.interceptors.request.use(
    (config) => {
        const state = store.getState();
        const token = state.user.token; 
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

axiosInstance.interceptors.response.use(response => response, error => {
    const token = store.getState().user.token;
    if (error.response?.status === 401 && token && error.config?.headers?.Authorization === `Bearer ${token}`) {
        store.dispatch(logout());
    }
    return Promise.reject(error);
});

export default axiosInstance;
