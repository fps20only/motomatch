// Nuxt temporarily switches to the bare prerendered path during hydration.
// Capture the visitor's query before the router starts that navigation.
export default defineNuxtPlugin((app) => {
	const search = window.location.search;
	// Nuxt restores the original address after the gallery has mounted.
	if (new URLSearchParams(search).has("view2")) {
		onNuxtReady(() => {
			const url = new URL(window.location.href);
			if (!url.searchParams.has("view2")) return;
			url.searchParams.delete("view2");
			window.history.replaceState(window.history.state, "", url);
		});
	}
	app.vueApp.provide("initialSearch", () =>
		app.isHydrating ? search : window.location.search,
	);
});
