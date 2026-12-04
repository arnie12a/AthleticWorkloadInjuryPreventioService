
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";

import {
  Activity,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Footprints,
  Bike,
  Mountain,
  Info,
  MapPinned,
  Upload,
} from "lucide-react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import { apiRequest } from "../lib/api";
import { colors } from "../theme/colors";
import { useDistanceUnit } from "../context/DistanceUnitContext";
import { formatDistance } from "../utils/units";

type Workout = {
  id: string;
  filename: string;
  sport: string | null;
  start_time: string | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  training_load: number | null;
};

type WorkloadAlert = {
  status:
    | "normal"
    | "elevated"
    | "high"
    | "insufficient_data";
  message: string;
  acute_load: number;
  baseline_weekly_load: number;
  workload_ratio: number | null;
};

const cardStyle = {
  bg: colors.surface,
  border: "1px solid",
  borderColor: colors.border,
  borderRadius: "xl",
};

function formatDuration(seconds: number | null) {
  if (seconds == null) return "N/A";

  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);

  return hours > 0
    ? `${hours}h ${minutes % 60}m`
    : `${minutes} min`;
}

function displayName(filename: string) {
  return filename
    .replace(/\.fit$/i, "")
    .replace(/_/g, " ");
}

function getSportIcon(sport: string | null) {
  const value = (sport ?? "").toLowerCase();

  if (value.includes("cycl") || value.includes("bik")) {
    return Bike;
  }

  if (value.includes("hik")) {
    return Mountain;
  }

  if (value.includes("run") || value.includes("walk")) {
    return Footprints;
  }

  return Activity;
}

