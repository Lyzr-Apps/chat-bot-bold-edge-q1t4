'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent, type AIAgentResponse } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { IoSend } from 'react-icons/io5'
import { HiOutlinePlus, HiArrowDown } from 'react-icons/hi'
import { RiRobot2Line, RiUser3Line, RiChat3Line } from 'react-icons/ri'

// ── Constants ──────────────────────────────────────────────────────────────────
const AGENT_ID = '699b2349458d38ce831d297b'
const AGENT_NAME = 'Chat Agent'

const SUGGESTED_PROMPTS = [
  'Tell me a joke',
  'Explain quantum computing',
  'Help me brainstorm',
]

const SAMPLE_MESSAGES: Message[] = [
  {
    id: 'sample-1',
    role: 'user',
    content: 'Tell me a joke',
    timestamp: new Date('2025-01-01T10:00:00'),
  },
  {
    id: 'sample-2',
    role: 'assistant',
    content: "Why don't scientists trust atoms?\n\nBecause they make up everything!\n\nWould you like to hear another one?",
    timestamp: new Date('2025-01-01T10:00:05'),
  },
  {
    id: 'sample-3',
    role: 'user',
    content: 'Explain quantum computing in simple terms',
    timestamp: new Date('2025-01-01T10:01:00'),
  },
  {
    id: 'sample-4',
    role: 'assistant',
    content: "**Quantum computing** uses the principles of quantum mechanics to process information in a fundamentally different way than classical computers.\n\n### Key Concepts:\n\n- **Bits vs Qubits**: Classical computers use bits (0 or 1). Quantum computers use qubits, which can be 0, 1, or **both at the same time** (superposition).\n\n- **Superposition**: A qubit can explore multiple possibilities simultaneously, like checking many paths in a maze at once.\n\n- **Entanglement**: Qubits can be linked so that the state of one instantly influences the other, no matter the distance.\n\n### Why It Matters:\n\nQuantum computers could solve certain problems exponentially faster than classical ones, including:\n\n1. Drug discovery and molecular simulation\n2. Cryptography and security\n3. Optimization problems in logistics\n4. Machine learning acceleration\n\nThink of it this way: a classical computer tries keys one at a time to open a lock. A quantum computer tries many keys simultaneously.",
    timestamp: new Date('2025-01-01T10:01:10'),
  },
  {
    id: 'sample-5',
    role: 'user',
    content: 'Help me brainstorm ideas for a weekend project',
    timestamp: new Date('2025-01-01T10:02:00'),
  },
  {
    id: 'sample-6',
    role: 'assistant',
    content: "Here are some fun weekend project ideas across different categories:\n\n### Tech Projects\n- Build a personal portfolio website\n- Create a simple mobile app with React Native\n- Set up a home automation system with Raspberry Pi\n\n### Creative Projects\n- Start a photo journal or 365-day challenge\n- Design and 3D-print a custom phone stand\n- Record a short podcast episode\n\n### Learning Projects\n- Complete an online course on a new topic\n- Build a small machine learning model\n- Learn the basics of a new programming language\n\nWould you like me to dive deeper into any of these ideas?",
    timestamp: new Date('2025-01-01T10:02:15'),
  },
]

// ── Types ──────────────────────────────────────────────────────────────────────
interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  error?: boolean
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function extractAgentText(result: AIAgentResponse): string {
  if (result.success && result.response) {
    if (result.response.result?.response) return result.response.result.response
    if (result.response.message) return result.response.message
    if (result.response.result?.text) return result.response.result.text
    if (result.response.result && typeof result.response.result === 'object') {
      return JSON.stringify(result.response.result)
    }
  }
  return 'Sorry, I could not generate a response.'
}

