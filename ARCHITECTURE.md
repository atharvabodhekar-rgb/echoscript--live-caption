# EchoScript Architecture

## Overview

EchoScript is a frontend-only live captioning studio built with React, TypeScript, Vite, and the browser Web Speech API.

The app converts microphone input into real-time captions, displays live caption text, stores transcript segments with timestamps, supports transcript search, and exports subtitle files in SRT and VTT formats.

EchoScript is designed for accessibility, classroom lectures, live streaming, presentation support, and content creation workflows.

## Main Flow

The main application flow is:

Microphone input
→ Browser Web Speech API
→ Live caption display
→ Timestamped transcript segment
→ Searchable transcript
→ SRT / VTT export

The app does not use backend speech processing. Speech recognition is handled through the browser.

## Web Speech API Usage

EchoScript uses the browser SpeechRecognition interface through:

window.SpeechRecognition || window.webkitSpeechRecognition

The recognition engine is configured with:

* selected language
* interim speech results
* one best recognition alternative
* start, stop, abort, result, error, and end event handlers

The app listens for speech recognition results and updates the UI when the browser returns transcript text.

## Recognition Handling

The app manages browser speech recognition through React state and refs.

Important recognition states include:

* isListening
* isStarting
* isPaused
* interimText
* statusMessage
* latestConfidence
* recognitionRef
* activeRunIdRef
* isActiveRef

These states help the app start captioning, pause captioning, clear sessions, ignore old delayed results, and prevent outdated recognition events from changing the transcript after the user stops the session.

## Web Speech API Latency

Web Speech API latency depends on the browser’s speech recognition engine, microphone quality, browser support, language model availability, and network conditions.

EchoScript reduces delayed behavior by:

* showing interim results when available
* using short recognition cycles
* restarting recognition for continuous use
* using abort logic for pause/stop
* ignoring delayed old recognition events after stopping
* keeping transcript logic separate from display logic

Even with these improvements, the final recognition speed is controlled by the browser implementation.

## Transcript Data Model

Each caption line is stored as a transcript segment:

type CaptionSegment = {
id: string
speaker: string
text: string
words: string[]
startMs: number
endMs: number
confidence: number
}

This structure supports:

* timestamped transcript history
* speaker labels
* word count
* confidence display
* search
* SRT export
* VTT export
* TXT export
* JSON export

## Search Handling

Transcript search is handled fully in the frontend.

The app filters stored caption segments by:

* caption text
* speaker name
* timestamp

React memoization is used so transcript search stays responsive even for longer sessions.

## SRT Export Handling

SRT export creates numbered subtitle cues.

The timestamp format is:

HH:MM:SS,mmm

Example SRT cue:

1
00:00:01,000 --> 00:00:04,000
Presenter: Caption text here

Each transcript segment becomes one SRT cue.

## VTT Export Handling

VTT export starts with the required WEBVTT header.

The timestamp format is:

HH:MM:SS.mmm

Example VTT cue:

WEBVTT

00:00:01.000 --> 00:00:04.000
Presenter: Caption text here

Each transcript segment becomes one VTT cue.

## File Export Handling

EchoScript uses the browser Blob API and temporary object URLs to generate downloadable files without a backend.

Supported exports:

* SRT
* VTT
* TXT
* JSON

## Display Modes

EchoScript supports three display modes:

1. Floating Overlay
   A caption-focused overlay view for live caption display.

2. Presenter View
   A large caption view for presentations, lectures, and speaking sessions.

3. Transcript View
   A transcript-focused layout for reviewing caption history.

## Caption Customization

Users can customize:

* caption font size
* caption text color
* caption background opacity

These settings update the caption display in real time.

## Speaker Labels

EchoScript supports manual speaker labels.

Users can select from preset speakers or enter a custom speaker name. Each transcript segment stores the active speaker label.

Full automatic speaker diarization is not directly available through the basic Web Speech API because the API does not expose speaker identity or voice embedding data. EchoScript therefore supports manual speaker labeling and quick speaker switching.

## Live Translation Bonus

EchoScript includes an optional browser-based live translation interface. It attempts to use browser-supported Translator API features when available.

If the browser does not support translation for the selected language pair, the app displays a fallback message instead of failing silently.

## Keyboard Shortcuts Bonus

EchoScript includes keyboard shortcut support for faster control.

Examples include:

* Ctrl + Alt + S: start or stop captions
* Ctrl + Alt + C: clear session
* Ctrl + Alt + P: switch speaker
* Ctrl + Alt + 1: overlay mode
* Ctrl + Alt + 2: presenter mode
* Ctrl + Alt + 3: transcript mode
* Ctrl + Alt + E: export SRT
* Ctrl + Alt + V: export VTT

## Browser Compatibility

EchoScript works best in Microsoft Edge or Google Chrome because Web Speech API support varies across browsers.

Some browsers may allow microphone access but may not return speech recognition results reliably. The app includes status messages and fallback handling for unsupported or unstable browser behavior.

## Key Technical Decisions

* React was used for state-driven UI updates.
* TypeScript was used for safer transcript and caption data structures.
* Vite was used for fast development and production builds.
* Web Speech API was used because the challenge required browser speech recognition.
* Browser Blob URLs were used for frontend-only file export.
* Manual speaker labels were used because real speaker diarization is not available through the basic Web Speech API.
* The UI was designed as a clean dark-themed captioning workspace.
