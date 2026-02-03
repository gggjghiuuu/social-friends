import { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

import AuthGate from "./AuthGate";
import Header from "./Header";
import Login from "./Login";
import Home from "./Home";
import Users from "./Users";
import Profile from "./Profile";
import Chat from "./Chat";
import Friends from "./Friends";
import Groups from "./Groups";

export default function App() {
  // undefined — грузимся, null — не залогинен, object — есть сессия
  const [session, setSession] = useState(undefined);

  function handleSession(s) {
    setSession(s);
  }

  // Общий макет для залогиненного состояния: Header + место под страницы
  function Shell() {
    return (
      <>
        <Header session={session} />
        <main>
          <Outlet />
        </main>
      </>
    );
  }

  return (
    <AuthGate sendSession={handleSession}>
      <BrowserRouter>
        {session === undefined ? (
          <div>загрузка....</div>
        ) : (
          <Routes>
            {session ? (
              // ----- ЗАЛОГИНЕН -----
              <Route element={<Shell />}>
                <Route index element={<Navigate to="/home" replace />} />
                <Route path="/home" element={<Home />} />
                <Route path="/users" element={<Users />} />
                <Route path="/groups" element={<Groups />} />
                <Route
                  path="/profile"
                  element={<Profile session={session} />}
                />
                <Route path="/friends" element={<Friends />} />
                <Route path="/chat/:friend" element={<Chat />} />
                <Route path="*" element={<Navigate to="/home" replace />} />
              </Route>
            ) : (
              // ----- НЕ ЗАЛОГИНЕН -----
              <>
                <Route path="/login" element={<Login />} />
                <Route path="*" element={<Navigate to="/login" replace />} />
              </>
            )}
          </Routes>
        )}
      </BrowserRouter>
    </AuthGate>
  );
}
