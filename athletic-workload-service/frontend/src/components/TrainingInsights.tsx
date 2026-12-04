
import { useMemo } from "react";
import {
  Box, Heading, Text, Stack, HStack,
  SimpleGrid, Badge,
} from "@chakra-ui/react";
import {
  Activity, TrendingUp, TrendingDown,
  Minus, Info, Lightbulb,
} from "lucide-react";
import { colors } from "../theme/colors";

type Workout = {
  id: string;
  start_time: string | null;
  training_load: number | null;
};

type Props = {
  workouts: Workout[];
};

type Status = "increased" | "decreased" | "stable" | "insufficient";

export default function TrainingInsights({ workouts }: Props) {
  const insights = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const recentStart = new Date(today);
    recentStart.setDate(today.getDate() - 6);

    const historicalStart = new Date(today);
    historicalStart.setDate(today.getDate() - 34);

    const historicalEnd = new Date(today);
    historicalEnd.setDate(today.getDate() - 7);

    let recentLoad = 0;
    let historicalLoad = 0;
    let recentActivities = 0;
    let historicalActivities = 0;

    for (const workout of workouts) {
      if (!workout.start_time || workout.training_load == null) continue;

      const date = new Date(workout.start_time);
      if (Number.isNaN(date.getTime())) continue;

      date.setHours(0, 0, 0, 0);

      if (date >= recentStart && date <= today) {
        recentLoad += workout.training_load;
        recentActivities++;
      } else if (
        date >= historicalStart &&
        date <= historicalEnd
      ) {
        historicalLoad += workout.training_load;
        historicalActivities++;
      }
    }

    const historicalWeeklyAverage = historicalLoad / 4;
    let percentageChange: number | null = null;
    let status: Status = "insufficient";

    if (historicalWeeklyAverage > 0 && historicalActivities >= 4) {
      percentageChange =
        ((recentLoad - historicalWeeklyAverage) /
          historicalWeeklyAverage) * 100;

      if (percentageChange > 20) status = "increased";
      else if (percentageChange < -20) status = "decreased";
      else status = "stable";
    }

    return {
      recentLoad,
      historicalWeeklyAverage,
      percentageChange,
      status,
      recentActivities,
    };
  }, [workouts]);

  const configs = {
    increased: {
      label: "Workload Increased",
      color: "orange",
      icon: TrendingUp,
      message:
        "Your recorded workload has increased compared with your historical weekly average. Consider your recent fatigue, recovery, and training consistency.",
    },
    decreased: {
      label: "Workload Decreased",
      color: "blue",
      icon: TrendingDown,
      message:
        "Your recorded workload is lower than your historical average. This could reflect reduced training, recovery, or missing uploaded activities.",
    },
    stable: {
      label: "Relatively Stable",
      color: "green",
      icon: Minus,
      message:
        "Your recent workload is relatively close to your historical weekly average. Continue monitoring your training consistency.",
    },
    insufficient: {
      label: "Limited Training History",
      color: "gray",
      icon: Info,
      message:
        "There is not enough historical training data for a meaningful comparison. Continue uploading Garmin activities.",
    },
  };

  const config = configs[insights.status];
  const StatusIcon = config.icon;

  const change = insights.percentageChange == null
    ? "N/A"
    : `${insights.percentageChange >= 0 ? "+" : ""}${insights.percentageChange.toFixed(1)}%`;

  const metrics = [
    {
      label: "Last 7 Days",
      value: `${insights.recentLoad.toFixed(1)} AU`,
      detail: `${insights.recentActivities} recorded activities`,
    },
    {
      label: "Historical Weekly Average",
      value: `${insights.historicalWeeklyAverage.toFixed(1)} AU`,
      detail: "Previous 28 days",
    },
    {
      label: "Workload Change",
      value: change,
      detail: "Compared with historical average",
    },
  ];

  return (
    <Stack gap={5} w="100%" color={colors.white}>
      <HStack gap={3}>
        <Lightbulb size={23} color={colors.orange} />
        <Heading size="lg">Training Insights</Heading>
      </HStack>

      <Text color={colors.muted} fontSize="sm">
        Your most recent seven days compared with the preceding 28 days.
      </Text>

      <SimpleGrid columns={{ base: 1, md: 3 }} gap={4}>
        {metrics.map((metric) => (
          <Box
            key={metric.label}
            bg={colors.surface}
            border="1px solid"
            borderColor={colors.border}
            borderRadius="xl"
            p={6}
          >
            <HStack gap={2} mb={3}>
              <Activity size={17} color={colors.orange} />
              <Text color={colors.muted} fontSize="sm">
                {metric.label}
              </Text>
            </HStack>
            <Heading size="xl">{metric.value}</Heading>
            <Text fontSize="xs" color={colors.muted} mt={3}>
              {metric.detail}
            </Text>
          </Box>
        ))}
      </SimpleGrid>

      <Box
        bg={colors.surface}
        border="1px solid"
        borderColor={colors.border}
        borderLeft="4px solid"
        borderLeftColor={colors.orange}
        borderRadius="xl"
        p={{ base: 5, md: 6 }}
      >
        <HStack justify="space-between" wrap="wrap" gap={3} mb={4}>
          <HStack gap={3}>
            <StatusIcon size={21} color={colors.orange} />
            <Heading size="md">Workload Assessment</Heading>
          </HStack>
          <Badge colorPalette={config.color} variant="subtle">
            {config.label}
          </Badge>
        </HStack>

        <Text color="#CBD5E1" fontSize="sm" lineHeight="1.8">
          {config.message}
        </Text>
      </Box>

      <Text fontSize="xs" color={colors.muted} lineHeight="1.7">
        These insights describe recorded heart-rate-based training load.
        They do not directly predict injury risk. Missing Garmin
        activities may affect the results.
      </Text>
    </Stack>
  );
}
