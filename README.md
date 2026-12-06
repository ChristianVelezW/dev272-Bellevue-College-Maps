Updated README:

## Our Team Project – BC Maps

### About the App

Our app is made to help students, faculty and visitors find places on the Bellevue College campus. Finding a classroom, office or building can be confusing especially, for new students or first time visitors. The goal of our app is to make campus travel easier by letting users search for a location and see exactly where it is. We want to create a simple easy to use experience that helps people spend time looking for rooms and more time going to the places they need to go.

## Team Members and Roles


| GitHub Username | Primary Role | Secondary Role |
| --- | --- | --- |
| TheAndyAndroid (Andrew) | UI/UX Designer | Frontend Developer |
| sa-lem666 (Salem) | Project Manager | UI/UX Designer |
| Z-eyob-Job (Eyob) | Backend Developer | Frontend Developer |
| ChristianVelezW (Christian) | QA Engineer | Backend / Frontend Developer |
| Everyone (if needed) | DevOps | |

## Screens

### Main Screens

| Screen | Route | Purpose |
| --- | --- | --- |
| Map | /(tabs)/index | Main campus screen with search access, location filters, and featured buildings. |
| Search | /(tabs)/search | Search buildings and rooms, filter results, and open building details |
| Profile | /(tabs)/profile | View saved places, manage navigation preferences, and access issue reporting |

### Additional Screens

| Screen | Route | Purpose |
| --- | --- | --- |
| Building Detail | /building/[id] | View building information, floors, and available rooms |
| Navigation | /navigate/[roomId] | Access directions and navigation guidance for a selected room |
| Save Place | /place/new | Create and save a custom campus location |
| Report an Issue | /report | Submit reports about incorrect campus information or other issues |

## Current App Features

- Search for campus buildings and rooms
- Filter search results by buildings, rooms, and accessibility
- View individual building details and available floors
- View rooms within each building
- Navigate from a selected room to its navigation screen
- Calculate campus routes using campus graph and routing utilities
- Display navigation guidance with step by step directions
- Save custom campus locations with building and room information
- Report campus issues, including incorrect building or room information
- Change accessibility and stair avoidance preferences
- Retrieve and store campus information through Supabase
- Added pull to refresh
- Loading, Error, and Retry states with retry button


## Form Features

### Save a Place

- Select a campus building
- Optionally select a room
- Enter a location name
- Choose a location type
- Add optional notes
- Replaced campus data calls in SavePlace with TanStack Queries

### Report an Issue

- Select an issue category
- Select the building and optionally a room
- Describe the issue
- Validate the description length (20–300 characters)
- Include an optional photo upload to help clarify the issue

### Both Forms

- Validation required fields and character limits before submission
- Display loading states while data is being submitted
- Display error messages if a submission fails
- Send successfully submitted information to Supabase
- Show a confirmation message when submission succeeds

## Advanced Feature: Campus Navigation and Route Guidance

Our advanced feature that we've developed is campus route guidance. The app uses campus building and path data to calculate routes and provide step by step navigation instructions. The goal is to help users understand how to get from one campus location to another instead of simply showing them where a building is located.

## Features

- Campus graph data for connecting locations
- Route calculations to determine paths between locations
- Indoor navigation steps and maneuver instructions

## Backend and Database

BC Maps uses Supabase as its backend for storing relavent data

The database currently includes the following tables:

| Table | Purpose |
| --- | --- |
|buildings | Stores campus building information |
|rooms | Stores room information and connects rooms to buildings |
|saved_places | Stores locations saved by users |
|reports | Stores submitted campus issue reports |

Buildings and rooms are available through public read access. Saved places and issue reports use Supabase database operations to retrieve and submit records.

The database schema, security policies, and sample data are maintained in:

`src/app/supabase/schema.sql`

A migration file is also available at:

`src/app/supabase/migration.sql`

## Getting Started

To get the project running on your computer, make sure you have Node.js, pnpm, and Git installed first.


### 1. Install dependencies

```bash
pnpm install
```

### 2. Set up environment variables

Create a .env file in the root directory of the project. Add the environment variables required by the application.

For our BC Maps app, the variables are reserved for backend and database configuration:

```env
EXPO_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-publishable-anon-key>
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=<your_google_maps_api_key_here>
```

The actual values should be provided through the Supabase project settings. Do not commit private keys, passwords, or other secrets to GitHub.

`EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` stays in the project's `.env` file (alongside the Supabase credentials) and is wired through `app.config.ts` so the custom Android build bakes it into the native manifest.

### 3. Set up the Supabase database (`src/app/supabase/schema.sql`)

All table definitions, Row Level Security (RLS) policies, and seed rows are stored in `src/app/supabase/schema.sql`:

