import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";

/** Sends a signed-in visitor of a public screen to their profile. */
export function useRedirectIfSignedIn() {
  const navigate = useNavigate();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && event !== "PASSWORD_RECOVERY") void navigate({ to: "/feed" });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);
}
