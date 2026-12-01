/* Supabase connection for the live site. The publishable key is meant to be public:
 * the database rules (RLS in supabase/schema.sql) decide what each visitor can see or change.
 * Never put the secret / service_role key here. Delete this file to run in browser-only preview mode. */
window.YBL_CONFIG = {
  supabaseUrl: "https://mtlextlbykhrgszetmkq.supabase.co",
  supabaseKey: "sb_publishable_SI7ZjzsfYrWOlce8ePE7JQ_k2oDQn3_",
};
