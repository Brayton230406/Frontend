import { createApp } from 'vue';
import App from './App.vue';
import { createAppRouter } from './router/index.js';
import './styles/app.css';

createApp(App).use(createAppRouter()).mount('#app');