function formatInline(text: string): React.ReactNode {
  const boldParts = text.split(/\*\*(.*?)\*\*/g)
  if (boldParts.length === 1) {
    const codeParts = text.split(/`([^`]+)`/g)
    if (codeParts.length === 1) return text
    return codeParts.map((part, i) =>
      i % 2 === 1 ? (
        <code key={i} className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">
          {part}
        </code>
      ) : (
        part
      )
    )
  }
  return boldParts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      <React.Fragment key={i}>{formatInline(part)}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ── ErrorBoundary ──────────────────────────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ── Typing Indicator ───────────────────────────────────────────────────────────
function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 max-w-[720px] mx-auto px-4 sm:px-6">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center mt-1">
        <RiRobot2Line className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="bg-card border border-border rounded-2xl rounded-tl-md px-4 py-3 shadow-sm">
        <div className="flex items-center gap-1.5">
          <span className="typing-dot w-2 h-2 rounded-full bg-muted-foreground inline-block" />
          <span className="typing-dot w-2 h-2 rounded-full bg-muted-foreground inline-block" />
          <span className="typing-dot w-2 h-2 rounded-full bg-muted-foreground inline-block" />
        </div>
      </div>
    </div>
  )
}

// ── Message Bubble ─────────────────────────────────────────────────────────────
function MessageBubble({
  message,
  onRetry,
}: {
  message: Message
  onRetry?: () => void
}) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex items-start gap-3 max-w-[720px] mx-auto px-4 sm:px-6 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center mt-1 ${isUser ? 'bg-primary' : 'bg-secondary'}`}>
        {isUser ? (
          <RiUser3Line className="w-4 h-4 text-primary-foreground" />
        ) : (
          <RiRobot2Line className="w-4 h-4 text-muted-foreground" />
        )}
      </div>
      <div className={`max-w-[85%] sm:max-w-[75%] ${isUser ? 'text-right' : ''}`}>
        <div
          className={`inline-block text-left px-4 py-3 shadow-sm ${isUser ? 'bg-primary text-primary-foreground rounded-2xl rounded-tr-md' : 'bg-card border border-border text-card-foreground rounded-2xl rounded-tl-md'} ${message.error ? 'border-destructive/50' : ''}`}
        >
          {isUser ? (
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
          ) : (
            renderMarkdown(message.content)
          )}
        </div>
        {message.error && onRetry && (
          <div className="mt-2 flex items-center gap-2 justify-start">
            <span className="text-xs text-destructive">Failed to send</span>
            <button
              onClick={onRetry}
              className="text-xs text-primary underline underline-offset-2 hover:opacity-80 transition-opacity"
            >
              Retry
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Welcome Screen ─────────────────────────────────────────────────────────────
function WelcomeScreen({ onPromptClick }: { onPromptClick: (prompt: string) => void }) {
  return (
    <div className="flex-1 flex items-center justify-center px-4 min-h-[60vh]">
      <div className="text-center max-w-md w-full">
        <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-5">
          <RiChat3Line className="w-7 h-7 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-semibold tracking-tight mb-2 text-foreground">
          Hello! How can I help you today?
        </h2>
        <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
          Ask me anything or try one of the suggestions below.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              onClick={() => onPromptClick(prompt)}
              className="px-4 py-2 text-sm rounded-full border border-border bg-card text-foreground hover:bg-accent transition-colors duration-200 shadow-sm"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Agent Status ───────────────────────────────────────────────────────────────
function AgentStatus({ isActive }: { isActive: boolean }) {
  return (
    <div className="max-w-[720px] mx-auto px-4 sm:px-6 pb-3">
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-card border border-border">
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${isActive ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/40'}`} />
        <RiRobot2Line className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
        <span className="text-xs text-muted-foreground truncate">{AGENT_NAME}</span>
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-auto flex-shrink-0">
          {isActive ? 'Active' : 'Ready'}
        </Badge>
      </div>
    </div>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function Page() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showScrollButton, setShowScrollButton] = useState(false)
  const [showSample, setShowSample] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [userId, setUserId] = useState('')

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Initialize IDs on mount
  useEffect(() => {
    setSessionId(crypto.randomUUID())
    const stored = localStorage.getItem('chat_user_id')
    if (stored) {
      setUserId(stored)
    } else {
      const newId = crypto.randomUUID()
      localStorage.setItem('chat_user_id', newId)
      setUserId(newId)
    }
  }, [])

  // Auto-scroll on new messages
  useEffect(() => {
    if (!showScrollButton) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, loading, showScrollButton])

  // Scroll detection
  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current
    if (!container) return
    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight
    setShowScrollButton(distanceFromBottom > 100)
  }, [])

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    setShowScrollButton(false)
  }, [])

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`
  }, [input])

  // Send message
  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || loading) return

      const userMsg: Message = {
        id: crypto.randomUUID(),
        role: 'user',
        content: trimmed,
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, userMsg])
      setInput('')
      setLoading(true)
      setActiveAgentId(AGENT_ID)
      setShowSample(false)

      try {
        const result = await callAIAgent(trimmed, AGENT_ID, {
          user_id: userId,
          session_id: sessionId,
        })

        const responseText = extractAgentText(result)

        const assistantMsg: Message = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: responseText,
          timestamp: new Date(),
          error: !result.success,
        }

        setMessages((prev) => [...prev, assistantMsg])
      } catch {
        const errorMsg: Message = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: 'An unexpected error occurred. Please try again.',
          timestamp: new Date(),
          error: true,
        }
        setMessages((prev) => [...prev, errorMsg])
      } finally {
        setLoading(false)
        setActiveAgentId(null)
      }
    },
    [loading, userId, sessionId]
  )

  // Retry failed message
  const retryMessage = useCallback(
    (failedMsg: Message) => {
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === failedMsg.id)
        if (idx <= 0) return prev
        const userMsg = prev[idx - 1]
        if (userMsg?.role !== 'user') return prev
        const newMessages = prev.filter((m) => m.id !== failedMsg.id)
        setTimeout(() => sendMessage(userMsg.content), 0)
        return newMessages
      })
    },
    [sendMessage]
  )

  // New chat
  const handleNewChat = useCallback(() => {
    setMessages([])
    setInput('')
    setLoading(false)
    setActiveAgentId(null)
    setShowSample(false)
    setSessionId(crypto.randomUUID())
  }, [])

  // Handle enter key
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        sendMessage(input)
      }
    },
    [input, sendMessage]
  )

  const displayMessages = showSample ? SAMPLE_MESSAGES : messages
  const hasMessages = displayMessages.length > 0

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-background text-foreground font-sans" style={{ letterSpacing: '-0.01em', lineHeight: '1.55', background: 'linear-gradient(135deg, hsl(0 0% 99%) 0%, hsl(210 10% 98%) 35%, hsl(0 0% 98%) 70%, hsl(220 8% 99%) 100%)' }}>
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white/75 backdrop-blur-[16px] border-b border-border">
          <div className="max-w-[720px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <RiChat3Line className="w-4 h-4 text-primary-foreground" />
              </div>
              <h1 className="text-base font-semibold tracking-tight">Chat Assistant</h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Sample Data</span>
                <Switch
                  checked={showSample}
                  onCheckedChange={(checked) => {
                    setShowSample(checked)
                    if (checked) {
                      setMessages([])
                    }
                  }}
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleNewChat}
                className="gap-1.5 text-xs h-8"
              >
                <HiOutlinePlus className="w-3.5 h-3.5" />
                New Chat
              </Button>
            </div>
          </div>
        </header>

        {/* Messages Area */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto relative"
        >
          {!hasMessages && !loading ? (
            <WelcomeScreen
              onPromptClick={(prompt) => {
                if (showSample) return
                sendMessage(prompt)
              }}
            />
          ) : (
            <div className="py-6 space-y-5">
              {displayMessages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  onRetry={msg.error ? () => retryMessage(msg) : undefined}
                />
              ))}
              {loading && <TypingIndicator />}
              <div ref={messagesEndRef} />
            </div>
          )}

          {/* Scroll to Bottom Button */}
          {showScrollButton && hasMessages && (
            <button
              onClick={scrollToBottom}
              className="fixed bottom-28 left-1/2 -translate-x-1/2 z-20 w-9 h-9 rounded-full bg-card border border-border shadow-md flex items-center justify-center hover:bg-accent transition-colors duration-200"
            >
              <HiArrowDown className="w-4 h-4 text-foreground" />
            </button>
          )}
        </div>

        {/* Agent Status */}
        <AgentStatus isActive={activeAgentId === AGENT_ID} />

        {/* Input Bar */}
        <div className="sticky bottom-0 z-30 bg-white/75 backdrop-blur-[16px] border-t border-border">
          <div className="max-w-[720px] mx-auto px-4 sm:px-6 py-3">
            <div className="flex items-end gap-2 bg-card border border-border rounded-2xl px-4 py-2 shadow-sm focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 transition-shadow duration-200">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message..."
                disabled={loading || showSample}
                rows={1}
                className="flex-1 resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none py-1.5 max-h-[120px]"
              />
              <Button
                size="icon"
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || loading || showSample}
                className="flex-shrink-0 w-8 h-8 rounded-full"
              >
                <IoSend className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground text-center mt-2">
              Press Enter to send, Shift+Enter for a new line
            </p>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
