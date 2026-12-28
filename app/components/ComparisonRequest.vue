<script setup lang="ts">
const email = "vlad.fps20@gmail.com";
const telegram = "fps20only";
const subject = encodeURIComponent(
	"MotoMatch — запрос на сравнение мотоциклов",
);
const message = encodeURIComponent(
	"Привет! Хочу сравнить два мотоцикла.\r\n\r\n1. \r\n2. ",
);
const mailto = `mailto:${email}?subject=${subject}&body=${message}`;
</script>

<template>
	<section class="request" aria-labelledby="request-title">
		<div class="request-copy">
			<svg class="cup" viewBox="0 0 32 32" aria-hidden="true">
				<path
					d="M4 13h19v5a9 9 0 0 1-9 9h-1a9 9 0 0 1-9-9zm19 1h2a4 4 0 0 1 0 8h-3M3 29h23M9 9c2-3-3-3 0-6m5 6c2-3-3-3 0-6m5 6c2-3-3-3 0-6"
				/>
			</svg>
			<div>
				<h2 id="request-title">Какие мотоциклы сравнить дальше?</h2>
				<p>
					За чашку кофе сделаю такое же сравнение. Пришлите названия двух
					моделей и годы выпуска.
				</p>
			</div>
		</div>
		<div class="contacts">
			<a :href="mailto">
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<rect x="2.5" y="4.5" width="19" height="15" rx="3" />
					<path d="m3.5 6 8.5 7 8.5-7" />
				</svg>
				{{ email }}
			</a>
			<a
				:href="`https://t.me/${telegram}`"
				:aria-label="`Telegram @${telegram}`"
				target="_blank"
				rel="noopener"
				class="telegram"
			>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="M21 3 2 11l7 3 3 7 9-18ZM9 14 21 3" />
				</svg>
				@{{ telegram }}
			</a>
		</div>
	</section>
</template>

<style scoped>
.request {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 24px;
	margin-top: 36px;
	padding: clamp(20px, 3vw, 36px);
	border-radius: 20px;
	background: #f5f6f8;
}
.request-copy {
	display: flex;
	align-items: flex-start;
	gap: 18px;
}
.cup {
	width: 32px;
	height: 32px;
	color: var(--ink);
}
h2 {
	font-size: clamp(21px, 2vw, 28px);
	letter-spacing: -0.04em;
	text-wrap: balance;
}
p {
	max-width: 58ch;
	margin: 8px 0 0;
	font-weight: 450;
	text-wrap: pretty;
}
.contacts {
	display: flex;
	gap: 10px;
	flex-shrink: 0;
}
.contacts a {
	display: inline-flex;
	justify-content: center;
	align-items: center;
	gap: 9px;
	padding: 12px 18px;
	border-radius: 28px;
	background: var(--ink);
	color: white;
	font-weight: 600;
	min-height: 46px;
}
.contacts .telegram {
	background: white;
	color: var(--ink);
	box-shadow: inset 0 0 0 1px var(--line);
}
.contacts a:hover {
	background: var(--blue);
	color: white;
}
@media (max-width: 960px) {
	.request {
		flex-direction: column;
		align-items: flex-start;
		gap: 18px;
	}
	.contacts {
		margin-left: 50px;
	}
}
@media (max-width: 580px) {
	.request {
		padding: 18px;
		border-radius: 16px;
	}
	.request-copy {
		flex-direction: column;
		gap: 12px;
	}
	.cup {
		width: 26px;
		height: 26px;
	}
	.contacts {
		margin-left: 0;
		flex-direction: column;
		width: 100%;
	}
}
</style>
