import axios from 'axios';

export default axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
    timeout: 5000,
    headers: { Accept: 'application/json' },
});
