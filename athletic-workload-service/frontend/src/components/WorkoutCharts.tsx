
import { useMemo } from "react";

import {
  Box,
  Heading,
  Text,
  Stack,
  HStack,
} from "@chakra-ui/react";

import {
  HeartPulse,
  Mountain,
  Gauge,
} from "lucide-react";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

type WorkoutRecord = {
  timestamp: string | null;
  heart_rate: number | null;
  altitude: number | null;
  speed: number | null;
};

type Props = {
  records: WorkoutRecord[];
};

type Metric = "heart_rate" | "altitude" | "speed";

export default function WorkoutCharts({ records }: Props) {
  const chartData = useMemo(() => {
    const valid = records
      .filter((record) => record.timestamp !== null)
      .map((record) => ({
        ...record,
        time: new Date(record.timestamp!).getTime(),
      }))
      .filter((record) => Number.isFinite(record.time))
      .sort((a, b) => a.time - b.time);

    if (valid.length === 0) {
      return [];
    }

    const startTime = valid[0].time;

    return valid.map((record) => ({
      minute: Number(
        ((record.time - startTime) / 60000).toFixed(2)
      ),

      heart_rate: record.heart_rate,

      altitude: record.altitude,

      speed:
        record.speed !== null
          ? Number((record.speed * 3.6).toFixed(2))
          : null,
    }));
  }, [records]);

  const charts: {
    title: string;
    metric: Metric;
    unit: string;
    color: string;
    icon: typeof HeartPulse;
  }[] = [
    {
      title: "Heart Rate",
      metric: "heart_rate",
      unit: "BPM",
      color: "#FC4C02",
      icon: HeartPulse,
    },
    {
      title: "Elevation",
      metric: "altitude",
      unit: "m",
      color: "#94A3B8",
      icon: Mountain,
    },
    {
      title: "Speed",
      metric: "speed",
      unit: "km/h",
      color: "#22C55E",
      icon: Gauge,
    },
  ];

  return (
    <Stack gap={6} width="100%">
      <Heading size="lg" color="white">
        Workout Analytics
      </Heading>

      {charts.map((chart) => {
        const Icon = chart.icon;

        const hasData = chartData.some(
          (record) => record[chart.metric] !== null
        );

        return (
          <Box
            key={chart.metric}
            width="100%"
            minWidth={0}
            bg="#152033"
            border="1px solid"
            borderColor="#29394f"
            borderRadius="2xl"
            p={{ base: 4, md: 6 }}
          >
            <HStack gap={3} mb={2}>
              <Icon size={20} color={chart.color} />

              <Heading size="md" color="white">
                {chart.title}
              </Heading>
            </HStack>

            <Text
              fontSize="sm"
              color="#94a3b8"
              mb={6}
            >
              {chart.title} over workout duration
            </Text>

            {!hasData ? (
              <Text color="#94a3b8">
                No {chart.title.toLowerCase()} data available.
              </Text>
            ) : (
              <Box width="100%" height="320px" minWidth={0}>
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <LineChart
                    data={chartData}
                    margin={{
                      top: 10,
                      right: 25,
                      left: 0,
                      bottom: 10,
                    }}
                  >
                    <CartesianGrid
                      stroke="#334155"
                      strokeDasharray="3 3"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="minute"
                      type="number"
                      domain={["dataMin", "dataMax"]}
                      stroke="#94a3b8"
                      tick={{ fontSize: 12 }}
                      tickFormatter={(value) =>
                        `${Math.round(value)}m`
                      }
                      minTickGap={30}
                    />

                    <YAxis
                      stroke="#94a3b8"
                      tick={{ fontSize: 12 }}
                      width={60}
                      domain={["auto", "auto"]}
                    />

                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#152033",
                        border: "1px solid #34435a",
                        borderRadius: "10px",
                        color: "#ffffff",
                      }}
                      labelStyle={{
                        color: "#ffffff",
                      }}
                      labelFormatter={(label) =>
                        `${Number(label).toFixed(1)} minutes`
                      }
                      formatter={(value) => [
                        `${Number(value).toFixed(1)} ${chart.unit}`,
                        chart.title,
                      ]}
                    />

                    <Line
                      type="monotone"
                      dataKey={chart.metric}
                      stroke={chart.color}
                      strokeWidth={2}
                      dot={false}
                      connectNulls={false}
                      isAnimationActive={false}
                      activeDot={{
                        r: 5,
                        strokeWidth: 2,
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            )}
          </Box>
        );
      })}
    </Stack>
  );
}
