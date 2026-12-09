import { createApp } from "vue";
import App from "@/App.vue";
import { i18n } from "@/plugins/i18n";
import { router } from "@/plugins/router";
import "@/styles/style.css";

const app = createApp(App);
app.use(router);
app.use(i18n);
app.mount("#app");
