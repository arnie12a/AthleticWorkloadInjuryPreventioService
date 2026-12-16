
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import { Link, useParams, useNavigate } from "react-router-dom";

import {
  Box,
  Button,
  Field,
  Flex,
  Heading,
  HStack,
  Input,
  NativeSelect,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
  Textarea,
  Badge,
} from "@chakra-ui/react";

import {
  ArrowLeft,
  HeartPulse,
  Save,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  ChartNoAxesCombined,
  CheckCircle2,
  Trash2,
} from "lucide-react";

import { apiRequest } from "../lib/api";
import { colors } from "../theme/colors";

import InjuryTimeline from "../components/InjuryTimeline";
import type { InjuryUpdate } from "../components/InjuryTimeline";

import InjuryWorkloadAnalysis from
  "../components/InjuryWorkloadAnalysis";

type Injury = {
  id: string;
  injury_date: string;
  injury_type: string;
  body_location: string;
  activity: string | null;
  description: string;
  severity: string | null;
  estimated_recovery_days: number | null;
  status: string;
  actual_return_date: string | null;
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

function formatDate(value: string) {
  const [year, month, day] = value
    .split("-")
    .map(Number);

  return new Date(
    year,
    month - 1,
    day
  ).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function localDate() {
  const today = new Date();

  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
}

function daysBetween(
  startDate: string,
  endDate: string
) {
  const start = Date.parse(
    `${startDate}T00:00:00Z`
  );

  const end = Date.parse(
    `${endDate}T00:00:00Z`
  );

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end)
  ) {
    return null;
  }

  return Math.max(
    0,
    Math.round(
      (end - start) / 86400000
    )
  );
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

export default function InjuryDetails() {
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const { injuryId } =
    useParams<{ injuryId: string }>();

  const [injury, setInjury] =
    useState<Injury | null>(null);

  const [updates, setUpdates] =
    useState<InjuryUpdate[]>([]);

  // Recovery status
  const [status, setStatus] =
    useState("recovering");

  const [returnDate, setReturnDate] =
    useState("");

  // Recovery update form
  const [updateDate, setUpdateDate] =
    useState(localDate());

  const [painLevel, setPainLevel] =
    useState("");

  const [activityTolerance, setActivityTolerance] =
    useState("");

  const [notes, setNotes] =
    useState("");

  // Expandable sections
  const [showUpdateForm, setShowUpdateForm] =
    useState(false);

  const [showAnalytics, setShowAnalytics] =
    useState(false);

  // Loading and saving states
  const [loading, setLoading] =
    useState(true);

  const [savingStatus, setSavingStatus] =
    useState(false);

  const [savingUpdate, setSavingUpdate] =
    useState(false);

  // Independent messages
  const [loadError, setLoadError] =
    useState("");

  const [timelineError, setTimelineError] =
    useState("");

  const [statusError, setStatusError] =
    useState("");

  const [statusSuccess, setStatusSuccess] =
    useState("");

  const [updateError, setUpdateError] =
    useState("");

  const [updateSuccess, setUpdateSuccess] =
    useState("");

  // Retrieve injury and recovery updates
  useEffect(() => {
    if (!injuryId) {
      setInjury(null);
      setLoadError("Missing injury ID");
      setLoading(false);
      return;
    }

    let active = true;

    setLoading(true);
    setInjury(null);
    setUpdates([]);

    setLoadError("");
    setTimelineError("");
    setStatusError("");
    setStatusSuccess("");
    setUpdateError("");
    setUpdateSuccess("");

    setShowUpdateForm(false);
    setShowAnalytics(false);
    setConfirmDelete(false);
    setDeleteError("");

    setUpdateDate(localDate());
    setPainLevel("");
    setActivityTolerance("");
    setNotes("");

    async function loadInjury() {
      try {
        const [
          injuryResult,
          updatesResult,
        ] = await Promise.allSettled([
          apiRequest(`/injuries/${injuryId}`),
          apiRequest(`/injuries/${injuryId}/updates`),
        ]);

        if (!active) return;

        if (injuryResult.status === "fulfilled") {
          const data: Injury =
            injuryResult.value;

          setInjury(data);
          setStatus(data.status);

          setReturnDate(
            data.actual_return_date ?? ""
          );
        } else {
          setLoadError(
            injuryResult.reason instanceof Error
              ? injuryResult.reason.message
              : "Unable to load injury"
          );
        }

        if (updatesResult.status === "fulfilled") {
          setUpdates(updatesResult.value);
        } else {
          setTimelineError(
            "Unable to load recovery updates."
          );
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Unable to load injury"
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInjury();

    return () => {
      active = false;
    };
  }, [injuryId]);

  const isSaving =
    savingStatus || savingUpdate || deleting;

  const hasStatusChanges =
    injury != null &&
    (
      status !== injury.status ||
      (
        status === "returned_to_sport" &&
        returnDate !==
          (injury.actual_return_date ?? "")
      )
    );

  // Save recovery status
  async function saveStatus() {
    if (
      !injuryId ||
      !injury ||
      isSaving
    ) {
      return;
    }

    setStatusError("");
    setStatusSuccess("");

    if (
      status === "returned_to_sport" &&
      returnDate &&
      (
        returnDate < injury.injury_date ||
        returnDate > localDate()
      )
    ) {
      setStatusError(
        "Return date must be between the injury date and today."
      );
      return;
    }

    setSavingStatus(true);

    try {
      const updated: Injury =
        await apiRequest(
          `/injuries/${injuryId}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              status,
              actual_return_date:
                status === "returned_to_sport"
                  ? returnDate || null
                  : null,
            }),
          }
        );

      setInjury(updated);
      setStatus(updated.status);

      setReturnDate(
        updated.actual_return_date ?? ""
      );

      setStatusSuccess(
        "Recovery status saved."
      );
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : "Unable to update recovery status"
      );
    } finally {
      setSavingStatus(false);
    }
  }

  // Add a recovery journal entry
  async function addUpdate(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (
      !injuryId ||
      !injury ||
      isSaving
    ) {
      return;
    }

    setUpdateError("");
    setUpdateSuccess("");

    const pain =
      painLevel.trim() === ""
        ? null
        : Number(painLevel);

    if (
      pain !== null &&
      (
        !Number.isInteger(pain) ||
        pain < 0 ||
        pain > 10
      )
    ) {
      setUpdateError(
        "Pain level must be between 0 and 10."
      );
      return;
    }

    if (
      !updateDate ||
      updateDate < injury.injury_date ||
      updateDate > localDate()
    ) {
      setUpdateError(
        "Choose a date between the injury date and today."
      );
      return;
    }

    if (
      pain === null &&
      !notes.trim() &&
      !activityTolerance.trim()
    ) {
      setUpdateError(
        "Enter a pain level, activity tolerance, or recovery note."
      );
      return;
    }

    setSavingUpdate(true);

    try {
      const created: InjuryUpdate =
        await apiRequest(
          `/injuries/${injuryId}/updates`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              update_date: updateDate,
              pain_level: pain,
              notes: notes.trim() || null,
              activity_tolerance:
                activityTolerance.trim() || null,
            }),
          }
        );

      setUpdates((previous) => [
        ...previous,
        created,
      ]);

      setPainLevel("");
      setActivityTolerance("");
      setNotes("");
      setUpdateDate(localDate());

      setShowUpdateForm(false);

      setUpdateSuccess(
        "Recovery update added successfully."
      );

      // Reload the journal if its initial request failed.
      if (timelineError) {
        try {
          const result = await apiRequest(
            `/injuries/${injuryId}/updates`
          );

          setUpdates(result);
          setTimelineError("");
        } catch {
          setTimelineError(
            "Update saved, but the full journal could not be loaded."
          );
        }
      }
    } catch (err) {
      setUpdateError(
        err instanceof Error
          ? err.message
          : "Unable to add recovery update"
      );
    } finally {
      setSavingUpdate(false);
    }
  }

  async function deleteInjury() {
    if (!injuryId || !injury || isSaving || !confirmDelete) return;

    setDeleting(true);
    setDeleteError("");

    try {
      await apiRequest(`/injuries/${injuryId}`, {
        method: "DELETE",
      });
      navigate("/injuries", { replace: true });
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete injury."
      );
    } finally {
      setDeleting(false);
    }
  }

  // Loading state
  if (loading) {
    return (
      <HStack gap={3} color={colors.muted}>
        <Spinner color={colors.orange} />

        <Text>
          Loading injury details...
        </Text>
      </HStack>
    );
  }

  // Error state
  if (!injury) {
    return (
      <Stack gap={5}>
        <Link to="/injuries">
          <HStack gap={2} color={colors.orange}>
            <ArrowLeft size={17} />

            <Text fontSize="sm">
              Back to injuries
            </Text>
          </HStack>
        </Link>

        <Box {...cardStyle} p={5}>
          <Text color="#FCA5A5" role="alert">
            {loadError || "Injury not found."}
          </Text>
        </Box>
      </Stack>
    );
  }

  const returned =
    injury.status === "returned_to_sport";

  const hasReturnDate =
    returned && Boolean(injury.actual_return_date);

  const elapsedDays = daysBetween(
    injury.injury_date,
    hasReturnDate
      ? injury.actual_return_date!
      : localDate()
  );

  const details = [
    {
      label: hasReturnDate
        ? "Days Until Return"
        : "Days Since Injury",

      value:
        elapsedDays != null
          ? `${elapsedDays} days`
          : "N/A",
    },
    {
      label: "Estimated Recovery",
      value:
        injury.estimated_recovery_days != null
          ? `${injury.estimated_recovery_days} days`
          : "Not specified",
    },
    {
      label: "Activity",
      value:
        injury.activity || "Not specified",
    },
    {
      label: "Severity",
      value:
        injury.severity
          ? injury.severity.replace(/_/g, " ")
          : "Not assessed",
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
      <Link to="/injuries">
        <HStack gap={2} color={colors.orange}>
          <ArrowLeft size={17} />

          <Text fontSize="sm">
            Back to injuries
          </Text>
        </HStack>
      </Link>

      {/* Injury heading */}
      <Box>
        <HStack gap={3} mb={3}>
          <HeartPulse
            size={21}
            color={colors.orange}
          />

          <Badge
            colorPalette={statusColor(
              injury.status
            )}
            variant="subtle"
          >
            {statusLabel(injury.status)}
          </Badge>
        </HStack>

        <Heading
          size="2xl"
          textTransform="capitalize"
          overflowWrap="anywhere"
        >
          {injury.body_location}
        </Heading>

        <Text
          fontSize="lg"
          color={colors.muted}
          mt={2}
        >
          {injury.injury_type}
        </Text>

        <Text
          fontSize="sm"
          color={colors.muted}
          mt={1}
        >
          {formatDate(injury.injury_date)}
        </Text>

        {injury.description && (
          <Text
            color={colors.white}
            fontSize="sm"
            lineHeight="1.8"
            mt={4}
            whiteSpace="pre-wrap"
          >
            {injury.description}
          </Text>
        )}
      </Box>

      {/* Consolidated recovery overview */}
      <Box
        {...cardStyle}
        p={{ base: 5, md: 7 }}
      >
        <Heading size="md" mb={6}>
          Recovery Overview
        </Heading>

        <SimpleGrid
          columns={{ base: 2, lg: 4 }}
          gap={6}
        >
          {details.map((detail) => (
            <Box key={detail.label} minW={0}>
              <Text
                color={colors.muted}
                fontSize="sm"
                mb={2}
              >
                {detail.label}
              </Text>

              <Heading
                size="lg"
                textTransform="capitalize"
                overflowWrap="anywhere"
              >
                {detail.value}
              </Heading>
            </Box>
          ))}
        </SimpleGrid>

        {hasReturnDate && (
          <Text
            color="#86EFAC"
            fontSize="sm"
            mt={5}
          >
            Returned to sport on{" "}
            {formatDate(
              injury.actual_return_date!
            )}
          </Text>
        )}

        {/* Recovery status controls */}
        <Stack
          gap={4}
          mt={6}
          pt={5}
          borderTop="1px solid"
          borderColor={colors.border}
        >
          <Field.Root>
            <Field.Label>
              Recovery Status
            </Field.Label>

            <NativeSelect.Root disabled={isSaving}>
              <NativeSelect.Field
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setStatusSuccess("");
                  setStatusError("");
                }}
                {...inputStyle}
              >
                <option value="recovering">
                  Recovering
                </option>

                <option value="modified_training">
                  Modified Training
                </option>

                <option value="returned_to_sport">
                  Returned to Sport
                </option>
              </NativeSelect.Field>

              <NativeSelect.Indicator />
            </NativeSelect.Root>
          </Field.Root>

          {status === "returned_to_sport" && (
            <Field.Root>
              <Field.Label>
                Return to Sport Date
              </Field.Label>

              <Input
                type="date"
                value={returnDate}
                min={injury.injury_date}
                max={localDate()}
                disabled={isSaving}
                onChange={(e) => {
                  setReturnDate(e.target.value);
                  setStatusSuccess("");
                  setStatusError("");
                }}
                {...inputStyle}
              />
            </Field.Root>
          )}

          {hasStatusChanges && (
            <Text
              color="#FBBF24"
              fontSize="xs"
            >
              You have unsaved status changes.
            </Text>
          )}

          <Button
            type="button"
            alignSelf="flex-start"
            bg={colors.orange}
            color={colors.white}
            _hover={{
              bg: colors.orangeHover,
            }}
            loading={savingStatus}
            disabled={
              !hasStatusChanges || isSaving
            }
            onClick={() => void saveStatus()}
          >
            <Save size={17} />
            Save Status
          </Button>

          {statusError && (
            <Text
              color="#FCA5A5"
              fontSize="sm"
              role="alert"
            >
              {statusError}
            </Text>
          )}

          {statusSuccess && (
            <HStack
              gap={2}
              color="#86EFAC"
              role="status"
            >
              <CheckCircle2 size={17} />

              <Text fontSize="sm">
                {statusSuccess}
              </Text>
            </HStack>
          )}
        </Stack>
      </Box>

      {/* Recovery journal heading */}
      <Flex
        justify="space-between"
        align="center"
        gap={3}
        wrap="wrap"
      >
        <Box>
          <Heading size="lg">
            Recovery Journal
          </Heading>

          <Text
            color={colors.muted}
            fontSize="sm"
            mt={1}
          >
            Track how your recovery progresses.
          </Text>
        </Box>

        <Button
          size="sm"
          bg={
            showUpdateForm
              ? colors.surface
              : colors.orange
          }
          color={colors.white}
          border="1px solid"
          borderColor={
            showUpdateForm
              ? colors.border
              : colors.orange
          }
          disabled={isSaving}
          aria-expanded={showUpdateForm}
          onClick={() => {
            setShowUpdateForm(
              (previous) => !previous
            );

            setUpdateSuccess("");
            setUpdateError("");
          }}
        >
          {showUpdateForm ? (
            <X size={17} />
          ) : (
            <Plus size={17} />
          )}

          {showUpdateForm
            ? "Cancel"
            : "Add Update"}
        </Button>
      </Flex>

      {/* Expandable recovery update form */}
      {showUpdateForm && (
        <Box
          {...cardStyle}
          p={{ base: 5, md: 6 }}
        >
          <form onSubmit={addUpdate}>
            <Stack gap={5}>
              <Heading size="md">
                New Recovery Update
              </Heading>

              <SimpleGrid
                columns={{ base: 1, md: 2 }}
                gap={4}
              >
                <Field.Root required>
                  <Field.Label>
                    Date
                  </Field.Label>

                  <Input
                    type="date"
                    value={updateDate}
                    min={injury.injury_date}
                    max={localDate()}
                    disabled={isSaving}
                    required
                    onChange={(e) =>
                      setUpdateDate(
                        e.target.value
                      )
                    }
                    {...inputStyle}
                  />
                </Field.Root>

                <Field.Root>
                  <Field.Label>
                    Pain Level (0–10)
                  </Field.Label>

                  <Input
                    type="number"
                    min={0}
                    max={10}
                    step={1}
                    value={painLevel}
                    disabled={isSaving}
                    placeholder="Optional"
                    onChange={(e) =>
                      setPainLevel(
                        e.target.value
                      )
                    }
                    {...inputStyle}
                  />

                  <Field.HelperText
                    color={colors.muted}
                  >
                    0 = no pain, 10 = worst pain.
                  </Field.HelperText>
                </Field.Root>
              </SimpleGrid>

              <Field.Root>
                <Field.Label>
                  Activity Tolerance
                </Field.Label>

                <Input
                  value={activityTolerance}
                  disabled={isSaving}
                  placeholder="e.g. Light jogging"
                  maxLength={100}
                  onChange={(e) =>
                    setActivityTolerance(
                      e.target.value
                    )
                  }
                  {...inputStyle}
                />
              </Field.Root>

              <Field.Root>
                <Field.Label>
                  Recovery Notes
                </Field.Label>

                <Textarea
                  value={notes}
                  disabled={isSaving}
                  placeholder="How are you feeling today?"
                  rows={4}
                  maxLength={5000}
                  onChange={(e) =>
                    setNotes(e.target.value)
                  }
                  {...inputStyle}
                />
              </Field.Root>

              {updateError && (
                <Text
                  color="#FCA5A5"
                  fontSize="sm"
                  role="alert"
                >
                  {updateError}
                </Text>
              )}

              <HStack gap={3} wrap="wrap">
                <Button
                  type="submit"
                  bg={colors.orange}
                  color={colors.white}
                  _hover={{
                    bg: colors.orangeHover,
                  }}
                  loading={savingUpdate}
                  disabled={isSaving}
                >
                  <Save size={17} />
                  Save Update
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  color={colors.muted}
                  disabled={isSaving}
                  onClick={() =>
                    setShowUpdateForm(false)
                  }
                >
                  Cancel
                </Button>
              </HStack>
            </Stack>
          </form>
        </Box>
      )}

      {/* Recovery update confirmation */}
      {updateSuccess && (
        <HStack
          gap={2}
          color="#86EFAC"
          role="status"
        >
          <CheckCircle2 size={18} />

          <Text fontSize="sm">
            {updateSuccess}
          </Text>
        </HStack>
      )}

      {/* Recovery timeline */}
      {timelineError && (
        <Text
          color="#FBBF24"
          fontSize="sm"
          role="alert"
        >
          {timelineError}
        </Text>
      )}

      {updates.length > 0 ? (
        <InjuryTimeline updates={updates} />
      ) : (
        !timelineError && (
          <Box
            {...cardStyle}
            p={7}
            textAlign="center"
          >
            <Text
              color={colors.muted}
              fontSize="sm"
            >
              No recovery updates yet.
              Add your first update to start
              documenting your progress.
            </Text>
          </Box>
        )
      )}

      {/* Expandable workload analytics */}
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
          aria-expanded={showAnalytics}
          aria-controls="injury-workload-analysis"
          _hover={{
            bg: colors.surfaceHover,
          }}
          onClick={() =>
            setShowAnalytics(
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
                Pre-Injury Workload Analysis
              </Text>

              <Text
                color={colors.muted}
                fontSize="sm"
                fontWeight="normal"
                mt={1}
              >
                Training patterns before your injury
              </Text>
            </Box>
          </HStack>

          {showAnalytics ? (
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

      {/* Only load analytics when expanded */}
      {showAnalytics && injuryId && (
        <Box
          id="injury-workload-analysis"
          minW={0}
        >
          <InjuryWorkloadAnalysis
            injuryId={injuryId}
          />
        </Box>
      )}

      {/* Delete injury */}
      <Box {...cardStyle} p={{ base: 4, md: 5 }}>
        <Stack gap={3}>
          <Heading size="sm" color="#FCA5A5">
            {confirmDelete ? "Delete this injury?" : "Delete Injury"}
          </Heading>
          <Text fontSize="sm" color={colors.muted}>
            {confirmDelete
              ? "This permanently removes the injury and all recovery updates. Your workouts will not be deleted. This cannot be undone."
              : "Permanently remove this injury from your history."}
          </Text>
          {deleteError && (
            <Text color="#FCA5A5" role="alert" fontSize="sm">
              {deleteError}
            </Text>
          )}
          <HStack justify="flex-end" wrap="wrap">
            {confirmDelete && (
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => {
                  setConfirmDelete(false);
                  setDeleteError("");
                }}
              >
                Cancel
              </Button>
            )}
            <Button
              type="button"
              variant={confirmDelete ? "solid" : "outline"}
              colorPalette="red"
              disabled={isSaving}
              loading={deleting}
              onClick={() => {
                if (confirmDelete) {
                  void deleteInjury();
                } else {
                  setConfirmDelete(true);
                  setDeleteError("");
                }
              }}
            >
              <Trash2 size={17} />
              {confirmDelete ? "Confirm deletion" : "Delete injury"}
            </Button>
          </HStack>
        </Stack>
      </Box>

      {/* Disclaimer */}
      <Text
        fontSize="xs"
        color={colors.muted}
        lineHeight="1.7"
      >
        Recovery information is self-reported unless
        assessed by a qualified clinician. Estimated
        recovery time and recorded return-to-sport
        status do not establish medical clearance.
        Workload statistics do not independently
        predict injury risk.
      </Text>
    </Stack>
  );
}
