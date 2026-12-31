// WIDGET_REGISTRY — the dashboard tile catalog. Type → display title (the
// Playground picker lists it) + the Solid component that renders the tile
// (BentoGrid mounts it through the WidgetContent dispatcher, mirroring the
// legacy `render: () => <WidgetX />` registry).
import type { Component } from 'solid-js'
import WidgetGreeting from './WidgetGreeting'
import WidgetStreak from './WidgetStreak'
import WidgetNextClass from './WidgetNextClass'
import WidgetDailyGoal from './WidgetDailyGoal'
import WidgetSubjectRings from './WidgetSubjectRings'
import WidgetTestDue from './WidgetTestDue'
import WidgetQuickNotes from './WidgetQuickNotes'
import WidgetMomentum from './WidgetMomentum'
import WidgetRecentActivity from './WidgetRecentActivity'
import WidgetPersonalBest from './WidgetPersonalBest'
import WidgetLiveStatus from './WidgetLiveStatus'
import WidgetCustomCountdown from './WidgetCustomCountdown'
import WidgetFocusTimer from './WidgetFocusTimer'
import WidgetHeatmap from './WidgetHeatmap'
import WidgetKpiRow from './WidgetKpiRow'
import WidgetHeroChart from './WidgetHeroChart'
import WidgetRadialGauge from './WidgetRadialGauge'
import WidgetAiInsight from './WidgetAiInsight'
import WidgetUsageBars from './WidgetUsageBars'
import WidgetActiveDays from './WidgetActiveDays'
import WidgetExamDetails from './WidgetExamDetails'
import WidgetAccuracyTrend from './WidgetAccuracyTrend'
import WidgetHtml from './WidgetHtml'
import QuestHub from '@/widgets/hubs/QuestHub'
import SkillTree from '@/widgets/hubs/SkillTree'
import ExperienceHub from '@/widgets/hubs/ExperienceHub'
import TrophyRoom from '@/widgets/hubs/TrophyRoom'
import AchievementsSection from '@/widgets/hubs/achievements-section'
import ExperienceSection from '@/widgets/hubs/experience-section'
import FocusStudioPage from '@/widgets/focus/FocusPage'
import LibraryPage from '@/widgets/learning/LibraryPage'
import PackagesPanel from '@/widgets/workspace/PackagesPanel'
import SettingsPanel from '@/widgets/workspace/SettingsPanel'
import {
        BentoGridWidget,
        NotesBookWidget,
        NotionEditorWidget,
        DatabaseViewsWidget,
        KnowledgeGraphWidget,
        NotesViewBarWidget,
        AreaChartWidget,
        BarChartWidget,
        LineChartWidget,
        RadialBarChartWidget,
        Media01PlayerWidget,
        PlayerStageWidget,
        LectureDetailWidget,
        SessionHistoryWidget,
        AttemptViewWidget,
        ResultsViewWidget,
        AnalysisViewWidget,
        CurriculumPickerWidget,
        SettingsRowWidget,
} from './component-adapters'

export interface WidgetDef {
        title: string
        // Bare Component keeps zero-prop compiled widgets and the shared
        // template renderer (whose type prop is optional — the dispatcher
        // always forwards it) mutually assignable without index-signature
        // friction from compiled prop types.
        component: Component
}

