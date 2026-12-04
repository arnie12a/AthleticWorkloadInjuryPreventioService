
import { useEffect, useMemo, useState } from "react";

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
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import {
  Activity,
  CalendarDays,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
} from "lucide-react";

import { apiRequest } from "../lib/api";
import TrainingInsights from "../components/TrainingInsights";
import { colors } from "../theme/colors";

type Workout = {
  id: string;
  start_time: string | null;
  training_load: number | null;
};

type DateRange = 7 | 30 | 90;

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

function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatDate(value: string) {
  const [year, month, day] = value
    .split("-")
    .map(Number);

  return new Date(
    year,
    month - 1,
    day
  ).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function workoutDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? null
    : date;
}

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
        label: "Within Baseline Range",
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
      value:
        `${alert.baseline_weekly_load.toFixed(1)} AU`,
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
      bg={colors.surface}
      border="1px solid"
      borderColor={colors.border}
      borderRadius="2xl"
      p={{ base: 5, md: 7 }}
    >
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

  const [range, setRange] =
    useState<DateRange>(30);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [alertError, setAlertError] = useState("");

  async function loadData(
    showInitialLoading = false
  ) {
    if (showInitialLoading) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    setError("");
    setAlertError("");

    try {
      const results = await Promise.allSettled([
        apiRequest("/workouts"),
        apiRequest("/analytics/workload-alert"),
      ]);

      const workoutResult = results[0];
      const alertResult = results[1];

      if (workoutResult.status === "fulfilled") {
        setWorkouts(
          workoutResult.value.workouts ?? []
        );
      } else {
        setError(
          workoutResult.reason instanceof Error
            ? workoutResult.reason.message
            : "Unable to load workouts"
        );
      }

      if (alertResult.status === "fulfilled") {
        setAlert(alertResult.value);
      } else {
        setAlert(null);
        setAlertError(
          alertResult.reason instanceof Error
            ? alertResult.reason.message
            : "Unable to load workload alert"
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadData(true);
  }, []);

  const chartData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const start = new Date(today);
    start.setDate(today.getDate() - range + 1);

    const daily = new Map<string, number>();

    for (let i = 0; i < range; i++) {
      const date = new Date(start);
      date.setDate(start.getDate() + i);

      daily.set(dateKey(date), 0);
    }

    for (const workout of workouts) {
      if (
        !workout.start_time ||
        workout.training_load == null
      ) {
        continue;
      }

      const date = workoutDate(
        workout.start_time
      );

      if (!date) continue;

      const key = dateKey(date);

      if (daily.has(key)) {
        daily.set(
          key,
          (daily.get(key) ?? 0) +
            workout.training_load
        );
      }
    }

    return Array.from(daily.entries()).map(
      ([date, load]) => ({
        date,
        label: formatDate(date),
        load: Number(load.toFixed(2)),
      })
    );
  }, [workouts, range]);

  const filteredWorkouts = useMemo(() => {
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    const start = new Date(today);
    start.setHours(0, 0, 0, 0);
    start.setDate(today.getDate() - range + 1);

    return workouts.filter((workout) => {
      if (!workout.start_time) return false;

      const date = workoutDate(
        workout.start_time
      );

      return (
        date !== null &&
        date >= start &&
        date <= today
      );
    });
  }, [workouts, range]);

  const totalLoad = chartData.reduce(
    (sum, day) => sum + day.load,
    0
  );

  const averageWeeklyLoad =
    totalLoad / (range / 7);

  const stats = [
    {
      label: "Total Training Load",
      value: `${totalLoad.toFixed(1)} AU`,
      icon: Activity,
    },
    {
      label: "Activities",
      value: String(filteredWorkouts.length),
      icon: CalendarDays,
    },
    {
      label: "Average Weekly Workload",
      value:
        `${averageWeeklyLoad.toFixed(1)} AU/week`,
      icon: TrendingUp,
    },
  ];

  return (
    <Stack
      gap={8}
      color={colors.white}
    >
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

          <Text color={colors.muted} mt={2}>
            Monitor your training workload
            across all activities.
          </Text>
        </Box>

        <Button
          variant="outline"
          borderColor={colors.border}
          color={colors.white}
          disabled={refreshing || loading}
          onClick={() => void loadData()}
        >
          <RefreshCw size={16} />
          Refresh
        </Button>
      </HStack>

      {loading && (
        <HStack gap={3}>
          <Spinner color={colors.orange} />
          <Text color={colors.muted}>
            Loading workload data...
          </Text>
        </HStack>
      )}

      {!loading && (
        <>
          {alert && (
            <WorkloadAlertCard alert={alert} />
          )}

          {alertError && (
            <Text
              color="#FCA5A5"
              role="alert"
            >
              Workload monitor: {alertError}
            </Text>
          )}

          <HStack gap={3} wrap="wrap">
            {([7, 30, 90] as DateRange[]).map(
              (days) => (
                <Button
                  key={days}
                  size="sm"
                  bg={
                    range === days
                      ? colors.orange
                      : colors.surface
                  }
                  color={
                    range === days
                      ? colors.white
                      : colors.muted
                  }
                  border="1px solid"
                  borderColor={
                    range === days
                      ? colors.orange
                      : colors.border
                  }
                  _hover={{
                    bg:
                      range === days
                        ? colors.orangeHover
                        : colors.surfaceHover,
                  }}
                  onClick={() => setRange(days)}
                >
                  {days} Days
                </Button>
              )
            )}
          </HStack>

          {error && (
            <Text
              color="#FCA5A5"
              role="alert"
            >
              {error}
            </Text>
          )}

          {!error && (
            <>
              <SimpleGrid
                columns={{ base: 1, md: 3 }}
                gap={4}
              >
                {stats.map(
                  ({ label, value, icon: Icon }) => (
                    <Box
                      key={label}
                      bg={colors.surface}
                      border="1px solid"
                      borderColor={colors.border}
                      borderRadius="xl"
                      p={6}
                    >
                      <HStack
                        color={colors.muted}
                        gap={2}
                        mb={3}
                      >
                        <Icon
                          size={18}
                          color={colors.orange}
                        />

                        <Text fontSize="sm">
                          {label}
                        </Text>
                      </HStack>

                      <Heading size="xl">
                        {value}
                      </Heading>
                    </Box>
                  )
                )}
              </SimpleGrid>

              <Box
                bg={colors.surface}
                border="1px solid"
                borderColor={colors.border}
                borderRadius="2xl"
                p={{ base: 4, md: 6 }}
              >
                <Heading size="md" mb={2}>
                  Daily Training Load
                </Heading>

                <Text
                  color={colors.muted}
                  fontSize="sm"
                  mb={6}
                >
                  Heart-rate-based training load (AU)
                </Text>

                <Box w="100%" h="350px">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <BarChart
                      data={chartData}
                      margin={{
                        top: 10,
                        right: 10,
                        left: 0,
                        bottom: 10,
                      }}
                    >
                      <CartesianGrid
                        stroke={colors.border}
                        strokeDasharray="3 3"
                        vertical={false}
                      />

                      <XAxis
                        dataKey="label"
                        stroke={colors.muted}
                        tick={{ fontSize: 11 }}
                        minTickGap={25}
                        interval="preserveStartEnd"
                      />

                      <YAxis
                        stroke={colors.muted}
                        tick={{ fontSize: 12 }}
                        allowDecimals={false}
                      />

                      <Tooltip
                        contentStyle={{
                          backgroundColor:
                            colors.surface,
                          border:
                            `1px solid ${colors.border}`,
                          borderRadius: "10px",
                          color: colors.white,
                        }}
                        labelStyle={{
                          color: colors.white,
                        }}
                        formatter={(value) => [
                          `${Number(value).toFixed(1)} AU`,
                          "Training Load",
                        ]}
                      />

                      <Bar
                        dataKey="load"
                        fill={colors.orange}
                        name="Training Load"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={45}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </Box>

                <Text
                  fontSize="xs"
                  color={colors.muted}
                  mt={4}
                >
                  Days without uploaded training-load
                  data are shown as zero.
                </Text>
              </Box>

              <TrainingInsights workouts={workouts} />
            </>
          )}
        </>
      )}
    </Stack>
  );
}
