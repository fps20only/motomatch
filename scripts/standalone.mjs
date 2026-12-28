import { createApp } from "vue";
import MotoMatch from "../app/components/MotoMatch.vue";
import "../app/assets/style.css";

const images = JSON.parse(document.getElementById("images").textContent);
createApp(MotoMatch, { images }).mount("#app");
