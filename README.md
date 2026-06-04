# EchoScript – Live Captioning Studio

EchoScript is a browser-based live captioning studio that converts microphone input into real-time captions using the Web Speech API. It is designed for accessibility, classroom lectures, live streaming, online presentations, and content creation workflows.

The app runs fully in the browser and does not use a backend for speech processing.

## Features

- Real-time microphone captions using the Web Speech API
- Live interim captions with word-by-word highlighting
- Searchable transcript with timestamps
- Export transcript as valid SRT subtitle files
- Export transcript as valid VTT subtitle files
- Floating overlay, presenter view, and transcript view modes
- Pause, resume, and clear caption sessions
- Language selection for supported speech recognition languages
- Manual speaker labels for different speakers
- Confidence indicator
- Caption customization:
  - Font size
  - Text color
  - Background opacity
- Dark gold/black distraction-free interface
- TXT and JSON transcript export support
- Fully frontend-only implementation

## Tech Stack

- React
- TypeScript
- Vite
- Web Speech API
- HTML5 Blob API for file export
- CSS custom theme

## Browser Support

EchoScript works best in Microsoft Edge or Google Chrome because Web Speech API support depends on the browser speech recognition engine.

Some browsers may allow microphone access but may not return speech recognition results properly.

## How to Run Locally

```bash
npm install
npm run dev