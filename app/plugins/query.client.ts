// Nuxt temporarily switches to the bare prerendered path during hydration.
// Capture the visitor's query before the router starts that navigation.
export default defineNuxtPlugin((app) => {
	const search = window.location.search;
	app.vueApp.provide("initialSearch", () =>
		app.isHydrating ? search : window.location.search,
	);
});
