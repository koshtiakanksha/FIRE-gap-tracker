import { useCallback, useEffect, useState } from "react";
import { Analytics } from "@vercel/analytics/react";
import QuickStart from "./components/QuickStart";
import PlanPage from "./components/PlanPage";
import type { FireInputs } from "./types/fire";
import { quickAnswersToInputs } from "./lib/quickEstimate";
import { loadInputsFromLocalStorage, saveInputsToLocalStorage } from "./lib/scenarioStorage";
import { loadHousehold, saveHousehold, type Household } from "./lib/household";
import { trackEvent } from "./lib/analytics";

type View = "quick" | "plan";

/**
 * Two views sharing one set of numbers:
 * - QuickStart: four questions, one big age.
 * - PlanPage: the whole picture in four steps.
 *
 * Numbers are saved on this device (localStorage) as they change, so a
 * visitor who comes back later picks up where they left off.
 */
function App() {
  const [inputs, setInputs] = useState<FireInputs | null>(() => loadInputsFromLocalStorage());
  const [household, setHousehold] = useState<Household>(() => loadHousehold());
  const [view, setView] = useState<View>("quick");

  useEffect(() => {
    if (inputs) saveInputsToLocalStorage(inputs);
  }, [inputs]);

  useEffect(() => {
    saveHousehold(household);
  }, [household]);

  // Each view starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  const handleResultShown = useCallback(() => {
    trackEvent("saw_result");
  }, []);

  return (
    <div className="min-h-screen bg-paper">
      {view === "quick" ? (
        <QuickStart
          initialInputs={inputs}
          onInputsChange={setInputs}
          household={household}
          onHouseholdChange={setHousehold}
          onSeeFullBreakdown={(next) => {
            setInputs(next);
            setView("plan");
          }}
          onResultShown={handleResultShown}
        />
      ) : (
        <PlanPage
          inputs={inputs ?? quickAnswersToInputs({ currentAge: 30, currentSavings: 25000, monthlySaving: 1000, monthlySpending: 4000 })}
          onInputsChange={setInputs}
          household={household}
          onHouseholdChange={setHousehold}
          onBack={() => setView("quick")}
        />
      )}
      <Analytics />
    </div>
  );
}

export default App;
