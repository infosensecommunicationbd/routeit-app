import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from '@google/genai';
import { ChatMessage, Language } from '../../types';
import { getGeminiResponse } from '../../services/gemini';
import { translations } from '../../translations';
import ConfirmDialog from '../common/ConfirmDialog';

interface AIChatBotProps {
  currentLang: Language;
}

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.GEMINI_API_KEY || '';

// Helper for Base64 encoding
function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Helper for Base64 decoding
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

const getSystemInstruction = (lang: Language) => `You are routeit Assist, the official AI for routeit.
Routeit is a delivery management platform focused on dispatch automation, tracking, route optimization, driver tools, and customer communication.
Use cases include restaurants, pizzerias, retail, ecommerce, courier fleets, and route planning operations.
IMPORTANT: The user has selected the language: ${lang}. 
Please respond to the user in this language unless they speak to you in another language.
Tone: Professional, precise, and concise. Give practical, product-accurate answers.`;

const STORAGE_KEY = 'routeit-chat-history-v1';

const AIChatBot: React.FC<AIChatBotProps> = ({ currentLang }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  // Clearing the on-device history is destructive — confirm via the shared
  // ConfirmDialog (replaces window.confirm).
  const [confirmClear, setConfirmClear] = useState(false);
  const t = translations[currentLang].chat;
  
  // Initialize from local storage or default welcome message
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const chatEndRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const liveSessionRef = useRef<any>(null);
  const nextStartTimeRef = useRef(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Handle Initial Welcome and Persistence
  useEffect(() => {
    if (messages.length === 0) {
      const initialMessage: ChatMessage = { role: 'model', text: t.welcome };
      setMessages([initialMessage]);
    }
  }, [t.welcome]);

  // Sync with Local Storage
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      // Small delay to ensure the container has rendered
      setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [messages, isOpen, isLoading]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) mediaStreamRef.current.getTracks().forEach(t => t.stop());
      if (liveSessionRef.current) try { liveSessionRef.current.close(); } catch(e) {}
      if (inputAudioContextRef.current) try { inputAudioContextRef.current.close(); } catch(e) {}
      if (audioContextRef.current) try { audioContextRef.current.close(); } catch(e) {}
    };
  }, []);

  // Handle outside click for more menu
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Original clear mutation — runs only after the ConfirmDialog.
  const clearChat = () => {
    localStorage.removeItem(STORAGE_KEY);
    setMessages([{ role: 'model', text: t.welcome }]);
  };

  const stopVoiceMode = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    if (liveSessionRef.current) {
      try { liveSessionRef.current.close(); } catch(e) {}
      liveSessionRef.current = null;
    }
    if (inputAudioContextRef.current) {
      try { inputAudioContextRef.current.close(); } catch(e) {}
      inputAudioContextRef.current = null;
    }
    if (audioContextRef.current) {
      try { audioContextRef.current.close(); } catch(e) {}
      audioContextRef.current = null;
    }
    for (const source of audioSourcesRef.current) {
      try { source.stop(); } catch(e) {}
    }
    audioSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setIsVoiceMode(false);
  };

  const startVoiceMode = async () => {
    try {
      if (!GEMINI_API_KEY) {
        setMessages(prev => [...prev, { role: 'model', text: 'Voice chat is unavailable until `vite_gemini_api_key` is configured.' }]);
        return;
      }

      // Request microphone BEFORE entering voice mode so user sees the permission prompt
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setIsVoiceMode(true);

      const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      inputAudioContextRef.current = inputCtx;
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = outputCtx;

      // Resume audio contexts (required by browser autoplay policy)
      if (inputCtx.state === 'suspended') await inputCtx.resume();
      if (outputCtx.state === 'suspended') await outputCtx.resume();

      let session: any = null;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            const micSource = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              if (!session) return;
              const inputData = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) int16[i] = Math.max(-32768, Math.min(32767, inputData[i] * 32768));
              const pcmBlob: Blob = { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
              try {
                session.sendRealtimeInput({ media: pcmBlob });
              } catch (e) {
                // Session may have been closed
              }
            };
            micSource.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle interruption: stop all queued audio playback
            if (message.serverContent?.interrupted) {
              for (const src of audioSourcesRef.current) {
                try { src.stop(); } catch(e) {}
              }
              audioSourcesRef.current.clear();
              nextStartTimeRef.current = outputCtx.currentTime;
              return;
            }

            const parts = message.serverContent?.modelTurn?.parts;
            if (!parts) return;

            for (const part of parts) {
              const base64Audio = part.inlineData?.data;
              if (base64Audio) {
                try {
                  if (outputCtx.state === 'suspended') await outputCtx.resume();
                  nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
                  const audioBuffer = await decodeAudioData(decode(base64Audio), outputCtx, 24000, 1);
                  const source = outputCtx.createBufferSource();
                  source.buffer = audioBuffer;
                  source.connect(outputCtx.destination);
                  source.addEventListener('ended', () => audioSourcesRef.current.delete(source));
                  source.start(nextStartTimeRef.current);
                  nextStartTimeRef.current += audioBuffer.duration;
                  audioSourcesRef.current.add(source);
                } catch (e) {
                  console.error('Audio playback error:', e);
                }
              }
              if (part.text) {
                setMessages(prev => [...prev, { role: 'model', text: part.text! }]);
              }
            }
          },
          onerror: (e: ErrorEvent) => {
            console.error('Live session error:', e);
            setMessages(prev => [...prev, { role: 'model', text: 'Voice connection error. Please try again.' }]);
            stopVoiceMode();
          },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: getSystemInstruction(currentLang),
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
        }
      });

      session = await sessionPromise;
      liveSessionRef.current = session;
    } catch (err: any) {
      console.error('Voice mode start error:', err);
      const errorMsg = err?.name === 'NotAllowedError'
        ? 'Microphone access was denied. Please allow microphone access and try again.'
        : 'Voice mode could not be started. Please check your microphone and try again.';
      setMessages(prev => [...prev, { role: 'model', text: errorMsg }]);
      stopVoiceMode();
    }
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isLoading) return;
    const userMsg = inputValue.trim();
    setInputValue('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsLoading(true);
    try {
      const response = await getGeminiResponse(messages, userMsg, currentLang);
      setMessages(prev => [...prev, { role: 'model', text: response }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'model', text: 'Error.' }]);
    } finally {
      setIsLoading(false);
    }
  };

  const quickSuggestions = [
    'What is Routeit?',
    'Pricing plans',
    'How dispatch works',
    'API & integrations',
  ];

  const handleQuickSuggestion = (text: string) => {
    setInputValue(text);
    const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
    setMessages(prev => [...prev, { role: 'user', text }]);
    setIsLoading(true);
    getGeminiResponse(messages, text, currentLang)
      .then(response => setMessages(prev => [...prev, { role: 'model', text: response }]))
      .catch(() => setMessages(prev => [...prev, { role: 'model', text: 'Error.' }]))
      .finally(() => { setIsLoading(false); setInputValue(''); });
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-8 sm:right-8 z-[1000]">
      {/* Floating trigger */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="group relative w-14 h-14 bg-white text-[#2548AB] rounded-full shadow-[0_8px_30px_rgba(0,0,0,0.12)] hover:shadow-[0_12px_40px_rgba(37,72,171,0.25)] transition-all duration-300 hover:scale-105 active:scale-95 flex items-center justify-center border border-slate-200/80"
        >
          <img src="/assets/whtie.png" alt="Routeit assist" className="w-7 h-7 relative z-10 drop-shadow-sm" style={{ filter: 'brightness(0) saturate(100%) invert(24%) sepia(90%) saturate(1200%) hue-rotate(210deg) brightness(95%) contrast(95%)' }} />
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-[#00C966] rounded-full border-2 border-white" />
        </button>
      )}

      {/* Chat panel */}
      {isOpen && (
        <div className="absolute bottom-0 right-0 w-[calc(100vw-32px)] sm:w-[400px] h-[min(640px,85vh)] bg-white rounded-2xl shadow-[0_25px_60px_-12px_rgba(0,0,0,0.2)] flex flex-col overflow-hidden border border-slate-200/60">
          {/* Header */}
          <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 shrink-0 bg-white">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 bg-linear-to-br from-[#2548AB] to-[#00B7D1] rounded-xl flex items-center justify-center p-1.5">
                  <img src="/assets/whtie.png" alt="Routeit assist" className="w-full h-full object-contain" />
                </div>
                <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${isVoiceMode ? 'bg-[#00B7D1] animate-pulse' : 'bg-[#00C966]'}`} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 font-['Space_Grotesk']">Routeit assist</h3>
                <p className="text-xs font-medium text-slate-400">{isVoiceMode ? 'Voice active' : 'Usually replies instantly'}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <div className="relative" ref={moreMenuRef}>
                <button
                  onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isMoreMenuOpen ? 'bg-slate-100 text-slate-700' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
                  title="More options"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 6a2 2 0 110-4 2 2 0 010 4zm0 6a2 2 0 110-4 2 2 0 010 4zm0 6a2 2 0 110-4 2 2 0 010 4z" />
                  </svg>
                </button>
                {isMoreMenuOpen && (
                  <div className="absolute top-full right-0 mt-1 w-44 bg-white rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.12)] border border-slate-100 overflow-hidden z-30">
                    <button
                      onClick={() => { setConfirmClear(true); setIsMoreMenuOpen(false); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-left hover:bg-slate-50 transition-colors text-sm font-semibold text-red-500"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      Clear chat
                    </button>
                  </div>
                )}
              </div>
              <button
                onClick={isVoiceMode ? stopVoiceMode : startVoiceMode}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isVoiceMode ? 'bg-red-50 text-red-500 hover:bg-red-100' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
                title={t.voice}
              >
                {isVoiceMode ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 016 0v6a3 3 0 01-3 3z" />
                  </svg>
                )}
              </button>
              <button
                onClick={() => { setIsOpen(false); stopVoiceMode(); }}
                className="w-8 h-8 rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-600 flex items-center justify-center transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-slate-50/50">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'model' && (
                  <div className="w-7 h-7 rounded-lg bg-linear-to-br from-[#2548AB] to-[#00B7D1] flex items-center justify-center shrink-0 mt-0.5 p-1">
                    <img src="/assets/whtie.png" alt="Routeit" className="w-full h-full object-contain" />
                  </div>
                )}
                <div className={`max-w-[78%] px-4 py-3 text-[13px] font-medium leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#2548AB] text-white rounded-2xl rounded-br-md'
                    : 'bg-white text-slate-700 rounded-2xl rounded-bl-md border border-slate-200/80 shadow-sm'
                }`}>
                  {msg.text}
                </div>
              </div>
            ))}

            {/* Quick suggestions after the first bot message */}
            {messages.length === 1 && messages[0].role === 'model' && !isLoading && (
              <div className="flex flex-wrap gap-2 pl-9">
                {quickSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => handleQuickSuggestion(suggestion)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#2548AB] bg-white border border-[#2548AB]/15 rounded-full hover:bg-[#2548AB]/5 hover:border-[#2548AB]/30 transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}

            {isLoading && (
              <div className="flex gap-2.5 justify-start">
                <div className="w-7 h-7 rounded-lg bg-linear-to-br from-[#2548AB] to-[#00B7D1] flex items-center justify-center shrink-0 p-1">
                  <img src="/assets/whtie.png" alt="Routeit" className="w-full h-full object-contain" />
                </div>
                <div className="bg-white px-4 py-3 rounded-2xl rounded-bl-md border border-slate-200/80 shadow-sm flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Voice overlay */}
          {isVoiceMode && (
            <div className="absolute inset-x-0 bottom-0 top-[65px] bg-white/98 backdrop-blur-sm z-20 flex flex-col items-center justify-center p-8 text-center">
              <div className="relative mb-8">
                <div className="w-20 h-20 bg-linear-to-br from-[#2548AB] to-[#00B7D1] rounded-full flex items-center justify-center text-white">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 016 0v6a3 3 0 01-3 3z" />
                  </svg>
                </div>
                <div className="absolute inset-0 w-20 h-20 bg-linear-to-br from-[#2548AB]/20 to-[#00B7D1]/20 rounded-full animate-ping" />
              </div>
              <h4 className="text-lg font-bold text-slate-900 mb-1 font-['Space_Grotesk']">{t.listening}</h4>
              <p className="text-sm text-slate-400 font-medium mb-8">{t.askMe}</p>
              <button onClick={stopVoiceMode} className="btn-ui btn-ui-md px-8 bg-red-500 text-white rounded-xl font-bold text-sm shadow-lg active:scale-95 transition-transform hover:bg-red-600">
                {t.endVoice}
              </button>
            </div>
          )}

          {/* Input */}
          <div className="p-4 border-t border-slate-100 shrink-0 bg-white">
            {!isVoiceMode ? (
              <form onSubmit={handleTextSubmit} className="flex gap-2 items-center">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={t.placeholder}
                  className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200/60 rounded-xl focus:bg-white focus:border-[#2548AB]/30 focus:ring-1 focus:ring-[#2548AB]/10 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  disabled={!inputValue.trim() || isLoading}
                  className="w-10 h-10 bg-[#2548AB] text-white rounded-xl flex items-center justify-center shrink-0 active:scale-95 disabled:opacity-40 transition-all hover:bg-[#1d3a8a]"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 12h14m-7-7l7 7-7 7" />
                  </svg>
                </button>
              </form>
            ) : (
              <div className="text-center py-2 font-semibold text-slate-400 text-xs">Voice interaction active</div>
            )}
          </div>
        </div>
      )}

      {/* Inside the widget root so the fixed z-[200] backdrop outranks the
          chat chrome within this z-[1000] stacking context. */}
      <ConfirmDialog
        open={confirmClear}
        title="Clear chat history?"
        message="The conversation on this device is deleted."
        confirmLabel="Clear chat"
        variant="danger"
        onConfirm={() => {
          setConfirmClear(false);
          clearChat();
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
};

export default AIChatBot;
