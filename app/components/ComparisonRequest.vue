<script setup lang="ts">
const telegram = "fps20only";
</script>

<template>
	<section class="request" aria-labelledby="request-title">
		<div>
			<h2 id="request-title">
				Какие мотоциклы сравнить дальше?
				<svg class="cup" viewBox="0 0 32 32" aria-hidden="true">
					<path
						d="M4 13h19v5a9 9 0 0 1-9 9h-1a9 9 0 0 1-9-9zm19 1h2a4 4 0 0 1 0 8h-3M3 29h23M9 9c2-3-3-3 0-6m5 6c2-3-3-3 0-6m5 6c2-3-3-3 0-6"
					/>
				</svg>
			</h2>
			<p>За чашку кофе сделаю такое же сравнение. Жду ваших идей в личке!</p>
		</div>
		<a
			:href="`https://t.me/${telegram}`"
			target="_blank"
			rel="noopener"
			class="telegram"
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M21 3 2 11l7 3 3 7 9-18ZM9 14 21 3" />
			</svg>
			Telegram @{{ telegram }}
		</a>
	</section>
</template>

<style scoped>
.request {
	--overhang: min(28px, var(--pad) * 0.6);
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 24px;
	margin-top: 36px;
	margin-inline: calc(-1 * var(--overhang));
	padding: clamp(20px, 3vw, 36px) var(--overhang);
	border-radius: 20px;
	background: var(--panel);
}
.cup {
	width: 1.15em;
	height: 1.15em;
}
h2 {
	display: flex;
	align-items: center;
	gap: 12px;
	font-size: clamp(21px, 2vw, 28px);
	letter-spacing: -0.04em;
	text-wrap: balance;
}
p {
	margin: 8px 0 0;
	font-weight: 450;
	text-wrap: balance;
}
.telegram {
	display: inline-flex;
	flex-shrink: 0;
	justify-content: center;
	align-items: center;
	gap: 9px;
	padding: 12px 18px;
	border-radius: 28px;
	background: var(--ink);
	color: var(--page);
	font-weight: 600;
	min-height: 46px;
}
.telegram:hover {
	background: var(--blue);
}
@media (max-width: 760px) {
	.request {
		flex-direction: column;
		align-items: stretch;
		gap: 18px;
	}
}
@media (max-width: 580px) {
	.request {
		padding-block: 18px;
		border-radius: 16px;
	}
}
</style>
