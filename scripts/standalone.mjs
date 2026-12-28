import { createApp } from "vue";
import MotoMatch from "../app/components/MotoMatch.vue";
import "../app/assets/style.css";

const props = JSON.parse(document.getElementById("images").textContent);
createApp(MotoMatch, { ...props, offline: true }).mount("#app");
