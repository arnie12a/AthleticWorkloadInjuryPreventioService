
import {
    Box,
    Heading,
    HStack,
    Stack,
    Text,
    Badge,
  } from "@chakra-ui/react";
  
  import { CalendarDays, HeartPulse } from "lucide-react";
  import { colors } from "../theme/colors";
  
  export type InjuryUpdate = {
    id: string;
    injury_id: string;
    update_date: string;
    pain_level: number | null;
    notes: string | null;
    activity_tolerance: string | null;
    created_at: string;
  };
  
  type Props = {
    updates: InjuryUpdate[];
  };
  
  function formatDate(value: string) {
    const [year, month, day] = value.split("-").map(Number);
  
    return new Date(year, month - 1, day).toLocaleDateString(
      "en-US",
      { month: "long", day: "numeric", year: "numeric" }
    );
  }
  
  export default function InjuryTimeline({ updates }: Props) {
    const sorted = [...updates].sort(
      (a, b) => b.update_date.localeCompare(a.update_date)
    );
  
    return (
      <Stack gap={5}>
        <HStack gap={3}>
          <CalendarDays size={22} color={colors.orange} />
          <Heading size="lg">Recovery Timeline</Heading>
        </HStack>
  
        {sorted.length === 0 ? (
          <Box
            bg={colors.surface}
            border="1px solid"
            borderColor={colors.border}
            borderRadius="xl"
            p={6}
          >
            <Text color={colors.muted}>
              No recovery updates yet. Add your first update
              to begin tracking progress.
            </Text>
          </Box>
        ) : (
          <Stack gap={4}>
            {sorted.map((update) => (
              <Box
                key={update.id}
                bg={colors.surface}
                border="1px solid"
                borderColor={colors.border}
                borderLeft="4px solid"
                borderLeftColor={colors.orange}
                borderRadius="xl"
                p={5}
              >
                <HStack justify="space-between" wrap="wrap" gap={3} mb={4}>
                  <Text fontWeight="semibold">
                    {formatDate(update.update_date)}
                  </Text>
  
                  {update.pain_level != null && (
                    <Badge colorPalette="orange" variant="subtle">
                      Pain: {update.pain_level}/10
                    </Badge>
                  )}
                </HStack>
  
                {update.activity_tolerance && (
                  <HStack gap={2} mb={3}>
                    <HeartPulse size={17} color={colors.orange} />
                    <Text color={colors.muted} fontSize="sm">
                      Activity tolerance:
                    </Text>
                    <Text fontSize="sm">
                      {update.activity_tolerance}
                    </Text>
                  </HStack>
                )}
  
                {update.notes && (
                  <Text color={colors.white} lineHeight="1.8">
                    {update.notes}
                  </Text>
                )}
              </Box>
            ))}
          </Stack>
        )}
      </Stack>
    );
  }
  