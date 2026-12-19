import { Spinner } from "../components/ui";
import { useSession } from "../auth/SessionContext";
import { Navigate } from "@/dom/router";
import { Div } from "@/dom/dom";
import Landing from "./Landing";

/**
 * "/" is the public introduction, but only for visitors who have no session:
 * once signed in there is a real dashboard to show instead.
 */
export default function LandingOrDashboard() {
  const { user, initializing } = useSession();
  // Wait for the stored token to resolve, so a signed-in member does not see
  // the introduction flash past on every launch.
  if (initializing) {
    return (
      <Div className="flex justify-center py-16">
        <Spinner />
      </Div>
    );
  }
  return user ? <Navigate to="/dashboard" replace /> : <Landing />;
}
