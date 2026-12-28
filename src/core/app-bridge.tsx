import Layout from '@/app/Layout'
import Home from '@/pages/home'
import Learning from '@/pages/learning'
import Tests from '@/pages/tests'
import Notes from '@/pages/notes'
import Profile from '@/pages/profile'
import Syllabus from '@/pages/syllabus'
import Doubts from '@/pages/doubts'
import Playground from '@/pages/playground'
import Analytics from '@/pages/analytics'
import Focus from '@/pages/focus'

// Expose the real application UI to the manifest-driven custom layer.
// These modules are emitted as editable files under dist/custom/modules/.
(window as any).App = (window as any).App || {}
;(window as any).App.Core = {
  Layout,
  pages: {
    Home,
    Learning,
    Tests,
    Notes,
    Profile,
    Syllabus,
    Doubts,
    Playground,
    Analytics,
    Focus,
  },
}

export default (window as any).App.Core
