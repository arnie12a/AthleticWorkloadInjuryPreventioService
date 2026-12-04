
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
  } from "react";
  
  import type { ReactNode } from "react";
  import { apiRequest } from "../lib/api";
  import type { DistanceUnit } from "../utils/units";
  
  type DistanceUnitContextValue = {
    distanceUnit: DistanceUnit;
    loading: boolean;
    setDistanceUnit: (unit: DistanceUnit) => Promise<void>;
    syncDistanceUnit: (unit: DistanceUnit) => void;
  };
  
  const DistanceUnitContext = createContext<
    DistanceUnitContextValue | undefined
  >(undefined);
  
  export function DistanceUnitProvider({
    children,
  }: {
    children: ReactNode;
  }) {
    const [distanceUnit, setUnit] =
      useState<DistanceUnit>("mi");
  
    const [loading, setLoading] = useState(true);
  
    useEffect(() => {
      let active = true;
  
      async function loadPreference() {
        try {
          const profile = await apiRequest(
            "/users/me/profile"
          );
  
          if (!active) return;
  
          setUnit(
            profile.distance_unit === "km" ? "km" : "mi"
          );
        } catch (error) {
          console.error(
            "Unable to load distance preference:",
            error
          );
        } finally {
          if (active) setLoading(false);
        }
      }
  
      void loadPreference();
  
      return () => {
        active = false;
      };
    }, []);
  
    const setDistanceUnit = useCallback(
      async (unit: DistanceUnit) => {
        await apiRequest("/users/me/profile", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            distance_unit: unit,
          }),
        });
  
        setUnit(unit);
      },
      []
    );
  
    const syncDistanceUnit = useCallback(
      (unit: DistanceUnit) => {
        setUnit(unit);
      },
      []
    );
  
    return (
      <DistanceUnitContext.Provider
        value={{
          distanceUnit,
          loading,
          setDistanceUnit,
          syncDistanceUnit,
        }}
      >
        {children}
      </DistanceUnitContext.Provider>
    );
  }
  
  export function useDistanceUnit() {
    const context = useContext(DistanceUnitContext);
  
    if (!context) {
      throw new Error(
        "useDistanceUnit must be used within DistanceUnitProvider"
      );
    }
  
    return context;
  }
  