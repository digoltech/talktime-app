// app.config.js
import 'dotenv/config';

export default ({ config }) => ({
  ...config,
  extra: {
    API_URL: process.env.EXPO_PUBLIC_API_URL,
    apiUrl: process.env.EXPO_PUBLIC_API_URL,
    SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  },
});
