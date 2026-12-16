
import { useEffect, useState, useCallback } from "react";

import {
  Box,
  Heading,
  Text,
  Stack,
  HStack,
  SimpleGrid,
  Button,
  Badge,
  Spinner,
} from "@chakra-ui/react";

import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
} from "lucide-react";

import { apiRequest } from "../lib/api";
import { colors } from "../theme/colors";

import TrainingInsights from "../components/TrainingInsights";
import WorkloadChart from "../components/WorkloadChart";

type Workout = {
  id: string;
  start_time: string | null;
  training_load: number | null;
};

type WorkloadAlert = {
  as_of_date: string;
  acute_load: number;
  baseline_weekly_load: number;
  workload_ratio: number | null;

  status:
    | "normal"
    | "elevated"
    | "high"
    | "insufficient_data";

  message: string;

  data_quality: {
    has_enough_history: boolean;
    missing_load_workouts: number;
    acute_workout_count: number;
    baseline_workout_count: number;
  };
};

const cardStyle = {
  bg: colors.surface,
  border: "1px solid",
  borderColor: colors.border,
  borderRadius: "xl",
};

function getAlertAppearance(
  status: WorkloadAlert["status"]
) {
  switch (status) {
    case "high":
      return {
        label: "High Relative Load",
        color: "#F87171",
        background: "rgba(239,68,68,0.10)",
        Icon: AlertTriangle,
      };

    case "elevated":
      return {
        label: "Elevated Relative Load",
        color: "#FBBF24",
        background: "rgba(245,158,11,0.10)",
        Icon: AlertTriangle,
      };

    case "normal":
      return {
        label: "Training Load Not Elevated",
        color: "#86EFAC",
        background: "rgba(34,197,94,0.10)",
        Icon: CheckCircle2,
      };

    default:
      return {
        label: "Insufficient Data",
        color: colors.muted,
        background: colors.background,
        Icon: Info,
      };
  }
}

function WorkloadAlertCard({
  alert,
}: {
  alert: WorkloadAlert;
}) {
  const appearance = getAlertAppearance(
    alert.status
  );

  const StatusIcon = appearance.Icon;

  const metrics = [
    {
      label: "Recent 7-Day Load",
      value: `${alert.acute_load.toFixed(1)} AU`,
    },
    {
      label: "Historical Weekly Baseline",
      value: `${alert.baseline_weekly_load.toFixed(1)} AU`,
    },
    {
      label: "Workload Ratio",
      value:
        alert.status === "insufficient_data"
          ? "N/A"
          : alert.workload_ratio != null
            ? alert.workload_ratio.toFixed(2)
            : "N/A",
    },
  ];

  return (
    <Box
      {...cardStyle}
      p={{ base: 5, md: 7 }}
    >
      {/* Training load monitor heading */}
      <HStack
        justify="space-between"
        align="start"
        flexWrap="wrap"
        gap={3}
        mb={6}
      >
        <Box>
          <HStack gap={3} mb={2}>
            <Activity
              size={23}
              color={colors.orange}
            />

            <Heading size="lg">
              Training Load Monitor
            </Heading>
          </HStack>

          <Text
            color={colors.muted}
            fontSize="sm"
          >
            Compare recent training against
            your historical workload.
          </Text>
        </Box>

        <Badge
          bg={appearance.background}
          color={appearance.color}
          px={3}
          py={2}
          borderRadius="lg"
        >
          {appearance.label}
        </Badge>
      </HStack>

      {/* Workload comparison metrics */}
      <SimpleGrid
        columns={{ base: 1, md: 3 }}
        gap={4}
        mb={6}
      >
        {metrics.map((metric) => (
          <Box
            key={metric.label}
            bg={colors.background}
            border="1px solid"
            borderColor={colors.border}
            borderRadius="xl"
            p={5}
          >
            <Text
              color={colors.muted}
              fontSize="sm"
              mb={2}
            >
              {metric.label}
            </Text>

            <Heading size="xl">
              {metric.value}
            </Heading>
          </Box>
        ))}
      </SimpleGrid>

      {/* Workload advisory */}
      <Box
        bg={appearance.background}
        border="1px solid"
        borderColor={appearance.color}
        borderRadius="xl"
        p={5}
      >
        <HStack
          gap={3}
          align="start"
        >
          <Box pt={1}>
            <StatusIcon
              size={21}
              color={appearance.color}
            />
          </Box>

          <Stack gap={2}>
            <Text
              fontWeight="semibold"
              color={appearance.color}
            >
              {appearance.label}
            </Text>

            <Text
              fontSize="sm"
              color={colors.white}
              lineHeight="1.7"
            >
              {alert.message}
            </Text>
          </Stack>
        </HStack>
      </Box>

      {/* Training history coverage */}
      <SimpleGrid
        columns={{ base: 1, md: 2 }}
        gap={4}
        mt={5}
      >
        <Box>
          <Text
            color={colors.muted}
            fontSize="xs"
          >
            Workouts in last 7 days
          </Text>

          <Text fontWeight="semibold">
            {alert.data_quality.acute_workout_count}
          </Text>
        </Box>

        <Box>
          <Text
            color={colors.muted}
            fontSize="xs"
          >
            Workouts in baseline period
          </Text>

          <Text fontWeight="semibold">
            {alert.data_quality.baseline_workout_count}
          </Text>
        </Box>
      </SimpleGrid>

      {/* Missing training load warning */}
      {alert.data_quality.missing_load_workouts > 0 && (
        <Text
          color="#FBBF24"
          fontSize="sm"
          mt={4}
        >
          {alert.data_quality.missing_load_workouts}
          {" "}workouts have missing training loads.
          The workload comparison is incomplete.
        </Text>
      )}

      {/* Insufficient history information */}
      {!alert.data_quality.has_enough_history && (
        <Text
          color={colors.muted}
          fontSize="sm"
          mt={4}
        >
          Continue uploading activities to build
          a more complete historical training baseline.
        </Text>
      )}

      {/* Supporting information */}
      <Text
        fontSize="xs"
        color={colors.muted}
        lineHeight="1.7"
        mt={5}
      >
        Workload advisories are based on recorded
        heart-rate training load. They are not
        medical diagnoses or validated predictions
        of injury risk. A normal relative load
        does not guarantee that training is safe.
      </Text>
    </Box>
  );
}

