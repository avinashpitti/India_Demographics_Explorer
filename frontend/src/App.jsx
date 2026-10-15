
import { useEffect, useState } from "react";
import "./App.css";

const API = "http://127.0.0.1:8000";

function SummaryCard({ title, value, note }) {
  return (
    <article className="summary-card">
      <p className="card-label">{title}</p>
      <h3>{value}</h3>
      <p className="card-note">{note}</p>
    </article>
  );
}

function App() {
  const [year, setYear] = useState(2011);
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState("");
  const [loadingSummary, setLoadingSummary] = useState(true);

  const [states, setStates] = useState([]);
  const [statesError, setStatesError] = useState("");

  const [selectedStateId, setSelectedStateId] = useState("");
  const [demographics, setDemographics] = useState([]);
  const [demographicsError, setDemographicsError] = useState("");
  const [loadingDemographics, setLoadingDemographics] = useState(false);

  const [compareIds, setCompareIds] = useState(["1", "2"]);
  const [comparison, setComparison] = useState([]);
  const [comparisonError, setComparisonError] = useState("");
  const [loadingComparison, setLoadingComparison] = useState(false);

  // Load dashboard summary whenever the year changes.
  useEffect(() => {
    let cancelled = false;

    async function loadSummary() {
      setLoadingSummary(true);
      setSummaryError("");
      setSummary(null);

      try {
        const response = await fetch(`${API}/summary?year=${year}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || "Unable to load summary");
        }

        if (!cancelled) setSummary(data);
      } catch (error) {
        if (!cancelled) setSummaryError(error.message);
      } finally {
        if (!cancelled) setLoadingSummary(false);
      }
    }

    loadSummary();

    return () => {
      cancelled = true;
    };
  }, [year]);

  // Load the list of states once.
  useEffect(() => {
    async function loadStates() {
      try {
        const response = await fetch(`${API}/states`);
        if (!response.ok) throw new Error("Unable to load states");

        const data = await response.json();
        setStates(data);

        if (data.length > 0) {
          setSelectedStateId(String(data[0].state_id));
          setCompareIds([
            String(data[0].state_id),
            String(data[1]?.state_id ?? data[0].state_id),
          ]);
        }
      } catch (error) {
        setStatesError(error.message);
      }
    }

    loadStates();
  }, []);

  // Load demographic history when a state is selected.
  useEffect(() => {
    if (!selectedStateId) {
      setDemographics([]);
      return;
    }

    let cancelled = false;

    async function loadDemographics() {
      setLoadingDemographics(true);
      setDemographicsError("");
      setDemographics([]);

      try {
        const response = await fetch(
          `${API}/states/${selectedStateId}/demographics`
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || "Unable to load demographics");
        }

        if (!cancelled) setDemographics(data);
      } catch (error) {
        if (!cancelled) setDemographicsError(error.message);
      } finally {
        if (!cancelled) setLoadingDemographics(false);
      }
    }

    loadDemographics();

    return () => {
      cancelled = true;
    };
  }, [selectedStateId]);

  async function compareStates(event) {
    event.preventDefault();
    setComparisonError("");
    setComparison([]);
    
    if (
      !compareIds[0] ||
      !compareIds[1] ||
      compareIds[0] === compareIds[1]
    ) {
      setComparisonError("Please select two different states.");
      return;
    }

    setLoadingComparison(true);

    try {
      const params = new URLSearchParams();
      params.set("year", String(year));
      params.append("state_ids", compareIds[0]);
      params.append("state_ids", compareIds[1]);

      const response = await fetch(`${API}/compare?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to compare states");
      }

      setComparison(data);
    } catch (error) {
      setComparisonError(error.message);
    } finally {
      setLoadingComparison(false);
    }
  }

  const selectedState = states.find(
    (state) => String(state.state_id) === selectedStateId
  );

  const formatNumber = (value) =>
    value == null ? "—" : Number(value).toLocaleString("en-IN");

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home">
          <span className="brand-mark">ID</span>
          <span>India Demographics Explorer</span>
        </a>
        <span className="project-tag">FULL-STACK PROJECT</span>
      </header>

      <section className="hero" id="home">
        <p className="eyebrow">DATA · PEOPLE · INDIA</p>
        <h1>Understand India's demographic landscape.</h1>
        <p>
          Explore population, literacy, and state-level demographic
          indicators through an interactive dashboard.
        </p>

        <label className="year-control">
          Data year
          <select
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
          >
            <option value={2001}>2001</option>
            <option value={2011}>2011</option>
            <option value={2021}>2021</option>
          </select>
        </label>
      </section>

      <section className="content-section">
        <div className="section-title">
          <div>
            <p className="eyebrow">AT A GLANCE</p>
            <h2>National overview</h2>
          </div>
          <span className="section-year">{year}</span>
        </div>

        {loadingSummary && <p className="notice">Loading dashboard...</p>}
        {summaryError && <p className="notice error">{summaryError}</p>}

        {summary && (
          <div className="summary-grid">
            <SummaryCard
              title="States in database"
              value={formatNumber(summary.total_states)}
              note="Available state records"
            />
            <SummaryCard
              title="Combined population"
              value={formatNumber(summary.total_population)}
              note={`Population total for ${year}`}
            />
            <SummaryCard
              title="Average literacy"
              value={`${summary.average_literacy_rate}%`}
              note="Across available records"
            />
            <SummaryCard
              title="Most populous"
              value={summary.most_populous_state}
              note="Largest population in this dataset"
            />
          </div>
        )}
      </section>

      <section className="content-section">
        <div className="section-title">
          <div>
            <p className="eyebrow">STATE DETAILS</p>
            <h2>Explore a state</h2>
          </div>
        </div>

        {statesError && <p className="notice error">{statesError}</p>}

        <div className="explorer-layout">
          <div className="panel state-picker">
            <label htmlFor="state-select">Choose a state</label>
            <select
              id="state-select"
              value={selectedStateId}
              onChange={(event) => setSelectedStateId(event.target.value)}
            >
              <option value="">Select a state</option>
              {states.map((state) => (
                <option key={state.state_id} value={state.state_id}>
                  {state.state_name}
                </option>
              ))}
            </select>

            {selectedState && (
              <div className="state-profile">
                <span className="profile-code">{selectedState.state_code}</span>
                <h3>{selectedState.state_name}</h3>
                <p className="muted">Geographic area</p>
                <strong>
                  {formatNumber(selectedState.area_km2)} km²
                </strong>
              </div>
            )}
          </div>

          <div className="panel">
            <h3>Demographic history</h3>
            <p className="muted">
              Population and literacy records available for this state.
            </p>

            {loadingDemographics && (
              <p className="notice">Loading demographic records...</p>
            )}
            {demographicsError && (
              <p className="notice error">{demographicsError}</p>
            )}

            {!loadingDemographics &&
              !demographicsError &&
              demographics.length > 0 && (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Year</th>
                        <th>Population</th>
                        <th>Literacy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {demographics.map((record) => (
                        <tr key={record.year}>
                          <td>{record.year}</td>
                          <td>{formatNumber(record.population)}</td>
                          <td>{record.literacy_rate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

            {!loadingDemographics &&
              !demographicsError &&
              demographics.length === 0 &&
              selectedStateId && (
                <p className="muted">No records available.</p>
              )}
          </div>
        </div>
      </section>

      <section className="content-section">
        <div className="section-title">
          <div>
            <p className="eyebrow">SIDE BY SIDE</p>
            <h2>Compare states</h2>
            <p className="muted">
              Compare population, literacy, urbanization, and density.
            </p>
          </div>
        </div>

        <form className="compare-form" onSubmit={compareStates}>
          {[0, 1].map((index) => (
            <label key={index}>
              {index === 0 ? "First state" : "Second state"}
              <select
                value={compareIds[index]}
                onChange={(event) => {
                  const next = [...compareIds];
                  next[index] = event.target.value;
                  setCompareIds(next);
                }}
              >
                {states.map((state) => (
                  <option key={state.state_id} value={state.state_id}>
                    {state.state_name}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <button type="submit" disabled={loadingComparison}>
            {loadingComparison ? "Comparing..." : `Compare for ${year}`}
          </button>
        </form>

        {comparisonError && (
          <p className="notice error">{comparisonError}</p>
        )}

        {comparison.length > 0 && (
          <div className="panel comparison-panel">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Metric</th>
                    {comparison.map((state) => (
                      <th key={state.state_id}>{state.state_name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Population</td>
                    {comparison.map((state) => (
                      <td key={state.state_id}>
                        {formatNumber(state.population)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td>Literacy rate</td>
                    {comparison.map((state) => (
                      <td key={state.state_id}>{state.literacy_rate}%</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Urbanization</td>
                    {comparison.map((state) => (
                      <td key={state.state_id}>
                        {state.urbanization_rate}%
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td>Population density</td>
                    {comparison.map((state) => (
                      <td key={state.state_id}>
                        {formatNumber(state.population_density)} / km²
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td>Population rank</td>
                    {comparison.map((state) => (
                      <td key={state.state_id}>{state.population_rank}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <footer className="footer">
        <strong>India Demographics Explorer</strong>
        <span>Built with React, FastAPI, Python, and MySQL.</span>
        <span>
          Learning project · Sample data for demonstration, not official
          current statistics.
        </span>
      </footer>
    </main>
  );
}

export default App;
