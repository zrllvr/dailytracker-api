import { ErrorBoundary } from './components/common/ErrorBoundary';
import { GoalsModal } from './components/modals/GoalsModal';
import { HabitFormModal } from './components/modals/HabitFormModal';
import { LogMealModal } from './components/modals/LogMealModal';
import { LogWorkoutModal } from './components/modals/LogWorkoutModal';
import { QuickLogModal } from './components/modals/QuickLogModal';
import { AppShell } from './components/layout/AppShell';
import { GoalSetsScreen } from './components/screens/GoalSetsScreen';
import { HabitsScreen } from './components/screens/HabitsScreen';
import { LogsScreen } from './components/screens/LogsScreen';
import { OverviewScreen } from './components/screens/OverviewScreen';
import { ProfileScreen } from './components/screens/ProfileScreen';
import { ProgressScreen } from './components/screens/ProgressScreen';
import { RecipesScreen } from './components/screens/RecipesScreen';
import { AppProvider, useApp } from './context/AppContext';

function MainRouter() {
  const { activeTab } = useApp();

  return (
    <>
      <AppShell>
        {activeTab === 'overview' && <OverviewScreen />}
        {activeTab === 'habits' && <HabitsScreen />}
        {activeTab === 'logs' && <LogsScreen />}
        {activeTab === 'progress' && <ProgressScreen />}
        {activeTab === 'recipes' && <RecipesScreen />}
        {activeTab === 'profile' && <ProfileScreen />}
        {activeTab === 'goals' && <GoalSetsScreen />}
      </AppShell>

      <GoalsModal />
      <LogMealModal />
      <QuickLogModal />
      <LogWorkoutModal />
      <HabitFormModal />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
