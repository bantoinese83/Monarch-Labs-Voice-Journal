# Environment Setup Guide

## 1. Create Environment Variables File

Create a `.env.local` file in the root directory with the following content:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here

# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here

# Environment
NODE_ENV=development

# Optional: Sentry DSN for error tracking
# NEXT_PUBLIC_SENTRY_DSN=your_sentry_dsn_here

# Optional: Google Analytics
# NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX
```

## 2. Get Your API Keys

### Supabase Setup:
1. Go to [supabase.com](https://supabase.com)
2. Create a new project or use existing one
3. Go to Settings > API
4. Copy the Project URL and anon/public key

### OpenAI Setup:
1. Go to [platform.openai.com](https://platform.openai.com)
2. Create an API key
3. Copy the key (starts with `sk-`)

## 3. Replace Placeholder Values

Replace the placeholder values in `.env.local` with your actual API keys.

## 4. Test Environment Variables

Run the validation script to check if all variables are set correctly:

```bash
npm run validate:env
```

## 5. Build the Application

Once environment variables are set, run:

```bash
npm run build
```
