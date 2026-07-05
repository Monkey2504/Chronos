# Cerbère & Chronos — frontend

One technology, two sites. The same Expo/React Native app, the same smart
contracts, the same Google/email login and € plumbing — shipped as **two
separate sites**, each with a single promise:

| Site        | `EXPO_PUBLIC_PRODUCT` | Promise                                      |
| ----------- | --------------------- | -------------------------------------------- |
| **Cerbère** | `cerbere` (default)   | Lock a sum until a date you choose (le coffre). |
| **Chronos** | `chronos`             | Drip a sum over time (la marée).             |

A single build-time flag (`EXPO_PUBLIC_PRODUCT`) decides which face the bundle
wears: its landing universe, its dashboard, its title/meta. See
`src/lib/product.ts`.

### Deploying the two sites

Create **two Vercel projects** from this same repo (root: `frontend/`). They
share `vercel.json`; only their env vars and domains differ:

- **Cerbère project** → domain `cerbere.…`, set `EXPO_PUBLIC_PRODUCT=cerbere`
- **Chronos project** → domain `chronos.…`, set `EXPO_PUBLIC_PRODUCT=chronos`

Plus the shared contract/network vars (see `.env.example`). The build runs
`expo export --platform web --clear` (the `--clear` matters: Metro's transform
cache key doesn't include `EXPO_PUBLIC_*` values, so without it a redeploy could
reuse the other site's inlined flag).

Build one site locally:

```bash
EXPO_PUBLIC_PRODUCT=chronos npx expo export --platform web --clear
```

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
