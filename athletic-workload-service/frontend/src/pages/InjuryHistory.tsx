
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Spinner,
  Stack,
  Text,
  Badge,
} from "@chakra-ui/react";

import {
  ChevronRight,
  HeartPulse,
  CheckCircle2,
  Plus,
  X,
} from "lucide-react";

import InjuryForm from "../components/InjuryForm";
import { apiRequest } from "../lib/api";
import { colors } from "../theme/colors";

type Injury = {
  id: string;
  injury_date: string;
  injury_type: string;
  body_location: string;
  activity: string | null;
  estimated_recovery_days: number | null;
  status: string;
};

const cardStyle = {
  bg: colors.surface,
  border: "1px solid",
  borderColor: colors.border,
  borderRadius: "xl",
};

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
    year: "numeric",
  });
}

function statusLabel(status: string) {
  if (status === "returned_to_sport") {
    return "Returned to Sport";
  }

  if (status === "modified_training") {
    return "Modified Training";
  }

  return "Recovering";
}

function statusColor(status: string) {
  if (status === "returned_to_sport") {
    return "green";
  }

  if (status === "modified_training") {
    return "blue";
  }

  return "orange";
}

function InjuryCard({
  injury,
}: {
  injury: Injury;
}) {
  const returned =
    injury.status === "returned_to_sport";

  const Icon = returned
    ? CheckCircle2
    : HeartPulse;

  return (
    <Link
      to={`/injuries/${injury.id}`}
      style={{ display: "block" }}
    >
      <Box
        {...cardStyle}
        p={{ base: 4, md: 5 }}
        w="100%"
        minW={0}
        transition="all 0.2s"
        _hover={{
          bg: colors.surfaceHover,
          borderColor: colors.orange,
        }}
      >
        <HStack gap={4} align="center">
          <Box
            p={3}
            borderRadius="lg"
            flexShrink={0}
            bg={
              returned
                ? "rgba(34,197,94,0.10)"
                : "rgba(252,76,2,0.12)"
            }
          >
            <Icon
              size={23}
              color={
                returned
                  ? "#86EFAC"
                  : colors.orange
              }
            />
          </Box>

          <Box flex="1" minW={0}>
            <Heading
              size="md"
              overflowWrap="anywhere"
              textTransform="capitalize"
            >
              {injury.body_location}
            </Heading>

            <Text
              color={colors.muted}
              fontSize="sm"
              mt={1}
            >
              {injury.injury_type}
            </Text>

            <Text
              color={colors.muted}
              fontSize="xs"
              mt={1}
            >
              {formatDate(injury.injury_date)}

              {injury.activity &&
                ` · ${injury.activity}`}
            </Text>
          </Box>

          <ChevronRight
            size={19}
            color={colors.muted}
          />
        </HStack>

        <Flex
          mt={4}
          pt={3}
          borderTop="1px solid"
          borderColor={colors.border}
          justify="space-between"
          align="center"
          gap={3}
          wrap="wrap"
        >
          <Badge
            colorPalette={statusColor(
              injury.status
            )}
            variant="subtle"
          >
            {statusLabel(injury.status)}
          </Badge>

          {!returned &&
            injury.estimated_recovery_days != null && (
              <Text
                color={colors.muted}
                fontSize="xs"
              >
                Estimated recovery:{" "}
                {injury.estimated_recovery_days} days
              </Text>
            )}
        </Flex>
      </Box>
    </Link>
  );
}

