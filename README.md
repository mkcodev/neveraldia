# Neveraldia

Mobile app (Android first) to track fridge, freezer and pantry: stock, expiry dates, shopping list and recipes. Local-first, Spanish UI, no accounts in the MVP.

See `PLAN.md` for the roadmap and `CLAUDE.md` for project conventions.

## Development

```bash
npm install
npx expo start        # development build on a physical Android device
npm run lint
npm run typecheck
npm test
npm run db:generate   # after changing src/db/schema.ts
```

## Stack

Expo SDK 58, React Native 0.88, TypeScript (strict), Expo Router, `expo-sqlite` + Drizzle ORM, Zod, Jest.

## Configuration

Set `EXPO_PUBLIC_API_URL` (URL of the serverless API) in a local, untracked environment file. Never commit secrets.
