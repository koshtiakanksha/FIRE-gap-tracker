import { useCallback, useState } from "react";
import { Analytics } from "@vercel/analytics/react";
import QuickStart from "./components/QuickStart";
import Dashboard from "./components/Dashboard";
import type { FireInputs } from "./types/fire";
import { quickAnswersToInputs } from "./lib/quickEstimate";
import { loadInputsFromLocalStorage } from "./lib/scenarioStorage";
import { trackEvent } from "./lib/analytics";

type View = "quick" | "dashboard";

/**
 * Top-level view router.
 *
 * A new visitor always lands on QuickStart: three questions, one big answer.
 * "See the full breakdown" promotes their three answers into the complete
 * Dashboard (every chart, range, and assumption), carrying the exact inputs
 * forward so the detailed numbers match the headline they just saw.
 *
 * Inputs are lifted here so both views share one source of truth — edits in
 * the dashboard persist if the visitor steps back to the first screen and
 * returns.
 */
function App() {
  // Start the dashboard-side inputs from anything previously saved, but never
  // auto-skip the first screen: the headline answer is the whole point of the
  // link, and it should always be the visitor's own.
  const [inputs, setInputs] = useState<FireInputs | null>(() => loadInputsFromLocalStorage());
  const [view, setView] = useState<View>("quick");

  function handleSeeFullBreakdown(nextInputs: FireInputs) {
    setInputs(nextInputs);
    setView("dashboard");
  }

  const handleResultShown = useCallback(() => {
    trackEvent("saw_result");
  }, []);

  return (
    <div className="min-h-screen bg-paper">
      {view === "quick" ? (
        <QuickStart onSeeFullBreakdown={handleSeeFullBreakdown} onResultShown={handleResultShown} />
      ) : (
        <Dashboard
          inputs={inputs ?? quickAnswersToInputs({ currentAge: 30, currentSavings: 25000, monthlySaving: 1000 })}
          onInputsChange={setInputs}
          onBack={() => setView("quick")}
        />
      )}
      <Analytics />
    </div>
  );
}

export default App;
