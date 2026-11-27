import { useEffect } from "react";
import { Routes, Route, useLocation, useNavigate, useParams } from "react-router-dom";
import "./styles/App.css";
import Sidebar from "./components/Sidebar";
import Upload from "./components/Upload";
import Dataset from "./components/Dataset";
import Dashboard from "./components/Dashboard";
import AuthPage from "./components/AuthPage";
import Hero from "./components/Hero";

function DatasetRoute() {
  const { dataset_id } = useParams();
  return <Dataset key={dataset_id} />;
}

function LogoutRoute() {
  const navigate = useNavigate();
  useEffect(() => {
    localStorage.removeItem("dataspace_user_id");
    localStorage.removeItem("dataspace_username");
    localStorage.removeItem("dataspace_email");
    void navigate("/", { replace: true });
  }, [navigate]);
  return null;
}

function App() {
  const location = useLocation();
  const isAuthPage =
    location.pathname === "/" ||
    location.pathname === "/login" ||
    location.pathname === "/signup" ||
    location.pathname === "/logout";

  return (
    <div className="app-container">
      {/* Side bar will be accessible from all pages. */}
      {!isAuthPage && <Sidebar />}

      <div className={isAuthPage ? "hero-content" : "main-content"}>
        <Routes>
          <Route path="/" element={<Hero />} />
          <Route path="/logout" element={<LogoutRoute />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/dataset/:dataset_id/" element={<DatasetRoute />} />
          <Route path="/upload" element={<Upload />} />
        </Routes>
      </div>
    </div>
  );
}

// npm run dev

export default App;
