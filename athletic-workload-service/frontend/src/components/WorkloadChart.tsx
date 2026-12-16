
import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";

import {
  Box,
  Button,
  Flex,
  Heading,
  Text,
  Stack,
  HStack,
  SimpleGrid,
  Spinner,
} from "@chakra-ui/react";

import { apiRequest } from "../lib/api";
import { colors } from "../theme/colors";

type Period = "week" | "month" | "year";

type WorkloadBucket = {
  start_date: string;
  end_date: string;
  label: string;
  load: number;
  activity_count: number;
  distance_meters: number;
  missing_load_count: number;
};

type WorkloadResponse = {
  period: Period;
  aggregation: string;
  start_date: string;
  end_date: string;
  total_load: number;
  average_load: number;
  peak_load: number;
  total_distance_meters: number;
  activity_count: number;
  missing_load_count: number;
  data: WorkloadBucket[];
};

type Props = {
  initialPeriod?: Period;
  refreshKey?: number;
};

const periods: {
  value: Period;
  label: string;
  description: string;
  averageLabel: string;
}[] = [
  {
    value: "week",
    label: "Week",
    description: "Daily workload over the last 7 days",
    averageLabel: "Daily Average",
  },
  {
    value: "month",
    label: "Month",
    description: "Weekly workload over the last 4 weeks",
    averageLabel: "Weekly Average",
  },
  {
    value: "year",
    label: "Year",
    description: "Monthly workload over the last 12 months",
    averageLabel: "Monthly Average",
  },
];

