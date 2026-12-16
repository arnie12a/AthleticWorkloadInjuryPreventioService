
import { useEffect, useRef, useState } from "react";

import type {
  ChangeEvent,
  DragEvent,
} from "react";

import { Link } from "react-router-dom";

import {
  Box,
  Button,
  Heading,
  Text,
  Stack,
  Input,
  HStack,
  Field,
  Spinner,
  Textarea,
} from "@chakra-ui/react";

import {
  UploadCloud,
  CheckCircle2,
  FileText,
  AlertCircle,
  ArrowRight,
  Star,
  X,
} from "lucide-react";

import { apiRequest } from "../lib/api";
import { colors } from "../theme/colors";

type Job = {
  job_id: string;
  filename: string;
  status:
    | "pending"
    | "processing"
    | "completed"
    | "failed";
  error_message: string | null;
  workout_id: string | null;
};

type Props = {
  onComplete?: () => void;
};

const cardStyle = {
  bg: colors.surface,
  border: "1px solid",
  borderColor: colors.border,
  borderRadius: "xl",
};

function formatFilename(name: string) {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/\.fit$/i, "")
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_-]/g, "")
    .replace(/_+/g, "_")
    .replace(/^[_-]+|[_-]+$/g, "");

  return cleaned
    ? `${cleaned}.fit`
    : "";
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Upload({
  onComplete,
}: Props) {
  const [file, setFile] =
    useState<File | null>(null);

  const [activityName, setActivityName] =
    useState("");

  const [description, setDescription] = useState("");
  const [isFavorite, setIsFavorite] = useState(false);
  const [metadataError, setMetadataError] = useState("");
  const submittedMetadata = useRef<{ description?: string; is_favorite?: boolean }>({});

  const [job, setJob] =
    useState<Job | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [isDragging, setIsDragging] =
    useState(false);

  const [statusCheckFailed, setStatusCheckFailed] =
    useState(false);

  const fileInputRef =
    useRef<HTMLInputElement | null>(null);

  const timer = useRef<
    ReturnType<typeof setTimeout> | null
  >(null);

  const mounted = useRef(true);

  const formattedFilename =
    formatFilename(activityName);

  function stopPolling() {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      stopPolling();
    };
  }, []);

  // Validate and select a FIT file
  function selectFile(selected: File | null) {
    if (loading) return;

    setError("");
    setJob(null);
    setStatusCheckFailed(false);
    setDescription("");
    setIsFavorite(false);
    setMetadataError("");

    if (!selected) {
      setFile(null);
      setActivityName("");
      return;
    }

    if (
      !selected.name
        .toLowerCase()
        .endsWith(".fit")
    ) {
      setError(
        "Please select a Garmin .fit file."
      );

      setFile(null);
      setActivityName("");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      return;
    }

    if (selected.size === 0) {
      setError("The selected file is empty.");
      setFile(null);
      setActivityName("");
      return;
    }

    setFile(selected);

    setActivityName(
      selected.name
        .replace(/\.fit$/i, "")
        .replace(/_/g, " ")
    );
  }

  // Standard file selection
  function handleFileChange(
    e: ChangeEvent<HTMLInputElement>
  ) {
    selectFile(
      e.target.files?.[0] ?? null
    );
  }

  // Drag-and-drop selection
  function handleDragOver(
    e: DragEvent<HTMLDivElement>
  ) {
    e.preventDefault();

    if (!loading) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(
    e: DragEvent<HTMLDivElement>
  ) {
    e.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(
    e: DragEvent<HTMLDivElement>
  ) {
    e.preventDefault();
    setIsDragging(false);

    if (loading) return;

    const selected =
      e.dataTransfer.files?.[0] ?? null;

    selectFile(selected);
  }

  // Reset upload form
  function resetUpload() {
    stopPolling();

    setFile(null);
    setActivityName("");
    setJob(null);
    setError("");
    setLoading(false);
    setIsDragging(false);
    setStatusCheckFailed(false);
    setDescription("");
    setIsFavorite(false);
    setMetadataError("");
    submittedMetadata.current = {};

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  // Save optional metadata only after the worker creates the workout.
  async function saveMetadata(result: Job) {
    setMetadataError("");
    try {
      const changes = submittedMetadata.current;
      if (Object.keys(changes).length > 0) {
        if (!result.workout_id) {
          throw new Error("No workout ID was returned. Check your activities.");
        }
        await apiRequest(`/workouts/${result.workout_id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(changes),
        });
      }
    } catch (err) {
      if (mounted.current) {
        setMetadataError(err instanceof Error ? err.message : "Unable to save activity details.");
        setLoading(false);
      }
      return;
    }
    if (mounted.current) {
      setLoading(false);
      onComplete?.();
    }
  }

  // Poll the existing background job
  async function pollJob(jobId: string) {
    if (!mounted.current) return;

    try {
      const result: Job =
        await apiRequest(
          `/jobs/${jobId}`
        );

      if (!mounted.current) return;

      setJob(result);
      setStatusCheckFailed(false);

      if (result.status === "completed") {
        stopPolling();
        await saveMetadata(result);
        return;
      }

      if (result.status === "failed") {
        stopPolling();
        setLoading(false);
        return;
      }

      // Schedule the next request only after
      // the current request has finished.
      timer.current = setTimeout(() => {
        void pollJob(jobId);
      }, 2000);
    } catch (err) {
      if (!mounted.current) return;

      stopPolling();
      setLoading(false);
      setStatusCheckFailed(true);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to check processing status."
      );
    }
  }

  // Resume checking without uploading again
  function resumePolling() {
    if (!job || loading) return;

    setError("");
    setStatusCheckFailed(false);
    setLoading(true);

    void pollJob(job.job_id);
  }

  // Submit FIT file to FastAPI
  async function upload() {
    if (
      !file ||
      !formattedFilename ||
      loading
    ) {
      return;
    }

    if (
      !file.name
        .toLowerCase()
        .endsWith(".fit")
    ) {
      setError(
        "Please select a .fit file."
      );
      return;
    }

    stopPolling();

    setLoading(true);
    setError("");
    setJob(null);
    setStatusCheckFailed(false);
    setMetadataError("");
    submittedMetadata.current = {
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(isFavorite ? { is_favorite: true } : {}),
    };

    try {
      const renamedFile = new File(
        [file],
        formattedFilename,
        {
          type:
            file.type ||
            "application/octet-stream",

          lastModified:
            file.lastModified,
        }
      );

      const form = new FormData();

      form.append("file", renamedFile);

      const response = await apiRequest(
        "/workouts/upload-async",
        {
          method: "POST",
          body: form,
        }
      );

      if (!mounted.current) return;

      if (!response.job_id) {
        throw new Error(
          "The server did not return a processing job ID."
        );
      }

      setJob({
        job_id: response.job_id,
        filename: formattedFilename,
        status: "pending",
        error_message: null,
        workout_id: null,
      });

      // Start checking immediately
      void pollJob(response.job_id);
    } catch (err) {
      if (!mounted.current) return;

      stopPolling();
      setLoading(false);

      setError(
        err instanceof Error
          ? err.message
          : "Upload failed."
      );
    }
  }

  const completed =
    job?.status === "completed";

  const failed =
    job?.status === "failed";

  const hasPendingJob =
    job?.status === "pending" ||
    job?.status === "processing";

  const canEdit =
    !loading &&
    !completed &&
    !hasPendingJob;

  const canUpload =
    file != null &&
    formattedFilename !== "" &&
    canEdit;

  return (
    <Stack
      gap={6}
      color={colors.white}
      w="100%"
      minW={0}
    >
      {/* Page heading */}
      <Box>
        <Heading size="2xl">
          Upload Activity
        </Heading>

        <Text
          color={colors.muted}
          mt={2}
        >
          Import an activity from your Garmin device.
        </Text>
      </Box>

      {/* Upload card */}
      <Box
        {...cardStyle}
        w="100%"
        maxW="720px"
        mx="auto"
        p={{ base: 5, md: 7 }}
      >
        <Stack gap={6}>

          {/* Hidden native file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".fit"
            disabled={!canEdit}
            onChange={handleFileChange}
            style={{ display: "none" }}
          />

          {/* Drag-and-drop upload area */}
          {!file && (
            <Box
              border="2px dashed"
              borderColor={
                isDragging
                  ? colors.orange
                  : colors.border
              }
              bg={
                isDragging
                  ? "rgba(252,76,2,0.08)"
                  : colors.background
              }
              borderRadius="xl"
              p={{ base: 7, md: 10 }}
              textAlign="center"
              cursor="pointer"
              transition="all 0.2s"
              role="button"
              tabIndex={0}
              aria-label="Select a Garmin FIT file"
              _hover={{
                borderColor: colors.orange,
              }}
              _focusVisible={{
                outline: "2px solid",
                outlineColor: colors.orange,
              }}
              onClick={() =>
                fileInputRef.current?.click()
              }
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" ||
                  e.key === " "
                ) {
                  e.preventDefault();

                  fileInputRef.current?.click();
                }
              }}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <Stack
                gap={3}
                align="center"
              >
                <Box
                  p={4}
                  borderRadius="full"
                  bg="rgba(252,76,2,0.12)"
                  color={colors.orange}
                >
                  <UploadCloud size={34} />
                </Box>

                <Heading size="md">
                  Drag and drop your FIT file
                </Heading>

                <Text
                  fontSize="sm"
                  color={colors.muted}
                >
                  or click to browse files
                </Text>

                <Text
                  fontSize="xs"
                  color={colors.muted}
                >
                  Garmin .fit files only
                </Text>
              </Stack>
            </Box>
          )}

          {/* Selected file */}
          {file && (
            <Box
              bg={colors.background}
              border="1px solid"
              borderColor={colors.border}
              borderRadius="lg"
              p={4}
            >
              <HStack gap={3}>
                <Box
                  p={3}
                  bg="rgba(252,76,2,0.12)"
                  color={colors.orange}
                  borderRadius="lg"
                  flexShrink={0}
                >
                  <FileText size={23} />
                </Box>

                <Box flex="1" minW={0}>
                  <Text
                    fontWeight="semibold"
                    fontSize="sm"
                    overflowWrap="anywhere"
                  >
                    {file.name}
                  </Text>

                  <Text
                    fontSize="xs"
                    color={colors.muted}
                    mt={1}
                  >
                    {formatFileSize(file.size)}
                    {" · "}
                    Garmin FIT file
                  </Text>
                </Box>

                {canEdit && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    color={colors.muted}
                    aria-label="Remove selected file"
                    _hover={{
                      bg: colors.surfaceHover,
                      color: colors.white,
                    }}
                    onClick={resetUpload}
                  >
                    <X size={19} />
                  </Button>
                )}

                {completed && (
                  <CheckCircle2
                    size={22}
                    color="#86EFAC"
                  />
                )}
              </HStack>
            </Box>
          )}

          {/* Activity name */}
          <Field.Root required>
            <Field.Label color={colors.white}>
              Activity Name
            </Field.Label>

            <Input
              value={activityName}
              onChange={(e) => {
                setActivityName(e.target.value);
                setError("");
              }}
              placeholder="e.g. Morning Run"
              bg={colors.background}
              borderColor={colors.border}
              color={colors.white}
              disabled={!canEdit}
              _focusVisible={{
                borderColor: colors.orange,
              }}
            />

            <Field.HelperText
              color={colors.muted}
            >
              Give your activity a recognizable name.
            </Field.HelperText>
          </Field.Root>

          <Field.Root>
            <Field.Label color={colors.white}>
              Activity Description (optional)
            </Field.Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={5000}
              rows={4}
              disabled={!canEdit}
              placeholder="Record how the activity went or any achievements."
              bg={colors.background}
              borderColor={colors.border}
              color={colors.white}
              _focusVisible={{ borderColor: colors.orange }}
            />
            <Field.HelperText color={colors.muted}>
              {description.length}/5000 characters
            </Field.HelperText>
          </Field.Root>

          <Button
            type="button"
            variant="outline"
            justifyContent="flex-start"
            borderColor={isFavorite ? "#FBBF24" : colors.border}
            color={isFavorite ? "#FBBF24" : colors.muted}
            aria-pressed={isFavorite}
            disabled={!canEdit}
            onClick={() => setIsFavorite((previous) => !previous)}
            _hover={{ bg: colors.surfaceHover }}
          >
            <Star size={18} fill={isFavorite ? "currentColor" : "none"} />
            {isFavorite ? "Marked as favorite" : "Mark as favorite"}
          </Button>

          {/* Upload button */}
          {!completed &&
            !loading &&
            !hasPendingJob && (
              <Button
                type="button"
                w="100%"
                size="lg"
                bg={colors.orange}
                color={colors.white}
                _hover={{
                  bg: colors.orangeHover,
                }}
                disabled={!canUpload}
                onClick={() => void upload()}
              >
                <UploadCloud size={19} />

                {failed
                  ? "Retry Upload"
                  : "Upload Activity"}
              </Button>
            )}

          {/* Processing status */}
          {loading && (
            <Box
              bg={colors.background}
              border="1px solid"
              borderColor={colors.border}
              borderRadius="lg"
              p={5}
            >
              <HStack
                gap={3}
                align="start"
              >
                <Spinner
                  size="md"
                  color={colors.orange}
                  mt={1}
                />

                <Box flex="1">
                  <Text fontWeight="semibold">
                    {!job
                      ? "Uploading activity..."
                      : job.status === "pending"
                        ? "Waiting for processing..."
                        : job.status === "completed"
                          ? "Saving activity details..."
                          : "Analyzing your workout..."}
                  </Text>

                  <Text
                    fontSize="sm"
                    color={colors.muted}
                    mt={2}
                  >
                    {!job
                      ? "Sending your FIT file to the server."
                      : job.status === "pending"
                        ? "Your activity is in the processing queue."
                        : job.status === "completed"
                          ? "Saving your optional description and favorite status."
                          : "Extracting workout data and calculating training load."}
                  </Text>
                </Box>
              </HStack>
            </Box>
          )}

          {/* Completed upload */}
          {completed && !loading && job && (
            <Stack gap={4}>
              {metadataError && (
                <Box border="1px solid" borderColor="#FBBF24" borderRadius="lg" p={4} role="alert">
                  <Text color="#FBBF24" fontWeight="semibold">
                    Workout processed, but optional details could not be saved.
                  </Text>
                  <Text color={colors.muted} fontSize="sm" mt={2}>{metadataError}</Text>
                  <Button mt={3} size="sm" variant="outline" color={colors.white}
                    onClick={() => { setLoading(true); void saveMetadata(job); }}>
                    Retry saving details
                  </Button>
                  <Text color={colors.muted} fontSize="xs" mt={2}>
                    You can also edit the details on the activity page. Do not upload the FIT file again.
                  </Text>
                </Box>
              )}
              <Box
                bg="rgba(34,197,94,0.10)"
                border="1px solid"
                borderColor="rgba(34,197,94,0.30)"
                borderRadius="lg"
                p={5}
              >
                <HStack
                  gap={3}
                  align="start"
                >
                  <CheckCircle2
                    size={23}
                    color="#86EFAC"
                  />

                  <Box flex="1">
                    <Text
                      fontWeight="semibold"
                      color="#86EFAC"
                    >
                      Activity uploaded successfully
                    </Text>

                    <Text
                      color={colors.muted}
                      fontSize="sm"
                      mt={2}
                    >
                      Your workout has been processed
                      and is ready to view.
                    </Text>
                  </Box>
                </HStack>
              </Box>

              <Button
                asChild
                w="100%"
                size="lg"
                bg={colors.orange}
                color={colors.white}
                _hover={{
                  bg: colors.orangeHover,
                }}
              >
                <Link
                  to={
                    job.workout_id
                      ? `/workouts/${job.workout_id}`
                      : "/activities"
                  }
                >
                  View Activity
                  <ArrowRight size={18} />
                </Link>
              </Button>

              <Button
                type="button"
                w="100%"
                variant="outline"
                borderColor={colors.border}
                color={colors.white}
                _hover={{
                  bg: colors.surfaceHover,
                }}
                onClick={resetUpload}
              >
                Upload Another Activity
              </Button>
            </Stack>
          )}

          {/* Failed processing */}
          {failed && (
            <Box
              bg="rgba(239,68,68,0.10)"
              border="1px solid"
              borderColor="rgba(239,68,68,0.30)"
              borderRadius="lg"
              p={4}
              role="alert"
            >
              <HStack
                gap={3}
                align="start"
              >
                <AlertCircle
                  size={21}
                  color="#FCA5A5"
                />

                <Box flex="1">
                  <Text
                    color="#FCA5A5"
                    fontWeight="semibold"
                  >
                    Processing failed
                  </Text>

                  <Text
                    color={colors.muted}
                    fontSize="sm"
                    mt={1}
                  >
                    {job.error_message ||
                      "Unable to process this FIT file."}
                  </Text>
                </Box>
              </HStack>
            </Box>
          )}

          {/* Upload or polling error */}
          {error && (
            <Box
              bg="rgba(239,68,68,0.10)"
              borderRadius="lg"
              p={4}
              role="alert"
            >
              <HStack
                gap={3}
                align="start"
              >
                <AlertCircle
                  size={20}
                  color="#FCA5A5"
                />

                <Box flex="1">
                  <Text
                    color="#FCA5A5"
                    fontSize="sm"
                  >
                    {error}
                  </Text>

                  {statusCheckFailed && (
                    <>
                      <Text
                        color={colors.muted}
                        fontSize="sm"
                        mt={2}
                      >
                        Your workout may still be
                        processing in the background.
                        Check its status again instead
                        of uploading the file twice.
                      </Text>

                      <Button
                        type="button"
                        size="sm"
                        mt={3}
                        variant="outline"
                        borderColor={colors.border}
                        color={colors.white}
                        onClick={resumePolling}
                      >
                        Check Status Again
                      </Button>
                    </>
                  )}
                </Box>
              </HStack>
            </Box>
          )}
        </Stack>
      </Box>

      {/* Supporting information */}
      <Text
        color={colors.muted}
        fontSize="xs"
        textAlign="center"
      >
        FIT files contain recorded activity,
        heart-rate, and GPS data when available.
      </Text>
    </Stack>
  );
}
