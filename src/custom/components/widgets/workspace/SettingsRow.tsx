import { Show } from 'solid-js'
import type { JSX } from '@solidjs/web'

// Port of legacy _legacy/settings-row.svelte — one settings line: label +
// optional hint on the left, control on the right. Lives next to
// SettingsPanel.tsx (its only consumer).
interface SettingsRowProps {
	label: string
	hint?: string
	children?: JSX.Element
}

export default function SettingsRow(props: SettingsRowProps): JSX.Element {
	return (
		<div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4 py-3 max-lg:min-h-[48px]">
			<div class="min-w-0 flex-1">
				<p class="text-[13.5px] font-medium text-foreground/95">{props.label}</p>
				<Show when={props.hint}>
					<p class="text-[12px] text-muted-foreground leading-snug mt-0.5">{props.hint}</p>
				</Show>
			</div>
			<div class="shrink-0 max-w-full">{props.children}</div>
		</div>
	)
}