function formatDate(value: string) {
  return new Date(
    `${value}T00:00:00Z`
  ).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatLoad(value: number) {
  return value.toLocaleString("en-US", {
    maximumFractionDigits: 1,
  });
}

export default function WorkloadChart({
  initialPeriod = "week",
  refreshKey = 0,
}: Props) {
  const [period, setPeriod] =
    useState<Period>(initialPeriod);

  const [result, setResult] =
    useState<WorkloadResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const [width, setWidth] = useState(0);

  const [hovered, setHovered] =
    useState<WorkloadBucket | null>(null);

  const containerRef =
    useRef<HTMLDivElement | null>(null);

  const svgRef =
    useRef<SVGSVGElement | null>(null);

  const selectedPeriod = periods.find(
    (item) => item.value === period
  )!;

  // Retrieve aggregated workload from FastAPI.
  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setHovered(null);
    setResult(null);

    async function loadWorkload() {
      try {
        const response: WorkloadResponse =
          await apiRequest(
            `/analytics/workload?period=${period}`
          );

        if (active) {
          setResult(response);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load training workload."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadWorkload();

    return () => {
      active = false;
    };
  }, [period, refreshKey, retry]);

  // Automatically resize the chart.
  useEffect(() => {
    const element = containerRef.current;

    if (!element) return;

    const observer = new ResizeObserver(
      (entries) => {
        const entry = entries[0];

        if (entry) {
          setWidth(entry.contentRect.width);
        }
      }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  // Render the D3 visualization.
  useEffect(() => {
    if (
      !svgRef.current ||
      !result ||
      width <= 0 ||
      loading
    ) {
      return;
    }

    const data = result.data;

    const height = width < 500 ? 250 : 320;

    const margin = {
      top: 25,
      right: 12,
      bottom: 40,
      left: width < 500 ? 42 : 60,
    };

    const innerWidth = Math.max(
      1,
      width - margin.left - margin.right
    );

    const innerHeight =
      height - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current);

    svg.selectAll("*").remove();

    svg
      .attr("width", width)
      .attr("height", height)
      .attr(
        "viewBox",
        `0 0 ${width} ${height}`
      );

    const chart = svg
      .append("g")
      .attr(
        "transform",
        `translate(${margin.left},${margin.top})`
      );

    // Use unique dates as the x-axis domain.
    const x = d3
      .scaleBand<string>()
      .domain(
        data.map((item) => item.start_date)
      )
      .range([0, innerWidth])
      .padding(width < 500 ? 0.25 : 0.35);

    const maxLoad =
      d3.max(data, (item) => item.load) ?? 0;

    const y = d3
      .scaleLinear()
      .domain([0, maxLoad > 0 ? maxLoad * 1.1 : 10])
      .nice()
      .range([innerHeight, 0]);

    // Horizontal grid lines.
    const grid = chart
      .append("g")
      .call(
        d3
          .axisLeft(y)
          .ticks(5)
          .tickSize(-innerWidth)
          .tickFormat(() => "")
      );

    grid.select(".domain").remove();

    grid
      .selectAll("line")
      .attr("stroke", colors.border)
      .attr("stroke-dasharray", "3,4")
      .attr("opacity", 0.7);

    // Y-axis.
    const yAxis = chart
      .append("g")
      .call(
        d3
          .axisLeft(y)
          .ticks(5)
          .tickSize(0)
          .tickPadding(10)
          .tickFormat((value) =>
            d3.format("~s")(Number(value))
          )
      );

    yAxis.select(".domain").remove();

    yAxis
      .selectAll("text")
      .attr("fill", colors.muted)
      .attr("font-size", 11);

    // X-axis labels.
    const labels = new Map(
      data.map((item) => [
        item.start_date,
        item.label,
      ])
    );

    const tickValues =
      width < 500 && period === "year"
        ? data
            .filter((_, index) => index % 2 === 0)
            .map((item) => item.start_date)
        : data.map((item) => item.start_date);

    const xAxis = chart
      .append("g")
      .attr(
        "transform",
        `translate(0,${innerHeight})`
      )
      .call(
        d3
          .axisBottom(x)
          .tickValues(tickValues)
          .tickSize(0)
          .tickPadding(12)
          .tickFormat(
            (value) => labels.get(value) ?? value
          )
      );

    xAxis
      .select(".domain")
      .attr("stroke", colors.border);

    xAxis
      .selectAll("text")
      .attr("fill", colors.muted)
      .attr(
        "font-size",
        width < 500 ? 10 : 12
      );

    // Workload units.
    chart
      .append("text")
      .attr("x", 0)
      .attr("y", -12)
      .attr("fill", colors.muted)
      .attr("font-size", 11)
      .text("Training Load (AU)");

    const barWidth = Math.min(
      x.bandwidth(),
      65
    );

    // Draw animated bars.
    const bars = chart
      .selectAll<SVGRectElement, WorkloadBucket>(
        ".workload-bar"
      )
      .data(data)
      .join("rect")
      .attr("class", "workload-bar")
      .attr(
        "x",
        (item) =>
          (x(item.start_date) ?? 0) +
          (x.bandwidth() - barWidth) / 2
      )
      .attr("width", barWidth)
      .attr("y", innerHeight)
      .attr("height", 0)
      .attr("rx", 4)
      .attr("fill", colors.orange)
      .attr("opacity", 0.9);

    bars
      .transition()
      .duration(450)
      .delay((_, index) => index * 25)
      .attr("y", (item) => y(item.load))
      .attr(
        "height",
        (item) => innerHeight - y(item.load)
      );

    // Mark periods containing missing load data.
    chart
      .selectAll<SVGCircleElement, WorkloadBucket>(
        ".missing-load"
      )
      .data(
        data.filter(
          (item) => item.missing_load_count > 0
        )
      )
      .join("circle")
      .attr("class", "missing-load")
      .attr(
        "cx",
        (item) =>
          (x(item.start_date) ?? 0) +
          x.bandwidth() / 2
      )
      .attr("cy", (item) => y(item.load) - 7)
      .attr("r", 3)
      .attr("fill", "#FBBF24");

    // Transparent interaction areas make zero-load
    // periods selectable as well.
    chart
      .selectAll<SVGRectElement, WorkloadBucket>(
        ".interaction-area"
      )
      .data(data)
      .join("rect")
      .attr("class", "interaction-area")
      .attr(
        "x",
        (item) => x(item.start_date) ?? 0
      )
      .attr("y", 0)
      .attr("width", x.bandwidth())
      .attr("height", innerHeight)
      .attr("fill", "transparent")
      .attr("cursor", "pointer")
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr(
        "aria-label",
        (item) =>
          `${item.label}: ${formatLoad(item.load)} AU, ` +
          `${item.activity_count} activities, ` +
          `${item.missing_load_count} missing loads`
      )
      .on("mouseenter focus", (_, item) => {
        setHovered(item);

        bars.attr("opacity", (bar) =>
          bar.start_date === item.start_date
            ? 1
            : 0.3
        );
      })
      .on("mouseleave blur", () => {
        setHovered(null);
        bars.attr("opacity", 0.9);
      })
      .on("click", (_, item) => {
        setHovered(item);
      })
      .on("keydown", (event, item) => {
        if (
          event.key === "Enter" ||
          event.key === " "
        ) {
          event.preventDefault();
          setHovered(item);
        }

        if (event.key === "Escape") {
          setHovered(null);
          bars.attr("opacity", 0.9);
        }
      });

    return () => {
      svg.selectAll("*").interrupt();
      svg.selectAll("*").remove();
    };
  }, [result, width, loading, period]);

  const metrics = result
    ? [
        {
          label: "Total Workload",
          value: formatLoad(result.total_load),
        },
        {
          label: selectedPeriod.averageLabel,
          value: formatLoad(result.average_load),
        },
        {
          label: "Peak Workload",
          value: formatLoad(result.peak_load),
        },
      ]
    : [];

  return (
    <Box
      bg={colors.surface}
      border="1px solid"
      borderColor={colors.border}
      borderRadius="xl"
      p={{ base: 4, md: 6 }}
      w="100%"
      minW={0}
    >
      <Stack gap={5}>
        {/* Chart heading and period selector */}
        <Flex
          justify="space-between"
          align="center"
          gap={4}
          wrap="wrap"
        >
          <Box>
            <Heading size="lg">
              Training Workload
            </Heading>

            <Text
              color={colors.muted}
              fontSize="sm"
              mt={1}
            >
              {selectedPeriod.description}
            </Text>
          </Box>

          <HStack
            gap={1}
            bg={colors.background}
            border="1px solid"
            borderColor={colors.border}
            borderRadius="lg"
            p={1}
          >
            {periods.map((item) => (
              <Button
                key={item.value}
                size="sm"
                variant="ghost"
                bg={
                  period === item.value
                    ? colors.orange
                    : "transparent"
                }
                color={
                  period === item.value
                    ? colors.white
                    : colors.muted
                }
                aria-pressed={
                  period === item.value
                }
                _hover={{
                  bg:
                    period === item.value
                      ? colors.orangeHover
                      : colors.surfaceHover,
                }}
                onClick={() =>
                  setPeriod(item.value)
                }
              >
                {item.label}
              </Button>
            ))}
          </HStack>
        </Flex>

        {/* Summary statistics */}
        {result && !loading && (
          <SimpleGrid
            columns={{ base: 1, sm: 3 }}
            gap={4}
          >
            {metrics.map((metric) => (
              <Box key={metric.label}>
                <Text
                  color={colors.muted}
                  fontSize="sm"
                  mb={2}
                >
                  {metric.label}
                </Text>

                <HStack align="baseline" gap={2}>
                  <Heading size="2xl">
                    {metric.value}
                  </Heading>

                  <Text
                    fontSize="sm"
                    color={colors.muted}
                  >
                    AU
                  </Text>
                </HStack>
              </Box>
            ))}
          </SimpleGrid>
        )}

        {/* Loading state */}
        {loading && (
          <Flex
            minH="260px"
            align="center"
            justify="center"
            gap={3}
          >
            <Spinner color={colors.orange} />

            <Text color={colors.muted}>
              Loading workload...
            </Text>
          </Flex>
        )}

        {/* Error state */}
        {error && (
          <Stack gap={3} py={5}>
            <Text color="#FCA5A5" role="alert">
              {error}
            </Text>

            <Button
              size="sm"
              variant="outline"
              alignSelf="flex-start"
              borderColor={colors.border}
              color={colors.white}
              onClick={() =>
                setRetry((previous) => previous + 1)
              }
            >
              Try Again
            </Button>
          </Stack>
        )}

        {/* Responsive D3 chart */}
        <Box
          ref={containerRef}
          w="100%"
          minW={0}
          overflow="hidden"
        >
          {!loading && !error && result && (
            <svg
              ref={svgRef}
              style={{
                display: "block",
                width: "100%",
              }}
              aria-label="Training workload bar chart"
            />
          )}
        </Box>

        {/* Interactive data details */}
        {!loading && !error && result && (
          <Box
            bg={colors.background}
            border="1px solid"
            borderColor={colors.border}
            borderRadius="lg"
            p={4}
            minH="100px"
          >
            {hovered ? (
              <Stack gap={2}>
                <Text
                  fontSize="sm"
                  color={colors.muted}
                >
                  {formatDate(hovered.start_date)}

                  {hovered.start_date !==
                    hovered.end_date &&
                    ` – ${formatDate(hovered.end_date)}`}
                </Text>

                <Heading
                  size="lg"
                  color={colors.orange}
                >
                  {formatLoad(hovered.load)} AU
                </Heading>

                <Text
                  fontSize="sm"
                  color={colors.muted}
                >
                  {hovered.activity_count}{" "}
                  {hovered.activity_count === 1
                    ? "activity"
                    : "activities"}
                </Text>

                {hovered.missing_load_count > 0 && (
                  <Text
                    color="#FBBF24"
                    fontSize="xs"
                  >
                    {hovered.missing_load_count}{" "}
                    activities have unavailable
                    training loads.
                  </Text>
                )}
              </Stack>
            ) : (
              <Stack gap={2}>
                <Text
                  fontSize="sm"
                  fontWeight="medium"
                >
                  {formatDate(result.start_date)}
                  {" – "}
                  {formatDate(result.end_date)}
                </Text>

                <Text
                  fontSize="sm"
                  color={colors.muted}
                >
                  {result.activity_count} recorded
                  activities
                </Text>

                <Text
                  fontSize="xs"
                  color={colors.muted}
                >
                  Hover over or select a bar to
                  explore its workload.
                </Text>
              </Stack>
            )}
          </Box>
        )}

        {/* Data quality information */}
        {!loading && !error && result && (
          <Stack gap={2}>
            {result.missing_load_count > 0 && (
              <Text
                color="#FBBF24"
                fontSize="xs"
              >
                {result.missing_load_count} activities
                have missing training loads. Yellow
                markers identify incomplete periods.
              </Text>
            )}

            <Text
              color={colors.muted}
              fontSize="xs"
              lineHeight="1.7"
            >
              Workload is aggregated using UTC dates.
              Periods without recorded workload are
              displayed as zero. Zero recorded load
              does not necessarily indicate a rest day.
              {period === "year" &&
                " The current month may be incomplete."}
            </Text>
          </Stack>
        )}
      </Stack>
    </Box>
  );
}
