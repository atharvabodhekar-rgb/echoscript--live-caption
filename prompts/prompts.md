# Prompts Used for EchoScript

This file contains the main prompts used during the planning, implementation, debugging, documentation, and deployment of EchoScript.

## Project Planning Prompts

* Build a browser-based live captioning studio using the Web Speech API.
* Suggest a unique project name for a live captioning studio.
* Make the project name more unique so it does not look generic.
* Plan the features for a frontend-only live captioning studio.
* Explain how to structure a React app for live captions, transcript search, and subtitle export.
* Check whether the project requirements allow backend speech processing or require Web Speech API.

## UI/UX Prompts

* Create a clean dark-themed UI for a live captioning studio.
* Use a gold and black premium theme for the UI.
* Convert this theme into React and CSS.
* Make the UI distraction-free and professional.
* Fix the layout so all three panels fit properly on the screen.
* Fix the cursor disappearing issue.
* Remove the custom cursor issue and bring back the normal mouse cursor.
* Make the left control panel scroll so hidden options can be reached.

## Web Speech API Prompts

* Implement microphone input to Web Speech API for real-time captions.
* Add interim speech results for live caption display.
* Add pause, resume, and clear controls.
* Fix delayed captions after pressing stop.
* Improve the recognition start and stop logic.
* Explain why Web Speech API has delay in some browsers.
* Make the app handle browser recognition limitations professionally.
* Compare why another Web Speech API app feels faster.
* Simplify the recognition flow to reduce delay where possible.

## Transcript and Export Prompts

* Add searchable transcript with timestamps.
* Export transcript as valid SRT format.
* Export transcript as valid VTT format.
* Add TXT and JSON export options.
* Store transcript segments with speaker label, text, timestamps, words, and confidence.
* Make export files downloadable directly from the browser.

## Speaker and Accessibility Prompts

* Add speaker label support for multiple speakers.
* Explain whether automatic speaker diarization is possible with only Web Speech API.
* Add manual speaker switching as a practical diarization-style feature.
* Add keyboard shortcuts for controls.
* Add keyboard shortcuts for display modes and export actions.

## Translation Prompts

* Add a live translation option.
* Add a browser-only translation fallback.
* Explain why browser translation may not work in Microsoft Edge.
* Make translation UI visible even when browser translation is unavailable.

## Debugging Prompts

* The microphone permission is allowed but captions are not appearing.
* The button changes but transcript is not updating.
* The Web Speech API works in Edge but not in Opera.
* Fix TypeScript errors after replacing the speech recognition function.
* Give me the full replacement App.tsx file so I can paste it safely.
* Fix the laggy pause behavior so old captions do not continue after stopping.
* The translation option is not visible.
* The deployed website is not updated after local changes.

## Deployment Prompts

* How do I deploy this Vite React app to Vercel?
* Help me log in to Vercel CLI.
* What should I answer during Vercel deployment prompts?
* How do I deploy again after local changes?
* What is my live deployment URL?
* How do I initialize Git and push the project to GitHub?

## Documentation Prompts

* Write README.md for this project.
* Write ARCHITECTURE.md explaining Web Speech API usage and export format handling.
* Write AI_DECLARATION.md for project submission.
* Prepare prompts folder content for transparency.
* Help me fill the submission form professionally.
