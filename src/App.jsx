import { useState } from "react";
import AuthScreen from "./components/AuthScreen";
import ChatApp from "./components/ChatApp";
import { loadJSON } from "./utils";

function App() {
  const [profile, setProfile] = useState(() => loadJSON("chat:session", null));

  const logout = () => {
    try {
      localStorage.removeItem("chat:session");
    } catch {
      /* ignore */
    }
    setProfile(null);
  };

  if (!profile) return <AuthScreen onAuth={setProfile} />;
  return <ChatApp key={profile.username} profile={profile} onLogout={logout} />;
}

export default App;
