
import { Link } from "react-router-dom";

import {
  Box,
  Button,
  Heading,
  Text,
  Stack,
  HStack,
  SimpleGrid,
  Flex,
} from "@chakra-ui/react";

import {
  Watch,
  Download,
  UploadCloud,
  ChartNoAxesCombined,
  ArrowRight,
  ExternalLink,
  Activity,
} from "lucide-react";

import { colors } from "../theme/colors";

const cardStyle = {
  bg: colors.surface,
  border: "1px solid",
  borderColor: colors.border,
  borderRadius: "xl",
};

const steps = [
  {
    title: "Record your activity",
    description:
      "Record your workout using your Garmin wearable device.",
    icon: Watch,
  },
  {
    title: "Export your FIT file",
    description:
      "Download your original activity file from Garmin Connect.",
    icon: Download,
  },
  {
    title: "Upload your activity",
    description:
      "Upload your FIT file and customize your activity name and description.",
    icon: UploadCloud,
  },
  {
    title: "Analyze your training",
    description:
      "Explore your workout statistics, workload trends, and injury history.",
    icon: ChartNoAxesCombined,
  },
];

const exportSteps = [
  {
    title: "Open Garmin Connect",
    description:
      "Visit the Garmin Connect website and sign in to your Garmin account.",
  },
  {
    title: "Select an activity",
    description:
      "Navigate to your activity history and open the workout you want to upload.",
  },
  {
    title: "Export the original file",
    description:
      "Open the activity settings menu and select Export Original to download the activity file.",
  },
  {
    title: "Extract the FIT file",
    description:
      "If the activity downloads as a ZIP file, extract it and locate the .fit file inside.",
  },
  {
    title: "Upload your workout",
    description:
      "Navigate to the Upload page, select your FIT file, and upload your activity.",
  },
];

