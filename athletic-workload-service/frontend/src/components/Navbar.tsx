
import { Link, NavLink } from "react-router-dom";

import {
  Box,
  Flex,
  HStack,
  Text,
  Button,
} from "@chakra-ui/react";

import {
  Activity,
  LayoutDashboard,
  Upload,
  HeartPulse,
  UserRound,
  LogOut,
} from "lucide-react";

import { supabase } from "../lib/supabase";
import { colors } from "../theme/colors";

const links = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    to: "/activities",
    label: "Activities",
    icon: Activity,
  },
  {
    to: "/upload",
    label: "Upload",
    icon: Upload,
  },
  {
    to: "/injuries",
    label: "Injuries",
    icon: HeartPulse,
  },
  {
    to: "/profile",
    label: "Profile",
    icon: UserRound,
  },
];

export default function Navbar() {
  async function logout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout failed:", error.message);
    }
  }

  return (
    <Box
      as="header"
      bg={colors.background}
      borderBottom="1px solid"
      borderColor={colors.border}
      position="sticky"
      top={0}
      zIndex={1000}
    >
      <Flex
        w="100%"
        maxW="1280px"
        mx="auto"
        px={{ base: "20px", md: "32px", lg: "48px" }}
        py={4}
        align="center"
        justify="space-between"
        wrap="wrap"
        gap={4}
      >
        {/* Application logo — Home page */}
        <Link
          to="/"
          aria-label="Athletic Workload home"
        >
          <HStack gap={3}>
            <Box
              bg="rgba(252,76,2,0.13)"
              color={colors.orange}
              p={2}
              borderRadius="lg"
            >
              <Activity size={24} />
            </Box>

            <Text
              fontWeight="bold"
              fontSize="lg"
              color={colors.white}
            >
              Athletic Workload
            </Text>
          </HStack>
        </Link>

        {/* Navigation */}
        <HStack
          gap={1}
          wrap="wrap"
          order={{ base: 3, lg: 2 }}
          w={{ base: "100%", lg: "auto" }}
        >
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to}>
              {({ isActive }) => (
                <HStack
                  gap={2}
                  px={{ base: 2, md: 3 }}
                  py={2}
                  borderRadius="lg"
                  bg={
                    isActive
                      ? "rgba(252,76,2,0.13)"
                      : "transparent"
                  }
                  color={
                    isActive
                      ? colors.orange
                      : colors.muted
                  }
                  fontWeight={
                    isActive ? "semibold" : "normal"
                  }
                  transition="all 0.2s"
                  _hover={{
                    bg: colors.surfaceHover,
                    color: colors.white,
                  }}
                >
                  <Icon size={17} />

                  <Text fontSize="sm">
                    {label}
                  </Text>
                </HStack>
              )}
            </NavLink>
          ))}
        </HStack>

        {/* Sign out */}
        <Button
          order={{ base: 2, lg: 3 }}
          size="sm"
          variant="outline"
          borderColor={colors.border}
          color={colors.muted}
          _hover={{
            bg: colors.surfaceHover,
            color: colors.white,
          }}
          onClick={logout}
          aria-label="Log out"
        >
          <LogOut size={16} />

          <Text display={{ base: "none", md: "block" }}>
            Log out
          </Text>
        </Button>
      </Flex>
    </Box>
  );
}
