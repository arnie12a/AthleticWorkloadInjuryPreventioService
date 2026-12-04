
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";

import {
  Box,
  Button,
  Field,
  Heading,
  HStack,
  Input,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";

import {
  CheckCircle2,
  HeartPulse,
  Ruler,
  Save,
  UserRound,
} from "lucide-react";

import { apiRequest } from "../lib/api";
import { supabase } from "../lib/supabase";
import { colors } from "../theme/colors";

import { useDistanceUnit } from "../context/DistanceUnitContext";
import type { DistanceUnit } from "../utils/units";

type AthleteProfile = {
  max_heart_rate: number | null;
  resting_heart_rate: number | null;
  distance_unit: DistanceUnit;
};

type Workout = {
  id: string;
  max_heart_rate: number | null;
};

const cardStyle = {
  bg: colors.surface,
  border: "1px solid",
  borderColor: colors.border,
  borderRadius: "xl",
};

const inputStyle = {
  bg: colors.background,
  color: colors.white,
  borderColor: colors.border,
  _focusVisible: {
    borderColor: colors.orange,
  },
};

export default function Profile() {
  const { syncDistanceUnit } = useDistanceUnit();

  const [email, setEmail] = useState("");

  const [profile, setProfile] =
    useState<AthleteProfile | null>(null);

  const [workouts, setWorkouts] =
    useState<Workout[]>([]);

  const [maxHR, setMaxHR] = useState("");
  const [restingHR, setRestingHR] = useState("");

  const [distanceUnit, setDistanceUnit] =
    useState<DistanceUnit>("mi");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load profile and Garmin observations
  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const [
          profileResult,
          workoutResult,
          userResult,
        ] = await Promise.allSettled([
          apiRequest("/users/me/profile"),
          apiRequest("/workouts"),
          supabase.auth.getUser(),
        ]);

        if (!active) return;

        if (profileResult.status === "fulfilled") {
          const data = profileResult.value;

          const p: AthleteProfile = {
            max_heart_rate:
              data.max_heart_rate ?? null,

            resting_heart_rate:
              data.resting_heart_rate ?? null,

            distance_unit:
              data.distance_unit === "km"
                ? "km"
                : "mi",
          };

          setProfile(p);

          setMaxHR(
            String(p.max_heart_rate ?? "")
          );

          setRestingHR(
            String(p.resting_heart_rate ?? "")
          );

          setDistanceUnit(p.distance_unit);

          syncDistanceUnit(p.distance_unit);
        } else {
          setError(
            profileResult.reason instanceof Error
              ? profileResult.reason.message
              : "Unable to load athlete profile."
          );
        }

        if (workoutResult.status === "fulfilled") {
          setWorkouts(
            workoutResult.value.workouts ?? []
          );
        }

        if (userResult.status === "fulfilled") {
          setEmail(
            userResult.value.data.user?.email ?? ""
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load profile."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [syncDistanceUnit]);

  // Highest observed Garmin heart rate
  const highestHR = useMemo(() => {
    const values = workouts
      .map((workout) => workout.max_heart_rate)
      .filter(
        (value): value is number =>
          value != null &&
          Number.isFinite(value) &&
          value > 0
      );

    return values.length > 0
      ? Math.max(...values)
      : null;
  }, [workouts]);

  const maxHRChanged =
    profile != null &&
    maxHR !== String(profile.max_heart_rate ?? "");

  const restingHRChanged =
    profile != null &&
    restingHR !==
      String(profile.resting_heart_rate ?? "");

  const distanceChanged =
    profile != null &&
    distanceUnit !== profile.distance_unit;

  const hasChanges =
    maxHRChanged ||
    restingHRChanged ||
    distanceChanged;

  function clearMessages() {
    setError("");
    setSuccess("");
  }

  // Save only changed profile settings
  async function saveProfile(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (!profile || saving || !hasChanges) {
      return;
    }

    clearMessages();

    const max =
      maxHR.trim() === ""
        ? null
        : Number(maxHR);

    const resting =
      restingHR.trim() === ""
        ? null
        : Number(restingHR);

    // Validate maximum heart rate when changed
    if (
      maxHRChanged &&
      (
        max === null ||
        !Number.isInteger(max) ||
        max < 100 ||
        max > 230
      )
    ) {
      setError(
        "Maximum heart rate must be between 100 and 230 BPM."
      );
      return;
    }

    // Validate resting heart rate when changed
    if (
      restingHRChanged &&
      (
        resting === null ||
        !Number.isInteger(resting) ||
        resting < 30 ||
        resting > 120
      )
    ) {
      setError(
        "Resting heart rate must be between 30 and 120 BPM."
      );
      return;
    }

    if (
      (maxHRChanged || restingHRChanged) &&
      max !== null &&
      resting !== null &&
      resting >= max
    ) {
      setError(
        "Resting heart rate must be lower than maximum heart rate."
      );
      return;
    }

    // Only send fields that have changed
    const payload: Partial<AthleteProfile> = {};

    if (maxHRChanged) {
      payload.max_heart_rate = max;
    }

    if (restingHRChanged) {
      payload.resting_heart_rate = resting;
    }

    if (distanceChanged) {
      payload.distance_unit = distanceUnit;
    }

    setSaving(true);

    try {
      const updated = await apiRequest(
        "/users/me/profile",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const savedProfile: AthleteProfile = {
        ...profile,
        ...payload,

        max_heart_rate:
          updated.max_heart_rate !== undefined
            ? updated.max_heart_rate
            : max,

        resting_heart_rate:
          updated.resting_heart_rate !== undefined
            ? updated.resting_heart_rate
            : resting,

        distance_unit:
          updated.distance_unit === "km" ||
          updated.distance_unit === "mi"
            ? updated.distance_unit
            : distanceUnit,
      };

      setProfile(savedProfile);

      setMaxHR(
        String(savedProfile.max_heart_rate ?? "")
      );

      setRestingHR(
        String(savedProfile.resting_heart_rate ?? "")
      );

      setDistanceUnit(
        savedProfile.distance_unit
      );

      syncDistanceUnit(
        savedProfile.distance_unit
      );

      if (updated.workloads_recalculated) {
        setSuccess(
          "Settings saved and training loads recalculated."
        );
      } else if (
        updated.workloads_need_recalculation
      ) {
        setSuccess(
          "Settings saved. Some training loads still need recalculation."
        );
      } else {
        setSuccess(
          "Your settings have been saved."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save profile."
      );
    } finally {
      setSaving(false);
    }
  }

  // Loading state
  if (loading) {
    return (
      <HStack gap={3} color={colors.muted}>
        <Spinner color={colors.orange} />
        <Text>Loading profile...</Text>
      </HStack>
    );
  }

  // Failed profile request
  if (!profile) {
    return (
      <Stack gap={5}>
        <Heading size="2xl">Profile</Heading>

        <Box {...cardStyle} p={5}>
          <Text color="#FCA5A5" role="alert">
            {error || "Unable to load profile."}
          </Text>
        </Box>
      </Stack>
    );
  }

  return (
    <Stack
      gap={6}
      w="100%"
      minW={0}
      color={colors.white}
    >
      {/* Page heading */}
      <Box>
        <Heading size="2xl">
          Profile
        </Heading>

        <Text color={colors.muted} mt={2}>
          Manage your training preferences.
        </Text>
      </Box>

      {/* Account information */}
      <Box
        {...cardStyle}
        p={{ base: 4, md: 6 }}
      >
        <HStack gap={4}>
          <Box
            p={3}
            bg="rgba(252,76,2,0.12)"
            borderRadius="full"
            color={colors.orange}
            flexShrink={0}
          >
            <UserRound size={26} />
          </Box>

          <Box minW={0}>
            <Text fontWeight="semibold">
              Athlete Account
            </Text>

            <Text
              color={colors.muted}
              fontSize="sm"
              mt={1}
              overflowWrap="anywhere"
            >
              {email || "Email unavailable"}
            </Text>
          </Box>
        </HStack>
      </Box>

      {/* Combined settings card */}
      <Box
        {...cardStyle}
        p={{ base: 5, md: 7 }}
      >
        <form onSubmit={saveProfile} noValidate>
          <Stack gap={6}>

            {/* Heart rate settings */}
            <Box>
              <HStack gap={3} mb={2}>
                <HeartPulse
                  size={21}
                  color={colors.orange}
                />

                <Heading size="md">
                  Training Settings
                </Heading>
              </HStack>

              <Text
                color={colors.muted}
                fontSize="sm"
                mb={5}
              >
                Personalize your heart-rate-based
                workload calculations.
              </Text>

              <SimpleGrid
                columns={{ base: 1, md: 2 }}
                gap={5}
              >
                <Field.Root>
                  <Field.Label>
                    Maximum Heart Rate (BPM)
                  </Field.Label>

                  <Input
                    type="number"
                    min={100}
                    max={230}
                    step={1}
                    value={maxHR}
                    disabled={saving}
                    placeholder="Enter maximum HR"
                    onChange={(e) => {
                      setMaxHR(e.target.value);
                      clearMessages();
                    }}
                    {...inputStyle}
                  />

                  <Field.HelperText
                    color={colors.muted}
                  >
                    Used to calculate training intensity.
                  </Field.HelperText>
                </Field.Root>

                <Field.Root>
                  <Field.Label>
                    Resting Heart Rate (BPM)
                  </Field.Label>

                  <Input
                    type="number"
                    min={30}
                    max={120}
                    step={1}
                    value={restingHR}
                    disabled={saving}
                    placeholder="Enter resting HR"
                    onChange={(e) => {
                      setRestingHR(e.target.value);
                      clearMessages();
                    }}
                    {...inputStyle}
                  />

                  <Field.HelperText
                    color={colors.muted}
                  >
                    Your typical heart rate at rest.
                  </Field.HelperText>
                </Field.Root>
              </SimpleGrid>

              {/* Compact Garmin reference */}
              {highestHR != null && (
                <Box
                  mt={4}
                  bg={colors.background}
                  borderRadius="lg"
                  p={3}
                >
                  <HStack gap={2} wrap="wrap">
                    <HeartPulse
                      size={16}
                      color={colors.orange}
                    />

                    <Text
                      fontSize="sm"
                      color={colors.muted}
                    >
                      Highest recorded Garmin HR:
                    </Text>

                    <Text
                      fontSize="sm"
                      fontWeight="semibold"
                    >
                      {highestHR} BPM
                    </Text>
                  </HStack>

                  <Text
                    color={colors.muted}
                    fontSize="xs"
                    mt={2}
                  >
                    Your highest observed heart rate
                    is not necessarily your true maximum.
                  </Text>
                </Box>
              )}
            </Box>

            {/* Distance settings */}
            <Box
              pt={6}
              borderTop="1px solid"
              borderColor={colors.border}
            >
              <HStack gap={3} mb={2}>
                <Ruler
                  size={21}
                  color={colors.orange}
                />

                <Heading size="md">
                  Distance Units
                </Heading>
              </HStack>

              <Text
                color={colors.muted}
                fontSize="sm"
                mb={4}
              >
                Choose how distances are displayed
                throughout the application.
              </Text>

              <SimpleGrid columns={2} gap={3}>
                {[
                  {
                    label: "Miles (mi)",
                    value: "mi" as DistanceUnit,
                  },
                  {
                    label: "Kilometers (km)",
                    value: "km" as DistanceUnit,
                  },
                ].map((option) => {
                  const selected =
                    distanceUnit === option.value;

                  return (
                    <Button
                      key={option.value}
                      type="button"
                      size="lg"
                      bg={
                        selected
                          ? colors.orange
                          : colors.background
                      }
                      color={
                        selected
                          ? colors.white
                          : colors.muted
                      }
                      border="1px solid"
                      borderColor={
                        selected
                          ? colors.orange
                          : colors.border
                      }
                      borderRadius="lg"
                      disabled={saving}
                      aria-pressed={selected}
                      _hover={{
                        bg: selected
                          ? colors.orangeHover
                          : colors.surfaceHover,
                      }}
                      onClick={() => {
                        setDistanceUnit(option.value);
                        clearMessages();
                      }}
                    >
                      {selected && (
                        <CheckCircle2 size={17} />
                      )}

                      {option.label}
                    </Button>
                  );
                })}
              </SimpleGrid>

              <Text
                color={colors.muted}
                fontSize="xs"
                mt={3}
              >
                Applies to distance, speed, and pace
                wherever your unit preference is supported.
              </Text>
            </Box>

            {/* Save section */}
            <Stack
              gap={3}
              pt={5}
              borderTop="1px solid"
              borderColor={colors.border}
            >
              {hasChanges && (
                <Text
                  color="#FBBF24"
                  fontSize="sm"
                >
                  You have unsaved changes.
                </Text>
              )}

              {error && (
                <Text
                  color="#FCA5A5"
                  fontSize="sm"
                  role="alert"
                >
                  {error}
                </Text>
              )}

              {success && (
                <HStack
                  gap={2}
                  color="#86EFAC"
                  role="status"
                >
                  <CheckCircle2 size={18} />

                  <Text fontSize="sm">
                    {success}
                  </Text>
                </HStack>
              )}

              <Button
                type="submit"
                alignSelf="flex-start"
                bg={colors.orange}
                color={colors.white}
                _hover={{
                  bg: colors.orangeHover,
                }}
                disabled={!hasChanges || saving}
                loading={saving}
              >
                <Save size={17} />
                Save Changes
              </Button>
            </Stack>
          </Stack>
        </form>
      </Box>

      {/* Information note */}
      <Text
        color={colors.muted}
        fontSize="xs"
        lineHeight="1.7"
      >
        Changing your maximum heart rate can
        recalculate historical training loads.
        Distance preferences only affect how
        measurements are displayed.
      </Text>
    </Stack>
  );
}