export default function Home() {
  return (
    <Stack
      gap={10}
      w="100%"
      minW={0}
      color={colors.white}
    >
      {/* Welcome section */}
      <Box py={{ base: 5, md: 10 }}>
        <HStack gap={2} mb={5}>
          <Activity
            size={20}
            color={colors.orange}
          />

          <Text
            color={colors.orange}
            fontSize="sm"
            fontWeight="semibold"
            letterSpacing="wide"
          >
            ATHLETIC WORKLOAD
          </Text>
        </HStack>

        <Heading
          fontSize={{ base: "3xl", md: "5xl" }}
          lineHeight="1.2"
          maxW="800px"
        >
          Understand your training.
        </Heading>

        <Text
          color={colors.muted}
          fontSize={{ base: "md", md: "lg" }}
          lineHeight="1.8"
          maxW="700px"
          mt={5}
        >
          Monitor your athletic workload, document
          your achievements, and track your injury
          recovery using data collected from your
          Garmin wearable.
        </Text>

        <Flex gap={3} wrap="wrap" mt={7}>
          <Button
            asChild
            size="lg"
            bg={colors.orange}
            color={colors.white}
            _hover={{
              bg: colors.orangeHover,
            }}
          >
            <Link to="/upload">
              <UploadCloud size={19} />
              Upload Activity
            </Link>
          </Button>

          <Button
            asChild
            size="lg"
            variant="outline"
            borderColor={colors.border}
            color={colors.white}
            _hover={{
              bg: colors.surfaceHover,
            }}
          >
            <Link to="/dashboard">
              View Dashboard
              <ArrowRight size={18} />
            </Link>
          </Button>
        </Flex>
      </Box>

      {/* Getting started */}
      <Stack gap={5}>
        <Box>
          <Heading size="xl">
            Getting Started
          </Heading>

          <Text
            color={colors.muted}
            fontSize="sm"
            mt={2}
          >
            Get started in four simple steps.
          </Text>
        </Box>

        <SimpleGrid
          columns={{ base: 1, sm: 2, lg: 4 }}
          gap={4}
        >
          {steps.map((step, index) => {
            const Icon = step.icon;

            return (
              <Box
                key={step.title}
                {...cardStyle}
                p={5}
              >
                <Stack gap={4}>
                  <HStack justify="space-between">
                    <Box
                      p={3}
                      bg="rgba(252,76,2,0.12)"
                      color={colors.orange}
                      borderRadius="lg"
                    >
                      <Icon size={24} />
                    </Box>

                    <Text
                      color={colors.muted}
                      fontSize="sm"
                      fontWeight="semibold"
                    >
                      {String(index + 1).padStart(
                        2,
                        "0"
                      )}
                    </Text>
                  </HStack>

                  <Heading size="md">
                    {step.title}
                  </Heading>

                  <Text
                    color={colors.muted}
                    fontSize="sm"
                    lineHeight="1.7"
                  >
                    {step.description}
                  </Text>
                </Stack>
              </Box>
            );
          })}
        </SimpleGrid>
      </Stack>

      {/* Garmin Connect documentation */}
      <Stack gap={5}>
        <Box>
          <Heading size="xl">
            How to Export a Garmin FIT File
          </Heading>

          <Text
            color={colors.muted}
            fontSize="sm"
            mt={2}
          >
            Follow these instructions to download
            your activity from Garmin Connect.
          </Text>
        </Box>

        <Box
          {...cardStyle}
          p={{ base: 5, md: 7 }}
        >
          <Stack gap={7}>
            {exportSteps.map((step, index) => (
              <Box key={step.title}>
                <HStack align="start" gap={4}>
                  <Flex
                    w="36px"
                    h="36px"
                    flexShrink={0}
                    align="center"
                    justify="center"
                    borderRadius="full"
                    bg="rgba(252,76,2,0.12)"
                    color={colors.orange}
                    fontWeight="bold"
                  >
                    {index + 1}
                  </Flex>

                  <Box flex="1" minW={0}>
                    <Heading size="md" mb={2}>
                      {step.title}
                    </Heading>

                    <Text
                      color={colors.muted}
                      fontSize="sm"
                      lineHeight="1.8"
                    >
                      {step.description}
                    </Text>

                    {index === 0 && (
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        borderColor={colors.border}
                        color={colors.white}
                        mt={4}
                        _hover={{
                          bg: colors.surfaceHover,
                        }}
                      >
                        <a
                          href="https://connect.garmin.com/"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open Garmin Connect
                          <ExternalLink size={15} />
                        </a>
                      </Button>
                    )}

                    {/* Garmin screenshots can be
                        inserted here later. */}
                  </Box>
                </HStack>

                {index < exportSteps.length - 1 && (
                  <Box
                    borderBottom="1px solid"
                    borderColor={colors.border}
                    mt={6}
                  />
                )}
              </Box>
            ))}
          </Stack>
        </Box>
      </Stack>

      {/* Athlete profile reminder */}
      <Box
        {...cardStyle}
        p={{ base: 5, md: 7 }}
      >
        <Stack gap={3}>
          <Heading size="md">
            Configure Your Athlete Profile
          </Heading>

          <Text
            color={colors.muted}
            fontSize="sm"
            lineHeight="1.8"
          >
            Before uploading your workouts, configure
            your maximum heart rate and preferred
            distance unit. Your maximum heart rate
            is used to personalize your training
            workload calculations.
          </Text>

          <Button
            asChild
            alignSelf="flex-start"
            variant="outline"
            borderColor={colors.border}
            color={colors.white}
            _hover={{
              bg: colors.surfaceHover,
            }}
          >
            <Link to="/profile">
              Configure Profile
              <ArrowRight size={17} />
            </Link>
          </Button>
        </Stack>
      </Box>

      {/* Supporting information */}
      <Text
        color={colors.muted}
        fontSize="xs"
        textAlign="center"
        lineHeight="1.7"
      >
        Athletic Workload provides training analytics
        and recovery tracking for informational purposes.
        Workload advisories are not medical diagnoses
        or guarantees of injury prevention.
      </Text>
    </Stack>
  );
}
