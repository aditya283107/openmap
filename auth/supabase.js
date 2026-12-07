
/* =========================================
   OPENMAP SUPABASE CONFIGURATION
========================================= */

const SUPABASE_URL = "https://ukjbczcnyshmvugnhssj.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_I9kMvkWiGwS5M9J8aKmDQQ_-99oIGz9";


/* =========================================
   INITIALIZE SUPABASE CLIENT
========================================= */

if (
    !SUPABASE_URL.startsWith("https://ukjbczcnyshmvugnhssj.supabase.co") ||
    SUPABASE_URL.includes("YOUR_SUPABASE")
) {
    throw new Error("Configure your Supabase project URL.");
}

if (
    !SUPABASE_PUBLISHABLE_KEY ||
    SUPABASE_PUBLISHABLE_KEY.includes("YOUR_SUPABASE")
) {
    throw new Error("Configure your Supabase publishable key.");
}

window.openMapSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
        auth: {
            autoRefreshToken: true,
            persistSession: true,
            detectSessionInUrl: true
        }
    }
);

console.log("OpenMap Supabase initialized successfully.");