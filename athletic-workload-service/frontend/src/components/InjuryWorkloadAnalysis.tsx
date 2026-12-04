
import { useEffect, useState } from "react";

import {
  Box,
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
  AlertCircle,
  BarChart3,
  CalendarDays,
  TrendingUp,
} from "lucide-react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";

import { apiRequest } from "../lib/api";
import { colors } from "../theme/colors";

type DailyWorkload = {
  date: string;
  load: number;
  workout_count: number;
};

type WorkloadResponse = {
  injury_id: string;
  injury_type: string;
  body_location: string;
  injury_date: string;
  summary: {
    load_7d: number;
    load_14d: number;
    load_28d: number;
    daily_average_28d: number;
    workout_count_28d: number;
    missing_load_workouts: number;
    acwr: number | null;
  };
  daily_workload: DailyWorkload[];
};

type Props = {
  injuryId: string;
};

function formatLoad(value: number) {
  return value.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });
}

function formatChartDate(value: string) {
  const [, month, day] = value.split("-");
  return `${month}/${day}`;
}

export default function InjuryWorkloadAnalysis({
  injuryId,
}: Props) {
  const [data, setData] = useState<WorkloadResponse | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    setLoading(true);
    setData(null);
    setError("");

    apiRequest(`/injuries/${injuryId}/workload`)
      .then((result: WorkloadResponse) => {
        if (active) {
          setData(result);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load injury workload"
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [injuryId]);

  if (loading) {
    return (
      <Box
        bg={colors.surface}
        border="1px solid"
        borderColor={colors.border}
        borderRadius="2xl"
        p={8}
      >
        <HStack gap={3}>
          <Spinner color={colors.orange} />
          <Text color={colors.muted}>
            Analyzing training workload...
          </Text>
        </HStack>
      </Box>
    );
  }

  if (error) {
    return (
      <Box
        bg={colors.surface}
        border="1px solid"
        borderColor={colors.border}
        borderRadius="xl"
        p={6}
      >
        <HStack gap={3}>
          <AlertCircle size={20} color="#FCA5A5" />
          <Text color="#FCA5A5" role="alert">
            {error}
          </Text>
        </HStack>
      </Box>
    );
  }

  if (!data) return null;

  const summary = data.summary;

  const metrics = [
    {
      label: "7-Day Training Load",
      value: `${formatLoad(summary.load_7d)} AU`,
      icon: Activity,
    },
    {
      label: "14-Day Training Load",
      value: `${formatLoad(summary.load_14d)} AU`,
      icon: CalendarDays,
    },
    {
      label: "28-Day Training Load",
      value: `${formatLoad(summary.load_28d)} AU`,
      icon: BarChart3,
    },
    {
      label: "ACWR",
      value:
        summary.acwr !== null
          ? summary.acwr.toFixed(2)
          : "N/A",
      icon: TrendingUp,
    },
  ];

  const hasMissingLoads =
    summary.missing_load_workouts > 0;

  const hasNoWorkouts =
    summary.workout_count_28d === 0;

  return (
    <Stack gap={6} w="100%" minW={0}>
      <Box>
        <HStack gap={3} mb={2}>
          <Activity size={24} color={colors.orange} />

          <Heading size="xl">
            Injury Workload Analysis
          </Heading>
        </HStack>

        <Text color={colors.muted}>
          Analyze your training workload during the
          28 days preceding this injury.
        </Text>
      </Box>

      <SimpleGrid
        columns={{ base: 1, sm: 2, lg: 4 }}
        gap={4}
      >
        {metrics.map(({ label, value, icon: Icon }) => (
          <Box
            key={label}
            bg={colors.surface}
            border="1px solid"
            borderColor={colors.border}
            borderRadius="xl"
            p={5}
          >
            <HStack gap={2} mb={3}>
              <Icon size={18} color={colors.orange} />

              <Text
                color={colors.muted}
                fontSize="sm"
              >
                {label}
              </Text>
            </HStack>

            <Heading
              size="xl"
              color={colors.white}
            >
              {value}
            </Heading>
          </Box>
        ))}
      </SimpleGrid>

      <Box
        bg={colors.surface}
        border="1px solid"
        borderColor={colors.border}
        borderRadius="2xl"
        p={{ base: 4, md: 7 }}
        w="100%"
        minW={0}
      >
        <Flex
          justify="space-between"
          align="center"
          gap={4}
          wrap="wrap"
          mb={6}
        >
          <Box>
            <Heading size="lg">
              Daily Training Load
            </Heading>

            <Text
              color={colors.muted}
              fontSize="sm"
              mt={2}
            >
              Workload during the 28 days before injury
            </Text>
          </Box>

          <HStack gap={2}>
            <Box
              w="10px"
              h="10px"
              borderRadius="sm"
              bg={colors.orange}
            />

            <Text
              fontSize="sm"
              color={colors.muted}
            >
              Training Load (AU)
            </Text>
          </HStack>
        </Flex>

        {hasNoWorkouts ? (
          <Box py={12} textAlign="center">
            <Text color={colors.muted}>
              No workouts with calculated training load
              were found in this period.
            </Text>
          </Box>
        ) : (
          <Box w="100%" h="350px" minW={0}>
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <BarChart
                data={data.daily_workload}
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
                  dataKey="date"
                  tickFormatter={formatChartDate}
                  stroke={colors.muted}
                  tick={{ fontSize: 11 }}
                  minTickGap={20}
                  tickLine={false}
                  axisLine={false}
                />

                <YAxis
                  stroke={colors.muted}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={55}
                />

                <Tooltip
                  labelFormatter={(label) =>
                    String(label)
                  }
                  formatter={(value) => [
                    `${formatLoad(Number(value))} AU`,
                    "Training Load",
                  ]}
                  contentStyle={{
                    backgroundColor: colors.surface,
                    border: `1px solid ${colors.border}`,
                    borderRadius: "12px",
                    color: colors.white,
                  }}
                  labelStyle={{
                    color: colors.white,
                  }}
                  itemStyle={{
                    color: colors.orange,
                  }}
                />

                <Bar
                  dataKey="load"
                  fill={colors.orange}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={35}
                  name="Training Load"
                />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        )}
      </Box>

      <SimpleGrid
        columns={{ base: 1, md: 2 }}
        gap={4}
      >
        <Box
          bg={colors.surface}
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
            Workouts Analyzed
          </Text>

          <Heading size="xl">
            {summary.workout_count_28d}
          </Heading>

          <Text
            color={colors.muted}
            fontSize="xs"
            mt={2}
          >
            Workouts with calculated training load
          </Text>
        </Box>

        <Box
          bg={colors.surface}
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
            Average Daily Training Load
          </Text>

          <Heading size="xl">
            {formatLoad(summary.daily_average_28d)} AU
          </Heading>

          <Text
            color={colors.muted}
            fontSize="xs"
            mt={2}
          >
            Average across all 28 calendar days
          </Text>
        </Box>
      </SimpleGrid>

      {hasMissingLoads && (
        <Box
          border="1px solid"
          borderColor="#F59E0B"
          borderRadius="xl"
          p={5}
        >
          <HStack gap={3} align="start">
            <AlertCircle
              size={20}
              color="#F59E0B"
            />

            <Text
              color={colors.white}
              fontSize="sm"
            >
              {summary.missing_load_workouts} workout(s)
              were excluded because their training
              load could not be calculated.
              These metrics may be incomplete.
            </Text>
          </HStack>
        </Box>
      )}

      <Text
        color={colors.muted}
        fontSize="xs"
        lineHeight="1.7"
      >
        Training load is calculated from Garmin
        heart-rate records using your athlete profile.
        ACWR compares average daily load over 7 days
        with average daily load over 28 days.
        These statistics describe recorded training
        patterns and do not independently predict
        injury risk. Days without recorded workouts
        are displayed as zero.
      </Text>
    </Stack>
  );
}