function parseWorkoutDate(value: string | null) {
  if (!value) return null;

  // Backend stores Garmin timestamps as UTC-naive.
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
    ? value
    : `${value}Z`;

  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function getAlertAppearance(
  status: WorkloadAlert["status"]
) {
  switch (status) {
    case "high":
      return {
        title: "High training load",
        color: "#F87171",
        Icon: AlertTriangle,
      };

    case "elevated":
      return {
        title: "Elevated training load",
        color: "#FBBF24",
        Icon: AlertTriangle,
      };

    case "normal":
      return {
        title: "Training load not elevated",
        color: "#86EFAC",
        Icon: CheckCircle2,
      };

    default:
      return {
        title: "Building your training baseline",
        color: colors.muted,
        Icon: Info,
      };
  }
}

export default function Dashboard() {
  const { distanceUnit } = useDistanceUnit();

  const [workouts, setWorkouts] =
    useState<Workout[]>([]);

  const [alert, setAlert] =
    useState<WorkloadAlert | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [alertError, setAlertError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);

      try {
        const [workoutResult, alertResult] =
          await Promise.allSettled([
            apiRequest("/workouts"),
            apiRequest("/analytics/workload-alert"),
          ]);

        if (!active) return;

        if (workoutResult.status === "fulfilled") {
          setWorkouts(
            workoutResult.value.workouts ?? []
          );
        } else {
          setError("Unable to load your activities.");
        }

        if (alertResult.status === "fulfilled") {
          setAlert(alertResult.value);
        } else {
          setAlertError(
            "Training load advisory is unavailable."
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load dashboard"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  const weeklyData = useMemo(() => {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const start = new Date(today);
    start.setUTCDate(today.getUTCDate() - 6);

    const end = new Date(today);
    end.setUTCDate(today.getUTCDate() + 1);

    const daily = new Map<string, number>();

    for (let i = 0; i < 7; i++) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + i);

      daily.set(dateKey(date), 0);
    }

    let totalDistance = 0;
    let totalLoad = 0;
    let activityCount = 0;
    let missingLoads = 0;

    for (const workout of workouts) {
      const date = parseWorkoutDate(
        workout.start_time
      );

      if (!date || date < start || date >= end) {
        continue;
      }

      activityCount += 1;
      totalDistance += workout.distance_meters ?? 0;

      if (workout.training_load == null) {
        missingLoads += 1;
        continue;
      }

      totalLoad += workout.training_load;

      const key = dateKey(date);

      daily.set(
        key,
        (daily.get(key) ?? 0) +
          workout.training_load
      );
    }

    const chartData = Array.from(
      daily.entries()
    ).map(([date, load]) => ({
      date,
      label: new Date(
        `${date}T00:00:00Z`
      ).toLocaleDateString("en-US", {
        weekday: "short",
        timeZone: "UTC",
      }),
      load: Number(load.toFixed(2)),
    }));

    return {
      totalDistance,
      totalLoad,
      activityCount,
      missingLoads,
      chartData,
    };
  }, [workouts]);

  const recentWorkouts = useMemo(() => {
    return [...workouts]
      .sort((a, b) => {
        const aTime =
          parseWorkoutDate(a.start_time)?.getTime() ?? 0;

        const bTime =
          parseWorkoutDate(b.start_time)?.getTime() ?? 0;

        return bTime - aTime;
      })
      .slice(0, 3);
  }, [workouts]);

  if (loading) {
    return (
      <HStack gap={3} color={colors.muted}>
        <Spinner color={colors.orange} />
        <Text>Loading dashboard...</Text>
      </HStack>
    );
  }

  const stats = [
    {
      label: "Training Load",
      value: `${weeklyData.totalLoad.toFixed(0)} AU`,
      icon: Activity,
    },
    {
      label: "Distance",
      value: formatDistance(
        weeklyData.totalDistance,
        distanceUnit,
        1
      ),
      icon: MapPinned,
    },
    {
      label: "Activities",
      value: String(weeklyData.activityCount),
      icon: CalendarDays,
    },
  ];

  const appearance = alert
    ? getAlertAppearance(alert.status)
    : null;

  const StatusIcon = appearance?.Icon;

  return (
    <Stack gap={7} color={colors.white} w="100%" minW={0}>

      {/* Dashboard heading */}
      <Flex
        justify="space-between"
        align="center"
        gap={4}
        wrap="wrap"
      >
        <Box>
          <Heading size="2xl">
            Dashboard
          </Heading>

          <Text color={colors.muted} mt={2}>
            Your training at a glance.
          </Text>
        </Box>

        <Link to="/upload">
          <Button
            bg={colors.orange}
            color={colors.white}
            _hover={{ bg: colors.orangeHover }}
          >
            <Upload size={17} />
            Upload Activity
          </Button>
        </Link>
      </Flex>

      {/* Workload advisory */}
      {alert && appearance && StatusIcon && (
        <Box {...cardStyle} p={5}>
          <HStack gap={3} align="start">
            <Box pt={1}>
              <StatusIcon
                size={23}
                color={appearance.color}
              />
            </Box>

            <Stack gap={2} flex="1">
              <Heading
                size="md"
                color={appearance.color}
              >
                {appearance.title}
              </Heading>

              <Text
                color={colors.white}
                fontSize="sm"
                lineHeight="1.7"
              >
                {alert.message}
              </Text>

              <Text
                fontSize="xs"
                color={colors.muted}
              >
                Based on recorded training load,
                not a prediction of injury risk.
              </Text>

              <Link to="/trends">
                <Text
                  color={colors.orange}
                  fontSize="sm"
                  fontWeight="medium"
                  mt={1}
                >
                  View workload analysis
                </Text>
              </Link>
            </Stack>
          </HStack>
        </Box>
      )}

      {alertError && (
        <Text color={colors.muted} fontSize="sm">
          {alertError}
        </Text>
      )}

      {error && (
        <Text color="#FCA5A5" role="alert">
          {error}
        </Text>
      )}

      {!error && (
        <>
          {/* Weekly overview */}
          <Box>
            <Heading size="lg" mb={4}>
              Last 7 Days
            </Heading>

            <SimpleGrid
              columns={{ base: 1, sm: 3 }}
              gap={4}
            >
              {stats.map(
                ({ label, value, icon: Icon }) => (
                  <Box
                    key={label}
                    {...cardStyle}
                    p={5}
                  >
                    <HStack gap={2} mb={3}>
                      <Icon
                        size={18}
                        color={colors.orange}
                      />

                      <Text
                        color={colors.muted}
                        fontSize="sm"
                      >
                        {label}
                      </Text>
                    </HStack>

                    <Heading size="2xl">
                      {value}
                    </Heading>
                  </Box>
                )
              )}
            </SimpleGrid>
          </Box>

          {/* Weekly training chart */}
          <Box
            {...cardStyle}
            p={{ base: 4, md: 6 }}
            minW={0}
          >
            <Flex
              justify="space-between"
              align="center"
              wrap="wrap"
              gap={3}
              mb={5}
            >
              <Heading size="md">
                Weekly Training Load
              </Heading>

              <Text
                color={colors.muted}
                fontSize="sm"
              >
                Last 7 days
              </Text>
            </Flex>

            <Box w="100%" h="240px" minW={0}>
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={weeklyData.chartData}
                  margin={{
                    top: 10,
                    right: 10,
                    left: 0,
                    bottom: 0,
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
                    tick={{ fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    stroke={colors.muted}
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={45}
                  />

                  <Tooltip
                    contentStyle={{
                      backgroundColor: colors.surface,
                      border: `1px solid ${colors.border}`,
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
                    radius={[4, 4, 0, 0]}
                    maxBarSize={45}
                  />
                </BarChart>
              </ResponsiveContainer>
            </Box>

            <Text
              color={colors.muted}
              fontSize="xs"
              mt={3}
            >
              Recorded training load by day (UTC).
              Days without uploaded load data
              are displayed as zero.
            </Text>

            {weeklyData.missingLoads > 0 && (
              <Text
                color="#FBBF24"
                fontSize="xs"
                mt={2}
              >
                {weeklyData.missingLoads} activities
                have unavailable training loads.
              </Text>
            )}
          </Box>

          {/* Recent activities */}
          <Box>
            <Flex
              justify="space-between"
              align="center"
              mb={4}
            >
              <Heading size="lg">
                Recent Activities
              </Heading>

              <Link to="/activities">
                <Text
                  color={colors.orange}
                  fontSize="sm"
                  fontWeight="medium"
                >
                  View all
                </Text>
              </Link>
            </Flex>

            <Stack gap={3}>
              {recentWorkouts.length === 0 && (
                <Box {...cardStyle} p={6}>
                  <Text color={colors.muted}>
                    No activities yet. Upload a Garmin
                    FIT file to get started.
                  </Text>
                </Box>
              )}

              {recentWorkouts.map((workout) => {
                const Icon = getSportIcon(
                  workout.sport
                );

                const date = parseWorkoutDate(
                  workout.start_time
                );

                return (
                  <Link
                    key={workout.id}
                    to={`/workouts/${workout.id}`}
                  >
                    <Box
                      {...cardStyle}
                      p={4}
                      transition="all 0.2s"
                      _hover={{
                        bg: colors.surfaceHover,
                        borderColor: colors.orange,
                      }}
                    >
                      <HStack gap={4}>
                        <Box
                          p={3}
                          borderRadius="lg"
                          bg="rgba(252,76,2,0.12)"
                          color={colors.orange}
                        >
                          <Icon size={22} />
                        </Box>

                        <Box flex="1" minW={0}>
                          <Text
                            fontWeight="semibold"
                            textTransform="capitalize"
                            overflowWrap="anywhere"
                          >
                            {displayName(
                              workout.filename
                            )}
                          </Text>

                          <Text
                            color={colors.muted}
                            fontSize="sm"
                            mt={1}
                          >
                            {formatDistance(
                              workout.distance_meters,
                              distanceUnit
                            )}
                            {" · "}
                            {formatDuration(
                              workout.duration_seconds
                            )}
                          </Text>

                          <Text
                            color={colors.muted}
                            fontSize="xs"
                            mt={1}
                          >
                            {date
                              ? date.toLocaleDateString(
                                  "en-US",
                                  {
                                    month: "short",
                                    day: "numeric",
                                  }
                                )
                              : "Unknown date"}
                          </Text>
                        </Box>

                        <ChevronRight
                          size={19}
                          color={colors.orange}
                        />
                      </HStack>
                    </Box>
                  </Link>
                );
              })}
            </Stack>
          </Box>
        </>
      )}
    </Stack>
  );
}
