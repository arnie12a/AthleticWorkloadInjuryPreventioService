
import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";

import {
  Box,
  Button,
  Heading,
  Text,
  SimpleGrid,
  Stack,
  HStack,
  Spinner,
  Badge,
  Textarea,
} from "@chakra-ui/react";

import {
  ArrowLeft,
  Star,
  Pencil,
  Trash2,
  HeartPulse,
  Mountain,
  Clock3,
  MapPinned,
  Activity,
  CalendarDays,
  Gauge,
  Timer,
  ChevronDown,
  ChevronUp,
  ChartNoAxesCombined,
} from "lucide-react";

import { apiRequest } from "../lib/api";
import { colors } from "../theme/colors";

import RouteMap from "../components/RouteMap";
import WorkoutCharts from "../components/WorkoutCharts";

import { useDistanceUnit } from "../context/DistanceUnitContext";

import {
  formatDistance,
  formatSpeed,
  formatPace,
} from "../utils/units";

type Workout = {
  id: string;
  filename: string;
  description: string | null;
  is_favorite: boolean;
  sport: string | null;
  start_time: string | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  avg_heart_rate: number | null;
  max_heart_rate: number | null;
  total_ascent: number | null;
  training_load: number | null;
};

type RecordPoint = {
  timestamp: string | null;
  heart_rate: number | null;
  altitude: number | null;
  speed: number | null;
  latitude: number | null;
  longitude: number | null;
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

function formatWorkoutDate(value: string | null) {
  if (!value) return "Unknown date";

  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
    ? value
    : `${value}Z`;

  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function displayName(filename: string) {
  return filename
    .replace(/\.fit$/i, "")
    .replace(/_/g, " ");
}

function formatSport(sport: string | null) {
  return (sport || "Activity")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function WorkoutDetails() {
  const { workoutId } = useParams<{ workoutId: string }>();

  const navigate = useNavigate();
  const { distanceUnit } = useDistanceUnit();

  const [workout, setWorkout] = useState<Workout | null>(null);
  const [records, setRecords] = useState<RecordPoint[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recordsError, setRecordsError] = useState("");

  const [showMoreStats, setShowMoreStats] = useState(false);
  const [showCharts, setShowCharts] = useState(false);

  // Workout management states
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Update workout description or favorite status
  async function updateWorkout(changes: {
    description?: string | null;
    is_favorite?: boolean;
  }) {
    if (!workoutId || busy) return;

    setBusy(true);
    setActionError("");
    setNotice("");

    try {
      const result = await apiRequest(
        `/workouts/${workoutId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(changes),
        }
      );

      setWorkout(result.workout);

      if ("description" in changes) {
        setEditing(false);
        setNotice("Description saved successfully.");
      } else if ("is_favorite" in changes) {
        setNotice(
          changes.is_favorite
            ? "Activity added to favorites."
            : "Activity removed from favorites."
        );
      }
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to update activity."
      );
    } finally {
      setBusy(false);
    }
  }

  // Permanently delete workout
  async function deleteWorkout() {
    if (!workoutId || busy || !confirmDelete) return;

    setBusy(true);
    setActionError("");
    setNotice("");

    try {
      await apiRequest(`/workouts/${workoutId}`, {
        method: "DELETE",
      });

      navigate("/activities", { replace: true });
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to delete activity."
      );
    } finally {
      setBusy(false);
    }
  }

  // Retrieve workout information
  useEffect(() => {
    if (!workoutId) {
      setError("Missing workout ID");
      setLoading(false);
      return;
    }

    let active = true;

    setLoading(true);
    setError("");
    setRecordsError("");
    setWorkout(null);
    setRecords([]);

    setEditing(false);
    setDraft("");
    setConfirmDelete(false);
    setActionError("");
    setNotice("");

    setShowMoreStats(false);
    setShowCharts(false);

    async function loadWorkout() {
      try {
        const [workoutResult, recordsResult] =
          await Promise.allSettled([
            apiRequest(`/workouts/${workoutId}`),
            apiRequest(`/workouts/${workoutId}/records`),
          ]);

        if (!active) return;

        if (workoutResult.status === "fulfilled") {
          setWorkout(workoutResult.value);
        } else {
          setError(
            workoutResult.reason instanceof Error
              ? workoutResult.reason.message
              : "Unable to load workout"
          );
        }

        if (recordsResult.status === "fulfilled") {
          setRecords(
            recordsResult.value.records ?? []
          );
        } else {
          setRecordsError(
            "Unable to load detailed workout records."
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load workout"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadWorkout();

    return () => {
      active = false;
    };
  }, [workoutId]);

  // Loading state
  if (loading) {
    return (
      <HStack gap={3} color={colors.muted}>
        <Spinner color={colors.orange} />
        <Text>Loading activity...</Text>
      </HStack>
    );
  }

  // Error state
  if (error || !workout) {
    return (
      <Stack gap={5}>
        <Link to="/activities">
          <HStack gap={2} color={colors.orange}>
            <ArrowLeft size={17} />
            <Text fontSize="sm">
              Back to activities
            </Text>
          </HStack>
        </Link>

        <Box {...cardStyle} p={6}>
          <Text color="#FCA5A5" role="alert">
            {error || "Workout not found."}
          </Text>
        </Box>
      </Stack>
    );
  }

  // Calculate average speed in meters per second
  const averageSpeed =
    workout.distance_meters != null &&
    workout.duration_seconds != null &&
    workout.duration_seconds > 0
      ? workout.distance_meters /
        workout.duration_seconds
      : null;

  // Convert elevation based on distance preference
  const elevationGain =
    workout.total_ascent != null
      ? distanceUnit === "mi"
        ? `${(workout.total_ascent * 3.28084).toFixed(0)} ft`
        : `${workout.total_ascent.toFixed(0)} m`
      : "N/A";

  // Check whether a GPS route is available
  const hasGPS =
    records.filter(
      (record) =>
        record.latitude != null &&
        record.longitude != null &&
        Number.isFinite(record.latitude) &&
        Number.isFinite(record.longitude) &&
        Math.abs(record.latitude) <= 90 &&
        Math.abs(record.longitude) <= 180
    ).length >= 2;

  // Essential statistics shown by default
  const primaryStats = [
    {
      label: "Distance",
      value: formatDistance(
        workout.distance_meters,
        distanceUnit
      ),
      icon: MapPinned,
    },
    {
      label: "Duration",
      value: formatDuration(
        workout.duration_seconds
      ),
      icon: Clock3,
    },
    {
      label: "Average Heart Rate",
      value:
        workout.avg_heart_rate != null
          ? `${workout.avg_heart_rate} BPM`
          : "N/A",
      icon: HeartPulse,
    },
    {
      label: "Training Load",
      value:
        workout.training_load != null
          ? `${workout.training_load.toFixed(1)} AU`
          : "N/A",
      icon: Activity,
    },
  ];

  // Additional statistics shown when expanded
  const secondaryStats = [
    {
      label: "Average Pace",
      value: formatPace(
        averageSpeed,
        distanceUnit
      ),
      icon: Timer,
    },
    {
      label: "Average Speed",
      value: formatSpeed(
        averageSpeed,
        distanceUnit
      ),
      icon: Gauge,
    },
    {
      label: "Maximum Heart Rate",
      value:
        workout.max_heart_rate != null
          ? `${workout.max_heart_rate} BPM`
          : "N/A",
      icon: HeartPulse,
    },
    {
      label: "Elevation Gain",
      value: elevationGain,
      icon: Mountain,
    },
  ];

  return (
    <Stack
      gap={6}
      color={colors.white}
      w="100%"
      minW={0}
    >
      {/* Back navigation */}
      <Link to="/activities">
        <HStack gap={2} color={colors.orange}>
          <ArrowLeft size={17} />

          <Text fontSize="sm">
            Back to activities
          </Text>
        </HStack>
      </Link>

      {/* Activity heading */}
      <Box>
        <HStack gap={3} mb={3} flexWrap="wrap">
          <Badge
            colorPalette="orange"
            variant="subtle"
          >
            {formatSport(workout.sport)}
          </Badge>

          <HStack color={colors.muted} gap={2}>
            <CalendarDays size={15} />

            <Text fontSize="sm">
              {formatWorkoutDate(workout.start_time)}
            </Text>
          </HStack>

          {workout.is_favorite && (
            <Badge colorPalette="yellow">
              <Star size={12} fill="currentColor" />
              Favorite
            </Badge>
          )}
        </HStack>

        <HStack
          justify="space-between"
          align="start"
          flexWrap="wrap"
          gap={4}
        >
          <Box minW={0}>
            <Heading
              size="2xl"
              textTransform="capitalize"
              overflowWrap="anywhere"
            >
              {displayName(workout.filename)}
            </Heading>

            <Text
              color={colors.muted}
              fontSize="sm"
              mt={2}
            >
              Garmin recorded activity
            </Text>
          </Box>

          {/* Favorite button */}
          <Button
            type="button"
            variant="outline"
            borderColor={
              workout.is_favorite
                ? "#FBBF24"
                : colors.border
            }
            color={
              workout.is_favorite
                ? "#FBBF24"
                : colors.muted
            }
            disabled={busy || confirmDelete}
            aria-pressed={workout.is_favorite}
            _hover={{
              bg: colors.surfaceHover,
              borderColor: "#FBBF24",
              color: "#FBBF24",
            }}
            onClick={() =>
              void updateWorkout({
                is_favorite: !workout.is_favorite,
              })
            }
          >
            <Star
              size={18}
              fill={
                workout.is_favorite
                  ? "currentColor"
                  : "none"
              }
            />

            {workout.is_favorite
              ? "Favorited"
              : "Add to favorites"}
          </Button>
        </HStack>
      </Box>

      {/* Action feedback */}
      {actionError && !confirmDelete && (
        <Box
          bg="rgba(239,68,68,0.08)"
          border="1px solid"
          borderColor="#FCA5A5"
          borderRadius="lg"
          p={3}
        >
          <Text
            color="#FCA5A5"
            fontSize="sm"
            role="alert"
          >
            {actionError}
          </Text>
        </Box>
      )}

      {notice && (
        <Box
          bg="rgba(34,197,94,0.08)"
          border="1px solid"
          borderColor="#166534"
          borderRadius="lg"
          p={3}
        >
          <Text
            color="#86EFAC"
            fontSize="sm"
            role="status"
          >
            {notice}
          </Text>
        </Box>
      )}

      {/* Activity description */}
      <Box
        {...cardStyle}
        p={{ base: 4, md: 6 }}
      >
        <HStack
          justify="space-between"
          align="center"
          mb={3}
        >
          <Heading size="md">
            Activity Description
          </Heading>

          {!editing && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              color={colors.orange}
              disabled={busy || confirmDelete}
              _hover={{
                bg: colors.surfaceHover,
              }}
              onClick={() => {
                setDraft(workout.description ?? "");
                setEditing(true);
                setActionError("");
                setNotice("");
              }}
            >
              <Pencil size={16} />

              {workout.description
                ? "Edit"
                : "Add description"}
            </Button>
          )}
        </HStack>

        {editing ? (
          <Stack gap={3}>
            <Textarea
              value={draft}
              onChange={(e) =>
                setDraft(e.target.value)
              }
              maxLength={5000}
              rows={4}
              disabled={busy}
              aria-label="Activity description"
              placeholder="How did the activity go? Record your thoughts, achievements, or anything worth remembering."
              bg={colors.background}
              borderColor={colors.border}
              color={colors.white}
              _focusVisible={{
                borderColor: colors.orange,
              }}
            />

            <Text
              fontSize="xs"
              color={colors.muted}
              textAlign="right"
            >
              {draft.length}/5000
            </Text>

            <HStack
              justify="flex-end"
              flexWrap="wrap"
            >
              <Button
                type="button"
                variant="outline"
                borderColor={colors.border}
                color={colors.white}
                disabled={busy}
                onClick={() => {
                  setEditing(false);
                  setActionError("");
                }}
              >
                Cancel
              </Button>

              <Button
                type="button"
                bg={colors.orange}
                color={colors.white}
                disabled={busy}
                _hover={{
                  bg: colors.orangeHover,
                }}
                onClick={() =>
                  void updateWorkout({
                    description: draft.trim() || null,
                  })
                }
              >
                {busy ? (
                  <>
                    <Spinner size="sm" />
                    Saving...
                  </>
                ) : (
                  "Save description"
                )}
              </Button>
            </HStack>
          </Stack>
        ) : (
          <Text
            color={
              workout.description
                ? colors.white
                : colors.muted
            }
            fontSize="sm"
            lineHeight="1.8"
            whiteSpace="pre-wrap"
            overflowWrap="anywhere"
          >
            {workout.description ||
              "No description added."}
          </Text>
        )}
      </Box>

      {/* Workout summary */}
      <Box
        {...cardStyle}
        p={{ base: 5, md: 7 }}
      >
        <Heading size="md" mb={6}>
          Workout Summary
        </Heading>

        <SimpleGrid
          columns={{ base: 2, lg: 4 }}
          gap={{ base: 5, md: 7 }}
        >
          {primaryStats.map(
            ({ label, value, icon: Icon }) => (
              <Box key={label} minW={0}>
                <HStack
                  gap={2}
                  color={colors.muted}
                  mb={2}
                >
                  <Icon
                    size={17}
                    color={colors.orange}
                  />

                  <Text fontSize="sm">
                    {label}
                  </Text>
                </HStack>

                <Heading
                  size="xl"
                  overflowWrap="anywhere"
                >
                  {value}
                </Heading>
              </Box>
            )
          )}
        </SimpleGrid>

        {/* Expand additional statistics */}
        <Box
          mt={6}
          pt={4}
          borderTop="1px solid"
          borderColor={colors.border}
        >
          <Button
            type="button"
            variant="ghost"
            color={colors.orange}
            w="100%"
            justifyContent="space-between"
            px={0}
            aria-expanded={showMoreStats}
            aria-controls="additional-workout-stats"
            _hover={{
              bg: "transparent",
              color: colors.orangeHover,
            }}
            onClick={() =>
              setShowMoreStats(
                (previous) => !previous
              )
            }
          >
            {showMoreStats
              ? "Hide additional statistics"
              : "View additional statistics"}

            {showMoreStats ? (
              <ChevronUp size={18} />
            ) : (
              <ChevronDown size={18} />
            )}
          </Button>

          {showMoreStats && (
            <Box id="additional-workout-stats">
              <SimpleGrid
                columns={{ base: 2, lg: 4 }}
                gap={6}
                mt={5}
                pb={2}
              >
                {secondaryStats.map(
                  ({ label, value, icon: Icon }) => (
                    <Box key={label} minW={0}>
                      <HStack
                        gap={2}
                        color={colors.muted}
                        mb={2}
                      >
                        <Icon
                          size={16}
                          color={colors.orange}
                        />

                        <Text fontSize="sm">
                          {label}
                        </Text>
                      </HStack>

                      <Heading
                        size="lg"
                        overflowWrap="anywhere"
                      >
                        {value}
                      </Heading>
                    </Box>
                  )
                )}
              </SimpleGrid>

              <Text
                color={colors.muted}
                fontSize="xs"
                mt={5}
              >
                Average speed and pace are calculated
                using total distance and recorded
                workout duration.
              </Text>
            </Box>
          )}
        </Box>
      </Box>

      {/* GPS route */}
      {hasGPS && (
        <Box
          {...cardStyle}
          overflow="hidden"
        >
          <Box p={5}>
            <HStack gap={2}>
              <MapPinned
                size={20}
                color={colors.orange}
              />

              <Heading size="md">
                Activity Route
              </Heading>
            </HStack>
          </Box>

          <RouteMap records={records} />
        </Box>
      )}

      {/* No GPS route available */}
      {!hasGPS && !recordsError && (
        <HStack
          gap={2}
          color={colors.muted}
          px={1}
        >
          <MapPinned size={16} />

          <Text fontSize="sm">
            No GPS route recorded for this activity.
          </Text>
        </HStack>
      )}

      {/* Detailed records error */}
      {recordsError && (
        <Text
          color="#FBBF24"
          fontSize="sm"
          role="alert"
        >
          {recordsError}
        </Text>
      )}

      {/* Expandable detailed analytics */}
      {records.length > 0 && (
        <Box {...cardStyle}>
          <Button
            type="button"
            variant="ghost"
            w="100%"
            h="auto"
            p={{ base: 4, md: 6 }}
            color={colors.white}
            justifyContent="space-between"
            whiteSpace="normal"
            aria-expanded={showCharts}
            aria-controls="detailed-workout-charts"
            _hover={{
              bg: colors.surfaceHover,
            }}
            onClick={() =>
              setShowCharts(
                (previous) => !previous
              )
            }
          >
            <HStack gap={3} textAlign="left">
              <Box color={colors.orange}>
                <ChartNoAxesCombined size={23} />
              </Box>

              <Box>
                <Text fontWeight="semibold">
                  Detailed Analytics
                </Text>

                <Text
                  fontSize="sm"
                  fontWeight="normal"
                  color={colors.muted}
                  mt={1}
                >
                  Heart rate, speed and elevation
                </Text>
              </Box>
            </HStack>

            {showCharts ? (
              <ChevronUp
                size={20}
                color={colors.muted}
              />
            ) : (
              <ChevronDown
                size={20}
                color={colors.muted}
              />
            )}
          </Button>
        </Box>
      )}

      {/* Only render charts when expanded */}
      {showCharts && records.length > 0 && (
        <Box
          id="detailed-workout-charts"
          minW={0}
        >
          <WorkoutCharts records={records} />
        </Box>
      )}

      {!recordsError && records.length === 0 && (
        <Text
          color={colors.muted}
          fontSize="sm"
        >
          No detailed sensor records are available
          for this activity.
        </Text>
      )}

      {/* Training load information */}
      <Text
        color={colors.muted}
        fontSize="xs"
        lineHeight="1.7"
      >
        Training load is calculated from recorded
        heart-rate data using your athlete profile.
        AU represents arbitrary units of training load.
      </Text>

      {/* Delete activity */}
      <Box
        border="1px solid"
        borderColor={
          confirmDelete
            ? "#B91C1C"
            : colors.border
        }
        borderRadius="xl"
        bg={colors.surface}
        p={{ base: 4, md: 5 }}
      >
        {confirmDelete ? (
          <Stack gap={4}>
            <HStack gap={2}>
              <Trash2
                size={20}
                color="#FCA5A5"
              />

              <Heading
                size="md"
                color="#FCA5A5"
              >
                Delete this activity?
              </Heading>
            </HStack>

            <Text
              fontSize="sm"
              color={colors.muted}
            >
              Are you sure you want to permanently
              delete this activity? The workout and
              all associated sensor records will be
              removed from your account.
            </Text>

            <Text
              fontSize="sm"
              color="#FCA5A5"
            >
              This action cannot be undone.
            </Text>

            {actionError && (
              <Text
                color="#FCA5A5"
                fontSize="sm"
                role="alert"
              >
                {actionError}
              </Text>
            )}

            <HStack
              justify="flex-end"
              flexWrap="wrap"
              gap={3}
            >
              <Button
                type="button"
                variant="outline"
                borderColor={colors.border}
                color={colors.white}
                disabled={busy}
                onClick={() => {
                  setConfirmDelete(false);
                  setActionError("");
                }}
              >
                Cancel
              </Button>

              <Button
                type="button"
                bg="#B91C1C"
                color="white"
                disabled={busy}
                _hover={{
                  bg: "#991B1B",
                }}
                onClick={() =>
                  void deleteWorkout()
                }
              >
                {busy ? (
                  <>
                    <Spinner size="sm" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Confirm deletion
                  </>
                )}
              </Button>
            </HStack>
          </Stack>
        ) : (
          <HStack
            justify="space-between"
            flexWrap="wrap"
            gap={4}
          >
            <Box>
              <Heading size="sm">
                Delete Activity
              </Heading>

              <Text
                color={colors.muted}
                fontSize="sm"
                mt={1}
              >
                Permanently remove this activity
                from your training history.
              </Text>
            </Box>

            <Button
              type="button"
              variant="outline"
              color="#FCA5A5"
              borderColor="#FCA5A5"
              disabled={busy || editing}
              _hover={{
                bg: "rgba(239,68,68,0.1)",
              }}
              onClick={() => {
                setActionError("");
                setNotice("");
                setConfirmDelete(true);
              }}
            >
              <Trash2 size={17} />
              Delete activity
            </Button>
          </HStack>
        )}
      </Box>
    </Stack>
  );
}
