// ========================================
// SUPABASE CLIENT — Ace Varsity JAMB
// Loaded on every page before any page-specific script
// ========================================
(function () {
  'use strict';

  const SUPABASE_URL = 'https://hrpgwpmkmllouevhrkhj.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhycGd3cG1rbWxsb3Vldmhya2hqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgxMDI1ODEsImV4cCI6MjEwMzY3ODU4MX0.o9YU8LL4M_4Y1DYUbkeXIkme64tW5xJB9bKtSet7mZo';

  if (!window.supabase) {
    console.error('Supabase SDK not loaded. Make sure the CDN script tag is included before supabase-client.js');
    return;
  }

  window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });
})();
