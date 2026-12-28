// ============================================================================
// LEARNING / PlayerStage — embeds the full realistic media-01 video player
// directly inline inside the lecture page (no pop-out modal or backdrop).
// ============================================================================
import { Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PlayerTransportState, ProviderCapabilities } from '@/api/contracts/entities'
import Media01Player, {
  DEFAULT_MEDIA_01_SRC,
  type Media01Chapter,
} from '@/features/media-player/Media01Player'
import { clampNumber } from '@/features/media-player/media-player-utils'

interface PlayerStageProps {
  playerId?: string
  caps: ProviderCapabilities
  positionSec: number
  state: PlayerTransportState
  rate: number
  durationSec: number
  initialTime?: number
  chapters?: Media01Chapter[]
  onPlay: () => void
  onPause: () => void
  onSeek: (sec: number) => void
  onRate: (r: number) => void
  onEnded?: () => void
  src?: string
  youtubeId?: string
  title?: string
  subtitle?: string
}

export default function PlayerStage(props: PlayerStageProps): JSX.Element {
  const totalSec = () => (props.durationSec > 0 ? props.durationSec : 172)
  const pct = () => clampNumber((props.positionSec / totalSec()) * 100, 0, 100)
  const youtubeEmbedUrl = () =>
    props.youtubeId
      ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(props.youtubeId)}?rel=0&modestbranding=1&playsinline=1`
      : ''

  return (
    <div class="flex flex-col gap-3 min-w-0">
      <Show
        when={props.youtubeId}
        fallback={
          <Media01Player
            inline
            playerId={props.playerId ?? 'lecture-inline'}
            src={props.src ?? DEFAULT_MEDIA_01_SRC}
            title={props.title}
            subtitle={props.subtitle}
            chapters={props.chapters}
            initialTime={props.initialTime}
            defaultSpeed={props.rate > 0 ? props.rate : 1}
            ariaLabel={props.title ?? 'Lecture video player'}
            onPlay={() => props.onPlay()}
            onPause={() => props.onPause()}
            onRateChange={(r) => props.onRate(r)}
            onTimeUpdate={(currentTime, duration) =>
              props.onSeek(duration > 0 ? (currentTime / duration) * totalSec() : currentTime)
            }
            onEnded={() => props.onEnded?.()}
          />
        }
      >
        <div class="flex flex-col gap-2 min-w-0">
          <div class="relative aspect-video w-full overflow-hidden rounded-[14px] border border-white/[0.08] bg-black">
            <iframe
              src={youtubeEmbedUrl()}
              title={props.title ?? 'YouTube lecture player'}
              class="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              referrerpolicy="strict-origin-when-cross-origin"
              allowfullscreen
            />
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 px-1 text-[11.5px] text-muted-foreground">
            <span class="truncate">Playing inline from YouTube · use &ldquo;Mark complete (+XP)&rdquo; when done</span>
            <a
              href={`https://www.youtube.com/watch?v=${encodeURIComponent(props.youtubeId ?? '')}`}
              target="_blank"
              rel="noopener noreferrer"
              class="shrink-0 font-medium text-foreground/85 underline decoration-white/25 underline-offset-2 transition-colors hover:text-foreground hover:decoration-white/60"
            >
              Open on YouTube
            </a>
          </div>
        </div>
      </Show>

      <Show when={!props.youtubeId && !props.caps.playbackControl}>
        <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-[12px] bg-white/[0.03] ring-1 ring-white/[0.06] px-3.5 py-2.5">
          <p class="text-[12px] leading-relaxed text-muted-foreground">
            View-only — this provider doesn't support transport control.
          </p>
          <div class="flex items-center gap-2" aria-hidden="true">
            <div class="h-1 w-24 overflow-hidden rounded-full bg-white/10">
              <div
                class="h-full rounded-full bg-white/70 transition-[width] duration-500"
                style={`width: ${Math.round(pct())}%`}
              />
            </div>
            <span class="text-[12px] tabular text-muted-foreground">{Math.round(pct())}%</span>
          </div>
        </div>
      </Show>
    </div>
  )
}
