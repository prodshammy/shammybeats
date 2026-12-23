// Buyer accounts (sign up / sign in / saved beats) are OFF until this is filled in.
// While url or anonKey still start with "YOUR_" the whole feature stays hidden and the
// store works exactly as before (browse, preview, unlimited lease, Stripe buy links).
//
// Setup (free Supabase project): see ACCOUNTS-SETUP.md.
// The anon key is a PUBLIC key by design (it ships to every browser). Row Level Security
// in supabase/setup.sql is what protects the data. NEVER put the service_role key here.
window.AUTH_CONFIG = {
  url: "YOUR_SUPABASE_URL",          // e.g. https://abcdxyzcompany.supabase.co
  anonKey: "YOUR_SUPABASE_ANON_KEY", // Project Settings > API > anon / publishable key
  googleEnabled: false,              // set true after turning on Google in Supabase Auth > Providers
};