export const WIDGET_REGISTRY: Record<string, WidgetDef> = {
        greeting: { title: 'Greeting & Date', component: WidgetGreeting },
        streak: { title: 'Streak Tracker', component: WidgetStreak },
        nextClass: { title: 'Next Class', component: WidgetNextClass },
        dailyGoal: { title: 'Daily Goal', component: WidgetDailyGoal },
        subjectRings: { title: 'Subject Progress', component: WidgetSubjectRings },
        testDue: { title: 'Tests Due', component: WidgetTestDue },
        quickNotes: { title: 'Quick Notes', component: WidgetQuickNotes },
        momentum: { title: 'Momentum — you vs last week', component: WidgetMomentum },
        recentActivity: { title: 'Recent Activity', component: WidgetRecentActivity },
        personalBest: { title: 'Personal Best', component: WidgetPersonalBest },
        liveStatus: { title: 'Live Status', component: WidgetLiveStatus },
        customCountdown: { title: 'Custom Countdown', component: WidgetCustomCountdown },
        focusTimer: { title: 'Pomodoro Timer', component: WidgetFocusTimer },
        heatmap: { title: 'Study Consistency', component: WidgetHeatmap },
        kpiRow: { title: 'KPI Band — period deltas', component: WidgetKpiRow },
        heroChart: { title: 'Hero Chart — study time', component: WidgetHeroChart },
        radialGauge: { title: 'Monthly Goal Gauge', component: WidgetRadialGauge },
        aiInsight: { title: 'Study Insights', component: WidgetAiInsight },
        usageBars: { title: 'Goal Usage — 30 days', component: WidgetUsageBars },
        activeDays: { title: 'Active Days Waveform', component: WidgetActiveDays },
        examDetails: { title: 'Exam Day Details', component: WidgetExamDetails },
        accuracyTrend: { title: 'Accuracy Trend — last 8 tests', component: WidgetAccuracyTrend },
        // HTML template widgets (master-spec §8) — one shared renderer, the
        // template package is resolved per-type at render time through
        // platform/widgets/html-packages. The registry entry exists so the
        // Customize/Playground pickers and the lifecycle states treat them
        // exactly like compiled widgets.
        quoteCard: { title: 'Quote Card — template', component: WidgetHtml },
        examCountdown: { title: 'Exam Countdown — template', component: WidgetHtml },
        studyTip: { title: 'Study Tip — template', component: WidgetHtml },
        // Unified app widget components (every component outside shell & pages)
        questHub: { title: 'Quest Hub', component: QuestHub },
        skillTree: { title: 'Interactive Skill Tree', component: SkillTree },
        experienceHub: { title: 'Experience Hub', component: ExperienceHub },
        trophyRoom: { title: 'Trophy Room', component: TrophyRoom },
        achievementsSection: { title: 'Achievements', component: AchievementsSection },
        experienceSection: { title: 'Experience Ledger', component: ExperienceSection },
        bentoGrid: { title: 'Bento Grid', component: BentoGridWidget },
        notesBook: { title: 'Subject Notebooks (3D Books)', component: NotesBookWidget },
        notionEditor: { title: 'Block Editor', component: NotionEditorWidget },
        databaseViews: { title: 'Notes Database Views', component: DatabaseViewsWidget },
        knowledgeGraph: { title: 'Knowledge Graph', component: KnowledgeGraphWidget },
        notesViewBar: { title: 'Notes View Bar', component: NotesViewBarWidget },
        areaChart: { title: 'Area Chart', component: AreaChartWidget },
        barChart: { title: 'Bar Chart', component: BarChartWidget },
        lineChart: { title: 'Line Chart', component: LineChartWidget },
        radialBarChart: { title: 'Radial Bar Chart', component: RadialBarChartWidget },
        media01Player: { title: 'Video Player', component: Media01PlayerWidget },
        playerStage: { title: 'Player Stage', component: PlayerStageWidget },
        lectureDetail: { title: 'Lecture Detail', component: LectureDetailWidget },
        libraryPage: { title: 'Lecture Library', component: LibraryPage },
        focusStudio: { title: 'Focus Studio', component: FocusStudioPage },
        sessionHistory: { title: 'Session History', component: SessionHistoryWidget },
        attemptView: { title: 'Test Attempt Engine', component: AttemptViewWidget },
        resultsView: { title: 'Test Results', component: ResultsViewWidget },
        analysisView: { title: 'Test Analysis Review', component: AnalysisViewWidget },
        curriculumPicker: { title: 'Curriculum Picker', component: CurriculumPickerWidget },
        packagesPanel: { title: 'Package Studio Panel', component: PackagesPanel },
        settingsPanel: { title: 'Settings Panel', component: SettingsPanel },
        settingsRow: { title: 'Settings Row', component: SettingsRowWidget },
}
