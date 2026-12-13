import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { createAppRouter } from './router';
import './assets/app.css';

const mountEl = document.getElementById('app');
const initialScriptEl = document.getElementById('initial-route-data');

if (mountEl && initialScriptEl) {
    const app = createApp(App);
    const pinia = createPinia();

    app.use(pinia);
    const router = createAppRouter();
    app.use(router);

    app.config.errorHandler = (err, _instance, info) => {
        console.error('Vue runtime error:', info, err);
    };

    router.isReady().then(() => {
        app.mount(mountEl);
    });
}
