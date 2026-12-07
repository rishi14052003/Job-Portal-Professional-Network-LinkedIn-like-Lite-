import axios from 'axios';
import { BASE_URL } from './config.js';
import { logout, updateAccessToken } from '../redux/userSlice.js';
import store from '../redux/store.js';

const baseURL = `${BASE_URL}/api`;
const api = axios.create({ baseURL });
const sessions = axios.create({ baseURL, withCredentials: true, headers: { 'X-Requested-With': 'Workaholic' } });
let pendingRefresh;

function withSessionLock(work) {
  return navigator.locks ? navigator.locks.request('workaholic-session', work) : work();
}

export async function signOut() {
  await withSessionLock(() => sessions.post('/users/logout'));
  store.dispatch(logout());
}

async function renew(token, email) {
  return withSessionLock(async () => {
    const saved = JSON.parse(localStorage.getItem('user') || 'null');
    if (saved?.user_email !== email || store.getState().user.user_email !== email) throw Error('Session changed');
    // Another tab may already have rotated the shared cookie and stored a new token.
    let renewed = localStorage.getItem('token');
    if (!renewed || renewed === token) {
      const { data } = await sessions.post('/users/refresh', {}, { headers: { Authorization: 'Bearer ' + token } });
      renewed = data.token;
    }
    if (store.getState().user.user_email !== email) throw Error('Session changed');
    store.dispatch(updateAccessToken(renewed));
  });
}

api.interceptors.request.use(config => {
  const user = store.getState().user;
  config.account = user.user_email;
  if (user.token) config.headers.Authorization = 'Bearer ' + user.token;
  return config;
});

api.interceptors.response.use(response => response, async error => {
  const { config, response } = error;
  if (response?.status !== 401 || !config?.headers.Authorization) throw error;
  const user = store.getState().user;
  if (!user.token || config.account !== user.user_email) throw error;
  if (response.data?.code !== 'ACCESS_EXPIRED' || config.retried) {
    if (config.headers.Authorization === 'Bearer ' + user.token) store.dispatch(logout());
    throw error;
  }
  config.retried = true;
  if (config.headers.Authorization === 'Bearer ' + user.token) {
    if (!pendingRefresh) pendingRefresh = renew(user.token, user.user_email).finally(() => { pendingRefresh = null; });
    try { await pendingRefresh; } catch (failure) {
      if (failure.response?.status === 401 && store.getState().user.token === user.token) store.dispatch(logout());
      throw failure;
    }
  }
  if (store.getState().user.user_email !== config.account) throw error;
  return api.request(config);
});

export default api;