export default function InjuryHistory() {
  const navigate = useNavigate();

  const [injuries, setInjuries] =
    useState<Injury[]>([]);

  const [showForm, setShowForm] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    let active = true;

    apiRequest("/injuries")
      .then((result) => {
        if (active) {
          setInjuries(result);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load injuries"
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
  }, []);

  const { activeInjuries, pastInjuries } =
    useMemo(() => {
      const sorted = [...injuries].sort(
        (a, b) =>
          b.injury_date.localeCompare(
            a.injury_date
          )
      );

      return {
        activeInjuries: sorted.filter(
          (injury) =>
            injury.status !== "returned_to_sport"
        ),

        pastInjuries: sorted.filter(
          (injury) =>
            injury.status === "returned_to_sport"
        ),
      };
    }, [injuries]);

  return (
    <Stack
      gap={7}
      w="100%"
      minW={0}
      color={colors.white}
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
            Injuries
          </Heading>

          <Text color={colors.muted} mt={2}>
            Track your injuries and recovery progress.
          </Text>
        </Box>

        <Button
          bg={colors.orange}
          color={colors.white}
          _hover={{
            bg: colors.orangeHover,
          }}
          onClick={() =>
            setShowForm((previous) => !previous)
          }
          aria-expanded={showForm}
        >
          {showForm ? (
            <X size={17} />
          ) : (
            <Plus size={17} />
          )}

          {showForm ? "Cancel" : "Log Injury"}
        </Button>
      </Flex>

      {/* Injury form */}
      {showForm && (
        <InjuryForm
          onCreated={(injury) =>
            navigate(`/injuries/${injury.id}`)
          }
          onCancel={() => setShowForm(false)}
        />
      )}

      {/* Loading state */}
      {loading && (
        <HStack gap={3} color={colors.muted}>
          <Spinner color={colors.orange} />

          <Text>
            Loading injuries...
          </Text>
        </HStack>
      )}

      {/* Error state */}
      {error && (
        <Box {...cardStyle} p={5}>
          <Text color="#FCA5A5" role="alert">
            {error}
          </Text>
        </Box>
      )}

      {!loading && !error && (
        <>
          {/* Empty injury history */}
          {injuries.length === 0 ? (
            <Box
              {...cardStyle}
              p={10}
              textAlign="center"
            >
              <Stack gap={3} align="center">
                <HeartPulse
                  size={36}
                  color={colors.muted}
                />

                <Heading size="md">
                  No injuries recorded
                </Heading>

                <Text
                  color={colors.muted}
                  fontSize="sm"
                >
                  Log an injury to begin tracking
                  your recovery progress.
                </Text>

                {!showForm && (
                  <Button
                    mt={2}
                    bg={colors.orange}
                    color={colors.white}
                    _hover={{
                      bg: colors.orangeHover,
                    }}
                    onClick={() =>
                      setShowForm(true)
                    }
                  >
                    <Plus size={17} />
                    Log Injury
                  </Button>
                )}
              </Stack>
            </Box>
          ) : (
            <>
              {/* Active injuries */}
              <Stack gap={3}>
                <HStack
                  justify="space-between"
                  align="center"
                >
                  <Heading size="lg">
                    Active Injuries
                  </Heading>

                  <Text
                    color={colors.muted}
                    fontSize="sm"
                  >
                    {activeInjuries.length}
                  </Text>
                </HStack>

                {activeInjuries.length === 0 ? (
                  <Box {...cardStyle} p={5}>
                    <HStack gap={3}>
                      <CheckCircle2
                        size={21}
                        color="#86EFAC"
                      />

                      <Text
                        color={colors.muted}
                        fontSize="sm"
                      >
                        No active injuries recorded.
                      </Text>
                    </HStack>
                  </Box>
                ) : (
                  activeInjuries.map((injury) => (
                    <InjuryCard
                      key={injury.id}
                      injury={injury}
                    />
                  ))
                )}
              </Stack>

              {/* Past injuries */}
              {pastInjuries.length > 0 && (
                <Stack gap={3}>
                  <HStack
                    justify="space-between"
                    align="center"
                  >
                    <Heading size="lg">
                      Past Injuries
                    </Heading>

                    <Text
                      color={colors.muted}
                      fontSize="sm"
                    >
                      {pastInjuries.length}
                    </Text>
                  </HStack>

                  {pastInjuries.map((injury) => (
                    <InjuryCard
                      key={injury.id}
                      injury={injury}
                    />
                  ))}
                </Stack>
              )}
            </>
          )}
        </>
      )}
    </Stack>
  );
}
