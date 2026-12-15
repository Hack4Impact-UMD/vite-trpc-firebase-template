# Vite + tRPC + Firebase template

A minimal monorepo for a full-stack TypeScript application.

- **Frontend** - React and Vite with [TanStack Router](https://tanstack.com/router) and Tailwind CSS, in
  `packages/frontend`.
- **Backend** - [tRPC](https://trpc.io) on Express, on Firebase Cloud Functions, in `packages/backend`.
- **Shared code** - types, utils, and arktype schemas, in `packages/common`.

Monorepo tooling is provided by [Turborepo](https://turborepo.dev).

> [!IMPORTANT]  
> Please read the **Connect to a real Firebase project** and **Deploy** sections below fully. Before deploying, you must configure your repo with the correct secrets and variables. If not configured, automatic deployment will be skipped.

## What's included?

- Basic routing setup with some example pages and protected routes
- Basic database setup with Firestore
- Minimal login/logout flow
- Authentication state provided through the router context
- Demo procedures, queries, and mutations
- Sample unit and E2E tests

> [!NOTE]  
> Unit and E2E tests are configured to run against the Firebase emulator. You have full emulated access to services like Firestore and auth without the need for mocks. Calls to those services in your code running under vitest or playwright will automatically hit the emulated services without any test-specific changes needed.

## Before you start

Install these tools first:

| Tool    | Version                                                |
| ------- | ------------------------------------------------------ |
| Node.js | 22 or later                                            |
| pnpm    | 11 or later                                            |
| Java    | 21 or later (the Auth and Firestore emulators need it) |

Note: Before deploying, make sure to replace all instances of `demo-vtf-template` with your actual Firebase project ID.

## Install

```sh
pnpm install
```

## Start the development environment

```sh
pnpm dev
```

The dev command starts three processes:

- Vite, on <http://127.0.0.1:5173>.
- The esbuild watcher, which bundles the backend after each change.
- The Firebase emulators. The Emulator UI is on <http://127.0.0.1:4000>.

## Check the code

```sh
pnpm checks      # lint, format, types, and unit tests
pnpm test:e2e    # Playwright, against the emulators
```

You can also run each check alone:

```sh
pnpm lint
pnpm format         # write the changes
pnpm format:check   # only report the problems
pnpm typecheck
pnpm test
```

> [!IMPORTANT]  
> CI checks may not be required after cloning the template. See the CI section below for details.

## Connect to a real Firebase project

1. Make a project in the [Firebase console](https://console.firebase.google.com).
2. Turn on Authentication, Firestore, Hosting, and Cloud Functions.
3. Set the project for the Firebase CLI:

   ```sh
   pnpm exec firebase use --add
   ```

4. Copy `.env.example` to `.env`.
5. Put your web app configuration in `.env`.

## Deploy

To deploy manually, run:

```sh
pnpm deploy
```

Cloud functions are built with esbuild which puts the backend and `@repo/common` into one file,
`packages/backend/dist/index.js`. The build also writes a small
`package.json` next to it. That file has no `workspace:*` dependency, so
Firebase can install it. This is necessary, because Firebase cannot read a
pnpm workspace.

To configure automatic deployment with GitHub Actions, you must set the following values and secrets. If these are not set, the deploy action will be skipped:

- Replace all instances of `demo-vtf-template` with your real project ID.
- GitHub actions secret `FIREBASE_SERVICE_ACCOUNT` - a service account key, in JSON.
- GitHub actions secret `VITE_FIREBASE_API_KEY`.
- GitHub actions variables `FIREBASE_PROJECT_ID`, `VITE_FIREBASE_AUTH_DOMAIN`,
  `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID`.

## Why use this stack?

### TanStack Query

[TanStack Query](https://tanstack.com/query/latest) is the standard library for fetching data from your frontend
and managing related state. It provides query and mutation hooks that simplify
the data fetching lifecycle by handling caching and loading + error states for
you.

Instead of fetching in a `useEffect`, always use query and mutation hooks to
manage state between your frontend and backend.

### TanStack Router

[TanStack Router](https://tanstack.com/router/latest) is a typesafe page router. It uses file based routing, meaning
the route map of your app is defined by the directory structure of your
pages.

TanStack Router also provides powerful validation, data loading, context management,
and type checking features that ensure your routing is more robust. For example,
linking to a non-existent page in your app becomes a type error that you can catch at
build time.

### tRPC

[tRPC](https://trpc.io) is a typesafe remote procedure call framework. It allows you to define
procedures on your backend (think of these as functions) and call them
from your frontend.

tRPC differentiates itself from other frameworks by ensuring that you can only
call your backend with input that adheres to the expected schema. Likewise, tRPC
makes your frontend aware of the exact schema that each procedure will return.

Combined, this provides a better developer experience (your editor will show you
the types each procedure accepts and returns) and rules out an entire class of bugs
at build time (you can no longer give your backend bad data!).

tRPC is tightly integrated with TanStack Query, allowing you to easily turn your
procedures into queries and mutations. You'll see examples of this in the template.

### ArkType

[ArkType](https://arktype.io/) is a schema validator that prioritizes performance
and similarity to TypeScript syntax. It is used at the boundary between the frontend
and backend to ensure data is the correct shape and structure as it's passed
across the wire.

It is highly recommended that you define all your data models as schemas first, then
infer their associated type with `.infer`. This reduces duplication and eliminates drift
between the schema and its associated TypeScript type.

ArkType adheres to the standard schema spec. Thus, you can drop in any equivalent schema
validator if you prefer, like Zod.

### oxc

[oxc](https://oxc.rs/) provides a collection of fast tooling for JavaScript and TypeScript.
This template uses `oxlint` for linting and `oxfmt` for formatting. `oxlint` is mostly
compatible with `eslint` and `oxfmt` is fully compatible with `prettier`.

## How a request finds the API

The frontend always calls the relative path `/api/trpc`.

- In development, Vite proxies `/api` to the Functions emulator.
- In production, Firebase Hosting sends `/api/**` to the `api` function.

## Add a page

TanStack Router reads the files in `packages/frontend/src/routes`. TanStack Router uses file-based routing, meaning the name of the file and its path gives the route URL.

To add a page:

1. Ensure the dev environment is running. This is necessary for Vite to autogenerate the route boilerplate after you create route file.
1. Make a file, for example `src/routes/about.tsx`.
1. Vite will autogenerate the route scaffold in the file for you.

The Vite plugin writes `src/routeTree.gen.ts` again after each change. Never edit this file manually.

## Import paths

Lint rules ban relative import paths in favor of one of these aliases:

| Alias         | Points to                 |
| ------------- | ------------------------- |
| `@common/*`   | `packages/common/src/*`   |
| `@backend/*`  | `packages/backend/src/*`  |
| `@frontend/*` | `packages/frontend/src/*` |
| `@e2e/*`      | `e2e/*`                   |

```ts
import { auth } from "@frontend/lib/firebase.ts"; // good
import { auth } from "../lib/firebase.ts"; // error
```

## Add a procedure

1. Put the input schema in `packages/common/src/schemas.ts`.
2. Add the procedure to `packages/backend/src/routers/index.ts`. Use
   `publicProcedure` for open access. Use `protectedProcedure` to make a
   Firebase ID token necessary.
3. Call the procedure from the frontend with `trpc.<name>.queryOptions()`.

Your editor should show the new input and output types for the procedure live.

For unit tests of the new procedure, copy the pattern in
`packages/backend/src/routers/index.test.ts` and `packages/backend/src/routers/notes.test.ts`. These tests call the procedures
directly and have access to Firebase emulator services. You should not mock firestore or other emulated services.

## CI checks

After cloning this template, CI jobs may not be marked as blocking/required. In order to make the full CI suite blocking, use the following command or the GitHub rulesets UI:

```sh
gh api -X POST repos/:owner/:repo/rulesets --input - <<'EOF'
{
  "name": "main",
  "target": "branch",
  "enforcement": "active",
  "conditions": {
    "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] }
  },
  "rules": [
    { "type": "pull_request" },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [
          { "context": "Typecheck" },
          { "context": "Lint" },
          { "context": "Format" },
          { "context": "Unit Tests" },
          { "context": "E2E Tests" },
          { "context": "Full Build" }
        ]
      }
    }
  ]
}
EOF
```

## Layout

```
packages/common     Types and arktype schemas. No build step.
packages/backend    tRPC router, Express app, auth middleware.
packages/frontend   React application, routes, and tRPC client.
e2e                 Playwright tests.
firebase.json       Emulators, Hosting rewrite, and function source.
firebase.test.json  Emulator ports for unit tests, separate from dev.
turbo.json          The build, typecheck, and lint tasks.
vitest.config.ts    One unit-test runner for all packages.
```
