import { inject, onMounted, onUnmounted, watch } from "vue";

type Params = Record<string, string | number | undefined>;

// Each component owns only its own keys. Keep anchors, campaign parameters
// and Nuxt's history state intact in both the static site and offline viewer.
export function useUrlState(
	restore: (params: URLSearchParams) => void,
	snapshot: () => Params | null,
) {
	const initial = inject<(() => string) | null>("initialSearch", null)?.();
	function read() {
		restore(new URLSearchParams(window.location.search));
	}
	onMounted(() => {
		restore(new URLSearchParams(initial ?? window.location.search));
		window.addEventListener("popstate", read);
	});
	onUnmounted(() => window.removeEventListener("popstate", read));
	watch(
		snapshot,
		(values) => {
			if (!values) return;
			const url = new URL(window.location.href);
			for (const [key, value] of Object.entries(values)) {
				if (value === undefined) url.searchParams.delete(key);
				else url.searchParams.set(key, String(value));
			}
			if (url.href !== window.location.href)
				window.history.replaceState(window.history.state, "", url);
		},
		{ flush: "post" },
	);
}
