import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import './App.css'

type DisplayMode = 'overlay' | 'presenter' | 'transcript'

type CaptionSegment = {
	id: string
	speaker: string
	text: string
	words: string[]
	startMs: number
	endMs: number
	confidence: number
}

const LANGUAGES = [
	{ code: 'en-IN', label: 'English (India)' },
	{ code: 'en-US', label: 'English (US)' },
	{ code: 'en-GB', label: 'English (UK)' },
	{ code: 'hi-IN', label: 'Hindi' },
	{ code: 'mr-IN', label: 'Marathi' },
	{ code: 'es-ES', label: 'Spanish' },
	{ code: 'fr-FR', label: 'French' },
	{ code: 'de-DE', label: 'German' },
	{ code: 'ja-JP', label: 'Japanese' },
	{ code: 'pt-BR', label: 'Portuguese' },
	{ code: 'ar-SA', label: 'Arabic' },
]

const TRANSLATION_LANGUAGES = [
	{ code: 'en', label: 'English' },
	{ code: 'hi', label: 'Hindi' },
	{ code: 'mr', label: 'Marathi' },
	{ code: 'es', label: 'Spanish' },
	{ code: 'fr', label: 'French' },
	{ code: 'de', label: 'German' },
	{ code: 'ja', label: 'Japanese' },
	{ code: 'pt', label: 'Portuguese' },
	{ code: 'ar', label: 'Arabic' },
]

const DEFAULT_SPEAKERS = ['Presenter', 'Interviewer', 'Guest', 'Narrator', 'Speaker 1', 'Speaker 2']

function pad(value: number) {
	return String(value).padStart(2, '0')
}

function formatSrtTime(ms: number) {
	const totalSeconds = Math.floor(ms / 1000)
	const hours = Math.floor(totalSeconds / 3600)
	const minutes = Math.floor((totalSeconds % 3600) / 60)
	const seconds = totalSeconds % 60
	const milliseconds = Math.floor(ms % 1000)

	return `${pad(hours)}:${pad(minutes)}:${pad(seconds)},${String(milliseconds).padStart(3, '0')}`
}

