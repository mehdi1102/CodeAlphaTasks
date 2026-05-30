# WeConnect Mini Social App

A small social media platform built for the CodeAlpha Task 2 brief. It includes a static frontend, an Express.js API, and a local JSON database for development.

## Features

- Login and signup screen
- User profiles with bio, location, post count, follower count, and following count
- Create posts from the logged-in user
- Image posts with local generated assets
- Like and unlike posts
- Add comments to posts
- Follow and unfollow other users
- Feed, reels, notifications, messages, people, and profile sections
- Persistent profile photos, private messages, and reel uploads
- Dark mode toggle in the top bar
- JSON database for users, posts, comments, followers, messages, and reels

## Tech Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Express.js API
- Database: Local JSON file at `data/db.json`

The project includes a tiny local Express-compatible fallback so it can still run in limited environments where `npm` is not available. In a normal Node.js setup, run `npm install` to use the official Express package from `package.json`.

## Requirements

- Node.js 18 or later
- npm

## Run Locally

```bash
npm install
npm start
```

Then open:

```text
http://localhost:3000
```

The app creates `data/db.json` automatically from `data/db.example.json` the first time it runs. Create accounts from the signup screen.
