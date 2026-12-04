
import { useState } from "react";
import type { FormEvent } from "react";

import {
  Box,
  Button,
  Field,
  Heading,
  Input,
  NativeSelect,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  HStack,
} from "@chakra-ui/react";

import { ClipboardPlus, Save, X } from "lucide-react";
import { apiRequest } from "../lib/api";
import { colors } from "../theme/colors";

type Injury = {
  id: string;
};

type Props = {
  onCreated: (injury: Injury) => void;
  onCancel: () => void;
};

const inputStyle = {
  bg: colors.background,
  color: colors.white,
  borderColor: colors.border,
  _focusVisible: {
    borderColor: colors.orange,
    boxShadow: `0 0 0 1px ${colors.orange}`,
  },
};

function localDate() {
  const today = new Date();
  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
}

export default function InjuryForm({
  onCreated,
  onCancel,
}: Props) {
  const [injuryDate, setInjuryDate] = useState(localDate());
  const [injuryType, setInjuryType] = useState("");
  const [bodyLocation, setBodyLocation] = useState("");
  const [activity, setActivity] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState("not_assessed");
  const [recoveryDays, setRecoveryDays] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const days =
      recoveryDays.trim() === ""
        ? null
        : Number(recoveryDays);

    if (
      days !== null &&
      (!Number.isInteger(days) || days < 0 || days > 3650)
    ) {
      setError("Recovery estimate must be between 0 and 3650 days.");
      return;
    }

    setSaving(true);

    try {
      const result: Injury = await apiRequest("/injuries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          injury_date: injuryDate,
          injury_type: injuryType.trim(),
          body_location: bodyLocation.trim(),
          activity: activity.trim() || null,
          description: description.trim(),
          severity,
          estimated_recovery_days: days,
        }),
      });

      onCreated(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to record injury"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Box
      w="100%"
      maxW="1000px"
      mx="auto"
      px={{ base: "16px", md: "24px" }}
    >
      <Box
        w="100%"
        minW={0}
        bg={colors.surface}
        border="1px solid"
        borderColor={colors.border}
        borderRadius="2xl"
        p={{ base: 5, md: 7 }}
      >
      <HStack justify="space-between" mb={6}>
        <HStack gap={3}>
          <ClipboardPlus size={23} color={colors.orange} />
          <Heading size="lg">Log an Injury</Heading>
        </HStack>

        <Button
          size="sm"
          variant="ghost"
          color={colors.muted}
          onClick={onCancel}
          disabled={saving}
        >
          <X size={18} />
        </Button>
      </HStack>

      <form onSubmit={handleSubmit}>
        <Stack gap={5}>
        <SimpleGrid
            columns={{ base: 1, md: 2 }}
            gap={5}
            w="100%"
            minW={0}
            >
            <Field.Root required>
              <Field.Label>Injury Date</Field.Label>
              <Input
                
                type="date"
                value={injuryDate}
                onChange={(e) => setInjuryDate(e.target.value)}
                max={localDate()}
                required
                {...inputStyle}
              />
            </Field.Root>

            <Field.Root required>
              <Field.Label>Injury Type</Field.Label>
              <Input
                w="100%"
                minW={0}
                placeholder="e.g. Hamstring strain"
                value={injuryType}
                maxLength={120}
                onChange={(e) => setInjuryType(e.target.value)}
                required
                {...inputStyle}
              />
            </Field.Root>

            <Field.Root required>
              <Field.Label>Body Location</Field.Label>
              <Input
                placeholder="e.g. Right hamstring"
                value={bodyLocation}
                maxLength={120}
                onChange={(e) => setBodyLocation(e.target.value)}
                required
                {...inputStyle}
              />
            </Field.Root>

            <Field.Root>
              <Field.Label>Activity</Field.Label>
              <Input
                placeholder="e.g. Soccer"
                value={activity}
                maxLength={100}
                onChange={(e) => setActivity(e.target.value)}
                {...inputStyle}
              />
            </Field.Root>

            <Field.Root>
              <Field.Label>Severity (if assessed)</Field.Label>
              <NativeSelect.Root>
                <NativeSelect.Field
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                  bg={colors.background}
                  color={colors.white}
                  borderColor={colors.border}
                >
                  <option value="not_assessed">Not assessed</option>
                  <option value="grade_1">Grade 1</option>
                  <option value="grade_2">Grade 2</option>
                  <option value="grade_3">Grade 3</option>
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>

            <Field.Root>
              <Field.Label>Estimated Recovery (Days)</Field.Label>
              <Input
                type="number"
                min={0}
                max={3650}
                step={1}
                placeholder="e.g. 42"
                value={recoveryDays}
                onChange={(e) => setRecoveryDays(e.target.value)}
                {...inputStyle}
              />
              <Field.HelperText color={colors.muted}>
                Optional estimate, not an injury severity score.
              </Field.HelperText>
            </Field.Root>
          </SimpleGrid>

          <Field.Root required>
            <Field.Label>What happened?</Field.Label>
                <Textarea
                    w="100%"
                    minW={0}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe how the injury occurred and what you experienced."
                rows={5}
                maxLength={5000}
                required
                {...inputStyle}
                />
          </Field.Root>

          {error && (
            <Text color="#FCA5A5" fontSize="sm" role="alert">
              {error}
            </Text>
          )}

          <HStack justify="flex-end" gap={3}>
            <Button
              type="button"
              variant="outline"
              borderColor={colors.border}
              onClick={onCancel}
              disabled={saving}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              bg={colors.orange}
              color={colors.white}
              _hover={{ bg: colors.orangeHover }}
              loading={saving}
              disabled={saving}
            >
              <Save size={17} />
              Save Injury
            </Button>
          </HStack>
        </Stack>
      </form>
      </Box>
  </Box>
  );
}