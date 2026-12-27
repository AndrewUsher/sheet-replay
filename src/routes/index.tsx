import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/')({ component: Home })
function Home() {
 return <main><h1>SheetReplay</h1><p>Clean a CSV once and reuse the steps every week.</p><p>Files stay in this browser.</p></main>
}
