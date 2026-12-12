import { Route, Switch } from "wouter";
import { Shell } from "./components/Shell";
import Dashboard from "./pages/Dashboard";
import TradeLog from "./pages/TradeLog";
import CalendarPage from "./pages/CalendarPage";
import Analytics from "./pages/Analytics";
import Strategies from "./pages/Strategies";
import DataPage from "./pages/DataPage";
import Settings from "./pages/Settings";

// Accounts are off: one single journal, no login. Every route is public.
export default function App() {
  return (
    <Shell>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/trades" component={TradeLog} />
        <Route path="/calendar" component={CalendarPage} />
        <Route path="/analytics" component={Analytics} />
        <Route path="/strategies" component={Strategies} />
        <Route path="/data" component={DataPage} />
        <Route path="/settings" component={Settings} />
        <Route>
          {() => (
            <div className="panel p-8 text-center">
              <p className="amharic mb-2">ገጹ አልተገኘም</p>
              <p className="font-display text-[20px] text-cream">That page is not in the journal.</p>
              <a href="/" className="mt-3 inline-block text-[12.5px] text-[#C9A227] hover:underline">
                Back to the dashboard →
              </a>
            </div>
          )}
        </Route>
      </Switch>
    </Shell>
  );
}
