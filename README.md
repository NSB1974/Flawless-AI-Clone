# Flawless AI Clone

A local workspace for creating an authorized clinic voice, a presenter avatar and vertical reel videos with Medux. It also generates standalone voiceovers from a script.

## Getting started

1. Install Node.js 22.9 or newer.
2. Copy `.env.example` to `.env.local`.
3. Add your Medux API key to `MEDUX_API_KEY` in `.env.local`.
4. Run `npm start`.
5. Open http://127.0.0.1:3000 in your browser.

No dependency installation is needed. Change `PORT` in `.env.local` if port 3000 is in use.

## Create a reel

1. Choose an audio recording you have permission to use. Confirm permission and select **Upload and clone voice**.
2. Choose an authorized portrait and select **Upload and create avatar**.
3. Edit the script and generate a voiceover to preview the speech. You can also enter existing Medux asset IDs.
4. Select **Generate video** to create a vertical presenter video using the script, voice and avatar.
5. The app checks task status and displays playable output when Medux returns an audio or video URL. If a result is unavailable in the app, use the displayed task ID to locate it in Medux.

The upload and generation buttons send the selected media or script to Medux. Generation may consume Medux credits. The local app does not automatically publish anything.

## Files

- `src/medux.mjs` wraps the Medux upload, clone, generation and task APIs.
- `src/server.mjs` serves the local interface and handles requests.
- `public/` contains the browser interface.
- `examples/reels.md` contains editable clinic education scripts.
- `test/` contains local tests using a simulated Medux API.

## Configuration and privacy

Keep the API key in your local environment or `.env.local`. The browser receives no API key. Keep personal recordings, portraits and generated media outside the repository. The app holds uploads in memory during the request and sends them to Medux when you submit the form. Review Medux's terms and retention settings before uploading personal media.

This app listens on the local machine. A public deployment would need its own user authentication, access controls and production hosting setup.

## Development

Run `npm test` for the local adapter tests. These tests do not call Medux or consume credits. Live generation requires a working Medux key and account access.

The integration follows the [Medux API reference](https://medux.io/api-reference) for uploads, voice and avatar cloning, speech, and text-driven video.
