import { createEffect, createMemo, createSignal, For, onSettled, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { cn } from '@/lib/utils'

interface SegmentedProps<T extends string> {
	options: { value: T; label: string }[]
	value: T
	onchange: (v: T) => void
	compact?: boolean
	blend?: boolean
	class?: string
}

export default function Segmented<T extends string>(props: SegmentedProps<T>): JSX.Element {
	let containerRef: HTMLDivElement | undefined
	const btnRefs: (HTMLButtonElement | undefined)[] = []
	const [indicator, setIndicator] = createSignal<{ left: number; width: number } | null>(null)

	const activeIdx = createMemo(() => props.options.findIndex((o) => o.value === props.value))

	function measure(idx: number) {
		const btn = idx >= 0 ? btnRefs[idx] : undefined
		if (!containerRef || !btn || btn.offsetWidth === 0) {
			setIndicator(null)
			return
		}
		setIndicator({
			left: btn.offsetLeft,
			width: btn.offsetWidth,
		})
	}

	createEffect(
		() => ({ idx: activeIdx(), len: props.options.length }),
		({ idx }) => {
			measure(idx)
		},
	)

	onSettled(() => {
		measure(activeIdx())
		if (typeof ResizeObserver === 'undefined' || !containerRef) return
		const ro = new ResizeObserver(() => measure(activeIdx()))
		ro.observe(containerRef)
		return () => ro.disconnect()
	})

	return (
		<div
			ref={(el) => (containerRef = el)}
			class={cn(
				'relative inline-flex items-center',
				props.blend
					? 'gap-1 bg-transparent border-0 p-0'
					: cn(
							'rounded-[10px] bg-[oklch(0.118_0_0)] border border-white/[0.08]',
							props.compact ? 'gap-0.5 p-0.5' : 'gap-0.5 p-[3px]',
						),
				props.class,
			)}
		>
			<Show when={indicator()}>
				{(ind) => (
					<span
						aria-hidden="true"
						class={cn(
							'pointer-events-none transition-[transform,width] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform',
							props.blend
								? 'absolute bottom-0 left-0 h-[2px] rounded-full'
								: cn(
										'absolute left-0 rounded-[8px] bg-white/[0.12] ring-1 ring-inset ring-white/[0.14]',
										props.compact ? 'inset-y-0.5' : 'inset-y-[3px]',
									),
						)}
						style={{
							transform: props.blend
								? `translate3d(${ind().left + 8}px, 0, 0)`
								: `translate3d(${ind().left}px, 0, 0)`,
							width: `${props.blend ? Math.max(12, ind().width - 16) : ind().width}px`,
							background: props.blend ? 'var(--tint-signal)' : undefined,
						}}
					/>
				)}
			</Show>

			<For each={props.options}>
				{(o, i) => {
					const active = () => props.value === o.value
					return (
						<button
							ref={(el) => {
								btnRefs[i()] = el
							}}
							type="button"
							aria-pressed={active() ? 'true' : 'false'}
							onClick={() => props.onchange(o.value)}
							class={cn(
								'relative z-10 transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.95] whitespace-nowrap shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-[8px]',
								props.blend
									? cn(
											props.compact ? 'px-2.5 py-2 text-[12.5px]' : 'px-3 py-2 text-[13px]',
											active()
												? 'text-foreground font-semibold'
												: 'text-muted-foreground font-medium hover:text-foreground/90',
										)
									: cn(
											'font-medium',
											props.compact ? 'px-2.5 py-1 text-[11.5px]' : 'px-3 py-1.5 text-[12px]',
											active()
												? 'text-foreground'
												: 'text-muted-foreground hover:text-foreground hover:bg-white/[0.04]',
											!indicator() && active() && 'bg-white/[0.12] ring-1 ring-inset ring-white/[0.14]',
										),
							)}
						>
							{o.label}
						</button>
					)
				}}
			</For>
		</div>
	)
}
