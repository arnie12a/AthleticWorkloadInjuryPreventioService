
import { useState } from "react";
import type { FormEvent } from "react";
import {
  Box, Button, Field, Input, Stack,
  Text, Heading, Center, HStack,
} from "@chakra-ui/react";
import { Activity, Mail, Lock } from "lucide-react";
import { supabase } from "../lib/supabase";
import { colors } from "../theme/colors";

const inputStyles = {
  bg: colors.background,
  borderColor: colors.border,
  color: colors.white,
  _placeholder: { color: "#64748b" },
  _focusVisible: {
    borderColor: colors.orange,
    boxShadow: `0 0 0 1px ${colors.orange}`,
  },
};

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSignup, setIsSignup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const passwordsMatch = password === confirmPassword;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setIsError(false);

    if (isSignup && !passwordsMatch) {
      setIsError(true);
      setMessage("Passwords do not match.");
      return;
    }

    if (password.length < 6) {
      setIsError(true);
      setMessage("Password must contain at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        setMessage(
          data.session
            ? "Account created successfully!"
            : "Check your email to confirm your account."
        );

        setPassword("");
        setConfirmPassword("");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      }
    } catch (err) {
      setIsError(true);
      setMessage(
        err instanceof Error ? err.message : "Authentication failed"
      );
    } finally {
      setLoading(false);
    }
  }

  function toggleMode() {
    setIsSignup((previous) => !previous);
    setPassword("");
    setConfirmPassword("");
    setMessage("");
    setIsError(false);
  }

  return (
    <Center minH="100vh" bg={colors.background} px={4} py={10}>
      <Box
        w="full"
        maxW="440px"
        bg={colors.surface}
        border="1px solid"
        borderColor={colors.border}
        borderRadius="2xl"
        p={{ base: 6, md: 8 }}
        boxShadow="0 20px 60px rgba(0,0,0,0.25)"
      >
        <form onSubmit={handleSubmit}>
          <Stack gap={6}>
            <Stack align="center" gap={3}>
              <Center
                w="64px"
                h="64px"
                bg="rgba(252,76,2,0.13)"
                borderRadius="2xl"
              >
                <Activity size={34} color={colors.orange} />
              </Center>

              <Heading size="2xl" color={colors.white}>
                Athletic Workload
              </Heading>

              <Text color={colors.muted} textAlign="center" fontSize="sm">
                Track your training. Understand your workload.
              </Text>
            </Stack>

            <Box>
              <Heading size="lg" color={colors.white} mb={2}>
                {isSignup ? "Create an account" : "Welcome back"}
              </Heading>
              <Text color={colors.muted} fontSize="sm">
                {isSignup
                  ? "Create your account to analyze Garmin activities."
                  : "Sign in to explore your training history."}
              </Text>
            </Box>

            <Field.Root required>
              <Field.Label color={colors.white}>
                <Mail size={15} /> Email address
              </Field.Label>
              <Input
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                {...inputStyles}
              />
            </Field.Root>

            <Field.Root required>
              <Field.Label color={colors.white}>
                <Lock size={15} /> Password
              </Field.Label>
              <Input
                type="password"
                placeholder={isSignup ? "Create password" : "Password"}
                autoComplete={isSignup ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
                {...inputStyles}
              />
            </Field.Root>

            {isSignup && (
              <Field.Root
                required
                invalid={confirmPassword.length > 0 && !passwordsMatch}
              >
                <Field.Label color={colors.white}>
                  <Lock size={15} /> Confirm password
                </Field.Label>
                <Input
                  type="password"
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={6}
                  required
                  {...inputStyles}
                />

                {confirmPassword.length > 0 && (
                  <Text
                    fontSize="xs"
                    color={passwordsMatch ? colors.green : "#FCA5A5"}
                  >
                    {passwordsMatch
                      ? "Passwords match"
                      : "Passwords do not match"}
                  </Text>
                )}
              </Field.Root>
            )}

            {message && (
              <Box
                bg={isError ? "rgba(239,68,68,0.12)" : "rgba(34,197,94,0.12)"}
                borderRadius="lg"
                p={3}
                role={isError ? "alert" : "status"}
              >
                <Text
                  fontSize="sm"
                  color={isError ? "#FCA5A5" : "#86EFAC"}
                >
                  {message}
                </Text>
              </Box>
            )}

            <Button
              type="submit"
              w="full"
              size="lg"
              bg={colors.orange}
              color={colors.white}
              loading={loading}
              disabled={
                loading ||
                (isSignup && (!confirmPassword || !passwordsMatch))
              }
              _hover={{ bg: colors.orangeHover }}
            >
              {isSignup ? "Create Account" : "Log In"}
            </Button>

            <HStack justify="center" gap={1} wrap="wrap">
              <Text color={colors.muted} fontSize="sm">
                {isSignup
                  ? "Already have an account?"
                  : "Don't have an account?"}
              </Text>
              <Button
                type="button"
                variant="plain"
                size="sm"
                color={colors.orange}
                onClick={toggleMode}
                disabled={loading}
              >
                {isSignup ? "Log in" : "Sign up"}
              </Button>
            </HStack>
          </Stack>
        </form>
      </Box>
    </Center>
  );
}