function formatVttTime(ms: number) {
	const totalSeconds = Math.floor(ms / 1000)
	const hours = Math.floor(totalSeconds / 3600)
	const minutes = Math.floor((totalSeconds % 3600) / 60)
	const seconds = totalSeconds % 60
	const milliseconds = Math.floor(ms % 1000)

	return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${String(milliseconds).padStart(3, '0')}`
}

function formatShortTime(ms: number) {
	const totalSeconds = Math.floor(ms / 1000)
	const hours = Math.floor(totalSeconds / 3600)
	const minutes = Math.floor((totalSeconds % 3600) / 60)
	const seconds = totalSeconds % 60

	return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
}

function App() {
	const [segments, setSegments] = useState<CaptionSegment[]>([])
	const [interimText, setInterimText] = useState('')
	const [isListening, setIsListening] = useState(false)
	const [isStarting, setIsStarting] = useState(false)
	const [isPaused, setIsPaused] = useState(false)
	const [language, setLanguage] = useState('en-IN')
	const [speaker, setSpeaker] = useState('Presenter')
	const [customSpeaker, setCustomSpeaker] = useState('')
	const [displayMode, setDisplayMode] = useState<DisplayMode>('overlay')
	const [query, setQuery] = useState('')
	const [fontSize, setFontSize] = useState(48)
	const [captionColor, setCaptionColor] = useState('#fbbf24')
	const [backgroundOpacity, setBackgroundOpacity] = useState(90)
	const [latestConfidence, setLatestConfidence] = useState(0)
	const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null)
	const [elapsedMs, setElapsedMs] = useState(0)
	const [statusMessage, setStatusMessage] = useState('Ready. Grant microphone access to begin.')

	const [translationEnabled, setTranslationEnabled] = useState(false)
	const [targetLanguage, setTargetLanguage] = useState('hi')
	const [translatedText, setTranslatedText] = useState('')
	const [translationStatus, setTranslationStatus] = useState('Translation off.')
	const [keyboardStatus, setKeyboardStatus] = useState('Shortcuts: Ctrl+Alt+S start/stop, Ctrl+Alt+C clear, Ctrl+Alt+P speaker.')

	const recognitionRef = useRef<any>(null)
	const shouldRestartRef = useRef(false)
	const isPausedRef = useRef(false)
	const isActiveRef = useRef(false)
	const activeRunIdRef = useRef(0)
	const interimCommitTimerRef = useRef<number | null>(null)
	const translationTimerRef = useRef<number | null>(null)
	const translatorRef = useRef<any>(null)
	const translatorKeyRef = useRef('')
	const speakerRef = useRef(speaker)
	const sessionStartedAtRef = useRef<number | null>(null)

	const SpeechRecognitionApi = useMemo(() => {
		return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
	}, [])

	const isSupported = Boolean(SpeechRecognitionApi)

	useEffect(() => {
		speakerRef.current = customSpeaker.trim() || speaker
	}, [speaker, customSpeaker])

	useEffect(() => {
		isPausedRef.current = isPaused
	}, [isPaused])

	useEffect(() => {
		sessionStartedAtRef.current = sessionStartedAt
	}, [sessionStartedAt])

	useEffect(() => {
		const timer = window.setInterval(() => {
			if (sessionStartedAtRef.current && (isListening || isStarting)) {
				setElapsedMs(Date.now() - sessionStartedAtRef.current)
			}
		}, 250)

		return () => window.clearInterval(timer)
	}, [isListening, isStarting])

	useEffect(() => {
		return () => {
			if (interimCommitTimerRef.current) {
				window.clearTimeout(interimCommitTimerRef.current)
			}

			if (translationTimerRef.current) {
				window.clearTimeout(translationTimerRef.current)
			}

			if (recognitionRef.current) {
				try {
					recognitionRef.current.abort()
				} catch {
					// ignore
				}
			}
		}
	}, [])

	useEffect(() => {
		const cursorDot = document.getElementById('cursor-dot')
		const cursorRing = document.getElementById('cursor-ring')

		if (!cursorDot || !cursorRing) return

		let mouseX = 0
		let mouseY = 0
		let ringX = 0
		let ringY = 0
		let frame = 0

		function moveCursor(event: MouseEvent) {
			mouseX = event.clientX
			mouseY = event.clientY
			cursorDot!.style.left = `${mouseX}px`
			cursorDot!.style.top = `${mouseY}px`
		}

		function animateRing() {
			ringX += (mouseX - ringX) * 0.12
			ringY += (mouseY - ringY) * 0.12
			cursorRing!.style.left = `${ringX}px`
			cursorRing!.style.top = `${ringY}px`
			frame = requestAnimationFrame(animateRing)
		}

		document.addEventListener('mousemove', moveCursor)
		animateRing()

		return () => {
			document.removeEventListener('mousemove', moveCursor)
			cancelAnimationFrame(frame)
		}
	}, [])

	function hoverOn() {
		document.body.classList.add('hovering')
	}

	function hoverOff() {
		document.body.classList.remove('hovering')
	}

	function getElapsedTime() {
		if (!sessionStartedAtRef.current) return 0
		return Date.now() - sessionStartedAtRef.current
	}

	const addOrUpdateSegment = useCallback((text: string, confidence: number) => {
		const cleanText = text.replace(/\s+/g, ' ').trim()
		if (!cleanText) return

		const words = cleanText.split(' ')
		const now = getElapsedTime()
		const estimatedDuration = Math.max(700, Math.min(6000, words.length * 300))

		setSegments((current) => {
			const last = current.at(-1)
			const sameSpeaker = last?.speaker === speakerRef.current
			const closeToLast = last ? now - last.endMs < 7000 : false
			const overlaps =
				last &&
				(cleanText.toLowerCase().startsWith(last.text.toLowerCase()) ||
					last.text.toLowerCase().startsWith(cleanText.toLowerCase()))

			if (last && sameSpeaker && closeToLast && overlaps) {
				const mergedText = cleanText.length >= last.text.length ? cleanText : last.text

				return [
					...current.slice(0, -1),
					{
						...last,
						text: mergedText,
						words: mergedText.split(' '),
						endMs: Math.max(last.endMs, now),
						confidence: confidence || last.confidence || 0.85,
					},
				]
			}

			const previousEnd = last?.endMs ?? 0
			const startMs = Math.max(previousEnd + 80, now - estimatedDuration)
			const endMs = Math.max(startMs + 650, now)

			return [
				...current,
				{
					id: crypto.randomUUID(),
					speaker: speakerRef.current,
					text: cleanText,
					words,
					startMs,
					endMs,
					confidence: confidence || 0.85,
				},
			]
		})
	}, [])

	function scheduleInterimCommit(text: string, confidence: number) {
		const cleanText = text.replace(/\s+/g, ' ').trim()
		if (!cleanText) return

		if (interimCommitTimerRef.current) {
			window.clearTimeout(interimCommitTimerRef.current)
		}

		interimCommitTimerRef.current = window.setTimeout(() => {
			if (!isActiveRef.current || isPausedRef.current) return

			addOrUpdateSegment(cleanText, confidence || 0.75)
			setInterimText('')
		}, 650)
	}

	const createRecognition = useCallback(
		(runId: number) => {
			if (!SpeechRecognitionApi) return null

			const recognition = new SpeechRecognitionApi()

			recognition.continuous = false
			recognition.interimResults = true
			recognition.maxAlternatives = 1
			recognition.lang = language

			recognition.onstart = () => {
				if (activeRunIdRef.current !== runId || !isActiveRef.current) return

				setIsStarting(false)
				setIsListening(true)
				setIsPaused(false)
				setStatusMessage('Captioning started. Speak clearly into the microphone.')
			}

			recognition.onresult = (event: any) => {
				if (activeRunIdRef.current !== runId || !isActiveRef.current || isPausedRef.current) return

				let interim = ''
				let finalText = ''
				let bestConfidence = 0

				for (let index = event.resultIndex; index < event.results.length; index += 1) {
					const result = event.results[index]
					const transcript = result[0]?.transcript ?? ''
					const confidence = result[0]?.confidence ?? 0

					if (confidence) {
						bestConfidence = confidence
						setLatestConfidence(confidence)
					}

					if (result.isFinal) {
						finalText += transcript
					} else {
						interim += transcript
					}
				}

				const cleanFinal = finalText.trim()
				const cleanInterim = interim.trim()

				if (cleanInterim) {
					setInterimText(cleanInterim)
					setStatusMessage('Receiving live speech...')
					scheduleInterimCommit(cleanInterim, bestConfidence)
				}

				if (cleanFinal) {
					if (interimCommitTimerRef.current) {
						window.clearTimeout(interimCommitTimerRef.current)
						interimCommitTimerRef.current = null
					}

					addOrUpdateSegment(cleanFinal, bestConfidence)
					setInterimText('')
					setStatusMessage('Caption line saved. Keep speaking.')
				}
			}

			recognition.onerror = (event: any) => {
				if (activeRunIdRef.current !== runId) return

				setIsStarting(false)

				if (event.error === 'not-allowed') {
					setStatusMessage('Microphone permission denied. Allow microphone access from browser settings.')
					shouldRestartRef.current = false
					isActiveRef.current = false
					setIsListening(false)
					setIsPaused(true)
					return
				}

				if (event.error === 'no-speech') {
					setStatusMessage('Listening, but no speech detected yet.')
					return
				}

				if (event.error === 'aborted') {
					return
				}

				if (event.error === 'network') {
					setStatusMessage('Speech service network issue. Try Microsoft Edge or Chrome.')
					return
				}

				setStatusMessage(`Speech recognition issue: ${event.error}`)
			}

			recognition.onend = () => {
				if (activeRunIdRef.current !== runId) return

				setIsStarting(false)

				if (shouldRestartRef.current && !isPausedRef.current && isActiveRef.current) {
					window.setTimeout(() => {
						if (activeRunIdRef.current !== runId || !isActiveRef.current || isPausedRef.current) return

						const nextRecognition = createRecognition(runId)
						recognitionRef.current = nextRecognition

						try {
							nextRecognition?.start()
						} catch {
							setStatusMessage('Recognition restart blocked. Press Resume.')
							isActiveRef.current = false
							setIsListening(false)
							setIsPaused(true)
						}
					}, 120)

					return
				}

				setIsListening(false)
			}

			return recognition
		},
		[SpeechRecognitionApi, addOrUpdateSegment, language]
	)

	function startListening() {
		if (!isSupported) {
			setStatusMessage('Web Speech API is not supported here. Open this project in Microsoft Edge or Chrome.')
			return
		}

		const runId = activeRunIdRef.current + 1
		activeRunIdRef.current = runId

		if (interimCommitTimerRef.current) {
			window.clearTimeout(interimCommitTimerRef.current)
			interimCommitTimerRef.current = null
		}

		if (recognitionRef.current) {
			try {
				recognitionRef.current.abort()
			} catch {
				// ignore old recognition
			}
		}

		setIsStarting(true)
		setIsListening(true)
		setIsPaused(false)
		setInterimText('')
		setStatusMessage('Starting caption engine...')

		if (!sessionStartedAtRef.current) {
			const now = Date.now()
			setSessionStartedAt(now)
			sessionStartedAtRef.current = now
		}

		shouldRestartRef.current = true
		isPausedRef.current = false
		isActiveRef.current = true

		const recognition = createRecognition(runId)
		recognitionRef.current = recognition

		if (!recognition) {
			setIsStarting(false)
			setIsListening(false)
			isActiveRef.current = false
			setStatusMessage('Speech recognition engine could not start. Use Microsoft Edge or Chrome.')
			return
		}

		try {
			recognition.lang = language
			recognition.start()
			setStatusMessage('Captioning started. Speak clearly into the microphone.')
		} catch {
			setIsStarting(false)
			setIsListening(false)
			isActiveRef.current = false
			setStatusMessage('Recognition is already running or browser blocked it. Refresh once and try again.')
		}
	}

	function pauseListening() {
		shouldRestartRef.current = false
		isPausedRef.current = true
		isActiveRef.current = false
		activeRunIdRef.current += 1

		if (interimCommitTimerRef.current) {
			window.clearTimeout(interimCommitTimerRef.current)
			interimCommitTimerRef.current = null
		}

		setIsPaused(true)
		setIsStarting(false)
		setIsListening(false)
		setInterimText('')
		setStatusMessage('Session paused.')

		if (recognitionRef.current) {
			try {
				recognitionRef.current.abort()
			} catch {
				// ignore
			}
		}

		recognitionRef.current = null
	}

	function clearSession() {
		pauseListening()
		setSegments([])
		setInterimText('')
		setQuery('')
		setLatestConfidence(0)
		setElapsedMs(0)
		setSessionStartedAt(null)
		sessionStartedAtRef.current = null
		setTranslatedText('')
		setTranslationStatus('Translation cleared.')
		setStatusMessage('Session cleared.')
	}

	function cycleSpeaker() {
		const currentIndex = DEFAULT_SPEAKERS.indexOf(speaker)
		const nextSpeaker = DEFAULT_SPEAKERS[(currentIndex + 1) % DEFAULT_SPEAKERS.length]
		setCustomSpeaker('')
		setSpeaker(nextSpeaker)
		setKeyboardStatus(`Speaker switched to ${nextSpeaker}.`)
	}

	function downloadFile(filename: string, content: string, type: string) {
		const blob = new Blob([content], { type })
		const url = URL.createObjectURL(blob)
		const link = document.createElement('a')
		link.href = url
		link.download = filename
		document.body.appendChild(link)
		link.click()
		link.remove()
		URL.revokeObjectURL(url)
	}

	function exportSrt() {
		const srt = segments
			.map((segment, index) => {
				const text = `${segment.speaker}: ${segment.text}`

				return `${index + 1}\n${formatSrtTime(segment.startMs)} --> ${formatSrtTime(
					segment.endMs
				)}\n${text}\n`
			})
			.join('\n')

		downloadFile('echoscript-transcript.srt', srt, 'text/plain;charset=utf-8')
	}

	function exportVtt() {
		const cues = segments
			.map((segment) => {
				const text = `${segment.speaker}: ${segment.text}`

				return `${formatVttTime(segment.startMs)} --> ${formatVttTime(segment.endMs)}\n${text}\n`
			})
			.join('\n')

		downloadFile('echoscript-transcript.vtt', `WEBVTT\n\n${cues}`, 'text/vtt;charset=utf-8')
	}

	function exportTxt() {
		const text = segments
			.map((segment) => `[${formatVttTime(segment.startMs)}] ${segment.speaker}: ${segment.text}`)
			.join('\n')

		downloadFile('echoscript-transcript.txt', text, 'text/plain;charset=utf-8')
	}

	function exportJson() {
		downloadFile('echoscript-transcript.json', JSON.stringify(segments, null, 2), 'application/json')
	}

	async function translateCaption(text: string) {
		const cleanText = text.trim()

		if (!translationEnabled) {
			setTranslatedText('')
			setTranslationStatus('Translation off.')
			return
		}

		if (!cleanText) {
			setTranslatedText('')
			return
		}

		const sourceLanguage = language.split('-')[0]
		const key = `${sourceLanguage}-${targetLanguage}`

		if (sourceLanguage === targetLanguage) {
			setTranslatedText(cleanText)
			setTranslationStatus('Source and target language are same.')
			return
		}

		const browserTranslator = (window as any).Translator
		const chromeAiTranslator = (window as any).ai?.translator

		try {
			setTranslationStatus('Translating with browser Translator API...')

			if (browserTranslator?.create) {
				if (translatorKeyRef.current !== key) {
					translatorRef.current = await browserTranslator.create({
						sourceLanguage,
						targetLanguage,
					})
					translatorKeyRef.current = key
				}

				const result = await translatorRef.current.translate(cleanText)
				setTranslatedText(result)
				setTranslationStatus('Live translation active.')
				return
			}

			if (chromeAiTranslator?.create) {
				if (translatorKeyRef.current !== key) {
					translatorRef.current = await chromeAiTranslator.create({
						sourceLanguage,
						targetLanguage,
					})
					translatorKeyRef.current = key
				}

				const result = await translatorRef.current.translate(cleanText)
				setTranslatedText(result)
				setTranslationStatus('Live translation active.')
				return
			}

			setTranslationStatus('Browser Translator API unavailable. Try latest Chrome for this bonus feature.')
			setTranslatedText('')
		} catch {
			setTranslationStatus('Translation unavailable for this language/browser.')
			setTranslatedText('')
		}
	}

	const filteredSegments = useMemo(() => {
		const normalized = query.trim().toLowerCase()
		if (!normalized) return segments

		return segments.filter((segment) => {
			return (
				segment.text.toLowerCase().includes(normalized) ||
				segment.speaker.toLowerCase().includes(normalized) ||
				formatVttTime(segment.startMs).includes(normalized)
			)
		})
	}, [segments, query])

	const currentWords = useMemo(() => {
		const text = interimText || segments.at(-1)?.text || ''
		return text.split(/\s+/).filter(Boolean)
	}, [interimText, segments])

	const latestCaptionText = useMemo(() => {
		return interimText || segments.at(-1)?.text || ''
	}, [interimText, segments])

	useEffect(() => {
		if (translationTimerRef.current) {
			window.clearTimeout(translationTimerRef.current)
		}

		translationTimerRef.current = window.setTimeout(() => {
			translateCaption(latestCaptionText)
		}, 600)

		return () => {
			if (translationTimerRef.current) {
				window.clearTimeout(translationTimerRef.current)
			}
		}
	}, [latestCaptionText, translationEnabled, targetLanguage, language])

	const confidencePercent = Math.round((latestConfidence || segments.at(-1)?.confidence || 0) * 100)
	const totalWords = segments.reduce((total, segment) => total + segment.words.length, 0)

	function renderHighlightedText(text: string): ReactNode {
		const cleanQuery = query.trim()
		if (!cleanQuery) return text

		const escaped = cleanQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
		const parts = text.split(new RegExp(`(${escaped})`, 'gi'))

		return parts.map((part, index) =>
			part.toLowerCase() === cleanQuery.toLowerCase() ? (
				<mark key={`${part}-${index}`}>{part}</mark>
			) : (
				<span key={`${part}-${index}`}>{part}</span>
			)
		)
	}

	useEffect(() => {
		function handleKeyboard(event: KeyboardEvent) {
			const target = event.target as HTMLElement | null
			const tagName = target?.tagName?.toLowerCase()
			const isTyping =
				tagName === 'input' ||
				tagName === 'select' ||
				tagName === 'textarea' ||
				target?.isContentEditable

			if (isTyping) return
			if (!event.ctrlKey || !event.altKey) return

			const key = event.key.toLowerCase()

			if (key === 's') {
				event.preventDefault()
				isListening ? pauseListening() : startListening()
				setKeyboardStatus('Shortcut used: start/stop captioning.')
			}

			if (key === 'c') {
				event.preventDefault()
				clearSession()
				setKeyboardStatus('Shortcut used: clear session.')
			}

			if (key === 'p') {
				event.preventDefault()
				cycleSpeaker()
			}

			if (key === '1') {
				event.preventDefault()
				setDisplayMode('overlay')
				setKeyboardStatus('Shortcut used: overlay mode.')
			}

			if (key === '2') {
				event.preventDefault()
				setDisplayMode('presenter')
				setKeyboardStatus('Shortcut used: presenter mode.')
			}

			if (key === '3') {
				event.preventDefault()
				setDisplayMode('transcript')
				setKeyboardStatus('Shortcut used: transcript mode.')
			}

			if (key === 'e' && segments.length > 0) {
				event.preventDefault()
				exportSrt()
				setKeyboardStatus('Shortcut used: export SRT.')
			}

			if (key === 'v' && segments.length > 0) {
				event.preventDefault()
				exportVtt()
				setKeyboardStatus('Shortcut used: export VTT.')
			}
		}

		window.addEventListener('keydown', handleKeyboard)

		return () => window.removeEventListener('keydown', handleKeyboard)
	})

	const captionSurfaceStyle = {
		fontSize: `${fontSize}px`,
		color: captionColor,
		background: `rgba(10, 8, 4, ${backgroundOpacity / 100})`,
	}

	const startButtonLabel = isStarting
		? 'Starting...'
		: isListening
			? '◼ Stop captioning'
			: isPaused
				? '▶ Resume captions'
				: '▶ Start captions'

	return (
		<>
			<div id="cursor">
				<div id="cursor-ring"></div>
				<div id="cursor-dot"></div>
			</div>

			<div className="app">
				<div className="hero">
					<div>
						<p className="eyebrow">Browser-Only Live Captioning</p>
						<h1>EchoScript</h1>
						<p className="subtitle">Real-time captions, searchable transcripts, and export-ready subtitle files.</p>
					</div>

					<div className="status-card" onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
						<div className={isListening ? 'pulse-dot active' : 'pulse-dot'}></div>
						<div>
							<strong>{isListening ? 'Captioning Live' : isPaused ? 'Session Paused' : isStarting ? 'Starting' : 'Idle'}</strong>
							<p>{statusMessage}</p>
						</div>
					</div>
				</div>

				<div className="workspace">
					<div className="panel controls-panel">
						<div className="control-row primary-controls">
							<button className="primary" onClick={isListening ? pauseListening : startListening}>
								{startButtonLabel}
							</button>

							<button onClick={clearSession}>Clear</button>
						</div>

						<div className="control-row" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 10 }}>
							<button onClick={exportSrt} disabled={segments.length === 0}>
								Export SRT
							</button>

							<button onClick={exportVtt} disabled={segments.length === 0}>
								Export VTT
							</button>
						</div>

						<div className="settings-grid">
							<label>
								Language
								<div className="select-wrap">
									<select value={language} onChange={(event) => setLanguage(event.target.value)}>
										{LANGUAGES.map((item) => (
											<option value={item.code} key={item.code}>
												{item.label}
											</option>
										))}
									</select>
								</div>
							</label>

							<label>
								Speaker
								<div className="select-wrap">
									<select value={speaker} onChange={(event) => setSpeaker(event.target.value)}>
										{DEFAULT_SPEAKERS.map((item) => (
											<option value={item} key={item}>
												{item}
											</option>
										))}
									</select>
								</div>
							</label>

							<label>
								Custom Speaker
								<input
									type="text"
									value={customSpeaker}
									onChange={(event) => setCustomSpeaker(event.target.value)}
									placeholder="Optional name"
								/>
							</label>

							<label>
								Display Mode
								<div className="select-wrap">
									<select value={displayMode} onChange={(event) => setDisplayMode(event.target.value as DisplayMode)}>
										<option value="overlay">Floating overlay</option>
										<option value="presenter">Presenter view</option>
										<option value="transcript">Transcript only</option>
									</select>
								</div>
							</label>

							<label>
								Live Translation
								<div className="select-wrap">
									<select
										value={translationEnabled ? 'on' : 'off'}
										onChange={(event) => setTranslationEnabled(event.target.value === 'on')}
									>
										<option value="off">Off</option>
										<option value="on">On</option>
									</select>
								</div>
							</label>

							<label>
								Translate To
								<div className="select-wrap">
									<select value={targetLanguage} onChange={(event) => setTargetLanguage(event.target.value)}>
										{TRANSLATION_LANGUAGES.map((item) => (
											<option value={item.code} key={item.code}>
												{item.label}
											</option>
										))}
									</select>
								</div>
							</label>
						</div>

						<div className="divider"></div>

						<div className="visual-grid">
							<div className="section-label">Visual Settings</div>

							<div className="range-group" style={{ marginBottom: 14 }}>
								<label>
									Font Size <span>{fontSize}px</span>
								</label>

								<input
									type="range"
									min="24"
									max="96"
									value={fontSize}
									onChange={(event) => setFontSize(Number(event.target.value))}
								/>
							</div>

							<div className="range-group" style={{ marginBottom: 14 }}>
								<label>
									Opacity <span>{backgroundOpacity}%</span>
								</label>

								<input
									type="range"
									min="20"
									max="100"
									value={backgroundOpacity}
									onChange={(event) => setBackgroundOpacity(Number(event.target.value))}
								/>
							</div>

							<div className="color-row">
								<input type="color" value={captionColor} onChange={(event) => setCaptionColor(event.target.value)} />
								<span>Caption Text Color</span>
							</div>

							<div className="color-row" style={{ marginTop: 10 }}>
								<span>⌨</span>
								<span>{keyboardStatus}</span>
							</div>
						</div>
					</div>

					<div className={`panel caption-stage ${displayMode}`}>
						<div className="caption-surface" style={captionSurfaceStyle}>
							<div className="caption-meta">
								<span>{speakerRef.current.toUpperCase()}</span>
								<span style={{ fontFamily: 'JetBrains Mono, monospace' }}>{formatVttTime(elapsedMs)}</span>
							</div>

							<div className="live-caption-text" style={{ fontSize: `${fontSize}px` }}>
								{currentWords.length === 0 ? (
									<span className="placeholder">
										{isListening ? 'Listening... speak now.' : 'Start speaking and captions will appear here...'}
									</span>
								) : (
									currentWords.map((word, index) => (
										<span
											key={`${word}-${index}`}
											className={index === currentWords.length - 1 ? 'word current-word' : 'word'}
										>
											{word}
										</span>
									))
								)}
							</div>

							{translationEnabled && (
								<div
									style={{
										marginTop: 22,
										paddingTop: 18,
										borderTop: '1px solid rgba(251, 191, 36, 0.18)',
										fontFamily: 'Syne, sans-serif',
										fontSize: 18,
										lineHeight: 1.5,
										color: '#fde68a',
									}}
								>
									<div
										style={{
											marginBottom: 6,
											fontSize: 10,
											textTransform: 'uppercase',
											letterSpacing: 1.4,
											color: '#d97706',
											fontWeight: 900,
										}}
									>
										Live Translation
									</div>
									{translatedText || translationStatus}
								</div>
							)}
						</div>

						<div className="confidence-card" onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
							<div>
								<strong>{confidencePercent || '—'}</strong>
								<span>Conf.</span>
							</div>

							<div className="confidence-bar">
								<div style={{ width: `${Math.max(0, Math.min(100, confidencePercent))}%` }}></div>
							</div>
						</div>
					</div>

					<div className="panel transcript-panel">
						<div className="section-title">
							<div>
								<h2>Transcript</h2>
								<p>
									{filteredSegments.length} visible / {segments.length} total caption lines
								</p>
							</div>

							<div className="tiny-stats">
								<span>{formatShortTime(elapsedMs)} elapsed</span>
								<span>{totalWords} words</span>
							</div>
						</div>

						<div className="search-wrap">
							<span className="search-icon">⌕</span>
							<input
								type="text"
								placeholder="Search transcript..."
								value={query}
								onChange={(event) => setQuery(event.target.value)}
							/>
						</div>

						<div className="transcript-list">
							{filteredSegments.length === 0 ? (
								<div className="empty-state">
									<div>
										<div style={{ fontSize: 32, marginBottom: 8, opacity: 0.4 }}>◎</div>
										No transcript lines yet.
										<p>Begin speaking to generate captions</p>
									</div>
								</div>
							) : (
								filteredSegments
									.slice()
									.reverse()
									.map((segment) => (
										<div
											className="transcript-item"
											key={segment.id}
											onMouseEnter={hoverOn}
											onMouseLeave={hoverOff}
										>
											<div>
												<div className="time-chip">
													{formatVttTime(segment.startMs)}
													<br />→ {formatVttTime(segment.endMs)}
												</div>
											</div>

											<div>
												<div className="speaker-line">{segment.speaker}</div>
												<p>{renderHighlightedText(segment.text)}</p>
											</div>
										</div>
									))
							)}
						</div>

						<div className="bottom-bar">
							<div className="word-count-bar">
								<span>Words:</span>
								<span className="count-pill">{totalWords}</span>
							</div>

							<div className="btn-group">
								<button onClick={exportTxt} disabled={segments.length === 0}>
									TXT
								</button>

								<button onClick={exportJson} disabled={segments.length === 0}>
									JSON
								</button>
							</div>
						</div>
					</div>
				</div>
			</div>
		</>
	)
}

export default App