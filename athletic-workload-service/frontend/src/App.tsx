
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom";

import {
  Box,
  Center,
  Spinner,
} from "@chakra-ui/react";

import { supabase } from "./lib/supabase";
import { colors } from "./theme/colors";

import { DistanceUnitProvider } from
  "./context/DistanceUnitContext";

import Navbar from "./components/Navbar";

import Login from "./pages/Login";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import Upload from "./pages/Upload";
import OverallStatistics from "./pages/OverallStatistics";
import WorkoutDetails from "./pages/WorkoutDetails";
import WorkloadTrends from "./pages/WorkloadTrends";
import Profile from "./pages/Profile";
import InjuryHistory from "./pages/InjuryHistory";
import InjuryDetails from "./pages/InjuryDetails";

function Layout() {
  return (
    <Box
      minH="100vh"
      w="100%"
      bg={colors.background}
      color={colors.white}
    >
      <Navbar />

      <Box
        as="main"
        w="100%"
        maxW="1280px"
        mx="auto"
        px={{
          base: "20px",
          md: "32px",
          lg: "48px",
        }}
        py={{
          base: "24px",
          md: "32px",
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}

function AuthenticatedApp() {
  return (
    <Routes>
      <Route element={<Layout />}>

        {/* Home page */}
        <Route
          path="/"
          element={<Home />}
        />

        {/* Main dashboard */}
        <Route
          path="/dashboard"
          element={<Dashboard />}
        />

        {/* Activity history */}
        <Route
          path="/activities"
          element={<OverallStatistics />}
        />

        {/* Preserve old statistics links */}
        <Route
          path="/statistics"
          element={
            <Navigate to="/activities" replace />
          }
        />

        {/* Upload */}
        <Route
          path="/upload"
          element={<Upload />}
        />

        {/* Individual activity */}
        <Route
          path="/workouts/:workoutId"
          element={<WorkoutDetails />}
        />

        {/* Advanced workload analytics */}
        <Route
          path="/trends"
          element={<WorkloadTrends />}
        />

        {/* Injury history */}
        <Route
          path="/injuries"
          element={<InjuryHistory />}
        />

        {/* Individual injury */}
        <Route
          path="/injuries/:injuryId"
          element={<InjuryDetails />}
        />

        {/* Athlete settings */}
        <Route
          path="/profile"
          element={<Profile />}
        />
      </Route>

      {/* Default landing page */}
      <Route
        path="*"
        element={
          <Navigate to="/" replace />
        }
      />
    </Routes>
  );
}

export default function App() {
  const [session, setSession] =
    useState<Session | null>(null);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) {
          setSession(data.session);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (mounted) {
          setSession(nextSession);
          setLoading(false);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <Center
        minH="100vh"
        bg={colors.background}
      >
        <Spinner
          color={colors.orange}
          size="xl"
        />
      </Center>
    );
  }

  return (
    <BrowserRouter>
      {session ? (
        <DistanceUnitProvider key={session.user.id}>
          <AuthenticatedApp />
        </DistanceUnitProvider>
      ) : (
        <Routes>
          <Route
            path="*"
            element={<Login />}
          />
        </Routes>
      )}
    </BrowserRouter>
  );
}
