import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { MyWork } from "./routes/MyWork";
import { Projects } from "./routes/Projects";
import { ProjectHistory } from "./routes/ProjectHistory";
import { SuggestedSteps } from "./routes/SuggestedSteps";
import { Templates } from "./routes/Templates";
import { ForReview } from "./routes/ForReview";
import { useLoadpath, setApi } from "./store/useLoadpath";
import { mockApi } from "./api/mock";
import { httpApi } from "./api/http";

if (import.meta.env.VITE_USE_API === "true") {
  setApi(httpApi);
} else {
  setApi(mockApi);
}

export default function App() {
  const load = useLoadpath((s) => s.load);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/work" replace />} />
        <Route path="/work" element={<MyWork />} />
        <Route path="/review" element={<ForReview />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/projects/:projectNumber" element={<ProjectHistory />} />
        <Route path="/inbox" element={<SuggestedSteps />} />
        <Route path="/templates" element={<Templates />} />
      </Routes>
    </AppShell>
  );
}
