import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { usePocketStore } from './store/usePocketStore';
import { SnowCanvas } from './components/ui/SnowCanvas';
import { Topbar } from './components/layout/Topbar';
import { SettingsModal } from './components/layout/SettingsModal';
import { HelpModal } from './components/layout/HelpModal';
import { ChatWorkspace } from './components/chat/ChatWorkspace';
import { ExpensesView } from './components/expenses/ExpensesView';
import { GoalsView } from './components/goals/GoalsView';
import { InsightsView } from './components/insights/InsightsView';
import { ToastStack } from './components/ui/ToastStack';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

export default function App() {
  const activeView = usePocketStore((s) => s.activeView);
  const checkWeeklyReminderDue = usePocketStore((s) => s.checkWeeklyReminderDue);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    checkWeeklyReminderDue();
    const timer = window.setInterval(checkWeeklyReminderDue, 60_000);
    return () => window.clearInterval(timer);
  }, [checkWeeklyReminderDue]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#050505] text-white flex flex-col relative overflow-x-clip">
        <SnowCanvas />

        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

        <Topbar onOpenHelp={() => setHelpOpen(true)} />

        <main id="main-content" className="flex-1 relative z-[1]">
          <ErrorBoundary fallbackTitle="Workspace encountered an issue">
            {activeView === 'chat' && <ChatWorkspace />}
            {activeView === 'expenses' && <ExpensesView />}
            {activeView === 'goals' && <GoalsView />}
            {activeView === 'insights' && <InsightsView />}
          </ErrorBoundary>
        </main>

        <SettingsModal />
        <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
        <ToastStack />
      </div>
    </MotionConfig>
  );
}