1. Open your project in the [Supabase Dashboard](https://supabase.com) and go to **SQL Editor → New Query**.
2. Copy the contents of `src/app/supabase/schema.sql` and click **Run**.
3. Verify in the **Table Editor** that `buildings`, `rooms`, `saved_places`, and `reports` exist and are populated.


### 4. Running the App

- Default (`pnpm start` — Expo Go): Launches in Expo Go (`expo start --go`) with no native build required
- iOS (Simulators & Physical iPhones): Works out of the box with full Apple Maps tiles—no API key or custom `.apk` needed
- Android (All Emulators & Physical Android Phones): Runs all navigation, route overlays, and turn-by-turn directions over a blank gray map canvas. (All Android emulators and physical Android phones—even those with the Google Maps app installed—show the gray canvas in Expo Go because Android requires each app to bundle its own Maps API key.)
- Full Android Map Tiles (`pnpm run start:dev` — Optional): Download and install the prebuilt EAS development `.apk` from the [BC Maps EAS Build](https://expo.dev/accounts/cfvelezbc/projects/bc-Maps/builds/a837e84a-8483-4bd0-9066-8b26e4555f6c) (which bakes `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` from `.env` into the app) onto your Android emulator or physical Android phone once, then run `pnpm run start:dev` (`expo start --dev-client`) to render full Google Maps street and building tiles.

## Known Issues

- Load the campus catalog once with an internet connection before using directions offline. The device keeps the last successful building and room list. Outdoor routes and instructions work from that copy. Background map tiles may be unavailable offline.
- A building destination ends at a mapped entrance. Room destinations continue with floor and room instructions. Indoor steps are estimates, and GPS may drift near buildings. With location permission denied, manual directions start at the D library entrance.
- Avoid Stairs excludes mapped stair segments and chooses a door marked accessible. Accessible Routes Only applies the same routing rule and also filters room lists by the catalog accessibility flag. Door hours, slopes, elevator outages, and temporary closures need on-site verification. [Accessibility preference discussion](https://github.com/ChristianVelezW/dev272-Bellevue-College-Maps/issues/71)
- The graph covers 16 lettered main-campus buildings, including all five in the current catalog. The W construction area, individual houses, and the parking garage as a destination are outside this coverage. The B east and N west doors are excluded from step-free routing until their access is confirmed. Newly added catalog buildings need matching entrance IDs. Walkway geometry and door locations come from published maps and imagery. Check posted detours and report corrections after an on-campus walk. [College campus map](https://www.bellevuecollege.edu/maps-directions/campus-map/) · [Catalog coordination](https://github.com/ChristianVelezW/dev272-Bellevue-College-Maps/issues/56)

## Testing

We use tests to check that our screens, API functions, and navigation logic work as expected.

Our tests currently cover:

- API functionality
- Home, Search, Profile, and Building Detail screens
- Campus graph and route calculations
- Geographic calculations
- Indoor navigation steps and maneuvers
- Navigation guidance
- Route related functionality

Test files are located in:

`src/__tests__/`

We continue to add and update tests as features are developed and bugs are fixed.

## Branch and Pull Request Rules

To keep our work organized and avoid accidentally overwriting someone else's changes, use the following Git workflow:

main is reserved for stable versions of the project.\
develop is our main integration branch. Completed features are merged here after review.\
Each team member should create a separate feature branch when working on something new.\
Branch names should describe the work being done.\
For example:
feature/home-screen

## Pull Request Guidelines:

Create a feature branch from the latest develop branch.\
Make your changes and commit your work.\
Push your branch to GitHub.\
Open a pull request targeting develop.\
Have at least one other team member review your pull request.\
Address any requested changes before merging.\
Once approved, merge the pull request into develop.\

*Please avoid pushing unfinished features directly to develop or main. Reviewing each other's work helps us catch mistakes early and keeps the project consistent.

## Commit Message Style

### General format

Try to use short, descriptive commit messages so everyone can understand what changed without having to inspect every file.

Commit types:

| Type | Purpose |
| --- | --- |
| feat | Adding a new feature |
| fix | Fixing a bug |
| style | UI or formatting changes |
| docs | Documentation updates |
| test | Adding or updating tests |


Examples:

```bash
git commit -m "feat: add search screen"
git commit -m "style: improve home screen layout"
```


## Our Development Goal

Our main goal is to build something that is useful to Bellevue College students and visitors. We will focus on making location searches straightforward, keeping the interface easy to understand, and testing the app to make sure it works as expected. As development progresses, we plan to improve the app based on feedback and the issues we discover along the way.

## Upcoming Work – Sprint 4: Finalize and Debug
Sprint 4 focuses on getting BC Maps ready for its final release. Instead of adding new features, our team will focus on testing, fixing bugs, improving the app, and preparing our final presentation.

### Our main priorities:

- User Acceptance Testing: Test every user story on a real phone and document the results in docs/uat.md. (At least three user stories will also be tested by someone outside our team)
- Bug Fixes: Track bugs through GitHub Issues and fix them through pull requests (All blocking issues must be resolved)
- Testing: Add more tests for validators, helper functions, screens, and bugs discovered during development
- Error Handling: Add error boundaries and improve how the app handles unexpected problems
- UI Polish: Finalize the app icon, splash screen, colors, and overall design consistency (Remove unnecessary debug logs)
- Documentation: Complete the README and add a Known Issues section
- Final Release: Tag the final commit as v1.0.0 on the main branch. No additional changes will be merged after the final tag
- Presentation Preparation: Create a 60–90 second backup demo video and prepare a draft of our presentation slides

Our goal is to finish Sprint 4 with a tested, polished, and stable version of BC Maps that is ready for the final demonstration.