export default function WorkloadTrends() {
  const [workouts, setWorkouts] =
    useState<Workout[]>([]);

  const [alert, setAlert] =
    useState<WorkloadAlert | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [alertError, setAlertError] =
    useState("");

  // Changing this value refreshes the D3 chart
  // without resetting the selected time period.
  const [refreshKey, setRefreshKey] =
    useState(0);

  // Retrieve workload advisory and workout history.
  const loadData = useCallback(
    async (showInitialLoading = false) => {
      if (showInitialLoading) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      setError("");
      setAlertError("");

      try {
        const [
          workoutResult,
          alertResult,
        ] = await Promise.allSettled([
          apiRequest("/workouts"),
          apiRequest("/analytics/workload-alert"),
        ]);

        // Workout history is used by TrainingInsights.
        if (workoutResult.status === "fulfilled") {
          setWorkouts(
            workoutResult.value.workouts ?? []
          );
        } else {
          setError(
            workoutResult.reason instanceof Error
              ? workoutResult.reason.message
              : "Unable to load workout history."
          );
        }

        // Workload advisory.
        if (alertResult.status === "fulfilled") {
          setAlert(alertResult.value);
        } else {
          setAlert(null);

          setAlertError(
            alertResult.reason instanceof Error
              ? alertResult.reason.message
              : "Unable to load workload advisory."
          );
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load workload data."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  // Initial page load.
  useEffect(() => {
    void loadData(true);
  }, [loadData]);

  // Refresh advisory, workout history, and D3 chart.
  async function refreshAll() {
    if (refreshing || loading) return;

    setRefreshKey(
      (previous) => previous + 1
    );

    await loadData();
  }

  return (
    <Stack
      gap={7}
      color={colors.white}
      w="100%"
      minW={0}
    >
      {/* Page heading */}
      <HStack
        justify="space-between"
        align="start"
        flexWrap="wrap"
        gap={4}
      >
        <Box>
          <Heading size="2xl">
            Workload Trends
          </Heading>

          <Text
            color={colors.muted}
            mt={2}
          >
            Monitor your training workload
            across all activities.
          </Text>
        </Box>

        <Button
          type="button"
          variant="outline"
          borderColor={colors.border}
          color={colors.white}
          disabled={refreshing || loading}
          loading={refreshing}
          _hover={{
            bg: colors.surfaceHover,
          }}
          onClick={() => void refreshAll()}
        >
          <RefreshCw size={16} />

          Refresh
        </Button>
      </HStack>

      {/* Initial loading state */}
      {loading && (
        <HStack
          gap={3}
          py={5}
          color={colors.muted}
        >
          <Spinner color={colors.orange} />

          <Text>
            Loading workload data...
          </Text>
        </HStack>
      )}

      {!loading && (
        <>
          {/* Training load monitor */}
          {alert && (
            <WorkloadAlertCard alert={alert} />
          )}

          {/* Independent advisory error */}
          {alertError && (
            <Box
              {...cardStyle}
              p={5}
            >
              <HStack
                gap={3}
                align="start"
              >
                <AlertTriangle
                  size={20}
                  color="#FBBF24"
                />

                <Box flex="1">
                  <Text
                    color="#FBBF24"
                    fontWeight="semibold"
                    fontSize="sm"
                  >
                    Workload monitor unavailable
                  </Text>

                  <Text
                    color={colors.muted}
                    fontSize="sm"
                    mt={2}
                    role="alert"
                  >
                    {alertError}
                  </Text>
                </Box>
              </HStack>
            </Box>
          )}

          {/* D3.js workload visualization */}
          <WorkloadChart
            initialPeriod="month"
            refreshKey={refreshKey}
          />

          {/* Workout history error */}
          {error && (
            <Box
              {...cardStyle}
              p={5}
            >
              <Text
                color="#FCA5A5"
                fontSize="sm"
                role="alert"
              >
                {error}
              </Text>

              <Button
                type="button"
                size="sm"
                variant="outline"
                borderColor={colors.border}
                color={colors.white}
                mt={3}
                disabled={refreshing}
                onClick={() => void refreshAll()}
              >
                Try Again
              </Button>
            </Box>
          )}

          {/* Advanced training insights */}
          {!error && workouts.length > 0 && (
            <TrainingInsights
              workouts={workouts}
            />
          )}

          {/* Empty workout history */}
          {!error && workouts.length === 0 && (
            <Box
              {...cardStyle}
              p={7}
              textAlign="center"
            >
              <Stack gap={3} align="center">
                <Activity
                  size={30}
                  color={colors.muted}
                />

                <Heading size="md">
                  No training history yet
                </Heading>

                <Text
                  color={colors.muted}
                  fontSize="sm"
                >
                  Upload your Garmin activities
                  to start building personalized
                  training insights.
                </Text>
              </Stack>
            </Box>
          )}
        </>
      )}
    </Stack>
  );
}
