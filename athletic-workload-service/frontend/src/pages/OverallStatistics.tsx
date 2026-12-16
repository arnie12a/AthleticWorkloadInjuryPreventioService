
import {
  useEffect,
  useMemo,
  useState,
  useCallback,
} from "react";

import { Link } from "react-router-dom";

import {
  Box,
  Heading,
  Text,
  Stack,
  HStack,
  SimpleGrid,
  Button,
  Flex,
  Spinner,
  Input,
} from "@chakra-ui/react";

import {
  Activity,
  ChevronRight,
  Mountain,
  Footprints,
  Bike,
  RefreshCw,
  Search,
  Plus,
  X,
  Star,
} from "lucide-react";

import { apiRequest } from "../lib/api";
import { colors } from "../theme/colors";

import { useDistanceUnit } from "../context/DistanceUnitContext";
import { formatDistance } from "../utils/units";

type Workout = {
  id: string;
  filename: string;
  is_favorite: boolean;
  sport: string | null;
  start_time: string | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  training_load: number | null;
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

function normalizeSport(sport: string | null) {
  return sport?.trim().toLowerCase() || "other";
}

function formatSport(sport: string) {
  return sport
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getSportIcon(sport: string | null) {
  const value = normalizeSport(sport);

  if (
    value.includes("cycl") ||
    value.includes("bik")
  ) {
    return Bike;
  }

  if (value.includes("hik")) {
    return Mountain;
  }

  if (
    value.includes("run") ||
    value.includes("walk")
  ) {
    return Footprints;
  }

  return Activity;
}

function parseDate(value: string | null) {
  if (!value) return null;

  // Garmin timestamps are stored as UTC-naive
  // values in the backend.
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
    ? value
    : `${value}Z`;

  const date = new Date(normalized);

  return Number.isNaN(date.getTime())
    ? null
    : date;
}

export default function OverallStatistics() {
  const { distanceUnit } = useDistanceUnit();

  const [workouts, setWorkouts] =
    useState<Workout[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [favoriteError, setFavoriteError] = useState("");

  async function toggleFavorite(workout: Workout) {
    if (savingId || refreshing) return;
    setSavingId(workout.id);
    setFavoriteError("");
    try {
      const result = await apiRequest(`/workouts/${workout.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_favorite: !workout.is_favorite }),
      });
      setWorkouts(previous => previous.map(item =>
        item.id === workout.id ? { ...item, is_favorite: result.workout.is_favorite } : item
      ));
    } catch (err) {
      setFavoriteError(err instanceof Error ? err.message : "Unable to update favorite.");
    } finally {
      setSavingId(null);
    }
  }

  const favoriteCount = workouts.filter(w => w.is_favorite).length;
  const [selectedSport, setSelectedSport] =
    useState("all");

  // Retrieve activities from FastAPI
  const loadWorkouts = useCallback(async () => {
    setRefreshing(true);
    setError("");

    try {
      const result = await apiRequest("/workouts");

      setWorkouts(result.workouts ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load activities"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkouts();
  }, [loadWorkouts]);

  // Automatically generate sport filters
  const availableSports = useMemo(() => {
    const sports = new Set<string>();

    for (const workout of workouts) {
      sports.add(normalizeSport(workout.sport));
    }

    return Array.from(sports).sort();
  }, [workouts]);

  // Reset the filter if the selected sport
  // is no longer available.
  useEffect(() => {
    if (
      selectedSport !== "all" &&
      !availableSports.includes(selectedSport)
    ) {
      setSelectedSport("all");
    }
  }, [availableSports, selectedSport]);

  // Search, filter, and sort activities
  const filteredWorkouts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return workouts
      .filter((workout) => {
        const name = displayName(
          workout.filename
        ).toLowerCase();

        const sport = normalizeSport(
          workout.sport
        );

        const matchesSearch =
          query === "" ||
          name.includes(query) ||
          formatSport(sport)
            .toLowerCase()
            .includes(query);

        const matchesSport =
          selectedSport === "all" ||
          sport === selectedSport;

        return matchesSearch && matchesSport && (!favoritesOnly || workout.is_favorite);
      })
      .sort((a, b) => {
        const aTime =
          parseDate(a.start_time)?.getTime() ?? 0;

        const bTime =
          parseDate(b.start_time)?.getTime() ?? 0;

        return bTime - aTime;
      });
  }, [workouts, search, selectedSport, favoritesOnly]);

  // Group filtered activities by month
  const groupedWorkouts = useMemo(() => {
    const groups = new Map<string, Workout[]>();

    for (const workout of filteredWorkouts) {
      const date = parseDate(workout.start_time);

      const month = date
        ? date.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
          })
        : "Unknown Date";

      if (!groups.has(month)) {
        groups.set(month, []);
      }

      groups.get(month)!.push(workout);
    }

    return Array.from(groups.entries());
  }, [filteredWorkouts]);

  function clearFilters() {
    setSearch("");
    setSelectedSport("all");
    setFavoritesOnly(false);
  }

  const hasFilters =
    search.trim() !== "" ||
    selectedSport !== "all" || favoritesOnly;

  return (
    <Stack
      gap={6}
      color={colors.white}
      w="100%"
      minW={0}
    >
      {/* Page heading */}
      <Flex
        justify="space-between"
        align="center"
        gap={4}
        wrap="wrap"
      >
        <Box>
          <Heading size="2xl">
            Activities
          </Heading>

          <Text color={colors.muted} mt={2}>
            Your training history.
          </Text>
        </Box>

        <HStack gap={2}>
          <Button
            size="sm"
            variant="outline"
            borderColor={colors.border}
            color={colors.muted}
            disabled={refreshing || savingId !== null}
            loading={refreshing}
            onClick={() => void loadWorkouts()}
            aria-label="Refresh activities"
            _hover={{
              bg: colors.surfaceHover,
              color: colors.white,
            }}
          >
            <RefreshCw size={16} />
          </Button>

          <Button
            asChild
            size="sm"
            bg={colors.orange}
            color={colors.white}
            _hover={{
              bg: colors.orangeHover,
            }}
          >
            <Link to="/upload">
              <Plus size={17} />
              Upload Activity
            </Link>
          </Button>
        </HStack>
      </Flex>

      <HStack gap={2} flexWrap="wrap">
        <Button size="sm" variant={favoritesOnly ? "outline" : "solid"}
          bg={favoritesOnly ? colors.surface : colors.orange}
          color={colors.white} borderColor={colors.border}
          aria-pressed={!favoritesOnly} onClick={() => setFavoritesOnly(false)}>
          All Activities ({workouts.length})
        </Button>
        <Button size="sm" variant={favoritesOnly ? "solid" : "outline"}
          bg={favoritesOnly ? colors.orange : colors.surface}
          color={colors.white} borderColor={colors.border}
          aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly(true)}>
          <Star size={16} fill={favoritesOnly ? "currentColor" : "none"} />
          Favorites ({favoriteCount})
        </Button>
      </HStack>
      {favoriteError && <Text color="#FCA5A5" role="alert">{favoriteError}</Text>}

      {/* Search bar */}
      <Flex
        align="center"
        gap={3}
        bg={colors.surface}
        border="1px solid"
        borderColor={colors.border}
        borderRadius="xl"
        px={4}
      >
        <Search
          size={19}
          color={colors.muted}
        />

        <Input
          aria-label="Search activities"
          placeholder="Search activities..."
          value={search}
          onChange={(e) =>
            setSearch(e.target.value)
          }
          variant="flushed"
          border="none"
          color={colors.white}
          h="48px"
          px={0}
          _placeholder={{
            color: colors.muted,
          }}
          _focusVisible={{
            outline: "none",
            boxShadow: "none",
          }}
        />

        {search && (
          <Button
            size="xs"
            variant="ghost"
            color={colors.muted}
            onClick={() => setSearch("")}
            aria-label="Clear search"
          >
            <X size={16} />
          </Button>
        )}
      </Flex>

      {/* Sport filters */}
      {!loading && availableSports.length > 0 && (
        <Flex gap={2} wrap="wrap">
          {["all", ...availableSports].map(
            (sport) => {
              const active =
                selectedSport === sport;

              return (
                <Button
                  key={sport}
                  size="sm"
                  borderRadius="full"
                  bg={
                    active
                      ? colors.orange
                      : colors.surface
                  }
                  color={
                    active
                      ? colors.white
                      : colors.muted
                  }
                  border="1px solid"
                  borderColor={
                    active
                      ? colors.orange
                      : colors.border
                  }
                  aria-pressed={active}
                  _hover={{
                    bg: active
                      ? colors.orangeHover
                      : colors.surfaceHover,
                  }}
                  onClick={() =>
                    setSelectedSport(sport)
                  }
                >
                  {sport === "all"
                    ? "All Sports"
                    : formatSport(sport)}
                </Button>
              );
            }
          )}
        </Flex>
      )}

      {/* Loading state */}
      {loading && (
        <HStack
          gap={3}
          py={6}
          color={colors.muted}
        >
          <Spinner color={colors.orange} />

          <Text>
            Loading activities...
          </Text>
        </HStack>
      )}

      {/* Error state */}
      {error && (
        <Box
          {...cardStyle}
          p={5}
          role="alert"
        >
          <Text color="#FCA5A5">
            {error}
          </Text>

          <Button
            mt={3}
            size="sm"
            variant="outline"
            color={colors.white}
            borderColor={colors.border}
            disabled={refreshing}
            onClick={() => void loadWorkouts()}
          >
            Try Again
          </Button>
        </Box>
      )}

      {!loading && !error && (
        <>
          {/* Activity count */}
          <Flex
            justify="space-between"
            align="center"
            gap={3}
          >
            <Text
              color={colors.muted}
              fontSize="sm"
            >
              {filteredWorkouts.length}
              {filteredWorkouts.length === 1
                ? " activity"
                : " activities"}

              {hasFilters &&
                ` of ${workouts.length}`}
            </Text>

            {hasFilters && (
              <Button
                size="xs"
                variant="ghost"
                color={colors.orange}
                onClick={clearFilters}
              >
                Clear Filters
              </Button>
            )}
          </Flex>

          {/* No uploaded workouts */}
          {workouts.length === 0 && (
            <Box
              {...cardStyle}
              p={10}
              textAlign="center"
            >
              <Stack gap={4} align="center">
                <Activity
                  size={36}
                  color={colors.muted}
                />

                <Heading size="md">
                  No activities yet
                </Heading>

                <Text
                  color={colors.muted}
                  fontSize="sm"
                >
                  Upload your first Garmin FIT file
                  to start tracking your training.
                </Text>

                <Button
                  asChild
                  bg={colors.orange}
                  color={colors.white}
                  _hover={{
                    bg: colors.orangeHover,
                  }}
                >
                  <Link to="/upload">
                    <Plus size={17} />
                    Upload Activity
                  </Link>
                </Button>
              </Stack>
            </Box>
          )}

          {/* No matching search results */}
          {workouts.length > 0 &&
            filteredWorkouts.length === 0 && (
              <Box
                {...cardStyle}
                p={8}
                textAlign="center"
              >
                <Stack gap={3} align="center">
                  <Search
                    size={28}
                    color={colors.muted}
                  />

                  <Heading size="md">
                    {favoritesOnly && favoriteCount === 0 ? "No favorite activities yet" : "No matching activities"}
                  </Heading>

                  <Text
                    color={colors.muted}
                    fontSize="sm"
                  >
                    {favoritesOnly && favoriteCount === 0 ? "Star an activity to save it to your favorites." : "Try a different search or sport filter."}
                  </Text>

                  <Button
                    size="sm"
                    variant="outline"
                    borderColor={colors.border}
                    color={colors.white}
                    onClick={clearFilters}
                  >
                    Clear Filters
                  </Button>
                </Stack>
              </Box>
            )}

          {/* Activity history */}
          {groupedWorkouts.map(
            ([month, activities]) => (
              <Stack key={month} gap={3}>
                <Heading
                  size="sm"
                  color={colors.muted}
                  fontWeight="medium"
                  mt={2}
                >
                  {month}
                </Heading>

                {activities.map((workout) => {
                  const Icon = getSportIcon(
                    workout.sport
                  );

                  const date = parseDate(
                    workout.start_time
                  );

                  const metrics = [
                    {
                      label: "Distance",
                      value: formatDistance(
                        workout.distance_meters,
                        distanceUnit
                      ),
                    },
                    {
                      label: "Duration",
                      value: formatDuration(
                        workout.duration_seconds
                      ),
                    },
                    {
                      label: "Training Load",
                      value:
                        workout.training_load != null
                          ? `${workout.training_load.toFixed(1)} AU`
                          : "N/A",
                    },
                  ];

                  return (
                    <Box key={workout.id} {...cardStyle} p={{ base: 4, md: 5 }}
                      position="relative" transition="all 0.2s"
                      _hover={{ bg: colors.surfaceHover, borderColor: colors.orange }}>
                      <Link to={`/workouts/${workout.id}`} style={{ display: "block" }}>
                        <HStack
                          gap={3}
                          align="center"
                        >
                          {/* Activity icon */}
                          <Box
                            bg="rgba(252,76,2,0.12)"
                            color={colors.orange}
                            p={3}
                            borderRadius="lg"
                            flexShrink={0}
                          >
                            <Icon size={21} />
                          </Box>

                          {/* Activity information */}
                          <Box flex="1" minW={0}>
                            <Text
                              fontWeight="semibold"
                              fontSize="md"
                              textTransform="capitalize"
                              overflowWrap="anywhere"
                            >
                              {displayName(
                                workout.filename
                              )}
                            </Text>

                            <Text
                              color={colors.muted}
                              fontSize="xs"
                              mt={1}
                            >
                              {formatSport(
                                normalizeSport(
                                  workout.sport
                                )
                              )}

                              {" · "}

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

                          <Box w="36px" flexShrink={0} />
                          <ChevronRight
                            size={18}
                            color={colors.muted}
                          />
                        </HStack>

                        {/* Essential metrics */}
                        <SimpleGrid
                          columns={3}
                          gap={3}
                          mt={4}
                          pt={3}
                          borderTop="1px solid"
                          borderColor={colors.border}
                        >
                          {metrics.map((metric) => (
                            <Box
                              key={metric.label}
                              minW={0}
                            >
                              <Text
                                color={colors.muted}
                                fontSize="xs"
                              >
                                {metric.label}
                              </Text>

                              <Text
                                fontWeight="semibold"
                                fontSize="sm"
                                mt={1}
                              >
                                {metric.value}
                              </Text>
                            </Box>
                          ))}
                        </SimpleGrid>
                      </Link>
                      <Button type="button" size="sm" variant="ghost"
                        position="absolute" top={{ base: 5, md: 6 }} right={{ base: 10, md: 11 }}
                        color={workout.is_favorite ? "#FBBF24" : colors.muted}
                        aria-label={workout.is_favorite ? "Remove from favorites" : "Add to favorites"}
                        aria-pressed={workout.is_favorite}
                        disabled={savingId !== null || refreshing}
                        onClick={() => void toggleFavorite(workout)}>
                        {savingId === workout.id ? <Spinner size="xs" /> :
                          <Star size={20} fill={workout.is_favorite ? "currentColor" : "none"} />}
                      </Button>
                    </Box>
                  );
                })}
              </Stack>
            )
          )}
        </>
      )}
    </Stack>
  );
}
